// Checks against the real services (YouTube Music, Spotify, LRCLIB). They need internet and can break when
// those services change, so they only run when asked:   LIVE=1 npm test   (PowerShell: $env:LIVE=1; npm test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchSong, resolveSpotify, search, similarSongs, songInfo, suggest } from '../src/youtube.js';
import { findLyrics } from '../src/lyrics.js';

const live = { skip: !process.env.LIVE && 'set LIVE=1 to run checks against the real services', timeout: 30_000 };

test('search returns official songs with artist and length', live, async () => {
  const [first] = await search('blinding lights', 3);
  assert.equal(first.title, 'Blinding Lights');
  assert.match(first.uploader, /The Weeknd/);
  assert.ok(first.duration > 150 && first.duration < 260);
  assert.match(first.url, /^https:\/\/music\.youtube\.com\/watch\?v=/);
});

test('suggestions include search phrases and exact songs', live, async () => {
  const { texts, songs } = await suggest('blinding li');
  assert.ok(texts.some((t) => /blinding lights/i.test(t)));
  assert.ok(songs.some((s) => /Blinding Lights/.test(s.title) && s.videoId.length === 11));
});

test('song info and similar songs come from YouTube Music', live, async () => {
  const info = await songInfo('J7p4bzqLvCw');
  assert.equal(info.title, 'Blinding Lights');
  const similar = await similarSongs('J7p4bzqLvCw');
  assert.ok(similar.length >= 10);
  assert.ok(!similar.some((t) => t.videoId === 'J7p4bzqLvCw'));
});

test('a Spotify album becomes pending songs that are matched later', live, async () => {
  const album = await resolveSpotify('https://open.spotify.com/album/4yP0hdKOZPNshxUOjY0cZj');
  assert.equal(album.playlistTitle, 'After Hours');
  assert.ok(album.tracks.length >= 10);
  assert.ok(album.tracks.every((t) => t.pending && t.url === null));
  const match = await matchSong({ title: album.tracks[0].title, artist: album.tracks[0].uploader });
  assert.match(match.url, /music\.youtube\.com/);
});

test('timed lyrics are found for a popular song', live, async () => {
  const lyrics = await findLyrics({ title: 'Blinding Lights', uploader: 'The Weeknd', duration: 202 });
  assert.ok(lyrics.synced.length > 20);
});
