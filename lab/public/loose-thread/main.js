// The story, the hand, and the clock.
import { gauge, compose, clean, measure, FACES, GROUND, DARK, OAT, MADDER, MOSS } from "./knit.js";
import { Yarn, LOOP, SHAPE } from "./yarn.js";
import { Sim, M } from "./sim.js";
import { Sound } from "./sound.js";

const $ = id => document.getElementById(id), canvas = $("c"), clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t), calm = matchMedia("(prefers-reduced-motion: reduce)");
const PALETTE = [[.292, .280, .256], [.017, .0175, .0215], [.62, .50, .33], [.225, .0165, .0135], [.066, .078, .024]];

let yarn;
try { yarn = new Yarn(canvas); } catch (e) { console.warn(e); }

const sim = new Sim(), sound = new Sound();
let g, chart, comp, N = 0, S = 0, U = 0, target = 0, par = 0, act = 0, mode = "idle", since = 0, now = 0;
let v = 0, tens = 0, tensTo = 0, narrow = 0, pullX = 0, pullY = 0, pvx = 0, pvy = 0, fxS = 0, kick = 0;
let hand = null, grabbed = null, pullTime = 0, held = 0, needles = null, needleIn = 0, knitTime = 8, knitFrom = 0, lastCount = 0, stitchesWere = 0;
let message = "", gift = false, typed = "", queue = [], blink = 0, cursorCells = [], idleFor = 0, tugs = 0, touched = false, wanted = null, nextStory = null;
let quality = 0, slowFrames = 0, frameMs = 16;

// The lines. Each is knitted after the one before it has been destroyed.
const NUM = ["NO", "ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX", "SEVEN", "EIGHT", "NINE", "TEN", "ELEVEN", "TWELVE"];
const count = () => S.toLocaleString("en-US");
const hours = () => { const h = Math.round(S / 1500); return NUM[clamp(h, 1, 12)] + (h > 1 ? " HOURS" : " HOUR"); };   // a steady hand makes about 25 stitches a minute
const LINES = {
  open: () => ({ parts: [{ text: g.cols < 60 ? "THIS\nWEBSITE IS\nKNITTED." : g.H < 520 ? "THIS WEBSITE IS KNITTED." : "THIS WEBSITE\nIS KNITTED.", faces: g.H < 520 ? ["small"] : undefined }, { text: g.cols < 60 ? "PLEASE\nDO NOT\nPULL THE" : g.H < 520 ? "PLEASE DO NOT PULL THE" : "PLEASE DO NOT\nPULL THE", gap: 3, faces: g.H < 520 ? ["small"] : undefined }, { text: "LOOSE THREAD.", gap: 3, color: MADDER }], a: MADDER, b: DARK, tail: 2, loose: 13, next: "count" }),
  count: () => ({ parts: [{ text: "THAT WAS" }, { text: count(), color: MOSS, faces: ["huge", "big"], gap: 3 }, { text: "STITCHES.", gap: 6 }, { gap: 3, text: `${hours()} BY HAND.`, faces: ["tall", "small"] }], a: MOSS, b: DARK, tail: 2, loose: 8, next: "moved" }),
  moved: () => ({ parts: [{ text: "WE HAVE MOVED THE THREAD." }], a: MADDER, b: OAT, tail: 2, loose: 6, left: true, next: "none" }),
  none: () => ({ parts: [{ text: "THERE IS\nNO THREAD." }], a: OAT, b: DARK, tail: 2, hemColor: GROUND, next: "fine" }),
  fine: () => ({ parts: [{ text: "FINE.", faces: ["huge", "big"] }, { text: "HERE.", faces: ["huge", "big"], gap: 4 }], a: MADDER, b: DARK, tail: 4, loose: 19, arrow: true, bands: ["dots"], next: "write" }),
  write: () => ({ parts: [{ text: act === "own" ? "KNIT SOMETHING ELSE." : act === "write" ? "IT IS STILL\nYOUR TURN." : gift ? "KNIT SOMETHING BACK." : "KNIT SOMETHING YOURSELF." }], a: MADDER, b: DARK, tail: 1, loose: g.cols < 60 ? 5 : 8, bands: ["mid", "low", "dots"], next: "write" }),
  gift: () => ({ ...signature(message), tail: 2, loose: 9, next: "guilt" }),
  guilt: () => ({ parts: [{ text: "THAT WAS" }, { text: count(), color: MOSS, faces: ["huge", "big"], gap: 3 }, { text: "STITCHES.", gap: 6 }, { gap: 3, text: "SOMEBODY LIKED YOU.", faces: ["tall", "small"] }], a: MOSS, b: DARK, tail: 2, loose: 8, next: "write" }),
  own: () => ({ ...signature(message), tail: 1, loose: g.cols < 60 ? 5 : 9, next: "write" }),
};
// the words choose the band and the dye, so the same words always make the same cloth
function signature(t) {
  let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const dyes = [[MADDER, DARK], [MOSS, DARK], [MADDER, OAT], [MOSS, OAT], [DARK, MADDER], [DARK, MOSS]], [a, b] = dyes[h % 6];
  return { parts: [{ text: t }], a, b, bands: (h >> 4) % 2 ? ["rose", "mid", "low", "dots"] : ["mid", "low", "dots"] };
}

