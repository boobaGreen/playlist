import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Disc3,
  Download,
  ExternalLink,
  Film,
  Heart,
  LayoutGrid,
  List,
  Maximize2,
  Minimize2,
  Moon,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  Sun,
  Upload,
} from 'lucide-react';
import { YouTubePlayer, type YouTubePlayerHandle } from './components/YouTubePlayer';
import { useCoupleState } from './hooks/useCoupleState';
import {
  COUPLE_EMOJIS,
  type CatalogView,
  type Mood,
  type PlayerMode,
  type PlaylistData,
} from './types';
import { MOOD_META, formatTimeAgo, formatTotalDuration, hiResThumb, isNewVideo } from './utils/format';

type FilterKey = 'all' | 'new' | 'favorites' | 'unwatched' | Mood;

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'Tutti' },
  { key: 'new', label: '🌱 Nuovi' },
  { key: 'favorites', label: '❤️ Preferiti' },
  { key: 'unwatched', label: 'Da vedere' },
  { key: 'cinema', label: '📽️ Cinema' },
  { key: 'music', label: '🎧 Musica' },
  { key: 'dance', label: '🎈 Danza' },
  { key: 'jazz', label: '🎷 Jazz' },
  { key: 'live', label: '☀️ Live' },
  { key: 'italia', label: '🪴 Italia' },
];

