// Song lyrics from LRCLIB (https://lrclib.net): free, no account needed, and many songs include
// timestamps for every line, which is what karaoke mode uses.
const USER_AGENT = 'Sonora (Discord music bot; https://github.com/krishkavin7512/Sonora)';
const cache = new Map();
const CACHE_SIZE = 200;

/** "Uyire Un Uyirena (From "Zero")" -> "Uyire Un Uyirena"; drops (feat. ...), (Remastered), (Lyrics) and so on. */
export function cleanTitle(title) {
  return String(title ?? '')
    .replace(/\s*[([](?:feat\.?|ft\.?|with |from |official|lyrics?|audio|video|visuali[sz]er|remaster|live|explicit|prod\.?)[^)\]]*[)\]]/gi, '')
    .replace(/\s+-\s+(?:\d{4}\s+)?(?:remaster(?:ed)?|live|radio edit|single version|from ).*$/i, '')
    .trim();
}

/** "Nivas K. Prasanna & Anirudh Ravichander" -> "Nivas K. Prasanna" */
export function mainArtist(artist) {
  return String(artist ?? '').split(/,|&| x | feat\.? | ft\.? | and /i)[0].trim();
}

/** "[00:13.13]First line" -> [{ t: 13.13, text: "First line" }], sorted by time. */
export function parseSynced(lrc) {
  const lines = [];
  for (const raw of String(lrc).split(/\r?\n/)) {
    const stamps = [...raw.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
    const text = raw.replace(/\[[^\]]*\]/g, '').trim();
    for (const s of stamps) lines.push({ t: Number(s[1]) * 60 + Number(s[2]), text });
  }
  return lines.sort((a, b) => a.t - b.t);
}

async function lrclib(pathAndQuery) {
  const res = await fetch(`https://lrclib.net/api/${pathAndQuery}`, {
    headers: { 'user-agent': USER_AGENT },
    signal: AbortSignal.timeout(8_000),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`the lyrics site didn't answer (HTTP ${res.status})`);
  return res.json();
}

/**
 * Finds lyrics for a track. Returns { plain, synced, instrumental, title, artist } or null if none exist.
 * `synced` is a list of timed lines, or null when the song only has plain lyrics.
 */
export async function findLyrics(track) {
  const key = track.url ?? `${track.title}|${track.uploader}`;
  if (cache.has(key)) return cache.get(key);

  const title = cleanTitle(track.title) || track.title;
  const artist = mainArtist(track.uploader);
  const close = (x) => track.duration && Math.abs(x.duration - track.duration) <= 3;
  const hasWords = (x) => Boolean(x?.plainLyrics || x?.syncedLyrics);
  let hit = null;

  // 1. Exact lookup (title + artist + length).
  let exact = null;
  if (artist && track.duration) {
    const q = new URLSearchParams({ track_name: title, artist_name: artist, duration: String(Math.round(track.duration)) });
    exact = await lrclib(`get?${q}`);
    if (hasWords(exact)) hit = exact;
  }
  // 2. Search by title + artist, preferring the right length and timed lyrics.
  if (!hit) {
    const q = new URLSearchParams({ track_name: title, ...(artist ? { artist_name: artist } : {}) });
    const list = ((await lrclib(`search?${q}`)) ?? []).filter((x) => x.plainLyrics || x.syncedLyrics);
    hit =
      list.find((x) => close(x) && x.syncedLyrics) ?? list.find(close) ?? list.find((x) => x.syncedLyrics) ?? list[0] ?? null;
  }
  // 3. Loose search on everything we know.
  if (!hit) {
    const list = ((await lrclib(`search?q=${encodeURIComponent(`${title} ${artist}`.trim())}`)) ?? []).filter(
      (x) => x.plainLyrics || x.syncedLyrics,
    );
    hit = list.find((x) => close(x) && x.syncedLyrics) ?? list.find((x) => x.syncedLyrics) ?? list[0] ?? null;
  }
  // Some entries are wrongly marked "instrumental"; only trust that when no version with words exists.
  if (!hit && exact?.instrumental) hit = exact;

  const result = hit
    ? {
        plain: hit.plainLyrics ?? null,
        synced: hit.syncedLyrics ? parseSynced(hit.syncedLyrics) : null,
        instrumental: Boolean(hit.instrumental),
        title: hit.trackName ?? title,
        artist: hit.artistName ?? artist,
      }
    : null;
  cache.set(key, result);
  if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value);
  return result;
}
