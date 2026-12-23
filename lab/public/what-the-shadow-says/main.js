import { solve, hash } from './solver.js';
import { PAIRS } from './pairs.js';
import { clean } from './font.js';
import { createRenderer } from './render.js';
import { createFlat } from './flat.js';
import { encode, decode } from './link.js';
import { wakeSound, setSound, soundOn, click, loose, patter, sleepSound } from './sound.js';

const $ = id => document.getElementById(id);
const canvas = $('table'), hint = $('hint'), hintText = $('hintText'), form = $('write'), say = $('say'), mean = $('mean'), send = $('send');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = Math.min(innerWidth, innerHeight) < 600;
const RAD = Math.PI / 180, TAU = Math.PI * 2;

// Enamels. css for the interface, linear light for the tiles.
const INKS = [
  { css: '#e63a24', rgb: [.82, .048, .020] },   // tomato
  { css: '#1c55dc', rgb: [.018, .105, .72] },   // cobalt
  { css: '#eaa500', rgb: [.86, .42, .006] },    // mustard
  { css: '#1f9a48', rgb: [.018, .335, .070] },  // leaf
];

const pieces = PAIRS.map(([a, b], i) => ({ a: clean(a), b: clean(b), ink: INKS[i % 4], found: false }));
const own = { a: '', b: '', ink: INKS[1], found: true, own: true };
let sent = null;

let renderer = null, flat = false;
let s = null;                      // the solved sculpture
let piece = null, index = 0;
let box = { x: 0, y: 0, w: 100, h: 100 }, cssW = 1, cssH = 1, dpr = 1, quality = 1, shape = 0;

// tiles: x y z seed r g b
let tiles = new Float32Array(0), n = 0;
let flight = null, moved = true;

// light. raw is where the hand put it, v is what is drawn; both are shadow length per unit of height
let raw = [1, -1], v = [1, -1], vv = [0, 0], goal = [1, -1], tau = 0.07;
let alone = 0, helped = false; // a while after the last touch the sun finds the answer by itself
let owed = false; // a lock found during the very first touch cannot sound until the finger lifts
let glint = 2; // where the glint is on its way across the letters
let locked = false, glow = 0, lockWait = 0, hunt = 0;

// view
let tilt = 0, yaw = 0, tiltV = 0, yawV = 0, tiltG = 0, yawG = 0;

let mode = calm ? 'user' : 'show', show = { t: 0, turn: 0 };
let dragged = false, everFound = false, sideSeen = false, writing = false;
let raf = 0, last = 0;

const len = p => Math.hypot(p[0], p[1]);
const turn = (p, d) => { const c = Math.cos(d), q = Math.sin(d); return [p[0] * c - p[1] * q, p[0] * q + p[1] * c]; };
const elev = p => Math.atan2(1, len(p));
const make = (p, el) => { const k = 1 / Math.tan(el) / len(p); return [p[0] * k, p[1] * k]; };
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
// angle between two suns, in degrees
function apart(p, q) {
  const d = (p[0] * q[0] + p[1] * q[1] + 1) / Math.sqrt((p[0] * p[0] + p[1] * p[1] + 1) * (q[0] * q[0] + q[1] * q[1] + 1));
  return Math.acos(clamp(d, -1, 1)) / RAD;
}

// ---------------------------------------------------------------- pieces

