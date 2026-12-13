import 'dotenv/config';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import express, { type Request, type Response } from 'express';
import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

const rawGeminiKey = process.env.GEMINI_API_KEY?.trim();
const ai =
  rawGeminiKey && rawGeminiKey !== 'MY_GEMINI_API_KEY'
    ? new GoogleGenAI({
        apiKey: rawGeminiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      })
    : null;

interface SearchTrackItem {
  id: string;
  title: string;
  artist: string;
  duration: number;
  artwork?: string;
  streamUrl: string;
  provider: 'jiosaavn' | 'audius' | 'itunes' | 'deezer';
  isFullTrack: boolean;
}

const ALLOWED_STREAM_HOST_PATTERNS = [
  /\.saavncdn\.com$/i,
  /\.itunes\.apple\.com$/i,
  /\.mzstatic\.com$/i,
  /\.dzcdn\.net$/i,
  /\.audius\.co$/i,
  /audius/i,
  /\.creatornode\./i,
];

function isPrivateIpAddress(ip: string): boolean {
  const clean = ip.replace(/^::ffff:/i, '').toLowerCase();
  if (net.isIPv4(clean)) {
    const parts = clean.split('.').map(Number);
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a === 169 && b === 254) return true; // Link-local & cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 192 && b === 0) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(clean)) {
    if (clean === '::' || clean === '::1') return true;
    if (clean.startsWith('fc') || clean.startsWith('fd')) return true; // ULA
    if (clean.startsWith('fe8') || clean.startsWith('fe9') || clean.startsWith('fea') || clean.startsWith('feb')) {
      return true; // Link-local
    }
    return false;
  }
  return true;
}

function isPrivateOrLocalHostname(hostname: string): boolean {
  const h = hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (
    !h ||
    h === 'localhost' ||
    h === 'metadata.google.internal' ||
    h.endsWith('.local') ||
    h.endsWith('.internal') ||
    h.endsWith('.localhost')
  ) {
    return true;
  }
  if (net.isIP(h)) {
    return isPrivateIpAddress(h);
  }
  return false;
}

async function isSafePublicHostname(hostname: string): Promise<boolean> {
  if (isPrivateOrLocalHostname(hostname)) return false;
  const h = hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(h)) {
    return !isPrivateIpAddress(h);
  }
  try {
    const records = await dns.lookup(h, { all: true });
    if (!records.length) return false;
    return records.every((rec) => !isPrivateIpAddress(rec.address));
  } catch {
    return false;
  }
}

function isAllowedAudioStreamUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return null;
    if (isPrivateOrLocalHostname(parsed.hostname)) return null;
    const matchesKnown = ALLOWED_STREAM_HOST_PATTERNS.some((re) =>
      re.test(parsed.hostname),
    );
    if (!matchesKnown) return null;
    return parsed;
  } catch {
    return null;
  }
}

function normalizeExternalAudioUrl(rawUrl: string): URL | null {
  try {
    const trimmed = rawUrl.trim();
    if (!trimmed || trimmed.length > 2000) return null;
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withProto);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (isPrivateOrLocalHostname(parsed.hostname)) return null;

    // Auto-convert Google Drive share links to direct download URLs
    if (/^(www\.)?drive\.google\.com$/i.test(parsed.hostname)) {
      const fileMatch = /\/file\/d\/([a-zA-Z0-9_-]+)/.exec(parsed.pathname);
      const id = fileMatch?.[1] || parsed.searchParams.get('id');
      if (id) {
        return new URL(`https://drive.google.com/uc?export=download&id=${encodeURIComponent(id)}`);
      }
    }

    // Auto-convert Dropbox share links to direct stream/download
    if (/^(www\.)?dropbox\.com$/i.test(parsed.hostname)) {
      parsed.searchParams.set('dl', '1');
      return parsed;
    }

    return parsed;
  } catch {
    return null;
  }
}

function inferAudioExtension(contentType: string, urlPath: string): string {
  const ct = contentType.split(';')[0].trim().toLowerCase();
  if (ct === 'audio/mpeg' || ct === 'audio/mp3') return 'mp3';
  if (ct === 'audio/mp4' || ct === 'audio/m4a' || ct === 'audio/x-m4a') return 'm4a';
  if (ct === 'video/mp4') return 'm4a';
  if (ct === 'audio/wav' || ct === 'audio/x-wav' || ct === 'audio/wave') return 'wav';
  if (ct === 'audio/ogg' || ct === 'application/ogg') return 'ogg';
  if (ct === 'audio/flac' || ct === 'audio/x-flac') return 'flac';
  if (ct === 'audio/webm' || ct === 'video/webm') return 'webm';
  if (ct === 'audio/aac' || ct === 'audio/x-aac') return 'aac';
  if (ct === 'audio/opus') return 'opus';
  const extMatch = /\.([a-z0-9]{2,5})$/i.exec(urlPath);
  if (extMatch) {
    const ext = extMatch[1].toLowerCase();
    if (['mp3', 'm4a', 'wav', 'ogg', 'flac', 'webm', 'aac', 'opus', 'mp4'].includes(ext)) {
      return ext === 'mp4' ? 'm4a' : ext;
    }
  }
  return 'mp3';
}

