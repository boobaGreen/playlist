import { useCallback, useEffect, useState } from 'react';
import type { CoupleEmoji, CoupleState, ThemeMode, VideoMemory } from '../types';

const STORAGE_KEY = 'bia-and-me:state:v1';

const DEFAULT_STATE: CoupleState = {
  memories: {},
  lastVideoId: null,
  autoplay: true,
  theme: 'sun',
};

function loadInitialState(): CoupleState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<CoupleState>;
    return {
      memories: parsed.memories && typeof parsed.memories === 'object' ? parsed.memories : {},
      lastVideoId: typeof parsed.lastVideoId === 'string' ? parsed.lastVideoId : null,
      autoplay: typeof parsed.autoplay === 'boolean' ? parsed.autoplay : true,
      theme: parsed.theme === 'night' ? 'night' : 'sun',
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function useCoupleState() {
  const [state, setState] = useState<CoupleState>(loadInitialState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues
    }
  }, [state]);

  useEffect(() => {
    document.documentElement.dataset.theme = state.theme;
  }, [state.theme]);

  const updateMemory = useCallback((videoId: string, patch: Partial<VideoMemory>) => {
    setState((prev) => {
      const current = prev.memories[videoId] || {};
      const next: VideoMemory = {
        ...current,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      return {
        ...prev,
        memories: { ...prev.memories, [videoId]: next },
      };
    });
  }, []);

  const toggleWatched = useCallback((videoId: string) => {
    setState((prev) => {
      const current = prev.memories[videoId] || {};
      return {
        ...prev,
        memories: {
          ...prev.memories,
          [videoId]: {
            ...current,
            watched: !current.watched,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  }, []);

  const toggleFavorite = useCallback((videoId: string) => {
    setState((prev) => {
      const current = prev.memories[videoId] || {};
      return {
        ...prev,
        memories: {
          ...prev.memories,
          [videoId]: {
            ...current,
            favorite: !current.favorite,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  }, []);

  const setEmoji = useCallback((videoId: string, emoji: CoupleEmoji) => {
    setState((prev) => {
      const current = prev.memories[videoId] || {};
      const nextEmoji = current.emoji === emoji ? '' : emoji;
      return {
        ...prev,
        memories: {
          ...prev.memories,
          [videoId]: {
            ...current,
            emoji: nextEmoji,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  }, []);

  const setNote = useCallback((videoId: string, note: string) => {
    updateMemory(videoId, { note });
  }, [updateMemory]);

  const setLastVideoId = useCallback((videoId: string) => {
    setState((prev) => (prev.lastVideoId === videoId ? prev : { ...prev, lastVideoId: videoId }));
  }, []);

  const toggleAutoplay = useCallback(() => {
    setState((prev) => ({ ...prev, autoplay: !prev.autoplay }));
  }, []);

  const toggleTheme = useCallback(() => {
    setState((prev) => ({ ...prev, theme: prev.theme === 'sun' ? 'night' : 'sun' }));
  }, []);

  const setTheme = useCallback((theme: ThemeMode) => {
    setState((prev) => ({ ...prev, theme }));
  }, []);

  const exportMemories = useCallback(() => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bia-and-me-ricordi-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [state]);

  const importMemories = useCallback(async (file: File) => {
    const text = await file.text();
    const parsed = JSON.parse(text) as Partial<CoupleState>;
    if (!parsed || typeof parsed !== 'object' || !parsed.memories) {
      throw new Error('File non valido');
    }
    setState((prev) => ({
      ...prev,
      memories: { ...prev.memories, ...parsed.memories },
    }));
  }, []);

  return {
    state,
    toggleWatched,
    toggleFavorite,
    setEmoji,
    setNote,
    setLastVideoId,
    toggleAutoplay,
    toggleTheme,
    setTheme,
    exportMemories,
    importMemories,
  };
}
