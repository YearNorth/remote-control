// What a TimeManager timer shows, worked out from its state as TimeManager's panel does
// (TimeManager src/model/timer.cpp: Timer::display, formatDuration, remainingMs, phase).
// TimeManager's state has no time format and no "clock with seconds": the automatic format is used
// (05:00, 1:05:00 from one hour) and the clock shows seconds.

export interface TimerState {
	id: string
	name: string
	kind: string // countdown, countup, target, clock
	style?: string
	running?: boolean
	durationMs?: number
	overtime?: boolean
	rate?: number
	elapsedMs?: number
	runningSinceMs?: number
	target?: string // "HH:mm:ss", OBS's local time
	warningMs?: number
	dangerMs?: number
}

export type Phase = 'normal' | 'warning' | 'danger' | 'overtime'

const DAY_MS = 24 * 60 * 60 * 1000
const two = (n: number) => String(n).padStart(2, '0')

// "05:00", "1:02:03", "-00:12"; a countdown rounds up, so it shows 05:00 until five minutes have gone.
export function formatDuration(ms: number, roundUp: boolean): string {
	const negative = ms < 0
	const magnitude = Math.abs(ms)
	const seconds = roundUp ? Math.floor((magnitude + 999) / 1000) : Math.floor(magnitude / 1000)
	const h = Math.floor(seconds / 3600)
	const m = Math.floor(seconds / 60) % 60
	const s = seconds % 60
	const text = h > 0 ? `${h}:${two(m)}:${two(s)}` : `${two(m)}:${two(s)}`
	return negative && seconds > 0 ? `-${text}` : text
}

// Milliseconds since local midnight at the OBS wall time `obsNowMs`, in this computer's time zone.
function timeOfDayMs(obsNowMs: number): number {
	const d = new Date(obsNowMs)
	return ((d.getHours() * 60 + d.getMinutes()) * 60 + d.getSeconds()) * 1000 + d.getMilliseconds()
}

function targetMs(target: string | undefined): number | null {
	const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(target ?? '')
	if (!m) return null
	return ((Number(m[1]) * 60 + Number(m[2])) * 60 + Number(m[3] ?? 0)) * 1000
}

// The time shown as gone: elapsedMs plus, while it runs, the wall time since it started, at its speed.
export function elapsedMs(t: TimerState, obsNowMs: number): number {
	const before = t.elapsedMs ?? 0
	if (!t.running || t.runningSinceMs === undefined) return before
	const run = Math.max(0, obsNowMs - t.runningSinceMs)
	return before + Math.trunc((run * (t.rate ?? 100)) / 100)
}

// Time left before zero (negative over time): countdown and "until a time of day" only.
export function remainingMs(t: TimerState, obsNowMs: number): number | null {
	if (t.kind === 'target') {
		const target = targetMs(t.target)
		if (target === null) return null
		// The nearest occurrence of the time of day: within twelve hours before or after now.
		let diff = target - timeOfDayMs(obsNowMs)
		if (diff < -DAY_MS / 2) diff += DAY_MS
		else if (diff > DAY_MS / 2) diff -= DAY_MS
		return diff
	}
	if (t.kind === 'countdown') return (t.durationMs ?? 0) - elapsedMs(t, obsNowMs)
	return null
}

export function phase(t: TimerState, obsNowMs: number): Phase {
	if (t.kind !== 'countdown' && t.kind !== 'target') return 'normal'
	// A countdown not started since its reset stays normal.
	if (t.kind === 'countdown' && !t.running && (t.elapsedMs ?? 0) === 0) return 'normal'
	const left = remainingMs(t, obsNowMs)
	if (left === null) return 'normal'
	if (left <= 0) return 'overtime'
	if ((t.dangerMs ?? 0) > 0 && left <= (t.dangerMs ?? 0)) return 'danger'
	if ((t.warningMs ?? 0) > 0 && left <= (t.warningMs ?? 0)) return 'warning'
	return 'normal'
}

export function display(t: TimerState, obsNowMs: number): string {
	if (t.kind === 'clock') {
		const s = Math.floor(timeOfDayMs(obsNowMs) / 1000)
		return `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`
	}
	if (t.kind === 'countup') return formatDuration(elapsedMs(t, obsNowMs), false)
	const left = remainingMs(t, obsNowMs)
	if (left === null) return ''
	if (left > 0) return formatDuration(left, true)
	// Over time counts up from zero, a whole second at a time: -00:01 after one second.
	return formatDuration(t.overtime === false ? 0 : left, false)
}
