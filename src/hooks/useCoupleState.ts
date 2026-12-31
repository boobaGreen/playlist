import { useCallback, useEffect, useState } from 'react';
import type { PlayerPrefs, ThemeMode } from '../types';

const STORAGE_KEY = 'bia-and-me:prefs:v2';
const LEGACY_STATE_KEY = 'bia-and-me:state:v1';
const THEME_KEY = 'bia-and-me:theme:v2';

const DEFAULT_PREFS: PlayerPrefs = {
  watched: {},
  lastVideoId: null,
  lastPodcastId: null,
  shuffleVideo: true,
  shufflePodcast: false,
  autoplay: true,
  theme: 'night',
};

function loadInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'sun' || saved === 'night') return saved;
  } catch {
    // ignore
  }
  return 'night';
}

function loadInitialPrefs(): PlayerPrefs {
  const defaultTheme = loadInitialTheme();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerPrefs>;
      return {
        watched: parsed.watched && typeof parsed.watched === 'object' ? parsed.watched : {},
        lastVideoId: typeof parsed.lastVideoId === 'string' ? parsed.lastVideoId : null,
        lastPodcastId: typeof parsed.lastPodcastId === 'string' ? parsed.lastPodcastId : null,
        shuffleVideo: typeof parsed.shuffleVideo === 'boolean' ? parsed.shuffleVideo : true,
        shufflePodcast: typeof parsed.shufflePodcast === 'boolean' ? parsed.shufflePodcast : false,
        autoplay: typeof parsed.autoplay === 'boolean' ? parsed.autoplay : true,
        theme: defaultTheme,
      };
    }
    const legacy = localStorage.getItem(LEGACY_STATE_KEY);
    if (legacy) {
      const parsed = JSON.parse(legacy) as {
        memories?: Record<string, { watched?: boolean }>;
        lastVideoId?: string | null;
        autoplay?: boolean;
      };
      const watched: Record<string, boolean> = {};
      if (parsed.memories) {
        for (const [id, m] of Object.entries(parsed.memories)) {
          if (m?.watched) watched[id] = true;
        }
      }
      return {
        watched,
        lastVideoId: typeof parsed.lastVideoId === 'string' ? parsed.lastVideoId : null,
        lastPodcastId: null,
        shuffleVideo: true,
        shufflePodcast: false,
        autoplay: typeof parsed.autoplay === 'boolean' ? parsed.autoplay : true,
        theme: defaultTheme,
      };
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_PREFS, theme: defaultTheme };
}

export function useCoupleState() {
  const [state, setState] = useState<PlayerPrefs>(loadInitialPrefs);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      localStorage.setItem(THEME_KEY, state.theme);
    } catch {
      // Ignore storage quota issues
    }
  }, [state]);

  useEffect(() => {
    document.documentElement.dataset.theme = state.theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', state.theme === 'night' ? '#0e0c0a' : '#f7f1e5');
    }
  }, [state.theme]);

  const toggleWatched = useCallback((videoId: string) => {
    setState((prev) => ({
      ...prev,
      watched: {
        ...prev.watched,
        [videoId]: !prev.watched[videoId],
      },
    }));
  }, []);

  const setLastVideoId = useCallback((videoId: string) => {
    setState((prev) => (prev.lastVideoId === videoId ? prev : { ...prev, lastVideoId: videoId }));
  }, []);

  const setLastPodcastId = useCallback((videoId: string) => {
    setState((prev) => (prev.lastPodcastId === videoId ? prev : { ...prev, lastPodcastId: videoId }));
  }, []);

  const setShuffle = useCallback((section: 'video' | 'podcast', enabled: boolean) => {
    setState((prev) => {
      if (section === 'podcast') {
        return prev.shufflePodcast === enabled ? prev : { ...prev, shufflePodcast: enabled };
      }
      return prev.shuffleVideo === enabled ? prev : { ...prev, shuffleVideo: enabled };
    });
  }, []);

  const toggleShuffle = useCallback((section: 'video' | 'podcast') => {
    setState((prev) =>
      section === 'podcast'
        ? { ...prev, shufflePodcast: !prev.shufflePodcast }
        : { ...prev, shuffleVideo: !prev.shuffleVideo }
    );
  }, []);

  const toggleAutoplay = useCallback(() => {
    setState((prev) => ({ ...prev, autoplay: !prev.autoplay }));
  }, []);

  const toggleTheme = useCallback(() => {
    setState((prev) => ({ ...prev, theme: prev.theme === 'sun' ? 'night' : 'sun' }));
  }, []);

  return {
    state,
    toggleWatched,
    setLastVideoId,
    setLastPodcastId,
    setShuffle,
    toggleShuffle,
    toggleAutoplay,
    toggleTheme,
  };
}
