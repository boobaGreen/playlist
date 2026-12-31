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

export type ThemeMode = 'sun' | 'night';
export type PlayerMode = 'cinema' | 'vinyl';
export type CatalogView = 'queue' | 'gallery';

export interface PlayerPrefs {
  watched: Record<string, boolean>;
  lastVideoId: string | null;
  lastPodcastId: string | null;
  shuffleVideo: boolean;
  shufflePodcast: boolean;
  autoplay: boolean;
  theme: ThemeMode;
}
