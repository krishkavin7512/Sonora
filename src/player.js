// One music player per Discord server: the voice connection, the queue, what's playing,
// the "Now playing" control panel, autoplay, loop/shuffle and karaoke.
import {
  AudioPlayerStatus,
  NoSubscriberBehavior,
  StreamType,
  VoiceConnectionStatus,
  createAudioPlayer,
  createAudioResource,
  entersState,
  joinVoiceChannel,
} from '@discordjs/voice';
import { createStream, findVideoId, resolvePending, similarSongs, youtubeVideoId } from './youtube.js';
import { findLyrics } from './lyrics.js';
import * as ui from './ui.js';

const IDLE_LEAVE_MS = 5 * 60_000;
// The progress bar and time update every second. Discord allows about 5 message edits per 5 seconds
// per channel, so while karaoke is on (it edits too) the panel only updates every 3rd second.
const PANEL_TICK_MS = 1_000;
const PANEL_TICKS_WHILE_KARAOKE = 3;
const HISTORY_SIZE = 100;
// Show each karaoke line slightly early: Discord takes a moment to display an edited message.
const KARAOKE_LEAD_SEC = 0.6;

const log = (guild, ...args) => console.log(new Date().toISOString(), `[${guild.name}]`, ...args);
const idOf = (track) => track.videoId ?? youtubeVideoId(track.url ?? '');

export class GuildPlayer {
  /** @param {import('discord.js').Guild} guild */
  constructor(guild, onDestroy) {
    this.guild = guild;
    this.onDestroy = onDestroy;
    this.queue = [];
    this.current = null;
    this.connection = null;
    this.stream = null;
    this.textChannel = null;
    this.idleTimer = null;
    this.destroyed = false;
    this.lastPlayerError = null;

    this.loop = 'off'; // 'off' | 'song' | 'queue'
    this.autoplay = true;
    this.karaoke = false;
    this.history = []; // songs that played, newest last (used so autoplay doesn't repeat them)
    this.autoplayPool = []; // similar songs waiting to be picked by autoplay

    this.panelMessage = null;
    this.panelTimer = null;
    this.panelTicks = 0;
    this.panelEditing = false; // an edit is on its way to Discord
    this.panelDirty = false; // something changed while that edit was on its way
    this.karaokeSession = null;
    this.advancing = false; // true while finding/starting the next song
    this.skipWhileLoading = false;

    this.audio = createAudioPlayer({ behaviors: { noSubscriber: NoSubscriberBehavior.Pause } });
    this.audio.on('stateChange', (oldState, newState) => {
      if (newState.status === AudioPlayerStatus.Idle && oldState.status !== AudioPlayerStatus.Idle) {
        this.#onTrackEnd().catch((e) => log(this.guild, 'track end error', e));
      } else if (newState.status === AudioPlayerStatus.Playing && !newState.resource.metadata.started) {
        const track = newState.resource.metadata;
        track.started = true;
        // A broken link "plays" for a split second before failing, so only announce once audio is really flowing.
        setTimeout(() => {
          if (this.current !== track || this.destroyed || this.audio.state.status === AudioPlayerStatus.Idle) return;
          this.#onTrackStarted(track).catch((e) => log(this.guild, 'track start error', e));
        }, 1500);
      }
    });
    this.audio.on('error', (err) => {
      this.lastPlayerError = err.message;
      log(this.guild, 'audio error:', err.message);
    });
  }

  get channelId() {
    return this.connection?.joinConfig.channelId ?? null;
  }

  get paused() {
    return this.audio.state.status === AudioPlayerStatus.Paused || this.audio.state.status === AudioPlayerStatus.AutoPaused;
  }

  get elapsedSec() {
    const res = this.audio.state.resource;
    return res ? res.playbackDuration / 1000 : 0;
  }