function setLine(name, same) {
  const l = same && line ? line : LINES[name](); act = name; nextStory = l.next;
  comp = compose(g, l.parts, { a: l.a, b: l.b, bands: l.bands, faces: l.faces, head: 34 });
  chart = comp.chart;
  if (l.hemColor !== undefined) for (let i = (g.rows - 3) * g.cols; i < N; i++) chart[i] = l.hemColor;
  par = ((g.rows - 1) & 1) ^ (l.left ? 1 : 0);                // which way the last row runs decides which corner the thread hangs from
  sim.T = l.tail; line = l; S = N - Math.min(l.loose || 0, g.cols >> 2);   // somebody has already pulled a few
  if (l.arrow) arrow(l);
  yarn.chart(chart, g.cols, g.rows);
  $("words").textContent = sentence(l.parts.map(p => p.text).join(" "));
  $("type").tabIndex = act === "write" ? 0 : -1;
  typed = ""; $("type").value = ""; queue = []; cursorCells = [];
}
let line;
const sentence = s => s.toLowerCase().replace(/(^|[.?!] )([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace(/@/g, "love").replace(/\n/g, " ");
function arrow(l) {                                            // knitted, and pointing at the thread it means
  const { cols, rows } = g, end = rows - 4, top = Math.min(end - 10, comp.textBottom + 3), c0 = S % cols - (cols < 60 ? 0 : 1);
  for (let r = top; r < end; r++) for (let q = -5; q <= 5; q++) {
    const d = end - 1 - r, on = d < 6 ? Math.abs(q) <= d : Math.abs(q) <= 1;
    const i = r * cols + c0 + q; if (c0 + q < cols && r >= 0) { if (on) chart[i] = l.a; else if (Math.abs(q) <= (d < 7 ? d + 1 : 2)) chart[i] = GROUND; }
  }
}

function layout(keep) {
  const W = innerWidth, H = canvas.clientHeight || innerHeight, frac = S ? U / S : 1, auto = keep && mode === "pull" && grabbed && grabbed.auto > 200 && !grabbed.wheel ? grabbed.auto / N : 0;
  g = gauge(W, H); N = g.cols * g.rows;
  const base = Math.min(devicePixelRatio || 1, W < 600 ? 2.5 : 2), most = 7.2e6;
  const dpr = Math.min(base, Math.sqrt(most / (W * H))) * [1, .8, .64, .5][quality];
  yarn.resize(W, H, dpr);
  sim.reset(g, 7);
  if (keep) {
    const text = typed; line = act === "open" ? null : line; setLine(act, true); sim.reset(g, line.tail);
    U = target = Math.round(frac * S);
    if (mode === "pull") { mode = "idle"; release(); }
    if (act === "write" && text) { typed = text; $("type").value = text; restitch(true); }
    if (U < S) { sim.scatter(Math.max(1, N + line.tail - U - 12), W * .6); }
    if (mode === "idle" && U > 0) { sim.Y = N + sim.T - sim.out - U; const F = front(); sim.hang(F.x, F.y); }
    if (mode === "knit" || mode === "enter") { knitFrom = U; since = 0; mode = "knit"; needleIn = 1; const F = front(); sim.Y = 8; sim.out = N + sim.T - U - 8; sim.hang(F.x, F.y); }
    if (auto && mode === "idle") rip(auto * N);                  // a phone that puts its keyboard away must not stop the needles from getting their yarn
  }
  fxS = W / 2; wake();
}

// Same arithmetic as warp() in the shader, for the one point where the yarn leaves the cloth.
function warp(x, y) {
  const b = Math.max(0, yb() - y), cx = g.W / 2, e1 = Math.exp(-b / (g.w * 9)), e2 = Math.exp(-b / (g.w * 30)), s = sig();
  const k = Math.exp(-(x - fxS) * (x - fxS) / (s * s) - b / (g.w * 5));
  let X = cx + (x - cx) * (1 - narrow * (e2 * .7 + e1 * .3)); X += (fxS - x) * k * .10 * Math.min(1, Math.hypot(pullX, pullY) / g.w);
  return { x: X + pullX * (k * .75 + e2 * .45), y: y + pullY * (k * .75 + e2 * .30) - narrow * g.w * 9 * e2 * (1 - k) + Math.abs(x - bowX) * bow * e1, z: -SHAPE.D * g.w };
}
const yb = () => g.top + (U / g.cols) * g.rh + g.w * .5, sig = () => g.w * mix(8, 34, clamp(v / 260, 0, 1));
function front() {
  const i = Math.max(0, Math.ceil(U - 1e-6) - 1), left = clamp(U - i, 0, 1), row = Math.floor(i / g.cols), kk = i - row * g.cols, dir = ((row + par) & 1) ? -1 : 1, col = dir > 0 ? kk : g.cols - 1 - kk;
  const span = left < .35 ? ease(left / .35) : 1, corner = kk === g.cols - 1 ? ease(clamp((left - .3) / .4, 0, 1)) : 0;
  const p = warp((col + .5 + dir * (-.5 + span + corner * .1)) * g.w + g.x0, (row + .5) * g.rh + g.top - SHAPE.H * g.w + corner * .5 * g.rh);
  p.row = row; p.dir = dir; return p;
}

// Pulling. The hand sets a tension; the cloth answers with a speed that has some mass, and gives in the longer it goes on.
function grab(x, y, auto) {
  if (!yarn) return false;
  if (mode === "empty" || mode === "enter") return false;
  if (U <= 0) return false;
  if (mode === "knit" || mode === "leave") { dropNeedles(); target = U = Math.max(1, Math.floor(U)); }
  let f = 1;
  if (!auto) { let best = 1e9; for (let i = 3; i < M; i++) { const d = Math.hypot(sim.sx[i] - x, sim.sy[i] + sim.sz[i] * .3 - y) - (i / M) * 30; if (d < best) { best = d; f = i / (M - 1); } } }
  if (f > .86 && sim.out < .01) f = 1;
  if (f < 1) sim.letGo(f); else if (sim.out > 0) sim.letGo(1);
  const e = M - 1; sound.wake();
  hand = { x: sim.sx[e], y: sim.sy[e], z: sim.sz[e], tx: x, ty: y, vx: 0, vy: 0 };
  grabbed = { x: hand.x, y: hand.y, auto }; mode = "pull"; held = 0; idleFor = 0; canvas.classList.add("held"); hideLabel(); wake(); return true;
}
function release() {
  if (!hand) return;
  if (sim.n > 0) { sim.first = Math.min(sim.first, sim.n - 1); }
  sim.fold(); hand = null; grabbed = null; canvas.classList.remove("held"); if (mode === "pull") { mode = "idle"; since = 0; }
  tensTo = 0; sound.run(0); wake();
  if (act === "own" && U === S) showLabel();
}

function pulling(dt) {
  const h = hand; held += dt;
  const px = h.x, py = h.y, a = 1 - Math.exp(-dt * 24);
  h.x += (h.tx - h.x) * a; h.y += (Math.min(h.ty, g.H - 6) - h.y) * a; h.z += (14 - h.z) * a; h.vx = (h.x - px) / dt; h.vy = (h.y - py) / dt;
  const F = front(), D = Math.hypot(h.x - F.x, h.y - F.y, (h.z || 0) - F.z), hi = sim.L * .965;
  const far = Math.hypot(h.x - grabbed.x, h.y - grabbed.y), reach = .24 * Math.min(g.W, g.H) + 40;
  const p = clamp(Math.max((far - 12) / reach, grabbed.auto ? 0 : (held - .4) * .3), 0, 1.25);      // simply holding on is a pull too
  // it starts one loop at a time; holding on makes it run
  const patience = clamp(held / 3.2, 0, 1), top = N / (act === "open" ? 7.5 : act === "own" || act === "gift" ? 6.5 : 5.6);
  let want = p <= 0 ? 0 : p * p * mix(26, top, patience * patience * Math.min(1, p));
  want = Math.max(want, p > 0 ? 3.5 * p : 0);
  if (grabbed.auto) want = grabbed.auto;
  v += (want - v) * (1 - Math.exp(-dt * (want > v ? 2.2 : 7)));
  if (v < .4 && want === 0) v = 0;
  let need = D / hi - sim.Y + sim.down, dU = v * dt;
  if (need > dU) dU += Math.min(need - dU, dt * 260);
  dU = Math.min(dU, target);
  target -= dU; sim.Y += dU; pullTime += dt;
  tensTo = clamp(.22 + p * .55 + v / 900 + (need > 0 ? .25 : 0), 0, 1.25);
  const small = grabbed.auto < 200 && !grabbed.wheel;            // the thread's own little tugs only make it longer
  let spare = sim.Y - sim.down - D / hi * 1.015 - .15; sim.sag(h.x, h.y - h.z * .3, v, dt, spare); spare = sim.Y - sim.down - D / hi * 1.015 - .15;
  if (spare > 0 && v > 1.5 && !small) sim.feed(Math.min(spare, v * dt * 1.6 + spare * dt * 6), h.x, h.y, h.vx, h.vy, v);
  const L = Math.hypot(h.x - F.x, h.y - F.y) || 1; h.dx = (h.x - F.x) / L; h.dy = (h.y - F.y) / L;
}

function gone() {                                              // the last loop: everything that is still up comes down
  U = target = 0; stitchesWere = N; if (sim.Y > 0) sim.letGo(0); sim.Y = 0; hand = null; grabbed = null; canvas.classList.remove("held");
  mode = "empty"; since = 0; v = 0; tensTo = 0; sound.run(0);
}
function dropNeedles() { if (needles) for (const n of needles) n.out = Math.max(n.out || 0, .001); }

function startKnit() {
  const next = wanted || nextStory; wanted = null; const outWas = sim.n; setLine(next);
  // the tail may be longer or shorter than the last one; the yarn numbers shift with it
  for (let k = 0; k < sim.n; k++) sim.pos[k * 4 + 3] = N + sim.T - k;
  sim.dirty = 0; sim.out = N + sim.T; if (outWas < N + sim.T) sim.n = outWas;
  mode = "enter"; since = 0; needleIn = 0; knitFrom = 0; knitTime = (g.W < 600 ? 6.5 : 8.5) * (calm.matches ? .7 : 1);
  needles = [{ side: -1, seed: .3 }, { side: 1, seed: .71 }];
  const k = Math.max(0, sim.n - 1) * 4; sim.px = sim.pos[k]; sim.py = sim.pos[k + 1]; for (let i = 0; i < M; i++) { sim.sx[i] = sim.ox[i] = sim.px; sim.sy[i] = sim.oy[i] = sim.py; sim.sz[i] = sim.oz[i] = 0; }
  sim.Y = .5; pullTime = 0;
}
const pace = t => { const a = Math.pow(t, 2.1), b = Math.pow(1 - t, 1.55); return a / (a + b); };

function knitting(dt) {
  if (mode === "enter") {
    needleIn = Math.min(1, needleIn + dt / .8); if (needleIn >= 1) { mode = "knit"; since = 0; }
  } else {
    const t = clamp(since / (knitTime * Math.sqrt(1 - knitFrom / S) || 1), 0, 1), was = U;
    U = target = knitFrom + (S - knitFrom) * pace(t);
    const r = Math.floor(U) - Math.floor(was), rate = (U - was) / dt; v = 0;
    if (r > 0) sound.click(Math.min(r, rate > 60 ? (Math.random() < dt * 24 ? 1 : 0) : 1), dt, front().x / g.W * 2 - 1, .8);
    needleRate = mix(needleRate, rate, .1); sound.run(clamp(rate / 2600, 0, .5));
    if (t >= 1) { U = target = S; mode = "leave"; since = 0; sound.run(0); sim.take(0); sim.Y = N + sim.T - S; sound.click(1, .01, .4, 1.4); }
  }
  if (mode !== "leave") {
    const k = Math.max(0, sim.n - 1) * 4, a = 1 - Math.exp(-dt * 9), F = front();
    if (sim.n) { sim.px += (sim.pos[k] - sim.px) * a; sim.py += (sim.pos[k + 1] - sim.py) * a; sim.pz = mix(sim.pz || 0, sim.pos[k + 2], a); }
    const up = mode === "enter" ? ease(needleIn) : 1, D = Math.hypot(F.x - sim.px, F.y - sim.py) * up;
    const y = Math.min(Math.max(.4, D / (sim.L * .965) * 1.03), N + sim.T - U); sim.Y = y; sim.take(N + sim.T - U - y);
    sim.lift = up;
  }
}
let needleRate = 0, bow = 0, bowX = 0;

const TILT = () => g.W < 600 ? .062 : .034;
function needlePose(dt) {
  bow += ((mode === "knit" ? TILT() : 0) - bow) * (1 - Math.exp(-dt * (mode === "knit" ? 14 : 5)));
  if (!needles) return null;
  const F = front(), w = g.w, sweep = 1 - .72 * ease(clamp((needleRate - 120) / 700, 0, 1)), mid = g.W / 2;
  const tx = calm.matches ? mid : mid + (F.x - mid) * sweep, slow = 1 - clamp(needleRate / 260, 0, 1), y = g.top + (Math.floor(Math.max(0, U - .01) / g.cols) + .5) * g.rh;
  if (mode === "leave" || mode === "idle" || mode === "pull") for (const n of needles) if (!n.out) n.out = .001;
  bowX = tx; let alive = false;
  for (const n of needles) {
    if (n.out) n.out += dt / .75; if (!n.out || n.out < 1) alive = true;
    const s = n.side, off = (1 - ease(mode === "enter" ? needleIn : 1)) + (n.out ? Math.pow(Math.min(1, n.out), 2.2) : 0);
    const beat = Math.sin(U * Math.PI * 2 * (needleRate > 40 ? 0 : 1) + (s > 0 ? 1.2 : 0)) * slow + Math.sin(now * 31 + s) * .6 * (1 - slow);
    const ax = tx - s * w * (2.6 + beat * .6) + s * off * (g.W * .75 + 200), ay = y + w * (s < 0 ? .44 : .26) + s * beat * w * .16 + off * off * 90;
    n.sx = n.sx === undefined || mode === "enter" ? ax : mix(n.sx, ax, 1 - Math.exp(-dt * 40)); n.sy = n.sy === undefined ? ay : mix(n.sy, ay, 1 - Math.exp(-dt * 30));
    const len = g.W * 1.3 + 240, tilt = TILT() + beat * .003;
    n.x = n.sx; n.y = n.sy; n.X = n.sx + s * len; n.Y = n.sy + len * tilt; n.r = w * .58; n.z = s < 0 ? w * .02 : -w * .06;
  }
  if (!alive && mode !== "enter" && mode !== "knit") needles = null;
  return needles;
}

// Writing: letters are worked over the finished cloth one stitch at a time (knitters call it duplicate stitch), then the needles do it properly.
function restitch(now_) {
  const old = comp, l = line, c = typed ? compose(g, [{ text: typed.replace("<", "") || " " }], { a: l.a, b: l.b, bands: l.bands, head: 34 }) : compose(g, l.parts, { a: l.a, b: l.b, bands: l.bands, head: 34 });
  void old; const want = c.chart, diff = []; comp = c; cursorCells = [];
  if (typed || document.activeElement === $("type")) {
    const e = c.end;
    { const wide = e.h > 9 ? 2 : 1; let x = e.x + (typed.endsWith(" ") ? 2 : 0) + (wide > 1 ? 1 : 0); x = Math.min(x, g.cols - wide - 1); for (let r = e.row; r < e.row + e.h; r++) for (let q = 0; q < wide; q++) cursorCells.push(r * g.cols + x + q); }
  }
  for (let i = 0; i < N; i++) if (want[i] !== chart[i]) diff.push(i);
  if (now_) { chart.set(want); queue = []; } else {
    const col = i => i % g.cols, row = i => i / g.cols | 0;
    diff.sort((a, b) => (want[a] ? 1 : 0) - (want[b] ? 1 : 0) || col(a) - col(b) || row(a) - row(b)); queue = diff.map(i => [i, want[i]]);
  }
  yarn.chart(chart, g.cols, g.rows); keyboard(); wake();
}
function sewing(dt) {
  let dirty = false;
  if (queue.length) {
    const n = Math.min(queue.length, Math.max(1, Math.ceil(Math.max(320, queue.length * 7) * dt)));
    for (let i = 0; i < n; i++) { const [k, c] = queue[i]; chart[k] = c; } queue = queue.slice(n); dirty = true; sound.pop(Math.min(2, n), dt, 0);
  }
  const b = cursorCells.length && (calm.matches || Math.floor(now * 1.7) % 2 === 0);
  if (dirty || b !== blink) {
    blink = b; const view = chart.slice(); if (b) for (const i of cursorCells) view[i] = MADDER; yarn.chart(view, g.cols, g.rows); return true;
  }
  return false;
}
function finish() {                                            // the visitor has written something: take it down and make it for real
  const t = clean(typed); if (!t || act !== "write" || mode !== "idle") return;
  message = t; wanted = "own"; hideLabel(); $("type").blur(); cursorCells = []; queue = []; yarn.chart(chart, g.cols, g.rows);
  try { history.replaceState(null, "", "#" + link(t)); } catch {}
  sound.start(); rip(N / 1.7);
}
function rip(rate) { const e = M - 1; if (grab(sim.sx[e], sim.sy[e], rate)) { hand.tx = clamp(sim.sx[e] - g.W * .25, 30, g.W - 30); hand.ty = sim.floor - 30; held = 9; } }
// everything but letters and digits is escaped, because chat programs cut a full stop off the end of a link
const link = t => [...t].map(c => c === " " ? "+" : /[A-Za-z0-9]/.test(c) ? c : encodeURIComponent(c).replace(/^[^%]$/, c => "%" + c.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0"))).join("");
function fromHash() { try { return clean(decodeURIComponent(location.hash.slice(1).slice(0, 600).replace(/\+/g, " "))); } catch { return ""; } }

// The clock. It stops when nothing moves and is set again by a hand, a breeze or an impatient thread.
let busyAt = 0, raf = 0, last = 0, acc = 0, still = 0, alarm = 0;
function wake() { still = 0; clearTimeout(alarm); alarm = 0; if (!raf && yarn && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } }
function frame(t) {
  raf = 0; if (document.hidden) return;
  const real = last ? (t - last) / 1000 : 1 / 60, dt = Math.min(real, 1 / 20); last = t; pace_(real);
  let left = dt; const h = 1 / 120; acc += left; let e = 0, steps = 0; if (queue.length || hand) sim.rest = 0;
  while (acc >= h && steps < 6) { acc -= h; steps++; e = Math.max(e, tick(h)); }
  if (acc > h) acc = 0;
  // loops go one at a time: the yarn strains, then a stitch slips through all at once
  const c = Math.ceil(target - 1e-9), f = c - target, slip = mode === "knit" ? f : f < .62 ? 0 : ease((f - .62) / .38);
  U = mode === "knit" ? target : c - slip; kick = mode === "pull" ? f * .3 * clamp(1 - v / 60, 0, 1) : 0;
  const n = lastCount - c; if (n > 0 && mode !== "knit") sound.pop(n, Math.max(dt, .012), front().x / g.W * 2 - 1); lastCount = c;
  const sew = act === "write" && mode === "idle" ? sewing(dt) : false;
  render(dt);
  const busy = mode !== "idle" || e > .035 || needles || bow > .0004 || queue.length || Math.abs(tens) > .004 || Math.abs(pullX) + Math.abs(pullY) > .05 || sew;
  still = busy ? 0 : still + 1; if (mode !== "idle" || queue.length) busyAt = performance.now();
  if (still < 12) raf = requestAnimationFrame(frame); else rest();
}
function rest() {
  if (performance.now() - busyAt > 2500) sound.sleep();
  if (sim.gust) sim.gust = 0;
  clearTimeout(alarm);
  if (act === "write") { if (cursorCells.length) { alarm = setTimeout(() => { alarm = 0; wake(); still = 11; }, 290); return; } }
  if (calm.matches) return;
  alarm = setTimeout(nudge, 3600);
}
function nudge() {
  alarm = 0; idleFor += 3.6; if (mode !== "idle") return wake();
  const story = act !== "write" && act !== "own";
  if (story && idleFor > (touched ? 24 : 3)) {                 // nobody is pulling, so the thread tries it alone
    tugs++; idleFor = touched ? 14 : 0; const e = M - 1, big = tugs > 3;
    if (grab(sim.sx[e], sim.sy[e], big ? N / 11 : 5 + tugs * tugs * 9)) {
      hand.tx = clamp(sim.sx[e] - g.W * (big ? .22 : .02), 40, g.W - 40); hand.ty = Math.min(sim.sy[e] + 60, sim.floor - 8); if (!big) setTimeout(() => { if (grabbed && grabbed.auto) release(); }, 520 + tugs * 160);
    }
    if (big) tugs = 0;
  } else { sim.gust = 700 + Math.random() * 500; setTimeout(() => sim.gust = 0, 900); }
  wake();
}
function pace_(real) {                                         // if the machine is slow, draw fewer pixels rather than fewer frames
  if (real > .2) return; frameMs = mix(frameMs, real * 1000, .06);
  if (frameMs > 24) { if (++slowFrames > 50 && quality < 3) { quality++; slowFrames = 0; frameMs = 16; const W = g.W, H = g.H, base = Math.min(devicePixelRatio || 1, W < 600 ? 2.5 : 2); yarn.resize(W, H, Math.min(base, Math.sqrt(7.2e6 / (W * H))) * [1, .8, .64, .5][quality]); } } else slowFrames = Math.max(0, slowFrames - 1);
}

function tick(h) {
  now += h; since += h;
  if (mode === "pull") { pulling(h); if (target <= 0) gone(); }
  else if (mode === "empty") { v = 0; if (since > .9 && (sim.awake < 30 || since > 2.2)) startKnit(); }
  else if (mode === "enter" || mode === "knit") knitting(h);
  else { v *= Math.exp(-h * 9); if (mode === "leave" && since > .3) { mode = "idle"; since = 0; needleRate = 0; idleFor = 0; if (!calm.matches) { sim.heave = 2600; stir(3600, 480); } if (act === "own") showLabel(); if (act === "write") openInput(); } }
  if (mode === "pull" && hand) sound.run(clamp(v / 900, 0, 1));
  // the cloth follows with some spring
  tens += (tensTo - tens) * (1 - Math.exp(-h * 14));
  const F = front(); fxS += (F.x - fxS) * (1 - Math.exp(-h * mix(60, 5, clamp(v / 220, 0, 1))));
  const dx = hand ? hand.dx || 0 : 0, dy = hand ? hand.dy || 1 : 0, amp = (tens + kick) * g.w * 1.9, k = 520, c = 26;
  pvx += ((dx * amp - pullX) * k - pvx * c) * h; pvy += ((dy * amp - pullY) * k - pvy * c) * h; pullX += pvx * h; pullY += pvy * h;
  narrow += ((mode === "pull" ? clamp(tens * .034, 0, .042) : 0) - narrow) * (1 - Math.exp(-h * 6));
  let P = null, E = null;
  if (U > 0 || mode === "enter" || mode === "knit") P = front();
  if (mode === "pull" && hand) E = { x: hand.x, y: hand.y - hand.z * .3, z: hand.z };
  if (mode === "enter" || mode === "knit") {
    E = { x: sim.px, y: sim.py, z: sim.pz || 0 }; const up = sim.lift ?? 1; P = { x: mix(sim.px, P.x, up), y: mix(sim.py, P.y, up), z: P.z };
  }
  sim.cloth = U > 0 && mode !== "knit" ? yb() + g.w * .4 : -1e9;
  return sim.step(h, P, E);
}

const scene = {};
function render(dt) {
  const from = sim.polyline(U);
  yarn.positions(sim.pos, from, sim.count, sim.rows);
  if (sim.heapDirty) { yarn.heap(sim.H, sim.hnx, sim.hnz); sim.heapDirty = false; }
  Object.assign(scene, { g, U, par, tens: Math.min(1, tens + kick), narrow, pullX, pullY, fx: fxS, fy: 0, sig: sig(), yb: U > 0 ? yb() : -400, floor: sim.floor, count: sim.count, soft: Math.max(0, sim.first - 2),
    hx0: sim.hx0, hz0: sim.hz0, hc: sim.hc, hnx: sim.hnx, hnz: sim.hnz, heapN: sim.n, needles: needlePose(dt), bow, bowX, fuzz: quality > 2 ? 0 : 1.15, lite: quality > 1 });
  yarn.draw(scene); placeButton();
}
let btnX = -1, btnY = -1;
function placeButton() { const x = Math.round(clamp(sim.sx[M >> 1] - 22, 0, g.W - 44)), y = Math.round(clamp(sim.sy[M >> 1] - 44, 0, g.H - 88) - shift); if (Math.abs(x - btnX) + Math.abs(y - btnY) > 3) { btnX = x; btnY = y; $("thread").style.transform = `translate(${x}px,${y}px)`; } }

// Hands
const nearest = (x, y) => { let d = 1e9; if (U > 0) for (let i = 0; i < M; i++) d = Math.min(d, Math.hypot(sim.sx[i] - x, sim.sy[i] + sim.sz[i] * .3 - y)); return d; };
const inReach = (x, y, touch) => mode !== "empty" && mode !== "enter" && (nearest(x, y) < (touch ? 64 : 42) || (U > 0 && y > yb() + 6 && nearest(x, y) < (touch ? 260 : 200)) || mode === "knit" && y > yb() + 6);
let pid = null, shift = 0;
canvas.addEventListener("pointerdown", e => {
  if (pid !== null || e.button > 0) return; if (e.pointerType === "mouse" || sound.ctx) sound.start(); touched = true; idleFor = 0; tugs = 0;
  if (grabbed && grabbed.auto) { if (wanted) return; release(); }
  if (inReach(e.clientX, e.clientY + shift, e.pointerType !== "mouse") && grab(e.clientX, e.clientY + shift)) { pid = e.pointerId; try { canvas.setPointerCapture(pid); } catch {} e.preventDefault(); }
  else if (act === "write") openInput(true); else if (mode === "idle") { sim.gust = 1500; setTimeout(() => sim.gust = 0, 500); wake(); }
});
canvas.addEventListener("pointermove", e => {
  if (e.pointerId === pid && hand) { hand.tx = e.clientX; hand.ty = e.clientY + shift; return; }
  if (e.pointerType === "mouse" && pid === null) { const n = inReach(e.clientX, e.clientY + shift); canvas.classList.toggle("near", n); canvas.classList.toggle("text", !n && act === "write" && mode === "idle"); }
});
const up = e => { if (e.pointerId === pid) { pid = null; if (hand && !(grabbed && grabbed.auto)) release(); if (act === "write" && mode === "idle") openInput(true); } };
addEventListener("pointerup", up); addEventListener("pointercancel", up); canvas.addEventListener("lostpointercapture", up);
canvas.addEventListener("contextmenu", e => e.preventDefault());
canvas.addEventListener("click", () => { sound.start(); if (act === "write" && mode === "idle") openInput(true); });
addEventListener("touchend", () => sound.start(), { passive: true });

let key = null, keyAt = 0;
$("thread").addEventListener("click", () => {                  // assistive technology can only click, so one click pulls it all
  if (performance.now() - keyAt < 700 || hand || !(U > 0)) return; const e = M - 1; touched = true; if (grab(sim.sx[e], sim.sy[e], N / 6)) { hand.tx = clamp(sim.sx[e] - g.W * .2, 40, g.W - 40); hand.ty = sim.floor - 20; }
});
// A phone's keyboard covers the lower half: the label sits on top of it, and the cloth is drawn up until the cursor can be seen.
function keyboard() {
  const vv = window.visualViewport; if (!vv || !yarn) return;
  const zoomed = vv.scale > 1.05, seen = vv.height + vv.offsetTop, typing = document.activeElement === input && act === "write" && mode === "idle" && !zoomed && g.H - seen > 80;
  document.documentElement.style.setProperty("--kb", (zoomed ? 0 : Math.max(0, innerHeight - seen)) + "px");
  const s = typing ? Math.round(clamp(g.top + (comp.end.row + comp.end.h + 2) * g.rh + 78 - seen, 0, g.H * .75)) : 0;
  if (s !== shift) { shift = s; canvas.style.transform = s ? `translateY(${-s}px)` : ""; btnY = -1; placeButton(); }
}
if (window.visualViewport) for (const t of ["resize", "scroll"]) visualViewport.addEventListener(t, keyboard);
addEventListener("keydown", e => {
  if (!yarn || e.metaKey || e.ctrlKey || e.altKey) return;
  const el = document.activeElement, onTag = el && (el.classList.contains("tag") || el.classList.contains("label")), typing = act === "write" && mode === "idle";
  if (typing && !onTag && el !== $("type") && el !== $("thread") && e.key.length === 1) { openInput(true); return; }
  const pull = e.key === "ArrowDown" || (!onTag && el !== $("type") && (e.key === " " || e.key === "Enter"));
  if (!pull) return; e.preventDefault(); if (key) return; sound.start(); touched = true; tugs = 0;
  if (grabbed && grabbed.auto && !wanted) release();
  const j = M - 1; if (!hand && grab(sim.sx[j], sim.sy[j])) { key = e.key; hand.tx = clamp(sim.sx[j] - Math.sign(sim.sx[j] - g.W / 2) * g.W * .16, 30, g.W - 30); hand.ty = Math.min(sim.floor - 10, sim.sy[j] + 40); grabbed.x += (hand.tx > hand.x ? -1 : 1) * 260; }
});
addEventListener("keyup", e => { if (key && e.key === key) { key = null; keyAt = performance.now(); if (hand && !grabbed.auto) release(); } });
// Scrolling is pulling too: there is nothing below this page, so it comes up.
let wheelT = 0, roll = 0, rollAt = 0;
addEventListener("wheel", e => {
  if (!yarn || e.ctrlKey || e.deltaY <= 0 || pid !== null || key || wanted || typed || (hand && !grabbed.wheel)) return;
  const t = performance.now(), gap = clamp((t - rollAt) / 1000, .008, .2), px = e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 500 : 1); rollAt = t; roll = mix(roll, px / gap, .25); touched = true; tugs = 0;
  if (!hand) { const j = M - 1; if (!grab(sim.sx[j], sim.sy[j], 3)) return; grabbed.wheel = true; hand.tx = clamp(sim.sx[0] - Math.sign(sim.sx[0] - g.W / 2) * g.W * .2, 40, g.W - 40); hand.ty = sim.floor - 12; }
  grabbed.auto = clamp(roll * .4, 6, N / 7); clearTimeout(wheelT); wheelT = setTimeout(() => { roll = 0; if (grabbed && grabbed.wheel) release(); }, 170);
}, { passive: true });
addEventListener("blur", () => { if (key) { key = null; release(); } });

const input = $("type");
function openInput(focus) { if (focus || matchMedia("(pointer: fine)").matches) { input.focus({ preventScroll: true }); if (!cursorCells.length) restitch(); }
  if (typed) label("KNIT IT", finish); else if (document.activeElement !== input) label("WRITE", () => openInput(true), "Write something to knit"); else hideLabel(); }
input.addEventListener("input", () => {
  const raw = input.value, t = clean(raw, true); if (t !== raw) input.value = t; if (t === typed) return; typed = t; idleFor = 0; sound.start(); restitch();
  $("words").textContent = t ? sentence(t.replace("<", "")) : sentence(line.parts[0].text); if (clean(t)) label("KNIT IT", finish); else hideLabel();
});
input.addEventListener("blur", keyboard);
input.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); finish(); } });

