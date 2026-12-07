// A small obs-websocket 5 client: Hello 0, Identify 1, Identified 2, Event 5, Request 6,
// RequestResponse 7. Only what the suite needs: vendor requests and vendor events.
import { createHash } from 'node:crypto'

export type VendorName = 'EasyMatrix' | 'QuickOverlay' | 'TimeManager' | 'CuePlayer'
export const VENDORS: VendorName[] = ['EasyMatrix', 'QuickOverlay', 'TimeManager', 'CuePlayer']

// A plugin's answer ({ok, error?, ...}), or why there is none.
export type VendorReply =
	| { kind: 'answer'; data: Record<string, unknown> }
	// obs-websocket answered itself: the plugin is not loaded, or has no such request (code 600).
	| { kind: 'missing'; code: number; comment: string }
	| { kind: 'failed'; reason: string }

export interface ObsClientEvents {
	connecting(): void
	identified(obsWebSocketVersion: string): void
	// authFailed: the password was refused; the client does not try again until restarted.
	closed(reason: string, authFailed: boolean): void
	vendorEvent(vendor: string, type: string, data: Record<string, unknown>): void
	log(level: 'debug' | 'info' | 'warn' | 'error', message: string): void
}

const sha256 = (text: string) => createHash('sha256').update(text).digest('base64')
const RETRY_MS = 5000
// OBS that takes the connection but never says Hello or Identified (seen while it starts or quits):
// given up and tried again, instead of waiting for ever.
const IDENTIFY_TIMEOUT_MS = 10000
const REQUEST_TIMEOUT_MS = 5000 // The plugins answer within 2 s (then "busy").
const VENDORS_SUBSCRIPTION = 1 << 9

export class ObsClient {
	#socket: WebSocket | null = null
	#pending = new Map<string, (reply: VendorReply) => void>()
	#nextId = 1
	#retry: NodeJS.Timeout | null = null
	#identifyTimer: NodeJS.Timeout | null = null
	#stopped = false
	#identified = false
	#obsVersion = ''

	constructor(
		private readonly url: string,
		private readonly password: string,
		private readonly on: ObsClientEvents,
	) {}

	get identified(): boolean {
		return this.#identified
	}

	start(): void {
		this.#stopped = false
		this.#connect()
	}

	stop(): void {
		this.#stopped = true
		if (this.#retry) clearTimeout(this.#retry)
		this.#retry = null
		this.#clearIdentifyTimer()
		const socket = this.#socket
		this.#socket = null
		this.#drop('closed')
		if (socket) {
			try {
				socket.close()
			} catch {
				// Already closed.
			}
		}
	}

	callVendor(vendorName: VendorName, requestType: string, requestData?: Record<string, unknown>): Promise<VendorReply> {
		const socket = this.#socket
		if (!socket || !this.#identified) return Promise.resolve({ kind: 'failed', reason: 'not connected to OBS' })
		const requestId = String(this.#nextId++)
		const d = {
			requestType: 'CallVendorRequest',
			requestId,
			requestData: { vendorName, requestType, ...(requestData ? { requestData } : {}) },
		}
		return new Promise((resolve) => {
			const timer = setTimeout(() => {
				this.#pending.delete(requestId)
				resolve({ kind: 'failed', reason: 'OBS did not answer' })
			}, REQUEST_TIMEOUT_MS)
			this.#pending.set(requestId, (reply) => {
				clearTimeout(timer)
				resolve(reply)
			})
			try {
				socket.send(JSON.stringify({ op: 6, d }))
			} catch (e) {
				this.#pending.delete(requestId)
				clearTimeout(timer)
				resolve({ kind: 'failed', reason: `cannot send: ${String(e)}` })
			}
		})
	}

	#connect(): void {
		if (this.#stopped) return
		this.on.connecting()
		let socket: WebSocket
		try {
			socket = new WebSocket(this.url)
		} catch (e) {
			this.on.closed(`cannot connect to ${this.url}: ${String(e)}`, false)
			this.#scheduleRetry()
			return
		}
		this.#socket = socket
		this.#clearIdentifyTimer()
		this.#identifyTimer = setTimeout(() => {
			this.#identifyTimer = null
			if (socket !== this.#socket || this.#identified) return
			this.#socket = null
			try {
				socket.close()
			} catch {
				// Already closing.
			}
			this.on.closed(`OBS at ${this.url} did not answer`, false)
			this.#scheduleRetry()
		}, IDENTIFY_TIMEOUT_MS)
		let authFailed = false
		socket.addEventListener('message', (message) => {
			if (socket !== this.#socket) return
			let parsed: { op: number; d: any }
			try {
				parsed = JSON.parse(String(message.data))
			} catch {
				this.on.log('warn', 'obs-websocket sent a message that is not JSON')
				return
			}
			this.#onMessage(socket, parsed.op, parsed.d)
		})
		socket.addEventListener('close', (e) => {
			if (socket !== this.#socket) return
			this.#socket = null
			this.#identified = false
			this.#clearIdentifyTimer()
			this.#drop('connection closed')
			// 4009: authentication failed (also a password missing here while OBS asks for one).
			authFailed = e.code === 4009
			const reason = authFailed
				? 'wrong obs-websocket password'
				: e.code === 1006 || e.code === 1000 || !e.code
					? `no connection to OBS at ${this.url}`
					: `connection closed by OBS (${e.code}${e.reason ? ' ' + e.reason : ''})`
			this.on.closed(reason, authFailed)
			if (!authFailed) this.#scheduleRetry()
		})
		socket.addEventListener('error', () => {
			// A 'close' always follows: handled there.
		})
	}

	#onMessage(socket: WebSocket, op: number, d: any): void {
		if (op === 0) {
			this.#obsVersion = String(d?.obsWebSocketVersion ?? '')
			const identify: Record<string, unknown> = { rpcVersion: 1, eventSubscriptions: VENDORS_SUBSCRIPTION }
			if (d?.authentication) {
				identify.authentication = sha256(sha256(this.password + d.authentication.salt) + d.authentication.challenge)
			}
			socket.send(JSON.stringify({ op: 1, d: identify }))
		} else if (op === 2) {
			this.#identified = true
			this.#clearIdentifyTimer()
			this.on.identified(this.#obsVersion)
		} else if (op === 5) {
			if (d?.eventType === 'VendorEvent' && d.eventData) {
				const data = d.eventData.eventData
				this.on.vendorEvent(
					String(d.eventData.vendorName),
					String(d.eventData.eventType),
					data && typeof data === 'object' ? data : {},
				)
			}
		} else if (op === 7) {
			const resolve = this.#pending.get(d?.requestId)
			if (!resolve) return
			this.#pending.delete(d.requestId)
			const status = d.requestStatus ?? {}
			if (status.result) {
				const data = d.responseData?.responseData
				resolve({ kind: 'answer', data: data && typeof data === 'object' ? data : {} })
			} else {
				resolve({ kind: 'missing', code: Number(status.code ?? 0), comment: String(status.comment ?? '') })
			}
		}
	}

	#drop(reason: string): void {
		const waiting = [...this.#pending.values()]
		this.#pending.clear()
		for (const resolve of waiting) resolve({ kind: 'failed', reason })
	}

	#clearIdentifyTimer(): void {
		if (this.#identifyTimer) clearTimeout(this.#identifyTimer)
		this.#identifyTimer = null
	}

	#scheduleRetry(): void {
		if (this.#stopped || this.#retry) return
		this.#retry = setTimeout(() => {
			this.#retry = null
			this.#connect()
		}, RETRY_MS)
	}
}
