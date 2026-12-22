import { reduced, capturing, cursor, initReveals, magnetic, marquee, splitWords, slidingPill, toast } from "./fx.js";
import { Deck } from "./songs.js";
import { buildDemo } from "./demo.js";
import { buildDisc } from "./disc.js";

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
// View channels, send messages, embed links, connect, speak.
const invite = (id) => `https://discord.com/oauth2/authorize?client_id=${id}&scope=bot+applications.commands&permissions=3165184`;
const SHARED = "1568948605593591808";

$$("[data-invite]").forEach((a) => { a.href = invite(SHARED); a.target = "_blank"; a.rel = "noopener"; });
splitWords($("#heroTitle"), capturing ? 0 : 500);
const deck = new Deck(), demo = buildDemo(deck);
buildDisc(deck, demo); voiceRing(); waves(); install();
const words = ["/play", "/nowplaying", "/lyrics", "/queue", "/skip", "/pause", "/resume", "/stop"];
$("#marquee").innerHTML = [...words, ...words, ...words, ...words].map((w) => `<span>${w}</span>`).join("");
if (!reduced) marquee($("#marquee"));
cursor(); initReveals(); $$("[data-magnetic]").forEach((b) => magnetic(b)); nav(); done();

/** The green ring around the bot in the demo's voice channel follows the sound. */
function voiceRing() { const t = $(".talk"), loop = () => { if (deck.song) t.style.setProperty("--lv", deck.level.toFixed(2)); requestAnimationFrame(loop); }; loop(); }

/** Two bars on one time scale: the song in orange, the video's extra minute in pale pink. */
function waves() {
  const FULL = 263, all = $$("canvas.wave");
  const amp = (t) => { const s = Math.sin(t * 12.9898) * 43758.5453, r = s - Math.floor(s), body = t < 14 ? .3 + t / 45 : t > 188 && t < 202 ? .75 - (t - 188) / 26 : .62 + .22 * Math.sin(t / 11); return Math.min(1, body * (.55 + .6 * r)); };
  const draw = () => all.forEach((c) => {
    const w = c.clientWidth, h = c.clientHeight, d = Math.min(2, devicePixelRatio || 1), g = c.getContext("2d"), len = +c.dataset.len, song = +c.dataset.song;
    if (!w) return; c.width = w * d; c.height = h * d; g.scale(d, d);
    const step = w < 600 ? 5 : 7, n = Math.floor((w * len) / FULL / step);
    for (let i = 0; i < n; i++) { const t = (i * step * FULL) / w, extra = t >= song, a = (extra ? .25 + .3 * Math.abs(Math.sin(t * 7)) : amp(t)) * h; g.fillStyle = extra ? "#7d4a5c" : "#ff9a3a"; g.beginPath(); g.roundRect(i * step, (h - a) / 2, step - 3, a, 2); g.fill(); }
    if (len > song && w > 500) { g.fillStyle = "#e2c9c1"; g.font = '600 14px "Figtree", sans-serif'; g.fillText("61 seconds longer", (w * song) / FULL + 2, 14); }
  });
  draw(); document.fonts?.ready.then(draw); addEventListener("resize", draw);
}

function install() {
  const DL = "https://github.com/yt-dlp/yt-dlp/releases/latest/download/";
  const unix = (file, open) => [`npm install\nmkdir -p bin\ncurl -L ${DL}${file} -o bin/yt-dlp\nchmod +x bin/yt-dlp`, `cp .env.example .env\n${open} .env`];
  const OS = { win: ["npm install\npowershell -ExecutionPolicy Bypass -File scripts\\get-yt-dlp.ps1", "copy .env.example .env\nnotepad .env"], mac: unix("yt-dlp_macos", "open -e"), linux: unix("yt-dlp_linux", "nano") };
  const box = $("#os"), move = slidingPill(box, $(".tabs__pill", box), "button.active");
  const pick = (k) => { $$("button", box).forEach((x) => { x.classList.toggle("active", x.dataset.mode === k); x.setAttribute("aria-pressed", x.dataset.mode === k); }); move(); $("#cInstall").textContent = OS[k][0]; $("#cEnv").textContent = OS[k][1]; };
  $$("button", box).forEach((b) => b.addEventListener("click", () => pick(b.dataset.mode)));
  const ua = navigator.userAgent; pick(/Mac/.test(ua) ? "mac" : /Linux/.test(ua) && !/Android/.test(ua) ? "linux" : "win");
  document.fonts?.ready.then(move);
  $$("[data-copy]").forEach((b) => b.addEventListener("click", async () => {
    const pre = $("#" + b.dataset.copy);
    try { await navigator.clipboard.writeText(pre.textContent); b.textContent = "Copied"; } catch { getSelection().selectAllChildren(pre); b.textContent = "Selected"; }
    clearTimeout(b._t); b._t = setTimeout(() => { b.textContent = "Copy"; }, 1800);
  }));
  $("#inv").addEventListener("submit", (e) => {
    e.preventDefault(); const id = $("#appId").value.replace(/\D/g, "");
    if (id.length < 17 || id.length > 20) { $("#invNote").textContent = "That doesn't look right. An application ID is 17 to 20 digits long."; return; }
    $("#invNote").innerHTML = `<a href="${invite(id)}" target="_blank" rel="noopener">Open your bot's invite page</a>`;
  });
  $$("[data-download]").forEach((a) => a.addEventListener("click", () => toast("Downloading Sonora-main.zip")));
}

function nav() {
  const links = $$("#navLinks a"), pill = $(".nav__pill"), bar = $("#nav"), prog = $("#progress"); let last = 0, act;
  const on = () => {
    const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
    prog.style.transform = `scaleX(${max > 0 ? y / max : 0})`; bar.classList.toggle("hidden", y > last && y > 500); last = y;
    const a = links.filter((l) => $(l.getAttribute("href")).getBoundingClientRect().top < innerHeight * .4).at(-1);
    if (a !== act) { act = a; links.forEach((l) => l.classList.toggle("active", l === a)); if (a) { pill.style.width = a.offsetWidth + "px"; pill.style.transform = `translateX(${a.offsetLeft}px)`; } pill.style.opacity = a ? 1 : 0; }
  };
  addEventListener("scroll", on, { passive: true }); on();
}

function done() {
  const l = $("#loader"), end = () => { l.classList.add("done"); document.body.classList.remove("is-loading"); $("#heroTitle").classList.add("in"); setTimeout(() => l.remove(), 1100); };
  if (reduced) { l.remove(); document.body.classList.remove("is-loading"); $("#heroTitle").classList.add("in"); } else setTimeout(end, 900);
}
