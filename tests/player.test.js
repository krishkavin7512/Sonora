// The player's own logic that doesn't need Discord or the internet: loop, shuffle, autoplay toggles,
// the control panel's edit guard, and what happens when nothing is playing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GuildPlayer } from '../src/player.js';

const newPlayer = () => new GuildPlayer({ id: 'g', name: 'Test' }, () => {});

test('loop cycles off -> this song -> whole queue -> off', () => {
  const p = newPlayer();
  assert.equal(p.loop, 'off');
  assert.equal(p.cycleLoop(), 'song');
  assert.equal(p.cycleLoop(), 'queue');
  assert.equal(p.cycleLoop(), 'off');
  p.destroy();
});

test('shuffle keeps exactly the same songs', () => {
  const p = newPlayer();
  const songs = Array.from({ length: 30 }, (_, i) => ({ title: `Song ${i}` }));
  p.queue = [...songs];
  assert.equal(p.shuffle(), 30);
  assert.equal(p.queue.length, 30);
  assert.deepEqual(new Set(p.queue), new Set(songs));
  assert.notDeepEqual(p.queue, songs); // the chance of 30 songs staying in order is 1 in 30!
  p.destroy();
});

test('autoplay is on by default; turning it off forgets the similar songs it had lined up', () => {
  const p = newPlayer();
  assert.equal(p.autoplay, true);
  p.autoplayPool = [{ title: 'Starboy' }];
  assert.equal(p.toggleAutoplay(), false);
  assert.deepEqual(p.autoplayPool, []);
  assert.equal(p.toggleAutoplay(), true);
  p.destroy();
});

test('with nothing playing there is no panel, and skip does nothing', () => {
  const p = newPlayer();
  assert.equal(p.panelPayload(), null);
  assert.equal(p.skip(), null);
  p.destroy();
});

test('only one panel edit is on its way at a time; a change made meanwhile is sent right after', async () => {
  const p = newPlayer();
  p.current = { title: 'Blinding Lights', url: 'https://music.youtube.com/watch?v=J7p4bzqLvCw', duration: 202 };
  let inFlight = 0;
  let maxInFlight = 0;
  let edits = 0;
  p.panelMessage = {
    id: '1',
    async edit() {
      inFlight++;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((r) => setTimeout(r, 30));
      inFlight--;
      edits++;
    },
  };
  p.refreshPanel({ tick: true }); // sent
  p.refreshPanel({ tick: true }); // skipped: the every-second tick doesn't queue up
  p.refreshPanel(); // a real change: remembered and sent once the first edit is done
  await new Promise((r) => setTimeout(r, 120));
  assert.equal(edits, 2);
  assert.equal(maxInFlight, 1);
  p.current = null;
  p.destroy();
});
