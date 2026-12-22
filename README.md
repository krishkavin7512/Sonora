<div align="center">

# 🎻 Sonora

### The Discord music bot that plays the *song*, not the music video.

**Type a song → pick one of the top 3 → hear the studio recording, with a live control panel, autoplay and karaoke.**<br>
Built on discord.js with Discord's end-to-end-encrypted voice, YouTube Music search, and yt-dlp + FFmpeg streaming.

### 🌐 **[sonora-bot.vercel.app](https://sonora-bot.vercel.app)** · try it in your browser

[![Add to Discord](https://img.shields.io/badge/Add_to_Discord-5865F2?style=for-the-badge&logo=discord&logoColor=white)](https://discord.com/oauth2/authorize?client_id=1568948605593591808&scope=bot+applications.commands&permissions=3165184)
[![Download](https://img.shields.io/badge/Download-zip-e8590c?style=for-the-badge&logo=github&logoColor=white)](https://github.com/krishkavin7512/Sonora/archive/refs/heads/main.zip)

![Node.js](https://img.shields.io/badge/Node.js-22.12+-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![discord.js](https://img.shields.io/badge/discord.js-v14-5865F2?style=for-the-badge&logo=discord&logoColor=white)
![Voice](https://img.shields.io/badge/Voice-DAVE_end--to--end_encrypted-7c3aed?style=for-the-badge&logo=discord&logoColor=white)
![YouTube Music](https://img.shields.io/badge/Search-YouTube_Music-FF0000?style=for-the-badge&logo=youtubemusic&logoColor=white)
![FFmpeg](https://img.shields.io/badge/Audio-yt--dlp_+_FFmpeg-007808?style=for-the-badge&logo=ffmpeg&logoColor=white)
![Tests](https://img.shields.io/badge/Tests-33_passing-22c55e?style=for-the-badge&logo=nodedotjs&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-f59e0b?style=for-the-badge)

<a href="https://sonora-bot.vercel.app"><img src="docs/screenshots/website.jpg" alt="The Sonora website: plays the song, not the video" width="92%"></a>

**Runs on:** your own PC (Windows, macOS or Linux). Free, no server or paid API needed.<br>
[The problem](#problem) · [What it does](#what) · [Features](#features) · [How it works](#how) · [Design decisions](#decisions) · [Screenshots](#screenshots) · [Website](#website) · [Run it](#run) · [Limits](#limits)

</div>

---

## 📌 At a glance

| ⚡ Music starts | 🔎 Suggestions | 📃 Songs per playlist link | 🎛️ Panel buttons | 🧪 Tests | 💸 Cost |
|:---:|:---:|:---:|:---:|:---:|:---:|
| **~3 s** after you pick | **~0.1 s** as you type | **100** (Spotify or YouTube) | **9** | **33** passing | **₹0** |

---

<a id="problem"></a>
## 🎧 The problem

Most music bots search plain YouTube, so `/play blinding lights` gets you the **official music video**: a cinematic intro,
skits, sound effects and a different length from the song you know. And many of the popular bots have shut down,
gone paid, or stopped supporting YouTube.

Sonora searches **YouTube Music's _Songs_ section** instead: the same studio recordings Spotify plays, with the artist,
album and exact length. Then it behaves like a music player rather than a command line: suggestions while you type,
one message with buttons to control everything, and lyrics that move with the music.

---

<a id="what"></a>
## 💡 What it does

```
  ①  TYPE                  ②  PICK                  ③  LISTEN                ④  CONTROL           
 ┌────────────────────┐   ┌────────────────────┐   ┌────────────────────┐   ┌────────────────────┐
 │ /play blinding li  │   │ top 3 official     │   │ bot joins your     │   │ pause, skip, stop, │
 │ suggestions pop up │──▶│ songs, with artist │──▶│ voice channel and  │──▶│ loop, shuffle,     │
 │ as you type        │   │ and length         │   │ plays the song     │   │ lyrics, karaoke    │
 └────────────────────┘   └────────────────────┘   └────────────────────┘   └────────────────────┘
   ~0.1 s                   ~0.5 s                   ~3 s                     updates every second
```

Paste a **Spotify** song, album or playlist link and it plays the same songs. When the queue runs out,
**autoplay** keeps going with similar songs instead of falling silent.

---

## 👥 Who it's for

<sub>*Illustrative situations, not real people.*</sub>

| 🎮 The gaming squad | 📚 The study group | 🎤 Karaoke night |
|---|---|---|
| Five friends in voice. Anyone can queue a song without leaving the game; the panel shows what's next and who asked for it. Autoplay keeps it going all night. | Someone pastes a Spotify lo-fi playlist. 100 songs queue in under a second and nobody touches the bot again for hours. | Turn on 🎤 Karaoke and the words appear line by line, in time with the music, in the text channel everyone is looking at. |

---

<a id="features"></a>
## ✨ Features

| Feature | What you get |
|---|---|
| 🔎 **Search as you type** | While you type `/play`, Discord shows YouTube Music's suggestions: 🔎 phrases open the top-3 menu, 🎵 exact songs play straight away. |
| 🎵 **Top-3 picker** | Three official songs as buttons (1 · 2 · 3 · Cancel). Only the person who searched can pick; the menu expires after 60 s. |
| 🔗 **Links** | Spotify songs, albums and playlists · YouTube videos and playlists · YouTube Music playlists · SoundCloud. Up to 100 songs per link. |
| 🎛️ **Control panel** | Every song gets one message with a progress bar that updates every second and buttons: ⏯️ ⏭️ ⏹️ 🔁 🔀 · 📜 Lyrics · 🎤 Karaoke · ♾️ Autoplay · 📋 Queue. |
| 🔁 **Loop and shuffle** | Loop this song (🔂) or the whole queue; shuffle what's waiting. |
| ♾️ **Autoplay** | On by default. When the queue empties, it plays songs similar to the last one, never repeating anything from the last 100. |
| 📜 **Lyrics** | `/lyrics` for everyone, or the 📜 button privately. |
| 🎤 **Karaoke** | The current line in big text, the last one small, the next two below, timed to the music, for every song until you turn it off. |
| 👋 **Tidy** | Leaves when everyone else leaves, or after 5 minutes with nothing playing. Old panels turn into notes like "⏭️ @Kavin skipped this song". |
| 🩹 **Self-healing** | Restarts itself after a crash, reconnects ~5 s after the PC wakes from sleep, and updates yt-dlp on every start. |

### Commands

| Command | What it does |
|---|---|
| `/play <song or link>` | Search (with live suggestions) or play a link |
| `/nowplaying` | Post the control panel again at the bottom of the chat |
| `/lyrics` | Show the words of the current song |
| `/queue` | What's playing and what's next |
| `/skip` · `/pause` · `/resume` · `/stop` | The usual (the panel buttons do the same) |

---

<a id="how"></a>
## 🔄 How a song gets to your ears

```mermaid
flowchart LR
    U["👤 /play blinding li"] -->|as you type| S["🔎 YouTube Music<br/>suggestions"]
    U -->|enter| Q{"Link or<br/>song name?"}
    Q -->|name| M["🎵 Songs search<br/>top 3 + buttons"]
    Q -->|Spotify link| SP["📃 Spotify embed page<br/>titles + artists"]
    Q -->|YouTube / other link| YT["🔗 song info<br/>or yt-dlp"]
    M --> P["🎛️ Player queue"]
    SP -->|matched just<br/>before playing| P
    YT --> P
    P --> A["🎧 yt-dlp → FFmpeg<br/>→ Opus"]
    A --> V["🔒 Discord voice<br/>end-to-end encrypted"]
    P -->|queue empty| R["♾️ Autoplay:<br/>similar songs"]
    R --> P
```

### The audio pipeline

```mermaid
flowchart LR
    Y["yt-dlp<br/>best audio, piped"] --> F["FFmpeg<br/>48 kHz stereo → Opus 128 kbps"]
    F --> O["Ogg/Opus stream"]
    O --> D["@discordjs/voice<br/>+ DAVE encryption"]
    D --> C(("🔊 voice<br/>channel"))
```

Nothing is saved to disk: audio flows from YouTube through two pipes straight into the voice channel.

---

<a id="decisions"></a>
## 🧠 Design decisions

<details open>
<summary><b>1. Songs, not videos</b>: searching YouTube Music's Songs section</summary>

<br>

The bot calls the same search YouTube Music's own website uses, with its **Songs** filter. It returns official studio
recordings ("Art Tracks") with the artist, album and length, in **~0.5 s**, compared with **~2.7 s** for a yt-dlp search
that returns titles only. If that search ever fails, Sonora falls back to yt-dlp's YouTube Music search, then plain YouTube.

| `/play blinding lights` | Plain YouTube | Sonora |
|---|---|---|
| Top result | The Weeknd - Blinding Lights **(Official Video)**, 4:23 | **Blinding Lights**, The Weeknd · After Hours, 3:22 |
| What you hear | Film intro, then the song | The album version |

</details>

<details>
<summary><b>2. Starting fast</b>: from 9.7 s to 2.5 s before the first sound</summary>

<br>

Timing every step of yt-dlp found three delays:

| Step | Before | After | Fix |
|---|:---:|:---:|---|
| YouTube's player "ad wait" | **5.0 s** | 0 s | The default player clients get a forced *"Sleeping 5.00 seconds as required by the site"*. The `visionos` client doesn't, so Sonora tries it first and falls back to the defaults if it ever fails. |
| FFmpeg reading ahead | ~2 s | ~0 s | FFmpeg normally probes ~5 MB of input before starting; `-probesize 64k -analyzeduration 0` starts at the first bytes. |
| Joining voice, *then* fetching | ~2 s | overlapped | The download starts while the voice connection is still being set up. |

First audio arrives **~2.5 s** after a song is picked.

</details>

<details>
<summary><b>3. Spotify without the Spotify API</b>: embed pages and lazy matching</summary>

<br>

Spotify's audio can't be streamed by bots (it's DRM-protected), so Sonora reads **what** a link contains from Spotify's
public embed page (no account or API key) and plays the same songs from YouTube Music.

- An album or playlist link gives up to **100** songs (title, artists, length) in **~0.3 s**.
- Songs are **matched lazily**, one at a time just before each plays, so a 100-song playlist starts immediately.
- Each match is scored: exact title **+2** (partial +1), artist match **+2**, length within 10 s **+1**. The best of the top 5 wins.

</details>

<details>
<summary><b>4. Autoplay</b>: YouTube Music's radio for the last song</summary>

<br>

When the queue runs out, Sonora asks YouTube Music for the "up next" radio of the last song: **~50 similar songs in ~0.7 s**
(Blinding Lights → Starboy, STAY, As It Was, Sunflower…). Songs from the last 100 played are skipped, a song someone
queues always jumps ahead of autoplay, and each song a person asks for becomes the new starting point.

</details>

<details>
<summary><b>5. Lyrics and karaoke</b>: timed lyrics from LRCLIB</summary>

<br>

Lyrics come from [LRCLIB](https://lrclib.net), a free community database where many songs have a timestamp per line.
Titles are cleaned first (`Uyire Un Uyirena (From "Zero")` → `Uyire Un Uyirena`, `Starboy (feat. Daft Punk)` → `Starboy`), then a
three-step lookup runs: an exact title + artist + length match, then a search, then a looser search.

Karaoke edits one message as the song plays. It shows each line **0.6 s early** to cover Discord's display delay, and
only edits when the line actually changes. In testing, lines switched within half a second of being sung.

</details>

<details>
<summary><b>6. A panel that updates every second</b>, within Discord's rate limits</summary>

<br>

Discord allows a bot roughly **5 message edits per 5 seconds per channel**. The progress bar uses one edit a second;
while karaoke is on, the panel drops to one every 3 seconds so the lyrics keep their timing. Only **one edit is ever in
flight**: if Discord slows the bot down, the next tick is skipped instead of piling up, and a real change (pause, a new
song queued) is sent the moment the previous edit lands.

</details>

<details>
<summary><b>7. End-to-end-encrypted voice</b> (DAVE)</summary>

<br>

Discord now requires its DAVE end-to-end encryption on voice calls, so bots without it can't join. Sonora uses
`@discordjs/voice` 0.19 with `@snazzah/davey`, which has DAVE built in.

</details>

<details>
<summary><b>8. Staying up on a laptop</b></summary>

<br>

| Problem | Fix |
|---|---|
| Two copies running would answer every command twice | A local port works as a lock; a second copy exits immediately. |
| The PC sleeps, and Discord drops the bot | A 5-second timer that suddenly fires a minute late means the PC just woke up, so the bot restarts and is back in **~5 s**. |
| Windows delays Startup-folder programs by ~90 s | A scheduled task starts the bot the moment you sign in (`scripts/install-autostart.ps1`). |
| Crashes, or no internet yet at boot | A small launcher restarts the bot after a crash; login retries every 15 s until the internet is up. |

</details>

---

<a id="screenshots"></a>
## 📸 Screenshots

<div align="center">

**The control panel**: one message with every control, and a progress bar that updates every second<br>
<img src="docs/screenshots/panel.png" alt="Now-playing control panel with progress bar and buttons" width="620">

<br>

**Suggestions while you type** `/play`: 🔎 phrases open the top-3 menu, 🎵 songs play straight away<br>
<img src="docs/screenshots/suggestions.png" alt="Search suggestions while typing /play" width="620">

<br>

| Pick one of the top 3 | A Spotify album |
|:---:|:---:|
| <img src="docs/screenshots/search.png" alt="Top-3 search menu with buttons" width="400"> | <img src="docs/screenshots/playlist.png" alt="Spotify album added to the queue" width="400"> |
| **Karaoke** <sub>(lyrics blurred here for copyright)</sub> | **Lyrics** <sub>(blurred here for copyright)</sub> |
| <img src="docs/screenshots/karaoke.png" alt="Karaoke mode" width="400"> | <img src="docs/screenshots/lyrics.png" alt="Lyrics" width="400"> |

<sub>Captured at 150% zoom as lossless PNGs.</sub>

</div>

---

<a id="website"></a>
## 🌐 The website

**[sonora-bot.vercel.app](https://sonora-bot.vercel.app)** lets people try Sonora before adding it.

<div align="center">
<img src="docs/screenshots/website-demo.jpg" alt="The working demo on the website, with the control panel and karaoke" width="92%">
</div>

- **A working demo.** Type in a pretend Discord channel, pick from the top 3 and use all 9 buttons, the queue and karaoke. Its five songs are made up, and the browser plays them note by note.
- **A record you can press.** It plays The Weeknd's official album uploads in YouTube's own player. Nothing loads from YouTube until it's pressed.
- **Both ways to get it.** Add the shared bot, or download it and follow four steps with commands to copy for Windows, Mac or Linux.

It is plain HTML, CSS and JavaScript in [`site/`](site), with no build step. Vercel publishes it on every push. To run it locally: `python -m http.server 8012 --directory site`.

---

<a id="run"></a>
## 🚀 Run it

**Just want to use it?** [Add the shared bot to your server](https://discord.com/oauth2/authorize?client_id=1568948605593591808&scope=bot+applications.commands&permissions=3165184). It runs on one PC, so it's offline when that PC is off. For music at any time, run your own copy:

**You need:** [Node.js 22.12+](https://nodejs.org) and a Discord server where you can add bots.

### 1. Create the bot on Discord

1. Open the [Discord Developer Portal](https://discord.com/developers/applications) → **New Application**, and give it a name.
2. **Bot** tab → **Reset Token** → copy the token. (No privileged intents are needed.)
3. Invite it to your server. Replace `APP_ID` with the *Application ID* from **General Information**:

   ```
   https://discord.com/oauth2/authorize?client_id=APP_ID&scope=bot+applications.commands&permissions=3165184
   ```

   (`3165184` = View Channels, Send Messages, Embed Links, Connect, Speak.)

### 2. Install and start

```bash
git clone https://github.com/krishkavin7512/Sonora.git
cd Sonora
npm install
```

Get yt-dlp into `bin/` (the bot keeps it updated after that):

```bash
# Windows
powershell -ExecutionPolicy Bypass -File scripts/get-yt-dlp.ps1
# macOS / Linux
mkdir -p bin
curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_macos -o bin/yt-dlp   # Linux: yt-dlp_linux
chmod +x bin/yt-dlp
```

Copy `.env.example` to `.env`, paste your token after `DISCORD_TOKEN=`, then:

```bash
npm start
```

When the log says `Sonora is ready`, join a voice channel and type `/play`. FFmpeg comes bundled; nothing else to install.

### 3. Keep it running (Windows, optional)

```powershell
powershell -ExecutionPolicy Bypass -File scripts/install-autostart.ps1
```

This starts the bot hidden every time you sign in, and adds **Start Sonora** / **Stop Sonora** shortcuts to your Desktop.
`-Remove` undoes it. The log is in `logs/bot.log`.

### Tests

```bash
npm test                 # 28 offline tests
LIVE=1 npm test          # + 5 checks against YouTube Music, Spotify and LRCLIB (PowerShell: $env:LIVE=1; npm test)
```

### Project structure

```
src/
  index.js       slash commands, suggestions, buttons, startup and crash/sleep handling
  player.js      voice connection, queue, control panel, loop/shuffle, autoplay, karaoke
  youtube.js     YouTube Music search/suggestions/radio, Spotify links, yt-dlp + FFmpeg streaming
  lyrics.js      LRCLIB lookup and timed-lyrics parsing
  ui.js          every message the bot sends
  commands.js    the slash command definitions
scripts/         yt-dlp download, auto-start install, profile picture and bot-name changes
tests/           node:test suites (offline + live)
site/            the website (sonora-bot.vercel.app)
run-hidden.vbs   hidden launcher that restarts the bot if it crashes (Windows)
```

---

<a id="limits"></a>
## ⚠️ What it can't do

- **It runs on your machine.** When your PC is off or asleep, the bot is offline.
- **Cloud servers are a poor fit.** YouTube often blocks data-centre IPs ("Sign in to confirm you're not a bot"), so a home connection works best.
- **It relies on unofficial endpoints.** The YouTube Music and Spotify embed endpoints aren't public APIs and can change; yt-dlp updates itself, but the search code may need a fix one day.
- **Lyrics depend on LRCLIB.** Popular songs are well covered. Some regional songs are missing, or have the wrong language's words filed under the title.
- **100 songs per link**, and **one voice channel per server** at a time.
- **Personal use.** It streams from YouTube for you and your friends; respect YouTube's and Discord's terms.

---

<div align="center">

MIT License © 2026 Kavin Krish · [Terms of Service](TERMS.md) · [Privacy Policy](PRIVACY.md)

</div>
