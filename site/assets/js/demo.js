// A pretend Discord channel that behaves like the real bot: same flow, same buttons, same wording.
import { SONGS } from "./songs.js";
import { reduced } from "./fx.js";

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const YOU = '<span class="at">@you</span>', by = (s) => `${s.artist} · ${s.album}`;
const LOOP = { off: "Off", song: "This song", queue: "Whole queue" };

export function buildDemo(deck) {
  const log = $("#log"), q = $("#q"), sug = $("#sug");
  let queue = [], loop = "off", autoplay = true, karaoke = false, panel = null, kar = null, cur = null, picker = null, sel = -1, items = [], recent = [];

  const post = (use, html, only) => {
    const near = log.scrollHeight - log.scrollTop - log.clientHeight < 140;
    const m = document.createElement("div"); m.className = "msg";
    m.innerHTML = `<img src="assets/img/avatar.png" alt="" width="40" height="40">${use ? `<div class="msg__use"><b>you</b> used <b>${use}</b></div>` : ""}<div style="grid-column:2;min-width:0"><div class="msg__who">Sonora<em>APP</em></div><div class="body">${html}</div>${only ? '<div class="msg__only">Only you can see this</div>' : ""}</div>`;
    log.append(m); while (log.children.length > 24) { const old = [...log.children].find((x) => x !== panel && x !== kar && x !== picker); if (!old || old === m) break; old.remove(); }
    if (near || use || only) down();
    return m;
  };
  const down = () => { log.scrollTo({ top: log.scrollHeight, behavior: reduced ? "auto" : "smooth" }); };
  const set = (m, html) => { if (m) $(".body", m).innerHTML = html; };
  const emb = (html, art) => `<div class="emb${art ? " emb--art" : ""}">${art ? `<img class="emb__art" src="${art}" alt="">` : ""}${html}</div>`;
  const small = (head, s) => emb(`<div class="emb__a">${head}</div><b style="color:var(--dc-link)">${s.title}</b><br><code>${mmss(s.duration)}</code> · ${by(s)} · requested by ${YOU}`, s.art);
  const note = (t) => emb(t);

  // ---- the control panel ----
  const btn = (id, label, cls = "", name = "") => `<button data-c="${id}" class="${cls}"${name ? ` aria-label="${name}"` : ""}>${label}</button>`;
  function panelHtml() {
    const s = cur.song, p = deck.paused;
    const next = queue[0] ? `Next: ${queue[0].song.title}` : autoplay ? "Next: a similar song" : "Nothing queued next";
    return emb(`<div class="emb__a">${p ? "⏸️ Paused" : "▶️ Now playing"}</div><div class="emb__t">${s.title}</div>${by(s)}<div class="bar"><code class="el">0:00</code><i></i><code>${mmss(s.duration)}</code></div>${cur.auto ? "♾️ picked by autoplay" : `requested by ${YOU}`}<div class="emb__f">🔁 Loop: ${LOOP[loop]} · ${next}${queue.length > 1 ? ` · ${queue.length} songs queued` : ""}</div>`, s.art) +
      `<div class="row">${btn("pause", "⏯️", p ? "suc" : "", p ? "Resume" : "Pause")}${btn("skip", "⏭️", "pri", "Skip")}${btn("stop", "⏹️", "dan", "Stop and leave")}${btn("loop", loop === "song" ? "🔂" : "🔁", loop === "off" ? "" : "suc", `Loop: ${LOOP[loop]}`)}${btn("shuffle", "🔀", "", "Shuffle the queue")}</div>` +
      `<div class="row">${btn("lyrics", "📜 Lyrics")}${btn("karaoke", karaoke ? "🎤 Karaoke: on" : "🎤 Karaoke", karaoke ? "suc" : "")}${btn("autoplay", autoplay ? "♾️ Autoplay: on" : "♾️ Autoplay: off", autoplay ? "suc" : "")}${btn("queue", "📋 Queue")}</div>`;
  }
  function draw() {
    if (!panel || !cur) return;
    const had = panel.contains(document.activeElement) ? document.activeElement.dataset.c : null;
    set(panel, panelHtml()); tick(); if (had) $(`[data-c="${had}"]`, panel)?.focus({ preventScroll: true });
  }
  let line = -2;
  function tick() {
    if (!cur || !deck.song) return;
    const t = deck.elapsed, bar = panel && $(".bar i", panel);
    if (bar) { bar.style.setProperty("--p", (t / cur.song.duration) * 100 + "%"); $(".el", panel).textContent = mmss(t); }
    if (kar) { const L = cur.song.synced, i = L.findLastIndex((l) => l.at - .6 <= t); if (i !== line) { line = i; set(kar, karHtml(i)); } }
  }
  const karHtml = (i) => { const L = cur.song.synced; return emb(`<div class="emb__a">🎤 Karaoke · ${cur.song.title}</div><div class="kar"><small>${i >= 1 ? L[i - 1].text : "♪"}</small><strong>${i >= 0 ? L[i].text : "♪ ♪ ♪"}</strong>${[1, 2].map((k) => L[i + k] ? `<span>${L[i + k].text}</span>` : "").join("")}</div>`); };
  function endKaraoke(text) { if (kar) { if (text) set(kar, note(text)); else kar.remove(); kar = null; } line = -2; }

  // ---- playing ----
  function start(item) {
    cur = item; recent = [item.song.id, ...recent.filter((x) => x !== item.song.id)].slice(0, 3);
    endKaraoke(); panel?.remove(); $("#inVoice").hidden = false;
    deck.play(item.song);
    if (karaoke) { kar = post("", karHtml(-1)); }
    panel = post("", panelHtml()); down();
  }
  const similar = () => SONGS.filter((s) => !recent.includes(s.id) && s.id !== cur?.song.id).sort(() => Math.random() - .5)[0];
  function advance(skipping) {
    const was = cur;
    if (loop === "song" && !skipping) return start(was);
    if (loop === "queue") queue.push({ ...was });
    const next = queue.shift() ?? (autoplay ? { song: similar(), auto: true } : null);
    if (next) return start(next);
    quiet(); 
  }
  function quiet() { panel?.remove(); panel = null; endKaraoke(); cur = null; deck.stop(); }
  function leave() { panel = null; endKaraoke(); cur = null; queue = []; loop = "off"; $("#inVoice").hidden = true; deck.stop(); }
  deck.addEventListener("ended", () => advance(false));
  deck.addEventListener("change", draw);

  async function enqueue(song, m) {
    if (cur) { queue.push({ song }); set(m, small(`➕ Added to queue · position ${queue.length}`, song)); draw(); return; }
    set(m, small("▶️ Starting now", song)); start({ song });
  }
  const nothing = () => post("", note("Nothing is playing right now."), true);
  const upNext = () => queue[0] ? `<br>Up next: <b>${queue[0].song.title}</b>` : autoplay ? "<br>Up next: a similar song (autoplay)" : "<br>The queue is empty now.";

  const act = {
    pause() { deck.paused ? deck.resume() : deck.pause(); },
    skip() { set(panel, note(`⏭️ ${YOU} skipped this song.${upNext()}`)); panel = null; advance(true); },
    stop() { set(panel, note(`⏹️ ${YOU} stopped the music, cleared the queue and I left the voice channel.`)); leave(); },
    loop() { loop = { off: "song", song: "queue", queue: "off" }[loop]; draw(); },
    shuffle() { if (queue.length < 2) return post("", note("There need to be at least 2 songs in the queue to shuffle."), true); queue = queue.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); draw(); post("", note(`🔀 Shuffled ${queue.length} songs.`), true); },
    autoplay() { autoplay = !autoplay; draw(); },
    karaoke() { karaoke = !karaoke; if (karaoke) { line = -2; kar = post("", karHtml(-1)); tick(); } else endKaraoke(); draw(); down(); },
    lyrics(use = "") { post(use, emb(`<div class="emb__a">📜 ${cur.song.title} · ${cur.song.artist}</div><div class="words">${cur.song.synced.map((l) => l.text).join("\n")}</div>`), !use); },
    queue(use = "") {
      const up = queue.length ? `<br><br><b>Up next</b><br>${queue.slice(0, 10).map((x, i) => `<code>${i + 1}.</code> ${x.song.title} <code>${mmss(x.song.duration)}</code>`).join("<br>")}` : autoplay ? "<br><br>Nothing queued. Autoplay will pick a similar song next." : "<br><br>Nothing queued after this song.";
      post(use, emb(`<div class="emb__a">🎶 Queue</div><b>${deck.paused ? "⏸️ Paused" : "▶️ Now playing"}</b><br>${cur.song.title} <code>${mmss(deck.elapsed)} / ${mmss(cur.song.duration)}</code>${up}<div class="emb__f">Loop: ${LOOP[loop]} · Autoplay: ${autoplay ? "on" : "off"}</div>`), !use);
    },
  };
  log.addEventListener("click", (e) => {
    const c = e.target.closest("[data-c]"), p = e.target.closest("[data-pick]");
    if (c) return cur ? act[c.dataset.c]() : nothing();
    if (p) picker?._go(p.dataset.pick);
  });

  // ---- searching ----
  const norm = (s) => s.toLowerCase().replace(/[^a-z0-9 ]/g, "");
  function find(text) {
    const words = norm(text).split(" ").filter(Boolean);
    return SONGS.map((s, i) => { const t = norm(s.title), all = norm(`${s.title} ${s.artist} ${s.album} ${s.tags}`); return [words.reduce((n, w) => n + (t.split(" ").some((x) => x.startsWith(w)) ? 3 : all.split(" ").some((x) => x.startsWith(w)) ? 1.5 : 0), 0), i, s]; }).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  }
  function suggest() {
    const text = q.value.trim(), cmd = text.startsWith("/");
    const hits = text ? find(text).filter((x) => x[0]) : SONGS.map((s) => [1, 0, s]);
    items = cmd ? [] : [...(text ? hits.slice(0, 2).map(([, , s]) => ({ label: `🔎 ${s.title.toLowerCase()}`, text: s.title })) : []), ...hits.map(([, , s]) => ({ label: `🎵 ${s.title} — ${s.artist}`, song: s }))].slice(0, 6);
    sel = -1; if (!items.length) return close();
    sug.innerHTML = `<li class="hd" role="presentation">${text ? `Options matching ${esc(text)}` : "Songs in this demo"}</li>` + items.map((x, i) => `<li role="option" id="o${i}" data-i="${i}" aria-selected="false">${x.label}</li>`).join("");
    sug.hidden = false; q.setAttribute("aria-expanded", "true"); q.removeAttribute("aria-activedescendant");
  }
  function close() { sug.hidden = true; items = []; sel = -1; q.setAttribute("aria-expanded", "false"); q.removeAttribute("aria-activedescendant"); }
  function move(d) { if (!items.length) return suggest(); sel = (sel + d + items.length + (sel < 0 && d < 0 ? 1 : 0)) % items.length; sug.querySelectorAll("[data-i]").forEach((l, i) => { l.classList.toggle("on", i === sel); l.setAttribute("aria-selected", i === sel); }); q.setAttribute("aria-activedescendant", "o" + sel); }
  const choose = (x) => { q.value = ""; close(); x.song ? direct(x.song) : search(x.text); };

  async function direct(song) { const m = post("/play", note("Sonora is thinking…")); await wait(400); enqueue(song, m); }
  async function search(text) {
    const m = post("/play", note("Sonora is thinking…")); await wait(500);
    const r = find(text), hit = r[0][0] > 0, three = r.slice(0, 3).map((x) => x[2]);
    set(m, emb(`<div class="emb__a" style="font-size:16px">🎵 Songs matching “${esc(text)}”</div>${hit ? "" : "<small>This demo only knows five songs. Here are three. The real bot searches everything.</small>"}<div class="res">${three.map((s, i) => `<div><b>${i + 1}.</b> <b style="color:var(--dc-link)">${s.title}</b> <code>${mmss(s.duration)}</code><small>↳ ${by(s)}</small></div>`).join("")}</div><div class="emb__f">Pick a song below · this menu expires in 60 seconds</div>`) + `<div class="row">${[1, 2, 3].map((n) => `<button class="pri" data-pick="${n}" aria-label="Play ${three[n - 1].title}">${n}</button>`).join("")}<button data-pick="x">✖️ Cancel</button></div>`);
    if (picker) { clearTimeout(picker._t); set(picker, note("✖️ Search cancelled.")); }
    picker = m; down();
    const end = () => { clearTimeout(m._t); if (picker === m) picker = null; };
    m._t = setTimeout(() => { end(); set(m, note("⌛ No song was picked within 60 seconds. Use /play to search again.")); }, 60000);
    m._go = async (k) => { end(); if (k === "x") return set(m, note("✖️ Search cancelled.")); const s = three[k - 1]; set(m, small("⏳ Loading…", s)); await wait(450); enqueue(s, m); };
  }
  function command(raw) {
    const [c, ...rest] = raw.slice(1).toLowerCase().split(" ");
    if (c === "play") return rest.length ? search(raw.slice(6)) : post("/play", note("Type a song after /play."), true);
    if (!["nowplaying", "lyrics", "queue", "skip", "pause", "resume", "stop"].includes(c)) return post("", note("Sonora knows /play, /nowplaying, /lyrics, /queue, /skip, /pause, /resume and /stop."), true);
    if (!cur) return nothing();
    if (c === "nowplaying") { panel?.remove(); panel = post("/nowplaying", panelHtml()); tick(); }
    else if (c === "lyrics" || c === "queue") act[c]("/" + c);
    else if (c === "pause" || c === "resume") { deck[c](); post("/" + c, note(c === "pause" ? `⏸️ Paused <b>${cur.song.title}</b>. Use /resume to continue.` : `▶️ Resumed <b>${cur.song.title}</b>.`)); }
    else if (c === "skip") { post("/skip", note(`⏭️ Skipped <b>${cur.song.title}</b>${upNext()}`)); advance(true); }
    else { panel?.remove(); post("/stop", note("⏹️ Stopped, cleared the queue and left the voice channel.")); leave(); }
  }

  q.addEventListener("input", suggest); q.addEventListener("focus", suggest); q.addEventListener("click", () => sug.hidden && suggest());
  q.addEventListener("blur", () => setTimeout(close, 150));
  q.addEventListener("keydown", (e) => { if (e.key === "ArrowDown") { e.preventDefault(); move(1); } else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); } else if (e.key === "Escape") close(); });
  sug.addEventListener("pointerdown", (e) => { const l = e.target.closest("[data-i]"); e.preventDefault(); if (l) choose(items[l.dataset.i]); });
  $("#form").addEventListener("submit", (e) => { e.preventDefault(); if (sel >= 0) return choose(items[sel]); const t = q.value.trim(); if (!t) return q.focus(); q.value = ""; close(); t.startsWith("/") ? command(t) : search(t); });
  $("#mute").addEventListener("click", (e) => { deck.mute(!deck.muted); e.target.textContent = `Sound: ${deck.muted ? "off" : "on"}`; e.target.setAttribute("aria-pressed", deck.muted); });
  setInterval(tick, 250);

  post("", note("👋 Hi! Type a song in the box below. Try <b>rain</b>, <b>bus</b> or <b>mango</b>. You can also type commands, like <b>/queue</b>."));
  return { toggle() { if (!cur) direct(SONGS[0]); else deck.paused ? deck.resume() : deck.pause(); } };
}