function build(p, how = 'fly') {
  const first = !s;
  const next = solve(p.a, p.b, { w: box.w, h: box.h }, { maxCells: small ? 1700 : 2400 });
  shape = box.w / box.h;
  s = next; piece = p;
  const order = (get, k) => Array.from({ length: k }, (_, i) => i).sort((i, j) => get(i) - get(j));
  const N = next.n, to = new Float32Array(N * 7);
  for (let i = 0; i < N; i++) {
    to.set(next.tiles.subarray(i * 3, i * 3 + 3), i * 7);
    to[i * 7 + 3] = ((i * 0.618034) % 1) * 97; to.set(p.ink.rgb, i * 7 + 4);
  }
  if (first || calm || how === 'cut') { tiles = to; n = N; flight = null; moved = true; }
  else {
    const m = Math.max(n, N), from = new Float32Array(m * 7), dest = new Float32Array(m * 7), late = new Float32Array(m);
    const oo = order(i => tiles[i * 7] - tiles[i * 7 + 1] * 0.02, n), no = order(i => to[i * 7] - to[i * 7 + 1] * 0.02, N);
    for (let i = 0; i < m; i++) {
      const a = oo[Math.floor(i * n / m)], b = no[Math.floor(i * N / m)];
      from.set(tiles.subarray(a * 7, a * 7 + 7), i * 7); dest.set(to.subarray(b * 7, b * 7 + 7), i * 7);
      late[i] = i / m * 0.75 + ((i * 0.618034) % 1) * 0.25;
    }
    flight = { from, dest, late, to, N, m, t: 0, dur: how === 'type' ? 0.55 : 1.25 };
    tiles = from.slice(); n = m; moved = true;
    if (how !== 'type') patter(1.1);
  }
  locked = false; hunt = 0; lockWait = 0;
  document.documentElement.style.setProperty('--ink', p.ink.css);
  canvas.setAttribute('aria-label', `Letters over a white table say: ${p.a}. Their shadow is ${p.own ? 'readable and says: ' + p.b : 'scrambled. Arrow keys move the sun.'}`);
  marks(); wake();
}

// Somewhere near the answer, far enough away to be nonsense.
function scatter(p) {
  // turn towards the open side of the table, below the letters
  const h = hash(p.b + p.a), side = s.light[0] > 0 ? -1 : 1;
  return make(turn(s.light, side * (30 + (h >> 4) % 26) * RAD), s.elevation + ((h >> 12) % 9 - 4) * RAD);
}

function go(i, byHand = true) {
  if (writing) stopWriting();
  const list = sent ? [sent, ...pieces] : pieces;
  index = (i + list.length) % list.length;
  if (byHand) mode = 'user';
  build(list[index]);
  if (byHand) { left(); raw = scatter(piece); tau = 0.35; if (tiltG > 0.1) setSide(false); }
  if (calm && !byHand) raw = s.light.slice();
  say.value = mean.value = ''; check();
  hints();
}

function marks() {
  const list = sent ? [sent, ...pieces] : pieces, el = $('marks');
  if (el.children.length !== list.length) {
    el.replaceChildren(...list.map((p, i) => {
      const b = document.createElement('button'); b.type = 'button';
      b.append(document.createElement('i')); b.style.setProperty('--c', p.ink.css);
      b.addEventListener('click', () => { wakeSound(); go(i); });
      return b;
    }));
  }
  list.forEach((p, i) => {
    const b = el.children[i], cur = p === piece;
    b.classList.toggle('found', p.found);
    cur ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current');
    b.setAttribute('aria-label', `${i + 1}: ${p.a}${p.found ? ', found' : ''}`);
  });
}

// ---------------------------------------------------------------- the lock

function left() {
  helped = false; clearTimeout(alone);
  alone = setTimeout(() => { if (mode === 'user' && !locked && !touching && !writing && tiltG < 0.12) { helped = true; tau = 1.1; raw = s.light.slice(); wake(); } }, 30000);
}

// The hand moves raw. Near the answer the light is drawn in, and inside a small zone it rests on it.
function pull() {
  const e = apart(raw, s.light), help = Math.min(1, hunt / 25);
  const hold = (touching === 'touch' ? 1.5 : 1.1) + help * 0.9, reach = 5 + help * 4;
  const zone = locked ? hold * 1.7 : hold;
  if (e <= zone) return s.light.slice();
  if (e >= reach) return raw.slice();
  const u = (e - zone) / (reach - zone), k = u * (2 - u) * 0.35 + u * 0.65; // how much of the error is left
  const keep = k * reach / e * (e / reach);
  return [s.light[0] + (raw[0] - s.light[0]) * keep, s.light[1] + (raw[1] - s.light[1]) * keep];
}

