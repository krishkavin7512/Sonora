// Finding and streaming music.
// YouTube Music's own (unofficial) API does searching, suggestions, song info and "similar songs";
// Spotify links are read from Spotify's embed pages; yt-dlp downloads the audio; FFmpeg turns it into Opus.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ffmpegPath from 'ffmpeg-static';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const YTDLP = path.join(ROOT, 'bin', process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp');

// YouTube needs a JavaScript runtime to decode its player; reuse the Node that runs this bot.
const BASE_ARGS = [
  '--ignore-config',
  '--no-warnings',
  '--js-runtimes', `node:${process.execPath}`,
  '--ffmpeg-location', ffmpegPath,
];

const MAX_PLAYLIST = 100;

function lastErrorLine(stderr) {
  const lines = stderr.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const err = [...lines].reverse().find((l) => l.startsWith('ERROR')) ?? lines.at(-1) ?? 'unknown error';
  return err.replace(/^ERROR:\s*/, '').replace(/^\[[^\]]+\]\s*[\w-]+:\s*/, '').slice(0, 300);
}

function runJson(args, timeoutMs = 45_000) {
  return new Promise((resolve, reject) => {
    const child = spawn(YTDLP, [...BASE_ARGS, ...args], { windowsHide: true });
    let out = '';
    let err = '';
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error('YouTube took too long to answer. Try again.'));
    }, timeoutMs);
    child.stdout.setEncoding('utf8').on('data', (d) => (out += d));
    child.stderr.setEncoding('utf8').on('data', (d) => (err += d));
    child.on('error', (e) => {
      clearTimeout(timer);
      reject(new Error(`Could not start yt-dlp (${e.message}).`));
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code !== 0) return reject(new Error(lastErrorLine(err)));
      try {
        resolve(JSON.parse(out));
      } catch {
        reject(new Error('Got an unreadable answer from yt-dlp.'));
      }
    });
  });
}

/** The 11-character YouTube video id in a youtube.com / youtu.be / music.youtube.com link, or null. */
export function youtubeVideoId(url) {
  try {
    const u = new URL(url);
    if (/(^|\.)youtu\.be$/i.test(u.hostname)) return /^\/[\w-]{11}/.test(u.pathname) ? u.pathname.slice(1, 12) : null;
    if (/(^|\.)youtube\.com$/i.test(u.hostname)) {
      if (u.pathname === '/watch') return /^[\w-]{11}$/.test(u.searchParams.get('v') ?? '') ? u.searchParams.get('v') : null;
      return u.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]{11})/)?.[1] ?? null;
    }
  } catch {
    /* not a URL */
  }
  return null;
}

function thumbFor(entry) {
  if (entry.thumbnail) return entry.thumbnail;
  if (entry.ie_key === 'Youtube' || /youtu/.test(entry.url ?? '')) {
    if (entry.id) return `https://i.ytimg.com/vi/${entry.id}/hqdefault.jpg`;
  }
  const thumbs = entry.thumbnails;
  return Array.isArray(thumbs) && thumbs.length ? thumbs.at(-1).url : null;
}

function toTrack(entry, requestedBy) {
  const url =
    entry.webpage_url ??
    (entry.url?.startsWith('http') ? entry.url : null) ??
    (entry.id ? `https://www.youtube.com/watch?v=${entry.id}` : null);
  if (!url) return null;
  const live = entry.live_status === 'is_live' || entry.is_live === true;
  return {
    title: entry.title ?? url,
    url,
    videoId: youtubeVideoId(url),
    duration: live ? null : Number.isFinite(entry.duration) ? Math.round(entry.duration) : null,
    live,
    uploader: entry.channel ?? entry.uploader ?? null,
    thumbnail: thumbFor(entry),
    requestedBy,
  };
}

// ---------------------------------------------------------------------------------------------
// YouTube Music
// ---------------------------------------------------------------------------------------------

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
// YouTube Music's "Songs" filter: official studio audio (the same recordings Spotify plays), not music videos.
const YTM_SONGS_FILTER = 'EgWKAQIIAWoKEAkQBRAKEAMQBA==';
const YTM_CONTEXT = { client: { clientName: 'WEB_REMIX', clientVersion: '1.20251020.01.00', hl: 'en', gl: 'US' } };

function parseClock(text) {
  return text.split(':').reduce((total, part) => total * 60 + Number(part), 0);
}

