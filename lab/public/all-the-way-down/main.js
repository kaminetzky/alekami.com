import { buildCPU } from "./cpu.js";
import { Sim, CLOCK } from "./sim.js";
import { PROGRAM } from "./program.js";
import { PLACEMENT } from "./placement.js";
import { buildLayout, LAMBDA } from "./layout.js";
import { Renderer } from "./gl.js";
import { MM, KEYS, KEY_HALF } from "./machine.js";
import { record, find, analog, wireLoad, sentences, channelElectrons, TICK_NS, VTN, VDD } from "./story.js";
import { Notes } from "./notes.js";
import { Tracer } from "./trace.js";

const $ = (id) => document.getElementById(id), root = document.documentElement;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const canvas = $("view"), LEVELS = ["Machine", "Chip", "Adder", "Gate", "Transistor", "Charge"], LAST = 5;
let TILT = 1.16, YAW = 0.2;   // how far the solid is turned at the bottom
const query = new URLSearchParams(location.search);

let N, L, sim, R, notes;
let W = 0, H = 0, pr = 1, prCap = 2, stops = [];
// where the visitor is: depth along the guided path, or a free camera
let want = 0, depth = 0, vel = 0, free = null, freeMix = 0;
const cam = { x: 0, y: 0, k: 1 }, slip = { x: 0, y: 0, l: 0 };
// what the chip is doing
let S = null, mode = "live", playT = 0, pos = 0, hold = 0, A = null, load = 0;
let val, volt, act, analogNets = null, tracer, isPic;
// the ride: the camera follows a press down and comes back up with it
let ride = null, dived = false, pending = false, chipU = 0, head = 0, timeLv = -1, over = 0, panX = 0, deepSince = 0;
const sig = { k: 0, in: 2, out: 2 }, TRAVEL = [0, 2.4, 2.0, 1.9, 1.9, 2.4], DWELL = [0, 5.2, 4.8, 5.2, 5.2, 8.5], UP = 7.2, CHIP_S = 5.4;
const keyDown = [0, 0, 0, 0], keyAim = [0, 0, 0, 0];
let lastTouch = -1e9, lastPress = -1e9, pressed = false, auto = 3400, shownLevel = -1, now = 0, light = [0, 0], lightAim = [0, 0];

// ---------------------------------------------------------------- start
async function start() {
  buildUI();
  const breathe = () => new Promise((r) => setTimeout(r, 0));
  await breathe();
  N = buildCPU(); L = buildLayout(N, PLACEMENT);
  const small = Math.min(screen.width, screen.height) < 700; prCap = small ? 2 : 2;
  try { R = new Renderer(canvas, N, L, small); } catch (e) { return fail(e); }
  sim = new Sim(N); while (sim.read(N.pc) !== PROGRAM.labels.loop) sim.clock();
  const n = N.names.length + L.inners.length;
  val = new Uint8Array(4096); volt = new Float32Array(4096); act = new Float32Array(4096); val.set(sim.v); for (let i = 0; i < 4096; i++) volt[i] = val[i];
  tracer = new Tracer(N, L); isPic = new Uint8Array(4096); for (const c of L.lit) isPic[c.net] = 1;
  for (const s of L.inners) { s.gate = N.gates[s.g]; s.low = s.gate.type === "NAND"; }
  notes = new Notes($("notes"), N, L);
  while (!R.ready()) await breathe();
  try { R.link(); } catch (e) { return fail(e); }
  for (const _ of R.bakeDie()) await breathe();
  follow(record(sim, 0)); mode = "live"; val.set(sim.v); L.lit.forEach((c, i) => (screen16[i] = sim.v[c.net]));
  size(); addEventListener("resize", size);
  if (query.has("depth")) { want = depth = clamp(+query.get("depth"), 0, LAST); lastTouch = 1e9; }
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); setTimeout(() => location.reload(), 400); });
  canvas.classList.add("on"); input(); auto = performance.now() + 3400;
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { last = 0; kick(); } });
  kick();
}
function fail(e) { console.warn(e); canvas.hidden = $("notes").hidden = $("levels").hidden = true; $("hint").hidden = $("shade").hidden = $("cap").hidden = true; $("sorry").hidden = false; }

function buildUI() {
  LEVELS.forEach((n, i) => { const b = document.createElement("button"); b.textContent = n; b.onclick = () => { touch(); goTo(i); }; $("levels").append(b); });
  const names = ["Left", "Right", "Up", "Down"];
  KEYS.forEach(([, , k]) => { const b = document.createElement("button"); b.setAttribute("aria-label", names[k] + " key"); b.dataset.k = k; $("keys").append(b);
    b.addEventListener("pointerdown", (e) => { e.preventDefault(); b.dataset.down = 1; press(k, true); });
    for (const t of ["pointerup", "pointerleave", "pointercancel"]) b.addEventListener(t, () => release(k));
    b.addEventListener("click", (e) => { if (e.detail === 0) { press(k, true); setTimeout(() => release(k), 140); } }); });
  $("up").onclick = () => { touch(); startUp(); };
  $("back").onclick = () => { touch(); goBack(); };
}

