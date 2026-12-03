## YearNorth OBS suite

Controls EasyMatrix (2.3.0 or later), QuickOverlay (1.1.0 or later) and TimeManager (1.1.0 or later), the YearNorth plugins for OBS, through obs-websocket.

- In OBS: Tools → WebSocket Server Settings. Turn the server on, then set host, port and password here.
- Only the plugins found in OBS get actions, feedbacks, variables and presets.
- Red is on air, orange is ready for the TAKE, green is running: the colours of the plugins' panels.
- When an action cannot be done (an item deleted in OBS, nothing to TAKE), the reason is written in this connection's log.
- Timer times use the automatic format (05:00, 1:05:00). The clock always shows seconds.

Whoever has the obs-websocket password can put things on air: use it on a trusted network only.
