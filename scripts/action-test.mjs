#!/usr/bin/env node
// The module's actions and feedbacks against a real OBS, without Companion: the same callbacks a
// button runs, then the plugin's StateChanged, then the feedbacks that should light. Run after
// `npm run build`, on a TEST scene collection, never during a show:
//
//   node scripts/action-test.mjs [--host 127.0.0.1] [--port 4455]
//
// It switches EasyMatrix between Direct and Preview, recalls and takes presets, prepares routes,
// freezes an output for a moment, puts QuickOverlay titles on air and off, and changes a
// TimeManager timer and the Push Message, and plays two CuePlayer cues (sound in OBS). At the end it puts back what it changed: mode, active
// preset, QuickOverlay's title on air and ready item, the timers' state, speed and time, the timer
// on air and the message. Exit code 0 when every check passes.
import { stdin, stdout, env, argv, exit } from 'node:process'
import { ObsClient, VENDORS } from '../dist/obs.js'
import { parseCp, parseEm, parseQo, parseTm } from '../dist/state.js'
import { UpdateActions } from '../dist/actions.js'
import { UpdateFeedbacks } from '../dist/feedbacks.js'
import { elapsedMs } from '../dist/timer-time.js'

const args = Object.fromEntries(argv.slice(2).reduce((p, a, i, all) => (a.startsWith('--') ? [...p, [a.slice(2), all[i + 1]]] : p), []))
const host = args.host || '127.0.0.1'
const port = args.port || '4455'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

let failures = 0
const check = (ok, what) => {
	console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`)
	if (!ok) failures++
}

function askPassword() {
	if (env.OBS_WS_PASSWORD !== undefined) return Promise.resolve(env.OBS_WS_PASSWORD)
	return new Promise((resolve) => {
		stdout.write('obs-websocket password (empty if none): ')
		let typed = ''
		stdin.setRawMode?.(true)
		stdin.resume()
		stdin.setEncoding('utf8')
		const onData = (chunk) => {
			for (const ch of chunk) {
				if (ch === '\r' || ch === '\n') {
					stdin.setRawMode?.(false)
					stdin.pause()
					stdin.off('data', onData)
					stdout.write('\n')
					return resolve(typed)
				}
				if (ch === '\u0003') exit(130)
				if (ch === '\u007f') typed = typed.slice(0, -1)
				else typed += ch
			}
		}
		stdin.on('data', onData)
	})
}

// ---- A stand-in for the Companion instance: what actions.ts and feedbacks.ts use.
const warnings = []
const self = {
	found: new Map(),
	tm: null,
	qo: null,
	em: null,
	cp: null,
	known: { tm: null, qo: null, em: null, cp: null },
	obsClockOffsetMs: 0,
	obsNow: () => Date.now() + self.obsClockOffsetMs,
	actions: {},
	feedbacks: {},
	client: null,
	log: (level, message) => {
		if (level === 'warn') warnings.push(message)
		console.log(`  [${level}] ${message}`)
	},
	setActionDefinitions(d) {
		self.actions = d
	},
	setFeedbackDefinitions(d) {
		self.feedbacks = d
	},
	// As ModuleInstance.call: the reply's problem goes to the log.
	async call(vendor, type, data) {
		const r = await self.client.callVendor(vendor, type, data)
		if (r.kind !== 'answer') self.log('warn', `${vendor} ${type}: ${r.kind} ${r.reason ?? r.code}`)
		else if (r.data.ok !== true) self.log('warn', `${vendor} ${type}: ${r.data.error}`)
	},
}
let version = 0 // Counts StateChanged events applied.
function apply(vendor, data) {
	if (vendor === 'TimeManager') {
		self.tm = self.known.tm = parseTm(data)
		if (self.tm.nowMs !== null) self.obsClockOffsetMs = self.tm.nowMs - Date.now()
	} else if (vendor === 'QuickOverlay') self.qo = self.known.qo = parseQo(data)
	else if (vendor === 'EasyMatrix') self.em = self.known.em = parseEm(data)
	else if (vendor === 'CuePlayer') {
		self.cp = self.known.cp = parseCp(data)
		if (self.cp.nowMs !== null) self.obsClockOffsetMs = self.cp.nowMs - Date.now()
	}
	version++
}

const password = await askPassword()
self.client = await new Promise((resolve) => {
	const c = new ObsClient(`ws://${host}:${port}`, password, {
		connecting: () => {},
		identified: () => resolve(c),
		closed: (reason) => {
			console.log(`Closed: ${reason}`)
			exit(2)
		},
		vendorEvent: (vendor, type, data) => type === 'StateChanged' && apply(vendor, data),
		log: () => {},
	})
	c.start()
})
for (const v of VENDORS) {
	const r = await self.client.callVendor(v, 'GetVersion')
	if (r.kind !== 'answer' || r.data.ok !== true) continue
	self.found.set(v, String(r.data.version))
	const s = await self.client.callVendor(v, 'GetState')
	apply(v, s.data)
}
UpdateActions(self)
UpdateFeedbacks(self)
console.log(`Found: ${[...self.found].map(([v, n]) => `${v} ${n}`).join(', ')}`)

