// Feedbacks in the suite's colours (YearNorth-UI, section 2.2): red on air, orange ready for the
// TAKE, green running. All boolean: the style is the user's to change.
import type { CompanionFeedbackDefinitions, SomeCompanionFeedbackInputField } from '@companion-module/base'
import type ModuleInstance from './main.js'
import type { ModuleSchema } from './main.js'
import type { VendorName } from './obs.js'
import { phase } from './timer-time.js'
import { ANY, cueChoices, first, inputChoices, itemChoices, outputChoices, presetChoices, sceneChoices, timerChoices } from './choices.js'

export const COLORS = {
	onAir: 0xe0393a,
	pending: 0xe8930f,
	onPending: 0x1b1305, // Text on orange.
	live: 0x2fae3c,
	warning: 0xffb020,
	accent: 0x4c7fe0,
	surface: 0x2d2f37,
	text: 0xe9eaf0,
	white: 0xffffff,
	black: 0x000000,
}
export const ON_AIR = { bgcolor: COLORS.onAir, color: COLORS.white }
export const READY = { bgcolor: COLORS.pending, color: COLORS.onPending }
export const RUNNING = { bgcolor: COLORS.live, color: COLORS.white }
export const WARNING = { bgcolor: COLORS.warning, color: COLORS.onPending }
export const ACCENT = { bgcolor: COLORS.accent, color: COLORS.white }

export const FEEDBACKS_OF: Record<VendorName, string[]> = {
	TimeManager: ['tm_on_air', 'tm_ready', 'tm_running', 'tm_phase', 'tm_message_visible'],
	QuickOverlay: ['qo_on_air', 'qo_ready'],
	CuePlayer: ['cp_on_air', 'cp_ready', 'cp_playing', 'cp_loop'],
	EasyMatrix: [
		'em_preset_active',
		'em_preset_prepared',
		'em_route_on_air',
		'em_route_next',
		'em_pending_take',
		'em_mode',
		'em_frozen',
		'em_program_on_air',
		'em_program_next',
	],
}

type Defs = CompanionFeedbackDefinitions<ModuleSchema['feedbacks']>
const str = (v: unknown): string => (typeof v === 'string' ? v : '')

function dropdown(id: string, label: string, choices: { id: string; label: string }[], any?: string): SomeCompanionFeedbackInputField {
	const all = any ? [{ id: ANY, label: any }, ...choices] : choices
	return { type: 'dropdown', id, label, choices: all, default: any ? ANY : first(choices) }
}

function timeManager(self: ModuleInstance): Defs {
	const timers = timerChoices(self)
	const timer = dropdown('timer', 'Timer', timers)
	const find = (id: unknown) => self.tm?.timers.find((t) => t.id === id)
	return {
		tm_on_air: {
			type: 'boolean',
			name: 'TimeManager: timer on air',
			defaultStyle: ON_AIR,
			options: [dropdown('timer', 'Timer', timers, 'Any timer')],
			callback: (f) => !!self.tm?.onAir && (f.options.timer === ANY || self.tm.onAir === f.options.timer),
		},
		tm_ready: {
			type: 'boolean',
			name: 'TimeManager: timer ready',
			description: 'Ready for the TAKE and not on air.',
			defaultStyle: READY,
			options: [dropdown('timer', 'Timer', timers, 'Any timer')],
			callback: (f) => {
				const tm = self.tm
				if (!tm?.ready || tm.ready === tm.onAir) return false
				return f.options.timer === ANY || tm.ready === f.options.timer
			},
		},
		tm_running: {
			type: 'boolean',
			name: 'TimeManager: timer running',
			defaultStyle: RUNNING,
			options: [timer],
			callback: (f) => find(f.options.timer)?.running === true,
		},
		tm_phase: {
			type: 'boolean',
			name: 'TimeManager: time nearly up',
			description: 'A countdown or "until" timer past its warning, its last part, or over time.',
			defaultStyle: WARNING,
			options: [
				timer,
				{
					type: 'dropdown',
					id: 'phase',
					label: 'When',
					choices: [
						{ id: 'warning', label: 'Warning (amber)' },
						{ id: 'danger', label: 'Last part (red)' },
						{ id: 'overtime', label: 'Over time' },
						{ id: 'warning+', label: 'Warning or later' },
						{ id: 'danger+', label: 'Last part or over time' },
					],
					default: 'warning+',
				},
			],
			callback: (f) => {
				const t = find(f.options.timer)
				if (!t) return false
				const p = phase(t, self.obsNow())
				const want = str(f.options.phase)
				if (want === 'warning+') return p !== 'normal'
				if (want === 'danger+') return p === 'danger' || p === 'overtime'
				return p === want
			},
		},
		tm_message_visible: {
			type: 'boolean',
			name: 'TimeManager: Push Message shown',
			defaultStyle: ON_AIR,
			options: [],
			callback: () => self.tm?.message.visible === true,
		},
	}
}

function quickOverlay(self: ModuleInstance): Defs {
	const items = itemChoices(self)
	return {
		qo_on_air: {
			type: 'boolean',
			name: 'QuickOverlay: item on air',
			defaultStyle: ON_AIR,
			options: [dropdown('item', 'Rundown item', items, 'Any item')],
			callback: (f) => !!self.qo?.onAir && (f.options.item === ANY || self.qo.onAir === f.options.item),
		},
		qo_ready: {
			type: 'boolean',
			name: 'QuickOverlay: item ready',
			description: 'Ready for the TAKE and not on air.',
			defaultStyle: READY,
			options: [dropdown('item', 'Rundown item', items, 'Any item')],
			callback: (f) => {
				const qo = self.qo
				if (!qo?.ready || qo.ready === qo.onAir) return false
				return f.options.item === ANY || qo.ready === f.options.item
			},
		},
	}
}

