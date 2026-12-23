// Small room sounds. A repeat of you makes the same noise at the same time, a few metres off,
// so every step comes back from the doors a moment later.
export class Sound {
  constructor() { this.want = true; this.ctx = null; this.on = false; this.last = -1; this.asleep = false; }
  wake() {
    if (!this.want || this.asleep) return;
    try {
      if (!this.ctx) this.build(); if (this.ctx.state !== "running") this.ctx.resume();
      if (!this.on) { this.on = true; this.fade(1, .5); }
    } catch (_) { this.want = false; }
  }
  build() {
    const C = window.AudioContext || window.webkitAudioContext; const c = this.ctx = new C();
    this.out = c.createGain(); this.out.gain.value = 0; const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 4; lim.ratio.value = 18; lim.attack.value = .002; lim.release.value = .12;
    this.out.connect(lim); lim.connect(c.destination);
    this.dry = c.createGain(); this.dry.connect(this.out);
    // the way round, once and twice: 3 m up, 4.4 m and 4.6 m to the sides
    for (const [d, g] of [[3, .30], [4.4, .24], [4.6, .24], [8.8, .12], [9.2, .12], [13.5, .07]]) { const e = c.createDelay(.1), f = c.createBiquadFilter(), v = c.createGain(); e.delayTime.value = d / 343; f.type = "lowpass"; f.frequency.value = 3400 - d * 130; v.gain.value = g; this.dry.connect(e); e.connect(f); f.connect(v); v.connect(this.out); }
    const n = c.sampleRate, b = this.noise = c.createBuffer(1, n, n), a = b.getChannelData(0); for (let i = 0; i < n; i++) a[i] = Math.random() * 2 - 1;
  }
  fade(v, s) { const g = this.out.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(v * .8, t + s); }
  set(v) { this.want = v; if (v) this.wake(); else if (this.ctx && this.on) { this.on = false; this.fade(0, .25); } }
  hidden(h) { this.asleep = h; if (!this.ctx) return; if (h) { this.ctx.suspend(); } else if (this.on) this.ctx.resume(); }
  get ok() { return this.on && this.ctx && this.ctx.state === "running"; }
  puff(type, f0, f1, q, g, a, d, when = 0) {
    const c = this.ctx, t = c.currentTime + when, s = c.createBufferSource(), f = c.createBiquadFilter(), v = c.createGain(); s.buffer = this.noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + a + d);
    v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.exponentialRampToValueAtTime(1e-4, t + a + d); s.connect(f); f.connect(v); v.connect(this.dry); s.start(t, Math.random() * .4); s.stop(t + a + d + .05);
  }
  tone(f0, f1, g, d, when = 0) { const c = this.ctx, t = c.currentTime + when, o = c.createOscillator(), v = c.createGain(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + .004); v.gain.exponentialRampToValueAtTime(1e-4, t + d); o.connect(v); v.connect(this.dry); o.start(t); o.stop(t + d + .03); }
  step(you) { if (!this.ok) return; const l = you.steps & 1, onGlass = Math.abs(you.p[0]) < .75 && you.p[2] > -.62 && you.p[2] < 1.46, g = Math.min(1, you.amp) * .5; if (onGlass) { this.tone(l ? 410 : 385, 330, g * .10, .07); this.puff("bandpass", 1900, 1300, 2, g * .22, .002, .05); } else { this.tone(l ? 118 : 108, 74, g * .42, .09); this.puff("lowpass", 900, 300, .7, g * .3, .002, .06); } }
  whoosh() { if (!this.ok) return; this.puff("bandpass", 700, 2600, 1.1, .20, .09, .32); this.puff("highpass", 5200, 3800, .6, .035, .05, .5, .1); }
  fly() { if (!this.ok) return; this.puff("bandpass", 1300, 3400, 1.3, .17, .10, .30); this.puff("highpass", 4200, 6000, .6, .05, .08, .35); }
  hat() { if (!this.ok) return; this.puff("lowpass", 700, 240, .8, .30, .004, .10); this.tone(150, 96, .12, .09); }
  thump() { if (!this.ok) return; this.tone(190, 92, .34, .13); this.puff("bandpass", 1500, 600, .8, .34, .002, .09); this.puff("highpass", 4200, 2600, .7, .10, .004, .16, .03); }
  bump() { if (!this.ok) return; this.puff("bandpass", 2300, 1100, 1, .2, .002, .08); this.puff("highpass", 4800, 3000, .7, .06, .01, .14, .05); }
  tick() { const s = Math.floor(Date.now() / 1000); if (s === this.last) return; this.last = s; if (!this.ok) return; this.puff("bandpass", s & 1 ? 3300 : 2700, 2400, 9, .16, .001, .022); }
}