// ---------------------------------------------------------------- the camera and its path
function size() {
  W = innerWidth; H = $("view").clientHeight || innerHeight;
  const dpr = devicePixelRatio || 1; pr = Math.min(dpr, prCap, Math.sqrt(4.4e6 / (W * H)));
  R.resize(Math.round(W * pr), Math.round(H * pr)); notes.resize(W, H, Math.min(dpr, 2.5)); path(); dirty = 3;
}
function path() {
  const D = L.die, C = { x: (D.x0 + D.x1) / 2, y: (D.y0 + D.y1) / 2 }, tall = H > W, short = H < 480 && !tall;
  const st = (x, y, k, ax, ay) => ({ x: x - ((ax - 0.5) * W) / k, y: y + ((ay - 0.5) * H) / k, k });
  const capH = tall ? 206 : 0, free0 = (H - capH) / H;
  const m = tall ? Math.min((H - 128 - 176) / (107 * MM), (W * 0.84) / (66 * MM)) : (H * (short ? 0.95 : 0.89)) / (107 * MM);
  const dw = D.x1 - D.x0, dh = D.y1 - D.y0, side = tall ? 0 : short ? 330 : W > 1900 ? 660 : 500;
  const kd = tall ? (H - capH - 34) / dh : Math.min((H * 0.93) / dh, (W - side - 46) / dw);
  const g = L.gatePos[S.gate], G = N.gates[S.gate], cx = g.x + g.w / 2, cy = g.y + 32, xl = g.x + 10 * (S.late + 1);
  const u = notes.adder, uw = u.x1 - u.x0 + 60, uh = u.y1 - u.y0 + 60;
  const ku = tall ? (W * 1.62) / uw : (W * 0.93) / uw, xb = tall ? clamp(notes.slices[S.bit], u.x1 + 30 - W / ku / 1.0 + W / ku / 2, u.x1 + 30 - W / ku / 2) : (u.x0 + u.x1) / 2;
  const midY = tall ? free0 * 0.5 : 0.5; notes.tall = tall;
  stops = [
    st(C.x, C.y + 15.2 * MM, m, tall ? 0.5 : W > 1.3 * H ? 0.66 : 0.7, tall ? (128 + (H - 128 - 176) / 2) / H : 0.5),
    st(C.x, C.y, kd, tall ? 0.5 : (side + (W - side - 46) / 2) / W, tall ? (H - capH - 34) / 2 / H : 0.5),
    short ? st(u.x1 + 30, (u.y0 + u.y1) / 2, ((W - 350) * 1.6) / uw, (W - 40) / W, 0.56) : st(xb, (u.y0 + u.y1) / 2, ku, 0.5, tall ? free0 * 0.62 : 0.52),
    st(cx, cy, tall ? Math.min(W / 74, H / 150) : Math.min(W / 185, H / 104), tall ? 0.5 : 0.62, midY),
    st(cx, cy, tall ? Math.min((W * 0.86) / 40, (H - capH - 40) / 68) : (H * 0.9) / 72, tall ? 0.48 : 0.63, midY),
    st(xl, g.y + 18, tall ? W / 13 : Math.min(W / 24, H / 15), tall ? 0.5 : short ? 0.66 : 0.62, tall ? free0 * 0.56 : 0.5),
  ];
  stops[5].cut = g.y + 18;
}
function onPath(d, o) {
  const i = Math.min(LAST - 1, Math.floor(d)), a = stops[i], b = stops[i + 1], t = clamp(d - i), k = Math.exp(mix(Math.log(a.k), Math.log(b.k), t));
  const u = (1 / a.k - 1 / k) / (1 / a.k - 1 / b.k);   // keeps one point of the picture still while zooming
  o.x = mix(a.x, b.x, u); o.y = mix(a.y, b.y, u); o.k = k; return o;
}
function depthOf(k) { for (let i = 0; i < LAST; i++) if (k < stops[i + 1].k || i === LAST - 1) return clamp(i + Math.log(k / stops[i].k) / Math.log(stops[i + 1].k / stops[i].k), 0, LAST); return LAST; }
const goTo = (i) => { want = clamp(i, 0, LAST); if (free) goBack(); };
function goBack() { if (!free) return; const p = onPath(depth, {}); slip.x += cam.x - p.x; slip.y += cam.y - p.y; slip.l += Math.log(cam.k / p.k); free = null; $("back").hidden = true; }
const ease = (u) => { u = clamp(u); return u * u * u * (u * (u * 6 - 15) + 10); };
function route() { if (!S.route) { const r = tracer.trace(S); r.marks.push({ s: r.len, t: r.marks[r.marks.length - 1].t + 1, net: 0 }); let n = 0, j = r.split; while (j > 0 && (tracer.drv.get(r.marks[j - 1].net) || {}).g?.block === "alu") j--; for (let i = 1; i < j; i++) if ((tracer.drv.get(r.marks[i].net) || {}).g) n++; S.lines[1] = `This line is ${S.real ? "your" : "the"} press, on its way through ${n} gates to the adder.`; n = 0; for (let i = r.split + 1; i < r.marks.length - 1; i++) if ((tracer.drv.get(r.marks[i].net) || {}).g) n++; S.lines.up = `The change runs on through ${n} more gates, up to the picture.`; shownLevel = -1; } return S.route; }
// where the press is at a moment, and the moment at which it is at a place; both read from the recorded flips
function placeAt(t) { const m = S.route.marks; let i = 0; while (i < m.length - 2 && m[i + 1].t <= t) i++; const a = m[i], b = m[i + 1]; return a.s + (b.s - a.s) * clamp((t - a.t) / Math.min(1, Math.max(0.01, b.t - a.t))); }
function timeAt(s) { const m = S.route.marks; let i = 0; while (i < m.length - 2 && m[i + 1].s <= s) i++; const a = m[i], b = m[i + 1]; return a.t + (b.t - a.t) * clamp((s - a.s) / Math.max(1e-6, b.s - a.s)); }
function startRide() { route(); if (free) goBack(); ride = { phase: "go", from: depth, to: 1, t: 0 }; }
function startUp() { if (depth < 0.5) { want = 0; return; } route(); if (free) goBack(); over = 0; ride = { phase: "up", from: depth, t: 0 }; }
function roll(dt) {
  const r = ride, still = calm.matches; r.t += dt; let to;
  if (r.phase === "go") { const u = r.t / (still ? 0.5 : TRAVEL[r.to]); to = still ? (u < 0.5 ? r.from : r.to) : mix(r.from, r.to, ease(u)); if (u >= 1) { r.phase = "stay"; r.t = 0; to = r.to; } }
  else if (r.phase === "stay") { to = r.to; if (r.t > DWELL[r.to]) { if (r.to < LAST) { r.from = r.to; r.to++; r.phase = "go"; r.t = 0; } else { r.phase = "up"; r.from = depth; r.t = 0; } } }
  else {
    const u = r.t / UP, f = r.from / LAST; if (still) to = u < 0.2 ? r.from : u < 0.8 ? 1 : 0; else to = Math.max(0, r.from - 1.1) * (1 - ease(u / 0.5)) + Math.min(0.2, r.from) * (1 - smooth(0.3, 0.9, u)) + Math.min(0.9, r.from) * (1 - ease((u - 0.7) / 0.3));
    r.s = clamp(u / 0.72); if (u > 0.8 && sig.out > 1) sig.out = 0; if (u >= 1) { ride = null; to = 0; dived = true; S.told = true; lastTouch = performance.now(); auto = lastTouch + 11000; shownLevel = -1; }
  }
  depth = want = to; vel = 0; quiet = 0;
}
function goFree() { if (free) return; free = { x: cam.x, y: cam.y, l: Math.log(cam.k), vx: 0, vy: 0, tl: Math.log(cam.k), ax: 0, ay: 0 }; slip.x = slip.y = slip.l = 0; }
function zoomFree(dl, sx, sy) { free.tl = clamp(free.tl + dl, Math.log(stops[0].k * 0.8), Math.log(stops[5].k * 1.6)); free.ax = sx - W / 2; free.ay = H / 2 - sy; }

