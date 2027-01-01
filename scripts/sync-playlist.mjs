import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const PLAYLISTS = [
  {
    id: process.env.PLAYLIST_ID || 'PLclqyect1wW4',
    outFile: path.join(ROOT, 'public', 'playlist.json'),
    fallbackTitle: 'Bia&Me',
    kind: 'video',
  },
  {
    id: process.env.PODCAST_PLAYLIST_ID || 'PLSrxG97z8ZCs',
    outFile: path.join(ROOT, 'public', 'podcasts.json'),
    fallbackTitle: 'Podcast Bia&Me',
    kind: 'podcast',
  },
];

function parseDurationSeconds(text = '') {
  const parts = text.split(':').map((n) => Number(n));
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

function classifyMoods(title, author, kind) {
  if (kind === 'podcast') return ['music'];
  const hay = `${title} ${author}`.toLowerCase();
  const moods = new Set();

  const cinemaKeywords = [
    'scene', 'movie', 'movieclips', 'film', 'trailer', 'dir.', 'bertolucci',
    'godard', 'tarantino', 'chazelle', 'scena', 'cinema', 'short film',
    'pulp fiction', 'la la land', 'babylon', 'malèna', 'trainspotting',
    'the artist', 'seinfeld', 'her -', 'leaving las vegas', 'baby driver',
    'north by northwest', 'strange days', 'trois couleurs', 'masculine feminine',
    'stealing beauty', 'queen\'s gambit', 'bande à part', 'funny face',
    'virgin suicides', 'dorellik', 'la vita agra', 'labyrinth', 'grease',
    'il tempo delle mele', 'gli amanti regolari', 'mini film'
  ];
  const danceKeywords = ['dance', 'dancing', 'ballo', 'madison', 'choreo', 'bohemian dance'];
  const jazzKeywords = [
    'jazz', 'coltrane', 'nina simone', 'etta james', 'tiny desk', 'quartet',
    'the eddy', 'lucy yeghiazaryan', 'arigliano', 'jon batiste', 'gunhild carling',
    'airelle besson', 'orchestra', 'swing', 'sugarshack'
  ];
  const liveKeywords = ['live', 'concerto', 'session', 'tiny desk', 'montreaux', 'fip', 'teatro'];
  const italianKeywords = [
    'silvestri', 'vanoni', 'elisa', 'tiromancino', 'scisma', 'la crus', 'meg ',
    'megofficial', 'arigliano', 'giorgio conte', 'nada', 'gobbi', 'tognazzi',
    'malèna', 'bertolucci', 'io ballo', 'la vita agra', 'appuntamento', 'finché',
    'persiane', 'orientale', 'annaffiare', 'voglio farmi', 'bia la sfida',
    'bergomasco', 'amanti regolari', 'ti stringero', 'albertini', 'equilibrio',
    'ogni volta', 'dorellik'
  ];

  if (cinemaKeywords.some((k) => hay.includes(k))) moods.add('cinema');
  if (danceKeywords.some((k) => hay.includes(k))) moods.add('dance');
  if (jazzKeywords.some((k) => hay.includes(k))) moods.add('jazz');
  if (liveKeywords.some((k) => hay.includes(k))) moods.add('live');
  if (italianKeywords.some((k) => hay.includes(k))) moods.add('italia');

  if (
    !moods.has('cinema') ||
    moods.has('jazz') ||
    moods.has('live') ||
    hay.includes('official') ||
    hay.includes('vevo') ||
    hay.includes('topic')
  ) {
    moods.add('music');
  }

  return [...moods];
}

function cleanThumbnail(id, rawUrl) {
  if (rawUrl && rawUrl.startsWith('http')) {
    return rawUrl.split('?')[0];
  }
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

async function fetchRssMeta(playlistId, fallbackTitle) {
  try {
    const res = await fetch(`https://www.youtube.com/feeds/videos.xml?playlist_id=${playlistId}`);
    if (!res.ok) return { title: fallbackTitle, author: '', byId: new Map() };
    const xml = await res.text();
    const decode = (s = '') =>
      s
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>');
    const title = decode((xml.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || fallbackTitle);
    const author = decode((xml.match(/<author>[\s\S]*?<name>([\s\S]*?)<\/name>/) || [])[1] || '');
    const byId = new Map();
    for (const m of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
      const e = m[1];
      const videoId = (e.match(/<yt:videoId>([^<]+)<\/yt:videoId>/) || [])[1];
      const published = (e.match(/<published>([^<]+)<\/published>/) || [])[1] || '';
      const updated = (e.match(/<updated>([^<]+)<\/updated>/) || [])[1] || '';
      const views = Number((e.match(/views="(\d+)"/) || [])[1] || 0);
      if (videoId) byId.set(videoId, { published, updated, views });
    }
    return { title, author, byId };
  } catch {
    return { title: fallbackTitle, author: '', byId: new Map() };
  }
}

async function fetchPlaylistPage(playlistUrl) {
  const res = await fetch(playlistUrl, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      'Accept-Language': 'en-US,en;q=0.9,it;q=0.8',
      Cookie: 'CONSENT=YES+cb.20210328-17-p0.en+FX+417; SOCS=CAI',
    },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${playlistUrl}`);
  }
  const html = await res.text();
  const match = html.match(/var ytInitialData = ({.*?});<\/script>/s);
  if (!match) {
    throw new Error(`Could not find ytInitialData in ${playlistUrl}`);
  }
  const apiKey = (html.match(/"INNERTUBE_API_KEY":"([^"]+)"/) || [])[1];
  const clientVersion =
    (html.match(/"INNERTUBE_CLIENT_VERSION":"([^"]+)"/) || [])[1] || '2.20261222.00.00';

  const data = JSON.parse(match[1]);
  const videos = [];

  function walkVideos(obj) {
    if (!obj || typeof obj !== 'object') return;
    if (obj.lockupViewModel) {
      const lv = obj.lockupViewModel;
      const id = lv.contentId;
      const title = lv.metadata?.lockupMetadataViewModel?.title?.content || '';
      const rows =
        lv.metadata?.lockupMetadataViewModel?.metadata?.contentMetadataViewModel?.metadataRows || [];
      const parts = rows
        .flatMap((r) => (r.metadataParts || []).map((p) => p.text?.content || ''))
        .filter(Boolean);
      const thumbs = lv.contentImage?.thumbnailViewModel?.image?.sources || [];
      const overlays = lv.contentImage?.thumbnailViewModel?.overlays || [];
      let duration = '';
      for (const ov of overlays) {
        const badge = ov.thumbnailBottomOverlayViewModel?.badges?.[0]?.thumbnailBadgeViewModel?.text;
        if (badge) duration = badge;
      }
      if (id && title && id.length === 11) {
        videos.push({
          id,
          title,
          channel: parts[0] || '',
          viewsText: parts[1] || '',
          uploadedText: parts[2] || '',
          duration,
          durationSeconds: parseDurationSeconds(duration),
          thumbnail: cleanThumbnail(id, thumbs.at(-1)?.url),
        });
      }
      return;
    }
    if (obj.playlistVideoRenderer) {
      const r = obj.playlistVideoRenderer;
      const id = r.videoId;
      const title = r.title?.runs?.map((x) => x.text).join('') || '';
      const duration = r.lengthText?.simpleText || '';
      if (id && title && id.length === 11) {
        videos.push({
          id,
          title,
          channel: r.shortBylineText?.runs?.map((x) => x.text).join('') || '',
          viewsText: '',
          uploadedText: '',
          duration,
          durationSeconds: Number(r.lengthSeconds || parseDurationSeconds(duration)),
          thumbnail: cleanThumbnail(id, r.thumbnail?.thumbnails?.at(-1)?.url),
        });
      }
      return;
    }
    for (const v of Object.values(obj)) walkVideos(v);
  }

  function findContinuations(obj, out = []) {
    if (!obj || typeof obj !== 'object') return out;
    if (obj.continuationCommand?.token) out.push(obj.continuationCommand.token);
    if (obj.nextContinuationData?.continuation) out.push(obj.nextContinuationData.continuation);
    for (const v of Object.values(obj)) findContinuations(v, out);
    return out;
  }

  walkVideos(data);

  if (apiKey) {
    const visited = new Set();
    const queue = findContinuations(data);
    let pages = 0;
    const MAX_PAGES = 50;

    while (queue.length > 0 && pages < MAX_PAGES) {
      const token = queue.shift();
      if (!token || visited.has(token)) continue;
      visited.add(token);
      pages++;

      const browseRes = await fetch(`https://www.youtube.com/youtubei/v1/browse?key=${apiKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        },
        body: JSON.stringify({
          context: {
            client: {
              clientName: 'WEB',
              clientVersion,
              hl: 'it',
              gl: 'IT',
            },
          },
          continuation: token,
        }),
      });
      if (!browseRes.ok) continue;
      const bData = await browseRes.json();
      const before = videos.length;
      walkVideos(bData);
      if (videos.length > before) {
        for (const nextToken of findContinuations(bData)) {
          if (!visited.has(nextToken)) queue.push(nextToken);
        }
      }
    }
  }

  const seen = new Set();
  return videos.filter((v) => {
    if (seen.has(v.id)) return false;
    seen.add(v.id);
    return true;
  });
}