function setLocked(on) {
  if (on === locked) return;
  locked = on;
  if (!on) { glint = 2; if (mode === 'user' && !writing && touching) loose(); return; }
  glint = calm ? 2 : -0.25;
  if (mode === 'user' && !writing && dragged) {
    owed = !helped && !click();
    if (touching === 'touch' && navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(12);
    if (!piece.found) $('live').textContent = `The shadow says: ${piece.b}`;
    piece.found = true;
    marks();
  }
  if (!everFound) { everFound = true; setTimeout(() => form.classList.remove('shut'), calm ? 0 : 700); }
  hints();
}

// ---------------------------------------------------------------- words on the table

let hintNow = '';
const LOOK = 'Now look from the side';
hintText.addEventListener('click', () => { wakeSound(); setSide(true); });
function setHint(t) {
  if (t === hintNow) return;
  hintNow = t;
  if (t) hintText.textContent = t;
  hintText.disabled = t !== LOOK;
  hint.classList.toggle('on', !!t);
}
function hints() {
  if (writing) return setHint(short ? 'Say a little more. The shadow needs somewhere to hide.' : note);
  if (tiltG > 0.1) return setHint(mode === 'show' || sideSeen === 1 ? 'Drag to walk around it' : '');
  if (!dragged) return setHint(sent && piece === sent ? 'Someone sent you this. Drag to move the sun.' : 'Drag to move the sun');
  if (locked && !sideSeen) return setHint(LOOK);
  if (!locked && hunt > 20) {
    const [a, b] = s.dir, q = Math.abs(a) >= b ? 'down and to the ' : 'mostly down, a little ';
    return setHint('It falls ' + q + (a > 0 ? 'right' : 'left'));
  }
  setHint('');
}

// ---------------------------------------------------------------- frame

function wake() { if (!raf && !document.hidden) { last = 0; raf = requestAnimationFrame(tick); } }

let slow = 0, frames = 0, acc = 0, before = 0, settled = false;
function tick(now) {
  raf = 0;
  const real = last ? (now - last) / 1000 : 1 / 60, dt = Math.min(real, 0.05);
  if (last) measure(real);
  last = now;
  if (step(dt)) raf = requestAnimationFrame(tick); else last = 0;
  render();
}

function measure(d) {
  if (d > 0.2) return;
  acc += d; frames++;
  if (frames < 30) return;
  const avg = acc / frames; acc = frames = 0;
  slow = avg > 0.024 ? slow + 1 : 0;
  if (slow < 2 || settled) return;
  slow = 0;
  // if drawing less did not help, the screen itself is slow: go back and leave it alone
  if (before && avg > before * 0.88) { quality /= 0.78; settled = true; resize(true); }
  else if (quality > 0.45) { before = avg; quality *= 0.78; resize(true); }
}

function step(dt) {
  let busy = false;
  if (flight) {
    const f = flight; f.t += dt / f.dur;
    const stretch = 1.45;
    for (let i = 0; i < f.m; i++) {
      const u = ease(clamp(f.t * stretch - f.late[i] * (stretch - 1), 0, 1)), j = i * 7;
      for (let k = 0; k < 7; k++) tiles[j + k] = f.from[j + k] + (f.dest[j + k] - f.from[j + k]) * u;
      tiles[j + 3] = f.dest[j + 3];
    }
    moved = true; busy = true;
    if (f.t >= 1) { tiles = f.to; n = f.N; flight = null; }
  }

  if (mode === 'show') { perform(dt); busy = true; }
  else {
    if (touching === 'mouse' || touching === 'touch') { if (!locked) hunt += dt; }
    goal = pull();
    const on = goal[0] === s.light[0] && goal[1] === s.light[1], near = Math.hypot(goal[0] - v[0], goal[1] - v[1]);
    if (on && !calm && (locked || near < 0.075)) {
      // caught: the light drops into the notch like a part with some weight, a little too far and back
      for (let i = 0, h = dt / 4; i < 4; i++) for (const a of [0, 1]) { vv[a] += ((goal[a] - v[a]) * 1500 - vv[a] * 30) * h; v[a] += vv[a] * h; }
    } else {
      const k = 1 - Math.exp(-dt / tau);
      for (const a of [0, 1]) { const d = (goal[a] - v[a]) * k; v[a] += d; vv[a] = clamp(d / Math.max(dt, 1e-3), -2, 2); }
    }
    const gap = Math.hypot(goal[0] - v[0], goal[1] - v[1]);
    if (gap < 4e-4 && Math.hypot(vv[0], vv[1]) < 0.02) { v = goal.slice(); vv = [0, 0]; if (!touching && !flight) tau = 0.07; } else busy = true;
    if (on && gap < 0.014 && !flight) setLocked(true); else if (!on) setLocked(false);
  }

  // glow: the moment of the lock settles in
  const g = locked ? 1 : 0;
  if (glow !== g) { glow += (g - glow) * (1 - Math.exp(-dt / 0.16)); if (Math.abs(g - glow) < 0.004) glow = g; busy = true; }

  if (glint < 1.35) { glint += dt / 0.62; busy = true; }

  // view: critically damped
  const w = calm ? 60 : touching === 'view' ? 26 : mode === 'show' ? 2.9 : 5.2;
  for (const [a, av, ag, set] of [[tilt, tiltV, tiltG, (p, q) => { tilt = p; tiltV = q; }], [yaw, yawV, yawG, (p, q) => { yaw = p; yawV = q; }]]) {
    const x = a - ag, e = Math.exp(-w * dt), c = (av + w * x) * dt;
    const nx = ag + (x + c) * e, nv = (av - w * c) * e;
    if (Math.abs(nx - ag) < 1e-4 && Math.abs(nv) < 1e-3) set(ag, 0); else { set(nx, nv); busy = true; }
  }
  return busy;
}

// When nobody is here, the sun does its rounds. Every fourth sentence is also shown from the side.
function perform(dt) {
  const side = index % 4 === 0 && !show.over;
  const T = [2.7, side ? 1.7 : 2.3, side ? 7.4 : 0, 2.6]; // arrive, stay, walk around, leave
  show.t += dt;
  const t = show.t, dir = show.turn % 2 ? -1 : 1, stay = T[0] + T[1], end = stay + T[2];
  let off = 0;
  if (t < T[0]) off = -dir * 26 * Math.pow(1 - t / T[0], 1.7);
  else if (t > end) off = dir * 26 * Math.pow(Math.min(1, (t - end) / T[3]), 1.7);
  const out = side && t > stay && t < end - 1.7, was = tiltG;
  if (out) { tiltG = 1.1; yawG = (s.dir[0] > 0 ? 1 : -1) * (0.62 - 0.42 * (t - stay) / (T[2] - 1.7)); } else tiltG = yawG = 0;
  if (was !== tiltG) { sideButton(); hints(); }
  const want = make(turn(s.light, off * RAD), s.elevation + Math.abs(off) * 0.22 * RAD);
  const k = flight ? 1 - Math.exp(-dt / 0.25) : 1 - Math.exp(-dt / 0.05);
  v[0] += (want[0] - v[0]) * k; v[1] += (want[1] - v[1]) * k;
  const on = off === 0 && !flight;
  if (on) v = s.light.slice();
  setLocked(on);
  if (t > end + T[3]) {
    show.t = 0; show.turn++;
    if (index === pieces.length - 1 || show.over) { show.over = true; if (index === 0) { mode = 'user'; raw = s.light.slice(); tau = 0.6; return; } }
    go(index + 1, false); // carry on from wherever the light is now
  }
  raw = v.slice();
}

// ---------------------------------------------------------------- camera and drawing

const cam = { vp: new Float32Array(16), hinv: new Float32Array(9), eye: [0, 0, 1], tilt: 0, zoom: 1 };
let offX = 0, offY = 0;
function camera() {
  const ct = Math.cos(tilt), st = Math.sin(tilt), cy = Math.cos(yaw), sy = Math.sin(yaw);
  const r = [cy, sy, 0], c = [st * sy, -st * cy, ct];
  const u = [c[1] * r[2] - c[2] * r[1], c[2] * r[0] - c[0] * r[2], c[0] * r[1] - c[1] * r[0]];
  const lean = clamp(tilt / 0.6, 0, 1), sm = lean * lean * (3 - 2 * lean), R = Math.hypot(s.W, s.H, s.zMax);
  const k = sm * 0.85 / R;
  // fit both words and the tiles between them
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  const put = (x, y, z) => {
    const w = 1 - k * (c[0] * x + c[1] * y + c[2] * z), X = (r[0] * x + r[1] * y) / w, Y = (u[0] * x + u[1] * y + u[2] * z) / w;
    if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y;
  };
  const T = s.B, Q = s.tiles;
  for (const x of [T.x, T.x + T.w]) for (const y of [T.y, T.y - T.h]) put(x, y, 0);
  for (const x of [s.A.x, s.A.x + s.A.w]) for (const y of [s.A.y, s.A.y - s.A.h]) put(x, y, 0);
  if (sm > 0) for (let i = 0; i < Q.length; i += 3) put(Q[i], Q[i + 1], Q[i + 2]);
  const zoom = Math.min((box.w + (cssW - box.w) * 0.6 * sm) / (x1 - x0), box.h / (y1 - y0), 46) * (1 + 0.012 * glow * (1 - sm));
  fitZoom = fitZoom && flight ? fitZoom + (zoom - fitZoom) * 0.14 : zoom;
  const cx = (x0 + x1) / 2, cyy = (y0 + y1) / 2;
  fitX = flight ? fitX + (cx - fitX) * 0.14 : cx; fitY = flight ? fitY + (cyy - fitY) * 0.14 : cyy;
  const Z = fitZoom, sx = 2 * Z / cssW, syy = 2 * Z / cssH;
  const ox = (box.x + box.w / 2) / cssW * 2 - 1 - fitX * sx, oy = 1 - (box.y + box.h / 2) / cssH * 2 - fitY * syy;
  const row = (q, m, o, t) => [q[0] * m - k * o * c[0], q[1] * m - k * o * c[1], q[2] * m - k * o * c[2], t];
  const X = row(r, sx, ox, ox), Y = row(u, syy, oy, oy), zc = -1 / (6 * R), D = [c[0] * zc, c[1] * zc, c[2] * zc, 0], W = [-k * c[0], -k * c[1], -k * c[2], 1];
  for (let i = 0; i < 4; i++) { cam.vp[i * 4] = X[i]; cam.vp[i * 4 + 1] = Y[i]; cam.vp[i * 4 + 2] = D[i]; cam.vp[i * 4 + 3] = W[i]; }
  // screen to table, for z = 0
  const a = X[0], b = X[1], cc = X[3], d = Y[0], e = Y[1], f = Y[3], g = W[0], h = W[1], i = W[3];
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + cc * C;
  const M = [A, -(b * i - cc * h), b * f - cc * e, B, a * i - cc * g, -(a * f - cc * d), C, -(a * h - b * g), a * e - b * d];
  for (let q = 0; q < 3; q++) for (let w = 0; w < 3; w++) cam.hinv[w * 3 + q] = M[q * 3 + w] / det;
  cam.eye = c; cam.tilt = sm; cam.zoom = Z;
}
let fitZoom = 0, fitX = 0, fitY = 0;

// The pane of sunlight the words lie in. Its bars stay clear of both sentences when the light is right.
const TURN = -10 * RAD, BAR = 4.6, pane = [0, 0, 1, 1];
function light() {
  const c = Math.cos(TURN), q = -Math.sin(TURN), k = flight && pane[2] > 1 ? 0.14 : 1, h = s.zMean * 0.4;
  const w = s.W * c + s.H * q + BAR * 1.5, t = s.H * c + s.W * q + BAR * 1.5;
  pane[2] += (w - pane[2]) * k; pane[3] += (t - pane[3]) * k;
  pane[0] = (v[0] - s.light[0]) * h; pane[1] = (v[1] - s.light[1]) * h;
}

const frame = { pane, bar: [Math.cos(TURN), Math.sin(TURN), BAR, BAR * 0.34], v, b: {}, view: [0, 0, 0, 0], cam, lock: 0, tile: [0, 0, 0], moved: true, zMax: 1, pxc: 1, dpr: 1 };
function render() {
  if (!renderer || !s) return;
  camera(); light();
  const b = frame.b;
  b.x0 = b.y0 = b.sx0 = b.sy0 = 1e9; b.x1 = b.y1 = b.sx1 = b.sy1 = -1e9; b.z1 = 0;
  for (let i = 0; i < n * 7; i += 7) {
    const x = tiles[i], y = tiles[i + 1], z = tiles[i + 2], X = x + z * v[0], Y = y + z * v[1];
    if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x; if (y < b.y0) b.y0 = y; if (y > b.y1) b.y1 = y; if (z > b.z1) b.z1 = z;
    if (X < b.sx0) b.sx0 = X; if (X > b.sx1) b.sx1 = X; if (Y < b.sy0) b.sy0 = Y; if (Y > b.sy1) b.sy1 = Y;
  }
  if (cam.tilt < 0.001) {
    const h = cam.hinv; // straight down: a plain rectangle
    frame.view = [-h[0] + h[6], -h[4] + h[7], h[0] + h[6], h[4] + h[7]];
  } else frame.view = [-1e4, -1e4, 1e4, 1e4];
  if (moved) { renderer.setTiles(tiles, n); frame.tile = Array.from(tiles.subarray((n >> 1) * 7 + 4, (n >> 1) * 7 + 7)); }
  frame.v = v; frame.lock = glow; frame.glint = glint < 1.35 ? s.W * (glint - 0.5) : 1e5; frame.moved = moved; frame.zMax = Math.max(1, b.z1); frame.pxc = cam.zoom * dpr; frame.dpr = dpr;
  frame.shadowRes = quality < 0.7 ? 1024 : 0;
  renderer.draw(frame);
  moved = false;
}

function resize(keep) {
  cssW = innerWidth; cssH = innerHeight;
  const vv = window.visualViewport, kb = vv && writing ? Math.max(0, cssH - vv.height - vv.offsetTop) : 0;
  const root = document.documentElement.style;
  root.setProperty('--kb', kb + 'px');
  const dock = $('dock').offsetHeight; root.setProperty('--dock', dock + 'px');
  dpr = Math.min(devicePixelRatio || 1, small ? 2.5 : 2) * quality;
  const big = cssW * cssH * dpr * dpr, cap = small ? 2.6e6 : 7.5e6;
  if (big > cap) dpr *= Math.sqrt(cap / big);
  const w = Math.round(cssW * dpr), h = Math.round(cssH * dpr);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const cs = getComputedStyle(document.documentElement), wide = cssW > 760;
  const top = Math.max(56, $('side').getBoundingClientRect().bottom) + (kb ? vv.offsetTop : 0), low = dock + kb + (cssH < 480 || kb ? 16 : 80);
  const mx = Math.max(wide ? cssW * 0.08 : 28, $('hint').offsetLeft + (cssH < 480 ? 60 : 0));
  box = { x: mx, y: top + (cssH < 480 ? 8 : wide ? cssH * 0.04 : 26), w: cssW - 2 * mx, h: 0 };
  box.h = Math.max(90, cssH - low - box.y);
  if (s && !keep && !kb && Math.abs(Math.log(box.w / box.h / shape)) > 0.3) { const was = locked; build(piece, writing ? 'type' : 'fly'); if (was || writing) raw = s.light.slice(); else if (mode !== 'show') raw = scatter(piece); }
  wake();
}

// ---------------------------------------------------------------- hands

let touching = '';
const fingers = new Map();
let from = null;
const xy = e => [e.clientX, e.clientY];

canvas.addEventListener('pointerdown', e => {
  if (document.activeElement && document.activeElement !== document.body && document.activeElement !== canvas) document.activeElement.blur();
  canvas.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, xy(e));
  clearTimeout(alone); helped = false;
  if (mode === 'show') { mode = 'user'; raw = v.slice(); }
  const turnView = e.button === 2 || e.ctrlKey || fingers.size > 1 || tiltG > 0.12;
  touching = turnView ? 'view' : e.pointerType === 'touch' ? 'touch' : 'mouse';
  if (!turnView) tau = 0.05;
  if (fingers.size > 1) from = null;
  canvas.classList.add('held');
  wake();
});
canvas.addEventListener('pointermove', e => {
  const p = fingers.get(e.pointerId); if (!p) return;
  const q = xy(e), dx = q[0] - p[0], dy = q[1] - p[1];
  if (touching === 'view') look(dx / fingers.size, dy / fingers.size);
  else {
    // the shadow follows the finger
    const k = (touching === 'touch' ? 0.8 : 1) / (cam.zoom * Math.max(12, s.zMean * 1.1));
    let r = [raw[0] + dx * k, raw[1] - dy * k];
    const l = len(r);
    if (l > 2.7) r = r.map(c => c * 2.7 / l);
    raw = r;
    from = (from || 0) + Math.hypot(dx, dy);
    if (from > 24 && !dragged) { dragged = true; hints(); }
  }
  fingers.set(e.pointerId, q);
  wake();
});
function up(e) {
  if (!fingers.delete(e.pointerId)) return;
  wakeSound();
  if (!fingers.size) {
    if (touching === 'view' && tiltG < 0.14) { tiltG = 0; yawG = Math.round(yawG / TAU) * TAU; sideButton(); }
    if (locked) raw = s.light.slice();
    touching = ''; from = null; canvas.classList.remove('held'); hints(); left();
  }
  wake();
}
for (const t of ['touchend', 'click']) addEventListener(t, () => { wakeSound(); if (owed) setTimeout(() => { if (owed && locked) click(); owed = false; }, 80); }, { passive: true });
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('contextmenu', e => e.preventDefault());

