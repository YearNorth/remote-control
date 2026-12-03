import type { SomeCompanionConfigField } from '@companion-module/base'

export type ModuleConfig = {
	host: string
	port: number
}

export type ModuleSecrets = {
	password?: string
}

export function GetConfigFields(): SomeCompanionConfigField[] {
	return [
		{
			type: 'static-text',
			id: 'info',
			width: 12,
			label: 'obs-websocket',
			value:
				'In OBS: Tools → WebSocket Server Settings. Turn the server on and copy its port and password here. ' +
				'This connection works next to the OBS Studio module: obs-websocket accepts more clients.',
		},
		{
			type: 'textinput',
			id: 'host',
			label: 'Host',
			width: 8,
			default: '127.0.0.1',
		},
		{
			type: 'number',
			id: 'port',
			label: 'Port',
			width: 4,
			min: 1,
			max: 65535,
			default: 4455,
			asInteger: true,
		},
		{
			type: 'secret-text',
			id: 'password',
			label: 'Password',
			width: 8,
			description: 'Empty when authentication is off in OBS.',
		},
	]
}
