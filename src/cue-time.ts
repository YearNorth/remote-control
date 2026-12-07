// Where CuePlayer's cue on air is, worked out here from its state (CuePlayer docs/INTEGRATION.md,
// "Where the cue on air is"): no event comes at every frame. Only the position, no phases.
import { formatDuration } from './timer-time.js'

export interface CuePosition {
	playing: boolean
	positionMs?: number
	playingSinceMs?: number
	inMs?: number
	outMs?: number // 0: not known (or a picture that stays until the next TAKE).
}

// Its time in the file: while it plays, positionMs plus the wall time since playingSinceMs;
// paused, positionMs.
export function positionMs(p: CuePosition, obsNowMs: number): number {
	const at = p.positionMs ?? 0
	if (!p.playing || p.playingSinceMs === undefined) return at
	return at + Math.max(0, obsNowMs - p.playingSinceMs)
}

// Time gone since its In point.
export function elapsedMs(p: CuePosition, obsNowMs: number): number {
	return Math.max(0, positionMs(p, obsNowMs) - (p.inMs ?? 0))
}

// Time left before its Out point; null when the end is not known.
export function remainingMs(p: CuePosition, obsNowMs: number): number | null {
	if (!p.outMs || p.outMs <= 0) return null
	return Math.max(0, p.outMs - positionMs(p, obsNowMs))
}

// As CuePlayer's own panel shows them: whole seconds, rounded down (time left too, unlike
// TimeManager's timers); '' when not known.
export function remainingText(p: CuePosition, obsNowMs: number): string {
	const left = remainingMs(p, obsNowMs)
	return left === null ? '' : formatDuration(left, false)
}
export function elapsedText(p: CuePosition, obsNowMs: number): string {
	return formatDuration(elapsedMs(p, obsNowMs), false)
}
