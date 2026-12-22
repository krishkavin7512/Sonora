// Five made-up songs, played live in the browser with WebAudio. No recordings, no samples.
// Melody: one token per eighth note, two bars per line. 1-7 = scale step, ' = octave up, , = octave down, - = hold, . = rest.
const art = (bg, body) => "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="${bg}"/>${body}</svg>`);
const MIN = [0, 2, 3, 5, 7, 8, 10], MAJ = [0, 2, 4, 5, 7, 9, 11];

export const SONGS = [
  { id: "bus", title: "Last Bus, Front Seat", artist: "The Spare Umbrellas", album: "Exact Change Only", bpm: 100, root: 60, scale: MAJ, chords: [1, 5, 6, 4], lead: "keys", beat: "soft", tags: "night city ride drive",
    art: art("#0f4c5c", '<path d="M0 58h80v22H0z" fill="#0a2f3a"/><rect x="12" y="24" width="56" height="34" rx="6" fill="#ff9128"/><path d="M18 30h20v14H18zM42 30h20v14H42z" fill="#ffe9c7"/><circle cx="26" cy="60" r="6" fill="#111"/><circle cx="54" cy="60" r="6" fill="#111"/>'),
    lyrics: [["Last bus, front seat, city going by", "5 - 5 6 5 3 . 3 5 6 5 3 2 - - ."], ["The driver hums a tune I nearly know", "2 3 4 - 4 3 2 . 3 4 5 4 3 - - ."], ["Every red light gives the moon more sky", "5 5 6 5 1' - 6 . 5 6 5 3 5 - - ."], ["Every green one tells us time to go", "4 4 5 4 3 - 2 . 3 2 1 2 1 - - ."], ["Don't ring the bell, don't ring the bell", "1' - 1' 7 6 - - . 1' - 1' 7 5 - - ."], ["We can ride it one more stop", "4 5 6 - 5 - 3 - 2 - 2 3 1 - - -"]] },
  { id: "rain", title: "Rain on the Water Tank", artist: "Two Left Slippers", album: "Monsoon, Mostly", bpm: 84, root: 57, scale: MIN, chords: [1, 6, 3, 7], lead: "pluck", beat: "soft", tags: "monsoon thunder wind",
    art: art("#3d2c8d", '<g stroke="#a9b8ff" stroke-width="3" stroke-linecap="round"><path d="M14 8 8 24M32 6l-7 18M50 8l-7 18M68 6l-7 18"/></g><path d="M18 42h44v24H18z" fill="#ff9128"/><ellipse cx="40" cy="42" rx="22" ry="6" fill="#ffd9a0"/><path d="M22 66v14M58 66v14" stroke="#1b1147" stroke-width="5"/>'),
    lyrics: [["Rain on the water tank, tapping out a song", "5 - 5 4 3 4 5 - 5 4 3 2 3 - - ."], ["I know all the words and I get them all wrong", "3 4 5 - 5 4 3 . 4 3 2 1 2 - - ."], ["Let the gutters sing it, let the drains join in", "5 5 7 - 7 5 4 . 5 5 7 5 1' - - ."], ["Thunder on the drums and the wind on the tin", "7 7 5 - 5 4 3 . 4 4 3 2 1 - - ."], ["Rain, rain, play it again", "1' - - - 7 - - - 5 5 4 5 7 - - ."], ["I'll be listening to the end", "5 4 3 - 4 3 2 - 3 2 1 - 1 - - -"]] },
  { id: "floors", title: "Seven Floors, No Lift", artist: "Out of Order", album: "Stairs", bpm: 122, root: 62, scale: MIN, chords: [1, 1, 6, 7], lead: "synth", beat: "dance", tags: "dance party stairs up",
    art: art("#e8590c", '<path d="M4 76V64h14V52h14V40h14V28h14V16h16v60z" fill="#2a0d08"/><circle cx="26" cy="22" r="10" fill="#ffe08a"/>'),
    lyrics: [["One floor up and I'm feeling fine", "1 . 1 3 4 . 3 . 5 . 4 3 1 - . ."], ["Two floors up and I'm taking my time", "1 . 1 3 4 . 3 . 5 . 7 5 4 - . ."], ["Three, four, five, I can see the sky", "5 . 7 . 1' - . . 1' 7 5 4 5 - . ."], ["Six floors up and I wonder why", "5 . 7 . 1' - . . 7 5 4 3 4 - . ."], ["Seven floors up and there's nobody home", "1' - 7 1' . 7 5 . 4 5 7 5 4 - . ."], ["I left my keys on the ground floor", "3 4 5 . 4 . 3 . 1 . 7, . 1 - - -"]] },
  { id: "mango", title: "Mango Season", artist: "Aunty's Radio", album: "Summer Holidays", bpm: 108, root: 65, scale: MAJ, chords: [1, 4, 5, 4], lead: "pluck", beat: "bounce", tags: "summer sun holiday fruit",
    art: art("#1f7a4d", '<path d="M42 20c18 2 26 18 20 32-6 15-26 20-38 10-12-11-4-44 18-42z" fill="#ffc233"/><path d="M42 20c18 2 26 18 20 32-4 10-14 15-24 14 14-10 16-30 4-46z" fill="#ff7a1a"/><path d="M42 20c2-10 12-14 22-10-4 9-12 13-22 10z" fill="#0d3f28"/>'),
    lyrics: [["Yellow on the windowsill, yellow on my sleeve", "3 5 5 6 5 3 5 - 3 5 5 6 5 - - ."], ["Nobody who tasted one was ever first to leave", "4 6 6 1' 6 4 6 . 5 6 5 3 2 - - ."], ["Count them in the evening, one is always gone", "3 5 5 6 5 3 5 - 1' 6 5 3 5 - - ."], ["Everybody's guilty and the radio is on", "4 6 6 1' 6 4 3 . 2 3 2 1 1 - - ."], ["Mango season, stay a little longer", "1' - 6 - 5 6 - . 5 5 6 5 3 5 - ."], ["Mango season, sun a little stronger", "1' - 6 - 5 6 - . 4 4 3 2 1 1 - -"]] },
  { id: "tea", title: "Tea at 2 am", artist: "Two Left Slippers", album: "Monsoon, Mostly", bpm: 74, root: 58, scale: MAJ, chords: [1, 6, 4, 5], lead: "keys", beat: "brush", tags: "night late calm sleep study",
    art: art("#6f0b3b", '<path d="M18 40h38v18a14 14 0 0 1-14 14H32a14 14 0 0 1-14-14z" fill="#ffe9d8"/><path d="M56 45h5a8 8 0 0 1 0 16h-6" fill="none" stroke="#ffe9d8" stroke-width="5"/><path d="M28 32c-6-8 6-10 0-20M40 32c-6-8 6-10 0-20" fill="none" stroke="#ff9a3a" stroke-width="4" stroke-linecap="round"/>'),
    lyrics: [["Kettle on, the whole street sleeping", "3 - 4 5 - - 5 6 5 - 3 - 2 - - ."], ["Two cups out though it's only me", "1 - 2 3 - - 3 5 3 - 2 - 1 - - ."], ["All the thoughts that I was keeping", "4 - 5 6 - - 6 1' 6 - 5 - 4 - - ."], ["Float around like leaves of tea", "3 - 4 5 - - 4 - 3 - 2 - 2 - - ."], ["Morning can wait, morning can wait", "5 - 6 1' - - . . 5 - 6 1' - - . ."], ["There's a little left in the pot", "6 5 3 - 5 3 2 - 3 - 2 - 1 - - -"]] },
].map((s) => {
  const bar = 240 / s.bpm;
  return { ...s, bar, duration: bar * 16, synced: s.lyrics.map(([text], i) => ({ at: bar * (2 + i * 2), text })) };
});

