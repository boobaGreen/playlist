# Bia&Me 🪴📽️🎧

Frontend dedicato e personale per la playlist YouTube **Bia&Me** (`PLclqyect1wW4`), costruito con **Vite + React + TypeScript**.

## Cosa include

- **Cinema & Vinile**: player YouTube senza distrazioni (`youtube-nocookie.com`) con passaggio rapido tra modalità Cinema (`📽️`) e giradischi Vinile (`🎧`).
- **Sempre aggiornata senza API key**: `scripts/sync-playlist.mjs` legge tutti i video direttamente dalla playlist YouTube e aggiorna `public/playlist.json`.
- **Sync giornaliera su GitHub Pages**: la workflow `.github/workflows/sync-playlist.yml` si esegue ogni mattina, aggiorna `public/playlist.json` se ci sono nuovi video e pubblica il sito su GitHub Pages.
- **Ricordi di coppia**: preferiti (`❤️`), visti (`✓`), simbolo emoji (`🪴🌱🎈☀️▶️📽️🎧`) e nota personale per ogni video, salvati in `localStorage` con **Esporta / Importa JSON**.
- **Atmosfere & filtri**: filtri automatici per Cinema, Musica, Danza, Jazz, Live, Italia, Nuovi e Preferiti, più ricerca istantanea e tasto **🎈 Sorprendici**.
- **Due temi**: Sole (chiaro caldo) e Sera (cinema scuro).

## Scorciatoie da tastiera

- `Spazio`: play / pausa
- `←` / `→`: video precedente / successivo
- `S`: sorpresa casuale
- `R`: attiva/disattiva modalità Vinile
- `T`: modalità Sala Cinema

## Sviluppo locale

```bash
npm install
npm run sync   # aggiorna public/playlist.json dalla playlist YouTube
npm run dev    # avvia in locale
npm run build  # build di produzione in dist/
```

## Pubblicazione su GitHub Pages

1. Su GitHub (`https://github.com/boobaGreen/playlist`) vai in **Settings → Pages**.
2. In **Build and deployment → Source**, scegli **GitHub Actions**.
3. Al push su `main` il sito verrà pubblicato automaticamente e si aggiornerà ogni giorno alle 07:00 UTC.