const bigThumb = (thumbs, videoId) =>
  thumbs?.at(-1)?.url?.replace(/=w\d+-h\d+/, '=w544-h544') ?? (videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : null);

async function ytmCall(endpoint, body, timeoutMs = 10_000) {
  const res = await fetch(`https://music.youtube.com/youtubei/v1/${endpoint}?prettyPrint=false`, {
    method: 'POST',
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      'content-type': 'application/json',
      origin: 'https://music.youtube.com',
      referer: 'https://music.youtube.com/',
      'user-agent': BROWSER_UA,
    },
    body: JSON.stringify({ context: YTM_CONTEXT, ...body }),
  });
  if (!res.ok) throw new Error(`YouTube Music didn't answer (HTTP ${res.status})`);
  return res.json();
}

/** Asks YouTube Music's own search for songs. Fast, and includes artist, album and length. */
async function searchYouTubeMusic(query, count, requestedBy) {
  const data = await ytmCall('search', { query, params: YTM_SONGS_FILTER });
  const sections =
    data?.contents?.tabbedSearchResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents ?? [];
  const tracks = [];
  for (const item of sections.flatMap((s) => s.musicShelfRenderer?.contents ?? [])) {
    const r = item.musicResponsiveListItemRenderer;
    if (!r) continue;
    const runs = (i) => r.flexColumns?.[i]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs ?? [];
    const title = runs(0).map((x) => x.text).join('').trim();
    const id = r.playlistItemData?.videoId ?? runs(0)[0]?.navigationEndpoint?.watchEndpoint?.videoId;
    if (!id || !title) continue;
    // Second column reads like "The Weeknd • After Hours • 3:22".
    const parts = runs(1).map((x) => x.text).join('').split(' • ').map((s) => s.trim()).filter(Boolean);
    const clock = parts.find((p) => /^\d+(:\d{2}){1,2}$/.test(p));
    const info = parts.filter((p) => p !== clock && p !== 'Song');
    tracks.push({
      title,
      url: `https://music.youtube.com/watch?v=${id}`,
      videoId: id,
      duration: clock ? parseClock(clock) : null,
      live: false,
      uploader: info[0] ?? null,
      album: info[1] ?? null,
      thumbnail: bigThumb(r.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails, id),
      requestedBy,
    });
    if (tracks.length >= count) break;
  }
  return tracks;
}

/** Top `count` songs for a name: YouTube Music songs first, plain YouTube only if that fails. */
export async function search(query, count = 3, requestedBy = null) {
  try {
    const songs = await searchYouTubeMusic(query, count, requestedBy);
    if (songs.length) return songs;
  } catch (err) {
    console.log(new Date().toISOString(), 'YouTube Music search failed, using yt-dlp instead:', err.message);
  }
  const url = `https://music.youtube.com/search?q=${encodeURIComponent(query)}#songs`;
  const data = await runJson(['--flat-playlist', '-I', `1:${count}`, '-J', url]).catch(() => ({ entries: [] }));
  const songs = (data.entries ?? []).map((e) => toTrack(e, requestedBy)).filter(Boolean);
  if (songs.length) return songs.slice(0, count);
  const fallback = await runJson(['--flat-playlist', '-J', `ytsearch${count}:${query} audio`]);
  return (fallback.entries ?? []).map((e) => toTrack(e, requestedBy)).filter(Boolean).slice(0, count);
}

/**
 * Search-as-you-type: what YouTube Music suggests for a half-typed search.
 * `texts` are search phrases ("blinding lights the weeknd"); `songs` are exact songs (videoId, title, artist).
 */
export async function suggest(input) {
  const data = await ytmCall('music/get_search_suggestions', { input }, 2_000);
  const texts = [];
  const songs = [];
  for (const section of data.contents ?? []) {
    for (const c of section.searchSuggestionsSectionRenderer?.contents ?? []) {
      const query = c.searchSuggestionRenderer?.navigationEndpoint?.searchEndpoint?.query;
      if (query) {
        texts.push(query);
        continue;
      }
      const r = c.musicResponsiveListItemRenderer;
      const videoId = r?.navigationEndpoint?.watchEndpoint?.videoId ?? r?.playlistItemData?.videoId;
      if (!videoId) continue;
      const cols = (r.flexColumns ?? []).map((f) =>
        (f.musicResponsiveListItemFlexColumnRenderer?.text?.runs ?? []).map((x) => x.text).join(''),
      );
      // Second column reads like "Song • The Weeknd • 3.7B plays". Only official songs, not videos.
      const parts = (cols[1] ?? '').split(' • ').map((s) => s.trim());
      if (parts[0] !== 'Song') continue;
      songs.push({ videoId, title: cols[0], artist: parts[1] ?? '' });
    }
  }
  return { texts, songs };
}

