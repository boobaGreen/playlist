import type { CoupleEmoji, Mood } from '../types';

export const MOOD_META: Record<Mood, { label: string; emoji: string }> = {
  cinema: { label: 'Cinema', emoji: '📽️' },
  music: { label: 'Musica', emoji: '🎧' },
  dance: { label: 'Danza', emoji: '🎈' },
  jazz: { label: 'Jazz', emoji: '' },
  live: { label: 'Live', emoji: '☀️' },
  italia: { label: 'Italia', emoji: '' },
};

export const EMOJI_MEANING: Record<CoupleEmoji, string> = {
  '🪴': 'Casa — un nostro classico',
  '🌱': 'Seme — appena scoperto',
  '🎈': 'Leggerezza — ci fa sorridere',
  '☀️': 'Luce — energia e calore',
  '▶️': 'Da rivedere insieme',
  '📽️': 'Scena di cinema',
  '🎧': 'Da ascoltare ad occhi chiusi',
};

export function formatTotalDuration(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  if (hours === 0) return `${mins} min`;
  return `${hours} h ${mins} min`;
}

export function formatTimeAgo(isoDate: string): string {
  if (!isoDate) return '';
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const days = Math.floor(diffMs / 86_400_000);
  if (days <= 0) return 'oggi';
  if (days === 1) return 'ieri';
  if (days < 7) return `${days} giorni fa`;
  if (days < 30) return `${Math.floor(days / 7)} sett. fa`;
  return new Date(isoDate).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
}

export function isNewVideo(firstSeen: string, days = 14): boolean {
  if (!firstSeen) return false;
  return Date.now() - new Date(firstSeen).getTime() < days * 86_400_000;
}

export function hiResThumb(videoId: string, fallback: string): string {
  return fallback || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}