async function syncOne(cfg) {
  const url = `https://www.youtube.com/playlist?list=${cfg.id}`;
  let existing = { videos: [] };
  try {
    existing = JSON.parse(await fs.readFile(cfg.outFile, 'utf8'));
  } catch {
    // First run
  }
  const existingById = new Map((existing.videos || []).map((v) => [v.id, v]));
  const now = new Date().toISOString();

  const [rss, scraped] = await Promise.all([
    fetchRssMeta(cfg.id, cfg.fallbackTitle),
    fetchPlaylistPage(url),
  ]);
  if (!scraped.length) {
    throw new Error(`No videos parsed from ${cfg.id}; keeping existing file`);
  }

  const isInitialSeed = !existing.videos || existing.videos.length === 0;
  const baselineDate = '2020-01-01T00:00:00.000Z';
  const scrapedIds = new Set(scraped.map((v) => v.id));
  const shouldPrune = process.argv.includes('--prune');

  const videos = scraped.map((v, index) => {
    const prev = existingById.get(v.id);
    const rssItem = rss.byId.get(v.id);
    return {
      ...v,
      position: index + 1,
      moods: classifyMoods(v.title, v.channel, cfg.kind),
      firstSeen: prev?.firstSeen || (isInitialSeed ? baselineDate : now),
      publishedAt: rssItem?.published || prev?.publishedAt || '',
      views: rssItem?.views || prev?.views || 0,
    };
  });

  // Preserve region-locked items already present in the baseline file
  // (e.g. Italian tracks hidden by YouTube when GitHub Actions runs from a US IP).
  // Pass --prune when running locally from Italy to remove truly deleted videos.
  let preservedCount = 0;
  if (!shouldPrune && existing.videos?.length) {
    for (const prev of existing.videos) {
      if (!scrapedIds.has(prev.id)) {
        const insertAt = Math.min(Math.max(0, (prev.position || videos.length + 1) - 1), videos.length);
        videos.splice(insertAt, 0, prev);
        preservedCount++;
      }
    }
  }

  const reindexed = videos.map((v, index) => ({ ...v, position: index + 1 }));

  const payload = {
    playlistId: cfg.id,
    title: rss.title || cfg.fallbackTitle,
    url,
    updatedAt: now,
    count: reindexed.length,
    videos: reindexed,
  };

  await fs.mkdir(path.dirname(cfg.outFile), { recursive: true });
  await fs.writeFile(cfg.outFile, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(
    `Synced ${reindexed.length} items${preservedCount ? ` (${preservedCount} preserved)` : ''} -> ${path.relative(ROOT, cfg.outFile)}`
  );
}

async function main() {
  for (const cfg of PLAYLISTS) {
    await syncOne(cfg);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
