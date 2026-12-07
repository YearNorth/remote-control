// CuePlayer: its state as GetState and StateChanged give it (CuePlayer docs/INTEGRATION.md) and the
// time of the cue on air worked out here. Run after `npm run build`: node --test test/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseCp } from '../dist/state.js'
import { elapsedText, positionMs, remainingMs, remainingText } from '../dist/cue-time.js'
import { cueChoices } from '../dist/choices.js'

const now = 1_796_302_800_000
// The example of CuePlayer's docs/INTEGRATION.md, playing: In at 2 s, started 5 s ago.
const playing = {
	api: 1,
	nowMs: now,
	players: [
		{
			id: 'player',
			name: 'CuePlayer',
			ready: 'b',
			onAir: 'a',
			playing: true,
			positionMs: 2000,
			playingSinceMs: now - 5000,
			inMs: 2000,
			outMs: 95000,
			loop: false,
			cues: [
				{ id: 'a', number: '1', name: 'Opening', kind: 'media', durationMs: 95000, end: 'stop', gainDb: 0 },
				{ id: 'b', number: '2', name: 'Logo', kind: 'image', end: 'hold', gainDb: 0, missing: true },
			],
		},
	],
}

test('the state of players[0]', () => {
	const cp = parseCp(playing)
	assert.equal(cp.onAir, 'a')
	assert.equal(cp.ready, 'b')
	assert.equal(cp.nowMs, now)
	assert.equal(cp.playing, true)
	assert.equal(cp.cues.length, 2)
	assert.equal(cp.cues[0].durationMs, 95000)
	assert.equal(cp.cues[0].missing, false)
	assert.equal(cp.cues[1].missing, true)
	assert.equal(cp.cues[1].durationMs, undefined)
})

test('no Player, or nothing in it: no cues, nothing on air', () => {
	for (const d of [{ api: 1 }, { api: 1, players: [] }, { api: 1, players: [5] }]) {
		const cp = parseCp(d)
		assert.equal(cp.onAir, '')
		assert.equal(cp.cues.length, 0)
		assert.equal(cp.playing, false)
		assert.equal(cp.nowMs, null)
	}
})

test('playing: position = positionMs + (now - playingSinceMs)', () => {
	const cp = parseCp(playing)
	assert.equal(positionMs(cp, now), 7000)
	assert.equal(elapsedText(cp, now), '00:05') // from the In point
	assert.equal(remainingMs(cp, now), 88000)
	assert.equal(remainingText(cp, now), '01:28')
	assert.equal(remainingText(cp, now + 500), '01:27') // 87.5 s: rounded down, as CuePlayer's panel
	assert.equal(remainingText(cp, now + 1000), '01:27')
	assert.equal(remainingText(cp, now + 1001), '01:26')
	assert.equal(remainingText(cp, now + 200000), '00:00') // never below zero
})

test('paused: positionMs is where it is, no playingSinceMs', () => {
	const p = structuredClone(playing)
	Object.assign(p.players[0], { playing: false, positionMs: 32000 })
	delete p.players[0].playingSinceMs
	const cp = parseCp(p)
	assert.equal(positionMs(cp, now + 60000), 32000)
	assert.equal(elapsedText(cp, now), '00:30')
	assert.equal(remainingText(cp, now), '01:03')
})

test('outMs 0: the end is not known, no countdown', () => {
	const p = structuredClone(playing)
	p.players[0].outMs = 0
	const cp = parseCp(p)
	assert.equal(remainingMs(cp, now), null)
	assert.equal(remainingText(cp, now), '')
	assert.equal(elapsedText(cp, now), '00:05')
})

test('a picture on air for a while: In 0, outMs how long it stays', () => {
	const p = structuredClone(playing)
	Object.assign(p.players[0], { onAir: 'b', positionMs: 0, inMs: 0, outMs: 10000, playingSinceMs: now - 4000 })
	const cp = parseCp(p)
	assert.equal(remainingText(cp, now), '00:06')
})

test('the cue choices: number and name, a missing file said', () => {
	const self = { known: { cp: parseCp(playing) } }
	assert.deepEqual(cueChoices(self), [
		{ id: 'a', label: '1 Opening' },
		{ id: 'b', label: '2 Logo (file missing)' },
	])
})

// A stand-in for the Companion instance: what actions, feedbacks, variables and presets use.
async function instance() {
	const { UpdateActions } = await import('../dist/actions.js')
	const { UpdateFeedbacks } = await import('../dist/feedbacks.js')
	const { UpdatePresets } = await import('../dist/presets.js')
	const { UpdateVariableDefinitions, variableValues, timeVariables } = await import('../dist/variables.js')
	const cp = parseCp(playing)
	const self = {
		found: new Map([['CuePlayer', '0.1.0']]),
		cp,
		tm: null,
		qo: null,
		em: null,
		known: { cp, tm: null, qo: null, em: null },
		obsNow: () => now,
		sent: [],
		logs: [],
		call: async (vendor, type, data) => self.sent.push([vendor, type, data]),
		log: (level, m) => self.logs.push([level, m]),
		setActionDefinitions: (d) => (self.actions = d),
		setFeedbackDefinitions: (d) => (self.feedbacks = d),
		setVariableDefinitions: (d) => (self.variables = d),
		setPresetDefinitions: (sections, presets) => Object.assign(self, { sections, presets }),
	}
	UpdateActions(self)
	UpdateFeedbacks(self)
	UpdateVariableDefinitions(self)
	UpdatePresets(self)
	return { self, variableValues, timeVariables }
}
const run = (self, id, options = {}) => self.actions[id].callback({ options })