  /** @param {import('discord.js').VoiceBasedChannel} channel */
  async connect(channel) {
    const live = this.connection && this.connection.state.status !== VoiceConnectionStatus.Destroyed;
    if (live) return;
    const connection = joinVoiceChannel({
      channelId: channel.id,
      guildId: this.guild.id,
      adapterCreator: this.guild.voiceAdapterCreator,
      selfDeaf: true,
    });
    this.connection = connection;
    connection.subscribe(this.audio);

    connection.on(VoiceConnectionStatus.Disconnected, async () => {
      try {
        // Being moved to another channel looks like a short disconnect; wait to see if it reconnects.
        await Promise.race([
          entersState(connection, VoiceConnectionStatus.Signalling, 5_000),
          entersState(connection, VoiceConnectionStatus.Connecting, 5_000),
        ]);
      } catch {
        log(this.guild, 'voice disconnected');
        this.destroy();
      }
    });
    connection.on('error', (err) => log(this.guild, 'voice connection error:', err.message));

    try {
      await entersState(connection, VoiceConnectionStatus.Ready, 20_000);
      log(this.guild, `joined voice channel #${channel.name}`);
    } catch {
      this.destroy();
      throw new Error(`I couldn't connect to <#${channel.id}>. Try again in a moment.`);
    }
  }

  /** Adds tracks. Returns 0 if the first one starts right away, otherwise its queue position. */
  enqueue(tracks) {
    this.#clearIdleTimer();
    const startsNow = !this.current && !this.advancing && this.queue.length === 0;
    const position = startsNow ? 0 : this.queue.length + 1;
    this.queue.push(...tracks);
    if (!this.current && !this.advancing) this.#advance();
    else this.refreshPanel(); // "Next: ..." changed
    return position;
  }

  skip() {
    const skipped = this.current;
    if (!skipped) return null;
    if (this.stream) {
      this.stream.stopping = true;
      this.audio.stop(true); // -> Idle -> next song
    } else {
      this.skipWhileLoading = true; // still looking the song up; skip it as soon as that finishes
    }
    return skipped;
  }

  pause() {
    return this.audio.pause();
  }

  resume() {
    return this.audio.unpause();
  }

  /** off -> this song -> whole queue -> off */
  cycleLoop() {
    this.loop = { off: 'song', song: 'queue', queue: 'off' }[this.loop];
    return this.loop;
  }

  /** Shuffles the songs waiting in the queue. Returns how many were shuffled. */
  shuffle() {
    const q = this.queue;
    for (let i = q.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [q[i], q[j]] = [q[j], q[i]];
    }
    return q.length;
  }

  toggleAutoplay() {
    this.autoplay = !this.autoplay;
    if (!this.autoplay) this.autoplayPool = [];
    return this.autoplay;
  }

  toggleKaraoke() {
    this.karaoke = !this.karaoke;
    if (this.karaoke && this.current?.started) this.#startKaraoke(this.current);
    if (!this.karaoke) this.#endKaraoke();
    return this.karaoke;
  }

  announce(payload) {
    this.textChannel?.send(payload).catch((e) => log(this.guild, 'could not post message:', e.message));
  }

  // ----- control panel ---------------------------------------------------------------------------

  /** The control panel for what's playing right now, or null if nothing is. */
  panelPayload() {
    if (!this.current) return null;
    return ui.panel({
      track: this.current,
      elapsed: this.elapsedSec,
      paused: this.paused,
      loop: this.loop,
      autoplay: this.autoplay,
      karaoke: this.karaoke,
      queue: this.queue,
    });
  }

  /**
   * Re-draws the panel (progress bar, pause state, "Next: ...").
   * Only one edit is ever on its way at a time, so if Discord slows us down, updates are skipped
   * rather than piling up. A real change (pause, new song queued) is never lost: it's sent as soon
   * as the edit in progress finishes. The every-second tick (`tick: true`) is simply skipped instead.
   */
  refreshPanel({ tick = false } = {}) {
    const message = this.panelMessage;
    if (!message || !this.current) return;
    if (this.panelEditing) {
      if (!tick) this.panelDirty = true;
      return;
    }
    this.panelEditing = true;
    this.panelDirty = false;
    message
      .edit(this.panelPayload())
      .catch(() => {})
      .finally(() => {
        this.panelEditing = false;
        if (this.panelDirty && this.panelMessage === message) this.refreshPanel();
      });
  }

  /** Makes `message` the live control panel (used by /nowplaying); the old one is removed. */
  adoptPanel(message) {
    const old = this.panelMessage;
    this.panelMessage = message;
    if (old && old.id !== message.id) old.delete().catch(() => {});
    this.#startPanelTimer();
  }

  /** Stops updating the current panel and forgets it, so it stays in the chat as it is. */
  detachPanel() {
    this.#stopPanelTimer();
    this.panelMessage = null;
  }

