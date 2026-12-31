import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Dices,
  Disc3,
  ExternalLink,
  Film,
  LayoutGrid,
  List,
  Maximize2,
  Minimize2,
  Moon,
  RefreshCw,
  RotateCcw,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  Sun,
  X,
} from 'lucide-react';
import { YouTubePlayer, type YouTubePlayerHandle } from './components/YouTubePlayer';
import { useCoupleState } from './hooks/useCoupleState';
import { type CatalogView, type Mood, type PlayerMode, type PlaylistData } from './types';
import {
  MOOD_META,
  formatTimeAgo,
  formatTotalDuration,
  getSpotifySearchUrl,
  hiResThumb,
  isNewVideo,
} from './utils/format';
import { buildShuffledOrder, pickSmartRandom } from './utils/shuffle';

type SectionKey = 'video' | 'podcast';
type FilterKey = 'all' | 'new' | 'unwatched' | 'short' | 'long' | Mood;

const VIDEO_FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'Tutti' },
  { key: 'new', label: '🌱 Nuovi' },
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
  { key: 'unwatched', label: 'Da ascoltare' },
  { key: 'short', label: 'Sotto 30 min' },
  { key: 'long', label: 'Lunghi' },
];

function mergePlaylists(prev: PlaylistData | null, incoming: PlaylistData): {
  merged: PlaylistData;
  addedCount: number;
} {
  if (!prev) return { merged: incoming, addedCount: 0 };
  const prevById = new Map(prev.videos.map((v) => [v.id, v]));
  const incomingIds = new Set(incoming.videos.map((v) => v.id));
  let addedCount = 0;

  const videos = incoming.videos.map((v) => {
    const old = prevById.get(v.id);
    if (old) {
      return {
        ...v,
        firstSeen: old.firstSeen || v.firstSeen,
        publishedAt: old.publishedAt || v.publishedAt,
        views: v.views || old.views,
      };
    }
    addedCount++;
    return v;
  });

  // Preserve region-locked items already present in the baseline playlist
  // (e.g. Italian tracks hidden by YouTube when /api/sync runs from a US IP).
  for (const old of prev.videos) {
    if (!incomingIds.has(old.id)) {
      const insertAt = Math.min(Math.max(0, (old.position || videos.length + 1) - 1), videos.length);
      videos.splice(insertAt, 0, old);
    }
  }

  const reindexed = videos.map((v, idx) => ({ ...v, position: idx + 1 }));

  return {
    merged: {
      ...incoming,
      count: reindexed.length,
      videos: reindexed,
    },
    addedCount,
  };
}