// Ribbon: the words on the labels are woven too, one thread per square.
function woven(el, text, px) {
  const f = FACES.small; let x = 0, d = "";
  for (const c of text) { if (c === " ") { x += 3; continue; } const m = f.g[c]; m.forEach((r, j) => r.forEach((q, i) => { if (q) d += `M${x + i} ${j}h1.02v1.02h-1.02z`; })); x += m[0].length + 1; }
  x--; el.innerHTML = `<i><svg width="${x * px}" height="${7 * px}" viewBox="0 0 ${x} 7" aria-hidden="true"><path d="${d}"/></svg></i>`;
}
let onLabel = null, labelTimer = 0;
function label(text, f, say) { const el = $("label"); clearTimeout(labelTimer); if (el.dataset.t !== text) { woven(el, text, 2); el.dataset.t = text; } el.setAttribute("aria-label", say || sentence(text)); onLabel = f; if (el.hidden) { el.classList.add("away"); el.hidden = false; void el.offsetWidth; } el.classList.remove("away"); }
function hideLabel() { const el = $("label"); if (el.hidden) return; el.classList.add("away"); clearTimeout(labelTimer); labelTimer = setTimeout(() => { el.hidden = true; }, 380); onLabel = null; }
function showLabel() { label("SEND IT", send, "Send it: copy a link to this cloth"); }
$("label").addEventListener("click", () => onLabel && onLabel());
async function send() {
  const url = location.origin + location.pathname + "#" + link(message);
  if (navigator.share && matchMedia("(pointer: coarse)").matches) { try { await navigator.share({ title: "Loose Thread", url }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
  let ok = false; try { await navigator.clipboard.writeText(url); ok = true; } catch { const t = document.createElement("textarea"); t.value = url; document.body.append(t); t.select(); try { ok = document.execCommand("copy"); } catch {} t.remove(); }
  label(ok ? "LINK COPIED" : "COPY THE ADDRESS", send); setTimeout(() => { if (act === "own" && mode === "idle") showLabel(); }, 2200);
}
woven($("home"), "LAB", 1.75);
const soundTag = () => { woven($("sound"), sound.on ? "SOUND ON" : "SOUND OFF", 1.75); $("sound").setAttribute("aria-pressed", sound.on); };
soundTag(); $("sound").addEventListener("click", () => { sound.set(!sound.on); soundTag(); });

function fallback() {
  // no WebGL2: the same chart, drawn flat, and a label that says so
  $("thread").style.display = $("sound").style.display = "none";
  const paint = () => {
    const W = innerWidth, H = innerHeight, d = Math.min(2, devicePixelRatio || 1), c = canvas.getContext("2d"); if (!c) return;
    canvas.width = W * d; canvas.height = H * d; c.scale(d, d); g = gauge(W, H); N = g.cols * g.rows; S = N - 13;
    const l = LINES.open(), { chart } = compose(g, l.parts, { a: l.a, b: l.b, head: 34 }), hue = ["#aaa7a0", "#25262c", "#ddd0b2", "#a5352b", "#5d6a34"], dark = ["#6f6d69", "#101115", "#978b70", "#5f1b16", "#343c1b"], w = g.w;
    c.fillStyle = "#15171b"; c.fillRect(0, 0, W, H); c.lineCap = "round";
    for (const pass of [0, 1]) { c.lineWidth = w * (pass ? .40 : .56); for (let i = 0; i < N; i++) { const q = i % g.cols, r = i / g.cols | 0; if (r === g.rows - 1 && q > g.cols - 13) continue; const x = g.x0 + (q + .5) * w, y = g.top + (r + .5) * g.rh; c.strokeStyle = (pass ? hue : dark)[chart[i]]; c.beginPath(); c.moveTo(x - w * .13, y - w * .42); c.lineTo(x - w * .29, y + w * .34); c.moveTo(x + w * .13, y - w * .42); c.lineTo(x + w * .29, y + w * .34); c.stroke(); } }
    const x = g.x0 + (g.cols - 13) * w, y = g.top + (g.rows - .6) * g.rh;
    for (const pass of [0, 1]) { c.strokeStyle = (pass ? hue : dark)[MADDER]; c.lineWidth = w * (pass ? .34 : .5); c.beginPath(); for (let i = 0; i <= 160; i++) { const t = i / 160, s = Math.sin(t * 75) * w * .5; c.lineTo(x - t * t * W * .16 - 6 * t + s * .3, y + (H - y - 26) * Math.sin(t * 1.9) + s); } c.stroke(); }
  };
  paint(); addEventListener("resize", paint);
  setTimeout(() => { label("NO WEBGL2, NO NEEDLES", null, "This browser has no WebGL2, so the cloth cannot come undone."); $("label").disabled = true; });
}

document.addEventListener("visibilitychange", () => { if (document.hidden) { if (raf) cancelAnimationFrame(raf); raf = 0; clearTimeout(alarm); alarm = 0; sound.sleep(); if (key || pid !== null) { key = null; pid = null; release(); } } else { sound.wake(); wake(); } });
let rt = 0;
addEventListener("resize", () => {
  if (!yarn) return; canvas.style.height = ""; const W = innerWidth, H = canvas.clientHeight; if (W === g.W && Math.abs(H - g.H) < 1) return;
  if (W === g.W && document.activeElement === input && matchMedia("(pointer: coarse)").matches) { canvas.style.height = g.H + "px"; keyboard(); return; }      // that is only the keyboard
  clearTimeout(rt); rt = setTimeout(() => layout(true), 120);
});
canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); if (raf) cancelAnimationFrame(raf); raf = 0; });
canvas.addEventListener("webglcontextrestored", () => { yarn.init(); layout(true); });
addEventListener("hashchange", () => { const m = fromHash(); if (m && m !== message && yarn) { message = m; gift = true; begin(); } });

