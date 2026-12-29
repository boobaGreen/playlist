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
import {
  EMOJI_MEANING,
  MOOD_META,
  formatTimeAgo,
  formatTotalDuration,
  hiResThumb,
  isNewVideo,
} from './utils/format';

type SectionKey = 'video' | 'podcast';
type FilterKey = 'all' | 'new' | 'favorites' | 'unwatched' | 'short' | 'long' | Mood;

const VIDEO_FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'Tutti' },
  { key: 'new', label: '🌱 Nuovi' },
  { key: 'favorites', label: 'Preferiti' },
  { key: 'unwatched', label: 'Da vedere' },
  { key: 'cinema', label: '📽️ Cinema' },
  { key: 'music', label: '🎧 Musica' },
  { key: 'dance', label: '🎈 Danza' },
  { key: 'jazz', label: 'Jazz' },
  { key: 'live', label: '☀️ Live' },
  { key: 'italia', label: 'Italia' },
];

const PODCAST_FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'Tutti' },
  { key: 'new', label: '🌱 Nuovi' },
  { key: 'favorites', label: 'Preferiti' },
  { key: 'unwatched', label: 'Da ascoltare' },
  { key: 'short', label: 'Sotto 30 min' },
  { key: 'long', label: 'Lunghi' },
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

  const [videoPlaylist, setVideoPlaylist] = useState<PlaylistData | null>(null);
  const [podcastPlaylist, setPodcastPlaylist] = useState<PlaylistData | null>(null);
  const [section, setSection] = useState<SectionKey>(() => {
    const tab = new URLSearchParams(window.location.search).get('tab');
    return tab === 'podcast' ? 'podcast' : 'video';
  });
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
    Promise.all([
      fetch('./playlist.json').then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<PlaylistData>;
      }),
      fetch('./podcasts.json')
        .then((res) => (res.ok ? (res.json() as Promise<PlaylistData>) : null))
        .catch(() => null),
    ])
      .then(([vData, pData]) => {
        setVideoPlaylist(vData);
        setPodcastPlaylist(pData);
        const params = new URLSearchParams(window.location.search);
        const paramTab = params.get('tab') === 'podcast' && pData ? 'podcast' : 'video';
        const paramId = params.get('v');
        const activeList = paramTab === 'podcast' && pData ? pData : vData;
        const initial =
          activeList.videos.find((v) => v.id === paramId) ||
          (paramTab === 'video' ? activeList.videos.find((v) => v.id === state.lastVideoId) : null) ||
          activeList.videos[0];
        if (initial) setActiveId(initial.id);
      })
      .catch(() => setLoadError('Non riesco a caricare le playlist'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const playlist = section === 'podcast' && podcastPlaylist ? podcastPlaylist : videoPlaylist;
  const filters = section === 'podcast' ? PODCAST_FILTERS : VIDEO_FILTERS;

  const videos = useMemo(() => playlist?.videos ?? [], [playlist]);

  const filteredVideos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return videos.filter((v) => {
      const mem = state.memories[v.id];
      if (filter === 'new' && !isNewVideo(v.firstSeen)) return false;
      if (filter === 'favorites' && !mem?.favorite) return false;
      if (filter === 'unwatched' && mem?.watched) return false;
      if (filter === 'short' && (v.durationSeconds <= 0 || v.durationSeconds > 1800)) return false;
      if (filter === 'long' && v.durationSeconds <= 1800) return false;
      if (
        filter !== 'all' &&
        filter !== 'new' &&
        filter !== 'favorites' &&
        filter !== 'unwatched' &&
        filter !== 'short' &&
        filter !== 'long' &&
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

  const switchSection = useCallback(
    (next: SectionKey) => {
      if (next === section) return;
      const target = next === 'podcast' ? podcastPlaylist : videoPlaylist;
      if (!target) return;
      setSection(next);
      setFilter('all');
      setSearch('');
      const firstId = target.videos[0]?.id || null;
      setActiveId(firstId);
      if (next === 'podcast') setPlayerMode('vinyl');
      else setPlayerMode('cinema');
      const url = new URL(window.location.href);
      if (next === 'podcast') url.searchParams.set('tab', 'podcast');
      else url.searchParams.delete('tab');
      if (firstId) url.searchParams.set('v', firstId);
      window.history.replaceState({}, '', url);
    },
    [section, podcastPlaylist, videoPlaylist]
  );

  const activeVideo = useMemo(
    () => videos.find((v) => v.id === activeId) || videos[0] || null,
    [videos, activeId]
  );

  const activeMemory = activeVideo ? state.memories[activeVideo.id] || {} : {};

  const nextVideo = useMemo(() => {
    const pool = filteredVideos.length > 1 ? filteredVideos : videos;
    if (!pool.length || !activeVideo) return null;
    const idx = pool.findIndex((v) => v.id === activeVideo.id);
    if (idx === -1) return pool[0];
    return pool[(idx + 1) % pool.length];
  }, [filteredVideos, videos, activeVideo]);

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
        <h1>Bia&amp;Me</h1>
        <p>{loadError}</p>
      </div>
    );
  }

  if (!playlist || !activeVideo) {
    return (
      <div className="loading-screen">
        <h1>Bia&amp;Me</h1>
        <p>Prepariamo la sala d’ascolto.</p>
      </div>
    );
  }

  return (
    <>
      <div className="ambient-room" aria-hidden="true">
        <div
          className="ambient-room-img"
          style={{
            backgroundImage: `url(${hiResThumb(activeVideo.id, activeVideo.thumbnail)})`,
          }}
        />
        <div className="ambient-room-glow" />
      </div>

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
                <span>
                  {playlist.count} {section === 'podcast' ? 'episodi' : 'clip'}
                </span>
                <span>·</span>
                <span>{formatTotalDuration(stats.totalSeconds)}</span>
                <span>·</span>
                <span>Aggiornata {formatTimeAgo(playlist.updatedAt)}</span>
              </p>
            </div>
          </div>

          <div className="topbar-actions">
            {podcastPlaylist && (
              <div className="section-switcher" role="tablist" aria-label="Scegli playlist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={section === 'video'}
                  className={`switch-btn ${section === 'video' ? 'active' : ''}`}
                  onClick={() => switchSection('video')}
                >
                  <span>📽️ Video</span>
                  <span className="switch-count">{videoPlaylist?.count ?? 0}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={section === 'podcast'}
                  className={`switch-btn ${section === 'podcast' ? 'active' : ''}`}
                  onClick={() => switchSection('podcast')}
                >
                  <span>🎧 Podcast</span>
                  <span className="switch-count">{podcastPlaylist.count}</span>
                </button>
              </div>
            )}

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
              title={state.theme === 'night' ? 'Passa alla luce del mattino' : 'Torna alla sala sera'}
              aria-label="Cambia tema"
            >
              {state.theme === 'night' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </header>

        <main className={`workspace ${theater ? 'is-theater' : ''}`}>
          <section className="hero-column">
            <article className="player-card">
              <div className="reel-strip">
                <span className="reel-strip-left">
                  <span className="reel-pill">
                    {section === 'podcast'
                      ? 'PODCAST · ASCOLTO'
                      : playerMode === 'vinyl'
                        ? 'LATO A · GIRADISCHI'
                        : 'BOBINA 01 · PROIEZIONE'}
                  </span>
                  <span>·</span>
                  <span>
                    {section === 'podcast' ? 'EP.' : 'FOT.'}{' '}
                    {String(activeVideo.position).padStart(section === 'podcast' ? 2 : 3, '0')} /{' '}
                    {playlist.count}
                  </span>
                </span>
                <span>{activeVideo.duration || 'LIVE'}</span>
              </div>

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
                    {isNewVideo(activeVideo.firstSeen) && (
                      <span className="badge badge-new">🌱 Appena aggiunto</span>
                    )}
                    {activeMemory.watched && (
                      <span className="badge badge-watched">
                        <Check size={12} /> Visto insieme
                      </span>
                    )}
                    {activeMemory.emoji && (
                      <span className="badge" title={EMOJI_MEANING[activeMemory.emoji]}>
                        {activeMemory.emoji}
                      </span>
                    )}
                    {section === 'video' &&
                      activeVideo.moods.map((m) => (
                        <span key={m} className="badge">
                          {MOOD_META[m].emoji ? `${MOOD_META[m].emoji} ` : ''}
                          {MOOD_META[m].label}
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
                    <button
                      type="button"
                      className="btn btn-icon"
                      onClick={() => goStep(-1)}
                      aria-label="Precedente"
                    >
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
                      <span className="hide-sm">
                        {activeMemory.favorite ? 'Nei preferiti' : 'Salva'}
                      </span>
                    </button>
                    <button
                      type="button"
                      className={`btn ${activeMemory.watched ? 'btn-active' : ''}`}
                      onClick={() => toggleWatched(activeVideo.id)}
                    >
                      <Check size={15} />
                      <span className="hide-sm">
                        {activeMemory.watched ? 'Visto' : 'Segna visto'}
                      </span>
                    </button>
                  </div>
                </div>

                {nextVideo && nextVideo.id !== activeVideo.id && (
                  <button
                    type="button"
                    className="next-up"
                    onClick={() => selectVideo(nextVideo.id)}
                  >
                    <div className="next-up-left">
                      <img src={nextVideo.thumbnail} alt="" className="next-up-thumb" />
                      <div style={{ minWidth: 0 }}>
                        <div className="next-up-label">
                          In programma dopo · #{String(nextVideo.position).padStart(2, '0')}
                        </div>
                        <div className="next-up-title">{nextVideo.title}</div>
                      </div>
                    </div>
                    <span className="mono">{nextVideo.duration || '→'}</span>
                  </button>
                )}
              </div>
            </article>

            <section className="memory-card">
              <div className="memory-head">
                <div>
                  <span className="memory-kicker">Note di copertina · busta interna</span>
                  <h3 className="memory-title">Cosa ci ricorda questo momento?</h3>
                </div>
                <div className="emoji-picker" role="group" aria-label="Scegli un simbolo">
                  {COUPLE_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      className={`emoji-btn ${activeMemory.emoji === em ? 'selected' : ''}`}
                      onClick={() => setEmoji(activeVideo.id, em)}
                      title={EMOJI_MEANING[em]}
                      aria-label={EMOJI_MEANING[em]}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                className="note-input"
                placeholder="Scrivi qui una piccola memoria… dove eravamo, cosa ci ha fatto ridere, perché l’abbiamo salvato qui."
                value={activeMemory.note || ''}
                onChange={(e) => setNote(activeVideo.id, e.target.value)}
              />
              <div className="memory-foot">
                <span>
                  {activeMemory.emoji
                    ? `${activeMemory.emoji} ${EMOJI_MEANING[activeMemory.emoji]}`
                    : 'Scegli un simbolo qui sopra per dare un senso al ricordo'}
                </span>
                <span className="mono">Spazio · ← → · S · R · T</span>
              </div>
            </section>
          </section>

          <aside className="queue-panel">
            <div className="queue-header">
              <h3 className="queue-title">
                {section === 'podcast' ? 'Episodi Podcast' : 'Il nastro di oggi'}
              </h3>
              <span className="mono">
                {filteredVideos.length} / {playlist.count}
              </span>
            </div>

            <div className="progress-strip">
              <div className="progress-label">
                <span>
                  {stats.watched} {section === 'podcast' ? 'ascoltati' : 'visti'} ·{' '}
                  {stats.favorites} ❤️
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
              {filters.map((f) => (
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
                  Nessun frammento trovato con questo filtro 🌱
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
            <div>
              <h2>Archivio</h2>
            </div>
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
          <span className="footer-story">Bia &amp; Me</span>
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
    </>
  );
}
