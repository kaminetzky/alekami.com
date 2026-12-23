// A low chord that follows the clocks. The low voices keep the pace of the far clock as the
// faller sees it, so they sink. The high voices follow the blue edge of the ring, sqrt(27)/r, so they climb.
// At the end both stop dead.
const LOW = [[55, 0.5, "sine"], [55.21, 0.4, "triangle"], [82.41, 0.3, "triangle"], [110.3, 0.26, "sawtooth"], [109.8, 0.22, "sawtooth"], [164.6, 0.13, "sawtooth"], [207.65, 0.07, "sawtooth"]];
const HIGH = [[1, 0.5], [1.4983, 0.34], [2.006, 0.22], [2.67, 0.12]];

export class Drone {
  constructor() { this.on = false; this.over = false; this.t = 0; }

  build() {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return false;
    const c = (this.c = new C()), g = (v, to) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; };
    const lim = c.createDynamicsCompressor();
    lim.threshold.value = -14; lim.knee.value = 8; lim.ratio.value = 14; lim.attack.value = 0.004; lim.release.value = 0.3;
    this.out = g(0, c.destination); lim.connect(this.out);
    this.fall = g(0, lim);                               // rises over the fall, cut at the end

    // a dark room: noise that dies away over five seconds, left and right different
    const n = Math.floor(c.sampleRate * 5), ir = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let y = 0; for (let i = 0; i < n; i++) { const e = Math.exp((-4.2 * i) / n) * Math.min(1, i / 900); y += 0.35 * (Math.random() * 2 - 1 - y); d[i] = y * e; } }
    const room = c.createConvolver(); room.buffer = ir; const wet = g(0.75, this.fall); room.connect(wet);

    this.lp = c.createBiquadFilter(); this.lp.type = "lowpass"; this.lp.frequency.value = 130; this.lp.Q.value = 0.8;
    this.lp.connect(g(0.5, this.fall)); this.lp.connect(room);
    this.low = LOW.map(([f, a, type], i) => {
      const o = c.createOscillator(); o.type = type; o.frequency.value = f; const v = g(a * 0.5, this.lp); o.connect(v); o.start();
      const l = c.createOscillator(); l.frequency.value = 0.031 + 0.017 * i; l.connect(g(a * 0.19, v.gain)); l.start();
      return [o, f];
    });

    this.hi = g(0, room); const dry = g(0.16, this.fall); this.hi.connect(dry);
    this.high = HIGH.map(([m, a], i) => {
      const o = c.createOscillator(); o.frequency.value = 220 * m; const v = g(a * 0.5, this.hi); o.connect(v); o.start();
      const l = c.createOscillator(); l.frequency.value = 0.11 + 0.07 * i; l.connect(g(a * 0.3, v.gain)); l.start();
      return [o, m];
    });

    // air
    const m = c.sampleRate * 4, nb = c.createBuffer(1, m, c.sampleRate), d = nb.getChannelData(0);
    let b = 0; for (let i = 0; i < m; i++) { b = 0.985 * b + 0.12 * (Math.random() * 2 - 1); d[i] = b; }
    for (let i = 0; i < 4000; i++) d[i] = d[i] * (i / 4000) + d[m - 4000 + i] * (1 - i / 4000);
    const s = c.createBufferSource(); s.buffer = nb; s.loop = true; s.loopEnd = (m - 4000) / c.sampleRate; s.start();
    this.bp = c.createBiquadFilter(); this.bp.type = "bandpass"; this.bp.Q.value = 0.7; this.bp.frequency.value = 180;
    this.air = g(0.05, this.fall); s.connect(this.bp); this.bp.connect(this.air); this.bp.connect(g(0.12, room));
    return true;
  }

  // must be called from a click
  toggle() {
    if (!this.c && !this.build()) return false;
    this.on = !this.on;
    this.c.resume();
    const g = this.out.gain, now = this.c.currentTime;
    g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(this.on ? 0.6 : 0, now + (this.on ? 1.6 : 0.5));
    clearTimeout(this.off); if (!this.on) this.off = setTimeout(() => this.on || this.c.suspend(), 700);
    return this.on;
  }

  at(t, r) {
    this.over = false;
    if (!this.on) return;
    const now = this.c.currentTime, set = (p, v, k = 0.12) => p.setTargetAtTime(v, now, k);
    const rate = 1.6796 / (1 + Math.sqrt(2 / r)), blue = 4.3313 / r, p = t / 90;
    for (const [o, f] of this.low) set(o.frequency, f * rate);
    for (const [o, m] of this.high) set(o.frequency, Math.min(9000, 196 * m * blue));
    set(this.lp.frequency, 130 + 900 * p ** 1.8, 0.3);
    set(this.bp.frequency, Math.min(9000, 160 + 240 * blue), 0.2); set(this.air.gain, 0.05 + 0.15 * p ** 3, 0.3);
    set(this.hi.gain, 0.006 + 0.24 * p ** 5, 0.3);
    set(this.fall.gain, (0.2 + 0.5 * p * p) * Math.min(1, t / 6 + 0.05), 0.35);
  }

  cut() { // eight thousandths of a second, so that it does not click
    this.over = true; if (!this.c) return;
    const g = this.fall.gain, now = this.c.currentTime;
    g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(0, now + 0.008);
  }
  restart() { this.over = false; if (this.c && this.on) this.c.resume(); }
  sleep() { if (this.c) this.c.suspend(); }
  wake() { if (this.c && this.on) this.c.resume(); }
}
