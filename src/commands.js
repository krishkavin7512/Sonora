// The slash commands Discord shows when you type "/".
import { SlashCommandBuilder } from 'discord.js';

export const commandDefinitions = [
  new SlashCommandBuilder()
    .setName('play')
    .setDescription('Search for a song and pick from the top 3, or paste a Spotify/YouTube link or playlist')
    .addStringOption((o) =>
      o
        .setName('song')
        .setDescription('Song name (suggestions appear as you type), or a Spotify/YouTube link')
        .setRequired(true)
        .setMaxLength(300)
        .setAutocomplete(true),
    ),
  new SlashCommandBuilder().setName('nowplaying').setDescription('Show the player with its control buttons again'),
  new SlashCommandBuilder().setName('lyrics').setDescription('Show the words of the song that is playing'),
  new SlashCommandBuilder().setName('skip').setDescription('Skip the current song'),
  new SlashCommandBuilder().setName('queue').setDescription('Show the current song and what plays next'),
  new SlashCommandBuilder().setName('pause').setDescription('Pause the music'),
  new SlashCommandBuilder().setName('resume').setDescription('Resume the music'),
  new SlashCommandBuilder().setName('stop').setDescription('Stop, clear the queue and leave the voice channel'),
].map((c) => c.toJSON());