// ---------------------------------------------------------------- pressing keys and following a press
function press(k, real) {
  if (!S) return;
  if (keyAim[k] && real) return; keyAim[k] = 1; const t = performance.now();
  if (real) { touch(); pressed = true; lastPress = t; }
  const before = S, r = record(sim, k); r.real = real;
  if (depth < 0.4) { follow(r); mode = "wait"; pending = true; seekTo(S.t0, true); hold = 0; sig.k = k; sig.in = 0; sig.out = 2; S.auto = !real || !dived; }
  else { const p = { ...cam }; follow(r); route(); pending = true; chipU = 0; const q = onPath(depth, {}); if (!free && before) { slip.x = p.x - q.x; slip.y = p.y - q.y; slip.l = Math.log(p.k / q.k); } mode = "loop"; seekTo(windowOf(depth).a, true); }
  if (!real) setTimeout(() => (keyAim[k] = 0), 170);
}
const release = (k) => { keyAim[k] = 0; };
function follow(r) {
  S = r; load = wireLoad(L, N.gates[S.gate].out); A = analog(N, S, load); S.lines = sentences(S);
  const G = N.gates[S.gate]; analogNets = [G.ins[0], G.ins[1], G.out, (L.inners.find((s) => s.g === S.gate) || {}).net];
  notes.setStory(S, A); R.setSolids(notes.solidView()); if (W) path(); shownLevel = -1; electrons.reset();
}
// The stretch of time that is replayed at a given depth, and how fast. Both shrink as you go down.
const SPAN = [[0, 0, 5.2], [0, 0, 5.2], [14, 22, 5.6], [8, 7, 5.6], [2.6, 3.4, 5.6], [2.1, 3.4, 7.2]];
function windowOf(d) {
  const e = S.tGate, f = (i, s) => (i < 2 ? (s ? S.t1 - e : e - S.t0) : SPAN[i][s]);
  const x = clamp(d, 1, LAST), i = Math.min(LAST - 1, Math.floor(x)), t = x - i, g = (s) => Math.exp(mix(Math.log(f(i, s)), Math.log(f(i + 1, s)), t));
  const a = g(0), b = g(1), rate = (a + b) / mix(SPAN[i][2], SPAN[i + 1][2], t);
  const fast = 130 * CLOCK * 60; return { a: e - a, b: e + b, rate: d < 1 ? Math.exp(mix(Math.log(fast), Math.log(rate), smooth(0.05, 1, d))) : rate };
}
function seekTo(t, quiet) {
  const g = S.log;
  if (quiet && t <= S.t0) { val.set(S.snap); pos = 0; playT = S.t0; return; }
  if (quiet && playT === S.t0) val.set(S.snap);
  const to = find(g, Math.floor(t) + 1), n = g.n;
  if (to >= pos) for (let i = pos; i < to; i++) { val[n[i]] ^= 1; if (!quiet) act[n[i]] = 1; } else for (let i = pos - 1; i >= to; i--) val[n[i]] ^= 1;
  pos = to; playT = t;
}

