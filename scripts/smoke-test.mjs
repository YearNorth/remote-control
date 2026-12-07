#!/usr/bin/env node
// Read-only check of the module's code against a real OBS: the obs-websocket client, GetVersion and
// GetState of the three plugins, the parsed states, the variables and the dropdown choices. It
// changes nothing in OBS. Run after `npm run build`:
//
//   node scripts/smoke-test.mjs [--host 127.0.0.1] [--port 4455]
//
// The obs-websocket password is asked for (hidden), or read from OBS_WS_PASSWORD; nothing is stored.
import { stdin, stdout, env, argv, exit } from 'node:process'
import { ObsClient, VENDORS } from '../dist/obs.js'
import { parseCp, parseEm, parseQo, parseTm, keyOf } from '../dist/state.js'
import { variableValues, timeVariables } from '../dist/variables.js'
import { cueChoices, inputChoices, outputChoices, presetChoices, sceneChoices, timerChoices, itemChoices } from '../dist/choices.js'

const args = Object.fromEntries(argv.slice(2).reduce((p, a, i, all) => (a.startsWith('--') ? [...p, [a.slice(2), all[i + 1]]] : p), []))
const host = args.host || '127.0.0.1'
const port = args.port || '4455'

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

const password = await askPassword()
const events = []
const client = await new Promise((resolve) => {
	const c = new ObsClient(`ws://${host}:${port}`, password, {
		connecting: () => {},
		identified: (v) => {
			console.log(`Connected to obs-websocket ${v}`)
			resolve(c)
		},
		closed: (reason, authFailed) => {
			console.log(`Closed: ${reason}${authFailed ? ' (password)' : ''}`)
			exit(2)
		},
		vendorEvent: (vendor, type) => events.push(`${vendor} ${type}`),
		log: (level, m) => console.log(`[${level}] ${m}`),
	})
	c.start()
})

// A stand-in for the Companion instance, with what variables.ts and choices.ts read.
const self = { found: new Map(), tm: null, qo: null, em: null, cp: null, known: { tm: null, qo: null, em: null, cp: null }, obsClockOffsetMs: 0 }
self.obsNow = () => Date.now() + self.obsClockOffsetMs

for (const vendor of VENDORS) {
	const version = await client.callVendor(vendor, 'GetVersion')
	if (version.kind !== 'answer') {
		console.log(`---- ${vendor}: not found (${version.kind} ${version.code ?? version.reason})`)
		continue
	}
	check(version.data.ok === true && version.data.api === 1, `${vendor} GetVersion: api ${version.data.api}, version ${version.data.version}`)
	self.found.set(vendor, String(version.data.version))
	const state = await client.callVendor(vendor, 'GetState')
	check(state.kind === 'answer' && state.data.ok === true, `${vendor} GetState answered`)
	if (state.kind !== 'answer') continue
	if (vendor === 'TimeManager') {
		self.tm = self.known.tm = parseTm(state.data)
		if (self.tm.nowMs !== null) self.obsClockOffsetMs = self.tm.nowMs - Date.now()
		check(self.tm.nowMs !== null, `TimeManager nowMs present (clock offset ${self.obsClockOffsetMs} ms)`)
		check(self.tm.timers.length === (state.data.timers ?? []).length, `TimeManager: ${self.tm.timers.length} timers read`)
		console.log('  timers:', timerChoices(self).map((c) => c.label).join(' | '))
	} else if (vendor === 'QuickOverlay') {
		self.qo = self.known.qo = parseQo(state.data)
		check(self.qo.items.length === (state.data.items ?? []).length, `QuickOverlay: ${self.qo.items.length} items read`)
		console.log('  items:', itemChoices(self).slice(0, 8).map((c) => c.label).join(' | '))
	} else if (vendor === 'CuePlayer') {
		self.cp = self.known.cp = parseCp(state.data)
		if (self.cp.nowMs !== null) self.obsClockOffsetMs = self.cp.nowMs - Date.now()
		check(self.cp.nowMs !== null, `CuePlayer nowMs present (clock offset ${self.obsClockOffsetMs} ms)`)
		const raw = state.data.players?.[0]?.cues ?? []
		check(self.cp.cues.length === raw.length, `CuePlayer: ${self.cp.cues.length} cues read`)
		check(!self.cp.onAir || self.cp.cues.some((c) => c.id === self.cp.onAir), 'CuePlayer: the cue on air is in the list')
		console.log('  cues:', cueChoices(self).slice(0, 8).map((c) => c.label).join(' | '))
	} else {
		self.em = self.known.em = parseEm(state.data)
		const em = self.em
		check(em.outputs.length === (state.data.outputs ?? []).length, `EasyMatrix: ${em.outputs.length} outputs read`)
		check(em.presets.length === (state.data.presets ?? []).length, `EasyMatrix: ${em.presets.length} presets read`)
		const program = em.inputs.find((i) => i.kind === 'program')
		check(program?.id === 'program', `EasyMatrix: Follow Program input id is "${program?.id}"`)
		// Every route on air names an input of the list (or is black): the route feedback can match it.
		for (const o of em.outputs) {
			const known = o.onAir.black || em.inputs.some((i) => i.id === o.onAir.input)
			check(known, `EasyMatrix output "${o.name}": on air ${o.onAir.black ? 'Black' : `"${o.onAir.input}"`} is ${known ? 'in the inputs' : 'NOT in the inputs'}`)
		}
		console.log('  outputs:', outputChoices(self).map((c) => c.label).join(' | '))
		console.log('  inputs:', inputChoices(self).length, '· PGM scenes:', sceneChoices(self).length, '· column:', em.program.column)
		console.log('  presets:', presetChoices(self).map((c) => c.label).join(' | '))
	}
}

console.log('---- variables')
const values = { ...variableValues(self), ...timeVariables(self) }
for (const [k, v] of Object.entries(values)) console.log(`  ${k} = ${JSON.stringify(v)}`)
check(Object.values(values).every((v) => v !== undefined), 'every variable has a value')
for (const t of self.tm?.timers ?? []) {
	const shown = values[`tm_${keyOf(t.id)}_time`]
	check(typeof shown === 'string' && (t.kind === 'target' || /^-?(\d+:)?\d\d:\d\d(:\d\d)?$/.test(shown)), `timer "${t.name}" (${t.kind}) shows "${shown}"`)
}

if (self.cp?.onAir) {
	const left = values.cp_on_air_time
	check(left === '' || /^(\d+:)?\d\d:\d\d$/.test(left), `cue on air shows "${left}" left, "${values.cp_on_air_elapsed}" gone`)
}

console.log(`---- ${events.length} vendor events seen while reading`)
client.stop()
console.log(failures ? `${failures} FAILED` : 'All checks passed')
exit(failures ? 1 : 0)
