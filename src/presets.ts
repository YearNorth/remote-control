// Ready buttons, one section per plugin found, made from its current lists. The texts use this
// connection's variables: Companion puts the connection's own name in "$(remotecontrol:…)" when a
// preset is placed, and keeps it right when the connection is renamed.
import type {
	CompanionButtonStyleProps,
	CompanionPresetDefinitions,
	CompanionPresetGroup,
	CompanionPresetSection,
	CompanionSimplePresetDefinition,
	CompanionOptionValues,
} from '@companion-module/base'
import type ModuleInstance from './main.js'
import type { ModuleSchema } from './main.js'
import { keyOf } from './state.js'
import { ANY } from './choices.js'
import { ACCENT, COLORS, ON_AIR, READY, RUNNING, WARNING } from './feedbacks.js'

type Preset = CompanionSimplePresetDefinition<ModuleSchema>
type Fb = { feedbackId: string; options: CompanionOptionValues; style: Partial<CompanionButtonStyleProps> }

const variable = (name: string) => `$(remotecontrol:${name})`

function button(
	name: string,
	text: string,
	actions: { actionId: string; options: CompanionOptionValues }[],
	feedbacks: Fb[] = [],
	style: Partial<CompanionButtonStyleProps> = {},
): Preset {
	return {
		type: 'simple',
		name,
		style: { text, size: 'auto', color: COLORS.white, bgcolor: COLORS.black, show_topbar: false, ...style },
		steps: [{ down: actions as Preset['steps'][0]['down'], up: [] }],
		feedbacks: feedbacks as Preset['feedbacks'],
	}
}

const TAKE_STYLE = { bgcolor: COLORS.surface, color: COLORS.white, size: '24' as const }

class Builder {
	sections: CompanionPresetSection<ModuleSchema>[] = []
	presets: CompanionPresetDefinitions<ModuleSchema> = {}
	#groups: CompanionPresetGroup<ModuleSchema>[] = []

