// How Sonora's messages look: durations, progress bar, menus, the control panel, lyrics and karaoke.
// Every payload is turned into JSON, which also runs discord.js's own validation (lengths, button counts...).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as ui from '../src/ui.js';

const json = (payload) => ({
  ...payload,
  embeds: (payload.embeds ?? []).map((e) => e.toJSON()),
  components: (payload.components ?? []).map((c) => c.toJSON()),
});

const song = {
  title: 'Blinding Lights',
  url: 'https://music.youtube.com/watch?v=J7p4bzqLvCw',
  videoId: 'J7p4bzqLvCw',
  duration: 202,
  uploader: 'The Weeknd',
  album: 'After Hours',
  thumbnail: 'https://i.ytimg.com/vi/J7p4bzqLvCw/hqdefault.jpg',
  requestedBy: '123',
};

test('fmtDuration formats seconds, minutes and hours', () => {
  assert.equal(ui.fmtDuration(0), '0:00');
  assert.equal(ui.fmtDuration(9), '0:09');
  assert.equal(ui.fmtDuration(202), '3:22');
  assert.equal(ui.fmtDuration(3723), '1:02:03');
  assert.equal(ui.fmtDuration(null), '?:??');
});

test('durationOf shows LIVE for live streams', () => {
  assert.equal(ui.durationOf(song), '3:22');
  assert.equal(ui.durationOf({ ...song, live: true }), 'LIVE');
});

test('progressBar puts the knob at the start, middle and end', () => {
  for (const [elapsed, index] of [[0, 0], [101, 8], [202, 15], [999, 15]]) {
    const bar = ui.progressBar(elapsed, 202);
    assert.equal([...bar].length, 16);
    assert.equal([...bar].indexOf('🔘'), index, `elapsed ${elapsed}`);
  }
});

test('trackLink links known songs and shows plain titles for songs not looked up yet', () => {
  assert.equal(ui.trackLink(song), '[Blinding Lights](https://music.youtube.com/watch?v=J7p4bzqLvCw)');
  assert.equal(ui.trackLink({ title: 'Too Late', url: null }), 'Too Late');
  // Square brackets would break the link and *markdown* would change the formatting.
  assert.equal(ui.trackLink({ title: '[Live] *Hit*', url: 'https://x.y' }), '[Live \\*Hit\\*](https://x.y)');
});

test('search menu has one button per result plus Cancel', () => {
  const payload = json(ui.searchResults('blinding lights', [song, { ...song, title: 'Two' }, { ...song, title: 'Three' }]));
  const ids = payload.components[0].components.map((b) => b.custom_id);
  assert.deepEqual(ids, ['kb-pick:0', 'kb-pick:1', 'kb-pick:2', 'kb-cancel']);
  assert.match(payload.embeds[0].description, /The Weeknd · After Hours/);
});

test('control panel shows the song, a progress line and two rows of buttons', () => {
  const payload = json(
    ui.panel({ track: song, elapsed: 83, paused: false, loop: 'off', autoplay: true, karaoke: false, queue: [] }),
  );
  const [embed] = payload.embeds;
  assert.equal(embed.author.name, '▶️ Now playing');
  assert.equal(embed.title, 'Blinding Lights');
  assert.equal(embed.url, song.url);
  assert.match(embed.description, /`1:23` .*🔘.* `3:22`/);
  assert.match(embed.description, /requested by <@123>/);
  assert.match(embed.footer.text, /Next: a similar song/);
  const ids = payload.components.flatMap((row) => row.components.map((b) => b.custom_id));
  assert.deepEqual(ids, [
    'kb-ctl:pause', 'kb-ctl:skip', 'kb-ctl:stop', 'kb-ctl:loop', 'kb-ctl:shuffle',
    'kb-ctl:lyrics', 'kb-ctl:karaoke', 'kb-ctl:autoplay', 'kb-ctl:queue',
  ]);
});

