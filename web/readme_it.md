# fjson Studio

**[Deutsch](README.md) · [English](readme_en.md) · [Français](readme_fr.md) · [Español](readme_es.md) · [Italiano](readme_it.md) · [Türkçe](readme_tr.md) · [日本語](readme_ja.md) · [中文](readme_zh.md)**

## Online e download

Dopo un deployment Pages riuscito: [Apri Studio](https://jamitzky.github.io/fjson/web/) · [HTML autonomo](https://jamitzky.github.io/fjson/web/fjson-studio.html) · [Pagina di download](https://jamitzky.github.io/fjson/).

Il [manifesto](DESIGN-MANIFEST.md) richiede un unico HTML offline senza capacità del sistema host per i programmi FJ@. [GitHub Actions](../.github/workflows/studio-pages.yml) ricostruisce dai sorgenti modulari, verifica interprete, moduli, esempi e IDE e apre una copia isolata in Chromium senza rete. Vengono pubblicate solo build riuscite di main. L’artefatto `fjson-studio-offline` include HTML, licenza e ZIP dei sorgenti corrispondenti. Selezionare GitHub Actions come Source in [Settings → Pages](https://github.com/jamitzky/fjson/settings/pages).

## FJSON e fjnice

**New** offre sei tipi: `json-data`, `fjson`, `fjnice`, `fjson-shell`, `fjnice-shell`, `Doku`. Gli schermi stretti mostrano una scheda; quelli larghi mostrano un pannello affiancato ogni 420 pixel CSS, fino al numero di schede aperte. I risultati rimangono in un unico pannello inferiore. Da 1100 pixel CSS le definizioni globali appaiono accanto ai risultati. I divisori orizzontali e verticali (anche risultati/definizioni) sono regolabili con puntatore o frecce. La barra su una riga inizia con Run, seguito da New, Layout, Format, File, Help e Misc. Layout offre Auto e 1–12 finestre, in base allo spazio e alle schede aperte. Format offre fjson2fjnice, fjnice2fjson, format-fjson e format-fjnice, con larghezza obiettivo di 88 caratteri. File contiene Load, Save, Load data e Save data. Help raggruppa Examples, Shell snippets, Tutorials, Doku e Handbook. Misc comprende Settings (dimensione del carattere, larghezza di formattazione e ripristino delle larghezze), Reset session e temi Dark/Light. Load data usa la scheda dati attiva o una nuova; Save data usa quella attiva o l’ultima utilizzata. **Run** (Ctrl/⌘+Invio) esegue la scheda codice o shell attiva; nelle schede dati convalida e associa il JSON senza valutarlo. Le schede iniziali sono fjson, json-data e fjson-shell. Tutte condividono la sessione. La prima scheda dati è associata a `@data`, le successive a `@data2`, `@data3` ecc. Chiudendo una scheda si rimuove il binding. I dati aperti vengono associati prima di ogni esecuzione. Format formatta la scheda attiva; la conversione apre una nuova scheda codice o shell. Aprire/salvare usa il tipo attivo; `.fjn` e `.fjnice` contengono fjnice, i dati restano JSON. Ctrl/⌘+S salva la scheda. Il reset cancella sessione e output. I file sono gestiti dal browser, senza concedere autorizzazioni di sistema a FJ@.

Restano disponibili offline 73 lezioni FJSON, 72 esempi fjnice, 43 passi del tutorial, 11 frammenti shell, Doku e Handbuch. I frammenti sono caricati in una scheda shell senza eseguirli. Gli esempi possono sostituire `@data` con i dati Fred o i riferimenti. Il registro condiviso e il compilatore Python sono descritti nella [guida fjnice](../studio/README.md). Core 0.3 rimane invariato.

```text
{"x": 1 .+. 1}
```

`{"x": 2}`

[fjson-studio.html](fjson-studio.html) · [README](README.md) · [SHOWCASE](../SHOWCASE.md)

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

**Run | File | New | Format | Misc | Help** è l’ordine dei menu; Layout si trova in Misc. FJ@nice supporta `+ - * / ^`, confronti, diadi `.op.`, `let({bindings}, body)` e `letrec({bindings}, body)`. La libreria offre `type` e `dispatch` binario con firme esatte e caratteri jolly. I vecchi alias aritmetici restano validi. Vedi la [guida](../studio/README.md).
