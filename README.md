# RemoteControl

[Italiano](README.it.md)

**RemoteControl** is a [Bitfocus Companion](https://bitfocus.io/companion) module for the YearNorth plugins for OBS Studio: [EasyMatrix](https://github.com/YearNorth/easy-matrix), [QuickOverlay](https://github.com/YearNorth/quick-overlay), [TimeManager](https://github.com/YearNorth/time-manager) and CuePlayer. From a Stream Deck or any surface Companion drives, you can take presets and routes, put titles, timers and cues on air, and see on the buttons what is on air and what is ready.

- **One connection for the four plugins**, through obs-websocket, which comes with OBS. No other port, no other app. It works next to Companion's OBS Studio module.
- **Only what you have**: at the start the module asks each plugin for its version and shows the actions, feedbacks, variables and presets of the ones installed.
- **Actions** for every remote command of the plugins: the same as a click in their panels.
  - EasyMatrix: TAKE, preset, Load into Preview, Discard, route, PGM scene, Direct / Preview, freeze.
  - QuickOverlay: TAKE, take an item, prepare, Clear, Continue, Next.
  - TimeManager: TAKE, take a timer, prepare, Clear, start / pause, reset, ±time, speed, Push Message.
  - CuePlayer: TAKE, take a cue, prepare, Clear, Stop, play / pause, restart, Previous / Next, gain, loop.
- **Feedbacks** in the colours of the plugins' panels: red on air, orange ready for the TAKE, green running (a timer, the cue playing), amber when a timer's time is nearly up.
- **Variables**: what is on air and ready in each plugin, the input on air on each output, each timer's time, phase and speed, the Push Message, the cue on air with its time left and gone.
- **Ready buttons** made from your lists: one per preset, per route, per rundown item, per timer, and CuePlayer's TAKE row.
- Items are named by their stable ids: renaming a preset, a timer or an output in OBS does not break a button.

Requires Companion 5.1 or later, OBS Studio 33.0.1 with obs-websocket on, and at least one of EasyMatrix 2.3.0, QuickOverlay 1.1.0, TimeManager 1.1.0, CuePlayer 0.1.0 or later.

The module is **free and open source** (MIT). It is not (yet) in Companion's list of modules: it is installed from its package, below.

## Install

1. Download `yearnorth-remote-control-<version>.tgz` from [Releases](https://github.com/YearNorth/remote-control/releases/latest).
2. In Companion: **Modules → Import module package**, and choose the file.
3. **Connections → Add Connection**, search for **RemoteControl**.
4. In OBS: **Tools → WebSocket Server Settings**. Turn the server on; copy its port and password into the connection (host `127.0.0.1` when OBS runs on the same computer).

The connection turns green and names the plugins it found. Then **Buttons → Presets → RemoteControl** has the ready buttons.

> **Security.** Whoever has the obs-websocket password can put things on air. Keep it, and use obs-websocket on a trusted network only.

## Good to know

- When an action cannot be done (an item deleted in OBS, nothing to TAKE, an output not running), the reason is written in the connection's log, as the plugins answer it.
- The timers' time follows TimeManager's panel, worked out from the plugin's state without asking it again; the automatic format is used (05:00, 1:05:00) and the clock shows seconds.
- The time of CuePlayer's cue on air is worked out the same way, from its position in the state: time left until its Out point (empty when the end is not known), time gone since its In point.
- What asks for a confirmation in the panels (deleting), saving, editing rundowns, templates and styles, and EasyMatrix's Black, outputs, test patterns, multiview and canvases are not offered: the plugins do not offer them remotely.

The plugins' remote commands are described in their `docs/INTEGRATION.md`.

## Development

Node 22 or later.

```bash
npm install
npm run build
npm test
npm run package
```

`npm run package` makes the `.tgz` to import. To run it from source, point Companion's **developer modules path** (in the launcher's settings) to the folder that contains this one.

`scripts/smoke-test.mjs` reads the three plugins' states with the module's code and checks lists and variables, changing nothing. `scripts/action-test.mjs` runs every action and checks the feedbacks against a real OBS: it changes routes, presets, titles and timers and puts them back, so use it on a test scene collection, never during a show.

## License

MIT, see [LICENSE](LICENSE). © 2026 YearNorth.