  async #showPanel() {
    const payload = this.panelPayload();
    if (!this.textChannel || !payload) return;
    const old = this.panelMessage;
    this.panelMessage = null;
    old?.delete().catch(() => {});
    try {
      this.panelMessage = await this.textChannel.send(payload);
    } catch (e) {
      log(this.guild, 'could not post control panel:', e.message);
    }
    this.#startPanelTimer();
  }

  #closePanel(text, track) {
    this.#stopPanelTimer();
    const message = this.panelMessage;
    this.panelMessage = null;
    message?.edit(ui.panelEnded(track, text)).catch(() => {});
  }

  #startPanelTimer() {
    this.#stopPanelTimer();
    this.panelTicks = 0;
    this.panelTimer = setInterval(() => {
      if (this.paused) return; // nothing moves while paused
      this.panelTicks++;
      if (this.karaokeSession && this.panelTicks % PANEL_TICKS_WHILE_KARAOKE !== 0) return;
      this.refreshPanel({ tick: true });
    }, PANEL_TICK_MS);
  }

  #stopPanelTimer() {
    if (this.panelTimer) clearInterval(this.panelTimer);
    this.panelTimer = null;
  }

  // ----- karaoke ---------------------------------------------------------------------------------

  async #startKaraoke(track) {
    this.#endKaraoke();
    if (!this.textChannel) return;
    const session = { track, message: null, timer: null, index: -2, lastEdit: 0, editing: false };
    this.karaokeSession = session;
    const lyrics = await findLyrics(track).catch(() => null);
    if (this.karaokeSession !== session || this.current !== track) return;

    if (!lyrics?.synced?.length) {
      const why = lyrics?.instrumental
        ? 'This one is an instrumental.'
        : lyrics?.plain
          ? 'This song has lyrics but no timings, so tap 📜 Lyrics to read them.'
          : "I couldn't find lyrics for this song.";
      session.message = await this.textChannel.send(ui.notice(`🎤 No karaoke for ${ui.trackLink(track)}. ${why}`)).catch(() => null);
      return;
    }
    const lines = lyrics.synced;
    const lineAt = (sec) => {
      let i = -1;
      while (i + 1 < lines.length && lines[i + 1].t <= sec) i++;
      return i;
    };
    session.index = lineAt(this.elapsedSec + KARAOKE_LEAD_SEC);
    session.message = await this.textChannel.send(ui.karaokeView(track, lines, session.index)).catch(() => null);
    if (!session.message || this.karaokeSession !== session) return;
    session.timer = setInterval(() => {
      if (this.karaokeSession !== session) return clearInterval(session.timer);
      const i = lineAt(this.elapsedSec + KARAOKE_LEAD_SEC);
      // Only edit when the line changes, one edit at a time, at most every 0.7 s (Discord rate limits).
      // If an edit is still on its way, the next check (a quarter second later) sends the newest line.
      if (i === session.index || session.editing || Date.now() - session.lastEdit < 700) return;
      session.index = i;
      session.lastEdit = Date.now();
      session.editing = true;
      session.message
        .edit(ui.karaokeView(track, lines, i))
        .catch(() => {})
        .finally(() => (session.editing = false));
    }, 250);
  }

  #endKaraoke() {
    const session = this.karaokeSession;
    if (!session) return;
    this.karaokeSession = null;
    if (session.timer) clearInterval(session.timer);
    session.message?.delete().catch(() => {});
  }

  // ----- lifecycle -------------------------------------------------------------------------------

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.#clearIdleTimer();
    this.#endKaraoke();
    this.#closePanel('⏹️ Stopped.', this.current);
    this.queue = [];
    this.current = null;
    if (this.stream) this.stream.stopping = true;
    this.audio.stop(true);
    this.#killStream();
    try {
      if (this.connection && this.connection.state.status !== VoiceConnectionStatus.Destroyed) this.connection.destroy();
    } catch {
      /* already gone */
    }
    log(this.guild, 'left voice / player closed');
    this.onDestroy(this.guild.id);
  }

  #advance() {
    this.#playNext().catch((e) => log(this.guild, 'could not start next song:', e));
  }

  /** Starts the next song: from the queue, or a similar song if autoplay is on. */
  async #playNext() {
    if (this.advancing || this.destroyed) return;
    this.advancing = true;
    try {
      for (;;) {
        if (this.destroyed) return;
        this.#killStream();
        this.skipWhileLoading = false;
        let track = this.queue.shift();
        if (!track && this.autoplay) {
          const pick = await this.#autoplayPick();
          if (this.destroyed) return;
          if (this.queue.length) continue; // someone added a song meanwhile: theirs goes first
          track = pick;
        }
        if (!track) {
          this.current = null;
          this.#closePanel('✅ Queue finished. Use `/play` to add more songs.', this.history.at(-1));
          this.#startIdleTimer();
          return;
        }
        this.current = track;
        this.#clearIdleTimer();

        if (!track.url) {
          // A Spotify playlist song: find it on YouTube Music now that it's its turn.
          try {
            await resolvePending(track);
          } catch (err) {
            if (this.destroyed) return;
            log(this.guild, `not found: ${track.title}: ${err.message}`);
            this.announce(ui.notice(`⚠️ Couldn't find **${track.title}** on YouTube Music, so I skipped it.`));
            this.current = null;
            continue;
          }
          if (this.destroyed) return;
          if (this.skipWhileLoading) {
            this.current = null;
            continue;
          }
        }

        this.lastPlayerError = null;
        this.stream = createStream(track.url);
        const resource = createAudioResource(this.stream.output, { inputType: StreamType.OggOpus, metadata: track });
        this.audio.play(resource);
        return;
      }
    } finally {
      this.advancing = false;
    }
  }

  async #onTrackStarted(track) {
    log(this.guild, `playing: ${track.title}${track.autoplay ? ' (autoplay)' : ''}`);
    this.history.push(track);
    if (this.history.length > HISTORY_SIZE) this.history.shift();
    // A song someone asked for becomes the new starting point for autoplay.
    if (!track.autoplay) this.autoplayPool = [];
    await this.#showPanel();
    if (this.karaoke && this.current === track) this.#startKaraoke(track);
  }

  async #onTrackEnd() {
    const track = this.current;
    const stream = this.stream;
    this.#endKaraoke();
    this.#stopPanelTimer();
    let failed = false;
    if (stream && !stream.stopping && track) {
      // If yt-dlp failed, tell the channel why instead of silently skipping.
      const result = await Promise.race([stream.done, new Promise((r) => setTimeout(() => r(null), 1500))]);
      failed = result ? result.code !== 0 : Boolean(this.lastPlayerError);
      if (failed && !this.destroyed) {
        const reason = result?.reason ?? this.lastPlayerError ?? 'unknown error';
        log(this.guild, `failed: ${track.title}: ${reason}`);
        this.announce(ui.notice(`⚠️ Couldn't play ${ui.trackLink(track)}: ${reason}`));
      }
    }
    if (this.stream !== stream) return; // something else already moved on
    const wasSkipped = Boolean(stream?.stopping); // read before #killStream(), which marks the stream as stopping
    this.#killStream();
    if (track && !failed && !this.destroyed) {
      const again = { ...track, started: false };
      if (this.loop === 'song' && !wasSkipped) this.queue.unshift(again);
      else if (this.loop === 'queue') this.queue.push(again);
    }
    this.current = null;
    this.#advance();
  }

  /** A similar song nobody has heard recently, based on the last song played. */
  async #autoplayPick() {
    const last = this.history.at(-1);
    if (!last) return null;
    const played = new Set(this.history.map(idOf).filter(Boolean));
    try {
      this.autoplayPool = this.autoplayPool.filter((t) => !played.has(t.videoId));
      if (!this.autoplayPool.length) {
        const seed = idOf(last) ?? (await findVideoId(last));
        if (!seed) return null;
        this.autoplayPool = (await similarSongs(seed)).filter((t) => !played.has(t.videoId));
      }
      const next = this.autoplayPool.shift();
      return next ? { ...next, autoplay: true, requestedBy: null } : null;
    } catch (err) {
      log(this.guild, 'autoplay could not find a song:', err.message);
      return null;
    }
  }

  #killStream() {
    if (this.stream) {
      this.stream.stop();
      this.stream = null;
    }
  }

  #startIdleTimer() {
    this.#clearIdleTimer();
    this.idleTimer = setTimeout(() => {
      this.announce(ui.notice('👋 Nothing played for 5 minutes, so I left the voice channel.'));
      this.destroy();
    }, IDLE_LEAVE_MS);
  }

  #clearIdleTimer() {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = null;
  }
}
