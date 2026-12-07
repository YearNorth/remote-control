// One action per request of the plugins (docs/INTEGRATION.md of each), named as in their panels.
// Only the plugins found in OBS have actions.
import type { CompanionActionDefinitions, SomeCompanionActionInputField } from '@companion-module/base'
import type ModuleInstance from './main.js'
import type { ModuleSchema } from './main.js'
import {
	cueChoices,
	first,
	inputChoices,
	itemChoices,
	outputChoices,
	presetChoices,
	sceneChoices,
	timerChoices,
} from './choices.js'

type Defs = CompanionActionDefinitions<ModuleSchema['actions']>
const str = (v: unknown): string => (typeof v === 'string' ? v : v === undefined || v === null ? '' : String(v))

function dropdown(id: string, label: string, choices: { id: string; label: string }[]): SomeCompanionActionInputField {
	return { type: 'dropdown', id, label, choices, default: first(choices) }
}

function timeManager(self: ModuleInstance): Defs {
	const timers = timerChoices(self)
	const timer = dropdown('timer', 'Timer', timers)
	const call = (type: string, data?: Record<string, unknown>) => self.call('TimeManager', type, data)
	const rateOf = (id: string) => self.tm?.timers.find((t) => t.id === id)?.rate ?? 100
	return {
		tm_take: {
			name: 'TimeManager: TAKE',
			description: 'The panel\'s TAKE: the ready timer goes on air.',
			options: [],
			callback: () => call('Take'),
		},
		tm_take_timer: {
			name: 'TimeManager: take a timer',
			description: 'That timer on air at once, as TimeManager\'s TAKE would put it.',
			options: [timer],
			callback: (a) => call('Take', { id: str(a.options.timer) }),
		},
		tm_prepare: {
			name: 'TimeManager: prepare a timer',
			description: 'The timer becomes the ready one, for the next TAKE. What is on air does not change.',
			options: [timer],
			callback: (a) => call('Prepare', { id: str(a.options.timer) }),
		},
		tm_clear: {
			name: 'TimeManager: Clear',
			description: 'The timer on air goes off air. It keeps counting.',
			options: [],
			callback: () => call('Clear'),
		},
		tm_start: {
			name: 'TimeManager: start',
			options: [timer],
			callback: (a) => call('Start', { id: str(a.options.timer) }),
		},
		tm_pause: {
			name: 'TimeManager: pause',
			options: [timer],
			callback: (a) => call('Pause', { id: str(a.options.timer) }),
		},
		tm_toggle: {
			name: 'TimeManager: start / pause',
			description: 'Starts the timer if it is stopped, pauses it if it runs.',
			options: [timer],
			callback: (a) => {
				const id = str(a.options.timer)
				const running = self.tm?.timers.find((t) => t.id === id)?.running === true
				return call(running ? 'Pause' : 'Start', { id })
			},
		},
		tm_reset: {
			name: 'TimeManager: reset',
			description: 'Back to the start, stopped, normal speed.',
			options: [timer],
			callback: (a) => call('Reset', { id: str(a.options.timer) }),
		},
		tm_adjust: {
			name: 'TimeManager: add or take time',
			description: 'A countdown gets more (or less) time left, a stopwatch more (or less) time gone.',
			options: [
				timer,
				{ type: 'number', id: 'seconds', label: 'Seconds (negative to take)', default: 60, min: -3600, max: 3600, step: 1, asInteger: true },
			],
			callback: (a) => {
				const seconds = Math.trunc(Number(a.options.seconds))
				if (!seconds) {
					self.log('warn', 'TimeManager: add or take time: 0 seconds, nothing to do')
					return
				}
				return call('Adjust', { id: str(a.options.timer), ms: seconds * 1000 })
			},
		},
		tm_rate: {
			name: 'TimeManager: set speed',
			description: 'The timer\'s speed in percent: 100 is real time. What is shown does not jump.',
			options: [timer, { type: 'number', id: 'rate', label: 'Speed (%)', default: 100, min: 80, max: 125, step: 5, asInteger: true }],
			callback: (a) => call('SetRate', { id: str(a.options.timer), rate: Math.round(Number(a.options.rate)) }),
		},
		tm_rate_step: {
			name: 'TimeManager: faster / slower',
			description: 'One step of 5%, as the panel\'s buttons, from 80% to 125%.',
			options: [
				timer,
				{
					type: 'dropdown',
					id: 'direction',
					label: 'Direction',
					choices: [
						{ id: 'faster', label: 'Faster (+5%)' },
						{ id: 'slower', label: 'Slower (−5%)' },
					],
					default: 'faster',
				},
			],
			callback: (a) => {
				const id = str(a.options.timer)
				const now = rateOf(id)
				const next = Math.min(125, Math.max(80, now + (a.options.direction === 'slower' ? -5 : 5)))
				if (next === now) return
				return call('SetRate', { id, rate: next })
			},
		},
		tm_message: {
			name: 'TimeManager: Push Message text',
			description: 'The message to the speaker. Variables can be used in the text.',
			options: [
				{ type: 'textinput', id: 'text', label: 'Text', default: '', useVariables: true },
				{
					type: 'dropdown',
					id: 'visible',
					label: 'Then',
					choices: [
						{ id: 'keep', label: 'Leave it shown or hidden as it is' },
						{ id: 'show', label: 'Show it' },
						{ id: 'hide', label: 'Hide it' },
					],
					default: 'keep',
				},
			],
			callback: (a) => {
				const data: Record<string, unknown> = { text: str(a.options.text) }
				if (a.options.visible === 'show') data.visible = true
				if (a.options.visible === 'hide') data.visible = false
				return call('SetMessage', data)
			},
		},
		tm_message_visible: {
			name: 'TimeManager: show / hide Push Message',
			options: [
				{
					type: 'dropdown',
					id: 'mode',
					label: 'Message',
					choices: [
						{ id: 'toggle', label: 'Show / hide' },
						{ id: 'show', label: 'Show' },
						{ id: 'hide', label: 'Hide' },
					],
					default: 'toggle',
				},
			],
			callback: (a) => {
				const visible = a.options.mode === 'toggle' ? !(self.tm?.message.visible ?? false) : a.options.mode === 'show'
				return call('SetMessage', { visible })
			},
		},
	}
}

