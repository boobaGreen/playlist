# Bia&Clod 🪴📽️🎧

Frontend personale e mobile-first per le playlist YouTube **Bia&Clod** (Video/Musica `PLclqyect1wW4` e Podcast `PLSrxG97z8ZCs`), costruito con **Vite + React + TypeScript**.

La versione attuale è definita in [`package.json`](./package.json) ed è visibile direttamente in app (header e footer).
Per lo storico delle modifiche consulta [`CHANGELOG.md`](./CHANGELOG.md).

## Funzionalità principali

- **Video & Podcast**: switcher rapido nella topbar tra la playlist Video/Musica e la playlist Podcast.
- **Cinema & Vinile**: player YouTube senza distrazioni (`youtube-nocookie.com`) con passaggio rapido tra modalità Cinema e giradischi Vinile.
- **Sempre aggiornata**:
  - `scripts/sync-playlist.mjs` legge i video/episodi da YouTube (seguendo anche la paginazione) e aggiorna `public/playlist.json` e `public/podcasts.json`.
  - La workflow `.github/workflows/sync-playlist.yml` esegue la sync automatica e pubblica su GitHub Pages.
  - Il pulsante **Aggiorna** nell'header interroga `/api/sync` per importare subito eventuali novità.
- **Ricerca & filtri**: ricerca multi-parola su titolo e artista, filtri per atmosfera (`Nuovi`, `Da vedere`, `Cinema`, `Musica`, `Danza`, `Jazz`, `Live`, `Italia` / durata per i Podcast), vista **Lista / Griglia**, modalità **Casuale** (Fisher-Yates) e tasto **Pesca a caso**.
- **Link Spotify**: collegamento rapido di ricerca su Spotify per brani musicali ed episodi podcast.
- **Due temi**: Sera (scuro, default) e Sole (chiaro caldo).
- **Stato locale minimo**: traccia visti/ascoltati, ultimo video, autoplay e tema in `localStorage`.

## Scorciatoie da tastiera

- `Spazio`: play / pausa
- `←` / `→`: precedente / successivo
- `S`: sorpresa casuale
- `R`: attiva/disattiva modalità Vinile
- `T`: modalità Sala Cinema

## Sviluppo locale

```bash
npm install
npm run sync   # aggiorna public/playlist.json e public/podcasts.json da YouTube
npm run dev    # avvia in locale
npm run build  # build di produzione in dist/
npm run lint   # controlli oxlint
```

## Gestione versioni e changelog

Ogni modifica rilevante segue questa routine:
1. Aggiornare `"version"` in `package.json` (SemVer: `patch` per fix, `minor` per nuove feature, `major` per cambi importanti).
2. Aggiungere la relativa voce in cima a [`CHANGELOG.md`](./CHANGELOG.md).
3. La UI dell'app mostra automaticamente la nuova versione (`__APP_VERSION__`) senza modifiche aggiuntive.
