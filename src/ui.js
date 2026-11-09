// How Sonora's messages look.
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, escapeMarkdown } from 'discord.js';

export const COLOR = 0xe8590c;
export const PICK_PREFIX = 'kb-pick:';
export const CANCEL_ID = 'kb-cancel';
/** Buttons on the "Now playing" control panel: kb-ctl:pause, kb-ctl:skip, ... */
export const CTL_PREFIX = 'kb-ctl:';

export function fmtDuration(sec) {
  if (sec == null) return '?:??';
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
}

const clean = (text, max = 90) => {
  const t = escapeMarkdown(String(text ?? '').replace(/[[\]]/g, ''));
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};

/** Clickable title, or plain bold-free text for songs that haven't been looked up yet (Spotify playlist songs). */
export const trackLink = (t, max) => (t.url ? `[${clean(t.title, max)}](${t.url})` : clean(t.title, max));

/** "3:22", or "LIVE" for live streams. */
export const durationOf = (t) => (t.live ? 'LIVE' : fmtDuration(t.duration));

/** "The Weeknd · After Hours" (album left out when it just repeats the song title). */
const byline = (t) => {
  const bits = [t.uploader, t.album && t.album !== t.title ? t.album : null].filter(Boolean);
  return bits.map((b) => clean(b, 50)).join(' · ');
};

export function searchResults(query, results) {
  const lines = results.map((t, i) => {
    const by = byline(t) ? `\n   ↳ ${byline(t)}` : '';
    return `**${i + 1}.** ${trackLink(t)} \`${durationOf(t)}\`${by}`;
  });
  const embed = new EmbedBuilder()
    .setColor(COLOR)
    .setTitle(`🎵 Songs matching "${clean(query, 200)}"`)
    .setDescription(lines.join('\n\n'))
    .setFooter({ text: 'Pick a song below · this menu expires in 60 seconds' });

  const row = new ActionRowBuilder().addComponents(
    ...results.map((_, i) =>
      new ButtonBuilder().setCustomId(`${PICK_PREFIX}${i}`).setLabel(String(i + 1)).setStyle(ButtonStyle.Primary),
    ),
    new ButtonBuilder().setCustomId(CANCEL_ID).setLabel('Cancel').setEmoji('✖️').setStyle(ButtonStyle.Secondary),
  );
  return { embeds: [embed], components: [row] };
}

function trackEmbed(heading, track) {
  const embed = new EmbedBuilder()
    .setColor(COLOR)
    .setAuthor({ name: heading })
    .setDescription(
      `**${trackLink(track, 200)}**\n\`${durationOf(track)}\`` +
        (byline(track) ? ` · ${byline(track)}` : '') +
        (track.requestedBy ? ` · requested by <@${track.requestedBy}>` : ''),
    );
  if (track.thumbnail) embed.setThumbnail(track.thumbnail);
  return embed;
}

export const loading = (track) => ({ content: '', embeds: [trackEmbed('⏳ Loading…', track)], components: [] });

export function added(track, position) {
  const heading = position === 0 ? '▶️ Starting now' : `➕ Added to queue · position ${position}`;
  return { content: '', embeds: [trackEmbed(heading, track)], components: [] };
}

export function addedPlaylist(title, tracks, position, { source, capped, collection = 'playlist' } = {}) {
  const total = tracks.reduce((sum, t) => sum + (t.duration ?? 0), 0);
  const notes = [];
  if (capped) notes.push(`Only the first ${tracks.length} songs were loaded (that's the most a link can give).`);
  if (source === 'Spotify') notes.push('Each song is found on YouTube Music just before it plays.');
  const embed = new EmbedBuilder()
    .setColor(COLOR)
    .setAuthor({ name: `📃 ${source ? `${source} ` : ''}${collection} added` })
    .setDescription(
      `Added **${tracks.length}** songs from **${clean(title, 120)}** (${fmtDuration(total)} total).\n` +
        (position === 0 ? `Starting with ${trackLink(tracks[0])}.` : `They start at queue position ${position}.`) +
        (notes.length ? `\n-# ${notes.join(' ')}` : ''),
    );
  return { content: '', embeds: [embed], components: [] };
}

