// Two small sounds: a click when the shadow locks, a patter when the tiles move.
let ctx = null, master = null, noise = null, on = true;

export function wakeSound() {
  if (!on || (navigator.userActivation && !navigator.userActivation.hasBeenActive)) return;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -10; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.12;
    master = ctx.createGain(); master.gain.value = 0.5;
    master.connect(lim).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.25, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state !== 'running') ctx.resume();
}

export function setSound(v) {
  on = v;
  if (v) wakeSound();
  if (ctx) master.gain.setTargetAtTime(v ? 0.5 : 0, ctx.currentTime, 0.03);
}
export const soundOn = () => on;

function hit(t, f, dur, level, q = 9, pan = 0) {
  const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; s.loop = true;
  b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.0015); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
  s.connect(b).connect(g);
  if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p).connect(master); } else g.connect(master);
  s.start(t, Math.random() * 0.2); s.stop(t + dur + 0.02);
}
function tone(t, f, dur, level) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(f * 1.06, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.02);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0004, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}

// true when it was heard, or did not want to be
export function click() {
  if (!on) return true;
  if (!ctx || ctx.state !== 'running') return false;
  const t = ctx.currentTime + 0.005;
  hit(t, 3400, 0.03, 0.9, 3); tone(t, 1240, 0.09, 0.13);
  hit(t + 0.034, 1500, 0.05, 0.8, 4); tone(t + 0.034, 236, 0.16, 0.42); tone(t + 0.034, 1860, 0.13, 0.05);
  return true;
}

// letting go of the notch again: one small dry tick
export function loose() {
  if (!ctx || !on || ctx.state !== 'running') return;
  const t = ctx.currentTime + 0.005; hit(t, 2100, 0.03, 0.22, 5); tone(t, 330, 0.05, 0.06);
}

export function patter(seconds) {
  if (!ctx || !on || ctx.state !== 'running') return;
  const t = ctx.currentTime + 0.02, n = 26;
  for (let i = 0; i < n; i++) {
    const u = (i + Math.random()) / n;
    hit(t + u * seconds, 1900 + Math.random() * 2600, 0.028, 0.16 * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.1)), 7, u * 1.2 - 0.6);
  }
}
export function sleepSound(hidden) { if (ctx) hidden ? ctx.suspend() : on && ctx.resume(); }