function buildContentDisposition(rawName: string, ext: string): string {
  const stripped = rawName
    .replace(/[\r\n"\\]/g, ' ')
    .replace(/[<>:/|?*]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
  const base = stripped.replace(/\.(mp3|m4a|wav|ogg|flac|webm|aac|opus|mp4)$/i, '') || 'SamoVibe-track';
  const asciiFallback = base.replace(/[^\x20-\x7E]/g, '_').replace(/_+/g, '_').trim() || 'SamoVibe-track';
  const fullName = `${base}.${ext}`;
  const asciiName = `${asciiFallback}.${ext}`;
  return `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(fullName)}`;
}

let cachedAudiusHost: string | null = null;
let audiusHostCheckedAt = 0;

async function getAudiusHost(): Promise<string> {
  const now = Date.now();
  if (cachedAudiusHost && now - audiusHostCheckedAt < 5 * 60 * 1000) {
    return cachedAudiusHost;
  }
  try {
    const resp = await fetch('https://api.audius.co', {
      signal: AbortSignal.timeout(3000),
    });
    if (resp.ok) {
      const json = (await resp.json()) as { data?: string[] };
      if (Array.isArray(json.data) && json.data.length > 0) {
        cachedAudiusHost = json.data[0];
        audiusHostCheckedAt = now;
        return cachedAudiusHost;
      }
    }
  } catch {
    // Fallback below
  }
  return 'https://discoveryprovider.audius.co';
}

function pickItunesStorefronts(query: string, lang: string): string[] {
  if (/[\u0400-\u04FF]/.test(query)) {
    return ['RU', 'UZ', 'US'];
  }
  if (/[ğşıöüçĞŞİÖÜÇ]/.test(query)) {
    return ['TR', 'UZ', 'US'];
  }
  if (/[\u0600-\u06FF]/.test(query)) {
    return ['AE', 'US'];
  }
  if (/[\uAC00-\uD7AF]/.test(query)) {
    return ['KR', 'US'];
  }
  if (/[\u3040-\u30FF\u4E00-\u9FFF]/.test(query)) {
    return ['JP', 'US'];
  }
  if (lang === 'ru') {
    return ['RU', 'UZ', 'US'];
  }
  if (lang === 'en') {
    return ['US', 'UZ', 'RU'];
  }
  return ['UZ', 'RU', 'US'];
}

async function searchItunesInCountry(
  query: string,
  country: string,
  limitCount: number,
): Promise<SearchTrackItem[]> {
  try {
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&country=${encodeURIComponent(country)}&media=music&entity=song&limit=${limitCount}`;
    const resp = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!resp.ok) return [];
    const data = (await resp.json()) as {
      results?: Array<{
        trackId?: number;
        trackName?: string;
        artistName?: string;
        previewUrl?: string;
        artworkUrl100?: string;
        trackTimeMillis?: number;
      }>;
    };
    if (!Array.isArray(data.results)) return [];
    return data.results
      .filter((r) => r.previewUrl && r.trackName)
      .map((r) => ({
        id: `itunes-${r.trackId ?? Math.random().toString(36).slice(2)}`,
        title: r.trackName || "Noma'lum qo'shiq",
        artist: r.artistName || "Noma'lum ijrochi",
        duration: 30,
        artwork: r.artworkUrl100?.replace('100x100', '200x200'),
        streamUrl: `/api/music/stream?url=${encodeURIComponent(r.previewUrl!)}`,
        provider: 'itunes' as const,
        isFullTrack: false,
      }));
  } catch {
    return [];
  }
}

async function searchItunes(query: string, lang: string): Promise<SearchTrackItem[]> {
  const countries = pickItunesStorefronts(query, lang);
  const batches = await Promise.all(
    countries.map((country, idx) =>
      searchItunesInCountry(query, country, idx === 0 ? 12 : 8),
    ),
  );
  return batches.flat();
}

async function searchDeezer(query: string, lang: string): Promise<SearchTrackItem[]> {
  try {
    const url = `https://api.deezer.com/search?q=${encodeURIComponent(query)}&limit=12`;
    const acceptLanguage =
      lang === 'ru'
        ? 'ru-RU,ru;q=0.9,en-US;q=0.7,en;q=0.6'
        : 'en-US,en;q=0.9,ru-RU;q=0.7,ru;q=0.5';
    const resp = await fetch(url, {
      headers: { 'Accept-Language': acceptLanguage },
      signal: AbortSignal.timeout(5000),
    });
    if (!resp.ok) return [];
    const data = (await resp.json()) as {
      data?: Array<{
        id?: number;
        title?: string;
        preview?: string;
        artist?: { name?: string };
        album?: { cover_medium?: string };
      }>;
    };
    if (!Array.isArray(data.data)) return [];
    return data.data
      .filter((r) => r.preview && r.title)
      .map((r) => ({
        id: `deezer-${r.id ?? Math.random().toString(36).slice(2)}`,
        title: r.title || "Noma'lum qo'shiq",
        artist: r.artist?.name || "Noma'lum ijrochi",
        duration: 30,
        artwork: r.album?.cover_medium,
        streamUrl: `/api/music/stream?url=${encodeURIComponent(r.preview!)}`,
        provider: 'deezer' as const,
        isFullTrack: false,
      }));
  } catch {
    return [];
  }
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

async function searchJioSaavn(query: string): Promise<SearchTrackItem[]> {
  try {
    const url = `https://jiosaavn-api-privatecvc2.vercel.app/search/songs?query=${encodeURIComponent(query)}&limit=12`;
    const resp = await fetch(url, { signal: AbortSignal.timeout(5500) });
    if (!resp.ok) return [];
    const data = (await resp.json()) as {
      data?: {
        results?: Array<{
          id?: string;
          name?: string;
          duration?: string | number;
          primaryArtists?: string;
          image?: Array<{ quality?: string; link?: string }>;
          downloadUrl?: Array<{ quality?: string; link?: string }>;
        }>;
      };
    };
    const list = data?.data?.results;
    if (!Array.isArray(list)) return [];

    const tracks: SearchTrackItem[] = [];
    for (const r of list) {
      if (!r.id || !r.name) continue;
      const downloads = Array.isArray(r.downloadUrl) ? r.downloadUrl : [];
      const bestAudio =
        downloads.find((d) => d.quality === '320kbps' && d.link) ??
        downloads.find((d) => d.quality === '160kbps' && d.link) ??
        [...downloads].reverse().find((d) => Boolean(d.link));
      if (!bestAudio?.link) continue;

      const dur = Number(r.duration) || 0;
      if (dur > 0 && dur < 45) continue;

      const images = Array.isArray(r.image) ? r.image : [];
      const artwork =
        images.find((im) => im.quality === '500x500')?.link ??
        images[images.length - 1]?.link;

      tracks.push({
        id: `saavn-${r.id}`,
        title: decodeHtmlEntities(r.name) || "Noma'lum qo'shiq",
        artist: decodeHtmlEntities(r.primaryArtists || '') || "Noma'lum ijrochi",
        duration: dur,
        artwork,
        streamUrl: `/api/music/stream?url=${encodeURIComponent(bestAudio.link)}`,
        provider: 'jiosaavn' as const,
        isFullTrack: true,
      });
    }
    return tracks;
  } catch {
    return [];
  }
}

async function searchAudius(query: string): Promise<SearchTrackItem[]> {
  try {
    const host = await getAudiusHost();
    const url = `${host}/v1/tracks/search?query=${encodeURIComponent(query)}&limit=10`;
    const resp = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!resp.ok) return [];
    const data = (await resp.json()) as {
      data?: Array<{
        id?: string;
        title?: string;
        duration?: number;
        is_streamable?: boolean;
        user?: { name?: string };
        artwork?: { '150x150'?: string; '480x480'?: string };
      }>;
    };
    if (!Array.isArray(data.data)) return [];
    return data.data
      .filter(
        (r) =>
          r.id &&
          r.title &&
          r.is_streamable !== false &&
          (typeof r.duration !== 'number' || r.duration >= 45),
      )
      .map((r) => {
        const directStream = `${host}/v1/tracks/${encodeURIComponent(r.id!)}/stream`;
        return {
          id: `audius-${r.id}`,
          title: r.title || "Noma'lum qo'shiq",
          artist: r.user?.name || 'Audius ijrochisi',
          duration: typeof r.duration === 'number' ? r.duration : 0,
          artwork: r.artwork?.['480x480'] || r.artwork?.['150x150'],
          streamUrl: `/api/music/stream?url=${encodeURIComponent(directStream)}`,
          provider: 'audius' as const,
          isFullTrack: true,
        };
      });
  } catch {
    return [];
  }
}

const CYRILLIC_TO_LATIN: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z',
  и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r',
  с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sh',
  ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya', ў: 'o', қ: 'q', ғ: 'g', ҳ: 'h',
};

function normalizeSearchText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[ʻʼ’'`´]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function transliterateToLatin(input: string): string {
  let out = '';
  for (const ch of input) {
    out += CYRILLIC_TO_LATIN[ch] ?? ch;
  }
  return out;
}

function hasWholePhrase(haystack: string, needle: string): boolean {
  if (!haystack || !needle) return false;
  return ` ${haystack} `.includes(` ${needle} `);
}

function scoreTrackRelevance(item: SearchTrackItem, rawQuery: string): number {
  const qNorm = normalizeSearchText(rawQuery);
  const qLat = transliterateToLatin(qNorm);
  const titleNorm = normalizeSearchText(item.title);
  const artistNorm = normalizeSearchText(item.artist);
  const combinedNorm = `${titleNorm} ${artistNorm}`.trim();
  const combinedLat = transliterateToLatin(combinedNorm);
  const titleLat = transliterateToLatin(titleNorm);
  const artistLat = transliterateToLatin(artistNorm);

  let score = 0;

  if (artistNorm === qNorm || artistLat === qLat) {
    score += 165;
  } else if (hasWholePhrase(artistNorm, qNorm) || hasWholePhrase(artistLat, qLat)) {
    score += 125;
  }

  if (titleNorm === qNorm || titleLat === qLat) {
    score += 115;
  } else if (hasWholePhrase(titleNorm, qNorm) || hasWholePhrase(titleLat, qLat)) {
    score += 80;
  }

  const tokens = qLat.split(' ').filter((tok) => tok.length >= 2);
  if (tokens.length > 0) {
    let matched = 0;
    for (const tok of tokens) {
      if (hasWholePhrase(combinedNorm, tok) || hasWholePhrase(combinedLat, tok)) {
        matched += 1;
      } else if (tok.length >= 4 && (combinedNorm.includes(tok) || combinedLat.includes(tok))) {
        matched += 0.5;
      }
    }
    const ratio = matched / tokens.length;
    score += Math.round(ratio * 60);
    if (ratio >= 1) score += 20;
  }

  // Prefer official global/regional catalog metadata while boosting genuine full-length matches
  if (item.provider === 'itunes') score += 24;
  else if (item.provider === 'deezer') score += 16;

  if (item.isFullTrack && score >= 140) {
    score += 32;
  } else if (item.isFullTrack && score >= 95) {
    score += 14;
  }

  return score;
}

function rankAndDedupeTracks(
  items: SearchTrackItem[],
  rawQuery: string,
): SearchTrackItem[] {
  const scored = items.map((item, idx) => ({
    item,
    idx,
    score: scoreTrackRelevance(item, rawQuery),
  }));

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.item.isFullTrack !== b.item.isFullTrack) {
      return a.item.isFullTrack ? -1 : 1;
    }
    return a.idx - b.idx;
  });

  const seen = new Set<string>();
  const out: SearchTrackItem[] = [];
  for (const entry of scored) {
    const normTitle = normalizeSearchText(entry.item.title).replace(/\b(feat|ft)\b.*/i, '').trim();
    const normArtist = normalizeSearchText(entry.item.artist).split(' ').slice(0, 3).join(' ');
    const key = `${normTitle}::${normArtist}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(entry.item);
    if (out.length >= 24) break;
  }
  return out;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/music/search', async (req: Request, res: Response) => {
    const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const rawLang = typeof req.query.lang === 'string' ? req.query.lang.trim().toLowerCase() : 'uz';
    if (!rawQuery || rawQuery.length > 120) {
      res.status(400).json({ error: "Qidiruv so'rovi noto'g'ri.", tracks: [] });
      return;
    }

    const [itunesTracks, deezerTracks, jiosaavnTracks, audiusTracks] = await Promise.all([
      searchItunes(rawQuery, rawLang),
      searchDeezer(rawQuery, rawLang),
      searchJioSaavn(rawQuery),
      searchAudius(rawQuery),
    ]);

    const tracks = rankAndDedupeTracks(
      [...itunesTracks, ...deezerTracks, ...jiosaavnTracks, ...audiusTracks],
      rawQuery,
    );

    res.json({ tracks });
  });

  const INSTRUMENTAL_OR_NO_VOCALS_RE =
    /\b(instrumental|karaoke|piano\s+cover|guitar\s+cover|violin\s+cover|cello\s+cover|lofi\s+beat|type\s+beat|backing\s+track|minus\s+one|minusovka)\b/i;

  const ALTERED_VERSION_RE =
    /\b(remix|bootleg|flip|mashup|megamix|slowed|sped\s*up|speed\s*up|nightcore|chopped|slopped|8d\s+audio|bass\s+boosted|reverb|extended\s+mix|club\s+mix|dj\s+mix|live\s+at|live\s+from|acoustic\s+cover|japanese\s+version|russian\s+version|uzbek\s+version|cover\s+of|the\s+voice\s+performance|official\s+(music\s+)?video|parody|tribute)\b/i;

  const GENERIC_ARTIST_SET = new Set([
    '',
    'nomalum ijrochi',
    'unknown artist',
    'audius ijrochisi',
    'various artists',
  ]);

  const STOP_ARTIST_TOKENS = new Set(['the', 'and', 'feat', 'ft', 'featuring', 'with', 'x', 'vs']);

  function cleanLyricsQueryPart(value: string): string {
    return value
      .replace(
        /\s*[\(\[][^)\]]*(feat\.|ft\.|featuring|remaster(?:ed)?|album\s+version|radio\s+edit|explicit|clean|bonus\s+track)[^)\]]*[\)\]]/gi,
        '',
      )
      .replace(/\s+(?:feat\.?|ft\.?|featuring)\s+.+$/i, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function toComparableText(value: string): string {
    return transliterateToLatin(normalizeSearchText(cleanLyricsQueryPart(value)));
  }

  function splitMeaningfulTokens(comparable: string, skipStopWords = false): string[] {
    const raw = comparable.split(' ').filter(Boolean);
    const filtered = raw.filter(
      (tok) => tok.length >= 2 && (!skipStopWords || !STOP_ARTIST_TOKENS.has(tok)),
    );
    return filtered.length > 0 ? filtered : raw;
  }

  function scoreTitleMatch(reqTitle: string, candTitle: string): number | null {
    const reqComp = toComparableText(reqTitle);
    const candComp = toComparableText(candTitle);
    if (!reqComp || !candComp) return null;
    if (reqComp === candComp) return 100;

    const reqTokens = splitMeaningfulTokens(reqComp);
    const candTokens = splitMeaningfulTokens(candComp);
    if (reqTokens.length === 0 || candTokens.length === 0) return null;

    const candSet = new Set(candTokens);
    const reqSet = new Set(reqTokens);
    const reqMatched = reqTokens.filter((t) => candSet.has(t)).length;
    const candMatched = candTokens.filter((t) => reqSet.has(t)).length;

    const reqRatio = reqMatched / reqTokens.length;
    const candRatio = candMatched / candTokens.length;

    if (reqRatio >= 0.8 && candRatio >= 0.7) {
      return Math.round((reqRatio * 0.6 + candRatio * 0.4) * 90);
    }
    return null;
  }

  function extractPrimaryArtist(artist: string): string {
    const firstPart = artist.split(/\s*(?:,|&|;|\/|\bfeat\.?\b|\bft\.?\b|\bfeaturing\b|\bx\b|\bvs\.?\b)\s*/i)[0] || artist;
    return toComparableText(firstPart);
  }

  function scoreArtistMatch(reqArtist: string, candArtist: string): number | null {
    const reqComp = toComparableText(reqArtist);
    if (GENERIC_ARTIST_SET.has(reqComp)) {
      return null;
    }
    const candComp = toComparableText(candArtist);
    if (!candComp) return null;
    if (reqComp === candComp) return 100;

    const reqPrimary = extractPrimaryArtist(reqArtist);
    const candPrimary = extractPrimaryArtist(candArtist);
    if (reqPrimary && candPrimary && (reqPrimary === candPrimary || hasWholePhrase(candComp, reqPrimary) || hasWholePhrase(reqComp, candPrimary))) {
      return 92;
    }

    const reqTokens = splitMeaningfulTokens(reqComp, true);
    const candTokens = splitMeaningfulTokens(candComp, true);
    if (reqTokens.length === 0 || candTokens.length === 0) return null;

    const candSet = new Set(candTokens);
    const matched = reqTokens.filter((t) => candSet.has(t)).length;
    const ratio = matched / reqTokens.length;
    if (ratio >= 0.65) {
      return Math.round(ratio * 85);
    }
    return null;
  }

  function parseLrcLines(lrc: string): Array<{ time: number; text: string }> {
    const result: Array<{ time: number; text: string }> = [];
    const lines = lrc.split(/\r?\n/);
    const timeTagRegex = /\[(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?\]/g;
    for (const raw of lines) {
      const text = raw.replace(timeTagRegex, '').trim();
      if (!text) continue;
      timeTagRegex.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = timeTagRegex.exec(raw)) !== null) {
        const mins = Number(match[1]);
        const secs = Number(match[2]);
        const fracRaw = match[3] || '0';
        const frac = Number(fracRaw) / Math.pow(10, fracRaw.length);
        const time = mins * 60 + secs + frac;
        if (Number.isFinite(time)) {
          result.push({ time, text });
        }
      }
    }
    result.sort((a, b) => a.time - b.time);
    return result;
  }

  app.get('/api/music/lyrics', async (req: Request, res: Response) => {
    const rawTitle = typeof req.query.title === 'string' ? req.query.title.trim() : '';
    const rawArtist = typeof req.query.artist === 'string' ? req.query.artist.trim() : '';
    const rawDuration = typeof req.query.duration === 'string' ? Number(req.query.duration) : 0;
    const requestedDuration =
      Number.isFinite(rawDuration) && rawDuration > 0 && rawDuration < 3600 ? rawDuration : 0;

    if (!rawTitle || rawTitle.length > 140) {
      res.status(400).json({ syncedLines: [], plainLines: [], matchedDuration: null });
      return;
    }

    const combinedRaw = `${rawTitle} ${rawArtist}`;
    if (INSTRUMENTAL_OR_NO_VOCALS_RE.test(combinedRaw)) {
      res.json({ syncedLines: [], plainLines: [], matchedDuration: null });
      return;
    }

    const isAlteredRequest = ALTERED_VERSION_RE.test(combinedRaw);
    const title = cleanLyricsQueryPart(rawTitle);
    const artist = cleanLyricsQueryPart(rawArtist);
    const hasReliableArtist = !GENERIC_ARTIST_SET.has(toComparableText(artist));

    try {
      interface LrcRecord {
        id?: number;
        trackName?: string;
        artistName?: string;
        duration?: number;
        instrumental?: boolean;
        syncedLyrics?: string | null;
        plainLyrics?: string | null;
      }

      const headers = { 'User-Agent': 'KoinotSadosi/1.0 (https://lrclib.net)' };
      const candidates: LrcRecord[] = [];
      const seenIds = new Set<string>();

      const pushCandidate = (item: LrcRecord | null | undefined) => {
        if (!item || item.instrumental) return;
        const key = item.id ? String(item.id) : `${item.trackName ?? ''}::${item.artistName ?? ''}::${item.duration ?? 0}`;
        if (seenIds.has(key)) return;
        seenIds.add(key);
        candidates.push(item);
      };

      const fetchTasks: Array<Promise<void>> = [];

      if (title && hasReliableArtist) {
        const durQuery = requestedDuration > 45 ? `&duration=${Math.round(requestedDuration)}` : '';
        const getUrl = `https://lrclib.net/api/get?track_name=${encodeURIComponent(title)}&artist_name=${encodeURIComponent(artist)}${durQuery}`;
        fetchTasks.push(
          fetch(getUrl, { headers, signal: AbortSignal.timeout(4500) })
            .then(async (resp) => {
              if (resp.ok) {
                pushCandidate((await resp.json()) as LrcRecord);
              }
            })
            .catch(() => {}),
        );

        const searchUrl = `https://lrclib.net/api/search?track_name=${encodeURIComponent(title)}&artist_name=${encodeURIComponent(artist)}`;
        fetchTasks.push(
          fetch(searchUrl, { headers, signal: AbortSignal.timeout(4500) })
            .then(async (resp) => {
              if (resp.ok) {
                const list = (await resp.json()) as LrcRecord[];
                if (Array.isArray(list)) {
                  for (const item of list.slice(0, 15)) pushCandidate(item);
                }
              }
            })
            .catch(() => {}),
        );
      } else if (title && requestedDuration > 45) {
        // Without a known artist (e.g. local uploaded file), only search by exact track_name and enforce strict duration + exact title check
        const searchUrl = `https://lrclib.net/api/search?track_name=${encodeURIComponent(title)}`;
        fetchTasks.push(
          fetch(searchUrl, { headers, signal: AbortSignal.timeout(4500) })
            .then(async (resp) => {
              if (resp.ok) {
                const list = (await resp.json()) as LrcRecord[];
                if (Array.isArray(list)) {
                  for (const item of list.slice(0, 12)) pushCandidate(item);
                }
              }
            })
            .catch(() => {}),
        );
      }

      await Promise.all(fetchTasks);

      let bestRecord: LrcRecord | null = null;
      let bestSyncedLines: Array<{ time: number; text: string }> = [];
      let bestScore = -1;

      for (const cand of candidates) {
        if (cand.instrumental || !cand.syncedLyrics) continue;
        const candTitle = cand.trackName ?? '';
        const candArtist = cand.artistName ?? '';
        const candCombined = `${candTitle} ${candArtist}`;
        if (INSTRUMENTAL_OR_NO_VOCALS_RE.test(candCombined)) continue;

        const isAlteredCand = ALTERED_VERSION_RE.test(candCombined);
        // Never serve original studio LRC for a remix/slowed/sped-up/cover track, and vice versa
        if (isAlteredRequest !== isAlteredCand) continue;

        const titleScore = scoreTitleMatch(rawTitle, candTitle);
        if (titleScore === null) continue;

        let artistScore = 0;
        if (hasReliableArtist) {
          const matchedArtist = scoreArtistMatch(rawArtist, candArtist);
          if (matchedArtist === null) continue;
          artistScore = matchedArtist;
        } else {
          // Strict guard when artist is missing: require exact title match AND tight duration match
          if (titleScore < 100) continue;
          if (
            typeof cand.duration !== 'number' ||
            cand.duration <= 45 ||
            Math.abs(cand.duration - requestedDuration) > 4
          ) {
            continue;
          }
          artistScore = 40;
        }

        const candDur = typeof cand.duration === 'number' && Number.isFinite(cand.duration) ? cand.duration : 0;
        let durationBonus = 0;
        if (requestedDuration > 45 && candDur > 0) {
          const durDiff = Math.abs(candDur - requestedDuration);
          const maxAllowedDiff = isAlteredRequest ? 4 : 8;
          if (durDiff > maxAllowedDiff) continue;
          durationBonus = Math.max(0, 48 - durDiff * 6);
        } else if (isAlteredRequest) {
          // For preview-length altered tracks without full duration, we cannot verify altered tempo timing
          continue;
        }

        const parsedLines = parseLrcLines(cand.syncedLyrics);
        if (parsedLines.length < 3) continue;

        const totalScore = titleScore + artistScore + durationBonus;
        if (totalScore > bestScore) {
          bestScore = totalScore;
          bestRecord = cand;
          bestSyncedLines = parsedLines;
        }
      }

      if (!bestRecord || bestSyncedLines.length === 0) {
        res.json({ syncedLines: [], plainLines: [], matchedDuration: null });
        return;
      }

      const plainLines = bestRecord.plainLyrics
        ? bestRecord.plainLyrics
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter(Boolean)
        : [];

      res.json({
        syncedLines: bestSyncedLines,
        plainLines,
        matchedDuration:
          typeof bestRecord.duration === 'number' && Number.isFinite(bestRecord.duration)
            ? bestRecord.duration
            : null,
        matchedTitle: bestRecord.trackName ?? null,
        matchedArtist: bestRecord.artistName ?? null,
      });
    } catch {
      res.json({ syncedLines: [], plainLines: [], matchedDuration: null });
    }
  });

  interface AlignCacheEntry {
    aligned: boolean;
    offsetSeconds: number | null;
    matchedLineIndex?: number;
    clipTimeSeconds?: number;
    confidence: number;
  }

  const alignmentCache = new Map<string, AlignCacheEntry>();
  const inFlightAlignments = new Map<string, Promise<AlignCacheEntry>>();

  function resolveUpstreamAudioUrl(streamUrl: string): URL | null {
    const trimmed = streamUrl.trim();
    if (!trimmed) return null;
    let candidate = trimmed;
    if (trimmed.startsWith('/api/music/stream')) {
      try {
        const local = new URL(trimmed, 'http://localhost');
        candidate = local.searchParams.get('url') || '';
      } catch {
        return null;
      }
    }
    return isAllowedAudioStreamUrl(candidate);
  }

  function detectAudioMimeType(contentType: string | null, urlPath: string): string {
    const ct = (contentType || '').split(';')[0].trim().toLowerCase();
    if (ct === 'audio/x-m4a' || ct === 'audio/m4a' || ct === 'audio/mp4') return 'audio/mp4';
    if (ct === 'audio/mpeg' || ct === 'audio/mp3') return 'audio/mpeg';
    if (ct === 'audio/wav' || ct === 'audio/x-wav') return 'audio/wav';
    if (ct === 'audio/ogg') return 'audio/ogg';
    if (/\.m4a($|\?)/i.test(urlPath) || /\.mp4($|\?)/i.test(urlPath)) return 'audio/mp4';
    return 'audio/mpeg';
  }

  app.post('/api/music/lyrics/align', async (req: Request, res: Response) => {
    if (!ai) {
      res.json({
        aligned: false,
        offsetSeconds: null,
        confidence: 0,
        reason: 'unavailable',
      });
      return;
    }

    const body = req.body as {
      streamUrl?: unknown;
      title?: unknown;
      artist?: unknown;
      syncedLines?: Array<{ time?: unknown; text?: unknown }>;
    };

    if (typeof body?.streamUrl !== 'string' || !Array.isArray(body?.syncedLines)) {
      res.status(400).json({ error: "Noto'g'ri so'rov ma'lumotlari." });
      return;
    }

    const upstreamUrl = resolveUpstreamAudioUrl(body.streamUrl);
    if (!upstreamUrl) {
      res.status(400).json({ error: 'Audio manbasi ruxsat etilmagan.' });
      return;
    }

    const validLines = body.syncedLines
      .slice(0, 400)
      .map((line) => ({
        time: typeof line.time === 'number' && Number.isFinite(line.time) ? line.time : -1,
        text: typeof line.text === 'string' ? line.text.trim() : '',
      }))
      .filter((line) => line.time >= 0 && line.text.length > 0);

    if (validLines.length === 0) {
      res.status(400).json({ error: "Sinxron matn satrlari topilmadi." });
      return;
    }

    const cacheKey = `${upstreamUrl.toString()}::${validLines[0].text}::${validLines.length}`;
    const cached = alignmentCache.get(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '';
    const artist = typeof body.artist === 'string' ? body.artist.trim().slice(0, 120) : '';

    try {
      let pending = inFlightAlignments.get(cacheKey);
      if (!pending) {
        pending = (async () => {
          const upstream = await fetch(upstreamUrl.toString(), {
            headers: { 'User-Agent': 'KoinotSadosi/1.0' },
            redirect: 'follow',
            signal: AbortSignal.timeout(12000),
          });
          if (!upstream.ok) {
            throw new Error(`Audio yuklab bo'lmadi (${upstream.status})`);
          }
          if (upstream.url) {
            const finalUrl = new URL(upstream.url);
            if (isPrivateOrLocalHostname(finalUrl.hostname)) {
              throw new Error("Taqiqlangan manzilga yo'naltirildi.");
            }
          }

          const arrBuf = await upstream.arrayBuffer();
          if (arrBuf.byteLength === 0 || arrBuf.byteLength > 6 * 1024 * 1024) {
            throw new Error("Audio hajmi mos emas.");
          }

          const mimeType = detectAudioMimeType(
            upstream.headers.get('content-type'),
            upstreamUrl.pathname,
          );
          const numberedLines = validLines
            .map((line, i) => `[${i}] (${line.time.toFixed(2)}s) ${line.text}`)
            .join('\n');

          const response = await ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType,
                    data: Buffer.from(arrBuf).toString('base64'),
                  },
                },
                {
                  text:
                    `Track: "${title}" by "${artist}".\n` +
                    `This is a short audio preview clip (about 30 seconds long, clip timeline starts at 0.0s).\n` +
                    `First, verify carefully whether the actual sung vocals in this clip genuinely sing the words in the LRC list below. If the clip is instrumental, a different song, a different language, or does not clearly sing the lines below, set vocalsMatchLyrics=false and confidence=0.\n` +
                    `If vocals clearly match, notice that choruses can repeat in a song, so verify the sequence of consecutive lines you hear in this clip against the numbered LRC lines.\n` +
                    `Return TWO anchor lines from this clip to double-check timing accuracy:\n` +
                    `- vocalsMatchLyrics: boolean (true ONLY if the actual sung words match the LRC lines)\n` +
                    `- firstLineIndex: exact 0-based index of the first clearly sung LRC line near the start of the vocals in this clip\n` +
                    `- firstClipTimeSeconds: exact second inside THIS audio clip (0.0 to 28.0) when firstLineIndex begins\n` +
                    `- secondLineIndex: exact 0-based index of a later clearly sung LRC line in this clip (at least 2 lines after firstLineIndex, or -1 if unavailable)\n` +
                    `- secondClipTimeSeconds: exact second inside THIS audio clip (0.0 to 30.0) when secondLineIndex begins (or -1 if unavailable)\n` +
                    `- confidence: 0.0 to 1.0 (be strict; below 0.75 if unsure)\n\n` +
                    `Full-song LRC lines:\n${numberedLines}`,
                },
              ],
            },
            config: {
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  vocalsMatchLyrics: {
                    type: Type.BOOLEAN,
                    description: 'True only if the sung vocals genuinely match lines from the LRC list.',
                  },
                  firstLineIndex: {
                    type: Type.INTEGER,
                    description: 'Exact 0-based index of the first matched lyric line.',
                  },
                  firstClipTimeSeconds: {
                    type: Type.NUMBER,
                    description: 'Seconds from start of this clip when firstLineIndex begins.',
                  },
                  secondLineIndex: {
                    type: Type.INTEGER,
                    description: 'Exact 0-based index of a later matched lyric line, or -1.',
                  },
                  secondClipTimeSeconds: {
                    type: Type.NUMBER,
                    description: 'Seconds from start of this clip when secondLineIndex begins, or -1.',
                  },
                  confidence: {
                    type: Type.NUMBER,
                    description: 'Strict confidence score from 0.0 to 1.0.',
                  },
                },
                required: [
                  'vocalsMatchLyrics',
                  'firstLineIndex',
                  'firstClipTimeSeconds',
                  'secondLineIndex',
                  'secondClipTimeSeconds',
                  'confidence',
                ],
              },
            },
          });

          const rawText = (response.text ?? '').trim();
          const parsed = JSON.parse(rawText) as {
            vocalsMatchLyrics?: boolean;
            firstLineIndex?: number;
            firstClipTimeSeconds?: number;
            secondLineIndex?: number;
            secondClipTimeSeconds?: number;
            confidence?: number;
          };

          const confidence =
            typeof parsed.confidence === 'number' && Number.isFinite(parsed.confidence)
              ? Math.max(0, Math.min(1, parsed.confidence))
              : 0;

          const rejectResult = (): AlignCacheEntry => ({
            aligned: false,
            offsetSeconds: null,
            confidence: Number(confidence.toFixed(2)),
          });

          if (!parsed.vocalsMatchLyrics || confidence < 0.72) {
            const rejected = rejectResult();
            alignmentCache.set(cacheKey, rejected);
            return rejected;
          }

          const idx1 =
            typeof parsed.firstLineIndex === 'number' && Number.isFinite(parsed.firstLineIndex)
              ? Math.round(parsed.firstLineIndex)
              : -1;
          const clip1 =
            typeof parsed.firstClipTimeSeconds === 'number' && Number.isFinite(parsed.firstClipTimeSeconds)
              ? parsed.firstClipTimeSeconds
              : -1;

          if (idx1 < 0 || idx1 >= validLines.length || clip1 < 0 || clip1 > 29) {
            const rejected = rejectResult();
            alignmentCache.set(cacheKey, rejected);
            return rejected;
          }

          const offset1 = validLines[idx1].time - clip1;
          let finalOffset = offset1;

          const idx2 =
            typeof parsed.secondLineIndex === 'number' && Number.isFinite(parsed.secondLineIndex)
              ? Math.round(parsed.secondLineIndex)
              : -1;
          const clip2 =
            typeof parsed.secondClipTimeSeconds === 'number' && Number.isFinite(parsed.secondClipTimeSeconds)
              ? parsed.secondClipTimeSeconds
              : -1;

          if (idx2 > idx1 && idx2 < validLines.length && clip2 > clip1 && clip2 <= 30) {
            const offset2 = validLines[idx2].time - clip2;
            // Cross-check both anchor points: if they disagree by > 2.8s, reject rather than showing drifted lyrics
            if (Math.abs(offset1 - offset2) > 2.8) {
              const rejected = rejectResult();
              alignmentCache.set(cacheKey, rejected);
              return rejected;
            }
            finalOffset = (offset1 + offset2) / 2;
          }

          const result: AlignCacheEntry = {
            aligned: true,
            offsetSeconds: Math.max(-3, Number(finalOffset.toFixed(2))),
            matchedLineIndex: idx1,
            clipTimeSeconds: Number(clip1.toFixed(2)),
            confidence: Number(confidence.toFixed(2)),
          };

          if (alignmentCache.size >= 200) {
            const oldestKey = alignmentCache.keys().next().value;
            if (oldestKey) alignmentCache.delete(oldestKey);
          }
          alignmentCache.set(cacheKey, result);
          return result;
        })();

        inFlightAlignments.set(cacheKey, pending);
      }

      const aligned = await pending;
      res.json(aligned);
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : "Matnni avtomatik moslab bo'lmadi.";
      const friendlyMsg =
        /API_KEY_INVALID|PERMISSION_DENIED/i.test(rawMsg)
          ? "Gemini API kaliti yaroqsiz. Settings > Secrets bo'limidan tekshiring."
          : rawMsg;
      res.status(502).json({ error: friendlyMsg });
    } finally {
      inFlightAlignments.delete(cacheKey);
    }
  });

  async function handleProxiedAudioRequest(
    req: Request,
    res: Response,
    parsed: URL,
    allowBroadMedia: boolean,
  ): Promise<void> {
    const isSafeInitial = await isSafePublicHostname(parsed.hostname);
    if (!isSafeInitial) {
      res.status(403).json({ error: "Audio manbasi ruxsat etilmagan." });
      return;
    }

    const upstreamController = new AbortController();
    const connectTimer = setTimeout(() => upstreamController.abort(), 18000);
    const wantsDownload = req.query.download === '1' || req.query.download === 'true';
    const requestedFilename =
      typeof req.query.filename === 'string' ? req.query.filename.trim() : '';

    try {
      const headers: Record<string, string> = {
        'User-Agent': 'SamoVibe/1.0 (AudioStream)',
      };
      if (!wantsDownload && typeof req.headers.range === 'string') {
        headers.Range = req.headers.range;
      }

      const upstream = await fetch(parsed.toString(), {
        headers,
        redirect: 'follow',
        signal: upstreamController.signal,
      });
      clearTimeout(connectTimer);

      if (!upstream.ok && upstream.status !== 206) {
        res.status(upstream.status).end();
        return;
      }

      // Verify final redirected destination resolves strictly to a public IP
      const finalUrl = upstream.url ? new URL(upstream.url) : parsed;
      if (finalUrl.protocol !== 'https:' && finalUrl.protocol !== 'http:') {
        res.status(403).end();
        return;
      }
      const isSafeFinal = await isSafePublicHostname(finalUrl.hostname);
      if (!isSafeFinal) {
        res.status(403).end();
        return;
      }

      const rawContentType = (upstream.headers.get('content-type') || '').toLowerCase();
      const baseContentType = rawContentType.split(';')[0].trim();
      const hasAudioExtension = /\.(mp3|m4a|wav|ogg|oga|flac|aac|opus|webm|mp4|mov|3gp|mpeg|mpga|aiff|caf)$/i.test(
        finalUrl.pathname,
      );
      const isValidMedia =
        baseContentType.startsWith('audio/') ||
        baseContentType.includes('octet-stream') ||
        baseContentType === 'application/ogg' ||
        baseContentType === 'video/mp4' ||
        baseContentType === 'video/webm' ||
        baseContentType === 'video/ogg' ||
        baseContentType === 'video/quicktime' ||
        (allowBroadMedia && (!baseContentType || hasAudioExtension));

      if (!isValidMedia) {
        res.status(415).json({ error: "Noto'g'ri audio formati." });
        return;
      }

      const finalContentType =
        baseContentType && !baseContentType.includes('octet-stream')
          ? rawContentType
          : detectAudioMimeType(baseContentType, finalUrl.pathname);

      res.status(upstream.status);
      res.setHeader('Content-Type', finalContentType);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', wantsDownload ? 'no-store' : 'public, max-age=3600');

      if (wantsDownload) {
        const ext = inferAudioExtension(finalContentType, finalUrl.pathname);
        res.setHeader('Content-Disposition', buildContentDisposition(requestedFilename, ext));
      }

      const contentLength = upstream.headers.get('content-length');
      if (contentLength) res.setHeader('Content-Length', contentLength);
      const contentRange = upstream.headers.get('content-range');
      if (contentRange) res.setHeader('Content-Range', contentRange);

      if (!upstream.body) {
        res.end();
        return;
      }

      const nodeStream = Readable.fromWeb(
        upstream.body as unknown as import('node:stream/web').ReadableStream,
      );
      res.on('close', () => {
        if (!res.writableEnded) {
          upstreamController.abort();
          nodeStream.destroy();
        }
      });
      nodeStream.on('error', () => {
        if (!res.headersSent) res.status(502);
        res.end();
      });
      nodeStream.pipe(res);
    } catch {
      clearTimeout(connectTimer);
      if (!res.headersSent) {
        res.status(502).json({ error: "Audio oqimini yuklab bo'lmadi." });
      }
    }
  }

  app.get('/api/music/stream', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    const parsed = isAllowedAudioStreamUrl(rawUrl);
    if (!parsed) {
      res.status(400).json({ error: "Audio manbasi ruxsat etilmagan." });
      return;
    }
    await handleProxiedAudioRequest(req, res, parsed, false);
  });

  app.get('/api/music/proxy-url', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    const parsed = normalizeExternalAudioUrl(rawUrl);
    if (!parsed) {
      res.status(400).json({ error: "Audio havolasi noto'g'ri yoki ruxsat etilmagan." });
      return;
    }
    await handleProxiedAudioRequest(req, res, parsed, true);
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: false,
        hmr: false,
        watch: process.env.DISABLE_HMR === 'true' ? null : undefined,
      },
      appType: 'spa',
    });

    const NOOP_VITE_CLIENT = `
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export class ErrorOverlay extends HTMLElement {}
`.trim();

    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(NOOP_VITE_CLIENT);
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Koinot Sadosi server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