/** YouTube Music's "up next" list for a song: the song itself first, then ~50 similar songs (its radio). */
async function upNext(videoId, requestedBy = null) {
  const data = await ytmCall('next', { videoId, playlistId: `RDAMVM${videoId}`, isAudioOnly: true });
  const items =
    data?.contents?.singleColumnMusicWatchNextResultsRenderer?.tabbedRenderer?.watchNextTabbedResultsRenderer?.tabs?.[0]
      ?.tabRenderer?.content?.musicQueueRenderer?.content?.playlistPanelRenderer?.contents ?? [];
  const tracks = [];
  for (const it of items) {
    const v =
      it.playlistPanelVideoRenderer ?? it.playlistPanelVideoWrapperRenderer?.primaryRenderer?.playlistPanelVideoRenderer;
    if (!v?.videoId) continue;
    // Byline reads like "The Weeknd • After Hours • 2020" (or "Channel • 26M views" for plain videos).
    const parts = (v.longBylineText?.runs ?? []).map((r) => r.text).join('').split(' • ').map((s) => s.trim()).filter(Boolean);
    const album = parts[1] && !/^\d{4}$/.test(parts[1]) && !/views|plays/i.test(parts[1]) ? parts[1] : null;
    const clock = v.lengthText?.runs?.[0]?.text;
    tracks.push({
      title: (v.title?.runs ?? []).map((r) => r.text).join('') || 'Unknown song',
      url: `https://music.youtube.com/watch?v=${v.videoId}`,
      videoId: v.videoId,
      duration: clock && /^\d+(:\d{2}){1,2}$/.test(clock) ? parseClock(clock) : null,
      live: false,
      uploader: parts[0] ?? null,
      album,
      thumbnail: bigThumb(v.thumbnail?.thumbnails, v.videoId),
      requestedBy,
    });
  }
  return tracks;
}

/** Title, artist, length and cover for one YouTube video id, in under a second. Null if unknown. */
export async function songInfo(videoId, requestedBy = null) {
  const [first] = await upNext(videoId, requestedBy);
  return first?.videoId === videoId ? first : null;
}

/** Songs similar to this one (YouTube Music's radio for it), not including the song itself. */
export async function similarSongs(videoId) {
  return (await upNext(videoId)).filter((t) => t.videoId !== videoId);
}

const norm = (s) => String(s ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Finds the official YouTube Music song for a title + artist (+ length), e.g. for a Spotify song. */
export async function matchSong({ title, artist, duration }, requestedBy = null) {
  const artists = String(artist ?? '')
    .split(/,|&| x | feat\.? | ft\.? | and /i)
    .map(norm)
    .filter(Boolean);
  const results = await search(`${title} ${artists[0] ?? ''}`.trim(), 5, requestedBy);
  if (!results.length) return null;
  const score = (t) =>
    (norm(t.title) === norm(title) ? 2 : norm(t.title).includes(norm(title)) ? 1 : 0) +
    (artists.some((a) => norm(t.uploader).includes(a)) ? 2 : 0) +
    (duration && t.duration && Math.abs(t.duration - duration) <= 10 ? 1 : 0);
  return results.reduce((a, b) => (score(b) > score(a) ? b : a));
}

/** For songs that don't come from YouTube (e.g. SoundCloud): find a YouTube Music id to base autoplay on. */
export async function findVideoId(track) {
  if (track.videoId) return track.videoId;
  const found = await matchSong({ title: track.title, artist: track.uploader, duration: track.duration });
  return found?.videoId ?? null;
}

// ---------------------------------------------------------------------------------------------
// Spotify
// ---------------------------------------------------------------------------------------------

export const isSpotifyUrl = (url) => /^https?:\/\/([a-z]+\.)?(spotify\.com|spotify\.link)\//i.test(url);

async function spotifyEmbed(kind, id) {
  const html = await (
    await fetch(`https://open.spotify.com/embed/${kind}/${id}`, {
      headers: { 'user-agent': BROWSER_UA },
      signal: AbortSignal.timeout(10_000),
    })
  ).text();
  const json = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/)?.[1];
  try {
    return json ? JSON.parse(json)?.props?.pageProps?.state?.data?.entity ?? null : null;
  } catch {
    return null;
  }
}