function look(dx, dy) {
  tiltG = clamp(tiltG - dy * 0.0052, 0, 1.44);
  yawG -= dx * 0.0052 * clamp(tiltG * 2, 0, 1);
  if (tiltG > 0.35 && sideSeen !== 2) { sideSeen = sideSeen === 1 ? 2 : 1; hints(); }
  sideButton();
}
let wheelEnd = 0;
canvas.addEventListener('wheel', e => {
  e.preventDefault();
  if (mode === 'show') { mode = 'user'; raw = v.slice(); }
  look(-e.deltaX * 0.4, -e.deltaY * 0.4);
  clearTimeout(wheelEnd); wheelEnd = setTimeout(() => { if (tiltG < 0.14) { tiltG = 0; yawG = Math.round(yawG / TAU) * TAU; sideButton(); wake(); } }, 180);
  wake();
}, { passive: false });

function sideButton() {
  const on = tiltG > 0.12;
  document.body.classList.toggle('side', on && !flat);
  $('side').textContent = on ? 'From above' : 'From the side'; $('side').setAttribute('aria-pressed', String(on));
}
function setSide(on) {
  if (mode === 'show') { mode = 'user'; raw = locked ? s.light.slice() : v.slice(); }
  tiltG = on ? 1.12 : 0; yawG = on ? (s.dir[0] > 0 ? 0.5 : -0.5) : Math.round(yawG / TAU) * TAU;
  if (on) sideSeen = sideSeen || 1; else if (sideSeen) sideSeen = 2;
  sideButton(); hints(); wake();
}
$('side').addEventListener('click', () => { wakeSound(); setSide(tiltG <= 0.12); });
$('sound').addEventListener('click', () => {
  setSound(!soundOn()); if (soundOn()) click();
  $('sound').setAttribute('aria-pressed', String(soundOn())); $('sound').title = soundOn() ? 'Sound on' : 'Sound off';
});
$('next').addEventListener('click', () => { wakeSound(); go(index + 1); });