function quickOverlay(self: ModuleInstance): Defs {
	const item = dropdown('item', 'Rundown item', itemChoices(self))
	const call = (type: string, data?: Record<string, unknown>) => self.call('QuickOverlay', type, data)
	return {
		qo_take: {
			name: 'QuickOverlay: TAKE',
			description: 'The panel\'s TAKE: the ready item on air, or the title on air updated.',
			options: [],
			callback: () => call('Take'),
		},
		qo_take_item: {
			name: 'QuickOverlay: take an item',
			description: 'That item on air at once; then the selection moves to the next one, as with TAKE.',
			options: [item],
			callback: (a) => call('Take', { id: str(a.options.item) }),
		},
		qo_prepare: {
			name: 'QuickOverlay: prepare an item',
			description: 'The item becomes the ready one, for the next TAKE. What is on air does not change.',
			options: [item],
			callback: (a) => call('Prepare', { id: str(a.options.item) }),
		},
		qo_clear: {
			name: 'QuickOverlay: Clear',
			description: 'The title on air goes out.',
			options: [],
			callback: () => call('Clear'),
		},
		qo_continue: {
			name: 'QuickOverlay: Continue',
			description: 'The title on air goes to its next step; after the last one it goes out.',
			options: [],
			callback: () => call('Continue'),
		},
		qo_next: {
			name: 'QuickOverlay: Next',
			description: 'The ready item moves to the next row of the rundown.',
			options: [],
			callback: () => call('Next'),
		},
	}
}

function cuePlayer(self: ModuleInstance): Defs {
	const cue = dropdown('cue', 'Cue', cueChoices(self))
	const call = (type: string, data?: Record<string, unknown>) => self.call('CuePlayer', type, data)
	const simple = (name: string, description: string, type: string): Defs[string] => ({
		name: `CuePlayer: ${name}`,
		description,
		options: [],
		callback: () => call(type),
	})
	return {
		cp_take: simple('TAKE', 'The panel\'s TAKE: the ready cue goes on air; then the next one is ready.', 'Take'),
		cp_take_cue: {
			name: 'CuePlayer: take a cue',
			description: 'That cue on air at once, as CuePlayer\'s TAKE would put it. Not with its file missing.',
			options: [cue],
			callback: (a) => call('Take', { id: str(a.options.cue) }),
		},
		cp_prepare: {
			name: 'CuePlayer: prepare a cue',
			description: 'The cue becomes the ready one, for the next TAKE. What is on air does not change.',
			options: [cue],
			callback: (a) => call('Prepare', { id: str(a.options.cue) }),
		},
		cp_clear: simple('Clear', 'The cue on air goes off air with the TAKE transition.', 'Clear'),
		cp_stop: simple('Stop', 'The cue on air goes off air at once, without the transition.', 'Stop'),
		cp_play_pause: simple('play / pause', 'Pauses or plays the cue on air; with nothing on air it is TAKE.', 'PlayPause'),
		cp_restart: simple('restart', 'The cue on air starts again from its In point.', 'Restart'),
		cp_next: simple('Next', 'The cue after the ready one becomes ready. Nothing goes on air.', 'Next'),
		cp_previous: simple('Previous', 'The cue before the ready one becomes ready. Nothing goes on air.', 'Previous'),
		cp_gain: {
			name: 'CuePlayer: gain',
			description: 'The gain of the cue on air, from −60 to +12 dB, saved with the cue. Not on a picture.',
			options: [
				{
					type: 'dropdown',
					id: 'mode',
					label: 'Set',
					choices: [
						{ id: 'absolute', label: 'To a value' },
						{ id: 'relative', label: 'Up or down by' },
					],
					default: 'relative',
				},
				{ type: 'number', id: 'db', label: 'dB', default: 1, min: -72, max: 72, step: 0.5 },
			],
			callback: (a) => {
				const db = Number(a.options.db)
				if (!Number.isFinite(db)) return
				if (a.options.mode === 'absolute') {
					if (db < -60 || db > 12) {
						self.log('warn', 'CuePlayer: gain: the value must be from −60 to +12 dB')
						return
					}
					return call('SetGain', { db })
				}
				if (db === 0) {
					self.log('warn', 'CuePlayer: gain: 0 dB, nothing to do')
					return
				}
				return call('SetGain', { deltaDb: db })
			},
		},
		cp_loop: {
			name: 'CuePlayer: loop',
			description: 'On: the cue on air starts again from its In point at its end. Off: back to the end it had.',
			options: [
				{
					type: 'dropdown',
					id: 'mode',
					label: 'Loop',
					choices: [
						{ id: 'toggle', label: 'On / off' },
						{ id: 'on', label: 'On' },
						{ id: 'off', label: 'Off' },
					],
					default: 'toggle',
				},
			],
			callback: (a) => {
				const loop = a.options.mode === 'toggle' ? !(self.cp?.loop ?? false) : a.options.mode === 'on'
				return call('SetLoop', { loop })
			},
		},
	}
}