// Runs an action as a button would, then waits for the state to show `until` (500 ms of events).
async function press(actionId, options, until, what) {
	const def = self.actions[actionId]
	if (!def) return check(false, `${what}: action ${actionId} not defined`)
	const before = warnings.length
	await def.callback({ id: 't', controlId: 't', actionId, options, surfaceId: undefined }, {})
	const end = Date.now() + 1500
	while (Date.now() < end && !until()) await sleep(20)
	check(until() && warnings.length === before, what)
}
const fb = (id, options) => self.feedbacks[id]?.callback({ type: 'boolean', id: 'f', controlId: 'f', feedbackId: id, options, previousOptions: null }, {})

// ================= EasyMatrix
if (self.em) {
	const em0 = structuredClone(self.em)
	const [p1, p2] = self.em.presets
	const out = self.em.outputs.find((o) => o.running) ?? self.em.outputs[0]
	console.log(`---- EasyMatrix (presets "${p1?.name}", "${p2?.name}"; output "${out?.name}")`)
	if (self.em.mode === 'preview') await press('em_mode', { mode: 'direct' }, () => self.em.mode === 'direct', 'Direct to start from')

	await press('em_mode', { mode: 'toggle' }, () => self.em.mode === 'preview', 'Direct / Preview switch: Preview')
	check(fb('em_mode', { mode: 'preview' }) === true && fb('em_mode', { mode: 'direct' }) === false, 'feedback mode: Preview lit, Direct not')
	const target = self.em.presets.find((p) => !p.active) ?? p2
	await press('em_recall', { preset: target.id }, () => self.em.presets.find((p) => p.id === target.id)?.prepared, `recall "${target.name}" in Preview: prepared`)
	check(fb('em_preset_prepared', { preset: target.id }) === true, 'feedback preset prepared (orange)')
	check(fb('em_pending_take', {}) === true, 'feedback TAKE waiting (orange)')
	await press('em_take', {}, () => self.em.presets.find((p) => p.id === target.id)?.active && !self.em.pendingTake, 'TAKE: the preset on air')
	check(fb('em_preset_active', { preset: target.id }) === true && fb('em_pending_take', {}) === false, 'feedback preset on air (red), TAKE no longer waiting')
	// From what is on air now, after the preset: a route equal to it is not prepared.
	const onAirNow = self.em.outputs.find((o) => o.id === out.id)?.onAir.input
	const other = self.em.inputs.find((i) => i.kind !== 'program' && i.id !== onAirNow)
	if (other) {
		await press('em_route', { output: out.id, input: other.id }, () => self.em.outputs.find((o) => o.id === out.id)?.next?.input === other.id, `route "${other.name}" to "${out.name}" in Preview: prepared`)
		check(fb('em_route_next', { output: out.id, input: other.id }) === true, 'feedback crosspoint prepared (orange)')
		await press('em_discard', {}, () => !self.em.pendingTake && !self.em.outputs.find((o) => o.id === out.id)?.next, 'Discard: nothing prepared')
	}
	await press('em_mode', { mode: 'direct' }, () => self.em.mode === 'direct', 'Direct')
	const back = em0.presets.find((p) => p.active)
	if (back) {
		await press('em_take_preset', { preset: back.id }, () => self.em.presets.find((p) => p.id === back.id)?.active, `take preset "${back.name}" in Direct: back on air`)
		check(fb('em_preset_active', { preset: back.id }) === true, 'feedback: it is red again')
	}
	const outNow = self.em.outputs.find((o) => o.id === out.id)
	if (outNow?.onAir.input && !outNow.onAir.black)
		check(fb('em_route_on_air', { output: out.id, input: outNow.onAir.input }) === true, 'feedback crosspoint on air (red)')
	if (out.running) {
		await press('em_freeze', { output: out.id, mode: 'toggle' }, () => self.em.outputs.find((o) => o.id === out.id)?.frozen, `freeze "${out.name}": on`)
		check(fb('em_frozen', { output: out.id }) === true, 'feedback frozen')
		await press('em_freeze', { output: out.id, mode: 'toggle' }, () => self.em.outputs.find((o) => o.id === out.id)?.frozen === false, `freeze "${out.name}": off`)
	} else console.log(`  NOTE "${out.name}" is not running: freeze not tried`)
	if (em0.mode === 'preview') await press('em_mode', { mode: 'preview' }, () => self.em.mode === 'preview', 'mode put back to Preview')
	// The unknown id: the plugin's error reaches the log.
	const w = warnings.length
	await self.actions.em_recall.callback({ options: { preset: 'no-such-preset' } }, {})
	check(warnings.length === w + 1 && /unknown-id/.test(warnings.at(-1)), 'unknown preset: unknown-id written to the log')
}

