// Variables: what is on air and ready in each plugin, and per timer and per output their name and
// what they show. Per item variables carry a short key made from the item's stable id (keyOf), so
// a button keeps showing its timer or output when it is renamed or moved.
import type { CompanionVariableDefinitions, CompanionVariableValues } from '@companion-module/base'
import type ModuleInstance from './main.js'
import type { ModuleSchema } from './main.js'
import { keyOf } from './state.js'
import { display, formatDuration, phase } from './timer-time.js'
import { elapsedText, remainingText } from './cue-time.js'

export function UpdateVariableDefinitions(self: ModuleInstance): void {
	const defs: CompanionVariableDefinitions<ModuleSchema['variables']> = {}
	if (self.found.has('EasyMatrix')) {
		defs.em_mode = { name: 'EasyMatrix: mode (Direct or Preview)' }
		defs.em_pending_take = { name: 'EasyMatrix: TAKE waiting (true or false)' }
		defs.em_transition = { name: 'EasyMatrix: TAKE transition (empty: Follow Program)' }
		defs.em_preset_on_air = { name: 'EasyMatrix: preset on air' }
		defs.em_preset_prepared = { name: 'EasyMatrix: preset prepared' }
		defs.em_program_scene = { name: 'EasyMatrix: PGM scene on air' }
		defs.em_program_next = { name: 'EasyMatrix: PGM scene prepared' }
		for (const o of self.known.em?.outputs ?? []) {
			const k = keyOf(o.id)
			defs[`em_out_${k}_name`] = { name: `EasyMatrix output "${o.name}": name` }
			defs[`em_out_${k}_on_air`] = { name: `EasyMatrix output "${o.name}": input on air` }
			defs[`em_out_${k}_next`] = { name: `EasyMatrix output "${o.name}": input prepared` }
		}
	}
	if (self.found.has('QuickOverlay')) {
		defs.qo_on_air = { name: 'QuickOverlay: title on air' }
		defs.qo_on_air_template = { name: 'QuickOverlay: template of the title on air' }
		defs.qo_ready = { name: 'QuickOverlay: title ready' }
		defs.qo_ready_template = { name: 'QuickOverlay: template of the title ready' }
	}
	if (self.found.has('TimeManager')) {
		defs.tm_on_air = { name: 'TimeManager: timer on air' }
		defs.tm_on_air_time = { name: 'TimeManager: time of the timer on air' }
		defs.tm_ready = { name: 'TimeManager: timer ready' }
		defs.tm_ready_time = { name: 'TimeManager: time of the timer ready' }
		defs.tm_message = { name: 'TimeManager: Push Message text' }
		defs.tm_message_visible = { name: 'TimeManager: Push Message shown (true or false)' }
		for (const t of self.known.tm?.timers ?? []) {
			const k = keyOf(t.id)
			defs[`tm_${k}_name`] = { name: `TimeManager timer "${t.name}": name` }
			defs[`tm_${k}_time`] = { name: `TimeManager timer "${t.name}": time shown` }
			defs[`tm_${k}_phase`] = { name: `TimeManager timer "${t.name}": normal, warning, danger or overtime` }
			defs[`tm_${k}_speed`] = { name: `TimeManager timer "${t.name}": speed in percent` }
		}
	}
	if (self.found.has('CuePlayer')) {
		defs.cp_on_air = { name: 'CuePlayer: cue on air' }
		defs.cp_on_air_number = { name: 'CuePlayer: number of the cue on air' }
		defs.cp_on_air_time = { name: 'CuePlayer: time left of the cue on air (empty when its end is not known)' }
		defs.cp_on_air_elapsed = { name: 'CuePlayer: time gone of the cue on air' }
		defs.cp_ready = { name: 'CuePlayer: cue ready' }
		defs.cp_ready_number = { name: 'CuePlayer: number of the cue ready' }
		defs.cp_ready_duration = { name: 'CuePlayer: length of the file of the cue ready' }
	}
	self.setVariableDefinitions(defs)
}