export default function App() {
  const {
    state,
    toggleWatched,
    setLastVideoId,
    setLastPodcastId,
    setShuffle,
    toggleShuffle,
    toggleAutoplay,
    toggleTheme,
  } = useCoupleState();

  const [videoPlaylist, setVideoPlaylist] = useState<PlaylistData | null>(null);
  const [podcastPlaylist, setPodcastPlaylist] = useState<PlaylistData | null>(null);
  const [section, setSection] = useState<SectionKey>(() => {
    const tab = new URLSearchParams(window.location.search).get('tab');
    return tab === 'podcast' ? 'podcast' : 'video';
  });
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [resumeCandidateId, setResumeCandidateId] = useState<string | null>(null);
  const [shuffleOrder, setShuffleOrder] = useState<string[]>([]);
  const [filter, setFilter] = useState<FilterKey>('all');
  const [search, setSearch] = useState('');
  const [playerMode, setPlayerMode] = useState<PlayerMode>(() => {
    const tab = new URLSearchParams(window.location.search).get('tab');
    return tab === 'podcast' ? 'vinyl' : 'cinema';
  });
  const [theater, setTheater] = useState(false);
  const [catalogView, setCatalogView] = useState<CatalogView>('queue');
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const playerRef = useRef<YouTubePlayerHandle | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const isShuffleActive = section === 'podcast' ? state.shufflePodcast : state.shuffleVideo;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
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
        const fromUrl = paramId ? activeList.videos.find((v) => v.id === paramId) : null;

        let initial = fromUrl || null;
        if (!initial) {
          if (paramTab === 'podcast') {
            initial =
              activeList.videos.find((v) => v.id === state.lastPodcastId) ||
              activeList.videos.find((v) => !state.watched[v.id]) ||
              activeList.videos[0] ||
              null;
          } else {
            initial = pickSmartRandom(activeList.videos, state.watched, state.lastVideoId);
            if (
              state.lastVideoId &&
              initial &&
              state.lastVideoId !== initial.id &&
              activeList.videos.some((v) => v.id === state.lastVideoId)
            ) {
              setResumeCandidateId(state.lastVideoId);
            }
          }
        }

        if (initial) {
          setActiveId(initial.id);
          const shouldShuffle = paramTab === 'podcast' ? state.shufflePodcast : state.shuffleVideo;
          if (shouldShuffle) {
            setShuffleOrder(
              buildShuffledOrder(
                activeList.videos.map((v) => v.id),
                { anchorId: initial.id }
              )
            );
          }
        }
      })
      .catch(() => setLoadError('Non riesco a caricare le playlist'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const playlist = section === 'podcast' && podcastPlaylist ? podcastPlaylist : videoPlaylist;
  const filters = section === 'podcast' ? PODCAST_FILTERS : VIDEO_FILTERS;

  const videos = useMemo(() => playlist?.videos ?? [], [playlist]);

  const filteredVideos = useMemo(() => {
    const tokens = search
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    return videos.filter((v) => {
      const isWatched = !!state.watched[v.id];
      if (filter === 'new' && !isNewVideo(v.firstSeen)) return false;
      if (filter === 'unwatched' && isWatched) return false;
      if (filter === 'short' && (v.durationSeconds <= 0 || v.durationSeconds > 1800)) return false;
      if (filter === 'long' && v.durationSeconds <= 1800) return false;
      if (
        filter !== 'all' &&
        filter !== 'new' &&
        filter !== 'unwatched' &&
        filter !== 'short' &&
        filter !== 'long' &&
        !v.moods.includes(filter)
      ) {
        return false;
      }
      if (tokens.length === 0) return true;
      const hay = `${v.title} ${v.channel}`.toLowerCase();
      return tokens.every((tok) => hay.includes(tok));
    });
  }, [videos, filter, search, state.watched]);

  const displayVideos = useMemo(() => {
    if (!isShuffleActive) return filteredVideos;
    if (shuffleOrder.length === 0) return filteredVideos;
    const byId = new Map(filteredVideos.map((v) => [v.id, v]));
    const ordered = shuffleOrder
      .map((id) => byId.get(id))
      .filter((v): v is NonNullable<typeof v> => Boolean(v));
    const seen = new Set(ordered.map((v) => v.id));
    for (const v of filteredVideos) {
      if (!seen.has(v.id)) ordered.push(v);
    }
    return ordered;
  }, [filteredVideos, isShuffleActive, shuffleOrder]);

  const handleForceSync = useCallback(async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      const res = await fetch(`/api/sync?kind=${section}&force=1&t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const incoming = (await res.json()) as PlaylistData;
      const current = section === 'podcast' ? podcastPlaylist : videoPlaylist;
      const { merged, addedCount } = mergePlaylists(current, incoming);
      if (section === 'podcast') setPodcastPlaylist(merged);
      else setVideoPlaylist(merged);

      if (addedCount > 0) {
        showToast(
          addedCount === 1
            ? `🌱 1 nuovo elemento aggiunto (${merged.count} totali)`
            : `🌱 ${addedCount} nuovi elementi aggiunti (${merged.count} totali)`
        );
      } else {
        showToast(`Tutto aggiornato · ${merged.count} ${section === 'podcast' ? 'episodi' : 'clip'}`);
      }
    } catch {
      // Fallback: refresh static JSON file if serverless endpoint is unavailable locally
      try {
        const file = section === 'podcast' ? './podcasts.json' : './playlist.json';
        const res = await fetch(`${file}?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) throw new Error('fallback failed');
        const incoming = (await res.json()) as PlaylistData;
        if (section === 'podcast') setPodcastPlaylist(incoming);
        else setVideoPlaylist(incoming);
        showToast(`Ricaricata lista salvata (${incoming.count})`);
      } catch {
        showToast('Impossibile sincronizzare da YouTube adesso');
      }
    } finally {
      setSyncing(false);
    }
  }, [syncing, section, podcastPlaylist, videoPlaylist, showToast]);

  // Silent background auto-sync on startup so newly added YouTube items appear
  // automatically without needing to press "Aggiorna".
  const autoSyncedRef = useRef(false);
  useEffect(() => {
    if (autoSyncedRef.current || !videoPlaylist) return;
    autoSyncedRef.current = true;
    let cancelled = false;

    const syncKind = async (kind: SectionKey) => {
      try {
        const res = await fetch(`/api/sync?kind=${kind}`, { cache: 'no-store' });
        if (!res.ok || cancelled) return;
        const incoming = (await res.json()) as PlaylistData;
        if (cancelled) return;
        if (kind === 'podcast') {
          setPodcastPlaylist((prev) => {
            const { merged } = mergePlaylists(prev, incoming);
            return merged;
          });
        } else {
          setVideoPlaylist((prev) => {
            const { merged, addedCount } = mergePlaylists(prev, incoming);
            if (addedCount > 0) {
              showToast(
                addedCount === 1
                  ? `🌱 1 nuovo video trovato (${merged.count} totali)`
                  : `🌱 ${addedCount} nuovi video trovati (${merged.count} totali)`
              );
            }
            return merged;
          });
        }
      } catch {
        // Ignore silently (e.g. offline or local dev without /api/sync)
      }
    };

    void syncKind('video');
    void syncKind('podcast');

    return () => {
      cancelled = true;
    };
  }, [videoPlaylist, showToast]);

  const switchSection = useCallback(
    (next: SectionKey) => {
      if (next === section) return;
      const target = next === 'podcast' ? podcastPlaylist : videoPlaylist;
      if (!target) return;
      setSection(next);
      setFilter('all');
      setSearch('');
      setResumeCandidateId(null);

      let nextItem = null;
      if (next === 'podcast') {
        nextItem =
          target.videos.find((v) => v.id === state.lastPodcastId) ||
          target.videos.find((v) => !state.watched[v.id]) ||
          target.videos[0] ||
          null;
      } else {
        nextItem =
          pickSmartRandom(target.videos, state.watched, state.lastVideoId) ||
          target.videos[0] ||
          null;
      }

      const nextId = nextItem?.id || null;
      setActiveId(nextId);
      const nextShuffle = next === 'podcast' ? state.shufflePodcast : state.shuffleVideo;
      if (nextShuffle && nextId) {
        setShuffleOrder(
          buildShuffledOrder(
            target.videos.map((v) => v.id),
            { anchorId: nextId }
          )
        );
      } else {
        setShuffleOrder([]);
      }
      setPlayerMode(next === 'podcast' ? 'vinyl' : 'cinema');
      const url = new URL(window.location.href);
      if (next === 'podcast') url.searchParams.set('tab', 'podcast');
      else url.searchParams.delete('tab');
      if (nextId) url.searchParams.set('v', nextId);
      window.history.replaceState({}, '', url);
    },
    [
      section,
      podcastPlaylist,
      videoPlaylist,
      state.lastPodcastId,
      state.lastVideoId,
      state.watched,
      state.shufflePodcast,
      state.shuffleVideo,
    ]
  );

  const activeVideo = useMemo(
    () => videos.find((v) => v.id === activeId) || videos[0] || null,
    [videos, activeId]
  );

  const resumeCandidate = useMemo(
    () => (resumeCandidateId ? videos.find((v) => v.id === resumeCandidateId) || null : null),
    [videos, resumeCandidateId]
  );

  const isActiveWatched = activeVideo ? !!state.watched[activeVideo.id] : false;

  const spotifyUrl = useMemo(
    () => (activeVideo ? getSpotifySearchUrl(activeVideo, section) : null),
    [activeVideo, section]
  );

  const nextVideo = useMemo(() => {
    const pool = displayVideos.length > 1 ? displayVideos : videos;
    if (!pool.length || !activeVideo) return null;
    const idx = pool.findIndex((v) => v.id === activeVideo.id);
    if (idx === -1) return pool[0];
    return pool[(idx + 1) % pool.length];
  }, [displayVideos, videos, activeVideo]);

  const selectVideo = useCallback(
    (id: string, scrollTop = false) => {
      setActiveId(id);
      setResumeCandidateId(null);
      if (section === 'podcast') setLastPodcastId(id);
      else setLastVideoId(id);
      const url = new URL(window.location.href);
      url.searchParams.set('v', id);
      window.history.replaceState({}, '', url);
      if (scrollTop) window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [section, setLastVideoId, setLastPodcastId]
  );

  const goStep = useCallback(
    (delta: number) => {
      const pool = displayVideos.length > 0 ? displayVideos : videos;
      if (!pool.length || !activeVideo) return;
      const idx = pool.findIndex((v) => v.id === activeVideo.id);

      // When finishing the shuffled cycle moving forward, reshuffle without
      // immediately repeating the current item.
      if (isShuffleActive && delta > 0 && idx === pool.length - 1 && pool.length > 1) {
        const freshOrder = buildShuffledOrder(
          pool.map((v) => v.id),
          { avoidFirstId: activeVideo.id }
        );
        setShuffleOrder(freshOrder);
        selectVideo(freshOrder[0]);
        return;
      }

      const nextIdx = idx === -1 ? 0 : (idx + delta + pool.length) % pool.length;
      selectVideo(pool[nextIdx].id);
    },
    [displayVideos, videos, activeVideo, isShuffleActive, selectVideo]
  );

  const handleToggleShuffle = useCallback(() => {
    const nextEnabled = !isShuffleActive;
    toggleShuffle(section);
    if (nextEnabled) {
      const ids = (filteredVideos.length > 0 ? filteredVideos : videos).map((v) => v.id);
      setShuffleOrder(buildShuffledOrder(ids, { anchorId: activeVideo?.id ?? null }));
      showToast('Modalità casuale attiva');
    } else {
      setShuffleOrder([]);
      showToast('Ordine playlist ripristinato');
    }
  }, [isShuffleActive, toggleShuffle, section, filteredVideos, videos, activeVideo, showToast]);

  const handleReshuffle = useCallback(() => {
    const pool = filteredVideos.length > 0 ? filteredVideos : videos;
    if (pool.length <= 1) return;
    if (!isShuffleActive) setShuffle(section, true);
    setShuffleOrder(
      buildShuffledOrder(
        pool.map((v) => v.id),
        { anchorId: activeVideo?.id ?? null }
      )
    );
    showToast('Coda rimescolata');
  }, [filteredVideos, videos, isShuffleActive, setShuffle, section, activeVideo, showToast]);

  const surpriseMe = useCallback(() => {
    const pool = filteredVideos.length > 1 ? filteredVideos : videos;
    if (!pool.length) return;
    const pick = pickSmartRandom(pool, state.watched, activeVideo?.id ?? null) || pool[0];
    setShuffle(section, true);
    setShuffleOrder(
      buildShuffledOrder(
        pool.map((v) => v.id),
        { anchorId: pick.id }
      )
    );
    selectVideo(pick.id, true);
    showToast(`Pesca a caso · coda mescolata: ${pick.title.slice(0, 34)}${pick.title.length > 34 ? '…' : ''}`);
  }, [filteredVideos, videos, state.watched, activeVideo, setShuffle, section, selectVideo, showToast]);

  const handleEnded = useCallback(() => {
    if (activeVideo && !state.watched[activeVideo.id]) {
      toggleWatched(activeVideo.id);
    }
    goStep(1);
  }, [activeVideo, state.watched, toggleWatched, goStep]);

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
    for (const v of videos) {
      if (state.watched[v.id]) watched++;
    }
    return {
      totalSeconds,
      watched,
      percent: videos.length ? Math.round((watched / videos.length) * 100) : 0,
    };
  }, [videos, state.watched]);

  const isExpanded = theater || catalogView === 'gallery';

  if (loadError) {
    return (
      <div className="loading-screen">
        <h1>Bia&amp;Clod</h1>
        <p>{loadError}</p>
      </div>
    );
  }

  if (!playlist || !activeVideo) {
    return (
      <div className="loading-screen">
        <h1>Bia&amp;Clod</h1>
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
                Bia<em>&amp;</em>Clod
                <span className="version-pill" title={`Versione app ${__APP_VERSION__}`}>
                  v{__APP_VERSION__}
                </span>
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
              className="btn"
              onClick={handleForceSync}
              disabled={syncing}
              title="Importa subito eventuali novità da YouTube"
            >
              <RefreshCw size={15} className={syncing ? 'spin' : ''} />
              <span className="hide-sm">{syncing ? 'Sincronizzo…' : 'Aggiorna'}</span>
            </button>

            <button
              type="button"
              className="btn btn-sun"
              onClick={surpriseMe}
              title="Fai partire subito un brano a caso e mescola la coda (tasto S)"
            >
              <Dices size={15} />
              <span>Pesca a caso</span>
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

        <main className={`workspace ${isExpanded ? 'is-theater' : ''}`}>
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
                {resumeCandidate && (
                  <div className="resume-banner">
                    <button
                      type="button"
                      className="resume-btn"
                      onClick={() => selectVideo(resumeCandidate.id, true)}
                    >
                      <RotateCcw size={13} />
                      <span className="resume-text">
                        Riprendi ultimo: <strong>{resumeCandidate.title}</strong>
                      </span>
                    </button>
                    <button
                      type="button"
                      className="resume-dismiss"
                      onClick={() => setResumeCandidateId(null)}
                      aria-label="Chiudi suggerimento"
                    >
                      <X size={13} />
                    </button>
                  </div>
                )}

                <div className="now-meta-row">
                  <div className="now-badges">
                    {isNewVideo(activeVideo.firstSeen) && (
                      <span className="badge badge-new">🌱 Appena aggiunto</span>
                    )}
                    {isActiveWatched && (
                      <span className="badge badge-watched">
                        <Check size={12} /> {section === 'podcast' ? 'Ascoltato' : 'Visto'}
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
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 12 }}>
                    {spotifyUrl && (
                      <a
                        href={spotifyUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mono"
                        title="Cerca questo brano o episodio su Spotify"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          color: 'var(--sage)',
                        }}
                      >
                        Spotify <ExternalLink size={12} />
                      </a>
                    )}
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
                      className={`btn ${isShuffleActive ? 'btn-active' : 'btn-ghost'}`}
                      onClick={handleToggleShuffle}
                      title="Attiva o disattiva riproduzione casuale"
                    >
                      <Shuffle size={15} />
                      <span>Casuale {isShuffleActive ? 'ON' : 'OFF'}</span>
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
                      className={`btn ${isActiveWatched ? 'btn-active' : ''}`}
                      onClick={() => toggleWatched(activeVideo.id)}
                    >
                      <Check size={15} />
                      <span className="hide-sm">
                        {isActiveWatched
                          ? section === 'podcast'
                            ? 'Ascoltato'
                            : 'Visto'
                          : section === 'podcast'
                            ? 'Segna ascoltato'
                            : 'Segna visto'}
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
                          In programma dopo{isShuffleActive ? ' · Casuale' : ''} · #
                          {String(nextVideo.position).padStart(2, '0')}
                        </div>
                        <div className="next-up-title">{nextVideo.title}</div>
                      </div>
                    </div>
                    <span className="mono">{nextVideo.duration || '→'}</span>
                  </button>
                )}
              </div>
            </article>
          </section>

          <aside className={`queue-panel ${catalogView === 'gallery' ? 'is-gallery' : ''}`}>
            <div className="queue-header">
              <div className="queue-header-top">
                <div className="queue-header-left">
                  <h3 className="queue-title">
                    {section === 'podcast' ? 'Episodi Podcast' : 'Playlist'}
                  </h3>
                  <span className="mono">
                    {displayVideos.length} / {playlist.count}
                  </span>
                </div>

                <div className="view-toggle" role="tablist" aria-label="Vista playlist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={catalogView === 'queue'}
                    className={`view-toggle-btn ${catalogView === 'queue' ? 'active' : ''}`}
                    onClick={() => setCatalogView('queue')}
                    title="Vista lista"
                  >
                    <List size={14} />
                    <span>Lista</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={catalogView === 'gallery'}
                    className={`view-toggle-btn ${catalogView === 'gallery' ? 'active' : ''}`}
                    onClick={() => setCatalogView('gallery')}
                    title="Vista griglia"
                  >
                    <LayoutGrid size={14} />
                    <span>Griglia</span>
                  </button>
                </div>
              </div>

              <div className="queue-order-row">
                <div className="order-toggle" role="group" aria-label="Ordine playlist">
                  <button
                    type="button"
                    className={`view-toggle-btn ${!isShuffleActive ? 'active' : ''}`}
                    onClick={() => isShuffleActive && handleToggleShuffle()}
                    title="Ordine originale della playlist"
                  >
                    <span>Ordine</span>
                  </button>
                  <button
                    type="button"
                    className={`view-toggle-btn ${isShuffleActive ? 'active' : ''}`}
                    onClick={() => !isShuffleActive && handleToggleShuffle()}
                    title="Ordine casuale della playlist"
                  >
                    <Shuffle size={13} />
                    <span>Casuale</span>
                  </button>
                </div>

                <button
                  type="button"
                  className="reshuffle-btn"
                  onClick={handleReshuffle}
                  disabled={!isShuffleActive && displayVideos.length <= 1}
                  title="Genera una nuova sequenza casuale"
                >
                  <RefreshCw size={12} />
                  <span>Rimescola</span>
                </button>
              </div>
            </div>

            <div className="progress-strip">
              <div className="progress-label">
                <span>
                  {stats.watched} {section === 'podcast' ? 'ascoltati' : 'visti'}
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
                placeholder="Cerca titolo o artista (es. carina arigliano)…"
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

            {catalogView === 'queue' ? (
              <div className="queue-list">
                {displayVideos.length === 0 ? (
                  <p style={{ textAlign: 'center', color: 'var(--ink-muted)', padding: '24px 12px' }}>
                    Nessun elemento trovato con questo filtro.
                  </p>
                ) : (
                  displayVideos.map((v) => {
                    const isWatched = !!state.watched[v.id];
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
                            {isNewVideo(v.firstSeen) && <span>🌱</span>}
                            {isWatched && '✓'}
                            <span>{v.channel}</span>
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            ) : (
              <div className="gallery-grid inline-gallery">
                {displayVideos.length === 0 ? (
                  <p style={{ color: 'var(--ink-muted)', padding: '24px 4px' }}>
                    Nessun elemento trovato con questo filtro.
                  </p>
                ) : (
                  displayVideos.map((v) => {
                    const isWatched = !!state.watched[v.id];
                    const isActive = v.id === activeVideo.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        className={`gallery-card ${isActive ? 'active' : ''}`}
                        onClick={() => selectVideo(v.id, true)}
                      >
                        <div className="gallery-thumb">
                          <img src={v.thumbnail} alt="" loading="lazy" />
                          <span className="thumb-idx">#{String(v.position).padStart(2, '0')}</span>
                          {v.duration && <span className="thumb-duration">{v.duration}</span>}
                        </div>
                        <div className="gallery-body">
                          <h3 className="gallery-card-title">{v.title}</h3>
                          <div className="gallery-card-foot">
                            <span>{v.channel}</span>
                            <span style={{ display: 'inline-flex', gap: 5, alignItems: 'center' }}>
                              {isNewVideo(v.firstSeen) && <span>🌱</span>}
                              {isWatched && <span>✓</span>}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </aside>
        </main>

        <footer className="footer">
          <span className="footer-story">
            Bia &amp; Clod <span className="mono footer-version">v{__APP_VERSION__}</span>
          </span>
          <div className="footer-actions">
            <span className="mono hide-sm">Spazio · ← → · S · R · T</span>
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
