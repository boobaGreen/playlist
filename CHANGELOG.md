# Changelog — Bia&Clod

Tutte le modifiche rilevanti dell'app vengono tracciate qui.
Il formato segue [Keep a Changelog](https://keepachangelog.com/it/1.1.0/) e il versionamento segue [SemVer](https://semver.org/lang/it/).

La versione corrente è definita in [`package.json`](./package.json) (unica fonte di verità) ed è visibile direttamente nell'interfaccia dell'app accanto al titolo **Bia&Clod** e nel footer.

## [1.1.3] — 2027-01-01

### Risolto
- **GitHub Actions non rimuove più i brani italiani geobloccati**: reso conservativo anche `scripts/sync-playlist.mjs` (che gira su server USA tramite GitHub Actions), con `hl: 'it' / gl: 'IT'` e preservazione dei brani già presenti nella baseline (opzione `--prune` per pulire manualmente da IP Italia).
- **Ripristinata *Carina* insieme alla nuova *Oh Baby Kiss Me* di Nicola Arigliano** in `public/playlist.json`.

## [1.1.2] — 2026-12-31

### Risolto
- **Recuperati 5 brani italiani geobloccati fuori dall'Italia (inclusa *Carina* di Nicola Arigliano)**: YouTube nascondeva alcuni brani (es. *Carina*, *L'Amour*, *Hold Me*) quando la sync girava su server USA (GitHub Actions / Vercel), mostrando 113 brani invece di **118**.
  - Ri-sincronizzato `public/playlist.json` da IP Italia (**118 brani**).
  - Reso conservativo `mergePlaylists()` in `src/App.tsx`: l'auto-sync non elimina più i brani geobloccati già presenti nella baseline.
  - Configurato `vercel.json` sulla regione **Milano (`mxp1`)** e `hl: 'it' / gl: 'IT'` in `api/sync.js`.

## [1.1.1] — 2026-12-31

### Modificato
- **Pulsante header più chiaro**: rinominato `🎈 Sorprendici` in **`Pesca a caso`** con icona dadino (`Dices`), per distinguerlo subito dal toggle `Casuale ON/OFF` e da `Rimescola` nella playlist.
- **Toast e tooltip allineati**: rimossa l'emoji ridondante e chiarito che il pulsante fa partire subito un brano casuale mescolando la coda.

### Aggiunto
- **Auto-sync silenzioso all'apertura**: oltre a leggere subito `playlist.json`/`podcasts.json`, l'app interroga automaticamente `/api/sync` in background all'avvio così i nuovi brani aggiunti su YouTube (es. da 112 → 113) compaiono da soli senza dover premere **Aggiorna**.

### Risolto
- **Salto di layout nell'header della playlist**: su desktop, il cambio di testo tra `Casuale` e `Rimescola` faceva andare a capo i controlli. Ora la riga 1 tiene fissi **`Playlist`** + **`Lista / Griglia`** e la riga 2 ospita stabilmente **`Ordine / Casuale`** a sinistra e **`Rimescola`** a destra.

## [1.1.0] — 2026-12-31

### Aggiunto
- **Vero shuffle Fisher-Yates senza ripetizioni**: introdotta una coda mescolata persistente (`src/utils/shuffle.ts`) separata per **Video/Musica** (attiva di default) e **Podcast** (disattiva di default).
- **Toggle `Casuale` nella barra player** e **`Ordine / Casuale` + `Rimescola`** nella toolbar della playlist (accanto a `Lista / Griglia`). Quando la modalità casuale è attiva, Lista e Griglia mostrano direttamente l'ordine mescolato mantenendo sul thumbnail il numero originale della playlist.
- **Avvio smart ibrido**: all'apertura dell'app su Video/Musica (senza `?v=`) parte un brano casuale con priorità ai non visti e compare una pill discreta **`Riprendi ultimo: …`** per tornare con un tap all'ultimo video riprodotto. I Podcast salvano e riprendono `lastPodcastId` (o il primo da ascoltare).

### Modificato
- **Tasto `Sorprendici` (e tasto `S`)**: oltre a pescare subito un brano casuale (preferendo i non visti), ora attiva la modalità **Casuale** e rimescola la coda partendo da quel brano, così l'ascolto prosegue in ordine random invece di tornare alla sequenza raw.
- **Riquadro «In programma dopo»**: indica esplicitamente `Casuale` quando la coda è mescolata e mostra il reale prossimo brano random.

## [1.0.0] — 2026-12-31

### Aggiunto
- **Versioning visibile in app**: badge versione (`v1.0.0`) accanto al titolo nell'header e nel footer, letto automaticamente da `package.json` tramite Vite (`__APP_VERSION__`).
- **Documentazione modifiche**: aggiunto `CHANGELOG.md` e aggiornato `README.md` allo stato attuale dell'app.

### Consolidato (dal percorso pre-1.0)
- **Brand `Bia&Clod`**: rinominato header e titolo pagina da *Bia&Me* a *Bia&Clod* (`cdda7b6`).
- **Sincronizzazione live da YouTube**: pulsante **Aggiorna** nell'header collegato all'endpoint `/api/sync` con fallback ai JSON statici (`404a423`).
- **Ricerca multi-parola e vista unificata**: ricerca simultanea su titolo e canale (es. `carina arigliano`) e toggle **Lista / Griglia** (`404a423`).
- **Filtro `Nuovi` affidabile**: baseline dei video iniziali così `🌱 Nuovi` evidenzia solo le vere nuove aggiunte (`9627cb2`).
- **Link Spotify intelligente**: apertura ricerca Spotify per brani musicali e podcast (`04392db`).
- **Playlist Podcast integrata**: switcher **Video / Podcast** nella topbar (`f03f86b`).
- **Polish mobile e favicon**: ottimizzazioni touch/safe-area/zoom input su iOS (`7903fcf`) e favicon SVG vinile + germoglio (`294d3ac`).
- **Sync completa playlist YouTube**: gestione token di paginazione YouTube per importare tutti i video (`cee1f8f`).

## [0.1.0] — Setup iniziale

### Aggiunto
- Prima versione del frontend React + TypeScript + Vite con modalità **Cinema** e **Vinile**, temi **Sera / Sole**, filtri per atmosfera e scorciatoie da tastiera (`cfba048`, `1fd63d6`).

### Rimosso in seguito
- Rimossi preferiti, note personali ed esportazione/importazione JSON locali per mantenere l'app più leggera e condivisa (`5539c0c`).
