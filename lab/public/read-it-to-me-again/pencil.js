// A pencil on thin paper, made of noise. How hard it presses comes from the ink that is
// being laid down in this moment, so a network that is sure of itself writes steadily and
// one that is not stops and starts. Silent until somebody asks for it.
export class Pencil {
  constructor() {
    this.on = false;
    this.level = 0;
  }

  build() {
    const a = (this.a = new (window.AudioContext || window.webkitAudioContext)());
    const n = a.sampleRate * 3, buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
    // noise with the grain of paper in it: bursts, because lead skips over the fibres
    let grain = 0, low = 0;
    for (let i = 0; i < n; i++) {
      if (Math.random() < 0.004) grain = 0.35 + Math.random() * 0.65;
      grain *= 0.9988;
      const w = Math.random() * 2 - 1;
      low += (w - low) * 0.35;
      d[i] = (w - low * 0.7) * (0.25 + grain);
    }
    // no click where the loop closes
    for (let i = 0; i < 2000; i++) d[n - 1 - i] = d[n - 1 - i] * (i / 2000) + d[i] * (1 - i / 2000) * 0;
    const src = a.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const lead = a.createBiquadFilter(), paper = a.createBiquadFilter(), top = a.createBiquadFilter();
    lead.type = "bandpass";
    lead.frequency.value = 3100;
    lead.Q.value = 0.8;
    paper.type = "peaking";
    paper.frequency.value = 780;
    paper.gain.value = 9;
    paper.Q.value = 1.1;
    top.type = "lowpass";
    top.frequency.value = 6800;
    this.press_ = a.createGain();
    this.press_.gain.value = 0;
    this.main = a.createGain();
    this.main.gain.value = 0;
    const limit = a.createDynamicsCompressor();
    limit.threshold.value = -14;
    limit.ratio.value = 16;
    limit.attack.value = 0.002;
    src.connect(lead).connect(paper).connect(top).connect(this.press_).connect(this.main).connect(limit).connect(a.destination);
    this.lead = lead;
    src.start();
  }

  toggle() {
    this.on = !this.on;
    if (this.on && !this.a) this.build();
    const t = this.a.currentTime;
    if (this.on) this.a.resume();
    this.main.gain.cancelScheduledValues(t);
    this.main.gain.setTargetAtTime(this.on ? 0.5 : 0, t, this.on ? 0.12 : 0.08);
    clearTimeout(this.off);
    if (!this.on) this.off = setTimeout(() => this.a.suspend(), 600);
    return this.on;
  }

  // called every frame with how much ink is flowing
  press(n) {
    if (!this.on) return;
    const now = performance.now() / 1000, t = this.a.currentTime;
    // the strokes of a hand: six or seven a second, uneven
    const stroke = 0.55 + 0.45 * Math.sin(now * 41 + 2.2 * Math.sin(now * 7.3)) * Math.sin(now * 13.7);
    const want = n > 0.02 ? Math.min(1, 0.25 + 0.28 * Math.sqrt(n)) * stroke : 0;
    this.press_.gain.setTargetAtTime(want, t, n > 0.02 ? 0.012 : 0.05);
    this.lead.frequency.setTargetAtTime(2500 + 1300 * stroke, t, 0.02);
  }

  // a dot is rubbed out
  tick() {
    if (!this.on) return;
    const a = this.a, t = a.currentTime, o = a.createOscillator(), g = a.createGain();
    o.frequency.setValueAtTime(190, t);
    o.frequency.exponentialRampToValueAtTime(70, t + 0.09);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.16, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0006, t + 0.16);
    o.connect(g).connect(this.main);
    o.start(t);
    o.stop(t + 0.2);
  }

  sleep(hidden) {
    if (!this.a) return;
    if (hidden) this.a.suspend();
    else if (this.on) this.a.resume();
  }
}