// ---------------------------------------------------------------- electrons: an illustration, steered by the simulated voltages
const electrons = {
  n: 0, data: new Float32Array(4 * 1500), p: [],
  reset() {
    const g = L.gatePos[S.gate], x = g.x; this.cut = g.y + 18;
    this.reg = [[x + 2.4, x + 8.9], [x + 11.1, x + 18.9], [x + 21.1, x + 27.6]]; this.gate = [[x + 9, x + 11], [x + 19, x + 21]];
    this.p = []; const rnd = Math.random;
    for (let r = 0; r < 3; r++) for (let i = 0; i < [170, 200, 170][r]; i++) { let x, z; do { x = mix(...this.reg[r], rnd()); z = -0.14 - 2.1 * rnd(); } while (x < this.reg[r][0] + this.inset(z) || x > this.reg[r][1] - this.inset(z)); this.p.push({ r, x, z, vx: 0, vz: 0, a: 1, ch: -1 }); }
    this.count = [0, 0];
  },
  // how far the round corner of a well reaches in at a depth
  inset(z) { if (z > -1.0) return 0; const c = Math.min(1, (-1.0 - z) / 1.4); return 1.4 * (1 - Math.sqrt(1 - c * c)) + 0.1; },
  step(dt, va, vb, cur) {
    const v = [va, vb], full = 34, P = this.p, rg = this.reg, gt = this.gate, rnd = Math.random; let nr = [0, 0, 0]; this.count[0] = this.count[1] = 0;
    for (const e of P) e.ch >= 0 ? this.count[e.ch]++ : nr[e.r]++;
    const aim = v.map((q) => full * clamp((q - VTN) / (VDD - VTN))), drift = 5.5 * clamp(cur / 6e-4, -1, 1), th = 2.6 * Math.sqrt(dt);
    for (const e of P) {
      e.a = Math.min(1, e.a + dt * 3);
      e.vx = e.vx * 0.86 + (rnd() - 0.5) * th; e.vz = e.vz * 0.86 + (rnd() - 0.5) * th;
      if (e.ch >= 0) {
        const g = gt[e.ch], over = this.count[e.ch] - aim[e.ch];
        const push = over > 1 ? (e.x > (g[0] + g[1]) / 2 ? 1 : -1) * Math.min(9, over * 0.6) : 0;
        e.x += e.vx + (drift + push) * dt; e.z += (-0.14 - e.z) * Math.min(1, dt * 9) + e.vz * 0.35; e.z = Math.min(-0.07, e.z);
        if (e.x < g[0]) { e.r = e.ch; e.ch = -1; } else if (e.x > g[1]) { e.r = e.ch + 1; e.ch = -1; }
        continue;
      }
      const q = rg[e.r]; e.x += e.vx + drift * 0.22 * dt; e.z += e.vz;
      // near an open channel the gate pulls electrons up to the surface and in
      for (let c = 0; c < 2; c++) {
        const side = c === e.r ? 1 : c === e.r - 1 ? -1 : 0; if (!side) continue;
        const need = aim[c] - this.count[c], d = side > 0 ? q[1] - e.x : e.x - q[0];
        if (need > 0 && d < 2.2) { e.z += (-0.16 - e.z) * Math.min(1, dt * 2.5 * need * 0.12); e.x += side * dt * Math.min(5, need * 0.4) * (1 - d / 2.2); }
        if (need > 0 && d < 0.05 && e.z > -0.5) { e.ch = c; e.x = side > 0 ? gt[c][0] + 0.02 : gt[c][1] - 0.02; this.count[c]++; }
      }
      if (e.ch >= 0) continue;
      if (e.x < q[0]) { e.x = q[0]; e.vx *= -0.5; } if (e.x > q[1]) { e.x = q[1]; e.vx *= -0.5; }
      if (e.z > -0.12) { e.z = -0.12; e.vz *= -0.5; } const low = -2.3; if (e.z < low) { e.z = low; e.vz *= -0.5; }
      if (e.z < -1) { const n = this.inset(e.z), a = q[0] + n - e.x, b = e.x - q[1] + n; if (a > 0 || b > 0) { e.z += 0.7 * Math.max(a, b) + 0.02; e.vz = Math.abs(e.vz); e.vx = a > 0 ? Math.abs(e.vx) : -Math.abs(e.vx); } }
    }
    // what arrives in a contact leaves through the metal, and the ground contact sends the next one
    const swap = (from, to) => { const m = (rg[from][0] + rg[from][1]) / 2; for (const e of P) if (e.ch < 0 && e.r === from && Math.abs(e.x - m) < 1.1 && e.z > -0.7) { e.r = to; e.x = (rg[to][0] + rg[to][1]) / 2 + (rnd() - 0.5) * 1.6; e.z = -0.1 - 0.25 * rnd(); e.a = 0; return; } };
    if (nr[2] > 172) swap(2, 0); else if (nr[0] > 178) swap(0, 2);
  },
  write() { const d = this.data; let k = 0; for (const e of this.p) { d[k++] = e.x; d[k++] = this.cut - 0.12; d[k++] = e.z; d[k++] = e.a; } this.n = this.p.length; return d; },
};

