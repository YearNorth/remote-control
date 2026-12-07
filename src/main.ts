import {
	InstanceBase,
	InstanceStatus,
	type CompanionOptionValues,
	type CompanionVariableValues,
	type SomeCompanionConfigField,
} from '@companion-module/base'
import { GetConfigFields, type ModuleConfig, type ModuleSecrets } from './config.js'
import { ObsClient, VENDORS, type VendorName, type VendorReply } from './obs.js'
import {
	parseCp,
	parseEm,
	parseQo,
	parseTm,
	SUPPORTED_API,
	type CpState,
	type EmState,
	type QoState,
	type TmState,
} from './state.js'
import { UpdateActions } from './actions.js'
import { UpdateFeedbacks, FEEDBACKS_OF } from './feedbacks.js'
import { UpdatePresets } from './presets.js'
import { timeVariables, UpdateVariableDefinitions, variableValues } from './variables.js'
import { UpgradeScripts } from './upgrades.js'

export type ModuleSchema = {
	config: ModuleConfig
	secrets: ModuleSecrets
	actions: Record<string, { options: CompanionOptionValues }>
	feedbacks: Record<string, { type: 'boolean'; options: CompanionOptionValues }>
	variables: CompanionVariableValues
}

export { UpgradeScripts }

// The fixed error codes of the plugins' answers, for the log.
const ERRORS: Record<string, string> = {
	'unknown-id': 'no such item any more (deleted in OBS?)',
	'invalid-data': 'the action is missing a value',
	'not-available': 'nothing to do now, as in the panel',
	busy: 'OBS was busy (loading a scene collection?): press again',
}

const PROBE_MS = 15000 // A plugin not found is asked again, while connected.
const TICK_MS = 200

export default class ModuleInstance extends InstanceBase<ModuleSchema> {
	config!: ModuleConfig
	secrets: ModuleSecrets = {}
	client: ObsClient | null = null
	// The plugins found, with their version: shown actions, feedbacks and presets are theirs. Kept
	// while OBS is away, so buttons do not lose their actions when OBS restarts.
	found = new Map<VendorName, string>()
	tm: TmState | null = null
	qo: QoState | null = null
	em: EmState | null = null
	cp: CpState | null = null
	// The last lists seen, for the choices of actions and feedbacks and for the presets: they stay
	// while OBS is away.
	known: { tm: TmState | null; qo: QoState | null; em: EmState | null; cp: CpState | null } = {
		tm: null,
		qo: null,
		em: null,
		cp: null,
	}
	// OBS's wall clock minus this computer's, from TimeManager's and CuePlayer's nowMs: the timers'
	// and the cue's time is right even when OBS runs on another computer whose clock differs.
	obsClockOffsetMs = 0
	#definitions = ''
	#probe: NodeJS.Timeout | null = null
	#tick: NodeJS.Timeout | null = null
	#lastTimes: CompanionVariableValues = {}

	constructor(internal: unknown) {
		super(internal)
	}

	async init(config: ModuleConfig, _isFirstInit: boolean, secrets: ModuleSecrets): Promise<void> {
		this.config = config
		this.secrets = secrets ?? {}
		this.#updateDefinitions(true)
		this.#connect()
	}

	async destroy(): Promise<void> {
		this.#disconnect()
	}

	async configUpdated(config: ModuleConfig, secrets: ModuleSecrets): Promise<void> {
		this.config = config
		this.secrets = secrets ?? {}
		this.#disconnect()
		this.#connect()
	}

	getConfigFields(): SomeCompanionConfigField[] {
		return GetConfigFields()
	}

	obsNow(): number {
		return Date.now() + this.obsClockOffsetMs
	}

	// A request to a plugin, from an action. Errors go to the log: a button has no other way to say so.
	async call(vendor: VendorName, requestType: string, requestData?: Record<string, unknown>): Promise<void> {
		if (!this.client) return
		const reply = await this.client.callVendor(vendor, requestType, requestData)
		const problem = this.#problem(reply)
		if (problem) this.log('warn', `${vendor} ${requestType}: ${problem}`)
	}

