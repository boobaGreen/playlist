import type { PlaylistVideo } from '../types';

/**
 * Fisher-Yates shuffle returning a new array of ids.
 * If `anchorId` is provided and present in `ids`, it is placed first so
 * switching shuffle on/off never interrupts the currently playing item.
 * If `avoidFirstId` is provided (when reshuffling without an anchor),
 * swaps it away from index 0 when more than one item exists.
 */
export function buildShuffledOrder(
  ids: string[],
  options: { anchorId?: string | null; avoidFirstId?: string | null } = {}
): string[] {
  const { anchorId = null, avoidFirstId = null } = options;
  if (ids.length <= 1) return [...ids];

  const rest = anchorId && ids.includes(anchorId) ? ids.filter((id) => id !== anchorId) : [...ids];

  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }

  if (anchorId && ids.includes(anchorId)) {
    return [anchorId, ...rest];
  }

  if (avoidFirstId && rest.length > 1 && rest[0] === avoidFirstId) {
    const swapIdx = 1 + Math.floor(Math.random() * (rest.length - 1));
    [rest[0], rest[swapIdx]] = [rest[swapIdx], rest[0]];
  }

  return rest;
}

/**
 * Pick a smart random video (used on Video/Musica startup and "Sorprendici"):
 * prefers unwatched items and avoids `excludeId` when other candidates exist.
 */
export function pickSmartRandom(
  videos: PlaylistVideo[],
  watched: Record<string, boolean>,
  excludeId?: string | null
): PlaylistVideo | null {
  if (videos.length === 0) return null;
  if (videos.length === 1) return videos[0];

  const withoutExcluded = excludeId ? videos.filter((v) => v.id !== excludeId) : videos;
  const basePool = withoutExcluded.length > 0 ? withoutExcluded : videos;

  const unwatchedPool = basePool.filter((v) => !watched[v.id]);
  const finalPool = unwatchedPool.length > 0 ? unwatchedPool : basePool;

  return finalPool[Math.floor(Math.random() * finalPool.length)] || basePool[0];
}
