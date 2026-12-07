// The dropdowns' choices, from the last lists seen. A value no longer in a list (an item deleted in
// OBS) stays on the button: Companion shows its id, and the plugin answers unknown-id.
import type { DropdownChoice } from '@companion-module/base'
import type ModuleInstance from './main.js'

export const ANY = ''

const KIND: Record<string, string> = { countdown: 'countdown', countup: 'stopwatch', target: 'until', clock: 'clock' }

export function timerChoices(self: ModuleInstance): DropdownChoice<string>[] {
	return (self.known.tm?.timers ?? []).map((t) => ({ id: t.id, label: `${t.name || '(no name)'} · ${KIND[t.kind] ?? t.kind}` }))
}

export function itemChoices(self: ModuleInstance): DropdownChoice<string>[] {
	return (self.known.qo?.items ?? []).map((i, n) => ({
		id: i.id,
		label: `${n + 1}. ${i.title || '(empty)'}${i.template ? ` · ${i.template}` : ''}`,
	}))
}

// "1 Opening", as CuePlayer's panel; a cue whose file is missing says so (it cannot go on air).
export function cueLabel(c: { number: string; name: string }): string {
	return [c.number.trim(), c.name.trim()].filter(Boolean).join(' ')
}
export function cueChoices(self: ModuleInstance): DropdownChoice<string>[] {
	return (self.known.cp?.cues ?? []).map((c) => ({
		id: c.id,
		label: `${cueLabel(c) || '(no name)'}${c.missing ? ' (file missing)' : ''}`,
	}))
}

export function presetChoices(self: ModuleInstance): DropdownChoice<string>[] {
	return (self.known.em?.presets ?? []).map((p) => ({ id: p.id, label: p.name || '(no name)' }))
}

export function outputChoices(self: ModuleInstance): DropdownChoice<string>[] {
	return (self.known.em?.outputs ?? []).map((o) => ({ id: o.id, label: o.name || o.id }))
}

export function inputChoices(self: ModuleInstance): DropdownChoice<string>[] {
	return (self.known.em?.inputs ?? []).map((i) => ({ id: i.id, label: i.name || i.id }))
}

// The OBS scenes of the PGM column: EasyMatrix's custom scenes and sources are not.
export function sceneChoices(self: ModuleInstance): DropdownChoice<string>[] {
	return (self.known.em?.inputs ?? []).filter((i) => i.kind === 'scene').map((i) => ({ id: i.id, label: i.name || i.id }))
}

export const first = (choices: DropdownChoice<string>[]): string => choices[0]?.id ?? ''