// ================= QuickOverlay
if (self.qo && self.qo.items.length >= 2) {
	const qo0 = structuredClone(self.qo)
	const [a, b] = self.qo.items
	console.log(`---- QuickOverlay (items "${a.title}", "${b.title}")`)
	await press('qo_prepare', { item: b.id }, () => self.qo.ready === b.id, `prepare "${b.title}"`)
	check(fb('qo_ready', { item: b.id }) === true && fb('qo_ready', { item: '' }) === true, 'feedback ready (orange), for the item and for "any"')
	await press('qo_take_item', { item: a.id }, () => self.qo.onAir === a.id, `take "${a.title}": on air`)
	check(fb('qo_on_air', { item: a.id }) === true && fb('qo_on_air', { item: '' }) === true, 'feedback on air (red)')
	await press('qo_clear', {}, () => !self.qo.onAir, 'Clear: nothing on air')
	check(fb('qo_on_air', { item: '' }) === false, 'feedback on air off')
	await press('qo_prepare', { item: a.id }, () => self.qo.ready === a.id, `prepare "${a.title}"`)
	await press('qo_next', {}, () => self.qo.ready === b.id, 'Next: the next item ready')
	await press('qo_take', {}, () => self.qo.onAir === b.id, 'TAKE: the ready item on air')
	await press('qo_continue', {}, () => self.qo.onAir !== b.id || true, 'Continue answered')
	if (self.qo.onAir) await press('qo_clear', {}, () => !self.qo.onAir, 'Clear')
	if (qo0.onAir) await press('qo_take_item', { item: qo0.onAir }, () => self.qo.onAir === qo0.onAir, 'title on air put back')
	if (qo0.ready) await press('qo_prepare', { item: qo0.ready }, () => self.qo.ready === qo0.ready, 'ready item put back')
} else if (self.qo) console.log('  NOTE QuickOverlay needs two items: not tried')