/** ▬▬▬▬🔘▬▬▬▬▬▬▬ */
export function progressBar(elapsed, total, size = 16) {
  const pos = Math.max(0, Math.min(size - 1, Math.floor((elapsed / total) * size)));
  return '▬'.repeat(pos) + '🔘' + '▬'.repeat(size - pos - 1);
}

const LOOP_TEXT = { off: 'Off', song: 'This song', queue: 'Whole queue' };

/**
 * The "Now playing" control panel.
 * state: { track, elapsed, paused, loop: 'off'|'song'|'queue', autoplay, karaoke, queue }
 */
export function panel(state) {
  const { track: t, elapsed, paused, loop, autoplay, karaoke, queue } = state;
  const progress = t.live
    ? '🔴 LIVE'
    : t.duration
      ? `\`${fmtDuration(elapsed)}\` ${progressBar(elapsed, t.duration)} \`${fmtDuration(t.duration)}\``
      : `\`${fmtDuration(elapsed)}\``;
  const who = t.autoplay ? '♾️ picked by autoplay' : t.requestedBy ? `requested by <@${t.requestedBy}>` : null;

  const embed = new EmbedBuilder()
    .setColor(COLOR)
    .setAuthor({ name: paused ? '⏸️ Paused' : '▶️ Now playing' })
    .setTitle(clean(t.title, 200))
    .setDescription([byline(t), progress, who].filter(Boolean).join('\n'));
  if (t.url) embed.setURL(t.url);
  if (t.thumbnail) embed.setThumbnail(t.thumbnail);

  const next = queue[0];
  const footer = [
    `🔁 Loop: ${LOOP_TEXT[loop]}`,
    next ? `Next: ${next.title}` : autoplay ? 'Next: a similar song' : 'Nothing queued next',
    queue.length > 1 ? `${queue.length} songs queued` : null,
  ]
    .filter(Boolean)
    .join('  ·  ');
  embed.setFooter({ text: footer.slice(0, 2000) });

  const button = (id, emoji, style = ButtonStyle.Secondary, label = null) => {
    const b = new ButtonBuilder().setCustomId(CTL_PREFIX + id).setEmoji(emoji).setStyle(style);
    return label ? b.setLabel(label) : b;
  };
  const on = (flag) => (flag ? ButtonStyle.Success : ButtonStyle.Secondary);
  const controls = new ActionRowBuilder().addComponents(
    button('pause', '⏯️', on(paused)),
    button('skip', '⏭️', ButtonStyle.Primary),
    button('stop', '⏹️', ButtonStyle.Danger),
    button('loop', loop === 'song' ? '🔂' : '🔁', on(loop !== 'off')),
    button('shuffle', '🔀'),
  );
  const extras = new ActionRowBuilder().addComponents(
    button('lyrics', '📜', ButtonStyle.Secondary, 'Lyrics'),
    button('karaoke', '🎤', on(karaoke), karaoke ? 'Karaoke: on' : 'Karaoke'),
    button('autoplay', '♾️', on(autoplay), autoplay ? 'Autoplay: on' : 'Autoplay: off'),
    button('queue', '📋', ButtonStyle.Secondary, 'Queue'),
  );
  return { content: '', embeds: [embed], components: [controls, extras] };
}

/** What an old control panel turns into once its song is over (no buttons). */
export function panelEnded(track, text) {
  const embed = new EmbedBuilder().setColor(COLOR).setDescription(track ? `${text}\n-# ${trackLink(track, 120)}` : text);
  return { content: '', embeds: [embed], components: [] };
}

