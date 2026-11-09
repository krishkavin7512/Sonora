// Sonora: a music bot for Discord voice channels.
// /play <song> shows the top 3 YouTube Music songs as buttons; pick one and it plays.
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client, ComponentType, Events, GatewayIntentBits, MessageFlags, PermissionFlagsBits } from 'discord.js';
import { commandDefinitions } from './commands.js';
import { findLyrics } from './lyrics.js';
import { GuildPlayer } from './player.js';
import { isSpotifyUrl, resolveSpotify, resolveUrl, search, suggest, updateYtDlp } from './youtube.js';
import * as ui from './ui.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PICK_TIMEOUT_MS = 60_000;
// View Channel, Send Messages, Embed Links, Connect, Speak
const INVITE_PERMISSIONS = '3165184';

const log = (...args) => console.log(new Date().toISOString(), ...args);

try {
  process.loadEnvFile(path.join(ROOT, '.env'));
} catch {
  /* no .env file; fall back to real environment variables */
}
// Exit codes understood by run-hidden.vbs:
// 2 = don't restart me (bad setup, or already running); 3 = restart me right away (PC woke up).
const EXIT_NO_RESTART = 2;
const EXIT_RESTART_NOW = 3;

const token = process.env.DISCORD_TOKEN?.trim();
if (!token || token.includes('paste')) {
  console.error('\nNo bot token found. Copy .env.example to .env (next to package.json) and paste your token after DISCORD_TOKEN=\n');
  process.exit(EXIT_NO_RESTART);
}

// Only one copy of the bot may run, or every command would be answered twice.
// Holding a local port works as a lock that Windows releases automatically if the bot dies.
await new Promise((resolve) => {
  const lock = net.createServer();
  lock.once('error', () => {
    console.error(`${new Date().toISOString()} Sonora is already running. Not starting a second copy.`);
    process.exit(EXIT_NO_RESTART);
  });
  lock.listen(47321, '127.0.0.1', resolve);
});

const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates] });

/** @type {Map<string, GuildPlayer>} one player per server */
const players = new Map();
/** Message ids of search menus that are still waiting for a pick. */
const openMenus = new Set();

const ephemeral = (content) => ({ content, flags: MessageFlags.Ephemeral });

async function registerCommands(guild) {
  try {
    await guild.commands.set(commandDefinitions);
    log(`slash commands ready in "${guild.name}"`);
  } catch (err) {
    log(`could not register commands in "${guild.name}":`, err.message);
  }
}

/** Works out which voice channel to play in, or why we can't. */
function pickVoiceChannel(member, guild) {
  const channel = member.voice?.channel;
  if (!channel) return { error: '🔇 Join a voice channel first, then try again.' };
  const botChannel = guild.members.me?.voice?.channel;
  if (players.has(guild.id) && botChannel && botChannel.id !== channel.id) {
    return { error: `I'm already playing in <#${botChannel.id}>. Join that channel to add songs.` };
  }
  if (!channel.joinable) return { error: `I can't join <#${channel.id}>. It's full or I don't have permission.` };
  if (!channel.permissionsFor(guild.members.me)?.has(PermissionFlagsBits.Speak)) {
    return { error: `I'm not allowed to speak in <#${channel.id}>.` };
  }
  return { channel };
}

async function queueTracks(guild, voiceChannel, textChannel, tracks) {
  let player = players.get(guild.id);
  if (!player) {
    const created = new GuildPlayer(guild, (id) => {
      if (players.get(id) === created) players.delete(id);
    });
    players.set(guild.id, created);
    player = created;
  }
  player.textChannel = textChannel;
  // Start fetching the song while the voice connection is still being set up.
  const connecting = player.connect(voiceChannel);
  const position = player.enqueue(tracks);
  await connecting;
  return position;
}