// ================= TimeManager
if (self.tm) {
	const tm0 = structuredClone(self.tm)
	const t = self.tm.timers.find((x) => x.kind === 'countdown' || x.kind === 'countup')
	const find = () => self.tm.timers.find((x) => x.id === t.id)
	console.log(`---- TimeManager (timer "${t?.name}")`)
	if (t) {
		const wasRunning = t.running
		await press('tm_toggle', { timer: t.id }, () => find().running === !wasRunning, `start / pause: ${wasRunning ? 'paused' : 'running'}`)
		check(fb('tm_running', { timer: t.id }) === !wasRunning, 'feedback running (green) follows')
		await press('tm_toggle', { timer: t.id }, () => find().running === wasRunning, 'start / pause: back as it was')
		const shown = elapsedMs(find(), self.obsNow())
		await press('tm_adjust', { timer: t.id, seconds: 60 }, () => Math.abs(elapsedMs(find(), self.obsNow()) - (t.kind === 'countdown' ? shown - 60000 : shown + 60000)) < 1500, '+1 min')
		await press('tm_adjust', { timer: t.id, seconds: -60 }, () => Math.abs(elapsedMs(find(), self.obsNow()) - shown) < 1500, '−1 min: back')
		const rate = find().rate ?? 100
		const up = Math.min(125, rate + 5)
		await press('tm_rate_step', { timer: t.id, direction: 'faster' }, () => (find().rate ?? 100) === up, `faster: ${up}%`)
		await press('tm_rate', { timer: t.id, rate }, () => (find().rate ?? 100) === rate, `speed put back to ${rate}%`)
	}
	const m0 = tm0.message
	await press('tm_message', { text: 'Prova Companion', visible: 'keep' }, () => self.tm.message.text === 'Prova Companion', 'Push Message text')
	await press('tm_message_visible', { mode: 'toggle' }, () => self.tm.message.visible === !m0.visible, 'Push Message show / hide')
	check(fb('tm_message_visible', {}) === !m0.visible, 'feedback message shown follows')
	await press('tm_message', { text: m0.text, visible: m0.visible ? 'show' : 'hide' }, () => self.tm.message.text === m0.text && self.tm.message.visible === m0.visible, 'Push Message put back')
	if (tm0.onAir) {
		await press('tm_clear', {}, () => !self.tm.onAir, 'Clear: no timer on air')
		check(fb('tm_on_air', { timer: '' }) === false, 'feedback on air off')
		await press('tm_take_timer', { timer: tm0.onAir }, () => self.tm.onAir === tm0.onAir, 'take the timer: on air again')
		check(fb('tm_on_air', { timer: tm0.onAir }) === true, 'feedback on air (red)')
	}
	if (tm0.ready && self.tm.ready !== tm0.ready) await press('tm_prepare', { timer: tm0.ready }, () => self.tm.ready === tm0.ready, 'ready timer put back')
	// A timer started by TAKE stays as it was before.
	for (const x of tm0.timers) {
		const now = self.tm.timers.find((y) => y.id === x.id)
		if (now && !!now.running !== !!x.running) await press('tm_toggle', { timer: x.id }, () => !!self.tm.timers.find((y) => y.id === x.id).running === !!x.running, `"${x.name}" running state put back`)
	}
}