const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const note = (s, deg, oct = 0) => { const i = deg - 1; return s.root + s.scale[((i % 7) + 7) % 7] + 12 * (Math.floor(i / 7) + oct); };

/** Turns a song into a sorted list of [seconds, kind, midi, seconds long]. */
function score(s) {
  const e = s.bar / 8, out = [];
  for (let b = 0; b < 16; b++) {
    const t = b * s.bar, c = s.chords[b % 4], last = b === 15;
    for (const d of [c, c + 2, c + 4]) out.push([t, "pad", note(s, d, d > 7 ? -1 : 0), s.bar * (last ? .9 : 1.02)]);
    const bass = note(s, c, -2);
    if (s.beat === "dance") for (let k = 0; k < 8; k++) out.push([t + k * e, "bass", bass + (k % 2 ? 12 : 0), e * .8]);
    else for (const [k, l] of s.beat === "bounce" ? [[0, 2], [3, 1], [4, 2], [6, 1.5]] : [[0, 3.4], [4, 2], [7, 1]]) out.push([t + k * e, "bass", bass, e * l]);
    if (b < 2 || b > 13) for (let k = 0; k < 8; k += 1) out.push([t + k * e, "arp", note(s, c + [0, 2, 4, 7, 4, 2, 4, 2][k]), e]);
    if (last) continue;
    const kick = { dance: [0, 2, 4, 6], bounce: [0, 3, 4], soft: [0, 5], brush: [0] }[s.beat], snare = s.beat === "brush" ? [4] : [2, 6];
    if (b > 0) { for (const k of kick) out.push([t + k * e, "kick"]); for (const k of snare) out.push([t + k * e, s.beat === "brush" ? "brush" : "snare"]); }
    for (let k = 0; k < 8; k++) if (s.beat === "dance" ? k % 2 : s.beat !== "brush" || k % 2 === 0) out.push([t + k * e, "hat", k % 2]);
  }
  s.lyrics.forEach(([, m], i) => {
    const tk = m.split(" ");
    tk.forEach((x, k) => {
      if (!/\d/.test(x)) return;
      let n = 1; while (tk[k + n] === "-") n++;
      out.push([s.bar * (2 + i * 2) + k * e, "lead", note(s, +x[0], x[1] === "'" ? 1 : x[1] === "," ? -1 : 0) + 12, e * n]);
    });
  });
  return out.sort((a, b) => a[0] - b[0]);
}