function easyMatrix(self: ModuleInstance): Defs {
	const preset = dropdown('preset', 'Preset', presetChoices(self))
	const output = dropdown('output', 'Output', outputChoices(self))
	const call = (type: string, data?: Record<string, unknown>) => self.call('EasyMatrix', type, data)
	return {
		em_take: {
			name: 'EasyMatrix: TAKE',
			description: 'The panel\'s TAKE, in Preview: what is prepared goes on air.',
			options: [],
			callback: () => call('Take'),
		},
		em_take_preset: {
			name: 'EasyMatrix: take a preset',
			description: 'That preset on air: as its click in Direct; in Preview prepared and taken at once.',
			options: [preset],
			callback: (a) => call('Take', { id: str(a.options.preset) }),
		},
		em_recall: {
			name: 'EasyMatrix: recall a preset',
			description: 'The click on a preset: on air in Direct, prepared in Preview.',
			options: [preset],
			callback: (a) => call('RecallPreset', { id: str(a.options.preset) }),
		},
		em_prepare: {
			name: 'EasyMatrix: load a preset into Preview',
			description: 'Preview on, and the preset prepared for the next TAKE. Nothing on air changes.',
			options: [preset],
			callback: (a) => call('Prepare', { id: str(a.options.preset) }),
		},
		em_discard: {
			name: 'EasyMatrix: Discard',
			description: 'What was prepared is forgotten.',
			options: [],
			callback: () => call('Discard'),
		},
		em_route: {
			name: 'EasyMatrix: route',
			description: 'The click on a crosspoint: on air in Direct, prepared in Preview. Black is not offered.',
			options: [output, dropdown('input', 'Input', inputChoices(self))],
			callback: (a) => call('Route', { output: str(a.options.output), input: str(a.options.input) }),
		},
		em_route_program: {
			name: 'EasyMatrix: PGM scene',
			description: 'The click in the PGM column: an OBS scene on Program, or prepared in Preview. Only with the column on.',
			options: [dropdown('scene', 'Scene', sceneChoices(self))],
			callback: (a) => call('RouteProgram', { scene: str(a.options.scene) }),
		},
		em_mode: {
			name: 'EasyMatrix: Direct / Preview',
			description: 'Changing mode forgets what was prepared, as in the panel.',
			options: [
				{
					type: 'dropdown',
					id: 'mode',
					label: 'Mode',
					choices: [
						{ id: 'toggle', label: 'Switch' },
						{ id: 'direct', label: 'Direct' },
						{ id: 'preview', label: 'Preview' },
					],
					default: 'toggle',
				},
			],
			callback: (a) => {
				const mode = a.options.mode === 'toggle' ? (self.em?.mode === 'preview' ? 'direct' : 'preview') : str(a.options.mode)
				return call('SetMode', { mode })
			},
		},
		em_freeze: {
			name: 'EasyMatrix: freeze',
			description: 'The output holds its last frame; off shows what is on air now. On a canvas, the whole canvas. Only on a running output.',
			options: [
				output,
				{
					type: 'dropdown',
					id: 'mode',
					label: 'Freeze',
					choices: [
						{ id: 'toggle', label: 'On / off' },
						{ id: 'on', label: 'On' },
						{ id: 'off', label: 'Off' },
					],
					default: 'toggle',
				},
			],
			callback: (a) => {
				const id = str(a.options.output)
				const frozen =
					a.options.mode === 'toggle' ? !(self.em?.outputs.find((o) => o.id === id)?.frozen ?? false) : a.options.mode === 'on'
				return call('SetFreeze', { output: id, frozen })
			},
		},
	}
}

export function UpdateActions(self: ModuleInstance): void {
	self.setActionDefinitions({
		...(self.found.has('EasyMatrix') ? easyMatrix(self) : {}),
		...(self.found.has('QuickOverlay') ? quickOverlay(self) : {}),
		...(self.found.has('TimeManager') ? timeManager(self) : {}),
		...(self.found.has('CuePlayer') ? cuePlayer(self) : {}),
	})
}