async function handlePlay(interaction) {
  const { guild } = interaction;
  const where = pickVoiceChannel(interaction.member, guild);
  if (where.error) return interaction.reply(ephemeral(where.error));

  const query = interaction.options.getString('song', true).trim();
  await interaction.deferReply();

  // A pasted link plays straight away.
  if (/^https?:\/\/\S+$/i.test(query)) {
    const { tracks, playlistTitle, source, capped, collection } = isSpotifyUrl(query)
      ? await resolveSpotify(query, interaction.user.id)
      : await resolveUrl(query, interaction.user.id);
    if (!tracks.length) return interaction.editReply(ui.notice('⚠️ I found nothing playable at that link.'));
    const position = await queueTracks(guild, where.channel, interaction.channel, tracks);
    return interaction.editReply(
      playlistTitle
        ? ui.addedPlaylist(playlistTitle, tracks, position, { source, capped, collection })
        : ui.added(tracks[0], position),
    );
  }

  const results = await search(query, 3, interaction.user.id);
  if (!results.length) return interaction.editReply(ui.notice(`😕 No results for **${query}**.`));

  const menu = await interaction.editReply(ui.searchResults(query, results));
  openMenus.add(menu.id);
  const collector = menu.createMessageComponentCollector({ componentType: ComponentType.Button, time: PICK_TIMEOUT_MS });

  collector.on('collect', async (click) => {
    try {
      if (click.user.id !== interaction.user.id) {
        await click.reply(ephemeral(`Only <@${interaction.user.id}> can pick from this search. Use /play to search for your own song.`));
        return;
      }
      collector.stop('picked');
      if (click.customId === ui.CANCEL_ID) {
        await click.update(ui.notice('✖️ Search cancelled.'));
        return;
      }
      const track = results[Number(click.customId.slice(ui.PICK_PREFIX.length))];
      const whereNow = pickVoiceChannel(click.member, guild);
      if (whereNow.error) {
        await click.update(ui.notice(whereNow.error));
        return;
      }
      await click.update(ui.loading(track));
      try {
        const position = await queueTracks(guild, whereNow.channel, click.channel, [track]);
        await click.editReply(ui.added(track, position));
      } catch (err) {
        await click.editReply(ui.notice(`⚠️ ${err.message}`));
      }
    } catch (err) {
      log('button error:', err);
    }
  });

  collector.on('end', (_, reason) => {
    openMenus.delete(menu.id);
    if (reason === 'time') {
      interaction.editReply(ui.notice('⌛ No song was picked within 60 seconds. Use /play to search again.')).catch(() => {});
    }
  });
}

function nextLine(player, next) {
  if (next) return `\nUp next: ${ui.trackLink(next)}`;
  return player.autoplay ? '\nUp next: a similar song (autoplay)' : '\nThe queue is empty now.';
}

function handleSkip(interaction, player) {
  if (!player?.current) return interaction.reply(ephemeral('Nothing is playing right now.'));
  const next = player.queue[0];
  const skipped = player.skip();
  return interaction.reply(ui.notice(`⏭️ Skipped ${ui.trackLink(skipped)}${nextLine(player, next)}`));
}

function handlePause(interaction, player) {
  if (!player?.current) return interaction.reply(ephemeral('Nothing is playing right now.'));
  if (player.paused) return interaction.reply(ephemeral('Already paused. Use /resume to continue.'));
  if (!player.pause()) return interaction.reply(ephemeral('The song is still loading. Try again in a second.'));
  player.refreshPanel();
  return interaction.reply(ui.notice(`⏸️ Paused ${ui.trackLink(player.current)}. Use /resume to continue.`));
}

function handleResume(interaction, player) {
  if (!player?.current) return interaction.reply(ephemeral('Nothing is playing right now.'));
  if (!player.paused) return interaction.reply(ephemeral("It isn't paused."));
  player.resume();
  player.refreshPanel();
  return interaction.reply(ui.notice(`▶️ Resumed ${ui.trackLink(player.current)}.`));
}

function handleStop(interaction, player) {
  if (!player) return interaction.reply(ephemeral("I'm not in a voice channel."));
  player.destroy();
  return interaction.reply(ui.notice('⏹️ Stopped, cleared the queue and left the voice channel.'));
}

function queuePayload(player) {
  return ui.queueView(player?.current, player?.elapsedSec ?? 0, player?.paused ?? false, player?.queue ?? [], {
    loop: player?.loop,
    autoplay: player?.autoplay,
  });
}

function handleQueue(interaction, player) {
  return interaction.reply(queuePayload(player));
}

/** Re-posts the control panel at the bottom of the chat. */
async function handleNowPlaying(interaction, player) {
  const payload = player?.panelPayload();
  if (!payload) return interaction.reply(ephemeral('Nothing is playing right now. Use /play to start.'));
  const response = await interaction.reply({ ...payload, withResponse: true });
  if (response.resource?.message) player.adoptPanel(response.resource.message);
}

/** Lyrics for what's playing. The /lyrics command posts them for everyone; the 📜 button shows them only to you. */
async function sendLyrics(interaction, player, { privately }) {
  const track = player?.current;
  if (!track) return interaction.reply(ephemeral('Nothing is playing right now.'));
  await interaction.deferReply(privately ? { flags: MessageFlags.Ephemeral } : {});
  const lyrics = await findLyrics(track).catch((err) => {
    log('lyrics lookup failed:', err.message);
    return null;
  });
  const [first, ...rest] = ui.lyricsMessages(track, lyrics);
  await interaction.editReply(first);
  for (const message of rest) {
    await interaction.followUp(privately ? { ...message, flags: MessageFlags.Ephemeral } : message);
  }
}