// ---------------------------------------------------------------- each frame
let last = 0, raf = 0, dirty = 3, slowF = 0, frames = 0, ema = 16;
const kick = () => { if (!raf && !document.hidden) raf = requestAnimationFrame(frame); };
function frame(t) {
  raf = 0; if (document.hidden) return; kick();
  const raw = last ? t - last : 16; last = t; const dt = Math.min(raw, 50) / 1000; now = t; frames++;
  adapt(raw);
  if (ride) roll(dt);
  else if (!free && lastTouch < 1e8 && depth > 0.6 && t - lastTouch > 45000 && !calm.matches) startUp();
  // camera
  if (!free && !ride && calm.matches) { settle(dt); const n = Math.round(want); if (n !== depth) { calmT += dt; canvas.style.opacity = $("notes").style.opacity = 0; if (calmT > 0.25) { depth = n; calmT = 0; } } else if (calmT !== -1) { canvas.style.opacity = $("notes").style.opacity = ""; calmT = 0; } }
  else if (!free && !ride) { const w = 4.6, target = want; vel += (w * w * (target - depth) - 2 * w * vel) * dt; depth = clamp(depth + vel * dt, 0, LAST); if (Math.abs(target - depth) < 1e-4 && Math.abs(vel) < 1e-3) { depth = target; vel = 0; } settle(dt); }
  if (depth < LAST - 0.02) deepSince = t;
  const px = cam.x, py = cam.y, pk = cam.k;
  if (free) {
    const l0 = free.l; free.l += (free.tl - free.l) * (1 - Math.exp(-dt * 14)); const k0 = Math.exp(l0), k1 = Math.exp(free.l);
    free.x += free.ax * (1 / k0 - 1 / k1); free.y += free.ay * (1 / k0 - 1 / k1);
    if (!grab.on) { free.x += free.vx * dt; free.y += free.vy * dt; const f = Math.exp(-dt * 4.5); free.vx *= f; free.vy *= f; }
    const D = L.die, pad = depthOf(k1) < 1 ? 40000 : 300; free.x = clamp(free.x, D.x0 - pad, D.x1 + pad); free.y = clamp(free.y, D.y0 - pad, D.y1 + pad * 1.6);
    cam.x = free.x; cam.y = free.y; cam.k = k1; depth = want = depthOf(k1); vel = 0;
  } else {
    onPath(depth, cam); const f = Math.exp(-dt * 4.2); slip.x *= f; slip.y *= f; slip.l *= f; if (Math.abs(slip.l) < 1e-4) slip.l = 0; cam.k *= Math.exp(slip.l); cam.x += slip.x; cam.y += slip.y;
    // on an upright screen the chip is wider than the view: the camera walks along with the press
    if (H > W && S.route && depth > 0.3 && depth < 1.99) { const D = L.die, C = (D.x0 + D.x1) / 2, m = Math.max(0, (D.x1 - D.x0) / 2 - W / 2 / stops[1].k), aim = clamp(notes.at(S.route, head)[0] - C, -m, m); panX += (aim - panX) * (1 - Math.exp(-dt * 3)); cam.x += panX * Math.pow(clamp(1 - Math.abs(depth - 1)), 0.8); }
  }
  const moved = Math.abs(cam.k / pk - 1) > 1e-5 || Math.hypot(cam.x - px, cam.y - py) * cam.k > 0.02;
  // the machine presses its own keys until somebody else does
  if (depth < 0.05 && want < 0.05 && !ride && !free && mode === "live" && t - lastTouch > 11000 && t > auto && !query.has("still") && !calm.matches) press([0, 2, 1, 3][autoN++ % 4], false);
  // the press on its way: key to chip, chip to screen
  if (sig.in < 2) { sig.in += dt / (S.auto ? 0.85 : 0.3); changed0 = true;
    if (mode === "wait" && !ride) { if (S.auto && sig.in > 0.5) startRide(); else if (!S.auto && sig.in >= 0.8) { pending = false; sig.out = 0; mode = "live"; val.set(sim.v); } } }
  else if (mode === "wait" && !ride && depth < 0.3) { pending = false; sig.out = 0; mode = "live"; val.set(sim.v); }
  if (sig.out < 2) { const a = sig.out; sig.out += dt / (ride ? 0.7 : 0.3); changed0 = true; if (a < 0.8 && sig.out >= 0.8) pending = false; }
  // time
  if (mode !== "loop" && depth > 0.3) { route(); mode = "loop"; pending = true; hold = 0; chipU = 0; timeLv = 1; seekTo(S.t0, true); }
  if (mode === "loop" && depth < 0.28 && !ride) { mode = "live"; val.set(sim.v); if (pending) sig.out = 0; }
  let changed = changed0; changed0 = false; const w = windowOf(depth); rate = w.rate;
  if (mode === "live") { if (!query.has("still") && live(dt)) changed = true; }
  else if (mode === "wait") changed = true;
  else if (ride && ride.phase === "up") { changed = true; const r = S.route, u = ride.s; head = r.sGate + (r.len - r.sGate) * u * u * u; seekTo(u >= 1 ? S.t1 : Math.max(playT, timeAt(head)), true); chipU = 1; }
  else {
    changed = true; const lv = Math.max(1, Math.round(depth)); if (lv !== timeLv) { timeLv = lv; hold = 0; if (lv > 1) seekTo(windowOf(lv).a, true); else chipU = 0; }
    if (lv === 1) { if (depth > 0.8 || chipU > 0) chipU += dt / CHIP_S; if (chipU > 1.4 && !(ride && ride.phase === "go")) chipU = 0; const u = clamp(chipU); head = S.route.sGate * (u + 0.06 * Math.sin(u * 6.2832) * -1); seekTo(timeAt(head), true); }
    else if (query.has("phase")) { hold = 0; playT = Math.min(playT, w.b); }
    if (lv > 1 && playT < w.a - 1) seekTo(w.a, true);
    if (lv === 1) { /* time follows the light */ }
    else if (playT >= w.b) { hold += dt; if (hold > 1.1 || playT > w.b + (w.b - w.a)) { hold = 0; seekTo(w.a, true); wrap = 1; } }
    else {
      seekTo(Math.min(w.b, playT + w.rate * dt));
    }
    if (lv > 1) head = placeAt(playT + smooth(3.2, 3.9, depth));   // the slow input edge is half way up one tick before the gate answers
  }
  wrap *= Math.exp(-dt * 6);
  for (let k = 0; k < 4; k++) { const d = keyAim[k] - keyDown[k]; if (Math.abs(d) > 0.003) { keyDown[k] += d * (1 - Math.exp(-dt * (keyAim[k] ? 38 : 20))); changed = true; } }
  light[0] += (lightAim[0] - light[0]) * (1 - Math.exp(-dt * 5)); light[1] += (lightAim[1] - light[1]) * (1 - Math.exp(-dt * 5)); if (Math.abs(lightAim[0] - light[0]) > 0.004) changed = true;
  if (changed || moved || dirty > 0 || Math.abs(depth - want) > 1e-3) { dirty = changed || moved ? 12 : dirty - 1; render(dt); }
}
let frozen = false, rate = 1, wrap = 0, autoN = 0, quiet = 0, changed0 = false, calmT = 0;
const screen16 = new Float32Array(256);
// after a pause the view comes to rest on the nearest level
function settle(dt) { if (frozen || ride || grab.on || free) return; quiet += dt; if (quiet > 0.32) { const n = Math.round(want); if (want !== n) want = mix(want, n, 1 - Math.exp(-dt * 7)); if (Math.abs(want - n) < 0.002) want = n; } }

