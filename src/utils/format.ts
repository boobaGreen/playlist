import type { Mood } from '../types';

export const MOOD_META: Record<Mood, { label: string; emoji: string }> = {
  cinema: { label: 'Cinema', emoji: '📽️' },
  music: { label: 'Musica', emoji: '🎧' },
  dance: { label: 'Danza', emoji: '🎈' },
  jazz: { label: 'Jazz', emoji: '' },
  live: { label: 'Live', emoji: '☀️' },
  italia: { label: 'Italia', emoji: '' },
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

export function getSpotifySearchUrl(
  video: { title: string; channel: string; moods: Mood[] },
  section: 'video' | 'podcast'
): string | null {
  if (section === 'video') {
    const isMusical =
      video.moods.includes('music') ||
      video.moods.includes('jazz') ||
      video.moods.includes('live');
    if (video.moods.includes('cinema') && !isMusical) {
      return null;
    }
  }

  let cleaned = video.title
    .replace(/\([^)]*(official|video|audio|lyric|live|hd|4k|remaster|rare|acoustic|clip|ost|short film|full interview|ted)[^)]*\)/gi, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\|.*$/g, ' ')
    .replace(/\b(official music video|official video|official audio|videoclip|real 4k|hd|full scene|movieclips|sugarshack sessions)\b/gi, ' ')
    .replace(/[-–—]{2,}/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) cleaned = video.title;

  if (section === 'video' && !cleaned.includes('-') && video.channel) {
    const cleanChannel = video.channel
      .replace(/\s*-\s*topic$/i, '')
      .replace(/vevo$/i, '')
      .trim();
    if (cleanChannel && !cleaned.toLowerCase().includes(cleanChannel.toLowerCase())) {
      cleaned = `${cleaned} ${cleanChannel}`;
    }
  }

  return `https://open.spotify.com/search/${encodeURIComponent(cleaned.trim())}`;
}
