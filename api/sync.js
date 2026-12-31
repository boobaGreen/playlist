const PLAYLISTS = {
  video: {
    id: process.env.PLAYLIST_ID || 'PLclqyect1wW4',
    fallbackTitle: 'Bia&Me',
    kind: 'video',
  },
  podcast: {
    id: process.env.PODCAST_PLAYLIST_ID || 'PLSrxG97z8ZCs',
    fallbackTitle: 'Podcast Bia&Me',
    kind: 'podcast',
  },
};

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
    'stealing beauty', "queen's gambit", 'bande à part', 'funny face',
    'virgin suicides', 'dorellik', 'la vita agra', 'labyrinth', 'grease',
    'il tempo delle mele', 'gli amanti regolari', 'mini film',
  ];
  const danceKeywords = ['dance', 'dancing', 'ballo', 'madison', 'choreo', 'bohemian dance'];
  const jazzKeywords = [
    'jazz', 'coltrane', 'nina simone', 'etta james', 'tiny desk', 'quartet',
    'the eddy', 'lucy yeghiazaryan', 'arigliano', 'jon batiste', 'gunhild carling',
    'airelle besson', 'orchestra', 'swing', 'sugarshack',
  ];
  const liveKeywords = ['live', 'concerto', 'session', 'tiny desk', 'montreaux', 'fip', 'teatro'];
  const italianKeywords = [
    'silvestri', 'vanoni', 'elisa', 'tiromancino', 'scisma', 'la crus', 'meg ',
    'megofficial', 'arigliano', 'giorgio conte', 'nada', 'gobbi', 'tognazzi',
    'malèna', 'bertolucci', 'io ballo', 'la vita agra', 'appuntamento', 'finché',
    'persiane', 'orientale', 'annaffiare', 'voglio farmi', 'bia la sfida',
    'bergomasco', 'amanti regolari', 'ti stringero', 'albertini', 'equilibrio',
    'ogni volta', 'dorellik',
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

async function fetchPlaylistPage(playlistUrl) {
  const res = await fetch(playlistUrl, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      'Accept-Language': 'it-IT,it;q=0.9,en-US;q=0.8,en;q=0.7',
      Cookie: 'CONSENT=YES+cb.20210328-17-p0.en+FX+417; SOCS=CAI',
    },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching playlist`);
  }
  const html = await res.text();
  const match = html.match(/var ytInitialData = ({.*?});<\/script>/s);
  if (!match) {
    throw new Error('Could not find ytInitialData');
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

export default async function handler(req, res) {
  const kind = req.query?.kind === 'podcast' ? 'podcast' : 'video';
  const cfg = PLAYLISTS[kind];
  const url = `https://www.youtube.com/playlist?list=${cfg.id}`;

  try {
    const scraped = await fetchPlaylistPage(url);
    if (!scraped.length) {
      res.status(502).json({ error: 'Nessun video trovato dalla playlist' });
      return;
    }

    const now = new Date().toISOString();
    const videos = scraped.map((v, index) => ({
      ...v,
      position: index + 1,
      moods: classifyMoods(v.title, v.channel, cfg.kind),
      firstSeen: now,
      publishedAt: '',
      views: 0,
    }));

    const isForce = req.query?.force === '1';
    res.setHeader(
      'Cache-Control',
      isForce ? 'no-store' : 's-maxage=120, stale-while-revalidate=300'
    );
    res.status(200).json({
      playlistId: cfg.id,
      title: cfg.fallbackTitle,
      url,
      updatedAt: now,
      count: videos.length,
      videos,
    });
  } catch (err) {
    res.status(500).json({ error: err?.message || 'Errore durante la sincronizzazione' });
  }
}
