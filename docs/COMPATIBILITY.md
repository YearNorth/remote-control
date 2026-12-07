# RemoteControl · compatibilità / compatibility

Versione / version 0.2.0 · 7 dicembre 2026

Riferimento / reference: **Bitfocus Companion 5.1** o successivo / or later; **OBS 33.0.1** con / with **obs-websocket 5.7.6**; almeno uno fra / at least one of **EasyMatrix 2.3.0**, **QuickOverlay 1.1.0**, **TimeManager 1.1.0**, **CuePlayer 0.1.0** (o successivi / or later).

Livelli di prova / test levels: **provato su hardware** (macchina vera, prodotto usato in OBS) · **provato in emulazione** (macchina virtuale o emulazione) · **verifica statica** (pacchetto controllato senza avviarlo) · **non provato**. / **tried on hardware** (real machine, product used in OBS) · **tried in emulation** (virtual machine or emulation) · **static check** (package checked without running it) · **not tried**.

RemoteControl è un modulo JavaScript: lo stesso pacchetto `yearnorth-remote-control-0.2.0.tgz` vale per ogni sistema su cui gira Companion. / RemoteControl is a JavaScript module: the same package works on every system Companion runs on.

## Sistemi di Companion / Companion systems

| Sistema / System | Prova / Tested | Note / Notes |
| --- | --- | --- |
| macOS Apple Silicon, Companion 5.1.3 | **provato su hardware** / **tried on hardware** | Ogni azione e feedback con `scripts/action-test.mjs` contro OBS 33.0.1 sullo stesso Mac, tranne il freeze (serve un'uscita avviata); quelli di CuePlayer anche dai tasti pronti in Companion, il 7 dicembre 2026. / Every action and feedback with `scripts/action-test.mjs` against OBS 33.0.1 on the same Mac, except freeze (it needs a running output); CuePlayer's also from the ready buttons in Companion, on 7 December 2026. |
| Windows | **non provato** / **not tried** | |
| Linux, Raspberry Pi, CompanionPi | **non provato** / **not tried** | |
| Companion su un altro computer della rete / on another computer of the network | **non provato** / **not tried** | obs-websocket accetta connessioni dalla rete; la prova è stata fatta sullo stesso computer. / obs-websocket accepts network connections; the test was on the same computer. |

## Limiti / Limits

- Lato OBS valgono la compatibilità e le prove di ogni plugin: i comandi da remoto sono provati solo su Mac. / On the OBS side each plugin's compatibility and tests apply: remote commands are tried on Mac only.
- Non è nell'elenco ufficiale dei moduli di Companion: si importa dal pacchetto. / Not in Companion's official module list: it is imported from the package.

Un problema su un sistema non provato? Scrivi a info@yearnorth.com con il log della connessione di Companion e quello di OBS. / A problem on a system not tried? Write to info@yearnorth.com with Companion's connection log and the OBS log.