	add(id: string, preset: Preset): string {
		this.presets[id] = preset
		return id
	}
	group(id: string, name: string, ids: string[], description?: string): void {
		if (ids.length) this.#groups.push({ id, type: 'simple', name, presets: ids, ...(description ? { description } : {}) })
	}
	section(id: string, name: string, description: string): void {
		if (this.#groups.length) this.sections.push({ id, name, description, definitions: this.#groups })
		this.#groups = []
	}
}

function easyMatrix(self: ModuleInstance, b: Builder): void {
	const em = self.known.em
	b.group('em-control', 'TAKE and mode', [
		b.add(
			'em-take',
			button('TAKE', 'TAKE', [{ actionId: 'em_take', options: {} }], [{ feedbackId: 'em_pending_take', options: {}, style: ON_AIR }], TAKE_STYLE),
		),
		b.add('em-discard', button('Discard', 'Discard', [{ actionId: 'em_discard', options: {} }], [{ feedbackId: 'em_pending_take', options: {}, style: READY }])),
		b.add(
			'em-direct',
			button('Direct', 'Direct', [{ actionId: 'em_mode', options: { mode: 'direct' } }], [{ feedbackId: 'em_mode', options: { mode: 'direct' }, style: ACCENT }]),
		),
		b.add(
			'em-preview',
			button('Preview', 'Preview', [{ actionId: 'em_mode', options: { mode: 'preview' } }], [{ feedbackId: 'em_mode', options: { mode: 'preview' }, style: READY }]),
		),
	])
	b.group(
		'em-presets',
		'Presets',
		(em?.presets ?? []).map((p) =>
			b.add(
				`em-preset-${keyOf(p.id)}`,
				button(
					p.name,
					p.name,
					[{ actionId: 'em_recall', options: { preset: p.id } }],
					[
						{ feedbackId: 'em_preset_prepared', options: { preset: p.id }, style: READY },
						{ feedbackId: 'em_preset_active', options: { preset: p.id }, style: ON_AIR },
					],
				),
			),
		),
		'The click on the preset: on air in Direct, prepared in Preview. Red on air, orange prepared.',
	)
	if (em?.program.column) {
		b.group(
			'em-program',
			'PGM column',
			em.inputs
				.filter((i) => i.kind === 'scene')
				.map((i) =>
					b.add(
						`em-pgm-${keyOf(i.id)}`,
						button(
							`PGM ${i.name}`,
							`PGM\n${i.name}`,
							[{ actionId: 'em_route_program', options: { scene: i.id } }],
							[
								{ feedbackId: 'em_program_next', options: { scene: i.id }, style: READY },
								{ feedbackId: 'em_program_on_air', options: { scene: i.id }, style: ON_AIR },
							],
						),
					),
				),
		)
	}
	b.group(
		'em-freeze',
		'Freeze',
		(em?.outputs ?? []).map((o) =>
			b.add(
				`em-freeze-${keyOf(o.id)}`,
				button(
					`Freeze ${o.name}`,
					`${variable(`em_out_${keyOf(o.id)}_name`)}\nFreeze`,
					[{ actionId: 'em_freeze', options: { output: o.id, mode: 'toggle' } }],
					[{ feedbackId: 'em_frozen', options: { output: o.id }, style: ACCENT }],
				),
			),
		),
	)
	for (const o of em?.outputs ?? []) {
		const k = keyOf(o.id)
		b.group(
			`em-route-${k}`,
			`Route to ${o.name}`,
			em!.inputs.map((i) =>
				b.add(
					`em-route-${k}-${keyOf(i.id)}`,
					button(
						`${o.name}: ${i.name}`,
						`${variable(`em_out_${k}_name`)}\n${i.name}`,
						[{ actionId: 'em_route', options: { output: o.id, input: i.id } }],
						[
							{ feedbackId: 'em_route_next', options: { output: o.id, input: i.id }, style: READY },
							{ feedbackId: 'em_route_on_air', options: { output: o.id, input: i.id }, style: ON_AIR },
						],
					),
				),
			),
			'The crosspoints of this output: red on air, orange prepared.',
		)
	}
	b.section('easymatrix', 'EasyMatrix', 'Presets, routes, the PGM column and freeze, as in the panel.')
}

function quickOverlay(self: ModuleInstance, b: Builder): void {
	const qo = self.known.qo
	b.group('qo-control', 'TAKE row', [
		b.add(
			'qo-take',
			button(
				'TAKE',
				`TAKE\n${variable('qo_ready')}`,
				[{ actionId: 'qo_take', options: {} }],
				[{ feedbackId: 'qo_ready', options: { item: ANY }, style: READY }],
				{ ...TAKE_STYLE, size: 'auto' },
			),
		),
		b.add(
			'qo-clear',
			button('Clear', 'Clear', [{ actionId: 'qo_clear', options: {} }], [{ feedbackId: 'qo_on_air', options: { item: ANY }, style: ON_AIR }]),
		),
		b.add('qo-continue', button('Continue', 'Continue', [{ actionId: 'qo_continue', options: {} }])),
		b.add('qo-next', button('Next', 'Next', [{ actionId: 'qo_next', options: {} }])),
		b.add('qo-on-air', button('Title on air', `ON AIR\n${variable('qo_on_air')}`, [], [{ feedbackId: 'qo_on_air', options: { item: ANY }, style: ON_AIR }])),
	])
	b.group(
		'qo-items',
		'Rundown',
		(qo?.items ?? []).map((i) =>
			b.add(
				`qo-item-${keyOf(i.id)}`,
				button(
					i.title,
					i.title,
					[{ actionId: 'qo_take_item', options: { item: i.id } }],
					[
						{ feedbackId: 'qo_ready', options: { item: i.id }, style: READY },
						{ feedbackId: 'qo_on_air', options: { item: i.id }, style: ON_AIR },
					],
				),
			),
		),
		'Each row on air with one press. Red on air, orange ready.',
	)
	b.section('quickoverlay', 'QuickOverlay', 'The TAKE row and the rundown, as in the panel.')
}

function timeManager(self: ModuleInstance, b: Builder): void {
	const tm = self.known.tm
	b.group('tm-control', 'TAKE row and message', [
		b.add(
			'tm-take',
			button(
				'TAKE',
				`TAKE\n${variable('tm_ready')}`,
				[{ actionId: 'tm_take', options: {} }],
				[{ feedbackId: 'tm_ready', options: { timer: ANY }, style: READY }],
				{ ...TAKE_STYLE, size: 'auto' },
			),
		),
		b.add('tm-clear', button('Clear', 'Clear', [{ actionId: 'tm_clear', options: {} }], [{ feedbackId: 'tm_on_air', options: { timer: ANY }, style: ON_AIR }])),
		b.add(
			'tm-on-air',
			button(
				'Timer on air',
				`${variable('tm_on_air')}\n${variable('tm_on_air_time')}`,
				[],
				[{ feedbackId: 'tm_on_air', options: { timer: ANY }, style: ON_AIR }],
			),
		),
		b.add(
			'tm-message',
			button(
				'Push Message',
				'Message',
				[{ actionId: 'tm_message_visible', options: { mode: 'toggle' } }],
				[{ feedbackId: 'tm_message_visible', options: {}, style: ON_AIR }],
			),
		),
	])
	for (const t of tm?.timers ?? []) {
		const k = keyOf(t.id)
		const timer = { timer: t.id }
		const time = button(
			`${t.name}: take`,
			`${variable(`tm_${k}_name`)}\n${variable(`tm_${k}_time`)}`,
			[{ actionId: 'tm_take_timer', options: timer }],
			[
				{ feedbackId: 'tm_ready', options: timer, style: READY },
				{ feedbackId: 'tm_on_air', options: timer, style: ON_AIR },
			],
		)
		const ids = [b.add(`tm-${k}-take`, time)]
		if (t.kind === 'countdown' || t.kind === 'countup') {
			ids.push(
				b.add(
					`tm-${k}-toggle`,
					button(
						`${t.name}: start / pause`,
						`${variable(`tm_${k}_time`)}\n▶ ‖`,
						[{ actionId: 'tm_toggle', options: timer }],
						[
							{ feedbackId: 'tm_running', options: timer, style: RUNNING },
							...(t.kind === 'countdown'
								? [{ feedbackId: 'tm_phase', options: { ...timer, phase: 'warning' }, style: WARNING }]
								: []),
							...(t.kind === 'countdown'
								? [{ feedbackId: 'tm_phase', options: { ...timer, phase: 'danger+' }, style: ON_AIR }]
								: []),
						],
					),
				),
				b.add(`tm-${k}-reset`, button(`${t.name}: reset`, 'Reset', [{ actionId: 'tm_reset', options: timer }])),
				b.add(`tm-${k}-plus`, button(`${t.name}: +1 min`, '+1 min', [{ actionId: 'tm_adjust', options: { ...timer, seconds: 60 } }])),
				b.add(`tm-${k}-minus`, button(`${t.name}: −1 min`, '−1 min', [{ actionId: 'tm_adjust', options: { ...timer, seconds: -60 } }])),
				b.add(
					`tm-${k}-slower`,
					button(`${t.name}: slower`, `Slower\n${variable(`tm_${k}_speed`)}%`, [{ actionId: 'tm_rate_step', options: { ...timer, direction: 'slower' } }]),
				),
				b.add(
					`tm-${k}-faster`,
					button(`${t.name}: faster`, `Faster\n${variable(`tm_${k}_speed`)}%`, [{ actionId: 'tm_rate_step', options: { ...timer, direction: 'faster' } }]),
				),
			)
		}
		b.group(`tm-timer-${k}`, t.name || 'Timer', ids)
	}
	b.section('timemanager', 'TimeManager', 'The TAKE row, the message to the speaker and each timer.')
}

function cuePlayer(b: Builder): void {
	b.group('cp-control', 'TAKE row', [
		b.add(
			'cp-take',
			button(
				'TAKE',
				`TAKE\n${variable('cp_ready')}`,
				[{ actionId: 'cp_take', options: {} }],
				[{ feedbackId: 'cp_ready', options: { cue: ANY }, style: READY }],
				{ ...TAKE_STYLE, size: 'auto' },
			),
		),
		b.add('cp-clear', button('Clear', 'Clear', [{ actionId: 'cp_clear', options: {} }], [{ feedbackId: 'cp_on_air', options: { cue: ANY }, style: ON_AIR }])),
		b.add('cp-previous', button('Previous', 'Previous', [{ actionId: 'cp_previous', options: {} }])),
		b.add('cp-next', button('Next', 'Next', [{ actionId: 'cp_next', options: {} }])),
		b.add(
			'cp-play-pause',
			button('Play / pause', '▶ ‖', [{ actionId: 'cp_play_pause', options: {} }], [{ feedbackId: 'cp_playing', options: {}, style: RUNNING }]),
		),
		b.add(
			'cp-on-air',
			button(
				'Cue on air',
				`${variable('cp_on_air')}\n${variable('cp_on_air_time')}`,
				[],
				[{ feedbackId: 'cp_on_air', options: { cue: ANY }, style: ON_AIR }],
			),
		),
	])
	b.section('cueplayer', 'CuePlayer', 'The TAKE row: TAKE with the cue ready, Clear, Previous and Next, play / pause and the time left of the cue on air.')
}

export function UpdatePresets(self: ModuleInstance): void {
	const b = new Builder()
	if (self.found.has('EasyMatrix')) easyMatrix(self, b)
	if (self.found.has('QuickOverlay')) quickOverlay(self, b)
	if (self.found.has('TimeManager')) timeManager(self, b)
	if (self.found.has('CuePlayer')) cuePlayer(b)
	self.setPresetDefinitions(b.sections, b.presets)
}
