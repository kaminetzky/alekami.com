/* Runs the show: who holds the cat, how it lands, what it thinks of that. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id), { Cat, CatArt, Room, Sound } = self;
  const { qmul, qrot, qconj, qnorm, qexp } = Cat, { rotX, rotY, rotZ } = CatArt;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t, ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const N = 256; // stills kept per fall

  // ---- layout, in css pixels; the stage unit is k pixels per metre, y = 0 on the cushion
  const V = {}, stage = $('stage'), cRoom = $('room'), cBack = $('back'), cFront = $('front'), cCat = $('cat'), world = $('world');
  const xRoom = cRoom.getContext('2d', { alpha: false }), xBack = cBack.getContext('2d'), xFront = cFront.getContext('2d');
  let hold = 0.9, touched = false; const HOLD = (tall) => tall ? 0.92 : 0.855;
  function inset() { const s = getComputedStyle(document.documentElement), g = (n) => parseFloat(s.getPropertyValue(n)) || 0; return { l: g('--sl'), r: g('--sr'), t: g('--st'), b: g('--sb') }; }
  document.documentElement.style.cssText += ';--sl:env(safe-area-inset-left);--sr:env(safe-area-inset-right);--st:env(safe-area-inset-top);--sb:env(safe-area-inset-bottom)';
  const probe = document.createElement('i'); probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'; document.body.append(probe);
  function safe() { const s = getComputedStyle(probe); return { t: parseFloat(s.paddingTop) || 0, r: parseFloat(s.paddingRight) || 0, b: parseFloat(s.paddingBottom) || 0, l: parseFloat(s.paddingLeft) || 0 }; }
  const put = (el, x, y, fs) => { el.style.left = x + 'px'; el.style.top = y + 'px'; if (fs) el.style.fontSize = fs + 'px'; };

  // the camera only ever leans in, about the foot of the cushion
  const cam = { z: 1, to: 1, fine: false, near: () => calm.matches || V.tall ? 1 : 1.3 }, burst = { on: false, r: 0, v: 0, t: 0 };
  function layout() {
    const W = V.W = stage.clientWidth, H = V.H = stage.clientHeight, s = V.safe = safe(), was = V.tall;
    const tall = V.tall = W / H < 0.85; if (was !== tall) hold = HOLD(tall);
    V.cx = tall ? W / 2 : W * 0.5; V.cy = H * (tall ? 0.575 : 0.775);
    V.k = tall ? Math.min(W / 0.95, (V.cy - s.t - 8) / 1.1) : Math.min(H / 1.42, W / 2.05); const k = V.k, u = V.u = tall ? k / 440 : k / 529;
    V.cw = tall ? Math.min(k * 0.88, W * 0.89) : k * 1.1; V.ch = k * (tall ? 0.26 : 0.25); V.floor = V.cy + V.ch * 0.02; V.num = k * (tall ? 0.15 : 0.152);
    stage.classList.toggle('flat', tall);
    const h1 = document.querySelector('h1'), say = $('say'), nav = document.querySelector('nav'), walk = $('walk');
    if (tall) {
      const y0 = V.cy + V.ch * 1.03 + 16 * u, R = H - s.b - y0, pad = Math.max(18, W * 0.055), t = Math.min(clamp(R * 0.12, 21, 40), (W - pad * 2 - 130 * u) / 9.6), ns = clamp(R * 0.068, 16, 22);
      put(h1, pad, y0, t); { const room = W - pad * 2 - 122 * u, w = h1.offsetWidth; if (w > room) h1.style.fontSize = t * room / w + 'px'; } put(say, pad, y0 + t * 1.02, clamp(t * 0.66, 16, 26)); say.style.width = W - pad * 2 - 118 * u + 'px'; V.sayLines = 3;
      nav.style.cssText = `left:${pad}px;right:${pad}px;bottom:${s.b + 6}px;font-size:${ns}px;justify-content:space-between`;
      const sy = y0 + t * 1.02 + clamp(t * 0.66, 16, 26) * 2.5 + 14, sh = Math.max(40, H - s.b - 44 - sy), n = 6, sw = Math.min((W - pad * 2 - 8 * (n - 1)) / n, sh * 0.56);
      V.strips = { n, w: sw, h: sh, frames: 4, at: (i) => [pad + i * (W - pad * 2 - sw) / (n - 1), sy + (i % 2) * 2, (i * 37 % 5 - 2) * 0.7] }; V.string = null;
      V.moon = { x: W - pad - 34 * u, y: V.cy - 0.53 * k, s: 82 * u }; V.bowl = { x: W - pad - 82 * u, y: y0 + t * 1.2 + 2 * u, s: 56 * u }; V.wool = { x: W - pad - 22 * u, y: y0 + t * 1.2 + 5 * u, s: 56 * u };
      V.light = { x: W * 0.03, y: V.cy * 0.16, w: W * 0.5, h: V.cy * 0.48 }; V.lab = clamp(14 * u, 14, 20);
      walk.style.cssText = `left:${pad}px;right:${pad}px;top:${sy - 6}px;font-size:${ns + 2}px`;
    } else {
      // on its side, everything beside the fall is sized by the height of the page
      const g = Math.min(H / 900, W / 1300), pad = Math.max(62 * g, 22) + s.l, padR = Math.max(28 * g, 20) + s.r, t = 88 * g, right = V.cx + 0.5 * k, top = 48 * g + s.t;
      put(h1, pad, top, t); 
      const fs = clamp(33 * g, 16, 60), left = V.cx - V.cw / 2; put(say, pad, top + t * 2.58 + 20 * g, fs); say.style.width = Math.min(V.cx - 0.37 * k - pad - 12 * g, fs * 11) + 'px';
      const ns = clamp(20 * g, 14, 34); nav.style.cssText = `left:${pad}px;bottom:${Math.max(16 * g, 4) + s.b}px;font-size:${ns}px` + (H < 520 ? '' : `;flex-direction:column;gap:${1 * g}px`); stage.style.setProperty('--peg', clamp(g, 0.5, 2)); stage.style.setProperty('--up', -t * 2.58 - 12 * g + 'px');
      const x0 = right + 34 * g, x1 = W - padR, n = clamp(Math.floor((x1 - x0) / (78 * g)), 3, 6), gap = (x1 - x0) / n, sw = Math.min(80 * g, gap * 0.86), sh = 332 * g, sy = 60 * g + s.t, sag = 26 * g;
      V.string = { x0: x0 - 14 * g, x1: x1 + 10 * g, y0: sy - 12 * g, y1: sy - 18 * g, sag };
      V.strips = { n, w: sw, h: sh, frames: 6, at: (i) => { const x = x0 + gap * (i + 0.5), q = (x - V.string.x0) / (V.string.x1 - V.string.x0), y = mix(V.string.y0, V.string.y1, q) + sag * 4 * q * (1 - q) * 1; return [x - sw / 2, y + 2 * g, (i * 37 % 5 - 2) * 0.5]; } };
      const fl = V.cx + V.cw / 2 + 26 * g; V.moon = { x: pad + 60 * g, y: V.cy - 146 * g, s: 118 * g }; V.bowl = { x: mix(fl, x1, 0.3), y: V.cy + V.ch * 0.42, s: 112 * g }; V.wool = { x: mix(fl, x1, 0.76), y: V.cy + V.ch * 0.46, s: 108 * g };
      V.light = { x: W * 0.29, y: H * 0.12, w: 360 * g, h: 430 * g }; V.lab = clamp(20 * g, 13, 34);
      walk.style.cssText = `left:${pad}px;width:${left - pad - 44 * g}px;top:${V.cy + V.ch * (H < 520 ? 0.02 : -0.02)}px;font-size:${fs * 0.76}px`;
    }
    for (const [id, o, w, h, dy] of [['moon', V.moon, 1, 1.12, 0], ['bowl', V.bowl, 1.1, 0.8, 0], ['wool', V.wool, 1, 0.8, 0]]) { const b = $(id); put(b, o.x, o.y + dy, V.lab); b.style.width = Math.max(40, o.s * w) + 'px'; b.style.height = Math.max(40, o.s * h) + 'px'; }
    V.side = Math.ceil(1.24 * k); cCat.style.width = cCat.style.height = V.side + 'px'; sheets(); world.style.transformOrigin = `${V.cx}px ${V.cy + V.ch}px`;
    const g = $('grab'), gw = Math.min(W, 1.16 * k); g.style.cssText = `left:${V.cx - gw / 2}px;top:0;width:${gw}px;height:${V.cy + V.ch}px`;
    dirty.room = true; dirty.show = true; hangStrips(); strips.forEach((s) => { s.stale = true; });
  }
  // the paper everything is drawn on; finer while the camera is close
  function sheets() {
    const base = Math.min(2, devicePixelRatio || 1); V.dpr = cam.fine ? Math.max(base, Math.min(base * cam.near(), Math.sqrt(11e6 / (V.W * V.H)))) : base;
    for (const [c, x] of [[cRoom, xRoom], [cBack, xBack], [cFront, xFront]]) { c.width = Math.round(V.W * V.dpr); c.height = Math.round(V.H * V.dpr); x.setTransform(V.dpr, 0, 0, V.dpr, 0, 0); }
    cCat.width = cCat.height = Math.round(V.side * V.dpr); dirty.room = dirty.show = true;
  }
  const X = (x) => V.cx + x * V.k, Y = (y) => V.cy - y * V.k, dirty = { room: true, show: true };

  // ---- the cat and its brain
  const opt = { moon: false, fat: false, tied: false };
  let cat = Cat.makeCat(opt), step = Cat.compile(cat), brain = null, falls = 0, score = 2, since = 0, run = 1, relearn = false, worker = null, local = null;
  const rnd = Math.random;
  const seed = 1 + Math.floor(rnd() * 1e6); brain = null;
  function news(m) { if (m.run !== run) return; brain = m.w; falls = m.falls; score = m.score; since = m.since; }
  try { worker = new Worker('learn.js'); worker.onmessage = (e) => news(e.data); worker.onerror = () => { worker = null; practiseHere(); }; worker.postMessage({ opt: { ...opt }, seed, run, rate: 1 }); } catch (e) { practiseHere(); }
  function practiseHere() { const s = document.createElement('script'); s.src = 'learn.js'; s.onload = () => { local = new self.Learner(opt, seed); setInterval(() => { if (document.hidden || local.since > 1600 || mode === 'fall') return; local.lesson(); news({ run, w: local.w.slice(), falls: local.falls, score: local.score, since: local.since }); }, 160); }; document.body.append(s); }
  function change(key) {
    opt[key] = !opt[key]; run++; cat = Cat.makeCat(opt); step = Cat.compile(cat); score = 2; since = 0; relearn = true; firstGood = false; tries = 0;
    if (worker) worker.postMessage({ opt: { ...opt }, run }); else if (local) local.setCat(opt);
    for (let i = 0; i < 7; i++) P.s[i] = clamp(P.s[i], cat.lo[i], cat.hi[i]);
    for (const id of ['moon', 'fat', 'tied']) $({ moon: 'moon', fat: 'bowl', tied: 'wool' }[id]).setAttribute('aria-pressed', opt[id]);
    tint.from = tint.now; tint.to = opt.moon ? 1 : 0; tint.t = 0; dirty.room = dirty.show = true;
  }

  // ---- the pose on screen
  const HELD = () => [0, -0.05, 0, 0.62, 0.62, 0, 0.12];
  const P = { q: [1, 0, 0, 0], s: [...HELD(), 0], p: [0, 1, 0], headPitch: 0, headRoll: 0, swing: [0, 0, 0, 0], splay: [0, 0], curl: 0.35, wag: 0, fat: 0, breathe: 0, face: { lid: 1, tilt: 0, pupil: 0.9, smile: -0.2, gx: 0, gy: 0, arc: 1 } };
  const vel = { s: new Float64Array(8), w: [0, 0, 0], y: 0, cos: {} };
  const facing = (fwd, up) => { // orientation with this nose and this back
    const n = Math.hypot(...up); up = up.map((x) => x / n); const d = fwd[0] * up[0] + fwd[1] * up[1] + fwd[2] * up[2]; fwd = fwd.map((x, i) => x - d * up[i]); const m = Math.hypot(...fwd) || 1; fwd = fwd.map((x) => x / m);
    const r = [fwd[1] * up[2] - fwd[2] * up[1], fwd[2] * up[0] - fwd[0] * up[2], fwd[0] * up[1] - fwd[1] * up[0]], R = [[fwd[0], up[0], r[0]], [fwd[1], up[1], r[1]], [fwd[2], up[2], r[2]]], tr = R[0][0] + R[1][1] + R[2][2];
    if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; return [s / 4, (R[2][1] - R[1][2]) / s, (R[0][2] - R[2][0]) / s, (R[1][0] - R[0][1]) / s]; }
    if (R[0][0] > R[1][1] && R[0][0] > R[2][2]) { const s = Math.sqrt(1 + R[0][0] - R[1][1] - R[2][2]) * 2; return [(R[2][1] - R[1][2]) / s, s / 4, (R[0][1] + R[1][0]) / s, (R[0][2] + R[2][0]) / s]; }
    if (R[1][1] > R[2][2]) { const s = Math.sqrt(1 + R[1][1] - R[0][0] - R[2][2]) * 2; return [(R[0][2] - R[2][0]) / s, (R[0][1] + R[1][0]) / s, s / 4, (R[1][2] + R[2][1]) / s]; }
    const s = Math.sqrt(1 + R[2][2] - R[0][0] - R[1][1]) * 2; return [(R[1][0] - R[0][1]) / s, (R[0][2] + R[2][0]) / s, (R[1][2] + R[2][1]) / s, s / 4];
  };
  const slerp = (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; const g = d < 0 ? -1 : 1; d = Math.min(1, Math.abs(d)); if (d > 0.9995) return qnorm(a.map((x, i) => x + (g * b[i] - x) * t)); const o = Math.acos(d), s = Math.sin(o); return qnorm(a.map((x, i) => (Math.sin((1 - t) * o) * x + Math.sin(t * o) * g * b[i]) / s)); };
  // turn the head so the face can be seen, as far as a neck goes
  function yawToYou(q, s) { const F = qmul(q, Cat.halfQ(s, 1)), c = qrot(qconj(F), [0, 0, 1]); if (Math.hypot(c[0], c[2]) < 0.25) return s[7] || 0; return clamp(Math.atan2(-c[2], c[0]), -1.25, 1.25); }
  // how far to roll the head so that a cat on its back can still glare properly
  function upright() { const h = qmul(qmul(P.q, Cat.halfQ(P.s, 1)), rotY(P.s[7])); return Math.atan2(qrot(h, [0, 0, 1])[1], qrot(h, [0, 1, 0])[1]); }
  const look = (q, s, yaw, dt) => yaw + clamp((yawToYou(q, s) - yaw) * 0.12, -7 * dt, 7 * dt);
  const setCom = (x, y, z) => { const c = Cat.centre(cat, P.q, P.s); P.p[0] = x - c[0]; P.p[1] = y - c[1]; P.p[2] = z - c[2]; };
  const comY = () => P.p[1] + Cat.centre(cat, P.q, P.s)[1];

  // ---- story
  let mode = 'hold', tm = 0, rec = null, tf = 0, outcome = '', fallNo = 0, good = 0, firstGood = false, tries = 0, handsUp = 1, open = 0, impact = 0, nextQ = null, from = null, waitFor = 0, byYou = false, soon = false;
  const hands = [{ x: 0, y: 0 }, { x: 0, y: 0 }], dent = { x: 0, d: 0, w: 0.21, v: 0 }, R = { text: '0.000', front: 0, rear: 0, live: 1 };
  const tint = { now: 0, from: 0, to: 0, t: 1 }; let I = Room.EARTH;

  let sayT = 0, sayText = '';
  function say(t) { if (t === sayText) return; sayText = t; const e = $('say'); clearTimeout(sayT); if (!e.textContent) { e.textContent = t; return; } e.classList.add('off'); sayT = setTimeout(() => { e.textContent = t; e.classList.remove('off'); }, 230); }
  const words = (n) => { const ones = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'], tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'], two = (k) => k < 20 ? ones[k] : tens[Math.floor(k / 10)] + (k % 10 ? '-' + ones[k % 10] : ''); if (n >= 2000) return two(Math.round(n / 1000)) + ' thousand'; if (n >= 1000) return n % 1000 < 100 ? 'a thousand' : two(Math.floor(n / 100)) + ' hundred'; return n >= 100 ? ones[Math.floor(n / 100)] + ' hundred' : 'dozens of'; };
  const pick = (() => { const at = {}; return (key, list) => { at[key] = ((at[key] ?? -1) + 1) % list.length; return list[at[key]]; }; })();
  const coarse = matchMedia('(pointer: coarse)').matches;

  function holdPose() {
    const side = rnd() < 0.5 ? 1 : -1, b = 0.42 + rnd() * 0.2, n = () => (rnd() - 0.5) * 2; let up = [n() * 0.1, -1, n() * 0.16];
    // once it is good at it, make it interesting
    if (score < 0.16 && good > 2 && rnd() < 0.55) up = [n() * 0.75, -0.7 - rnd() * 0.3, n() * 0.8];
    const s = fallNo ? side : 1; return facing([s * Math.cos(b), 0, Math.sin(b)], up);
  }
  function startHold() { if (cam.fine && cam.z < 1.01) { cam.fine = false; sheets(); } mode = 'hold'; tm = 0; open = 0; handsUp = 0; vel.s.fill(0); vel.w = [0, 0, 0]; }

  function drop() {
    const s0 = P.s.slice(0, 7).map((x, i) => clamp(x, cat.lo[i], cat.hi[i])); s0.push(P.s[7]); P.s = s0.slice();
    const y0 = comY(), h = Math.max(0.2, y0 - 0.17), T = Math.sqrt(2 * h / cat.g);
    rec = Cat.fall(cat, step, brain, P.q, s0, T, N, look); rec.y0 = y0; rec.h = h; rec.cat = cat; soon = false; if (byYou) yours++;
    rec.fair = qrot(P.q, [0, 1, 0])[1] < 0.2; rec.ok = foresee(rec); const key = JSON.stringify(opt); if (rec.fair && !seen.has(key) && rec.ok) { seen.add(key); rec.first = true; cam.fine = cam.near() > 1.2; if (cam.fine) sheets(); stage.classList.toggle('closeup', cam.fine); }
    mode = 'fall'; tm = 0; tf = 0; fallNo++; tries++; R.live = 1; P.headPitch = P.headRoll = 0; P.swing.fill(0); P.splay.fill(0); Sound.release();
    if (rec.first) say('Wait.'); else if (fallNo > 2 && !touched) say(coarse ? 'Pick it up. Turn it any way you like. Let go.' : 'Grab it, turn it any way you like, let go.');
  }
  // the whole fall is worked out at the moment of letting go, so the page knows when to hold its breath
  const seen = new Set(), feet = (q, s) => { const F = qrot(qmul(q, Cat.halfQ(s, 1)), [0, 1, 0])[1], B = qrot(qmul(q, Cat.halfQ(s, -1)), [0, 1, 0])[1]; return [(F + B) / 2 > 0.58 && Math.min(F, B) > 0.3, (F + B) / 2]; };
  function foresee(r) { let t = r.T * 0.6; for (; t < r.T; t += r.T / 100) { poseAt(r, t, TP); CatArt.skeleton(r.cat, TP); if (CatArt.bounds().low <= 0) break; } r.ends = t; poseAt(r, t, TP); const ok = feet(TP.q, TP.s)[0]; CatArt.skeleton(cat, P); return ok; }
  // the recorded fall at time t
  function poseAt(r, t, out) {
    const x = clamp(t / r.T, 0, 1) * r.n, i = Math.min(r.n - 1, Math.floor(x)), f = x - i; out.q = slerp(r.q[i], r.q[i + 1], f); for (let j = 0; j < 8; j++) out.s[j] = mix(r.s[i][j], r.s[i + 1][j], f);
    if (out === TP) TP.fat = r.cat.opt.fat ? 1 : 0; const c = Cat.centre(r.cat, out.q, out.s); out.p[0] = -c[0]; out.p[1] = r.y0 - 0.5 * r.cat.g * t * t - c[1]; out.p[2] = -c[2]; return i;
  }
  // total spin from the body parts, between two stills of the fall
  function readSpin(r, i, live) {
    const [L, a, b] = Cat.momentum(r.cat, r.q[i], r.s[i], r.q[i + 1], r.s[i + 1], r.T / r.n), ax = qrot(r.q[i], [1, 0, 0]), dot = (v) => v[0] * ax[0] + v[1] * ax[1] + v[2] * ax[2], g = Math.sqrt(r.cat.g / 9.81);
    R.text = Math.hypot(...L).toFixed(3); const k = live ? 0.35 : 1, sg = ax[0] < 0 ? -1 : 1; R.front = mix(R.front, sg * dot(a) / (0.085 * g), k); R.rear = mix(R.rear, sg * dot(b) / (0.085 * g), k); R.worst = Math.max(R.worst || 0, Math.hypot(...L));
  }

  function land() {
    const up = qrot(P.q, [0, 1, 0]), v = Math.min(5, cat.g * tf); mode = 'land'; tm = 0; vel.y = -v; vel.w = [0, 0, 0]; vel.s.fill(0); impact = 1;
    const [now, m] = feet(P.q, P.s), ok = tf > rec.ends * 0.95 ? rec.ok : now; outcome = ok ? 'feet' : m < -0.45 ? 'back' : 'side'; if (ok && rec.fair) good++; rec.outcome = outcome; rec.flop = outcome === 'side' && up[1] > 0.3;
    let f = qrot(P.q, [1, 0, 0]); if (Math.hypot(f[0], f[2]) < 0.2) f = [f[0] >= 0 ? 1 : -1, 0, 0.4]; f[1] = 0; if (outcome !== 'feet' && Math.abs(f[0]) < 0.5) f[0] = f[0] < 0 ? -0.6 : 0.6; if (outcome === 'feet' || rec.flop) { const n = Math.hypot(f[0], f[2]); f = [f[0] / n, 0, f[2] / n]; if (f[2] < 0.4) f[2] = 0.4; }
    rec.rest = outcome === 'feet' || rec.flop ? facing(f, [0, 1, 0]) : facing(f, [0, -1, outcome === 'side' ? -0.3 : 0]); rec.fwd = f;
    Sound.flump(clamp(v / 4.2, 0.35, 1), opt.fat); addStrip(rec); caption();
  }
  function caption() {
    const f = outcome === 'feet';
    if (f && !rec.fair) return say('It started that way up. That does not count.');
    if (f && (rec.first || !firstGood)) { firstGood = true; say('Oh.'); after = rec.first ? [5.3, 'Total spin, all the way down: zero.'] : null; later = [1.5, fallNo < 3 && !relearn ? 'Beginner\u2019s luck.' : opt.tied ? 'Turned over with its legs tied. The spine does most of it.' : opt.fat ? 'It turned over anyway. More of it had to.' : opt.moon ? 'On the Moon there is time to do it nicely.' : 'It turned over with nothing to push on.']; return; }
    later = after = null;
    if (f) { if (hold < 0.75) say('Even from down there.'); else if (good % 4 === 3) say('It has practised ' + words(falls) + ' falls to get here.'); else say(pick('g', ['It meant to do that.', 'It does not see what the fuss was about.', 'Nothing to push on, and it still turned over.', 'Naturally.'])); return; }
    if (fallNo === 1) { say('Flump.'); later = [0.75, 'It will practise until it can.']; return; }
    if (fallNo === 2 && score > 0.55) return say('Flump again. It has practised ' + words(falls) + ' falls so far.');
    if (score < 0.2 && rec.h < 0.6) return say('Too low. It needs time to turn.');
    if (score < 0.14) return say('Everybody has days like that.');
    if (score < 0.55) return say(pick('m', ['Something is happening in the middle.', 'Almost. It will not discuss it.', 'Its back half has had an idea.']));
    if (relearn && tries < 3) return;
    if (touched || fallNo < 3) say(pick('b', ['Flump again.', 'It would rather not talk about it.', 'It is thinking about it. It has practised ' + words(falls) + ' falls.', 'Flump.']));
  }
  let later = null, after = null, yours = 0, raised = false;

  // ---- landing: a spring under it, springs inside it
  const spring = (o, key, v, vk, target, w, z, dt) => { v[vk] = (v[vk] || 0) + ((target - o[key]) * w * w - 2 * z * w * (v[vk] || 0)) * dt; o[key] += v[vk] * dt; };
  function settle(dt) {
    const T = tm, f = outcome === 'feet', b = outcome === 'back', c = vel.cos; let q = rec.rest, s, w = 17, z = 0.62, sw = [0, 0, 0, 0], sp = [0, 0], pit = 0, curl = 0.75;
    const proud = f && T > (rec.first ? 1.3 : 0.85);
    if (f) {
      const crouch = T < 0.17; sw = crouch ? sw : [0.05, -0.09, 0.13, -0.05]; s = [0, crouch ? 0.02 : -0.03, 0, crouch ? 0.3 : 0.96, crouch ? 0.3 : 0.96, 0, crouch ? -0.1 : -0.42]; w = crouch ? 21 : 15;
      if (proud) { q = qmul(rec.rest, rotZ(opt.fat ? 0.55 : 0.72)); s = [0, 0.04, 0, 0.97, opt.fat ? 0.3 : 0.34, 0, -0.44]; sw = opt.fat ? [-0.62, -0.62, 0.1, 0.1] : [-0.8, -0.8, 0.14, 0.14]; pit = opt.fat ? -0.5 : -0.66; curl = 0.75; w = 9; z = 0.75; }
    } else if (b) { const kick = Math.max(0, 1 - T * 1.4) * Math.sin(T * 24); s = [0, -0.17, 0, 0.36 + 0.1 * kick, 0.4 - 0.1 * kick, 0.1, 0.05]; sp = [0.22, 0.4]; sw = [0.25 + 0.2 * kick, 0.25 - 0.2 * kick, -0.35 + 0.18 * kick, -0.35 - 0.18 * kick]; curl = 0.9; }
    else if (rec.flop) { s = [0, 0.05, 0, 0.8, 0.85, 0, 0.1]; sw = [1.3, 1.3, -1.32, -1.32]; sp = [0.3, 0.3]; pit = 0.06; curl = 0.3; } // flat out, chin on the cushion
    else { s = [0.08, -0.14, 0, 0.3, 0.62, 0.2, 0.05]; sp = [0.1, 0.3]; sw = [0.5, 0.1, -0.5, -0.1]; curl = 0.8; }
    if (opt.tied) { s[3] = s[4] = 0.42; }
    // up and down on the cushion
    CatArt.skeleton(cat, P); const low = CatArt.bounds().low, pen = -low; let a = -9.81; if (pen > 0) a += Math.max(0, 330 * pen - 21 * vel.y); vel.y += a * dt; P.p[1] += vel.y * dt;
    // the whole body turning to rest
    const D = qmul(q, qconj(P.q)), g = D[0] < 0 ? -1 : 1, n = Math.hypot(D[1], D[2], D[3]), k = n < 1e-9 ? 2 : 2 * Math.atan2(n, g * D[0]) / n, w0 = proud ? 8 : 14;
    if (low < 0.05 || proud) { for (let i = 0; i < 3; i++) vel.w[i] += (g * D[i + 1] * k * w0 * w0 - 1.5 * w0 * vel.w[i]) * dt; }
    P.q = qnorm(qmul(qexp(vel.w.map((x) => x * dt)), P.q));
    P.p[0] += (0 - P.p[0]) * dt * 3; P.p[2] += (0 - P.p[2]) * dt * 3;
    for (let i = 0; i < 7; i++) { const lo = i > 2 && i < 5 ? 0.02 : -9, hi = i > 2 && i < 5 ? 1.03 : 9; vel.s[i] += ((s[i] - P.s[i]) * w * w - 2 * z * w * vel.s[i]) * dt; P.s[i] = clamp(P.s[i] + vel.s[i] * dt, lo, hi); }
    const yaw = T > (f ? 0.3 : 0.42) ? yawToYou(P.q, P.s) * (f && !proud ? 0.8 : 1) : P.s[7]; vel.s[7] += ((yaw - P.s[7]) * 90 - 15 * vel.s[7]) * dt; P.s[7] += vel.s[7] * dt;
    spring(P, 'headPitch', c, 'hp', pit, 10, 0.8, dt); spring(P, 'headRoll', c, 'hr', f || rec.flop || T < 0.42 ? 0 : upright() * 0.8, 9, 0.72, dt); spring(P, 'curl', c, 'cu', curl, 9, 0.5, dt);
    for (let i = 0; i < 4; i++) spring(P.swing, i, c, 'w' + i, sw[i], proud ? 9 : 16, 0.6, dt); for (let i = 0; i < 2; i++) spring(P.splay, i, c, 'p' + i, sp[i], 14, 0.6, dt);
    P.breathe = 0.018 * Math.sin(T * 3.2); P.wag = proud ? 0.5 * Math.sin(T * 2.3) : f ? 0 : T > 0.9 ? 0.35 * Math.sin(T * 9) * Math.max(0, Math.sin(T * 1.7)) : 0;
  }

  // what the face says. Each value is eased towards its target.
  const FACES = {
    held: { lid: 0.8, tilt: 0.14, pupil: 0.5, smile: -0.5, gx: 0.2, gy: -0.3, arc: 1 }, uneasy: { lid: 1.05, tilt: -0.22, pupil: 0.95, smile: -0.7, gx: 0, gy: 0.4, arc: 1 }, fall: { lid: 1.2, tilt: 0, pupil: 1, smile: -0.9, gx: 0, gy: 0, arc: 1 },
    busy: { lid: 0.72, tilt: 0.25, pupil: 0.45, smile: 0.1, gx: 0, gy: 0, arc: 1 }, ouch: { lid: -1, tilt: 0, pupil: 0.5, smile: -1, gx: 0, gy: 0, arc: -1 }, wide: { lid: 1.2, tilt: 0, pupil: 0.3, smile: -0.2, gx: 0, gy: 0, arc: 1 },
    cross: { lid: 0.34, tilt: 0.46, pupil: 0.16, smile: -1, gx: 0.1, gy: -0.1, arc: 1 }, away: { lid: 0.2, tilt: 0.3, pupil: 0.16, smile: -1, gx: -0.75, gy: -0.2, arc: 1 }, proud: { lid: -1, tilt: 0, pupil: 0.4, smile: 1, gx: 0, gy: 0, arc: 1 }, smug: { lid: 0.32, tilt: -0.08, pupil: 0.3, smile: 1, gx: 0.2, gy: 0, arc: 1 }, blink: { lid: -1, tilt: 0, pupil: 0.4, smile: 0, gx: 0, gy: 0, arc: -1 },
  };
  let faceName = 'held';
  function face(dt) {
    let n = 'held'; const T = tm;
    if (mode === 'fall' || mode === 'replay') n = rec && rec.first || score < 0.2 && fallNo > 3 ? 'busy' : 'fall';
    else if (mode === 'grab') n = Math.hypot(...spin) > 2 ? 'uneasy' : 'held'; else if (mode === 'hold') n = T > 0.2 && score > 0.3 ? 'uneasy' : 'held';
    else if (mode === 'land') { if (outcome === 'feet') { const p = rec.first ? 1.4 : 0.95; n = T < 0.16 ? 'ouch' : T < p ? 'wide' : (T - p) % 4.2 < 2.5 ? 'proud' : 'smug'; } else n = T < 0.3 ? 'ouch' : T < 0.62 ? 'wide' : T % 3.4 > 3.28 ? 'blink' : T > 2.2 && T % 5 < 2.4 ? 'away' : 'cross'; }
    else if (mode === 'come' || mode === 'lift') n = outcome === 'feet' ? 'smug' : 'cross';
    faceName = n; const t = FACES[n], f = P.face, k = 1 - Math.exp(-dt * (n === 'blink' || n === 'ouch' ? 40 : 15)); for (const key in t) { if (key === 'arc') { f.arc = t.arc; continue; } f[key] += (t[key] - f[key]) * k; }
    if (t.lid < 0 && f.lid < -0.4) f.lid = Math.min(f.lid, -0.8);
  }

  // ---- hands
  const M = CatArt;
  function anchors() { // where each hand takes hold, given how the cat hangs
    for (let i = 0; i < 2; i++) {
      const a = i ? 15 : 13, px = (M.B[a * 4] + M.B[a * 4 + 4]) / 2 - 0, py = (M.B[a * 4 + 1] + M.B[a * 4 + 5]) / 2, H = qmul(P.q, Cat.halfQ(P.s, i ? -1 : 1)), up = qrot(H, [0, 1, 0]), c = [M.A[(i ? 1 : 3) * 4], M.A[(i ? 1 : 3) * 4 + 1]], w = ease(0.5 - up[1] * 1.4), r = opt.fat ? 0.1 : 0.06;
      hands[i].x = mix(c[0] + up[0] * r, px, w); hands[i].y = mix(c[1] + Math.abs(up[1]) * r + 0.015, py + 0.012, w);
    }
    if (hands[0].x > hands[1].x) hands[0].s = 1, hands[1].s = -1; else hands[0].s = -1, hands[1].s = 1;
    const g = 0.15 - Math.abs(hands[0].x - hands[1].x); if (g > 0) { hands[0].x += hands[0].s * g / 2; hands[1].x += hands[1].s * g / 2; }
  }

  // ---- the visitor
  const spin = [0, 0, 0]; const ptr = new Map(); let pinch = 0, keyTurn = [0, 0, 0], keysHeld = new Set(), lastKey = 0;
  function take() { if (mode === 'replay') return; touched = true; byYou = true; const sq = mode; if (rec && rec.first && (sq === 'fall' || sq === 'land' && tm < 1.6)) { seen.delete(JSON.stringify(opt)); rec.first = false; } mode = 'grab'; tm = 0; spin.fill(0); vel.cos = {}; if (yours === 2 && !raised) say(coarse ? 'Pinch to change how high it starts.' : 'Scroll to change how high it starts.'); from = { y: comY(), x: P.p[0] + Cat.centre(cat, P.q, P.s)[0] }; handsUp = Math.max(handsUp, sq === 'fall' || sq === 'land' ? handsUp : 0); later = null; $('grab').classList.add('held'); wake(); }
  function turn(ax, ay, az) { P.q = qnorm(qmul(qexp([ax, ay, az]), P.q)); }
  function let_go() { $('grab').classList.remove('held'); if (mode !== 'grab') return; mode = 'poise'; }
  const G = $('grab');
  G.addEventListener('pointerdown', (e) => { if (e.button) return; try { G.setPointerCapture(e.pointerId); } catch (_) {} ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } if (mode === 'replay') { scrubTo(e.clientY); playing = false; return; } if (ptr.size === 1) take(); });
  G.addEventListener('pointermove', (e) => {
    const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY;
    if (mode === 'replay') { scrubTo(e.clientY); return; }
    if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); setHold(hold + (d - pinch) / V.k * 0.7); pinch = d; return; }
    if (mode !== 'grab') return; const k = 1 / (V.k * 0.21); turn(dy * k, dx * k, 0); spin[0] = dy * k * 60; spin[1] = dx * k * 60; dirty.show = true;
  });
  const up = (e) => { if (!ptr.delete(e.pointerId)) return; if (ptr.size === 0) let_go(); };
  G.addEventListener('pointerup', up); G.addEventListener('pointercancel', up);
  function setHold(h) { raised = true; hold = clamp(h, 0.6, HOLD(V.tall) + 0.1); dirty.show = true; wake(); }
  stage.addEventListener('wheel', (e) => { if (e.target.closest('#note')) return; e.preventDefault(); setHold(hold - e.deltaY * (e.deltaMode ? 0.02 : 0.0008)); if (mode === 'land' || mode === 'grab') return; }, { passive: false });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (!$('note').hidden) note(false); else if (mode === 'replay') endReplay(); return; }
    if (document.activeElement !== G || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.toLowerCase();
    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'q', 'e'].includes(k)) { e.preventDefault(); if (mode === 'replay') { playing = false; setTime(rt + (k === 'arrowright' || k === 'arrowdown' ? 0.02 : -0.02) * replay.end); return; } if (mode !== 'grab') take(); keysHeld.add(k); lastKey = 0; }
    else if (k === ' ' || k === 'enter') { e.preventDefault(); if (e.repeat) return; if (mode === 'replay') { playing = !playing; return; } if (mode === 'grab') { keysHeld.clear(); let_go(); } else { take(); let_go(); } }
    else if (k === '+' || k === '=') setHold(hold + 0.05); else if (k === '-') setHold(hold - 0.05);
  });
  addEventListener('keyup', (e) => keysHeld.delete(e.key.toLowerCase())); addEventListener('blur', () => keysHeld.clear());
  G.addEventListener('blur', () => { keysHeld.clear(); if (mode === 'grab' && !ptr.size) let_go(); });
  for (const [id, key, onText, offText] of [['moon', 'moon', 'Moon gravity. Six times weaker, and no hurry.', 'Back on Earth, where things are quick.'], ['bowl', 'fat', 'It has eaten all of it. Now it must learn again.', 'It is itself again.'], ['wool', 'tied', 'The wool won. Its legs are no use now.', 'It has its legs back.']]) $(id).addEventListener('click', () => { if (mode === 'replay') endReplay(); change(key); say(opt[key] ? onText : offText); later = null; soon = true; byYou = false; if (mode === 'fall') { rec = null; mode = 'come'; tm = 0; outcome = 'back'; } wake(); });
  $('sound').addEventListener('click', () => { const v = Sound.set(!Sound.on); $('sound').textContent = v ? 'Sound on' : 'Sound off'; $('sound').setAttribute('aria-pressed', !!v); });
  function note(v) { const n = $('note'); n.hidden = !v; $('how').setAttribute('aria-expanded', v); if (v) { const w = n.offsetWidth, h = n.offsetHeight; put(n, clamp(V.W - w - 28 * V.u - V.safe.r, V.safe.l + 16, V.W), Math.max(16, (V.H - h) * (V.tall ? 0.42 : 0.5))); $('shut').focus({ preventScroll: true }); } else $('how').focus({ preventScroll: true }); }
  $('how').addEventListener('click', () => note($('note').hidden)); $('shut').addEventListener('click', () => note(false));
  addEventListener('pointerdown', (e) => { if (!$('note').hidden && !e.target.closest('#note') && !e.target.closest('#how')) { $('note').hidden = true; $('how').setAttribute('aria-expanded', false); } });

  // ---- strips of earlier falls
  const strips = []; let painter = null;
  function addStrip(r) {
    // how long this fall lasted before the cushion
    r.end = tf; const el = document.createElement('button'), cv = document.createElement('canvas'); el.className = 'strip'; el.style.opacity = 0; el.append(cv); el.setAttribute('aria-label', 'Fall ' + fallNo + ', landed on its ' + r.outcome + '. Walk through it.');
    const s = { r, el, cv, stale: true, no: fallNo }; el.addEventListener('click', () => (replay === r ? endReplay() : startReplay(s))); strips.push(s); $('falls').append(el);
    // keep the very first one, for the record
    while (strips.length > V.strips.n) { const o = strips.splice(oldest(), 1)[0]; if (o.r === replay) { strips.splice(1, 0, o); break; } o.el.style.opacity = 0; o.el.disabled = true; setTimeout(() => o.el.remove(), 420); }
    hangStrips();
  }
  const oldest = () => { const i = strips.findIndex((s, j) => j && !s.r.first); return i < 0 ? 1 : i; }; // the first fall and the first good one stay up
  function hangStrips() { if (!V.strips) return; while (strips.length > V.strips.n) strips.splice(oldest(), 1)[0].el.remove(); strips.forEach((s, i) => { const [x, y, a] = V.strips.at(i), e = s.el.style; e.left = x + 'px'; e.top = y + 'px'; e.width = V.strips.w + 'px'; e.height = V.strips.h + 'px'; e.transform = `rotate(${a}deg)`; }); }
  const TP = { q: null, s: new Array(8).fill(0), p: [0, 0, 0], swing: [0, 0, 0, 0], splay: [0, 0], curl: 0.35, fat: 0, face: { ...FACES.fall } };
  function paintStrip(s) { // six stills, evenly spaced in time, like Marey's
    const { w, h, frames: n } = V.strips, d = Math.max(2, V.dpr), c = s.cv, x = c.getContext('2d'); c.width = Math.round(w * d); c.height = Math.round(h * d); s.stale = false; if (!s.el.disabled) { if (s.el.style.opacity === '0' && !calm.matches) { s.el.classList.add('new'); } s.el.style.opacity = 1; } const pad = w * 0.06, head = V.tall ? 0 : 11 * V.u, fh = (h - head - pad * (n + 1)) / n, fw = w - pad * 2; x.scale(d, d); x.fillStyle = '#fbeed6'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) {
      const y = head + pad + i * (fh + pad); x.fillStyle = i % 2 ? '#f0dcb8' : '#f3e2c1'; x.fillRect(pad, y, fw, fh); poseAt(s.r, s.r.end * i / (n - 1), TP); TP.p = Cat.centre(s.r.cat, TP.q, TP.s).map((v) => -v); CatArt.skeleton(s.r.cat, TP);
      const ppm = Math.min(fw / 0.62, fh / 0.40);
      x.save(); x.beginPath(); x.rect(pad, y, fw, fh); x.clip();
      if (painter.ok) { const W = Math.min(cCat.width, Math.round(fw * d)), H = Math.min(cCat.height, Math.round(fh * d)); painter.draw(s.r.cat, TP, INK, 0.02, 0.0, ppm * d, W, H, { ss: 2, flat: true }); x.drawImage(cCat, 0, cCat.height - H, W, H, pad, y, fw, fh); }
      else CatArt.plain(x, s.r.cat, TP, INK, (v) => pad + fw / 2 + v * ppm, (v) => y + fh / 2 - v * ppm, ppm);
      x.restore();
    }
    if (s.r.first) star(x, w * 0.71, h - w * 0.31, w * 0.23);
  }

  function star(x, cx, cy, r) { for (const [g, col] of [[1.22, INK.cInk], [1, INK.cEye]]) { x.fillStyle = col; x.beginPath(); for (let i = 0; i < 10; i++) { const a = -1.75 + i * Math.PI / 5, q = (i % 2 ? 0.47 : 1) * r * g; x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } x.closePath(); x.lineJoin = 'round'; x.fill(); } }

  // ---- walking through a fall
  let replay = null, rt = 0, playing = false, ghost = null;
  function startReplay(s) { const r = s.r; if (mode === 'fall') { land(); } replay = r; mode = 'replay'; tm = 0; rt = 0; playing = true; handsUp = 1; $('walk').hidden = false; stage.classList.add('walking'); strips.forEach((o) => o.el.classList.toggle('on', o === s)); say(''); $('say').style.visibility = V.tall ? '' : ''; say('Drag up and down to walk through this fall.'); ghost = null; P.headPitch = P.headRoll = 0; P.swing.fill(0); P.splay.fill(0); P.curl = 0.35; if (V.tall) $('falls').style.visibility = 'hidden'; wake(); }
  function endReplay() { if (!replay) return; const f = strips.find((s) => s.r === replay); replay = null; $('walk').hidden = true; $('falls').style.visibility = ''; stage.classList.remove('walking'); strips.forEach((o) => o.el.classList.remove('on')); from = null; mode = 'come'; tm = 0; outcome = 'back'; byYou = false; R.live = 0.6; if (P.p[1] > 0.25) { nextQ = holdPose(); } say('Again.'); if (f) f.el.focus({ preventScroll: true }); }
  function setTime(t) { rt = clamp(t, 0, replay.end); $('time').value = Math.round(1000 * rt / replay.end); dirty.show = true; wake(); }
  function scrubTo(y) { const m = (V.cy - y) / V.k, d = replay.y0 - m; setTime(Math.sqrt(2 * Math.max(0, d) / replay.cat.g)); }
  $('time').addEventListener('input', (e) => { playing = false; setTime(e.target.value / 1000 * replay.end); }); $('done').addEventListener('click', endReplay);

  // ---- drawing
  const INK = { cInk: '#1f1b2a', cCoat: '#2b2638', cLit: '#4b4562', cCream: '#fbeed6', cPink: '#f2a08e', cEye: '#f7c948', cYarn: '#dc4a2c', cLine: '#8279a0' };
  painter = new CatArt.CatPainter(cCat); painter.onrestore = () => { dirty.show = true; strips.forEach((s) => { s.stale = true; }); wake(); };
  let quality = 1;
  function whiskers(c, P) {
    const H = M.H, C = M.HC; if (H[2] < 0.12) return; const pt = (x, y, z) => [X(C[0] + H[0] * x + H[3] * y + H[6] * z), Y(C[1] + H[1] * x + H[4] * y + H[7] * z)]; c.strokeStyle = '#fbeed6'; c.lineWidth = Math.max(1, 1.5 * V.u); c.lineCap = 'round'; c.globalAlpha = clamp((H[2] - 0.12) * 4, 0, 1);
    for (const s of [-1, 1]) { if (s * H[8] < -0.8 * H[2] - 0.35) continue; for (let i = 0; i < 3; i++) { const a = pt(0.066, -0.026 - i * 0.006, s * 0.026), m = pt(0.062, -0.018 - i * 0.012, s * 0.075), b = pt(0.045, -0.02 - i * 0.022, s * 0.118); c.beginPath(); c.moveTo(...a); c.quadraticCurveTo(...m, ...b); c.stroke(); } } c.globalAlpha = 1;
  }
  function draw() {
    if (dirty.room) { Room.room(xRoom, V, I, opt); dirty.room = false; }
    const d = V.dpr; xBack.clearRect(0, 0, V.W, V.H); xFront.clearRect(0, 0, V.W, V.H);
    if (burst.r > 0.004) Room.burst(xBack, V, I, burst);
    Room.cushionBack(xBack, V, I, dent);
    if (world.zoomed !== cam.z) { world.zoomed = cam.z; world.style.transform = cam.z === 1 ? '' : `scale(${cam.z.toFixed(4)})`; }
    // the cat's shadow gathers under it
    const sk = CatArt.skeleton(cat, P), b = CatArt.bounds();
    if (mode === 'replay' && replay) ghosts(xBack);
    const ppm = V.k * d, W = cCat.width, X0 = Math.round((X(P.p[0]) - V.side / 2) * d) / d, Y0 = Math.round((Y(P.p[1]) - V.side / 2) * d) / d; cCat.style.transform = `translate(${X0}px,${Y0}px)`;
    const wx = (X0 + V.side / 2 - V.cx) / V.k, wy = (V.cy - Y0 - V.side / 2) / V.k; if (mode === 'replay') CatArt.skeleton(cat, P);
    if (painter.ok) painter.draw(replay ? replay.cat : cat, P, INK, wx, wy, ppm, W, W, { shadow: 0.13, ss: (d < 1.5 ? 1.6 : 1) * quality });
    whiskers(xFront, P); if (mode === 'fall' || mode === 'replay') turns(); if (mode === 'land' && tm < 0.5) puff(xFront); if (!painter.ok && (painter.failed || !painter.gl)) CatArt.plain(xBack, cat, P, INK, X, Y, V.k);
    if (handsUp < 1) { const h = ease(handsUp) * 1.0; for (const i of [1, 0]) Room.hand(xFront, V, I, X(hands[i].x), Y(hands[i].y + h * 1.5), open, hands[i].s, V.cx + (hands[i].x * 1.0 + hands[i].s * 0.12) * V.k); }
    Room.cushionFront(xFront, V, I, dent, R);
  }
  // An arrow round each half: how much spin that half has, measured from the body, about the length of the cat.
  const side = [1, 1];
  function turns() {
    const w = qrot(P.q, [1, 0, 0]), sg = w[0] < 0 ? -1 : 1, r = opt.fat ? 0.152 : 0.128, mid = [1, -1].map((h) => qrot(qmul(P.q, Cat.halfQ(P.s, h)), [h > 0 ? 0.115 : -0.09, -0.01, 0]));
    // folded up, the two halves cover each other: keep the arrows a hand apart
    const gx = mid[0][0] - mid[1][0], gy = mid[0][1] - mid[1][1], gap = Math.hypot(gx, gy) || 1e-3, more = Math.max(0, (opt.fat ? 0.23 : 0.2) - gap) / gap; mid[0][0] += gx * more * 0.35; mid[0][1] += gy * more * 0.35; mid[1][0] -= gx * more * 0.65; mid[1][1] -= gy * more * 0.65;
    for (let h = 0; h < 2; h++) {
      const v = clamp(h ? R.rear : R.front, -1, 1), Q = qmul(P.q, Cat.halfQ(P.s, h ? -1 : 1)), e = qrot(Q, [sg, 0, 0]), c = mid[h], n = Math.hypot(e[0], e[1]); if (Math.abs(v) < 0.07 || n < 0.2) continue;
      // a ring seen exactly edge on would be a line, so it is always drawn a little open
      if (Math.abs(e[2]) > 0.3) side[h] = e[2] > 0 ? -1 : 1; const open = side[h] * Math.max(0.3, Math.abs(e[2])), ex = e[0] / n, ey = e[1] / n, D = v < 0 ? -1 : 1, len = 0.5 + 1.75 * Math.abs(v), k = V.k;
      const at = (a) => [X(P.p[0] + c[0] + r * (-ey * Math.cos(a) + ex * open * Math.sin(a))), Y(P.p[1] + c[1] + r * (ex * Math.cos(a) + ey * open * Math.sin(a)))], a0 = Math.PI / 2 - D * len * 0.55, a1 = Math.PI / 2 + D * len * 0.45, m = 22, wide = k * (0.016 + 0.012 * Math.min(1, Math.abs(v) * 1.5));
      for (const [grow, col] of [[k * 0.0065, I.ink], [0, I.sleeve]]) {
        for (let i = 0; i < m; i++) { const p = a0 + (a1 - a0) * i / m, q = a0 + (a1 - a0) * (i + 1.25) / m, x = Math.sin((p + q) / 2) < -0.05 ? xBack : xFront, A = at(p), B = at(q); x.strokeStyle = col; x.lineCap = i ? 'butt' : 'round'; x.lineWidth = wide * (0.3 + 0.7 * i / m) + grow * 2; x.beginPath(); x.moveTo(...A); x.lineTo(...B); x.stroke(); }
        const A = at(a1 - D * 0.12), B = at(a1), t = Math.atan2(B[1] - A[1], B[0] - A[0]), hd = wide * 1.35 + grow * 1.7, x = Math.sin(a1) < -0.05 ? xBack : xFront, ux = Math.cos(t), uy = Math.sin(t), bx = B[0] - ux * grow, by = B[1] - uy * grow; x.fillStyle = col; x.lineJoin = 'round'; x.beginPath(); x.moveTo(bx + ux * hd * 1.35, by + uy * hd * 1.35); x.lineTo(bx - uy * hd, by + ux * hd); x.lineTo(bx + uy * hd, by - ux * hd); x.closePath(); x.fill();
      }
    }
  }
  function lean(dt) {
    const first = rec && rec.first, close = first && (mode === 'fall' || mode === 'land' && tm < 4.2);
    if (first && mode === 'fall') cam.to = 1 + (cam.near() - 1) * ease((tf / rec.ends - 0.3) / 0.62); else if (!close) cam.to = 1;
    cam.z += (cam.to - cam.z) * (1 - Math.exp(-dt * (close ? 9 : 2.6))); if (Math.abs(cam.z - cam.to) < 0.0006) cam.z = cam.to; if (!close && (mode !== 'land' || tm > 5.3)) stage.classList.remove('closeup');
    const on = first && mode === 'land' && outcome === 'feet' && tm > 1.55; if (on && !burst.on) { burst.t = 0; Sound.say('proud'); } burst.on = on; burst.t += dt;
    if (calm.matches) burst.r += ((on ? 1 : 0) - burst.r) * (1 - Math.exp(-dt * 3)); else { const n = 4, h = dt / n; for (let i = 0; i < n; i++) { burst.v += (((on ? 1 : 0) - burst.r) * (on ? 90 : 60) - (on ? 9 : 16) * burst.v) * h; burst.r = Math.max(0, burst.r + burst.v * h); } }
  }
  // the air leaving the cushion
  function puff(c) {
    const t = tm / 0.5, e = 1 - (1 - t) * (1 - t), s = puff.v || 1, x0 = X(dent.x), y0 = V.cy + V.ch * 0.02; c.save(); c.strokeStyle = I.cream; c.lineCap = 'round'; c.globalAlpha = Math.min(1, (1 - t) * 2.2);
    for (const d of [-1, 1]) for (let i = 0; i < 3; i++) { const a = -0.12 - i * 0.33, r0 = (0.33 + 0.10 * e - i * 0.03) * V.k, r1 = r0 + (0.075 - i * 0.012) * V.k * s * Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.12)); c.lineWidth = (6.5 - i) * V.u * (1 - t * 0.6); c.beginPath(); c.moveTo(x0 + d * Math.cos(a) * r0, y0 + Math.sin(a) * r0 * 0.8); c.lineTo(x0 + d * Math.cos(a) * r1, y0 + Math.sin(a) * r1 * 0.8); c.stroke(); }
    c.restore();
  }
  function ghosts(c) {
    if (!ghost || ghost.w !== V.W || ghost.h !== V.H || ghost.of !== replay) {
      ghost = document.createElement('canvas'); ghost.width = V.W * V.dpr; ghost.height = V.H * V.dpr; ghost.w = V.W; ghost.h = V.H; ghost.of = replay; const x = ghost.getContext('2d'), n = 5;
      for (let i = 0; i < n; i++) { poseAt(replay, replay.end * i / (n - 1), TP); TP.face = FACES.fall; CatArt.skeleton(replay.cat, TP); const S = V.side, X0 = X(TP.p[0]) - S / 2, Y0 = Y(TP.p[1]) - S / 2; if (painter.ok) { painter.draw(replay.cat, TP, INK, TP.p[0], TP.p[1], V.k * V.dpr, cCat.width, cCat.width, {}); x.drawImage(cCat, X0 * V.dpr, Y0 * V.dpr); } }
      CatArt.skeleton(replay.cat, P);
    }
    c.save(); c.globalAlpha = 0.2; c.drawImage(ghost, 0, 0, V.W, V.H); c.restore();
  }

  // ---- time
  function update(dt) {
    tm += dt; spring(P, 'fat', vel, 'fat', mode === 'replay' ? (replay.cat.opt.fat ? 1 : 0) : opt.fat ? 1 : 0, 15, 0.4, dt);
    if (tint.t < 1) { tint.t = Math.min(1, tint.t + dt * 1.6); tint.now = mix(tint.from, tint.to, ease(tint.t)); paint(); }
    if (later && tm > later[0] && mode === 'land') { say(later[1]); later = after; after = null; }
    lean(dt);
    if (mode === 'hold') {
      P.q = qnorm(P.q); setCom(0, hold - (V.dip = (V.dip || 0) * Math.exp(-dt * 6)), 0); P.s[7] += (yawToYou(P.q, P.s) - P.s[7]) * (1 - Math.exp(-dt * 9)); P.s[5] = 0.06 * Math.sin(tm * 5); CatArt.skeleton(cat, P); anchors();
      if (tm > (fallNo ? 0.45 : 1.05) && painter.ready()) drop(); else if (tm > 1.2 && (painter.failed || !painter.gl)) drop();
    } else if (mode === 'fall') {
      open = Math.min(1, open + dt * 9); if (tm > 0.1) handsUp = Math.min(1, handsUp + dt * 2.2); const x = rec.first ? tf / rec.ends : 0, slow = (rec.first ? mix(0.32, 0.12, ease(x / 0.16) * (1 - ease((x - 0.82) / 0.18))) : score < 0.35 ? 0.34 : 0.56) * (opt.moon ? 1.6 : 1); tf += dt * slow; const i = poseAt(rec, tf, P); if (tf < rec.T) readSpin(rec, i, true); CatArt.skeleton(cat, P); if (CatArt.bounds().low <= 0 || tf > rec.T * 1.6) land();
    } else if (mode === 'land') {
      handsUp = Math.min(1, handsUp + dt * 2.2); const n = Math.max(1, Math.ceil(dt / 0.004)); for (let i = 0; i < n; i++) settle(dt * 0.85 / n); R.live = Math.max(0, R.live - dt * 2); R.front *= Math.exp(-dt * 9); R.rear *= Math.exp(-dt * 9);
      const stay = (outcome === 'feet' ? (rec.first ? 8.4 : 3) : fallNo === 1 ? 2.1 : 1.7) + (byYou ? 4.5 : 0) + (good > 12 ? 3 : 0) + (fallNo > 45 && !byYou ? 7 : 0); if (tm > (soon ? Math.min(stay, 0.7) : stay) && $('note').hidden) { mode = 'come'; tm = 0; byYou = false; }
    } else if (mode === 'come') { // hands on their way down
      if (tm === dt || !hands.set) { hands.set = 1; } handsUp = Math.max(0, 1 - tm / 0.42); open = 1 - ease((tm - 0.3) / 0.14); CatArt.skeleton(cat, P); anchors(); P.breathe *= 0.9; if (tm > 0.5) { mode = 'lift'; tm = 0; from = { q: P.q.slice(), s: P.s.slice(), y: comY(), x: P.p[0] + Cat.centre(cat, P.q, P.s)[0], c: { headPitch: P.headPitch, headRoll: P.headRoll, curl: P.curl }, sw: P.swing.slice(), sp: P.splay.slice() }; nextQ = holdPose(); }
    } else if (mode === 'lift') {
      const D = calm.matches ? 0.9 : 0.62, t = ease(tm / D), a = HELD(); P.q = slerp(from.q, nextQ, ease((tm - 0.06) / (D - 0.08))); for (let i = 0; i < 7; i++) P.s[i] = clamp(mix(from.s[i], a[i], t), cat.lo[i], cat.hi[i]); P.headPitch = from.c.headPitch * (1 - t); P.headRoll = from.c.headRoll * (1 - t); P.curl = mix(from.c.curl, 0.35, t); for (let i = 0; i < 4; i++) P.swing[i] = from.sw[i] * (1 - t); P.splay[0] = from.sp[0] * (1 - t); P.splay[1] = from.sp[1] * (1 - t); P.s[7] += (yawToYou(P.q, P.s) - P.s[7]) * (1 - Math.exp(-dt * 12)); P.wag *= 0.9; setCom(from.x * (1 - t), mix(from.y, hold, t), 0); CatArt.skeleton(cat, P); anchors(); R.live = Math.min(1, R.live + dt * 1.6); if (tm >= D) { V.dip = 0; startHold(); }
    } else if (mode === 'grab' || mode === 'poise') {
      handsUp = Math.min(1, handsUp + dt * 3.5); open = Math.min(1, open + dt * 9); const t = 1 - Math.exp(-dt * 11), a = HELD(); let y = comY(); y += (hold - y) * t; from.x *= 1 - t; R.live = Math.min(1, R.live + dt * 3); R.front *= 0.8; R.rear *= 0.8; R.text = '0.000';
      if (keysHeld.size) { const r = 2.6 * dt, h = (k) => keysHeld.has(k) ? 1 : 0; turn((h('arrowdown') - h('arrowup')) * r, (h('arrowright') - h('arrowleft')) * r, (h('q') - h('e')) * r); }
      // it hangs a little behind the finger
      const w = qrot(qconj(P.q), spin); const sway = [clamp(-w[1] * 0.012, -0.2, 0.2), 0, clamp(-w[0] * 0.05, -0.7, 0.7)]; for (let i = 0; i < 7; i++) { const g = a[i] + (sway[i] || 0) + (i === 5 ? clamp(w[1] * 0.02, -0.3, 0.3) : 0); vel.s[i] += ((g - P.s[i]) * 260 - 13 * vel.s[i]) * dt; P.s[i] = clamp(P.s[i] + vel.s[i] * dt, cat.lo[i], cat.hi[i]); } for (let i = 0; i < 3; i++) spin[i] *= Math.exp(-dt * 12);
      for (const k of ['headPitch', 'headRoll']) P[k] *= 1 - t; for (let i = 0; i < 4; i++) P.swing[i] *= 1 - t; P.splay[0] *= 1 - t; P.splay[1] *= 1 - t; P.curl += (0.35 - P.curl) * t; P.wag *= 1 - t; P.breathe = 0; P.s[7] += (yawToYou(P.q, P.s) - P.s[7]) * (1 - Math.exp(-dt * 10)); setCom(from.x, y, 0);
      if (mode === 'poise' && Math.abs(hold - y) < 0.02 && tm > 0.12) { P.headPitch = P.headRoll = 0; drop(); }
    } else if (mode === 'replay') {
      if (playing) { rt += dt * 0.16 * (replay.cat.opt.moon ? 2 : 1); if (rt > replay.end + 0.08) rt = 0; $('time').value = Math.round(1000 * Math.min(1, rt / replay.end)); }
      const t = Math.min(rt, replay.end), i = poseAt(replay, t, P); R.live = 1; readSpin(replay, Math.min(i, replay.n - 1), false);
    }
    // the cushion
    const pen = mode === 'land' || mode === 'come' ? Math.max(0, -CatArt.bounds().low) : mode === 'lift' ? Math.max(0, -CatArt.bounds().low) : 0; const target = pen > 0.002 ? pen * 0.8 : 0;
    if (target > dent.d) { dent.v = 0; dent.d = mix(dent.d, target, 1 - Math.exp(-dt * 60)); dent.x = P.p[0]; } else { const n = 4, h = dt / n; for (let i = 0; i < n; i++) { dent.v += ((target - dent.d) * 420 - 13 * dent.v) * h; dent.d += dent.v * h; } }
    dent.w = opt.fat ? 0.27 : outcome === 'feet' ? 0.2 : 0.235; face(dt);
    for (const s of strips) if (s.stale && (painter.ok || painter.failed || !painter.gl) && mode !== 'fall' && (mode !== 'land' || tm > 0.25)) { paintStrip(s); dirty.show = true; break; }
  }
  function paint() { I = Room.mixInk(Room.EARTH, Room.MOON, tint.now); const s = document.documentElement.style; s.setProperty('--wall', I.wall); s.setProperty('--floor', I.floor); stage.classList.toggle('night', tint.to > 0.5); document.querySelector('meta[name=theme-color]').content = I.wall; dirty.room = true; }

  let last = 0, raf = 0, acc = 0, slowSum = 0, slowN = 0, idle = 0;
  function wake() { idle = 0; if (!raf && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } }
  function frame(now) {
    raf = 0; if (document.hidden) return; const real = last ? (now - last) / 1000 : 1 / 60; last = now; raf = requestAnimationFrame(frame); acc += Math.min(real, 0.1);
    if (!painter.ok && painter.gl && !painter.failed) painter.ready();
    // when it is only sitting there being proud, fifteen pictures a second will do
    const still = mode === 'land' && tm > 2.4 && cam.z === cam.to && !(burst.on && burst.t < 1.5) && !dirty.room && tint.t >= 1; if (still && acc < 0.062) return; if (mode === 'replay' && !playing && !dirty.show && !dirty.room && !strips.some((s) => s.stale)) { acc = 0; return; }
    dirty.show = false; const dt = Math.min(acc, 0.07); acc = 0; update(dt); draw();
    if (!still && real < 0.2) { slowSum += real; if (++slowN === 40) { const m = slowSum / 40; if (m > 0.024 && quality > 0.5) quality *= 0.82; else if (m < 0.0175 && quality < 1) quality = Math.min(1, quality * 1.06); slowSum = slowN = 0; } }
  }
  document.addEventListener('visibilitychange', () => { const h = document.hidden; if (worker) worker.postMessage({ awake: !h }); Sound.hush(h); keysHeld.clear(); if (h) { cancelAnimationFrame(raf); raf = 0; } else wake(); });
  let rz = 0; addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { layout(); if (!$('note').hidden) note(true); wake(); }); });

  // ---- begin
  layout(); paint(); say('This cat has never landed on its feet.'); rec = null; P.q = facing([0.88, 0, 0.47], [0.04, -1, 0.05]); P.s[7] = yawToYou(P.q, P.s); startHold(); if (document.fonts) document.fonts.ready.then(() => { layout(); wake(); });
  self.cat = { get state() { return { mode, outcome, fallNo, good, falls, score: +score.toFixed(3), first: !!(rec && rec.first), z: cam.z, R, since, hold, text: R.text, worst: R.worst, faceName, quality, P, rec, say: sayText, strips: strips.length }; }, V, change, hurry(n) { if (worker) worker.postMessage({ rate: n }); } };
  raf = requestAnimationFrame(frame);
})();