function cuePlayer(self: ModuleInstance): Defs {
	const cues = cueChoices(self)
	return {
		cp_on_air: {
			type: 'boolean',
			name: 'CuePlayer: cue on air',
			defaultStyle: ON_AIR,
			options: [dropdown('cue', 'Cue', cues, 'Any cue')],
			callback: (f) => !!self.cp?.onAir && (f.options.cue === ANY || self.cp.onAir === f.options.cue),
		},
		cp_ready: {
			type: 'boolean',
			name: 'CuePlayer: cue ready',
			description: 'Ready for the TAKE and not on air.',
			defaultStyle: READY,
			options: [dropdown('cue', 'Cue', cues, 'Any cue')],
			callback: (f) => {
				const cp = self.cp
				if (!cp?.ready || cp.ready === cp.onAir) return false
				return f.options.cue === ANY || cp.ready === f.options.cue
			},
		},
		cp_playing: {
			type: 'boolean',
			name: 'CuePlayer: cue playing',
			description: 'A cue on air and not paused.',
			defaultStyle: RUNNING,
			options: [],
			callback: () => self.cp?.playing === true,
		},
		cp_loop: {
			type: 'boolean',
			name: 'CuePlayer: loop on',
			description: 'The cue on air loops.',
			defaultStyle: ACCENT,
			options: [],
			callback: () => !!self.cp?.onAir && self.cp.loop,
		},
	}
}

function easyMatrix(self: ModuleInstance): Defs {
	const preset = dropdown('preset', 'Preset', presetChoices(self))
	const output = dropdown('output', 'Output', outputChoices(self))
	const input = dropdown('input', 'Input', inputChoices(self))
	const scene = dropdown('scene', 'Scene', sceneChoices(self))
	const presetOf = (id: unknown) => self.em?.presets.find((p) => p.id === id)
	const outputOf = (id: unknown) => self.em?.outputs.find((o) => o.id === id)
	return {
		em_preset_active: {
			type: 'boolean',
			name: 'EasyMatrix: preset on air',
			description: 'The routes on air are this preset.',
			defaultStyle: ON_AIR,
			options: [preset],
			callback: (f) => presetOf(f.options.preset)?.active === true,
		},
		em_preset_prepared: {
			type: 'boolean',
			name: 'EasyMatrix: preset prepared',
			description: 'The next TAKE puts it on air.',
			defaultStyle: READY,
			options: [preset],
			callback: (f) => presetOf(f.options.preset)?.prepared === true,
		},
		em_route_on_air: {
			type: 'boolean',
			name: 'EasyMatrix: input on air on an output',
			defaultStyle: ON_AIR,
			options: [output, input],
			callback: (f) => {
				const o = outputOf(f.options.output)
				return !!o && !o.onAir.black && o.onAir.input === f.options.input
			},
		},
		em_route_next: {
			type: 'boolean',
			name: 'EasyMatrix: input prepared on an output',
			description: 'In Preview, the next TAKE puts it on air there.',
			defaultStyle: READY,
			options: [output, input],
			callback: (f) => {
				const o = outputOf(f.options.output)
				return !!o?.next && !o.next.black && o.next.input === f.options.input
			},
		},
		em_pending_take: {
			type: 'boolean',
			name: 'EasyMatrix: TAKE waiting',
			description: 'In Preview, something is prepared for the TAKE.',
			defaultStyle: READY,
			options: [],
			callback: () => self.em?.pendingTake === true,
		},
		em_mode: {
			type: 'boolean',
			name: 'EasyMatrix: mode',
			defaultStyle: READY,
			options: [
				{
					type: 'dropdown',
					id: 'mode',
					label: 'Mode',
					choices: [
						{ id: 'preview', label: 'Preview' },
						{ id: 'direct', label: 'Direct' },
					],
					default: 'preview',
				},
			],
			callback: (f) => !!self.em && self.em.mode === f.options.mode,
		},
		em_frozen: {
			type: 'boolean',
			name: 'EasyMatrix: output frozen',
			defaultStyle: ACCENT,
			options: [output],
			callback: (f) => outputOf(f.options.output)?.frozen === true,
		},
		em_program_on_air: {
			type: 'boolean',
			name: 'EasyMatrix: PGM scene on air',
			description: 'The scene on OBS\'s Program, with the PGM column on.',
			defaultStyle: ON_AIR,
			options: [scene],
			callback: (f) => !!self.em?.program.column && self.em.program.scene === f.options.scene,
		},
		em_program_next: {
			type: 'boolean',
			name: 'EasyMatrix: PGM scene prepared',
			description: 'The scene prepared for the TAKE, or waiting for OBS\'s transition.',
			defaultStyle: READY,
			options: [scene],
			callback: (f) => !!self.em?.program.column && !!self.em.program.next && self.em.program.next === f.options.scene,
		},
	}
}

export function UpdateFeedbacks(self: ModuleInstance): void {
	self.setFeedbackDefinitions({
		...(self.found.has('EasyMatrix') ? easyMatrix(self) : {}),
		...(self.found.has('QuickOverlay') ? quickOverlay(self) : {}),
		...(self.found.has('TimeManager') ? timeManager(self) : {}),
		...(self.found.has('CuePlayer') ? cuePlayer(self) : {}),
	})
}