/** Lyrics split into messages of one embed each (Discord allows ~4000 characters per embed). */
export function lyricsMessages(track, lyrics) {
  const head = `📜 ${clean(track.title, 120)}${track.uploader ? ` · ${clean(track.uploader, 60)}` : ''}`;
  if (!lyrics || (!lyrics.plain && !lyrics.synced?.length)) {
    const text = lyrics?.instrumental ? '🎼 This song is an instrumental, so there are no words.' : `😕 I couldn't find lyrics for ${trackLink(track)}.`;
    return [{ content: '', embeds: [new EmbedBuilder().setColor(COLOR).setDescription(text)] }];
  }
  const words = lyrics.plain ?? lyrics.synced.map((l) => l.text).join('\n');
  const chunks = [];
  let chunk = '';
  for (const line of words.split('\n')) {
    if (chunk.length + line.length + 1 > 3900) {
      chunks.push(chunk);
      chunk = '';
    }
    chunk += `${escapeMarkdown(line)}\n`;
  }
  if (chunk.trim()) chunks.push(chunk);
  return chunks.slice(0, 3).map((text, i, all) => {
    const embed = new EmbedBuilder().setColor(COLOR).setDescription(text);
    if (i === 0) embed.setAuthor({ name: head.slice(0, 250) });
    if (i === all.length - 1) embed.setFooter({ text: 'Lyrics from LRCLIB' });
    return { content: '', embeds: [embed] };
  });
}

/** One karaoke frame: the line just sung, the current line (highlighted) and the next two. */
export function karaokeView(track, lines, index) {
  const text = (k) => clean(lines[k]?.text || '♪', 150);
  const rows = [];
  rows.push(index >= 1 ? `-# ${text(index - 1)}` : '-# ♪');
  rows.push(index >= 0 ? `## ${text(index)}` : '## ♪ ♪ ♪');
  for (let k = index + 1; k <= index + 2 && k < lines.length; k++) rows.push(text(k));
  const embed = new EmbedBuilder()
    .setColor(COLOR)
    .setAuthor({ name: `🎤 Karaoke · ${String(track.title).slice(0, 200)}` })
    .setDescription(rows.join('\n'));
  return { content: '', embeds: [embed], components: [] };
}

export function queueView(current, elapsedSec, paused, upcoming, { loop = 'off', autoplay = false } = {}) {
  const embed = new EmbedBuilder().setColor(COLOR).setTitle('🎶 Queue');
  if (!current) {
    embed.setDescription('Nothing is playing. Use `/play` to add a song.');
    return { embeds: [embed] };
  }
  const state = paused ? '⏸️ Paused' : '▶️ Now playing';
  const progress = current.live
    ? 'LIVE'
    : current.duration == null
      ? fmtDuration(elapsedSec)
      : `${fmtDuration(elapsedSec)} / ${fmtDuration(current.duration)}`;
  let text = `**${state}**\n${trackLink(current)} \`${progress}\`\n`;
  if (upcoming.length) {
    const shown = upcoming.slice(0, 10).map((t, i) => `\`${i + 1}.\` ${trackLink(t, 70)} \`${durationOf(t)}\``);
    text += `\n**Up next**\n${shown.join('\n')}`;
    if (upcoming.length > 10) text += `\n…and ${upcoming.length - 10} more`;
  } else {
    text += autoplay ? '\nNothing queued. Autoplay will pick a similar song next.' : '\nNothing queued after this song.';
  }
  const total = upcoming.reduce((sum, t) => sum + (t.duration ?? 0), 0);
  embed.setFooter({
    text: [
      upcoming.length ? `${upcoming.length} song${upcoming.length === 1 ? '' : 's'} queued · ${fmtDuration(total)}` : null,
      `Loop: ${LOOP_TEXT[loop]}`,
      `Autoplay: ${autoplay ? 'on' : 'off'}`,
    ]
      .filter(Boolean)
      .join('  ·  '),
  });
  embed.setDescription(text);
  return { embeds: [embed] };
}

export const notice = (text) => ({ content: '', embeds: [new EmbedBuilder().setColor(COLOR).setDescription(text)], components: [] });
