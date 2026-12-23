// Small dry sounds: a loop popping free, a wooden needle, and the hush of yarn running through a hand.
export class Sound {
  constructor() { this.on = true; this.ctx = null; this.next = 0; }
  // call from inside a gesture
  start() {
    this.asleep = false; if (!this.on) return;
    if (!this.ctx) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      const c = this.ctx = new C(), lim = c.createDynamicsCompressor();
      lim.threshold.value = -14; lim.ratio.value = 14; lim.attack.value = 0.002; lim.release.value = 0.12; lim.knee.value = 6;
      this.out = c.createGain(); this.out.gain.value = 0; this.out.connect(lim); lim.connect(c.destination);
      const make = (len, f) => { const b = c.createBuffer(1, Math.ceil(len * c.sampleRate), c.sampleRate), d = b.getChannelData(0); f(d, c.sampleRate); let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); for (let i = 0; i < d.length; i++) d[i] /= m || 1; return b; };
      // a pop is a breath of felt noise over a very short dull knock
      this.pops = [0, 1, 2, 3, 4].map(k => make(0.05, (d, r) => {
        let l = 0, h = 0; const f = 150 + k * 22;
        for (let i = 0; i < d.length; i++) { const t = i / r, n = Math.random() * 2 - 1; l += (n - l) * 0.34; h += (l - h) * 0.06; d[i] = (l - h) * Math.exp(-t * (330 + k * 40)) * 1.5 + Math.sin(2 * Math.PI * f * t * (1 + 0.5 * Math.exp(-t * 200))) * Math.exp(-t * 150) * 0.75; d[i] *= Math.min(1, i / 12); }
      }));
      // two birch needles touching: a few damped modes
      this.clicks = [0, 1, 2].map(k => make(0.09, (d, r) => {
        const m = [[1180 + k * 70, 90, 1], [2240 + k * 130, 130, 0.6], [3610 + k * 90, 210, 0.35], [520, 70, 0.5]];
        for (let i = 0; i < d.length; i++) { const t = i / r; let s = 0; for (const [f, q, a] of m) s += Math.sin(2 * Math.PI * f * t) * Math.exp(-t * q) * a; d[i] = s * Math.min(1, i / 8); }
      }));
      const nb = make(2, (d, r) => { let l = 0; for (let i = 0; i < d.length; i++) { l += (Math.random() * 2 - 1 - l) * 0.5; d[i] = l; } const n = r * 0.2 | 0; for (let i = 0; i < n; i++) { const a = i / n; d[i] = d[i] * a + d[d.length - n + i] * (1 - a); } });
      const s = c.createBufferSource(); s.buffer = nb; s.loop = true; s.loopEnd = 1.8;
      this.band = c.createBiquadFilter(); this.band.type = "bandpass"; this.band.frequency.value = 700; this.band.Q.value = 0.7;
      this.hush = c.createGain(); this.hush.gain.value = 0; s.connect(this.band); this.band.connect(this.hush); this.hush.connect(this.out); s.start();
    }
    if (this.ctx.state !== "running") this.ctx.resume().catch(() => {});
    this.out.gain.setTargetAtTime(0.8, this.ctx.currentTime, 0.04);
  }
  set(on) { this.on = on; if (on) this.start(); else if (this.ctx) this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05); }
  sleep() { if (this.ctx && this.ctx.state === "running") { this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02); this.asleep = true; setTimeout(() => { if (this.asleep) this.ctx.suspend(); }, 160); } }
  wake() { this.asleep = false; if (this.ctx && this.on) { this.ctx.resume().catch(() => {}); this.out.gain.setTargetAtTime(0.8, this.ctx.currentTime, 0.1); } }
  play(buf, t, gain, rate, pan) {
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g);
    if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(this.out); } else g.connect(this.out);
    s.start(t);
  }
  get live() { return this.on && this.ctx && this.ctx.state === "running"; }
  // n loops went in the last dt seconds, at x between -1 and 1. Above about 90 a second single pops fuse into a purr.
  pop(n, dt, x) {
    if (!this.live || !n) return;
    const now = this.ctx.currentTime, rate = n / dt, m = Math.min(n, Math.max(1, Math.round(95 * dt + Math.random() * 0.6)));
    const gain = rate < 40 ? 0.5 : 0.5 * Math.pow(40 / Math.min(rate, 900), 0.28);
    for (let i = 0; i < m; i++) this.play(this.pops[Math.random() * 5 | 0], now + 0.004 + (i + Math.random() * 0.35) / m * dt, gain * (0.65 + Math.random() * 0.35), (0.86 + Math.random() * 0.26) * (1 + Math.min(0.75, rate / 1100)), x * 0.6);
  }
  click(n, dt, x, soft) {
    if (!this.live) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < n; i++) this.play(this.clicks[Math.random() * 3 | 0], now + 0.004 + (i + Math.random() * 0.4) / n * dt, (0.16 + Math.random() * 0.1) * (soft ?? 1), 0.92 + Math.random() * 0.16, x * 0.6);
  }
  run(speed) {                                                  // 0 to 1
    if (!this.live) return;
    const t = this.ctx.currentTime; this.hush.gain.setTargetAtTime(speed * speed * 0.16, t, 0.05); this.band.frequency.setTargetAtTime(480 + speed * 1100, t, 0.08);
  }
}