// ================= CuePlayer
const playable = (self.cp?.cues ?? []).filter((c) => c.kind === 'media' && !c.missing)
if (self.cp && playable.length >= 2) {
	const cp0 = structuredClone(self.cp)
	// b: not on air, so that it can show as ready.
	const b = playable.find((c) => c.id !== self.cp.onAir)
	const a = playable.find((c) => c.id !== b.id)
	const cue = (id) => self.cp.cues.find((c) => c.id === id)
	console.log(`---- CuePlayer (cues "${a.number} ${a.name}", "${b.number} ${b.name}")`)
	await press('cp_prepare', { cue: b.id }, () => self.cp.ready === b.id, `prepare "${b.name}"`)
	check(fb('cp_ready', { cue: b.id }) === true && fb('cp_ready', { cue: '' }) === true, 'feedback ready (orange), for the cue and for "any"')
	await press('cp_take_cue', { cue: a.id }, () => self.cp.onAir === a.id && self.cp.playing, `take "${a.name}": on air, playing`)
	check(fb('cp_on_air', { cue: a.id }) === true && fb('cp_playing', {}) === true, 'feedback on air (red) and playing (green)')
	await sleep(1200)
	const { timeVariables } = await import('../dist/variables.js')
	const t = timeVariables(self)
	check(/^\d\d:0[1-9]$/.test(t.cp_on_air_elapsed), `time gone worked out here: "${t.cp_on_air_elapsed}", left "${t.cp_on_air_time}"`)
	await press('cp_play_pause', {}, () => self.cp.playing === false, 'play / pause: paused')
	check(fb('cp_playing', {}) === false, 'feedback playing off')
	await press('cp_play_pause', {}, () => self.cp.playing === true, 'play / pause: playing again')
	const since = self.cp.playingSinceMs
	await press('cp_restart', {}, () => self.cp.playingSinceMs !== since, 'restart: from its In point')
	await press('cp_loop', { mode: 'toggle' }, () => self.cp.loop === true, 'loop on')
	check(fb('cp_loop', {}) === true, 'feedback loop')
	await press('cp_loop', { mode: 'off' }, () => self.cp.loop === false, 'loop off')
	const gain = cue(a.id).gainDb
	const step = gain + 1 <= 12 ? 1 : -1
	await press('cp_gain', { mode: 'relative', db: step }, () => Math.abs(cue(a.id).gainDb - (gain + step)) < 0.01, `gain ${step > 0 ? '+' : ''}${step} dB`)
	await press('cp_gain', { mode: 'absolute', db: gain }, () => Math.abs(cue(a.id).gainDb - gain) < 0.01, `gain put back to ${gain} dB`)
	await press('cp_prepare', { cue: a.id }, () => self.cp.ready === a.id, `prepare "${a.name}"`)
	const after = self.cp.cues[self.cp.cues.findIndex((c) => c.id === a.id) + 1]
	if (after) {
		await press('cp_next', {}, () => self.cp.ready === after.id, 'Next: the cue after ready')
		await press('cp_previous', {}, () => self.cp.ready === a.id, 'Previous: back')
	}
	await press('cp_clear', {}, () => !self.cp.onAir, 'Clear: nothing on air')
	check(fb('cp_on_air', { cue: '' }) === false, 'feedback on air off')
	await press('cp_prepare', { cue: b.id }, () => self.cp.ready === b.id, `prepare "${b.name}"`)
	await press('cp_take', {}, () => self.cp.onAir === b.id, 'TAKE: the ready cue on air')
	await press('cp_stop', {}, () => !self.cp.onAir, 'Stop: off air at once')
	const w = warnings.length
	await self.actions.cp_take_cue.callback({ options: { cue: 'no-such-cue' } }, {})
	check(warnings.length === w + 1 && /unknown-id/.test(warnings.at(-1)), 'unknown cue: unknown-id written to the log')
	if (cp0.onAir) await press('cp_take_cue', { cue: cp0.onAir }, () => self.cp.onAir === cp0.onAir, 'cue on air put back')
	if (cp0.ready && self.cp.ready !== cp0.ready) await press('cp_prepare', { cue: cp0.ready }, () => self.cp.ready === cp0.ready, 'ready cue put back')
} else if (self.cp) console.log('  NOTE CuePlayer needs two audio or video cues whose files are there: not tried')

console.log(`---- ${version} states applied`)
self.client.stop()
console.log(failures ? `${failures} FAILED` : 'All checks passed')
exit(failures ? 1 : 0)
