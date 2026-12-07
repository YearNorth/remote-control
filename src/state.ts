// The plugins' states as their GetState and StateChanged give them (docs/INTEGRATION.md of each
// plugin, api 1). obs-websocket carries them through OBS's data, which has no null: a field with
// nothing in it may be missing, so every field is read with a fallback.
import { createHash } from 'node:crypto'
import type { TimerState } from './timer-time.js'
import type { CuePosition } from './cue-time.js'

export const SUPPORTED_API = 1

// ---- TimeManager
export interface TmState {
	ready: string
	onAir: string
	nowMs: number | null
	message: { text: string; visible: boolean }
	timers: TimerState[]
}

// ---- QuickOverlay
export interface QoItem {
	id: string
	title: string
	template: string
}
export interface QoState {
	ready: string
	onAir: string
	items: QoItem[]
}

// ---- CuePlayer: one Player for now, players[0].
export interface CpCue {
	id: string
	number: string
	name: string
	kind: string // media, image
	durationMs?: number // The file's length, when known.
	end: string // stop, hold, loop, next
	gainDb: number
	missing: boolean // Its file is not there: it cannot go on air.
}
export interface CpState extends CuePosition {
	ready: string
	onAir: string
	nowMs: number | null
	loop: boolean
	cues: CpCue[]
}

// ---- EasyMatrix
export interface EmRoute {
	input: string
	black: boolean
}
export interface EmOutput {
	id: string
	name: string
	running: boolean
	onAir: EmRoute
	next: EmRoute | null // Only when something is prepared for it.
	frozen: boolean
	canvas: string
}
export interface EmInput {
	id: string
	name: string
	kind: string // program, scene, source, wide
}
export interface EmPreset {
	id: string
	name: string
	active: boolean
	prepared: boolean
}
export interface EmState {
	mode: 'direct' | 'preview'
	pendingTake: boolean
	transition: string
	outputs: EmOutput[]
	inputs: EmInput[]
	presets: EmPreset[]
	program: { column: boolean; scene: string; next: string }
}

type Json = Record<string, unknown>
const str = (v: unknown): string => (typeof v === 'string' ? v : '')
const bool = (v: unknown): boolean => v === true
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)
const arr = (v: unknown): Json[] => (Array.isArray(v) ? v.filter((x): x is Json => !!x && typeof x === 'object') : [])
const obj = (v: unknown): Json => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : {})

export function parseTm(d: Json): TmState {
	const message = obj(d.message)
	return {
		ready: str(d.ready),
		onAir: str(d.onAir),
		nowMs: num(d.nowMs) ?? null,
		message: { text: str(message.text), visible: bool(message.visible) },
		timers: arr(d.timers)
			.filter((t) => str(t.id))
			.map((t) => ({
				id: str(t.id),
				name: str(t.name),
				kind: str(t.kind) || 'countdown',
				style: str(t.style),
				running: bool(t.running),
				durationMs: num(t.durationMs),
				overtime: typeof t.overtime === 'boolean' ? t.overtime : undefined,
				rate: num(t.rate),
				elapsedMs: num(t.elapsedMs),
				runningSinceMs: num(t.runningSinceMs),
				target: str(t.target) || undefined,
				warningMs: num(t.warningMs),
				dangerMs: num(t.dangerMs),
			})),
	}
}

export function parseQo(d: Json): QoState {
	return {
		ready: str(d.ready),
		onAir: str(d.onAir),
		items: arr(d.items)
			.filter((i) => str(i.id))
			.map((i) => ({ id: str(i.id), title: str(i.title), template: str(i.template) })),
	}
}

export function parseCp(d: Json): CpState {
	const player = arr(d.players)[0] ?? {}
	return {
		ready: str(player.ready),
		onAir: str(player.onAir),
		nowMs: num(d.nowMs) ?? null,
		playing: bool(player.playing),
		positionMs: num(player.positionMs),
		playingSinceMs: num(player.playingSinceMs),
		inMs: num(player.inMs),
		outMs: num(player.outMs),
		loop: bool(player.loop),
		cues: arr(player.cues)
			.filter((c) => str(c.id))
			.map((c) => ({
				id: str(c.id),
				number: str(c.number),
				name: str(c.name),
				kind: str(c.kind) || 'media',
				durationMs: num(c.durationMs),
				end: str(c.end),
				gainDb: num(c.gainDb) ?? 0,
				missing: bool(c.missing),
			})),
	}
}

function route(v: unknown): EmRoute {
	const r = obj(v)
	return { input: str(r.input), black: bool(r.black) }
}

export function parseEm(d: Json): EmState {
	const program = obj(d.program)
	return {
		mode: d.mode === 'preview' ? 'preview' : 'direct',
		pendingTake: bool(d.pendingTake),
		transition: str(d.transition),
		outputs: arr(d.outputs)
			.filter((o) => str(o.id))
			.map((o) => ({
				id: str(o.id),
				name: str(o.name),
				running: bool(o.running),
				onAir: route(o.onAir),
				next: o.next === undefined ? null : route(o.next),
				frozen: bool(o.frozen),
				canvas: str(o.canvas),
			})),
		inputs: arr(d.inputs)
			.filter((i) => str(i.id))
			.map((i) => ({ id: str(i.id), name: str(i.name), kind: str(i.kind) })),
		presets: arr(d.presets)
			.filter((p) => str(p.id))
			.map((p) => ({ id: str(p.id), name: str(p.name), active: bool(p.active), prepared: bool(p.prepared) })),
		program: { column: bool(program.column), scene: str(program.scene), next: str(program.next) },
	}
}

// A short, stable key for an id in a variable's name: ids may hold characters a variable name cannot.
export function keyOf(id: string): string {
	return createHash('sha1').update(id).digest('hex').slice(0, 8)
}
