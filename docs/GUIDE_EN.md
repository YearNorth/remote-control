# RemoteControl · user guide

RemoteControl is the Bitfocus Companion module for the YearNorth plugins for OBS Studio: EasyMatrix, QuickOverlay, TimeManager and CuePlayer. From a Stream Deck, or any surface Companion drives, you take presets and routes, put titles, timers and cues on air, and see on the buttons what is on air and what is ready, in the same colours as the plugins' panels.

RemoteControl is free and open source (MIT). Optional support at [Buy Me a Coffee](https://buymeacoffee.com/yearnorth).

![A Companion page made with RemoteControl's ready buttons: EasyMatrix presets on the first row, QuickOverlay's rundown on the second, TimeManager's timers on the third, the routes of an output on the fourth](images/companion-buttons.png)

## 1. Requirements

- **Bitfocus Companion 5.1** or later, on any system Companion runs on.
- **OBS Studio 33.0.1** with **obs-websocket** on. obs-websocket comes with OBS: nothing else to install.
- At least one of **EasyMatrix 2.3.0**, **QuickOverlay 1.1.0**, **TimeManager 1.1.0**, **CuePlayer 0.1.0** (or later): the versions that accept remote commands.

Companion can run on the computer with OBS or on another one on the same network.

## 2. Install and update

RemoteControl is not (yet) in Companion's list of modules: it is installed from its package.

1. Download `yearnorth-remote-control-<version>.tgz` from the [Releases](https://github.com/YearNorth/remote-control/releases/latest) page.
2. In Companion: **Modules → Import module package**, and choose the file.

To update, import the new package the same way: connections and buttons stay.

## 3. Turn on obs-websocket

In OBS: **Tools → WebSocket Server Settings**.

1. Tick **Enable WebSocket server**.
2. Leave the port at **4455**, or note the one you choose.
3. Keep **Enable Authentication** on, and press **Show Connect Info** to copy the password.

> **Security.** Whoever has the obs-websocket password can put presets, titles and timers on air and send messages to the speaker. Keep it, and use obs-websocket on a trusted network only.

## 4. The connection

In Companion: **Connections → Add Connection**, search for **RemoteControl** and add it.

![The RemoteControl connection: host, port and password of obs-websocket](images/companion-connection.png)

- **Host**: `127.0.0.1` when OBS runs on the same computer; otherwise the address of the computer with OBS.
- **Port**: the port of obs-websocket, normally 4455.
- **Password**: the one from step 3; leave it empty only if authentication is off in OBS.

The connection turns green and names the plugins it found, with their version. If OBS is closed it tries again every 5 seconds; if the password is wrong it says so.

**Only what you have.** At the start the module asks each plugin for its version, and shows the actions, feedbacks, variables and ready buttons of the ones installed.

RemoteControl works next to Companion's **OBS Studio** module: obs-websocket accepts more clients, so scenes and recording stay with that module and the plugins with this one.

## 5. Ready buttons

**Buttons → Presets → RemoteControl** has the ready buttons, made from your lists in OBS: one per preset, per route, per rundown item, per timer. Drag one onto a button of the grid.

![The ready buttons of RemoteControl in Companion's Presets panel](images/companion-presets.png)

- **EasyMatrix**: TAKE and mode (TAKE, Discard, Direct, Preview); one button per preset; the PGM column, when EasyMatrix has one; Freeze, one per output; and "Route to" each output, one button per input.
- **QuickOverlay**: the TAKE row (TAKE, Clear, Continue, Next, and a button with the title on air); one button per rundown item.
- **TimeManager**: the TAKE row and the message (TAKE, Clear, the timer on air with its time, Push Message); then, for each timer, take, start / pause with its time, reset, +1 and −1 minute, slower and faster.
- **CuePlayer**: the TAKE row (TAKE with the cue ready, Clear, Previous, Next, play / pause, and the cue on air with its time left).

The list follows OBS: a preset, a route, a rundown item or a timer added in OBS gets its ready button.

## 6. Colours on the buttons

The buttons light up as the plugins' panels:

- **red**: on air (a preset, an input on an output, a title, a timer; TAKE when there is something to take);
- **orange**: ready for the TAKE (the preset prepared, the next input, the title or the timer ready);
- **green**: a timer running, the cue on air playing;
- **amber**: a countdown past its warning time; in its last part and over time its start / pause button turns red.

The time of a timer is on the button and follows TimeManager's panel second by second, also when it runs faster or slower. The time left of CuePlayer's cue on air is worked out from its state in the same way, second by second; it is empty when its end is not known.

## 7. Actions and feedbacks

To build buttons of your own, every remote command of the plugins is an action, the same as a click in their panels:

- **EasyMatrix**: TAKE, take a preset, recall a preset, load a preset into Preview, Discard, route, PGM scene, Direct / Preview, freeze.
- **QuickOverlay**: TAKE, take an item, prepare an item, Clear, Continue, Next.
- **TimeManager**: TAKE, take a timer, prepare a timer, Clear, start, pause, start / pause, reset, add or take time, set speed, faster / slower, Push Message text, show / hide Push Message.
- **CuePlayer**: TAKE, take a cue, prepare a cue, Clear, Stop, play / pause, restart, Next, Previous, gain (to a value from −60 to +12 dB, or up or down), loop (on, off, on / off).

The feedbacks give the colours of section 6: preset on air or prepared, input on air or prepared on an output, TAKE waiting, mode, output frozen, PGM scene on air or prepared; title on air or ready; timer on air, ready or running, time nearly up, Push Message shown; cue on air or ready, cue playing, loop on.

Items are chosen from lists and named by their stable ids: renaming a preset, a timer or an output in OBS does not break a button.

## 8. Variables

The variables say what is on air and ready in each plugin, for button texts or for other modules. They are in **Variables → remotecontrol**.

![RemoteControl's variables in Companion: TimeManager's timers with their time](images/companion-variables.png)

- **EasyMatrix**: mode, TAKE waiting, the TAKE transition, preset on air and prepared, PGM scene on air and prepared; for each output its name, the input on air and the input prepared.
- **QuickOverlay**: the title on air and ready, with their templates.
- **TimeManager**: the timer on air and ready with their time, the Push Message and whether it is shown; for each timer its name, the time shown, the phase (normal, warning, danger or overtime) and the speed.
- **CuePlayer**: the cue on air and ready with their numbers, the time left and the time gone of the cue on air, the length of the file of the cue ready.

Write them as `$(remotecontrol:tm_on_air_time)`: `remotecontrol` is the connection's label, and changes if you rename the connection.

## 9. When an action cannot be done

When the plugin refuses a command, for example a preset deleted in OBS, nothing to TAKE or an output not running, the reason is written in the connection's log (**Connections → ⋮ → Logs**), as the plugin answers it. Nothing changes on air.

While OBS is closed the buttons keep their place, and the lists come back when it opens again.

## 10. Limits of version 0.1.0

- What asks for a confirmation in the panels (deleting), saving, editing rundowns, templates and styles, and EasyMatrix's Black, outputs, test patterns, multiview and canvases are not offered: the plugins do not offer them remotely.
- The time of a timer uses the automatic format (05:00, 1:05:00), and the clock shows seconds.
- Tried on a Mac with Companion 5.1.3; not yet tried with Companion on Windows.
- Not (yet) in Companion's list of modules: it is imported from its package.

## 11. Support

Write to info@yearnorth.com, with the versions of Companion, OBS, the plugins and RemoteControl, and the connection's log.

YearNorth is not affiliated with Bitfocus or OBS Studio. Companion, Stream Deck, OBS and related marks belong to their respective owners.
