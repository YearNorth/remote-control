// The time shown, as TimeManager's panel shows it (TimeManager src/model/timer.cpp). Run after
// `npm run build`: node --test test/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { display, formatDuration, phase, remainingMs } from '../dist/timer-time.js'

test('formatDuration as formatDuration in timer.cpp', () => {
	assert.equal(formatDuration(300000, true), '05:00')
	assert.equal(formatDuration(299001, true), '05:00') // rounds up while counting down
	assert.equal(formatDuration(299000, true), '04:59')
	assert.equal(formatDuration(3900000, true), '1:05:00')
	assert.equal(formatDuration(-12000, false), '-00:12')
	assert.equal(formatDuration(-500, false), '00:00') // never -00:00
	assert.equal(formatDuration(0, true), '00:00')
})

const now = 1_800_000_000_000
const countdown = { id: 'a', name: 'Talk', kind: 'countdown', durationMs: 600000, overtime: true, rate: 100, elapsedMs: 0, warningMs: 120000, dangerMs: 30000 }

test('countdown stopped, running, at speed, over time', () => {
	assert.equal(display(countdown, now), '10:00')
	assert.equal(phase(countdown, now), 'normal')
	const running = { ...countdown, running: true, runningSinceMs: now - 61000 }
	assert.equal(display(running, now), '08:59') // 539 s left
	assert.equal(display({ ...running, runningSinceMs: now - 60500 }, now), '09:00') // 539.5 s left rounds up
	const fast = { ...countdown, running: true, rate: 125, runningSinceMs: now - 80000 }
	assert.equal(remainingMs(fast, now), 500000) // 80 s at 125% = 100 s gone
	const warn = { ...countdown, elapsedMs: 500000 }
	assert.equal(phase(warn, now), 'warning')
	const danger = { ...countdown, elapsedMs: 580000 }
	assert.equal(phase(danger, now), 'danger')
	const over = { ...countdown, elapsedMs: 612500 }
	assert.equal(display(over, now), '-00:12')
	assert.equal(phase(over, now), 'overtime')
	assert.equal(display({ ...over, overtime: false }, now), '00:00')
})

test('stopwatch counts up, rounded down', () => {
	const up = { id: 'b', name: 'Q&A', kind: 'countup', rate: 100, elapsedMs: 0, running: true, runningSinceMs: now - 61999 }
	assert.equal(display(up, now), '01:01')
	assert.equal(phase(up, now), 'normal')
})

test('until a time of day: nearest occurrence', () => {
	const d = new Date(now)
	const at = (h, m, s) => `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
	const later = new Date(now + 90000)
	const t = { id: 'c', name: 'Lunch', kind: 'target', target: at(later.getHours(), later.getMinutes(), later.getSeconds()), warningMs: 120000, dangerMs: 30000 }
	const left = remainingMs(t, now)
	assert.ok(left > 89000 && left <= 90000, String(left))
	assert.equal(phase(t, now), 'warning')
	const earlier = new Date(now - 5000)
	const past = { ...t, target: at(earlier.getHours(), earlier.getMinutes(), earlier.getSeconds()) }
	assert.equal(phase(past, now), 'overtime')
	assert.match(display(past, now), /^-00:0[45]$/)
	assert.equal(display({ id: 'd', name: 'Clock', kind: 'clock' }, now), at(d.getHours(), d.getMinutes(), d.getSeconds()))
})
