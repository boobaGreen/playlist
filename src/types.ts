export type Mood = 'cinema' | 'music' | 'dance' | 'jazz' | 'live' | 'italia';

export interface PlaylistVideo {
  id: string;
  title: string;
  channel: string;
  viewsText: string;
  uploadedText: string;
  duration: string;
  durationSeconds: number;
  thumbnail: string;
  position: number;
  moods: Mood[];
  firstSeen: string;
  publishedAt: string;
  views: number;
}

export interface PlaylistData {
  playlistId: string;
  title: string;
  url: string;
  updatedAt: string;
  count: number;
  videos: PlaylistVideo[];
}

export const COUPLE_EMOJIS = ['🪴', '🌱', '🎈', '☀️', '▶️', '📽️', '🎧'] as const;
export type CoupleEmoji = (typeof COUPLE_EMOJIS)[number];

export interface VideoMemory {
  watched?: boolean;
  favorite?: boolean;
  note?: string;
  emoji?: CoupleEmoji | '';
  updatedAt?: string;
}

export type ThemeMode = 'sun' | 'night';
export type PlayerMode = 'cinema' | 'vinyl';
export type CatalogView = 'queue' | 'gallery';

export interface CoupleState {
  memories: Record<string, VideoMemory>;
  lastVideoId: string | null;
  autoplay: boolean;
  theme: ThemeMode;
}