let owed = 0;
function live(dt) {
  owed += dt * 60 * 26; let c = 0; const pixels = () => { let s = 0; for (const q of L.lit) s = (s * 31 + sim.v[q.net]) | 0; return s; };
  while (owed >= 1 && c < 90) { owed--; c++; sim.clock(); }
  if (owed > 90) owed = 0; val.set(sim.v); const p = pixels(); if (p !== live.p) { live.p = p; return true; } return false;
}

function adapt(raw) {
  if (raw > 200) return; ema += (raw - ema) * 0.05;
  if (frames > 90 && ema > 24 && prCap > 0.8) { if (++slowF > 40) { slowF = 0; prCap = Math.max(0.75, Math.min(prCap, pr) * 0.82); ema = 16; frames = 0; size(); } } else slowF = Math.max(0, slowF - 1);
}

function render(dt) {
  const d = depth, st = R.stateData, tv = 1 - Math.exp(-dt / (d > 2.5 ? 0.07 : 0.045)), fade = Math.exp(-dt / mix(0.10, 0.55, smooth(1, 3, d)));
  const n = N.names.length;
  if (d > 2.4) for (const s of L.inners) { // nodes between transistors in series
    const g = s.gate, ins = g.ins; let below = true, above = true;
    for (let i = 0; i < ins.length; i++) { const on = s.low ? val[ins[i]] : !val[ins[i]]; if (i < s.k) below = below && on; else above = above && on; }
    if (below) val[s.net] = s.low ? 0 : 1; else if (above) val[s.net] = val[g.out];
  }
  for (let i = 0; i < n + L.inners.length; i++) { volt[i] += (val[i] - volt[i]) * tv; act[i] *= fade; }
  volt[0] = 0; volt[1] = 1; act[0] = act[1] = 0;
  // the wires that carry the event stay a little lit
  if (d > 2.3 && mode === "loop") { const m = smooth(2.3, 2.8, d) * (1 - smooth(4, 4.3, d)), G = N.gates[S.gate]; for (const z of [G.ins[S.late], G.out]) act[z] = Math.max(act[z], m * (0.10 + 0.34 * volt[z])); }
  let now4 = null;
  if (d > 2.6 && mode === "loop") {
    const q = clamp((playT - S.tGate - A.from) / A.step, 0, A.n - 1.001), i = Math.floor(q), f = q - i, at = (a) => mix(a[i], a[i + 1], f); now4 = { a: at(A.a), b: at(A.b), mid: at(A.mid), out: at(A.out), i: at(A.i) };
    const m = smooth(2.6, 3.4, d), set = (net, v) => { if (net !== undefined) volt[net] = mix(volt[net], v / VDD, m); }; set(analogNets[0], now4.a); set(analogNets[1], now4.b); set(analogNets[2], now4.out); set(analogNets[3], now4.mid);
    if (d > 4.2) for (const z of analogNets) if (z !== undefined) act[z] *= 0.0;
  }
  // from far away single wires stay calm, so that the picture and the press stand out
  const own = smooth(1.5, 1.95, d); for (let i = 0; i < 4096; i++) { st[i * 2] = (isPic[i] ? volt[i] : 0.5 + (volt[i] - 0.5) * own) * 255; st[i * 2 + 1] = Math.min(255, act[i] * own * 255); }
  const src = pending ? S.snap : sim.v; L.lit.forEach((c, i) => { screen16[i] += (src[c.net] - screen16[i]) * (1 - Math.exp(-dt / 0.05)); R.pixData[i] = screen16[i] * 255; });
  const k = cam.k * pr, near = smooth(0.36, 0.75, k), sol = smooth(4.12, 4.34, d), up = smooth(4.34, 5, d);
  const g = L.gatePos[S.gate];
  if (sol > 0 && now4) { electrons.step(dt, now4.a, now4.b, now4.i); }
  R.draw({ x: cam.x, y: cam.y, k }, {
    near, photo: 1 - smooth(0.6, 3.2, cam.k), dim: 1, calm: 1 - smooth(1.1, 1.8, d), focus: focusAt(d, g), signal: [sig.k, sig.in < 2 ? sig.in * 0.72 : 0, sig.out < 2 ? sig.out * 0.75 : 0], light, keys: keyDown, sheen: 0.55 * (1 - smooth(0.6, 1.2, d)) + 0.12, glow: 1,
    glowWires: mode === "loop" ? (1 - smooth(0.9, 2.2, k)) * 0.4 * smooth(1.6, 2, d) : 0,
    cells: (1 - smooth(1.4, 5, cam.k)) , cellFar: 1 - smooth(0.35, 1.3, cam.k),
    solid: sol, tilt: TILT * up, yaw: YAW * up, cut: mix(notes.solid.y0 - 1, g.y + 18, smooth(4.45, 4.9, d)), rise: mix(0.1, 1, smooth(4.3, 4.8, d)),
    g1: [g.x + 10, 1, 0, 0], g2: [g.x + 20, 1, g.x + 10 * (S.late + 1), 0], inv: now4 ? [clamp((now4.a - 0.3) / 4.7), clamp((now4.b - 0.3) / 4.7)] : [0, 0],
    dots: sol > 0 ? electrons.write() : null, dotN: electrons.n, dotA: smooth(4.6, 4.85, d), dotSize: 0.2, hot: now4 ? channelElectrons(S.late ? now4.b - now4.mid : now4.a) / 650000 * smooth(4.6, 4.9, d) : 0,
  });
  notes.draw({ near: playT > S.tExec && playT < S.tExec + CLOCK, head, act, route: mode === "loop" ? S.route : null, cam, d, mode, val, volt, S, now4, W, H, up, t: playT, wrap, tilt: TILT * up, yaw: YAW * up, focusT: (playT - S.tGate) });
  words(d);
}