const handleLyrics = (interaction, player) => sendLyrics(interaction, player, { privately: false });

/** Search-as-you-type for /play: search phrases first, then exact songs (which play without the menu). */
async function handleAutocomplete(interaction) {
  const typed = interaction.options.getFocused().trim();
  if (typed.length < 2 || /^https?:\/\//i.test(typed)) return interaction.respond([]).catch(() => {});
  const trim = (s, n = 100) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
  try {
    const { texts, songs } = await suggest(typed);
    const choices = [
      ...texts.slice(0, 6).map((t) => ({ name: trim(`🔎 ${t}`), value: trim(t) })),
      ...songs.slice(0, 5).map((s) => ({
        name: trim(`🎵 ${s.title}${s.artist ? ` — ${s.artist}` : ''}`),
        value: `https://music.youtube.com/watch?v=${s.videoId}`,
      })),
    ];
    await interaction.respond(choices.slice(0, 25));
  } catch {
    await interaction.respond([]).catch(() => {});
  }
}

/** The buttons on the "Now playing" control panel. */
async function handleControl(interaction) {
  const action = interaction.customId.slice(ui.CTL_PREFIX.length);
  const player = players.get(interaction.guildId);
  const who = `<@${interaction.user.id}>`;
  if (!player?.current) {
    // An old panel (song over, or the bot restarted): take its buttons away.
    return interaction.update(ui.panelEnded(null, 'Nothing is playing right now. Use `/play` to start.'));
  }
  const onPanel = player.panelMessage?.id === interaction.message.id;
  const redraw = () => (onPanel ? interaction.update(player.panelPayload()) : interaction.deferUpdate());
  // Discord gives us 3 seconds to answer a button. If the internet was slow and we missed that,
  // still turn the panel into its "skipped"/"stopped" note so it doesn't keep live-looking buttons.
  const finishPanel = (payload) =>
    interaction.update(payload).catch((err) => {
      log(`button answer was late (${err.message}); updating the panel directly`);
      return interaction.message.edit(payload).catch(() => {});
    });

  switch (action) {
    case 'pause':
      if (player.paused) player.resume();
      else if (!player.pause()) return interaction.reply(ephemeral('The song is still loading. Try again in a second.'));
      return redraw();
    case 'skip': {
      const next = player.queue[0];
      if (onPanel) player.detachPanel(); // keep this panel in the chat as a "skipped" note
      const skipped = player.skip();
      log(`skip button by ${interaction.user.tag}`);
      return onPanel
        ? finishPanel(ui.panelEnded(skipped, `⏭️ ${who} skipped this song.${nextLine(player, next)}`))
        : interaction.reply(ui.notice(`⏭️ ${who} skipped ${ui.trackLink(skipped)}.`));
    }
    case 'stop': {
      const track = player.current;
      if (onPanel) player.detachPanel();
      player.destroy();
      log(`stop button by ${interaction.user.tag}`);
      const text = `⏹️ ${who} stopped the music, cleared the queue and I left the voice channel.`;
      return onPanel ? finishPanel(ui.panelEnded(track, text)) : interaction.reply(ui.notice(text));
    }
    case 'loop':
      player.cycleLoop();
      return redraw();
    case 'shuffle': {
      if (player.queue.length < 2) return interaction.reply(ephemeral('There need to be at least 2 songs in the queue to shuffle.'));
      const count = player.shuffle();
      await redraw();
      return interaction.followUp(ephemeral(`🔀 Shuffled ${count} songs.`));
    }
    case 'autoplay':
      player.toggleAutoplay();
      return redraw();
    case 'karaoke':
      player.toggleKaraoke();
      return redraw();
    case 'lyrics':
      return sendLyrics(interaction, player, { privately: true });
    case 'queue':
      return interaction.reply({ ...queuePayload(player), flags: MessageFlags.Ephemeral });
    default:
      return interaction.deferUpdate();
  }
}

const handlers = {
  play: handlePlay,
  nowplaying: handleNowPlaying,
  lyrics: handleLyrics,
  skip: handleSkip,
  pause: handlePause,
  resume: handleResume,
  stop: handleStop,
  queue: handleQueue,
};

client.on(Events.InteractionCreate, async (interaction) => {
  if (interaction.isAutocomplete()) {
    if (interaction.commandName === 'play') await handleAutocomplete(interaction);
    return;
  }
  if (interaction.isButton() && interaction.customId.startsWith(ui.CTL_PREFIX) && interaction.inCachedGuild()) {
    try {
      await handleControl(interaction);
    } catch (err) {
      log('control button failed:', err.message);
      if (!interaction.replied && !interaction.deferred) await interaction.reply(ephemeral(`⚠️ ${err.message}`)).catch(() => {});
    }
    return;
  }
  // Buttons on a search menu from before a restart, or one that already expired.
  const isMenuButton =
    interaction.isButton() && (interaction.customId.startsWith(ui.PICK_PREFIX) || interaction.customId === ui.CANCEL_ID);
  if (isMenuButton && !openMenus.has(interaction.message.id)) {
    await interaction.reply(ephemeral('That search has expired. Use /play to search again.')).catch(() => {});
    return;
  }
  if (!interaction.isChatInputCommand() || !interaction.inCachedGuild()) return;
  const handler = handlers[interaction.commandName];
  if (!handler) return;
  log(`/${interaction.commandName} by ${interaction.user.tag} in "${interaction.guild.name}"`);
  try {
    await handler(interaction, players.get(interaction.guildId));
  } catch (err) {
    log(`/${interaction.commandName} failed:`, err.message);
    const message = `⚠️ ${err.message}`;
    if (interaction.deferred || interaction.replied) {
      await interaction.editReply(ui.notice(message)).catch(() => {});
    } else {
      await interaction.reply(ephemeral(message)).catch(() => {});
    }
  }
});

// Leave as soon as nobody is listening; clean up if someone disconnects the bot.
client.on(Events.VoiceStateUpdate, (oldState, newState) => {
  const { guild } = newState;
  const player = players.get(guild.id);
  if (!player) return;
  if (newState.id === client.user.id) {
    if (!newState.channelId) player.destroy();
    return;
  }
  const botChannelId = guild.members.me?.voice?.channelId;
  if (!botChannelId || (oldState.channelId !== botChannelId && newState.channelId !== botChannelId)) return;
  const listeners = guild.voiceStates.cache.filter(
    (s) => s.channelId === botChannelId && s.id !== client.user.id && !s.member?.user.bot,
  ).size;
  if (listeners === 0) {
    player.announce(ui.notice('👋 Everyone left the voice channel, so I left too.'));
    player.destroy();
  }
});

client.once(Events.ClientReady, async (c) => {
  log(`logged in as ${c.user.tag} (${c.guilds.cache.size} server${c.guilds.cache.size === 1 ? '' : 's'})`);
  log(
    `invite link: https://discord.com/oauth2/authorize?client_id=${c.user.id}&scope=bot+applications.commands&permissions=${INVITE_PERMISSIONS}`,
  );
  await Promise.all(c.guilds.cache.map(registerCommands));
  log('Sonora is ready. Use /play in Discord.');
});
client.on(Events.GuildCreate, (guild) => {
  log(`added to server "${guild.name}"`);
  registerCommands(guild);
});
client.on(Events.Error, (err) => log('discord client error:', err.message));
// Note (at most every 30 s) when Discord makes us wait, e.g. because the panel is edited too often.
let lastRateLimitLog = 0;
client.rest.on('rateLimited', (info) => {
  if (Date.now() - lastRateLimitLog < 30_000) return;
  lastRateLimitLog = Date.now();
  log(`Discord rate limit: ${info.method} ${info.route} must wait ${info.timeToReset} ms (limit ${info.limit})`);
});
process.on('unhandledRejection', (err) => log('unhandled error:', err));

// While the PC sleeps the bot is frozen and Discord drops it. On wake-up the old connection is dead,
// and noticing that on its own can take a minute or more. A timer that suddenly fires far later than
// scheduled means the PC just woke up, so restart fresh and be back online within seconds.
let lastTick = Date.now();
setInterval(() => {
  const now = Date.now();
  const gap = now - lastTick;
  lastTick = now;
  if (gap < 60_000) return;
  log(`PC was asleep for about ${Math.round(gap / 60_000)} min. Restarting to reconnect to Discord.`);
  for (const player of players.values()) player.destroy();
  setTimeout(() => process.exit(EXIT_RESTART_NOW), 3_000);
  client.destroy().finally(() => process.exit(EXIT_RESTART_NOW));
}, 5_000);

function shutdown() {
  log('shutting down');
  for (const player of players.values()) player.destroy();
  client.destroy().finally(() => process.exit(0));
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

log('checking for yt-dlp updates…');
log(await updateYtDlp());

// Right after Windows starts the internet may not be up yet, so keep trying.
for (;;) {
  try {
    await client.login(token);
    break;
  } catch (err) {
    if (err.code === 'TokenInvalid' || err.status === 401) {
      log('Discord rejected the bot token. Paste a fresh token into .env (Developer Portal > Bot > Reset Token).');
      process.exit(EXIT_NO_RESTART);
    }
    log(`couldn't reach Discord (${err.message}). Retrying in 15 seconds.`);
    await new Promise((r) => setTimeout(r, 15_000));
  }
}