	#problem(reply: VendorReply): string | null {
		if (reply.kind === 'failed') return reply.reason
		if (reply.kind === 'missing') return `not in OBS (plugin not loaded or too old; obs-websocket code ${reply.code})`
		if (reply.data.ok === true) return null
		const code = String(reply.data.error ?? '')
		return ERRORS[code] ? `${code}: ${ERRORS[code]}` : `failed (${code || 'no answer'})`
	}

	#connect(): void {
		const host = (this.config.host || '').trim()
		const port = Number(this.config.port)
		if (!host || !Number.isInteger(port) || port < 1 || port > 65535) {
			this.updateStatus(InstanceStatus.BadConfig, 'Set the host and port of obs-websocket')
			return
		}
		const url = `ws://${host.includes(':') && !host.startsWith('[') ? `[${host}]` : host}:${port}`
		this.client = new ObsClient(url, this.secrets.password ?? '', {
			connecting: () => this.updateStatus(InstanceStatus.Connecting),
			identified: (version) => {
				this.log('info', `Connected to obs-websocket ${version} at ${url}`)
				void this.#probeAll()
			},
			closed: (reason, authFailed) => {
				this.#stopTimers()
				this.updateStatus(
					authFailed ? InstanceStatus.AuthenticationFailure : InstanceStatus.ConnectionFailure,
					authFailed ? 'Wrong obs-websocket password' : reason,
				)
				this.#clearStates()
			},
			vendorEvent: (vendor, type, data) => this.#onEvent(vendor, type, data),
			log: (level, message) => this.log(level, message),
		})
		this.client.start()
	}

	#disconnect(): void {
		this.#stopTimers()
		this.client?.stop()
		this.client = null
		this.#clearStates()
	}

	#stopTimers(): void {
		if (this.#probe) clearInterval(this.#probe)
		if (this.#tick) clearInterval(this.#tick)
		this.#probe = null
		this.#tick = null
	}

	// OBS away: nothing is on air as far as the buttons know, and the variables are empty.
	#clearStates(): void {
		this.tm = this.qo = this.em = this.cp = null
		this.#lastTimes = {}
		this.#refresh(['TimeManager', 'QuickOverlay', 'EasyMatrix', 'CuePlayer'])
	}

	// GetVersion to each plugin; the ones that answer with api 1 get their state.
	async #probeAll(): Promise<void> {
		await Promise.all(VENDORS.map((v) => this.#probe1(v)))
		this.#status()
		if (!this.#probe)
			this.#probe = setInterval(() => {
				const missing = VENDORS.filter((v) => !this.#hasState(v))
				if (missing.length === 0 || !this.client?.identified) return
				void Promise.all(missing.map((v) => this.#probe1(v))).then(() => this.#status())
			}, PROBE_MS)
		if (!this.#tick) this.#tick = setInterval(() => this.#updateTimes(), TICK_MS)
	}

	#hasState(v: VendorName): boolean {
		return v === 'TimeManager'
			? !!this.tm
			: v === 'QuickOverlay'
				? !!this.qo
				: v === 'CuePlayer'
					? !!this.cp
					: !!this.em
	}

	async #probe1(vendor: VendorName): Promise<void> {
		const client = this.client
		if (!client) return
		const version = await client.callVendor(vendor, 'GetVersion')
		if (version.kind !== 'answer' || version.data.ok !== true) return
		const api = Number(version.data.api)
		if (api !== SUPPORTED_API) {
			this.log('warn', `${vendor} speaks remote api ${api}, this module api ${SUPPORTED_API}: update the module`)
			return
		}
		const v = String(version.data.version ?? '')
		if (this.found.get(vendor) !== v) this.log('info', `Found ${vendor} ${v}`)
		this.found.set(vendor, v)
		const state = await client.callVendor(vendor, 'GetState')
		if (state.kind === 'answer' && state.data.ok === true) this.#apply(vendor, state.data)
		else this.log('warn', `${vendor} GetState: ${this.#problem(state)}`)
	}

	#status(): void {
		if (!this.client?.identified) return
		const names = VENDORS.filter((v) => this.#hasState(v)).map((v) => `${v} ${this.found.get(v) ?? ''}`.trim())
		if (names.length) this.updateStatus(InstanceStatus.Ok, names.join(', '))
		else
			this.updateStatus(
				InstanceStatus.UnknownWarning,
				'Connected to OBS, no YearNorth plugin with remote control (EasyMatrix 2.3.0, QuickOverlay 1.1.0, TimeManager 1.1.0, CuePlayer 0.1.0 or later)',
			)
	}

	#onEvent(vendor: string, type: string, data: Record<string, unknown>): void {
		if (type !== 'StateChanged' || !(VENDORS as string[]).includes(vendor)) return
		const v = vendor as VendorName
		if (Number(data.api) !== SUPPORTED_API) return
		if (!this.found.has(v)) {
			// A plugin that was not there at the start: ask its version first.
			void this.#probe1(v).then(() => this.#status())
			return
		}
		const had = this.#hasState(v)
		this.#apply(v, data)
		if (!had) this.#status()
	}

	#apply(vendor: VendorName, data: Record<string, unknown>): void {
		if (vendor === 'TimeManager') {
			this.tm = this.known.tm = parseTm(data)
			if (this.tm.nowMs !== null) this.obsClockOffsetMs = this.tm.nowMs - Date.now()
		} else if (vendor === 'CuePlayer') {
			this.cp = this.known.cp = parseCp(data)
			if (this.cp.nowMs !== null) this.obsClockOffsetMs = this.cp.nowMs - Date.now()
		} else if (vendor === 'QuickOverlay') this.qo = this.known.qo = parseQo(data)
		else this.em = this.known.em = parseEm(data)
		this.#refresh([vendor])
	}

	#refresh(vendors: VendorName[]): void {
		this.#updateDefinitions(false)
		const values = variableValues(this)
		this.setVariableValues(values)
		this.#lastTimes = timeVariables(this)
		this.setVariableValues(this.#lastTimes)
		const ids = vendors.filter((v) => this.found.has(v)).flatMap((v) => FEEDBACKS_OF[v])
		if (ids.length) this.checkFeedbacks(ids[0], ...ids.slice(1))
	}

	// The running time of the timers and of the cue on air: variables and the warning feedback, at
	// most every 200 ms, only what changed.
	#updateTimes(): void {
		if (!this.tm && !this.cp) return
		const now = timeVariables(this)
		const changed: CompanionVariableValues = {}
		for (const [k, v] of Object.entries(now)) if (this.#lastTimes[k] !== v) changed[k] = v
		this.#lastTimes = now
		if (Object.keys(changed).length) {
			this.setVariableValues(changed)
			if (this.tm && this.found.has('TimeManager')) this.checkFeedbacks('tm_phase')
		}
	}

	// Actions, feedbacks, presets and variable definitions follow the plugins found and their lists
	// (names and ids): rebuilt only when these change, not at every state.
	#updateDefinitions(force: boolean): void {
		const { tm, qo, em, cp } = this.known
		const signature = JSON.stringify({
			found: [...this.found.keys()].sort(),
			tm: tm?.timers.map((t) => [t.id, t.name, t.kind]),
			qo: qo?.items.map((i) => [i.id, i.title]),
			cp: cp?.cues.map((c) => [c.id, c.number, c.name, c.kind, c.missing]),
			em: em && {
				o: em.outputs.map((o) => [o.id, o.name]),
				i: em.inputs.map((i) => [i.id, i.name, i.kind]),
				p: em.presets.map((p) => [p.id, p.name]),
				c: em.program.column,
			},
		})
		if (!force && signature === this.#definitions) return
		this.#definitions = signature
		UpdateActions(this)
		UpdateFeedbacks(this)
		UpdateVariableDefinitions(this)
		UpdatePresets(this)
	}
}