canvas.addEventListener('keydown', e => {
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
  if (!d) return;
  e.preventDefault(); wakeSound(); left();
  if (mode === 'show') { mode = 'user'; raw = v.slice(); }
  if (tiltG > 0.12) { look(d[0] * 24, d[1] * -24); return wake(); }
  const k = e.shiftKey ? 0.012 : 0.04, was = locked;
  raw = [clamp(raw[0] + d[0] * k, -2.6, 2.6), clamp(raw[1] + d[1] * k, -2.6, 2.6)];
  if (was && apart(raw, s.light) < 3.4) raw = [s.light[0] + d[0] * 0.09, s.light[1] + d[1] * 0.09];
  hunt += 0.05; tau = 0.05; dragged = true; hints(); wake();
});
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') { if (e.key === 'Escape') { e.target.blur(); canvas.focus({ preventScroll: true }); } return; }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'n') go(index + 1); else if (e.key === 'p') go(index - 1); else if (e.key === 's') setSide(tiltG <= 0.12);
});

// ---------------------------------------------------------------- writing

let typing = 0, short = false, note = '';
function startWriting() {
  if (writing) return;
  writing = true; mode = 'user'; dragged = true; document.body.classList.add('writing');
  if (tiltG) setSide(false);
  hints(); resize(true); setTimeout(() => resize(true), 350);
}
function stopWriting() {
  writing = false; document.body.classList.remove('writing', 'typing'); resize(true);
}
function check() {
  const a = clean(say.value).trim(), b = clean(mean.value).trim();
  const fits = !(a && b && writing && piece === own && s.missing > 0);
  send.disabled = !(a && b && fits); send.hidden = !(say.value || mean.value);
  send.textContent = fits ? (navigator.share && small ? 'Send link' : 'Copy link') : 'Say more';
  if (short !== !fits) { short = !fits; hints(); }
}
function typed() {
  const a = clean(say.value).trim(), b = clean(mean.value).trim();
  own.ink = INKS[hash(a + b) % 2 ? 1 : 3];
  if (!a && !b) { check(); return; }
  if (a !== own.a || b !== own.b || piece !== own) {
    own.a = a; own.b = b;
    build({ ...own, a: a || 'HELLO THERE', b: b || '...' }, 'type'); piece = own;
    raw = s.light.slice(); tau = 0.12;
  }
  check(); marks();
}
for (const f of [say, mean]) {
  f.addEventListener('focus', () => { document.body.classList.add('typing'); startWriting(); resize(true); });
  f.addEventListener('input', () => {
    // show only what can be cut out of enamel
    const c = clean(f.value); if (c !== f.value.toUpperCase()) { const at = f.selectionStart; f.value = c; f.setSelectionRange(at, at); }
    clearTimeout(typing); typing = setTimeout(typed, 140);
  });
}
form.addEventListener('focusout', () => setTimeout(() => {
  if (writing && !form.contains(document.activeElement)) { document.body.classList.remove('typing'); if (!say.value && !mean.value) stopWriting(); else resize(true); }
}, 60));
say.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); mean.focus(); } });
form.addEventListener('submit', async e => {
  e.preventDefault(); clearTimeout(typing); typed();
  if (send.disabled) return;
  wakeSound();
  const url = location.origin + location.pathname + '#' + encode(own.a, own.b);
  let done = 'Copied';
  try {
    if (navigator.share && small) { await navigator.share({ title: own.a, url }); done = 'Sent'; }
    else await navigator.clipboard.writeText(url);
  } catch (err) {
    if (err && err.name === 'AbortError') return;
    const t = document.createElement('textarea'); t.value = url; document.body.append(t); t.select();
    const ok = document.execCommand('copy'); t.remove();
    if (!ok) { history.replaceState(null, '', url); done = 'In the address bar'; }
  }
  send.textContent = done; $('live').textContent = done; click();
  if (done !== 'In the address bar') { note = 'Now act innocent.'; hints(); }
  setTimeout(() => { note = ''; check(); hints(); }, 3600);
});