function focusAt(d, g) {
  if (d < 2.45) { const u = notes.adder; return [u.x0 - 30, u.y0 - 20, u.x1 + 30, u.y1 + 20, 0.92 * smooth(1.4, 1.9, d) * (1 - smooth(2.15, 2.45, d)), 85]; }
  const t = smooth(3.2, 3.8, d); return [g.x, g.y - 2, g.x + g.w - 2, g.y + 66, mix(0.80, 0.80, t) * smooth(2.45, 2.85, d), mix(17, 5, t)];
}
const nf = new Intl.NumberFormat("en-US");
function round2(x) { const p = Math.pow(10, Math.max(0, Math.floor(Math.log10(x)) - 1)); return Math.round(x / p) * p; }
let lineTimer = 0, lastFoot = "";
function words(d) {
  const lv = clamp(Math.round(d), 0, LAST);
  const plate = smooth(0.62, 0.92, d); if (plate !== words.p) { words.p = plate; root.style.setProperty("--plate-a", plate); }
  const ca = 1 - smooth(0.06, 0.22, d) * (1 - smooth(0.6, 0.86, d)); if (ca !== words.c) { words.c = ca; $("cap").style.opacity = ca; }
  const ta = 1 - smooth(0.05, 0.3, d); if (ta !== words.t) { words.t = ta; $("title").style.opacity = ta; $("title").style.visibility = ta ? "" : "hidden"; }
  const tall = H > W;
  const h = hintText(), up = ride && ride.phase === "up", txt = up && lv ? S.lines.up : lv ? S.lines[lv] : tall ? h : "";
  if (lv !== shownLevel || txt !== words.txt) {
    shownLevel = lv; words.txt = txt; [...$("levels").children].forEach((b, i) => (i === lv ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")));
    const line = $("line"); line.classList.add("out"); clearTimeout(lineTimer);
    $("model").hidden = lv !== LAST; lineTimer = setTimeout(() => { line.textContent = txt; $("up").hidden = lv !== LAST; $("cap").classList.toggle("last", lv === LAST); line.classList.remove("out"); }, 200);
  }
  if (h !== words.h) { words.h = h; $("hint").textContent = h; }
  $("foot").style.visibility = d > 0.5 ? "" : "hidden"; $("up").style.visibility = ride ? "hidden" : ""; $("slow").style.visibility = up ? "hidden" : "";
  // scale bar and slow motion
  let um = 100 / cam.k * LAMBDA, p = Math.pow(10, Math.floor(Math.log10(um))), nice = um / p >= 5 ? 5 * p : um / p >= 2 ? 2 * p : p;
  const px = (nice / LAMBDA) * cam.k, label = nice >= 1000 ? nice / 1000 + " mm" : nice + " µm";
  const chip = lv === 1, slow = 1 / (((chip ? (S.tGate - S.t0) / CHIP_S : rate) * TICK_NS) / 1e9), s = d > 1.02 && Math.abs(d - Math.round(d)) > 0.02 ? null : `Slowed ${chip ? "about " : ""}${big(slow)} times`;
  if (label + px.toFixed(0) !== lastFoot) { lastFoot = label + px.toFixed(0); $("bar").firstChild.style.width = px.toFixed(1) + "px"; $("bar").lastChild.textContent = label; }
  if (s && s !== words.s) { words.s = s; $("slow").textContent = s; }
  const ks = $("keys"); const show = d < 0.3; ks.hidden = !show;
  if (show) { const D = L.die, C = { x: (D.x0 + D.x1) / 2, y: (D.y0 + D.y1) / 2 }, z = KEY_HALF * 2 * MM * cam.k; KEYS.forEach(([x, y], i) => { const b = ks.children[i], X = (C.x + x * MM - cam.x) * cam.k + W / 2, Y = H / 2 - (C.y + y * MM - cam.y) * cam.k; b.style.width = b.style.height = z + "px"; b.style.transform = `translate(${X - z / 2}px,${Y - z / 2}px)`; }); }
}
const big = (x) => { x = round2(x); return x >= 1e6 ? nf.format(x / 1e6) + " million" : nf.format(x); };
const hintText = () => (S.told && !pending ? `${nf.format(S.clocks)} instructions later, ${S.lines[0][0].toLowerCase() + S.lines[0].slice(1)}` : !dived || !pressed ? "Press a key." : S.lines[0] + (matchMedia("(pointer:coarse)").matches ? " Swipe up to follow it." : " Scroll down to follow it."));

// ---------------------------------------------------------------- input
const grab = { on: false, ids: new Map() };
function touch() { lastTouch = performance.now(); if (ride) { if (ride.phase === "go" && ride.to > 1) want = depth; else want = depth; ride = null; } quiet = 0; }
// past the last level the way leads back up
function dive(x) { const end = depth > LAST - 0.05 && want > LAST - 0.02; if (ride && ride.phase === "up") return; touch(); if (end && x > 0) { if (now - deepSince < 1800) return; over += x; if (over > 0.55) startUp(); return; } over = 0; want = clamp(want + x, 0, LAST); }
function input() {
  addEventListener("wheel", (e) => {
    e.preventDefault(); const y = clamp(e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 300 : 1), -160, 160);
    if (free) { touch(); zoomFree(y * (e.ctrlKey ? -0.012 : 0.0042), e.clientX, e.clientY); } else dive(y * (e.ctrlKey ? -0.011 : 0.0013));
  }, { passive: false });
  const P = grab.ids;
  canvas.addEventListener("pointerdown", (e) => { canvas.setPointerCapture(e.pointerId); P.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now() }); grab.on = true; grab.kind = P.size > 1 ? "pinch" : e.pointerType === "mouse" ? "pan" : free ? "pan" : "ask"; grab.v = 0; touch(); if (free) free.vx = free.vy = 0; canvas.classList.add("held"); });
  canvas.addEventListener("pointermove", (e) => {
    lightAim = [e.clientX / W - 0.5, 0.5 - e.clientY / H];
    const p = P.get(e.pointerId); if (!p || grab.kind === "none") return; const dx = e.clientX - p.x, dy = e.clientY - p.y; touch();
    if (P.size === 2) {
      const [a, b] = [...P.values()], d0 = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; p.x = e.clientX; p.y = e.clientY;
      const d1 = Math.hypot(a.x - b.x, a.y - b.y), nx = (a.x + b.x) / 2, ny = (a.y + b.y) / 2, dl = Math.log(Math.max(20, d1) / Math.max(20, d0));
      if (free) { free.x -= (nx - mx) / cam.k; free.y += (ny - my) / cam.k; zoomFree(dl, nx, ny); free.l = free.tl; free.x += free.ax * (1 / cam.k - 1 / Math.exp(free.l)); free.y += free.ay * (1 / cam.k - 1 / Math.exp(free.l)); }
      else { const i = Math.min(LAST - 1, Math.floor(depth)); want = clamp(want + dl / Math.log(stops[i + 1].k / stops[i].k), 0, LAST); }
      return;
    }
    if (grab.kind === "ask") { const X = Math.abs(e.clientX - p.x0), Y = Math.abs(e.clientY - p.y0); if (Math.max(X, Y) < 9) return; grab.kind = Y > X * 0.8 ? "depth" : "pan"; }
    if (grab.kind === "depth") { const per = Math.max(280, H * 0.42); dive(-dy / per); if (ride) { grab.kind = "none"; return; } grab.v = mix(grab.v, -dy / per, 0.4); }
    else if (grab.kind === "pan") {
      if (!free && Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < 5) return;
      goFree(); const t = performance.now(), dts = Math.max(4, t - p.t) / 1000; free.x -= dx / cam.k; free.y += dy / cam.k; free.vx = mix(free.vx, -dx / cam.k / dts, 0.4); free.vy = mix(free.vy, dy / cam.k / dts, 0.4); p.t = t; if (depth > 0.3) $("back").hidden = false; else $("back").hidden = false;
    }
    p.x = e.clientX; p.y = e.clientY; dirty = 6;
  });
  const up = (e) => { const p = P.get(e.pointerId); if (!p) return; P.delete(e.pointerId); if (grab.kind === "depth" && Math.abs(grab.v) > 0.004) want = clamp(want + clamp(grab.v * 9, -0.6, 0.6), 0, LAST); if (free && performance.now() - p.t > 90) free.vx = free.vy = 0; grab.on = P.size > 0; if (P.size === 1) grab.kind = free ? "pan" : "depth"; canvas.classList.remove("held"); quiet = 0.1; };
  canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("dblclick", (e) => { if (free) { touch(); zoomFree(0.9, e.clientX, e.clientY); } });
  const K = { ArrowLeft: 0, ArrowRight: 1, ArrowUp: 2, ArrowDown: 3 };
  addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key in K) { e.preventDefault(); if (!e.repeat) press(K[e.key], true); return; }
    const step = (s) => { e.preventDefault(); if (ride && ride.phase === "up") return; touch(); if (!free && s > 0 && want > LAST - 0.02) { startUp(); return; } if (free) { zoomFree(s * 0.5, W / 2, H / 2); return; } want = clamp(Math.round(want) + s, 0, LAST); };
    if (e.key === "PageDown" || e.key === "+" || e.key === "=" || (e.key === " " && !e.shiftKey && e.target.tagName !== "BUTTON")) step(1);
    else if (e.key === "PageUp" || e.key === "-" || (e.key === " " && e.target.tagName !== "BUTTON")) step(-1);
    else if (e.key === "Home") { touch(); goTo(0); } else if (e.key === "End") { touch(); goTo(LAST); }
    else if (e.key === "Escape") { touch(); free ? goBack() : goTo(0); }
  });
  addEventListener("keyup", (e) => { if (e.key in K) release(K[e.key]); });
  addEventListener("blur", () => keyAim.fill(0));
}
// for the tests
window.__chip = { get S() { return S; }, get depth() { return depth; }, get want() { return want; }, set want(v) { want = v; }, get sim() { return sim; }, get N() { return N; }, get L() { return L; }, get free() { return free; }, get val() { return val; }, get playT() { return playT; }, get mode() { return mode; }, get pr() { return pr; }, get cam() { return cam; },
  freeze() { frozen = true; }, tilt(a, b) { TILT = a; YAW = b; }, get ride() { return ride; }, get route() { return S.route; }, get head() { return head; }, at(d, t) { route(); ride = null; pending = true; auto = 1e12; timeLv = Math.max(1, Math.round(d)); chipU = t; lastTouch = 1e9; free = null; want = depth = d; vel = 0; mode = "loop"; val.set(S.snap); pos = 0; playT = S.t0; seekTo(S.tGate + t, true); hold = 0; }, press };
start();
