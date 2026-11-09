# Sonora: Privacy Policy

_Last updated: 10 November 2026_

Sonora is a Discord music bot. Each copy of it runs on its owner's own computer; there is no central Sonora
server. This page describes what the Sonora code does with information. The person running the copy you use
(the "operator") is responsible for that copy.

## What Sonora sees

- **The commands you use** (`/play`, `/skip`, …), what you type into them (a song name or a link), and the buttons you press.
- **Your Discord user ID and username**, to show "requested by @you" and to let only you pick from your own search.
- **Which voice channel you and others are in**, so it can join yours and leave when everyone has gone.
- **The name of the server and channel** where a command was used.

Sonora **does not** read ordinary chat messages (it doesn't request Discord's Message Content access), and it
**never listens to or records voice**: it joins voice channels deafened and only sends music.

## What Sonora keeps

- **No database.** Queues, search results and lyrics live in memory and are gone when the bot restarts.
- **A local log file** (`logs/bot.log`) on the operator's computer records the time, the username of whoever used
  a command, the server name and the titles of songs played. It's used to fix problems and is never uploaded
  anywhere. Once it passes 5 MB it becomes `logs/bot.old.log` (replacing the previous one) and a fresh log starts.

## Who else receives data

To find and play music, Sonora sends **song names and links, never your Discord identity** to:

| Service | What it receives | Why |
|---|---|---|
| YouTube Music / YouTube | What you search for, and the songs played | Search, suggestions, similar songs (autoplay), and the audio itself |
| Spotify | A Spotify link you paste | Read the song titles and artists from Spotify's public embed page |
| LRCLIB (lrclib.net) | The title, artist and length of the current song | Lyrics and karaoke |

Each of these services has its own privacy policy. Discord itself, of course, handles everything you do in Discord.

## Your choices

- Don't use Sonora's commands if you don't want them logged on the operator's computer.
- Ask the operator to delete log entries about you; they can edit or delete the files in `logs/` at any time.

## Contact

Questions about the code: open an issue at https://github.com/krishkavin7512/Sonora/issues.
Questions about a particular copy: ask the person who added it to your server.