export default function App() {
  const {
    state,
    toggleWatched,
    toggleFavorite,
    setEmoji,
    setNote,
    setLastVideoId,
    toggleAutoplay,
    toggleTheme,
    exportMemories,
    importMemories,
  } = useCoupleState();

  const [playlist, setPlaylist] = useState<PlaylistData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterKey>('all');
  const [search, setSearch] = useState('');
  const [playerMode, setPlayerMode] = useState<PlayerMode>('cinema');
  const [theater, setTheater] = useState(false);
  const [catalogView, setCatalogView] = useState<CatalogView>('gallery');
  const [toast, setToast] = useState<string | null>(null);

  const playerRef = useRef<YouTubePlayerHandle | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    fetch('./playlist.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<PlaylistData>;
      })
      .then((data) => {
        setPlaylist(data);
        const paramId = new URLSearchParams(window.location.search).get('v');
        const initial =
          data.videos.find((v) => v.id === paramId) ||
          data.videos.find((v) => v.id === state.lastVideoId) ||
          data.videos[0];
        if (initial) setActiveId(initial.id);
      })
      .catch(() => setLoadError('Non riesco a caricare playlist.json'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const videos = useMemo(() => playlist?.videos ?? [], [playlist]);

  const filteredVideos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return videos.filter((v) => {
      const mem = state.memories[v.id];
      if (filter === 'new' && !isNewVideo(v.firstSeen)) return false;
      if (filter === 'favorites' && !mem?.favorite) return false;
      if (filter === 'unwatched' && mem?.watched) return false;
      if (
        filter !== 'all' &&
        filter !== 'new' &&
        filter !== 'favorites' &&
        filter !== 'unwatched' &&
        !v.moods.includes(filter)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        v.title.toLowerCase().includes(q) ||
        v.channel.toLowerCase().includes(q) ||
        (mem?.note || '').toLowerCase().includes(q)
      );
    });
  }, [videos, filter, search, state.memories]);

  const activeVideo = useMemo(
    () => videos.find((v) => v.id === activeId) || videos[0] || null,
    [videos, activeId]
  );

  const activeMemory = activeVideo ? state.memories[activeVideo.id] || {} : {};

  const selectVideo = useCallback(
    (id: string, scrollTop = false) => {
      setActiveId(id);
      setLastVideoId(id);
      const url = new URL(window.location.href);
      url.searchParams.set('v', id);
      window.history.replaceState({}, '', url);
      if (scrollTop) window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [setLastVideoId]
  );

  const goStep = useCallback(
    (delta: number) => {
      const pool = filteredVideos.length > 0 ? filteredVideos : videos;
      if (!pool.length || !activeVideo) return;
      const idx = pool.findIndex((v) => v.id === activeVideo.id);
      const nextIdx = idx === -1 ? 0 : (idx + delta + pool.length) % pool.length;
      selectVideo(pool[nextIdx].id);
    },
    [filteredVideos, videos, activeVideo, selectVideo]
  );

  const surpriseMe = useCallback(() => {
    const pool = filteredVideos.length > 1 ? filteredVideos : videos;
    if (!pool.length) return;
    const candidates = pool.filter((v) => v.id !== activeVideo?.id);
    const pick = candidates[Math.floor(Math.random() * candidates.length)] || pool[0];
    selectVideo(pick.id, true);
    showToast(`🎈 Sorpresa: ${pick.title.slice(0, 44)}${pick.title.length > 44 ? '…' : ''}`);
  }, [filteredVideos, videos, activeVideo, selectVideo, showToast]);

  const handleEnded = useCallback(() => {
    if (activeVideo && !state.memories[activeVideo.id]?.watched) {
      toggleWatched(activeVideo.id);
    }
    goStep(1);
  }, [activeVideo, state.memories, toggleWatched, goStep]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space') {
        e.preventDefault();
        playerRef.current?.togglePlayPause();
      } else if (e.key === 'ArrowRight') {
        goStep(1);
      } else if (e.key === 'ArrowLeft') {
        goStep(-1);
      } else if (e.key.toLowerCase() === 's') {
        surpriseMe();
      } else if (e.key.toLowerCase() === 't') {
        setTheater((t) => !t);
      } else if (e.key.toLowerCase() === 'r') {
        setPlayerMode((m) => (m === 'cinema' ? 'vinyl' : 'cinema'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goStep, surpriseMe]);

  const stats = useMemo(() => {
    const totalSeconds = videos.reduce((acc, v) => acc + (v.durationSeconds || 0), 0);
    let watched = 0;
    let favorites = 0;
    for (const v of videos) {
      const m = state.memories[v.id];
      if (m?.watched) watched++;
      if (m?.favorite) favorites++;
    }
    return {
      totalSeconds,
      watched,
      favorites,
      percent: videos.length ? Math.round((watched / videos.length) * 100) : 0,
    };
  }, [videos, state.memories]);

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await importMemories(file);
      showToast('🌱 Ricordi importati con successo!');
    } catch {
      showToast('File JSON non valido');
    } finally {
      e.target.value = '';
    }
  };

  if (loadError) {
    return (
      <div className="loading-screen">
        <h1>Bia&amp;Me 🪴</h1>
        <p>{loadError}</p>
      </div>
    );
  }

  if (!playlist || !activeVideo) {
    return (
      <div className="loading-screen">
        <span style={{ fontSize: '2.2rem' }}>🪴📽️🎧</span>
        <h1>Caricamento di Bia&amp;Me…</h1>
        <p>Prepariamo le piante e il proiettore.</p>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            🪴
          </div>
          <div>
            <h1 className="brand-title">
              Bia<em>&amp;</em>Me
            </h1>
            <p className="brand-sub">
              <span>{playlist.count} clip</span>
              <span>·</span>
              <span>{formatTotalDuration(stats.totalSeconds)}</span>
              <span>·</span>
              <span>Aggiornata {formatTimeAgo(playlist.updatedAt)}</span>
              <span>🌱☀️</span>
            </p>
          </div>
        </div>

        <div className="topbar-actions">
          <button
            type="button"
            className="btn btn-sun"
            onClick={surpriseMe}
            title="Scegli un video a caso (tasto S)"
          >
            <Shuffle size={15} />
            <span>🎈 Sorprendici</span>
          </button>

          <button
            type="button"
            className={`btn ${playerMode === 'vinyl' ? 'btn-active' : ''}`}
            onClick={() => setPlayerMode((m) => (m === 'cinema' ? 'vinyl' : 'cinema'))}
            title="Passa tra Cinema e Vinile (tasto R)"
          >
            {playerMode === 'cinema' ? <Disc3 size={15} /> : <Film size={15} />}
            <span className="hide-sm">{playerMode === 'cinema' ? 'Vinile' : 'Cinema'}</span>
          </button>

          <button
            type="button"
            className={`btn ${theater ? 'btn-active' : ''}`}
            onClick={() => setTheater((t) => !t)}
            title="Modalità sala cinema (tasto T)"
          >
            {theater ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            <span className="hide-sm">{theater ? 'Riduci' : 'Sala'}</span>
          </button>

          <button
            type="button"
            className="btn btn-icon"
            onClick={toggleTheme}
            title={state.theme === 'sun' ? 'Passa a modalità sera' : 'Passa a modalità sole'}
            aria-label="Cambia tema"
          >
            {state.theme === 'sun' ? <Moon size={16} /> : <Sun size={16} />}
          </button>
        </div>
      </header>

      <main className={`workspace ${theater ? 'is-theater' : ''}`}>
        <section className="hero-column">
          <article className="player-card">
            <YouTubePlayer
              ref={playerRef}
              videoId={activeVideo.id}
              title={activeVideo.title}
              thumbnail={hiResThumb(activeVideo.id, activeVideo.thumbnail)}
              mode={playerMode}
              autoplay={state.autoplay}
              onEnded={handleEnded}
            />

            <div className="now-playing">
              <div className="now-meta-row">
                <div className="now-badges">
                  <span className="badge mono">
                    #{String(activeVideo.position).padStart(2, '0')} / {playlist.count}
                  </span>
                  {activeVideo.duration && <span className="badge mono">{activeVideo.duration}</span>}
                  {isNewVideo(activeVideo.firstSeen) && <span className="badge badge-new">🌱 Nuovo</span>}
                  {activeMemory.watched && (
                    <span className="badge badge-watched">
                      <Check size={12} /> Visto
                    </span>
                  )}
                  {activeMemory.emoji && <span className="badge">{activeMemory.emoji}</span>}
                  {activeVideo.moods.map((m) => (
                    <span key={m} className="badge">
                      {MOOD_META[m].emoji} {MOOD_META[m].label}
                    </span>
                  ))}
                </div>
                <a
                  href={`https://www.youtube.com/watch?v=${activeVideo.id}&list=${playlist.playlistId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mono"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                >
                  YouTube <ExternalLink size={12} />
                </a>
              </div>

              <h2 className="now-title">{activeVideo.title}</h2>
              <p className="now-channel">
                {activeVideo.channel}
                {activeVideo.uploadedText ? ` · ${activeVideo.uploadedText}` : ''}
              </p>

              <div className="transport-bar">
                <div className="transport-group">
                  <button type="button" className="btn btn-icon" onClick={() => goStep(-1)} aria-label="Precedente">
                    <SkipBack size={16} />
                  </button>
                  <button type="button" className="btn btn-primary" onClick={() => goStep(1)}>
                    <SkipForward size={15} />
                    <span>Prossimo</span>
                  </button>
                  <button
                    type="button"
                    className={`btn ${state.autoplay ? 'btn-active' : 'btn-ghost'}`}
                    onClick={toggleAutoplay}
                  >
                    <span>▶️ Autoplay {state.autoplay ? 'ON' : 'OFF'}</span>
                  </button>
                </div>

                <div className="transport-group">
                  <button
                    type="button"
                    className={`btn ${activeMemory.favorite ? 'btn-sun' : ''}`}
                    onClick={() => toggleFavorite(activeVideo.id)}
                  >
                    <Heart size={15} fill={activeMemory.favorite ? 'currentColor' : 'none'} />
                    <span className="hide-sm">{activeMemory.favorite ? 'Preferito' : 'Salva'}</span>
                  </button>
                  <button
                    type="button"
                    className={`btn ${activeMemory.watched ? 'btn-active' : ''}`}
                    onClick={() => toggleWatched(activeVideo.id)}
                  >
                    <Check size={15} />
                    <span className="hide-sm">{activeMemory.watched ? 'Visto' : 'Segna visto'}</span>
                  </button>
                </div>
              </div>
            </div>
          </article>

          <section className="memory-card">
            <div className="memory-head">
              <h3 className="memory-title">Il nostro piccolo ricordo qui 🪴</h3>
              <div className="emoji-picker" role="group" aria-label="Scegli un simbolo">
                {COUPLE_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    className={`emoji-btn ${activeMemory.emoji === em ? 'selected' : ''}`}
                    onClick={() => setEmoji(activeVideo.id, em)}
                    title={`Assegna ${em}`}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>
            <textarea
              className="note-input"
              placeholder="Scrivi una nota su questo video… dove eravamo, cosa ci ha ricordato, una battuta interna 🌱"
              value={activeMemory.note || ''}
              onChange={(e) => setNote(activeVideo.id, e.target.value)}
            />
            <div className="memory-foot">
              <span>Salvato automaticamente su questo dispositivo</span>
              <span className="mono">Spazio · ← → · S · R · T</span>
            </div>
          </section>
        </section>

        <aside className="queue-panel">
          <div className="queue-header">
            <h3 className="queue-title">La nostra coda</h3>
            <span className="mono">
              {filteredVideos.length} / {playlist.count}
            </span>
          </div>

          <div className="progress-strip">
            <div className="progress-label">
              <span>
                {stats.watched} visti · {stats.favorites} ❤️
              </span>
              <span className="mono">{stats.percent}%</span>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${stats.percent}%` }} />
            </div>
          </div>

          <div className="search-wrap">
            <Search size={15} className="search-icon" />
            <input
              type="search"
              className="search-input"
              placeholder="Cerca titolo, artista o nota…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="chips">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                className={`chip ${filter === f.key ? 'active' : ''}`}
                onClick={() => setFilter(f.key)}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="queue-list">
            {filteredVideos.length === 0 ? (
              <p style={{ textAlign: 'center', color: 'var(--ink-muted)', padding: '24px 12px' }}>
                Nessun video trovato con questo filtro 🌱
              </p>
            ) : (
              filteredVideos.map((v) => {
                const mem = state.memories[v.id];
                const isActive = v.id === activeVideo.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    className={`queue-item ${isActive ? 'active' : ''}`}
                    onClick={() => selectVideo(v.id)}
                  >
                    <div className="queue-thumb">
                      <img src={v.thumbnail} alt="" loading="lazy" />
                      <span className="thumb-idx">{String(v.position).padStart(2, '0')}</span>
                      {v.duration && <span className="thumb-duration">{v.duration}</span>}
                    </div>
                    <div className="queue-info">
                      <span className="queue-item-title">{v.title}</span>
                      <span className="queue-item-meta">
                        {mem?.favorite && '❤️'}
                        {mem?.watched && '✓'}
                        {mem?.emoji && <span>{mem.emoji}</span>}
                        <span>{v.channel}</span>
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>
      </main>

      <section className="gallery-section">
        <div className="gallery-head">
          <h2>Sfoglia l’archivio 📽️</h2>
          <div className="transport-group">
            <button
              type="button"
              className={`btn ${catalogView === 'gallery' ? 'btn-active' : 'btn-ghost'}`}
              onClick={() => setCatalogView('gallery')}
            >
              <LayoutGrid size={14} />
              <span>Galleria</span>
            </button>
            <button
              type="button"
              className={`btn ${catalogView === 'queue' ? 'btn-active' : 'btn-ghost'}`}
              onClick={() => setCatalogView('queue')}
            >
              <List size={14} />
              <span>Compatta</span>
            </button>
          </div>
        </div>

        <div
          className="gallery-grid"
          style={
            catalogView === 'queue'
              ? { gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 10 }
              : undefined
          }
        >
          {filteredVideos.map((v) => {
            const mem = state.memories[v.id];
            const isActive = v.id === activeVideo.id;
            return (
              <button
                key={v.id}
                type="button"
                className={`gallery-card ${isActive ? 'active' : ''}`}
                onClick={() => selectVideo(v.id, true)}
              >
                {catalogView === 'gallery' && (
                  <div className="gallery-thumb">
                    <img src={v.thumbnail} alt="" loading="lazy" />
                    <span className="thumb-idx">#{String(v.position).padStart(2, '0')}</span>
                    {v.duration && <span className="thumb-duration">{v.duration}</span>}
                  </div>
                )}
                <div className="gallery-body">
                  <h3 className="gallery-card-title">{v.title}</h3>
                  <div className="gallery-card-foot">
                    <span>
                      {catalogView === 'queue' ? `#${String(v.position).padStart(2, '0')} · ` : ''}
                      {v.channel}
                    </span>
                    <span style={{ display: 'inline-flex', gap: 5, alignItems: 'center' }}>
                      {isNewVideo(v.firstSeen) && <span>🌱</span>}
                      {mem?.emoji && <span>{mem.emoji}</span>}
                      {mem?.favorite && <span>❤️</span>}
                      {mem?.watched && <span>✓</span>}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <footer className="footer">
        <span>Fatto per Bia &amp; Me 🪴🌱🎈☀️▶️📽️🎧</span>
        <div className="footer-actions">
          <button type="button" className="btn btn-ghost" onClick={exportMemories}>
            <Download size={14} />
            <span>Esporta ricordi</span>
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={14} />
            <span>Importa</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            style={{ display: 'none' }}
            onChange={handleImport}
          />
          <a href={playlist.url} target="_blank" rel="noreferrer" className="btn btn-ghost">
            <ExternalLink size={14} />
            <span>Playlist YouTube</span>
          </a>
        </div>
      </footer>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