const biggestImage = (entity) =>
  [...(entity?.coverArt?.sources ?? entity?.visualIdentity?.image ?? [])].sort(
    (a, b) => (b.maxWidth ?? b.width ?? 0) - (a.maxWidth ?? a.width ?? 0),
  )[0]?.url ?? null;

/**
 * Spotify itself can't be streamed by bots, so read song titles and artists from the link and play the
 * same official songs from YouTube Music. A song link is matched right away. Album and playlist songs are
 * queued as "pending" and matched just before each one plays, so the first song starts quickly.
 */
export async function resolveSpotify(url, requestedBy = null) {
  let target = url;
  if (!/open\.spotify\.com/i.test(target)) {
    // Short links (spotify.link/...) redirect to the real open.spotify.com address.
    target = (await fetch(url, { headers: { 'user-agent': BROWSER_UA }, redirect: 'follow', signal: AbortSignal.timeout(10_000) })).url;
  }
  const m = target.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|album|playlist|artist|episode|show)\/([A-Za-z0-9]+)/i);
  if (!m) throw new Error("That doesn't look like a Spotify link.");
  const kind = m[1].toLowerCase();
  if (!['track', 'album', 'playlist'].includes(kind)) {
    throw new Error("Spotify artist and podcast links aren't supported. Paste a song, album or playlist link.");
  }
  const entity = await spotifyEmbed(kind, m[2]);
  if (!entity) throw new Error("I couldn't read that Spotify link. Is the playlist public?");

  if (kind === 'track') {
    const artists = (entity.artists ?? []).map((a) => a.name).filter(Boolean);
    const best = await matchSong(
      { title: entity.name, artist: artists.join(', '), duration: entity.duration ? entity.duration / 1000 : null },
      requestedBy,
    );
    if (!best) throw new Error(`I couldn't find "${entity.name}" on YouTube Music.`);
    return { tracks: [best], playlistTitle: null };
  }

  const cover = biggestImage(entity);
  const tracks = (entity.trackList ?? [])
    .filter((t) => t.title)
    .slice(0, MAX_PLAYLIST)
    .map((t) => ({
      title: t.title,
      url: null, // filled in by resolvePending() just before the song plays
      pending: true,
      duration: t.duration ? Math.round(t.duration / 1000) : null,
      live: false,
      uploader: (t.subtitle ?? '').replace(/ /g, ' ') || null,
      thumbnail: cover,
      requestedBy,
    }));
  if (!tracks.length) throw new Error('That Spotify playlist looks empty or private.');
  return {
    tracks,
    playlistTitle: entity.name ?? entity.title ?? 'Spotify playlist',
    source: 'Spotify',
    collection: kind, // 'album' or 'playlist'
    capped: (entity.trackList ?? []).length >= MAX_PLAYLIST,
  };
}

/** Finds the YouTube Music version of a pending (Spotify) song and fills in its link, art and length. */
export async function resolvePending(track) {
  const found = await matchSong({ title: track.title, artist: track.uploader, duration: track.duration });
  if (!found) throw new Error("couldn't find it on YouTube Music");
  Object.assign(track, {
    url: found.url,
    videoId: found.videoId,
    title: found.title,
    uploader: found.uploader ?? track.uploader,
    album: found.album,
    duration: found.duration ?? track.duration,
    thumbnail: found.thumbnail ?? track.thumbnail,
    pending: false,
  });
  return track;
}

// ---------------------------------------------------------------------------------------------
// Other links (any site yt-dlp supports: YouTube playlists, SoundCloud, ...)
// ---------------------------------------------------------------------------------------------

// YouTube's "visionos" app gets audio without the forced ~5 s ad wait that the default apps hit,
// so songs start about 7 s sooner. If it ever stops working, we fall back to yt-dlp's defaults.
const FAST_CLIENT = ['--extractor-args', 'youtube:player_client=visionos'];

