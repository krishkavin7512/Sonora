// Lyrics helpers: cleaning titles/artists for the lookup, and reading timed (LRC) lyrics.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanTitle, mainArtist, parseSynced } from '../src/lyrics.js';

test('cleanTitle drops the extras that stop lyrics from matching', () => {
  assert.equal(cleanTitle('Uyire Un Uyirena (From "Zero")'), 'Uyire Un Uyirena');
  assert.equal(cleanTitle('Starboy (feat. Daft Punk)'), 'Starboy');
  assert.equal(cleanTitle('Bohemian Rhapsody - 2011 Remaster'), 'Bohemian Rhapsody');
  assert.equal(cleanTitle('Shape of You [Official Video]'), 'Shape of You');
  assert.equal(cleanTitle('Song (Lyrics)'), 'Song');
  assert.equal(cleanTitle('Blinding Lights'), 'Blinding Lights');
});

test('cleanTitle keeps brackets that are part of the real title', () => {
  assert.equal(cleanTitle("(I Can't Get No) Satisfaction"), "(I Can't Get No) Satisfaction");
});

test('mainArtist keeps the first credited artist', () => {
  assert.equal(mainArtist('Nivas K. Prasanna & Anirudh Ravichander'), 'Nivas K. Prasanna');
  assert.equal(mainArtist('The Kid LAROI, Justin Bieber'), 'The Kid LAROI');
  assert.equal(mainArtist('Calvin Harris x Dua Lipa'), 'Calvin Harris');
  assert.equal(mainArtist('The Weeknd'), 'The Weeknd');
  assert.equal(mainArtist(null), '');
});

test('parseSynced reads timestamps, sorts lines and keeps blank pauses', () => {
  const lrc = ['[00:27.20]First verse line', '[00:13.13]Intro', '[00:16.60]', '[01:02.5]Later'].join('\n');
  assert.deepEqual(parseSynced(lrc), [
    { t: 13.13, text: 'Intro' },
    { t: 16.6, text: '' },
    { t: 27.2, text: 'First verse line' },
    { t: 62.5, text: 'Later' },
  ]);
});

test('parseSynced handles a line that repeats at several times (chorus)', () => {
  const lines = parseSynced('[00:10.00][01:10.00]Chorus line\n[00:40.00]Verse');
  assert.deepEqual(lines.map((l) => [l.t, l.text]), [
    [10, 'Chorus line'],
    [40, 'Verse'],
    [70, 'Chorus line'],
  ]);
});

test('parseSynced ignores metadata tags and junk lines', () => {
  assert.deepEqual(parseSynced('[ar:The Weeknd]\n[ti:Blinding Lights]\nno timestamp here'), []);
});