/** One deck: load a song, pause, resume, stop. The clock is the audio clock, so words and sound can't drift apart. */
export class Deck extends EventTarget {
  song = null; paused = false; muted = false; #ctx; #master; #meter; #bus; #events; #i; #t0; #timer; #noise; #buf;
  #boot() {
    const c = this.#ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.#master = c.createGain(); this.#master.gain.value = this.muted ? 0 : .8;
    const comp = c.createDynamicsCompressor(); this.#meter = c.createAnalyser(); this.#meter.fftSize = 256; this.#buf = new Uint8Array(128);
    this.#master.connect(comp); comp.connect(this.#meter); this.#meter.connect(c.destination);
    this.#noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.#noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  get elapsed() { return this.song ? Math.max(0, Math.min(this.song.duration, this.#ctx.currentTime - this.#t0)) : 0; }
  get level() { if (!this.song || this.paused || this.muted) return 0; this.#meter.getByteFrequencyData(this.#buf); let s = 0; for (let i = 1; i < 40; i++) s += this.#buf[i]; return Math.min(1, s / 39 / 170); }
  #emit(type) { this.dispatchEvent(new Event(type)); }
  async play(song) {
    if (!this.#ctx) this.#boot();
    this.#cut(); this.paused = false;
    this.#ctx.resume();
    this.#bus = this.#ctx.createGain(); this.#bus.connect(this.#master);
    this.song = song; this.#events = score(song); this.#i = 0; this.#t0 = this.#ctx.currentTime + .12;
    this.#timer = setInterval(() => this.#pump(), 60); this.#pump();
    this.#emit("change");
  }
  #cut() {
    clearInterval(this.#timer);
    if (!this.#bus) return;
    const b = this.#bus, t = this.#ctx.currentTime; this.#bus = null;
    b.gain.setValueAtTime(1, t); b.gain.linearRampToValueAtTime(0, t + .05); setTimeout(() => b.disconnect(), 250);
  }
  pause() { if (this.song && !this.paused) { this.paused = true; this.#ctx.suspend(); this.#emit("change"); } }
  resume() { if (this.song && this.paused) { this.paused = false; this.#ctx.resume(); this.#emit("change"); } }
  stop() { if (!this.song) return; this.#ctx.resume(); this.#cut(); this.song = null; this.paused = false; this.#emit("change"); }
  mute(on) { this.muted = on; if (this.#ctx) this.#master.gain.setTargetAtTime(on ? 0 : .8, this.#ctx.currentTime, .02); }
  #pump() {
    const c = this.#ctx, ahead = c.currentTime + (document.hidden ? 1.6 : .25);
    while (this.#i < this.#events.length && this.#t0 + this.#events[this.#i][0] < ahead) { const [t, k, a, l] = this.#events[this.#i++]; const at = this.#t0 + t; if (at > c.currentTime - .03) this.#hit(k, Math.max(at, c.currentTime), a, l); }
    if (c.currentTime - this.#t0 >= this.song.duration) { this.#cut(); this.song = null; this.#emit("ended"); }
  }
  #tone(type, f, t, len, vol, { a = .008, cut = 0, q = 1, det = 0, rel = .12 } = {}) {
    const c = this.#ctx, o = c.createOscillator(), g = c.createGain(); let out = g;
    o.type = type; o.frequency.value = f; o.detune.value = det;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.setTargetAtTime(vol * .55, t + a, Math.max(.06, len * .4)); g.gain.setTargetAtTime(0, t + Math.max(a, len - .02), rel / 3);
    o.connect(g);
    if (cut) { out = c.createBiquadFilter(); out.type = "lowpass"; out.Q.value = q; out.frequency.setValueAtTime(cut, t); out.frequency.exponentialRampToValueAtTime(Math.max(200, cut * .35), t + len); g.connect(out); }
    out.connect(this.#bus); o.start(t); o.stop(t + len + rel * 2);
  }
  #burst(t, len, vol, type, f) {
    const c = this.#ctx, s = c.createBufferSource(), g = c.createGain(), b = c.createBiquadFilter();
    s.buffer = this.#noise; b.type = type; b.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + len);
    s.connect(b); b.connect(g); g.connect(this.#bus); s.start(t, Math.random() * .5, len + .02);
  }
  #hit(kind, t, a, l) {
    if (kind === "lead") {
      const f = hz(a), v = this.song.lead;
      if (v === "keys") { this.#tone("triangle", f, t, l, .2, { rel: .3 }); this.#tone("sine", f * 2, t, l * .5, .05); }
      else if (v === "pluck") { this.#tone("sawtooth", f, t, Math.min(l, .5), .12, { cut: 2600, q: 3, rel: .25 }); this.#tone("sine", f, t, l, .1); }
      else { this.#tone("square", f, t, l, .06, { cut: 2400, q: 2 }); this.#tone("sawtooth", f, t, l, .06, { cut: 3000, det: 9 }); }
    } else if (kind === "pad") this.#tone("triangle", hz(a), t, l, .05, { a: .12, cut: 1400, rel: .5 });
    else if (kind === "arp") this.#tone("triangle", hz(a + 12), t, l, .07, { rel: .3 });
    else if (kind === "bass") { this.#tone("sine", hz(a + 12), t, l, .22); this.#tone("sawtooth", hz(a + 12), t, l, .05, { cut: 500 }); }
    else if (kind === "kick") { const c = this.#ctx, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + .12); g.gain.setValueAtTime(.42, t); g.gain.exponentialRampToValueAtTime(.001, t + .26); o.connect(g); g.connect(this.#bus); o.start(t); o.stop(t + .28); }
    else if (kind === "snare") { this.#burst(t, .14, .11, "highpass", 1500); this.#tone("triangle", 185, t, .07, .07); }
    else if (kind === "brush") this.#burst(t, .3, .035, "bandpass", 3000);
    else if (kind === "hat") this.#burst(t, .045, a ? .022 : .035, "highpass", 8000);
  }
}