/** A pasted link: one video, or every video in a playlist link (up to 100). */
export async function resolveUrl(url, requestedBy = null) {
  // A single YouTube video: YouTube Music's API gives its details far faster than yt-dlp.
  const videoId = youtubeVideoId(url);
  if (videoId) {
    const info = await songInfo(videoId, requestedBy).catch(() => null);
    if (info) return { tracks: [info], playlistTitle: null };
  }
  const args = ['--flat-playlist', '--no-playlist', '-J', url];
  const data = await runJson([...FAST_CLIENT, ...args]).catch(() => runJson(args));
  if (Array.isArray(data.entries)) {
    const tracks = data.entries
      .filter((e) => e && e.title !== '[Private video]' && e.title !== '[Deleted video]')
      .slice(0, MAX_PLAYLIST)
      .map((e) => toTrack(e, requestedBy))
      .filter(Boolean);
    return { tracks, playlistTitle: data.title ?? 'playlist', capped: data.entries.length > MAX_PLAYLIST };
  }
  const track = toTrack(data, requestedBy);
  return { tracks: track ? [track] : [], playlistTitle: null };
}

/**
 * Starts yt-dlp | ffmpeg for one track. `output` is an Ogg/Opus stream ready for Discord.
 * `done` resolves when yt-dlp exits; `stop()` kills both processes.
 */
export function createStream(url) {
  const ffmpeg = spawn(
    ffmpegPath,
    [
      '-hide_banner', '-loglevel', 'error',
      // Start converting as soon as the first bytes arrive instead of reading ~5 MB first.
      '-probesize', '64k', '-analyzeduration', '0', '-fflags', 'nobuffer',
      '-i', 'pipe:0',
      '-vn', '-ar', '48000', '-ac', '2',
      '-c:a', 'libopus', '-b:a', '128k',
      '-f', 'ogg', 'pipe:1',
    ],
    { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] },
  );

  const handle = { output: ffmpeg.stdout, stopping: false, stderr: '' };
  let ytdlp = null;
  let resolveDone;
  handle.done = new Promise((resolve) => (resolveDone = resolve));

  ffmpeg.stderr.resume();
  // Broken pipes are normal when a song is skipped; don't let them crash the bot.
  for (const s of [ffmpeg.stdin, ffmpeg.stdout]) s.on('error', () => {});
  ffmpeg.on('error', () => {});

  const download = (extraArgs, isLastTry) => {
    let gotAudio = false;
    ytdlp = spawn(
      YTDLP,
      [...BASE_ARGS, ...extraArgs, '-q', '--no-playlist', '-f', 'bestaudio/best', '-o', '-', url],
      { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] },
    );
    ytdlp.stderr.setEncoding('utf8').on('data', (d) => {
      handle.stderr = (handle.stderr + d).slice(-4000);
    });
    ytdlp.stdout.on('error', () => {});
    ytdlp.stdout.once('data', () => (gotAudio = true));
    ytdlp.stdout.pipe(ffmpeg.stdin, { end: false });
    ytdlp.on('error', (e) => {
      ffmpeg.stdin.end();
      resolveDone({ code: -1, reason: `Could not start yt-dlp (${e.message}).` });
    });
    ytdlp.on('close', (code) => {
      if (code !== 0 && !gotAudio && !isLastTry && !handle.stopping) {
        handle.stderr = '';
        download([], true); // fast path failed before any audio; retry with yt-dlp's defaults
        return;
      }
      ffmpeg.stdin.end();
      resolveDone({ code, reason: code === 0 ? null : lastErrorLine(handle.stderr) });
    });
  };
  download(FAST_CLIENT, false);

  handle.stop = () => {
    handle.stopping = true;
    if (ytdlp && ytdlp.exitCode === null) ytdlp.kill();
    if (ffmpeg.exitCode === null) ffmpeg.kill();
  };
  return handle;
}

/** Keeps yt-dlp current; YouTube changes often and old versions stop working. */
export function updateYtDlp(timeoutMs = 60_000) {
  return new Promise((resolve) => {
    const child = spawn(YTDLP, ['-U'], { windowsHide: true });
    let out = '';
    child.stdout.setEncoding('utf8').on('data', (d) => (out += d));
    child.stderr.setEncoding('utf8').on('data', (d) => (out += d));
    const timer = setTimeout(() => child.kill(), timeoutMs);
    child.on('error', () => {
      clearTimeout(timer);
      resolve('yt-dlp update skipped (could not run yt-dlp)');
    });
    child.on('close', () => {
      clearTimeout(timer);
      const line = out.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).at(-1);
      resolve(line ?? 'yt-dlp update check finished');
    });
  });
}
