// Recognising the links people paste into /play.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isSpotifyUrl, youtubeVideoId } from '../src/youtube.js';

test('youtubeVideoId finds the video in every common YouTube link', () => {
  const id = 'J7p4bzqLvCw';
  for (const url of [
    `https://www.youtube.com/watch?v=${id}`,
    `https://youtube.com/watch?v=${id}&list=RDAMVM${id}&t=42`,
    `https://music.youtube.com/watch?v=${id}&si=abc`,
    `https://m.youtube.com/watch?v=${id}`,
    `https://youtu.be/${id}?si=xyz`,
    `https://www.youtube.com/shorts/${id}`,
    `https://www.youtube.com/live/${id}`,
    `https://www.youtube.com/embed/${id}`,
  ]) {
    assert.equal(youtubeVideoId(url), id, url);
  }
});

test('youtubeVideoId returns null for playlists, other sites and junk', () => {
  for (const url of [
    'https://www.youtube.com/playlist?list=PL123',
    'https://music.youtube.com/playlist?list=RDCLAK5uy_abc',
    'https://soundcloud.com/forss/flickermood',
    'https://www.youtube.com/watch?v=tooShort',
    'https://notyoutube.com/watch?v=J7p4bzqLvCw',
    'blinding lights',
  ]) {
    assert.equal(youtubeVideoId(url), null, url);
  }
});

test('isSpotifyUrl accepts Spotify links and short links only', () => {
  assert.ok(isSpotifyUrl('https://open.spotify.com/track/0VjIjW4GlUZAMYd2vXMi3b?si=1'));
  assert.ok(isSpotifyUrl('https://open.spotify.com/intl-de/album/4yP0hdKOZPNshxUOjY0cZj'));
  assert.ok(isSpotifyUrl('https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M'));
  assert.ok(isSpotifyUrl('https://spotify.link/abcdef'));
  assert.ok(!isSpotifyUrl('https://www.youtube.com/watch?v=J7p4bzqLvCw'));
  assert.ok(!isSpotifyUrl('https://notspotify.com/track/1'));
  assert.ok(!isSpotifyUrl('spotify blinding lights'));
});