// Everything but the running time (timeVariables), from the live states: empty while OBS is away.
export function variableValues(self: ModuleInstance): CompanionVariableValues {
	const v: CompanionVariableValues = {}
	if (self.found.has('EasyMatrix')) {
		const em = self.em
		const inputName = (id: string) => em?.inputs.find((i) => i.id === id)?.name ?? ''
		const route = (r: { input: string; black: boolean } | null) => (!r ? '' : r.black ? 'Black' : inputName(r.input))
		v.em_mode = em ? (em.mode === 'preview' ? 'Preview' : 'Direct') : ''
		v.em_pending_take = em?.pendingTake ?? false
		v.em_transition = em?.transition ?? ''
		v.em_preset_on_air = em?.presets.find((p) => p.active)?.name ?? ''
		v.em_preset_prepared = em?.presets.find((p) => p.prepared)?.name ?? ''
		v.em_program_scene = em?.program.column ? inputName(em.program.scene) : ''
		v.em_program_next = em?.program.column ? inputName(em.program.next) : ''
		for (const o of self.known.em?.outputs ?? []) {
			const k = keyOf(o.id)
			const live = em?.outputs.find((x) => x.id === o.id)
			v[`em_out_${k}_name`] = live?.name ?? o.name
			v[`em_out_${k}_on_air`] = live ? route(live.onAir) : ''
			v[`em_out_${k}_next`] = live ? route(live.next) : ''
		}
	}
	if (self.found.has('QuickOverlay')) {
		const qo = self.qo
		const onAir = qo?.items.find((i) => i.id === qo.onAir)
		const ready = qo?.items.find((i) => i.id === qo.ready)
		v.qo_on_air = onAir?.title ?? ''
		v.qo_on_air_template = onAir?.template ?? ''
		v.qo_ready = ready?.title ?? ''
		v.qo_ready_template = ready?.template ?? ''
	}
	if (self.found.has('TimeManager')) {
		const tm = self.tm
		v.tm_on_air = tm?.timers.find((t) => t.id === tm.onAir)?.name ?? ''
		v.tm_ready = tm?.timers.find((t) => t.id === tm.ready)?.name ?? ''
		v.tm_message = tm?.message.text ?? ''
		v.tm_message_visible = tm?.message.visible ?? false
		for (const t of self.known.tm?.timers ?? []) {
			const k = keyOf(t.id)
			const live = tm?.timers.find((x) => x.id === t.id)
			v[`tm_${k}_name`] = live?.name ?? t.name
			v[`tm_${k}_speed`] = live && (live.kind === 'countdown' || live.kind === 'countup') ? (live.rate ?? 100) : ''
		}
	}
	if (self.found.has('CuePlayer')) {
		const cp = self.cp
		const onAir = cp?.cues.find((c) => c.id === cp.onAir)
		const ready = cp?.cues.find((c) => c.id === cp.ready)
		v.cp_on_air = onAir?.name ?? ''
		v.cp_on_air_number = onAir?.number ?? ''
		v.cp_ready = ready?.name ?? ''
		v.cp_ready_number = ready?.number ?? ''
		v.cp_ready_duration = ready?.durationMs ? formatDuration(ready.durationMs, false) : ''
	}
	return v
}

// The time each timer shows now, and its phase: these change while timers run.
export function timeVariables(self: ModuleInstance): CompanionVariableValues {
	const v: CompanionVariableValues = {}
	if (self.found.has('CuePlayer')) {
		// Worked out here from the last state: no event comes at every frame.
		const cp = self.cp
		const now = self.obsNow()
		const onAir = !!cp && cp.cues.some((c) => c.id === cp.onAir)
		v.cp_on_air_time = cp && onAir ? remainingText(cp, now) : ''
		v.cp_on_air_elapsed = cp && onAir ? elapsedText(cp, now) : ''
	}
	if (!self.found.has('TimeManager')) return v
	const tm = self.tm
	const now = self.obsNow()
	for (const t of self.known.tm?.timers ?? []) {
		const k = keyOf(t.id)
		const live = tm?.timers.find((x) => x.id === t.id)
		v[`tm_${k}_time`] = live ? display(live, now) : ''
		v[`tm_${k}_phase`] = live ? phase(live, now) : ''
	}
	const onAir = tm?.timers.find((t) => t.id === tm.onAir)
	const ready = tm?.timers.find((t) => t.id === tm.ready)
	v.tm_on_air_time = onAir ? display(onAir, now) : ''
	v.tm_ready_time = ready ? display(ready, now) : ''
	return v
}
