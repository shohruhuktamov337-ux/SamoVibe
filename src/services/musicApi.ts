import type { AppLanguage, LyricLine, SearchTrackItem } from '../types/universe';

const API_RETRY_COOLDOWN_MS = 60_000;
let backendUnavailableUntil = 0;

export function isBackendApiUnavailable(): boolean {
  return Date.now() < backendUnavailableUntil;
}

export function markBackendApiUnavailable(): void {
  backendUnavailableUntil = Date.now() + API_RETRY_COOLDOWN_MS;
}

export function markBackendApiAvailable(): void {
  backendUnavailableUntil = 0;
}

function isJsonResponse(resp: Response): boolean {
  if (!resp.ok) return false;
  const ct = (resp.headers.get('content-type') || '').toLowerCase();
  return ct.includes('application/json');
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 7000,
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

export function extractDirectAudioUrl(streamUrl: string): string | null {
  if (!streamUrl) return null;
  try {
    const parsed = new URL(streamUrl, window.location.origin);
    if (
      parsed.pathname === '/api/music/stream' ||
      parsed.pathname === '/api/music/proxy-url'
    ) {
      const inner = parsed.searchParams.get('url');
      if (inner && /^https?:\/\//i.test(inner)) {
        return inner;
      }
    }
  } catch {
    // Ignore malformed URLs
  }
  return null;
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function scoreTrackRelevance(track: SearchTrackItem, query: string): number {
  const q = normalizeText(query);
  const title = normalizeText(track.title);
  const artist = normalizeText(track.artist);
  const combined = `${title} ${artist}`;
  const tokens = q.split(' ').filter((tok) => tok.length >= 2);

  let score = track.isFullTrack ? 40 : 12;

  if (title === q) score += 90;
  else if (title.startsWith(q)) score += 60;
  else if (title.includes(q)) score += 45;

  if (artist === q) score += 70;
  else if (artist.includes(q)) score += 40;

  if (tokens.length > 0) {
    let matched = 0;
    for (const tok of tokens) {
      if (combined.includes(tok)) matched += 1;
    }
    score += Math.round((matched / tokens.length) * 55);
  }

  // Prefer original tracks over unofficial remixes/slowed edits when query didn't ask for them
  const remixRe = /\b(remix|slowed|sped\s*up|nightcore|8d|karaoke|instrumental|cover|mashup)\b/i;
  if (remixRe.test(track.title) && !remixRe.test(query)) {
    score -= 22;
  }

  return score;
}

interface JioSaavnSong {
  id?: string;
  name?: string;
  duration?: string | number;
  primaryArtists?: string;
  image?: Array<{ quality?: string; link?: string; url?: string }>;
  downloadUrl?: Array<{ quality?: string; link?: string; url?: string }>;
}

async function searchJioSaavnDirect(query: string): Promise<SearchTrackItem[]> {
  try {
    const resp = await fetchWithTimeout(
      `https://jiosaavn-api-privatecvc2.vercel.app/search/songs?query=${encodeURIComponent(query)}&limit=12`,
      {},
      6500,
    );
    if (!resp.ok) return [];
    const data = (await resp.json()) as { data?: { results?: JioSaavnSong[] } };
    const results = data?.data?.results;
    if (!Array.isArray(results)) return [];

    const out: SearchTrackItem[] = [];
    for (const song of results) {
      const downloads = Array.isArray(song.downloadUrl) ? song.downloadUrl : [];
      const bestAudio =
        downloads.find((d) => d.quality === '320kbps') ??
        downloads.find((d) => d.quality === '160kbps') ??
        downloads[downloads.length - 1];
      const streamUrl = bestAudio?.link || bestAudio?.url;
      if (!streamUrl || !/^https?:\/\//i.test(streamUrl)) continue;

      const images = Array.isArray(song.image) ? song.image : [];
      const bestImg = images[images.length - 1];
      const artwork = bestImg?.link || bestImg?.url || '';
      const dur = Number(song.duration) || 0;

      out.push({
        id: `jiosaavn-${song.id || Math.random().toString(36).slice(2, 9)}`,
        title: decodeHtmlEntities(String(song.name || 'Untitled')),
        artist: decodeHtmlEntities(String(song.primaryArtists || 'Unknown Artist')),
        artwork,
        duration: dur > 0 ? Math.round(dur) : 0,
        streamUrl,
        isFullTrack: dur >= 60 || dur === 0,
        provider: 'jiosaavn',
      });
    }
    return out;
  } catch {
    return [];
  }
}

interface ItunesResult {
  trackId?: number;
  trackName?: string;
  artistName?: string;
  artworkUrl100?: string;
  artworkUrl60?: string;
  previewUrl?: string;
  trackTimeMillis?: number;
}

async function searchItunesDirect(
  query: string,
  country: string,
): Promise<SearchTrackItem[]> {
  try {
    const resp = await fetchWithTimeout(
      `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=music&entity=song&limit=12&country=${encodeURIComponent(country)}`,
      {},
      6500,
    );
    if (!resp.ok) return [];
    const data = (await resp.json()) as { results?: ItunesResult[] };
    const results = data?.results;
    if (!Array.isArray(results)) return [];

    const out: SearchTrackItem[] = [];
    for (const item of results) {
      if (!item.previewUrl || !/^https?:\/\//i.test(item.previewUrl)) continue;
      const artwork = (item.artworkUrl100 || item.artworkUrl60 || '').replace(
        /100x100bb/i,
        '300x300bb',
      );
      out.push({
        id: `itunes-${item.trackId || Math.random().toString(36).slice(2, 9)}`,
        title: String(item.trackName || 'Untitled'),
        artist: String(item.artistName || 'Unknown Artist'),
        artwork,
        duration: 30,
        streamUrl: item.previewUrl,
        isFullTrack: false,
        provider: 'itunes',
      });
    }
    return out;
  } catch {
    return [];
  }
}

interface AudiusTrack {
  id?: string;
  title?: string;
  duration?: number;
  user?: { name?: string };
  artwork?: { '150x150'?: string; '480x480'?: string };
}

async function searchAudiusDirect(query: string): Promise<SearchTrackItem[]> {
  try {
    const resp = await fetchWithTimeout(
      `https://api.audius.co/v1/tracks/search?query=${encodeURIComponent(query)}&limit=10`,
      {},
      6500,
    );
    if (!resp.ok) return [];
    const data = (await resp.json()) as { data?: AudiusTrack[] };
    const results = data?.data;
    if (!Array.isArray(results)) return [];

    const out: SearchTrackItem[] = [];
    for (const item of results) {
      if (!item.id) continue;
      const dur = Number(item.duration) || 0;
      out.push({
        id: `audius-${item.id}`,
        title: String(item.title || 'Untitled'),
        artist: String(item.user?.name || 'Unknown Artist'),
        artwork: item.artwork?.['480x480'] || item.artwork?.['150x150'] || '',
        duration: dur > 0 ? Math.round(dur) : 0,
        streamUrl: `https://api.audius.co/v1/tracks/${encodeURIComponent(item.id)}/stream?app_name=SamoVibe`,
        isFullTrack: dur >= 45 || dur === 0,
        provider: 'audius',
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function searchDirectFromBrowser(
  query: string,
  lang: AppLanguage,
): Promise<SearchTrackItem[]> {
  const countries =
    lang === 'uz' ? ['UZ', 'US'] : lang === 'ru' ? ['RU', 'US'] : ['US', 'GB'];

  const settled = await Promise.allSettled([
    searchJioSaavnDirect(query),
    searchItunesDirect(query, countries[0]),
    searchItunesDirect(query, countries[1]),
    searchAudiusDirect(query),
  ]);

  const raw: SearchTrackItem[] = [];
  for (const res of settled) {
    if (res.status === 'fulfilled' && Array.isArray(res.value)) {
      raw.push(...res.value);
    }
  }

  // Deduplicate by normalized title + artist, keeping full-length tracks over previews
  const deduped = new Map<string, SearchTrackItem>();
  for (const track of raw) {
    const key = `${normalizeText(track.title)}|${normalizeText(track.artist)}`;
    const existing = deduped.get(key);
    if (!existing) {
      deduped.set(key, track);
    } else if (!existing.isFullTrack && track.isFullTrack) {
      deduped.set(key, track);
    }
  }

  return Array.from(deduped.values())
    .sort((a, b) => scoreTrackRelevance(b, query) - scoreTrackRelevance(a, query))
    .slice(0, 24);
}

export async function searchMusicTracks(
  query: string,
  lang: AppLanguage = 'uz',
): Promise<SearchTrackItem[]> {
  const q = query.trim();
  if (!q) return [];

  if (!isBackendApiUnavailable()) {
    try {
      const resp = await fetchWithTimeout(
        `/api/music/search?q=${encodeURIComponent(q)}&lang=${encodeURIComponent(lang)}`,
        {},
        7000,
      );
      if (isJsonResponse(resp)) {
        markBackendApiAvailable();
        const data = (await resp.json()) as { tracks?: SearchTrackItem[] };
        if (Array.isArray(data.tracks) && data.tracks.length > 0) {
          return data.tracks;
        }
      } else if (resp.status === 404 || resp.status === 405 || resp.status >= 500) {
        markBackendApiUnavailable();
      }
    } catch {
      markBackendApiUnavailable();
    }
  }

  return searchDirectFromBrowser(q, lang);
}

// --- Lyrics Fallback (Backend first, direct LRCLIB CORS fallback) ---

const VERSION_TAG_RE =
  /\b(remix|slowed|sped\s*up|speed\s*up|nightcore|acoustic|live|karaoke|instrumental|demo|radio\s*edit|extended|vip|club\s*mix|8d|reverb|cover)\b/gi;

function extractVersionTags(text: string): Set<string> {
  const matches = text.toLowerCase().match(VERSION_TAG_RE) ?? [];
  return new Set(matches.map((m) => m.replace(/\s+/g, ' ').trim()));
}

function cleanTitleForLyrics(raw: string): string {
  return raw
    .replace(/\s*\((?:feat\.?|ft\.?|official|audio|video|lyrics?|hd|hq)[^)]*\)/gi, '')
    .replace(/\s*\[(?:feat\.?|ft\.?|official|audio|video|lyrics?|hd|hq)[^\]]*\]/gi, '')
    .replace(/\s+(?:feat\.?|ft\.?)\s+.+$/i, '')
    .trim();
}

function parseLrc(lrc: string): LyricLine[] {
  const lines: LyricLine[] = [];
  const regex = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;

  for (const rawLine of lrc.split(/\r?\n/)) {
    const timestamps: number[] = [];
    let match: RegExpExecArray | null;
    regex.lastIndex = 0;
    while ((match = regex.exec(rawLine)) !== null) {
      const mins = Number(match[1]);
      const secs = Number(match[2]);
      const fracRaw = match[3] || '0';
      const frac = Number(fracRaw) / Math.pow(10, fracRaw.length);
      timestamps.push(mins * 60 + secs + frac);
    }
    const text = rawLine.replace(regex, '').trim();
    if (!text || timestamps.length === 0) continue;
    for (const time of timestamps) {
      lines.push({ time, text });
    }
  }

  return lines.sort((a, b) => a.time - b.time);
}

interface LrcLibItem {
  trackName?: string;
  artistName?: string;
  duration?: number;
  syncedLyrics?: string | null;
}

async function fetchLyricsDirectFromLrcLib(
  title: string,
  artist: string,
  durationSec?: number,
): Promise<{ syncedLines: LyricLine[]; matchedDuration: number | null }> {
  const cleanedTitle = cleanTitleForLyrics(title);
  if (!cleanedTitle) return { syncedLines: [], matchedDuration: null };

  const params = new URLSearchParams({ track_name: cleanedTitle });
  if (artist.trim()) {
    params.set('artist_name', artist.trim());
  }

  try {
    const resp = await fetchWithTimeout(
      `https://lrclib.net/api/search?${params.toString()}`,
      {},
      6000,
    );
    if (!resp.ok) return { syncedLines: [], matchedDuration: null };
    const items = (await resp.json()) as LrcLibItem[];
    if (!Array.isArray(items) || items.length === 0) {
      return { syncedLines: [], matchedDuration: null };
    }

    const reqTitleNorm = normalizeText(cleanedTitle);
    const reqArtistNorm = normalizeText(artist);
    const reqTags = extractVersionTags(title);

    let bestItem: LrcLibItem | null = null;
    let bestScore = -1;

    for (const item of items) {
      if (!item.syncedLyrics) continue;
      const candTitleNorm = normalizeText(cleanTitleForLyrics(item.trackName || ''));
      const candArtistNorm = normalizeText(item.artistName || '');
      const candTags = extractVersionTags(item.trackName || '');

      // Reject mismatched version tags (e.g., remix vs original)
      let tagMismatch = false;
      for (const tag of candTags) {
        if (!reqTags.has(tag)) tagMismatch = true;
      }
      if (tagMismatch) continue;

      const titleExact = candTitleNorm === reqTitleNorm;
      const titleContains =
        candTitleNorm.includes(reqTitleNorm) || reqTitleNorm.includes(candTitleNorm);
      if (!titleExact && !titleContains) continue;

      if (reqArtistNorm) {
        const artistTokens = reqArtistNorm.split(' ').filter((tok) => tok.length >= 2);
        const artistMatches =
          candArtistNorm.includes(reqArtistNorm) ||
          reqArtistNorm.includes(candArtistNorm) ||
          artistTokens.some((tok) => candArtistNorm.includes(tok));
        if (!artistMatches) continue;
      }

      if (
        typeof durationSec === 'number' &&
        durationSec > 45 &&
        typeof item.duration === 'number' &&
        Math.abs(item.duration - durationSec) > 12
      ) {
        continue;
      }

      let score = titleExact ? 100 : 60;
      if (reqArtistNorm && candArtistNorm === reqArtistNorm) score += 50;
      else if (reqArtistNorm) score += 25;
      if (
        typeof durationSec === 'number' &&
        durationSec > 45 &&
        typeof item.duration === 'number'
      ) {
        score += Math.max(0, 20 - Math.abs(item.duration - durationSec));
      }

      if (score > bestScore) {
        bestScore = score;
        bestItem = item;
      }
    }

    if (!bestItem?.syncedLyrics) {
      return { syncedLines: [], matchedDuration: null };
    }

    return {
      syncedLines: parseLrc(bestItem.syncedLyrics),
      matchedDuration:
        typeof bestItem.duration === 'number' && Number.isFinite(bestItem.duration)
          ? bestItem.duration
          : null,
    };
  } catch {
    return { syncedLines: [], matchedDuration: null };
  }
}

export async function fetchMusicLyrics(
  title: string,
  artist: string,
  durationSec?: number,
): Promise<{ syncedLines: LyricLine[]; matchedDuration: number | null }> {
  if (!title.trim()) return { syncedLines: [], matchedDuration: null };

  if (!isBackendApiUnavailable()) {
    try {
      const params = new URLSearchParams({
        title,
        artist,
      });
      if (typeof durationSec === 'number' && durationSec > 45) {
        params.set('duration', String(Math.round(durationSec)));
      }
      const resp = await fetchWithTimeout(`/api/music/lyrics?${params.toString()}`, {}, 6500);
      if (isJsonResponse(resp)) {
        markBackendApiAvailable();
        const data = (await resp.json()) as {
          syncedLines?: LyricLine[];
          matchedDuration?: number | null;
        };
        return {
          syncedLines: Array.isArray(data.syncedLines) ? data.syncedLines : [],
          matchedDuration:
            typeof data.matchedDuration === 'number' && Number.isFinite(data.matchedDuration)
              ? data.matchedDuration
              : null,
        };
      } else if (resp.status === 404 || resp.status === 405 || resp.status >= 500) {
        markBackendApiUnavailable();
      }
    } catch {
      markBackendApiUnavailable();
    }
  }

  return fetchLyricsDirectFromLrcLib(title, artist, durationSec);
}

export async function alignPreviewLyrics(payload: {
  streamUrl: string;
  title: string;
  artist: string;
  syncedLines: LyricLine[];
}): Promise<{ aligned: boolean; offsetSeconds: number | null }> {
  if (isBackendApiUnavailable()) {
    return { aligned: false, offsetSeconds: null };
  }
  try {
    const resp = await fetchWithTimeout(
      '/api/music/lyrics/align',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
      12000,
    );
    if (!isJsonResponse(resp)) {
      if (resp.status === 404 || resp.status === 405) {
        markBackendApiUnavailable();
      }
      return { aligned: false, offsetSeconds: null };
    }
    const data = (await resp.json()) as {
      aligned?: boolean;
      offsetSeconds?: number | null;
    };
    if (
      data.aligned !== false &&
      typeof data.offsetSeconds === 'number' &&
      Number.isFinite(data.offsetSeconds)
    ) {
      return { aligned: true, offsetSeconds: data.offsetSeconds };
    }
    return { aligned: false, offsetSeconds: null };
  } catch {
    return { aligned: false, offsetSeconds: null };
  }
}
