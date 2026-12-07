# Changelog

## 0.2.0 — 7 December 2026

- **CuePlayer** (0.1.0 or later), found as the other plugins: actions (TAKE, take a cue, prepare, Clear, Stop, play / pause, restart, Next, Previous, gain, loop), feedbacks (cue on air red, ready orange, playing green, loop), variables (the cue on air and ready with their numbers, the time left and gone of the cue on air, the length of the ready cue's file) and the ready buttons of its TAKE row. The cue's time is worked out here from its state, as the timers', with OBS's clock from CuePlayer's `nowMs` too, and shown in whole seconds rounded down, as CuePlayer's panel shows it.
- `scripts/smoke-test.mjs` and `scripts/action-test.mjs` read and try CuePlayer too.
- Fixed: OBS that takes the connection but never answers (seen while OBS was restarted) left the connection on "connecting" for ever; after 10 s it is now closed and tried again.

## 0.1.0 — 3 December 2026

First version, for Companion 5.1 or later.

- One connection to obs-websocket for EasyMatrix (2.3.0 or later), QuickOverlay (1.1.0 or later) and TimeManager (1.1.0 or later); only the plugins found get actions, feedbacks, variables and presets. Reconnects by itself when OBS restarts.
- Actions for every remote command of the three plugins, plus switches: Direct / Preview, freeze on / off, start / pause, show / hide the Push Message, faster / slower.
- Feedbacks in the suite's colours: on air, ready, TAKE waiting, mode, frozen, PGM scene, timer running, time nearly up, message shown.
- Variables for what is on air and ready, each output's input on air and prepared, each timer's time, phase and speed.
- Ready buttons for each plugin, made from its current lists.
- Tried on a Mac with OBS 33.0.1, obs-websocket 5.7.6, EasyMatrix 2.3.0, QuickOverlay 1.1.0, TimeManager 1.1.0 and Companion 5.1.3: every action and its feedback (`scripts/action-test.mjs`), except freeze, which needs a running output. Not tried on Windows.
