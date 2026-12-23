// What it sounds like: a fan far down a corridor, air over an edge, rubber, snow. All of it filtered noise and a few plain tones.
// Nothing exists before the first touch. Everything goes through one limiter.

export class Sound {
  constructor() {
    this.on = true; this.c = null; this.level = {};
    try { this.on = localStorage.getItem("will-it-fly.sound") !== "off"; } catch { /* private window */ }
  }

  // Call inside a gesture.
  wake() {
    if (!this.on) return;
    if (!this.c) { try { this._build(); } catch { this.c = null; return; } }
    if (this.c.state !== "running") this.c.resume().catch(() => {});
    this.out.gain.setTargetAtTime(0.8, this.c.currentTime, 0.15);
  }
  set(on) {
    this.on = on;
    try { localStorage.setItem("will-it-fly.sound", on ? "on" : "off"); } catch { /* fine */ }
    if (on) this.wake(); else this.rest(true);
  }
  rest(stop) {
    if (!this.c) return;
    this.out.gain.setTargetAtTime(0, this.c.currentTime, 0.05);
    clearTimeout(this.t);
    if (stop) this.t = setTimeout(() => { if (!this.on || document.hidden) this.c.suspend().catch(() => {}); }, 350);
  }

  _build() {
    const c = this.c = new (window.AudioContext || window.webkitAudioContext)();
    const lim = c.createDynamicsCompressor();
    lim.threshold.value = -10; lim.knee.value = 6; lim.ratio.value = 16; lim.attack.value = 0.002; lim.release.value = 0.16;
    this.out = c.createGain(); this.out.gain.value = 0;
    this.out.connect(lim); const last = c.createGain(); last.gain.value = 0.85; lim.connect(last); last.connect(c.destination);
    const n = c.sampleRate * 3, b = this.noise = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    for (let i = 0; i < 4000; i++) { const u = i / 4000; d[i] = d[i] * u + d[n - 4000 + i] * (1 - u); }   // no click where it repeats
    // the fan
    this.fan = this._air("lowpass", 190, 0.6);
    this.hum = c.createGain(); this.hum.gain.value = 0; this.hum.connect(this.out);
    for (const [f, a] of [[55, 0.5], [110.4, 0.22], [165.3, 0.07]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; g.gain.value = a; o.connect(g); g.connect(this.hum); o.start(); }
    this.wind = this._air("bandpass", 500, 0.7);      // over the edge
    this.torn = this._air("bandpass", 240, 1.6);      // the ragged part, when the air has let go
    this.rub = this._air("bandpass", 1500, 1.1);      // a pencil on the glass
  }
  _air(type, f, q) {
    const c = this.c, s = c.createBufferSource(), k = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.loop = true; k.type = type; k.frequency.value = f; k.Q.value = q; g.gain.value = 0;
    s.connect(k); k.connect(g); g.connect(this.out); s.start(0, Math.random() * 2);
    return { g: g.gain, f: k.frequency };
  }
  get live() { return this.on && this.c && this.c.state === "running"; }
  _to(p, v, tau = 0.09) { p.setTargetAtTime(v, this.c.currentTime, tau); }

  // once a frame
  tunnel(a) { if (this.live) { this._to(this.fan.g, 0.26 * a, 0.35); this._to(this.hum.gain, 0.085 * a, 0.35); } }
  pencil(v) { if (this.live) { this._to(this.rub.g, Math.min(0.2, v * 0.00018), 0.04); this._to(this.rub.f, 1100 + Math.min(1500, v), 0.05); } }
  // speed in metres per second, angle to the air in radians, turning rate
  flight(speed, alpha, w) {
    if (!this.live) return;
    const s = Math.min(1, speed / 9), a = Math.min(1, Math.abs(Math.sin(alpha)) * 1.6);
    this._to(this.wind.g, 0.80 * s * s * (1 - 0.4 * a) + 0.03); this._to(this.wind.f, 260 + 900 * s);
    const flap = 0.55 + 0.45 * Math.sin(performance.now() * 0.001 * (9 + 5 * Math.min(4, Math.abs(w))));
    this._to(this.torn.g, 1.0 * a * s * flap, 0.02); this._to(this.torn.f, 130 + 240 * s);
  }
  still() { if (this.c) { this._to(this.wind.g, 0, 0.25); this._to(this.torn.g, 0, 0.12); this._to(this.rub.g, 0, 0.05); } }

  _burst(type, f0, f1, q, gain, dur) {
    const c = this.c, t = c.currentTime, s = c.createBufferSource(), k = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; k.type = type; k.Q.value = q; k.frequency.setValueAtTime(f0, t); k.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(k); k.connect(g); g.connect(this.out); s.start(t, Math.random() * 2); s.stop(t + dur + 0.02);
  }
  _tone(type, f0, f1, gain, dur) {
    const c = this.c, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.out); o.start(t); o.stop(t + dur + 0.02);
  }
  stretch(m) { if (this.live) this._burst("bandpass", 500 + 700 * m, 620 + 900 * m, 9, 0.6, 0.06); }
  twang(m) { if (this.live) { this._tone("triangle", 190 + 90 * m, 92, 0.42, 0.42); this._burst("bandpass", 900, 2600, 1.2, 0.35, 0.16); } }
  snow(v) {
    if (!this.live) return;
    const k = Math.min(1, v / 9);
    this._tone("sine", 96, 42, 0.6 * k + 0.1, 0.22);
    this._burst("lowpass", 2600, 260, 0.5, 0.8 * k + 0.2, 0.5);
    this._burst("highpass", 2600, 4200, 0.5, 0.16 * k, 0.9);
  }
}
