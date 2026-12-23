/* Three small sounds: the flump, the let-go, and a remark from the cat.
 * Nothing exists until the visitor turns the sound on. */
(function (root) {
  'use strict';
  let ac = null, out = null, noise = null, on = false;
  function start() {
    const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return false;
    if (!ac) {
      ac = new AC(); const lim = ac.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 16; lim.attack.value = 0.002; lim.release.value = 0.12;
      out = ac.createGain(); out.gain.value = 0; out.connect(lim); lim.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    ac.resume(); return true;
  }
  function set(v) { if (v && !start()) return false; on = v; if (ac) { out.gain.cancelScheduledValues(ac.currentTime); out.gain.setTargetAtTime(v ? 0.7 : 0, ac.currentTime, 0.06); if (!v) setTimeout(() => { if (!on && ac) ac.suspend(); }, 400); } return on; }
  const env = (g, t, a, p, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(p, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  function puff(t, f0, f1, q, peak, a, d) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; b.type = 'lowpass'; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + a + d); env(g, t, a, peak, d); s.connect(b); b.connect(g); g.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + a + d + 0.05); }
  function flump(v, heavy) {
    if (!on) return; const t = ac.currentTime + 0.005, o = ac.createOscillator(), g = ac.createGain(), f = heavy ? 74 : 98;
    o.frequency.setValueAtTime(f * 1.5, t); o.frequency.exponentialRampToValueAtTime(f * 0.48, t + 0.2); env(g, t, 0.006, 0.75 * v, 0.26); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.4);
    puff(t, 900, 130, 0.6, 0.5 * v, 0.008, 0.2); puff(t + 0.05, 2600, 500, 0.4, 0.1 * v, 0.05, 0.55); // the air leaving the cushion
  }
  function release() { if (on) puff(ac.currentTime, 700, 1800, 0.8, 0.05, 0.05, 0.12); }
  // a short vowel: a buzz through two moving formants
  function say(mood) {
    if (!on) return; const t = ac.currentTime + 0.02, up = mood === 'proud', D = up ? 0.34 : 0.42, o = ac.createOscillator(), g = ac.createGain(), v = ac.createOscillator(), vg = ac.createGain();
    o.type = 'sawtooth'; const p = up ? [430, 560, 720] : [520, 470, 300]; o.frequency.setValueAtTime(p[0], t); o.frequency.linearRampToValueAtTime(p[1], t + D * 0.4); o.frequency.exponentialRampToValueAtTime(p[2], t + D);
    v.frequency.value = up ? 27 : 7; vg.gain.value = up ? 34 : 9; v.connect(vg); vg.connect(o.frequency); v.start(t); v.stop(t + D + 0.1);
    env(g, t, 0.05, 0.3, D); for (const [a, b, c, q, k] of [[520, 1050, 560, 5, 1], [2300, 1900, 1150, 7, 0.6]]) { const f = ac.createBiquadFilter(), k1 = ac.createGain(); f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(a, t); f.frequency.linearRampToValueAtTime(b, t + D * 0.45); f.frequency.linearRampToValueAtTime(c, t + D); k1.gain.value = k; o.connect(f); f.connect(k1); k1.connect(g); }
    g.connect(out); o.start(t); o.stop(t + D + 0.1);
  }
  root.Sound = { set, flump, release, say, get on() { return on; }, hush(h) { if (!ac || !on) return; if (h) ac.suspend(); else ac.resume(); } };
})(self);
