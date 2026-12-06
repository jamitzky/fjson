# fjson Studio

**[Deutsch](README.md) · [English](readme_en.md) · [Français](readme_fr.md) · [Español](readme_es.md) · [Italiano](readme_it.md) · [Türkçe](readme_tr.md) · [日本語](readme_ja.md) · [中文](readme_zh.md)**

## Online e download

Dopo un deployment Pages riuscito: [Apri Studio](https://jamitzky.github.io/fjson/web/) · [HTML autonomo](https://jamitzky.github.io/fjson/web/fjson-studio.html) · [Pagina di download](https://jamitzky.github.io/fjson/).

Il [manifesto](DESIGN-MANIFEST.md) richiede un unico HTML offline senza capacità del sistema host per i programmi FJ@. [GitHub Actions](../.github/workflows/studio-pages.yml) ricostruisce dai sorgenti modulari, verifica interprete, moduli, esempi e IDE e apre una copia isolata in Chromium senza rete. Vengono pubblicate solo build riuscite di main. L’artefatto `fjson-studio-offline` include HTML, licenza e ZIP dei sorgenti corrispondenti. Selezionare GitHub Actions come Source in [Settings → Pages](https://github.com/jamitzky/fjson/settings/pages).

## FJSON e fjnice

**＋ FJSON** e **＋ fjnice** creano schede di codice; **＋ Daten** crea schede dati. Le due sintassi condividono la stessa sessione dell’interprete. La shell ha un proprio selettore del linguaggio. **Formatieren** formatta il codice; **FJSON → fjnice** e **fjnice → FJSON** traducono in una nuova scheda senza modificare l’originale. I file `.fjn` e `.fjnice` contengono fjnice; i dati rimangono JSON.

Sotto 800 pixel CSS, i pannelli di codice, dati, shell e risultati sono impilati verticalmente in una pagina scorrevole. **Doku** e **Handbuch** offrono documentazione ricercabile e un manuale offline.

Alle 73 lezioni FJSON originali si aggiungono 59 esempi fjnice, tra cui oggetti JSON calcolati, pipeline e autodescrizione. Restano disponibili i 43 passi del tutorial e gli 11 frammenti shell.

```text
{"x": 1 .+. 1}
```

`{"x": 2}`

Il [registro delle funzioni condiviso](../fjson/function_registry.json) descrive 59 forme del core e funzioni di libreria. `doku()`, `doku("map")` e `doku("suche", "liste")` funzionano in entrambi gli interpreti. Le nuove funzioni includono `sum`, `product`, `at`, `fold1`, `textlength` e `divexact`. Il compilatore Python e i 44 casi di conformità comuni sono descritti nella [guida fjnice](../studio/README.md). Core 0.3 rimane invariato; i metadati non concedono permessi e non sono una prova formale.

## File unico per l’uso offline

[fjson-studio.html](fjson-studio.html) contiene l’intero interprete JavaScript, l’IDE e il CSS. Scaricare questo solo file e aprirlo nel browser locale. Non servono server o Internet.

L’area di lavoro mostra codice a sinistra e dati a destra, con un divisore trascinabile. Le schede codice cambiano solo l’editor sinistro; quelle dati solo il destro. Esegui valuta il codice visibile con tutte le schede dati aperte. Apri e Salva agiscono sull’ultima scheda selezionata.

Le schede iniziali sono Input e Daten (dati). I pulsanti ＋ FJSON, ＋ fjnice e ＋ Daten ne creano altre. La prima scheda dati è disponibile come `@data`, le successive come `@data2`, `@data3` ecc. I nomi rimangono associati alle schede; chiudendole si rimuove il binding. Incollare i dati o caricare un JSON locale. Tutte le schede dati aperte vengono associate nuovamente a ogni esecuzione.

Con i dati `{"answer": 41}`, eseguire:

```json
["@plus", ["@get", "@data", "answer"], 1]
```

Il risultato è 42. `@get` legge una chiave o un indice di array; `@length` conta gli elementi. Dati JSON non validi interrompono la valutazione con un errore. L’evidenziazione distingue identificatori, stringhe, numeri e punteggiatura JSON.

Usare `@matcho`, `@membero` e `@patho` per interrogare dati annidati. Gli esempi di [LOGIC_JSON.md](../LOGIC_JSON.md) funzionano con i dati caricati in `@data`.

Il menu Beispiele contiene 73 lezioni in otto categorie espandibili: basi JSON, funzioni, flusso di controllo, aritmetica, intervalli e liste, logica, query su grafi e composizione J. Shell-Snippets inserisce undici espressioni brevi senza eseguirle. Tutorial propone 43 passi su basi, funzioni, dati, query relazionali, grafi, moduli e composizione J. Ogni passo spiega il tema, permette di navigare e caricare ed eseguire l’esempio. I testi sono inclusi offline.

Gli esempi J caricano la [libreria J](../J_MODULE.md) nella sessione comune, anche dopo il reset. [SHOWCASE.md](../SHOWCASE.md) spiega le operazioni aritmetiche e sulle liste. Gli esempi lunghi includono una dichiarazione eseguibile `@kommentar`. Liste e oggetti semplici occupano una riga; le espressioni annidate sono indentate.

Gli esempi Fred e di riferimenti caricano automaticamente i dati in `@data`. [fred.json](../examples/fred.json) e [graph_refs.json](../examples/graph_refs.json) sono incorporati nell’HTML offline. Salvare prima le modifiche alla scheda dati, se necessario.

Code ausführen o Ctrl/⌘+Invio esegue il codice a sinistra con i dati a destra. La shell in basso a sinistra ha un pulsante e una scorciatoia Ctrl/⌘+Invio propri. Risultati ed errori compaiono in basso a destra. I divisori orizzontale e verticale regolano altezza e larghezza di shell e risultati; si possono trascinare o usare con le frecce. La toolbar apre un JSON locale nella scheda attiva, salva la scheda e resetta la sessione. Ctrl/⌘+S salva la scheda attiva. Le dichiarazioni globali persistono fino al reset. Apertura e salvataggio avvengono tramite il browser; i programmi FJ@ non ottengono capacità di accesso ai file.

## Sorgenti e sviluppo

[index.html](index.html), [app.mjs](app.mjs), [showcase.mjs](showcase.mjs), [tutorial.mjs](tutorial.mjs) e [style.css](style.css) costituiscono la versione modulare, con [../js/fjson.mjs](../js/fjson.mjs). Rigenerare il file autonomo dopo le modifiche:

```sh
node web/build-standalone.mjs
node js/test-pages.mjs
```

Per la versione modulare e la [pagina di test](../js/browser-test.html), avviare un server dalla radice del repository:

```sh
python -m http.server 8000
```

Aprire http://localhost:8000/web/ oppure http://localhost:8000/js/browser-test.html. Il file unico non necessita del server. La valutazione è locale nel browser; l’IDE non concede capacità di accesso a file, processi o rete ai programmi FJ@. L’interfaccia e il tutorial sono attualmente in tedesco; è tradotta solo la documentazione.
