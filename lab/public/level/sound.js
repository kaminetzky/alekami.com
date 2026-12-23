// Engine and wind, driven only by propeller speed and airspeed. No warnings, no music.
export class Sound {
  constructor() { this.on = true; this.ctx = null; this.want = 0; }

  // Called from a gesture.
  wake() {
    if (!this.on || (navigator.userActivation && !navigator.userActivation.hasBeenActive)) return;
    if (!this.ctx) this.build();
    if (this.ctx && this.ctx.state !== "running") this.ctx.resume().catch(() => {});
  }
  build() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = (this.ctx = new AC());
    const out = (this.out = c.createGain()); out.gain.value = 0;
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -10; lim.knee.value = 6; lim.ratio.value = 16; lim.attack.value = 0.003; lim.release.value = 0.2;
    const trim = c.createGain(); trim.gain.value = 0.7;
    const hp = c.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 38; hp.Q.value = 0.5; out.connect(hp); hp.connect(lim); lim.connect(trim); trim.connect(c.destination);

    // Engine: four cylinders, four strokes. One full cycle takes two turns, so the lowest
    // partial is half the shaft speed and the firing is four times that. The cylinders are
    // never quite equal, which puts a little energy between the main partials.
    const n = 40, re = new Float32Array(n), im = new Float32Array(n);
    const cyl = [1, 0.93, 1.05, 0.97];
    for (let k = 1; k < n; k++) {
      let a = 0, b = 0;
      cyl.forEach((g, i) => { const ph = (2 * Math.PI * k * i) / 4 + (i === 2 ? 0.02 * k : 0); a += g * Math.cos(ph); b += g * Math.sin(ph); });
      const roll = 1 / (1 + Math.pow(k / 7, 1.7));
      re[k] = a * roll * 0.25; im[k] = b * roll * 0.25;
    }
    const wave = c.createPeriodicWave(re, im);
    this.eng = [c.createOscillator(), c.createOscillator()];
    const eg = (this.engGain = c.createGain()); eg.gain.value = 0.2;
    const shell = c.createBiquadFilter(); shell.type = "lowpass"; shell.frequency.value = 620; shell.Q.value = 0.4;
    const body = c.createBiquadFilter(); body.type = "peaking"; body.frequency.value = 165; body.Q.value = 0.8; body.gain.value = 5;
    this.eng.forEach((o, i) => { o.setPeriodicWave(wave); o.frequency.value = 20; const g = c.createGain(); g.gain.value = i ? 0.35 : 1; o.connect(g); g.connect(shell); o.start(); });
    shell.connect(body); body.connect(eg); eg.connect(out);

    // Wind: two bands of noise. Pressure goes with speed squared, and the hiss moves up with speed.
    const len = c.sampleRate * 4, buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch); let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b0 = 0.997 * b0 + w * 0.03; b1 = 0.963 * b1 + w * 0.09; b2 = 0.57 * b2 + w * 0.32; d[i] = (b0 * 3 + b1 + b2 + w * 0.1) * 0.5; }
      const f = 4000; for (let i = 0; i < f; i++) { const t = i / f; d[i] = d[i] * Math.sqrt(t) + d[len - f + i] * Math.sqrt(1 - t); }
    }
    const src = c.createBufferSource(); src.buffer = buf; src.loop = true; src.loopEnd = (len - 4000) / c.sampleRate;
    const low = (this.low = c.createBiquadFilter()); low.type = "lowpass"; low.frequency.value = 300; low.Q.value = 0.3;
    const hi = (this.hi = c.createBiquadFilter()); hi.type = "bandpass"; hi.frequency.value = 1100; hi.Q.value = 0.7;
    this.lowG = c.createGain(); this.hiG = c.createGain(); this.lowG.gain.value = this.hiG.gain.value = 0;
    src.connect(low); src.connect(hi); low.connect(this.lowG); hi.connect(this.hiG); this.lowG.connect(out); this.hiG.connect(out); src.start();
    this.level(this.want, 0.8); // the flight may have begun before the browser allowed any sound
  }
  // V in m/s, rpm, and how rough the air is at the edge of a cloud (0 to 1)
  fly(V, rpm, rough = 0) {
    const c = this.ctx; if (!c || c.state !== "running") return;
    const t = c.currentTime, k = 0.08, v = V / 55;
    const f = rpm / 120;
    this.eng[0].frequency.setTargetAtTime(f, t, k); this.eng[1].frequency.setTargetAtTime(f * 1.0035, t, k);
    this.engGain.gain.setTargetAtTime(0.30, t, k);
    this.low.frequency.setTargetAtTime(260 * v * v, t, k); this.hi.frequency.setTargetAtTime(900 * v * v, t, k);
    this.lowG.gain.setTargetAtTime(Math.min(1.4, 0.5 * v * v * (1 + 1.5 * rough)), t, k); this.hiG.gain.setTargetAtTime(Math.min(0.9, 0.15 * v * v * v * (1 + 0.9 * rough)), t, k);
  }
  level(x, tau = 0.4) { this.want = x; if (this.ctx) this.out.gain.setTargetAtTime(this.on ? x : 0, this.ctx.currentTime, tau); }
  toggle() { this.on = !this.on; if (this.on) this.wake(); this.level(this.want, 0.15); return this.on; }
  hide(h) { if (!this.ctx) return; if (h) this.ctx.suspend().catch(() => {}); else if (this.on) this.ctx.resume().catch(() => {}); }
}
