// The hero record plays The Weeknd through YouTube's own player: official album uploads, the same ones the bot finds.
// Nothing is loaded from YouTube until the record is pressed. If it can't load, the built-in demo tune plays instead.
const TRACKS = [
  ["J7p4bzqLvCw", "Blinding Lights", "After Hours"],
  ["RmYCOm4ehKs", "Save Your Tears", "After Hours"],
  ["3_g2un5M350", "Starboy", "Starboy"],
  ["QLCpqdqeoII", "Die For You", "Starboy"],
  ["GfiJowcJiVw", "The Hills", "Beauty Behind The Madness"],
  ["WxYgXmZ9xh8", "After Hours", "After Hours"],
  ["ricvj03PHSU", "Can't Feel My Face", "Beauty Behind The Madness"],
  ["qPRNIHxLhmc", "I Feel It Coming", "Starboy"],
];
const $ = (s) => document.querySelector(s);

let api;
const loadApi = () => api ??= new Promise((ok, no) => {
  if (window.YT?.Player) return ok(window.YT);
  window.onYouTubeIframeAPIReady = () => ok(window.YT);
  const s = Object.assign(document.createElement("script"), { src: "https://www.youtube.com/iframe_api", onerror: () => no(new Error("blocked")) });
  document.head.append(s); setTimeout(() => no(new Error("too slow")), 9000);
}).catch((e) => { api = null; throw e; });

export function buildDisc(deck, demo) {
  const box = $("#deck"), rec = $("#record"), hint = $("#hint"), card = $("#yt"), title = $("#ytTitle"), album = $("#ytAlbum");
  let player = null, open = false, playing = false, i = 0, failed = 0, message = "", stand = null;

  const draw = () => {
    const demoOn = !!deck.song && !deck.paused, on = playing || demoOn;
    box.classList.toggle("on", on); box.classList.toggle("has-yt", open); card.hidden = !open;
    hint.textContent = message || (deck.song && !open ? `${demoOn ? "Playing" : "Paused"}: ${deck.song.title}` : "Press the record");
    rec.setAttribute("aria-label", playing ? "Pause The Weeknd" : open ? "Resume The Weeknd" : "Play The Weeknd");
    title.textContent = TRACKS[i][1]; album.textContent = `The Weeknd · ${TRACKS[i][2]}`;
  };
  const go = (n) => { i = (n + TRACKS.length) % TRACKS.length; player?.loadVideoById?.(TRACKS[i][0]); draw(); };
  function close() { open = playing = false; player?.destroy?.(); player = null; $("#ytFrame").innerHTML = '<div id="ytPlayer"></div>'; draw(); }
  function giveUp() { close(); message = "YouTube didn't load, so here's a demo tune"; stand = null; if (!deck.song || deck.paused) demo.toggle(); draw(); }

  async function start() {
    open = true; failed = 0; message = ""; draw();
    card.scrollIntoView({ block: "nearest", behavior: "smooth" });
    let YT; try { YT = await loadApi(); } catch { if (open) giveUp(); return; }
    if (!open || player) return;
    player = new YT.Player("ytPlayer", {
      host: "https://www.youtube-nocookie.com", width: "100%", height: "100%", videoId: TRACKS[i][0],
      playerVars: { autoplay: 1, playsinline: 1, rel: 0, origin: location.origin },
      events: {
        onReady: (e) => e.target.playVideo(),
        onStateChange: ({ data }) => {
          if (data === 1) { playing = true; failed = 0; deck.pause(); } else if (data === 2) playing = false; else if (data === 0) return go(i + 1);
          draw();
        },
        onError: () => { if (++failed >= TRACKS.length) giveUp(); else go(i + 1); },
      },
    });
  }

  rec.addEventListener("click", () => {
    deck.pause();
    if (!open) return start();
    if (!player?.getPlayerState) return; // still loading
    playing ? player.pauseVideo() : player.playVideo();
  });
  $("#ytPrev").addEventListener("click", () => go(i - 1));
  $("#ytNext").addEventListener("click", () => go(i + 1));
  $("#ytClose").addEventListener("click", () => { close(); rec.focus({ preventScroll: true }); });
  // The page can't follow the pointer inside YouTube's frame, so the custom ring steps aside there
  card.addEventListener("pointerenter", () => document.body.classList.add("on-frame"));
  card.addEventListener("pointerleave", () => document.body.classList.remove("on-frame"));
  // One thing plays at a time: starting a demo song pauses YouTube
  deck.addEventListener("change", () => { // Keep the explanation up for the stand-in tune, then drop it when another song starts
    if (deck.song) { stand ??= deck.song; if (deck.song !== stand) message = ""; }
    if (deck.song && !deck.paused && playing) player.pauseVideo();
    draw();
  });
  deck.addEventListener("ended", draw);
  draw();
}
