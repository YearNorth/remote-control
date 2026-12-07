# RemoteControl

[English](README.md)

**RemoteControl** è un modulo di [Bitfocus Companion](https://bitfocus.io/companion) per i plugin YearNorth per OBS Studio: [EasyMatrix](https://github.com/YearNorth/easy-matrix), [QuickOverlay](https://github.com/YearNorth/quick-overlay), [TimeManager](https://github.com/YearNorth/time-manager) e CuePlayer. Da uno Stream Deck o da qualunque superficie comandata da Companion si mandano in onda preset e rotte, titoli, timer e cue, e sui pulsanti si vede cosa è in onda e cosa è pronto.

- **Una sola connessione per i quattro plugin**, tramite obs-websocket, che arriva con OBS. Nessuna porta in più, nessuna altra app. Convive con il modulo OBS Studio di Companion.
- **Solo quello che hai**: all'avvio il modulo chiede la versione a ogni plugin e mostra azioni, feedback, variabili e preset di quelli installati.
- **Azioni** per ogni comando da remoto dei plugin, uguali al clic nei loro pannelli.
  - EasyMatrix: TAKE, preset, Carica il preset in Preview, Scarta, rotta, scena PGM, Diretta / Preview, freeze.
  - QuickOverlay: TAKE, manda in onda una riga, prepara, Clear, Continue, elemento successivo.
  - TimeManager: TAKE, manda in onda un timer, prepara, Clear, avvio / pausa, reset, ±tempo, velocità, Push Message.
  - CuePlayer: TAKE, manda in onda un cue, prepara, Clear, Stop, play / pausa, riparti, precedente / successivo, gain, loop.
- **Feedback** con i colori dei pannelli: rosso in onda, arancione pronto per il TAKE, verde in corso (un timer, il cue che suona), ambra quando il tempo di un timer sta per finire.
- **Variabili**: cosa è in onda e cosa è pronto in ogni plugin, l'ingresso in onda su ogni uscita, tempo, fase e velocità di ogni timer, il Push Message, il cue in onda con il tempo che resta e quello trascorso.
- **Pulsanti pronti** fatti dalle tue liste: uno per preset, per rotta, per riga della scaletta, per timer, e la riga del TAKE di CuePlayer.
- Ogni elemento è indicato dal suo id stabile: rinominare in OBS un preset, un timer o un'uscita non rompe i pulsanti.

Richiede Companion 5.1 o successivo, OBS Studio 33.0.1 con obs-websocket attivo e almeno uno tra EasyMatrix 2.3.0, QuickOverlay 1.1.0, TimeManager 1.1.0, CuePlayer 0.1.0 o successivi.

Il modulo è **gratuito e open source** (MIT). Non è (ancora) nell'elenco dei moduli di Companion: si installa dal suo pacchetto, come spiegato sotto.

## Installazione

1. Scarica `yearnorth-remote-control-<versione>.tgz` da [Releases](https://github.com/YearNorth/remote-control/releases/latest).
2. In Companion: **Modules → Import module package** e scegli il file.
3. **Connections → Add Connection**, cerca **RemoteControl**.
4. In OBS: **Strumenti → Impostazioni server WebSocket**. Attiva il server e copia porta e password nella connessione (host `127.0.0.1` se OBS è sullo stesso computer).

La connessione diventa verde e indica i plugin trovati. In **Buttons → Presets → RemoteControl** ci sono i pulsanti pronti.

> **Sicurezza.** Chi ha la password di obs-websocket può mandare cose in onda. Custodiscila e usa obs-websocket solo su una rete fidata.

## Da sapere

- Quando un'azione non si può fare (un elemento cancellato in OBS, niente da mandare in onda, un'uscita non avviata), il motivo è scritto nel registro della connessione, con la risposta del plugin.
- Il tempo dei timer segue il pannello di TimeManager ed è calcolato dallo stato del plugin senza richiederlo di continuo; usa il formato automatico (05:00, 1:05:00) e l'orologio mostra i secondi.
- Il tempo del cue in onda di CuePlayer è calcolato allo stesso modo, dalla sua posizione nello stato: quello che resta fino al punto Out (vuoto quando la fine non è nota) e quello trascorso dal punto In.
- Non ci sono le funzioni che nei pannelli chiedono una conferma (cancellare), il salvataggio, la modifica di scalette, template e stili, né il Nero, le uscite, i test pattern, la multiview e i canvas di EasyMatrix: i plugin non le offrono da remoto.

I comandi da remoto dei plugin sono descritti nel loro `docs/INTEGRATION.md`.

## Sviluppo

Node 22 o successivo.

```bash
npm install
npm run build
npm test
npm run package
```

`npm run package` crea il `.tgz` da importare. Per usarlo dai sorgenti, imposta nelle impostazioni del launcher di Companion la **cartella dei moduli sviluppatore** sulla cartella che contiene questa.

`scripts/smoke-test.mjs` legge gli stati dei tre plugin con il codice del modulo e controlla liste e variabili, senza cambiare niente. `scripts/action-test.mjs` esegue ogni azione e controlla i feedback con un OBS vero: cambia rotte, preset, titoli e timer e li rimette com'erano, quindi va usato su una collezione di scene di prova, mai durante uno spettacolo.

## Licenza

MIT, vedi [LICENSE](LICENSE). © 2026 YearNorth.