test('every action sends the request of CuePlayer docs/INTEGRATION.md', async () => {
	const { self } = await instance()
	const expected = [
		['cp_take', {}, 'Take', undefined],
		['cp_take_cue', { cue: 'a' }, 'Take', { id: 'a' }],
		['cp_prepare', { cue: 'b' }, 'Prepare', { id: 'b' }],
		['cp_clear', {}, 'Clear', undefined],
		['cp_stop', {}, 'Stop', undefined],
		['cp_play_pause', {}, 'PlayPause', undefined],
		['cp_restart', {}, 'Restart', undefined],
		['cp_next', {}, 'Next', undefined],
		['cp_previous', {}, 'Previous', undefined],
		['cp_gain', { mode: 'absolute', db: -6 }, 'SetGain', { db: -6 }],
		['cp_gain', { mode: 'relative', db: -3 }, 'SetGain', { deltaDb: -3 }],
		['cp_loop', { mode: 'on' }, 'SetLoop', { loop: true }],
		['cp_loop', { mode: 'off' }, 'SetLoop', { loop: false }],
		['cp_loop', { mode: 'toggle' }, 'SetLoop', { loop: true }], // loop is off now
	]
	for (const [id, options, type, data] of expected) {
		self.sent = []
		await run(self, id, options)
		assert.deepEqual(self.sent, [['CuePlayer', type, data]], id)
	}
	// What CuePlayer would refuse is not sent: said in the log.
	for (const options of [
		{ mode: 'absolute', db: 13 },
		{ mode: 'absolute', db: -61 },
		{ mode: 'relative', db: 0 },
	]) {
		self.sent = []
		await run(self, 'cp_gain', options)
		assert.equal(self.sent.length, 0)
	}
	assert.equal(self.logs.length, 3)
	assert.deepEqual(Object.keys(self.actions).sort(), [
		'cp_clear',
		'cp_gain',
		'cp_loop',
		'cp_next',
		'cp_play_pause',
		'cp_prepare',
		'cp_previous',
		'cp_restart',
		'cp_stop',
		'cp_take',
		'cp_take_cue',
	])
})

test('feedbacks: on air red, ready orange (not on air), playing, loop', async () => {
	const { self } = await instance()
	const fb = (id, options = {}) => self.feedbacks[id].callback({ options })
	assert.equal(fb('cp_on_air', { cue: '' }), true)
	assert.equal(fb('cp_on_air', { cue: 'a' }), true)
	assert.equal(fb('cp_on_air', { cue: 'b' }), false)
	assert.equal(fb('cp_ready', { cue: '' }), true)
	assert.equal(fb('cp_ready', { cue: 'b' }), true)
	assert.equal(fb('cp_playing'), true)
	assert.equal(fb('cp_loop'), false)
	self.cp = parseCp({ ...playing, players: [{ ...playing.players[0], ready: 'a', loop: true }] })
	assert.equal(fb('cp_ready', { cue: '' }), false) // the ready one is on air already
	assert.equal(fb('cp_loop'), true)
	self.cp = null // OBS away
	assert.equal(fb('cp_on_air', { cue: '' }), false)
	assert.equal(fb('cp_playing'), false)
	assert.equal(self.feedbacks.cp_on_air.defaultStyle.bgcolor, 0xe0393a)
	assert.equal(self.feedbacks.cp_ready.defaultStyle.bgcolor, 0xe8930f)
	assert.equal(self.feedbacks.cp_playing.defaultStyle.bgcolor, 0x2fae3c)
})

test('variables: names, numbers, length, and the time worked out here', async () => {
	const { self, variableValues, timeVariables } = await instance()
	assert.deepEqual(Object.keys(self.variables).sort(), [
		'cp_on_air',
		'cp_on_air_elapsed',
		'cp_on_air_number',
		'cp_on_air_time',
		'cp_ready',
		'cp_ready_duration',
		'cp_ready_number',
	])
	const v = variableValues(self)
	assert.equal(v.cp_on_air, 'Opening')
	assert.equal(v.cp_on_air_number, '1')
	assert.equal(v.cp_ready, 'Logo')
	assert.equal(v.cp_ready_number, '2')
	assert.equal(v.cp_ready_duration, '') // a picture: no length
	const t = timeVariables(self)
	assert.equal(t.cp_on_air_time, '01:28')
	assert.equal(t.cp_on_air_elapsed, '00:05')
	self.cp = parseCp({ ...playing, players: [{ ...playing.players[0], onAir: '', ready: 'a' }] })
	assert.equal(variableValues(self).cp_ready_duration, '01:35')
	assert.equal(timeVariables(self).cp_on_air_time, '')
	self.cp = null
	assert.equal(variableValues(self).cp_on_air, '')
	assert.equal(timeVariables(self).cp_on_air_time, '')
})

test('the CuePlayer page of ready buttons uses only its own actions and feedbacks', async () => {
	const { self } = await instance()
	assert.deepEqual(
		self.sections.map((s) => s.id),
		['cueplayer'],
	)
	const ids = Object.keys(self.presets)
	assert.deepEqual(ids, ['cp-take', 'cp-clear', 'cp-previous', 'cp-next', 'cp-play-pause', 'cp-on-air'])
	for (const p of Object.values(self.presets)) {
		for (const a of p.steps[0].down) assert.ok(self.actions[a.actionId], a.actionId)
		for (const f of p.feedbacks) assert.ok(self.feedbacks[f.feedbackId], f.feedbackId)
		for (const m of p.style.text.matchAll(/\$\(remotecontrol:([a-z_]+)\)/g)) assert.ok(self.variables[m[1]], m[1])
	}
})
