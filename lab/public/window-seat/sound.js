// The cabin: air over the skin, air from the vents, two fans that are not quite in step, and one chime.
export function createSound() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const ac = new Ctx();
  const out = ac.createGain(), lim = ac.createDynamicsCompressor();
  out.gain.value = 0;
  lim.threshold.value = -10; lim.ratio.value = 20; lim.attack.value = 0.003; lim.release.value = 0.25; lim.knee.value = 6;
  out.connect(lim).connect(ac.destination);

  function noise(sec, brown) {
    const n = Math.floor(sec * ac.sampleRate), b = ac.createBuffer(2, n, ac.sampleRate), fadeN = Math.floor(ac.sampleRate * 0.5);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch), x = new Float32Array(n + fadeN);
      let v = 0;
      for (let i = 0; i < x.length; i++) { const w = Math.random() * 2 - 1; v = brown ? v * 0.985 + w * 0.09 : w * 0.4; x[i] = v; }
      for (let i = 0; i < n; i++) d[i] = x[i];
      for (let i = 0; i < fadeN; i++) { const k = i / fadeN; d[i] = x[i] * Math.sqrt(k) + x[n + i] * Math.sqrt(1 - k); } // the loop has no seam
    }
    const s = ac.createBufferSource(); s.buffer = b; s.loop = true; s.start();
    return s;
  }
  const filt = (type, f, q = 0.7) => { const x = ac.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; };
  const amp = (v) => { const g = ac.createGain(); g.gain.value = v; return g; };

  noise(7, true).connect(filt("lowpass", 420)).connect(filt("highpass", 45)).connect(amp(0.38)).connect(out);
  noise(5, false).connect(filt("bandpass", 900, 0.45)).connect(filt("lowpass", 2400)).connect(amp(0.075)).connect(out);

  // Two fans a third of a hertz apart. The beat is the sum, nothing is modulated.
  for (const [f, pan] of [[86.0, -0.45], [86.34, 0.45]]) {
    const p = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain();
    if (p.pan) p.pan.value = pan;
    p.connect(out);
    for (const [m, a] of [[1, 0.085], [2, 0.038], [3, 0.012]]) { const o = ac.createOscillator(); o.frequency.value = f * m; o.connect(amp(a)).connect(p); o.start(); }
  }

  let on = false, chimed = false;
  function chime() {
    const t = ac.currentTime + 0.05;
    for (const [f, a, d] of [[587.3, 0.10, 1.5], [1174.9, 0.022, 0.8], [1762, 0.010, 0.4]]) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + 0.012); g.gain.setTargetAtTime(0, t + 0.05, d / 3.2);
      o.connect(g).connect(out); o.start(t); o.stop(t + d * 3);
    }
  }
  const level = (v, s) => { const t = ac.currentTime; out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(v, t, s); };
  return {
    toggle() {
      on = !on;
      if (on) { ac.resume(); level(0.5, 0.9); if (!chimed) { chimed = true; setTimeout(() => on && chime(), 5000); } }
      else { level(0, 0.25); setTimeout(() => { if (!on) ac.suspend(); }, 1500); }
      return on;
    },
    hide(h) { if (h) ac.suspend(); else if (on) ac.resume(); },
  };
}