test('control panel reflects paused, loop, autoplay and karaoke state', () => {
  const payload = json(
    ui.panel({
      track: { ...song, autoplay: true, requestedBy: null },
      elapsed: 0,
      paused: true,
      loop: 'song',
      autoplay: false,
      karaoke: true,
      queue: [{ title: 'Starboy' }, { title: 'STAY' }],
    }),
  );
  const [embed] = payload.embeds;
  assert.equal(embed.author.name, '⏸️ Paused');
  assert.match(embed.description, /picked by autoplay/);
  assert.match(embed.footer.text, /Loop: This song .*Next: Starboy .*2 songs queued/);
  const labels = payload.components[1].components.map((b) => b.label);
  assert.deepEqual(labels, ['Lyrics', 'Karaoke: on', 'Autoplay: off', 'Queue']);
});

test('an ended panel has no buttons', () => {
  const payload = json(ui.panelEnded(song, '⏹️ Stopped.'));
  assert.equal(payload.components.length, 0);
  assert.match(payload.embeds[0].description, /Stopped/);
});

test('long lyrics are split into messages that fit in a Discord embed', () => {
  const line = 'la la la la la la la la la la la la la la la la la la la la';
  const plain = Array.from({ length: 300 }, () => line).join('\n'); // ~18,000 characters
  const messages = ui.lyricsMessages(song, { plain, synced: null });
  assert.ok(messages.length >= 2 && messages.length <= 3);
  for (const m of messages) assert.ok(json(m).embeds[0].description.length <= 4096);
  assert.match(json(messages[0]).embeds[0].author.name, /Blinding Lights/);
});

test('missing lyrics and instrumentals get a friendly message', () => {
  assert.match(json(ui.lyricsMessages(song, null)[0]).embeds[0].description, /couldn't find lyrics/);
  assert.match(json(ui.lyricsMessages(song, { plain: null, synced: null, instrumental: true })[0]).embeds[0].description, /instrumental/);
});

test('karaoke shows the previous line small, the current line big and the next two', () => {
  const lines = ['one', 'two', 'three', 'four', 'five'].map((text, i) => ({ t: i * 3, text }));
  const description = json(ui.karaokeView(song, lines, 1)).embeds[0].description.split('\n');
  assert.deepEqual(description, ['-# one', '## two', 'three', 'four']);
  // Before the first line starts.
  assert.deepEqual(json(ui.karaokeView(song, lines, -1)).embeds[0].description.split('\n').slice(0, 2), ['-# ♪', '## ♪ ♪ ♪']);
});

test('queue view lists upcoming songs and the loop/autoplay state', () => {
  const upcoming = Array.from({ length: 12 }, (_, i) => ({ title: `Song ${i + 1}`, url: null, duration: 180 }));
  const embed = json(ui.queueView(song, 30, false, upcoming, { loop: 'queue', autoplay: true })).embeds[0];
  assert.match(embed.description, /`1\.` Song 1/);
  assert.match(embed.description, /…and 2 more/);
  assert.match(embed.footer.text, /12 songs queued · 36:00 .*Loop: Whole queue .*Autoplay: on/);
});

test('playlist message mentions the 100-song cap and Spotify matching', () => {
  const tracks = Array.from({ length: 100 }, (_, i) => ({ title: `Song ${i}`, url: null, duration: 200 }));
  const text = json(ui.addedPlaylist('Rock Classics', tracks, 0, { source: 'Spotify', capped: true })).embeds[0].description;
  assert.match(text, /Added \*\*100\*\* songs from \*\*Rock Classics\*\*/);
  assert.match(text, /first 100 songs/);
  assert.match(text, /found on YouTube Music just before it plays/);
});

test('Spotify albums are called albums, and other playlists are called playlists', () => {
  const tracks = [{ title: 'Alone Again', url: null, duration: 250 }];
  const author = (opts) => json(ui.addedPlaylist('After Hours', tracks, 1, opts)).embeds[0].author.name;
  assert.equal(author({ source: 'Spotify', collection: 'album' }), '📃 Spotify album added');
  assert.equal(author({ source: 'Spotify', collection: 'playlist' }), '📃 Spotify playlist added');
  assert.equal(author({}), '📃 playlist added');
});