function begin() {
  setLine(gift ? "gift" : "open"); sim.reset(g, line.tail); mode = "idle"; needles = null; hand = null; grabbed = null;
  U = target = S; lastCount = S; sim.Y = N + sim.T - S;
  if (gift && !calm.matches) {                                 // a letter arrives while it is still on the needles
    U = target = lastCount = Math.floor(N * .42); sim.scatter(Math.max(1, Math.floor(N + sim.T - U - 12)), g.W * .5); sim.Y = 12; sim.out = N + sim.T - U - 12; mode = "knit"; knitFrom = U; needleIn = 1; since = 0; knitTime = 8; needleRate = 400; needles = [{ side: -1, seed: .3 }, { side: 1, seed: .71 }];
    sim.px = g.W * .5; sim.py = sim.floor - 60;
  }
  const F = front(); fxS = F.x; sim.hang(F.x, F.y); if (mode === "idle") for (let i = 0; i < 240; i++) sim.step(1 / 120, front(), null);
  wake(); clearTimeout(hintA); clearTimeout(hintB);
  if (!gift && !calm.matches) {                                // the first second: the thread stirs, then gives itself a little tug
    hintA = setTimeout(() => { if (mode === "idle" && !touched) { sim.heave = 4700; stir(1500, 330); } }, 250);
    hintB = setTimeout(() => { if (mode === "idle" && !touched && !document.hidden) { idleFor = 3; nudge(); } }, 2300);
  }
}
// a breath of wind that carries the end of the thread towards the middle of the window
function stir(gust, ms) { sim.time = front().x < g.W / 2 ? 1.6 : 2.6; sim.gust = gust; setTimeout(() => sim.gust = sim.heave = 0, ms); wake(); }
let hintA = 0, hintB = 0;
if (yarn) {
  yarn.palette(PALETTE); message = fromHash(); gift = !!message; layout(false); begin();
  window.__loose = { sim, yarn, get s() { return { act, mode, U, N, v, tens, n: sim.n, out: sim.out, Y: sim.Y, awake: sim.awake, quality, frameMs, running: !!raf, cols: g.cols, rows: g.rows, w: g.w, message }; }, go(name, part = 1) { release(); needles = null; mode = "idle"; setLine(name); sim.reset(g, line.tail); U = target = lastCount = Math.floor(S * part); sim.Y = N + sim.T - S; if (part < 1) { sim.scatter(Math.max(1, N + sim.T - U - 9), g.W * .5); sim.Y = 9; sim.out = N + sim.T - U - 9; } const F = front(); sim.hang(F.x, F.y); if (act === "write") openInput(); wake(); } };
} else fallback();
void measure; void LOOP;
