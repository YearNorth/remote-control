# RemoteControl · guida utente

RemoteControl è il modulo di Bitfocus Companion per i plugin YearNorth per OBS Studio: EasyMatrix, QuickOverlay, TimeManager e CuePlayer. Da uno Stream Deck, o da qualsiasi superficie comandata da Companion, mandi in onda preset e instradamenti, titoli, timer e cue, e vedi sui tasti cosa è in onda e cosa è pronto, con gli stessi colori dei pannelli dei plugin.

RemoteControl è gratuito e open source (MIT). Sostegno facoltativo su [Buy Me a Coffee](https://buymeacoffee.com/yearnorth).

![Una pagina di Companion fatta con i pulsanti pronti di RemoteControl: i preset di EasyMatrix nella prima riga, la scaletta di QuickOverlay nella seconda, i timer di TimeManager nella terza, gli instradamenti di un'uscita nella quarta](images/companion-buttons.png)

## 1. Requisiti

- **Bitfocus Companion 5.1** o successivo, su qualsiasi sistema su cui gira Companion.
- **OBS Studio 33.0.1** con **obs-websocket** attivo. obs-websocket è compreso in OBS: non c'è altro da installare.
- Almeno uno fra **EasyMatrix 2.3.0**, **QuickOverlay 1.1.0**, **TimeManager 1.1.0**, **CuePlayer 0.1.0** (o successivi): le versioni che accettano i comandi da remoto.

Companion può girare sul computer di OBS o su un altro computer della stessa rete.

## 2. Installazione e aggiornamento

RemoteControl non è (ancora) nell'elenco dei moduli di Companion: si installa dal suo pacchetto.

1. Scarica `yearnorth-remote-control-<versione>.tgz` dalla pagina [Releases](https://github.com/YearNorth/remote-control/releases/latest).
2. In Companion: **Modules → Import module package**, e scegli il file.

Per aggiornare, importa allo stesso modo il pacchetto nuovo: connessioni e pulsanti restano.

## 3. Attivare obs-websocket

In OBS: **Strumenti → Impostazioni server WebSocket**.

1. Spunta **Abilita il server WebSocket**.
2. Lascia la porta a **4455**, o annota quella che scegli.
3. Tieni attiva **Abilita autenticazione**, e premi **Visualizza informazioni di connessione** per copiare la password.

> **Sicurezza.** Chi ha la password di obs-websocket può mandare in onda preset, titoli e timer e mandare messaggi al relatore. Custodiscila, e usa obs-websocket solo su una rete fidata.

## 4. La connessione

In Companion: **Connections → Add Connection**, cerca **RemoteControl** e aggiungila.

![La connessione RemoteControl: host, porta e password di obs-websocket](images/companion-connection.png)

- **Host**: `127.0.0.1` se OBS è sullo stesso computer; altrimenti l'indirizzo del computer con OBS.
- **Port**: la porta di obs-websocket, di solito 4455.
- **Password**: quella del passo 3; lasciala vuota solo se in OBS l'autenticazione è disattivata.

La connessione diventa verde e nomina i plugin che ha trovato, con la loro versione. Se OBS è chiuso riprova ogni 5 secondi; se la password è sbagliata lo dice.

**Solo quello che hai.** All'avvio il modulo chiede a ogni plugin la sua versione, e mostra azioni, feedback, variabili e pulsanti pronti di quelli installati.

RemoteControl convive con il modulo **OBS Studio** di Companion: obs-websocket accetta più client, quindi scene e registrazione restano a quel modulo e i plugin a questo.

## 5. I pulsanti pronti

**Buttons → Presets → RemoteControl** ha i pulsanti pronti, fatti dai tuoi elenchi in OBS: uno per preset, per instradamento, per voce della scaletta, per timer. Trascinane uno su un tasto della griglia.

![I pulsanti pronti di RemoteControl nel pannello Presets di Companion](images/companion-presets.png)

- **EasyMatrix**: TAKE e modalità (TAKE, Discard, Direct, Preview); un pulsante per preset; la colonna PGM, se EasyMatrix ce l'ha; Freeze, uno per uscita; e «Route to» per ogni uscita, un pulsante per ingresso.
- **QuickOverlay**: la riga del TAKE (TAKE, Clear, Continue, Next, e un pulsante con il titolo in onda); un pulsante per voce della scaletta.
- **TimeManager**: la riga del TAKE e il messaggio (TAKE, Clear, il timer in onda con il suo tempo, Push Message); poi, per ogni timer, take, start / pause con il suo tempo, reset, +1 e −1 minuto, più lento e più veloce.
- **CuePlayer**: la riga del TAKE (TAKE con il cue pronto, Clear, Previous, Next, play / pausa, e il cue in onda con il tempo che resta).

I nomi dei pulsanti sono in inglese, come l'interfaccia di Companion. L'elenco segue OBS: un preset, un instradamento, una voce della scaletta o un timer aggiunti in OBS hanno il loro pulsante pronto.

## 6. I colori sui tasti

I tasti si accendono come i pannelli dei plugin:

- **rosso**: in onda (un preset, un ingresso su un'uscita, un titolo, un timer; TAKE quando c'è qualcosa da mandare in onda);
- **arancione**: pronto per il TAKE (il preset preparato, l'ingresso successivo, il titolo o il timer pronto);
- **verde**: un timer in corso, il cue in onda che suona;
- **ambra**: un conto alla rovescia oltre la soglia di avviso; nell'ultima parte e nello sforamento il suo tasto start / pause diventa rosso.

Il tempo di un timer è sul tasto e segue il pannello di TimeManager secondo per secondo, anche quando va più veloce o più lento. Il tempo che resta del cue in onda di CuePlayer è calcolato dal suo stato allo stesso modo, secondo per secondo; è vuoto quando la fine non è nota.

## 7. Azioni e feedback

Per costruire pulsanti tuoi, ogni comando da remoto dei plugin è un'azione, uguale a un clic nei loro pannelli (in Companion hanno i nomi in inglese):

- **EasyMatrix**: TAKE, mandare in onda un preset, richiamare un preset, caricare un preset in Preview, Discard, instradare, scena PGM, Direct / Preview, freeze.
- **QuickOverlay**: TAKE, mandare in onda una voce, preparare una voce, Clear, Continue, Next.
- **TimeManager**: TAKE, mandare in onda un timer, preparare un timer, Clear, start, pause, start / pause, reset, aggiungere o togliere tempo, impostare la velocità, più veloce / più lento, testo del Push Message, mostrare / nascondere il Push Message.
- **CuePlayer**: TAKE, mandare in onda un cue, preparare un cue, Clear, Stop, play / pausa, ripartire, Next, Previous, gain (a un valore da −60 a +12 dB, o su e giù), loop (acceso, spento, acceso / spento).

I feedback danno i colori della sezione 6: preset in onda o preparato, ingresso in onda o preparato su un'uscita, TAKE in attesa, modalità, uscita in freeze, scena PGM in onda o preparata; titolo in onda o pronto; timer in onda, pronto o in corso, tempo quasi finito, Push Message visibile; cue in onda o pronto, cue che suona, loop acceso.

Gli elementi si scelgono da elenchi e sono indicati dai loro id stabili: rinominare un preset, un timer o un'uscita in OBS non rompe un pulsante.

## 8. Le variabili

Le variabili dicono cosa è in onda e cosa è pronto in ogni plugin, per i testi dei tasti o per altri moduli. Sono in **Variables → remotecontrol**.

![Le variabili di RemoteControl in Companion: i timer di TimeManager con il loro tempo](images/companion-variables.png)

- **EasyMatrix**: modalità, TAKE in attesa, transizione del TAKE, preset in onda e preparato, scena PGM in onda e preparata; per ogni uscita il nome, l'ingresso in onda e quello preparato.
- **QuickOverlay**: il titolo in onda e quello pronto, con i loro template.
- **TimeManager**: il timer in onda e quello pronto con il loro tempo, il Push Message e se è visibile; per ogni timer il nome, il tempo mostrato, la fase (normal, warning, danger o overtime) e la velocità.
- **CuePlayer**: il cue in onda e quello pronto con i loro numeri, il tempo che resta e quello trascorso del cue in onda, la durata del file del cue pronto.

Si scrivono come `$(remotecontrol:tm_on_air_time)`: `remotecontrol` è l'etichetta della connessione, e cambia se rinomini la connessione.

## 9. Quando un'azione non si può fare

Quando il plugin rifiuta un comando, per esempio un preset cancellato in OBS, niente da mandare in onda con TAKE o un'uscita non attiva, il motivo è scritto nel log della connessione (**Connections → ⋮ → Logs**), come lo risponde il plugin. In onda non cambia nulla.

Mentre OBS è chiuso i tasti restano al loro posto, e gli elenchi tornano quando OBS si riapre.

## 10. Limiti della versione 0.1.0

- Quello che nei pannelli chiede una conferma (cancellare), il salvataggio, la modifica di scalette, template e stili, e in EasyMatrix il nero (Black), le uscite, i test pattern, il multiview e i canvas non ci sono: i plugin non li offrono da remoto.
- Il tempo dei timer usa il formato automatico (05:00, 1:05:00), e l'orologio mostra i secondi.
- Provato su Mac con Companion 5.1.3; non ancora provato con Companion su Windows.
- Non è (ancora) nell'elenco dei moduli di Companion: si importa dal suo pacchetto.

## 11. Supporto

Scrivi a info@yearnorth.com, con le versioni di Companion, OBS, dei plugin e di RemoteControl, e il log della connessione.

YearNorth non è affiliato a Bitfocus né a OBS Studio. Companion, Stream Deck, OBS e i relativi marchi appartengono ai rispettivi titolari.