// ---------------------------------------------------------------- start

function arrive() {
  const got = decode(location.hash.slice(1));
  if (!got) return false;
  sent = { a: got[0], b: got[1], ink: INKS[hash(got[0] + got[1]) % 2 ? 1 : 3], found: false };
  mode = 'user';
  return true;
}
function begin() {
  form.classList.add('shut'); marks(); resize(true);
  const guest = arrive();
  index = 0; build(guest ? sent : pieces[0], 'cut');
  if (guest) { say.placeholder = 'Write one back'; raw = scatter(sent); v = make(turn(raw, 8 * RAD), elev(raw)); tau = 0.5; }
  else if (calm) raw = v = s.light.slice();
  else v = make(turn(s.light, -26 * RAD), s.elevation + 5.7 * RAD);
  resize(true); hints(); check();
}
addEventListener('hashchange', () => { if (arrive()) { if (writing) stopWriting(); go(0); dragged = false; hints(); } });

function boot() {
  try { renderer = createRenderer(canvas, small); } catch (err) { console.error(err); renderer = null; }
  if (!renderer) {
    // a canvas that has tried WebGL cannot be used for 2D, so draw on a fresh one
    const probe = canvas.getContext('2d');
    if (probe) { renderer = createFlat(canvas); flat = true; }
  }
}
boot(); begin();
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); renderer = null; });
canvas.addEventListener('webglcontextrestored', () => { boot(); moved = true; wake(); });
addEventListener('resize', () => resize());
if (window.visualViewport) { visualViewport.addEventListener('resize', () => resize(writing)); visualViewport.addEventListener('scroll', () => writing && resize(true)); }
if (document.fonts) document.fonts.ready.then(() => resize(true));
document.addEventListener('visibilitychange', () => { sleepSound(document.hidden); if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else wake(); });

// for the test scripts
window.shadow = {
  get state() { return { mode, index, a: piece.a, b: piece.b, locked, tilt, n, raw, v, light: s.light, error: apart(v, s.light), missing: s.missing, awake: !!raf, quality, dpr, flying: !!flight, zoom: cam.zoom, zMean: s.zMean, flat }; },
  go, setSide,
  aim(d) { mode = 'user'; raw = v = turn(s.light, d * RAD); dragged = true; tau = 0.07; locked = false; wake(); },
};
