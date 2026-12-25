// Puts it all together: the aircraft flies itself, the drones learn and then write the name, the view draws it; hands may take over.
import { createGPU } from "./gpu.js";
import { createView } from "./view.js";
import { createFlight } from "./flight.js";
import { createFleet } from "./fleet.js";
import { layout, createFrame } from "./stage.js";
import { createHud } from "./hud.js";
import { shown } from "./sky.js";
import { paint } from "./plain.js";
import { spare } from "./spare.js";

const [canvas, glass] = document.querySelectorAll("canvas:not(#soft)"), still = matchMedia("(prefers-reduced-motion: reduce)");
const HEIGHT = 175, TIERS = [[130e3, 96], [76e3, 88], [40e3, 72], [20e3, 52]], RAD = Math.PI / 180;   // tiers: rays through the cloud, steps on each
const JET = { first: 48, every: 95, stay: 9 };                       // seconds: when the drones become a jet, how often, how long
export const state = { t: 0, frames: 0, tier: 0 };

let G = null, view = null, ready = false, L = layout(innerWidth, innerHeight), P = 1, fleet = null, brain = null, good = false;
let raf = 0, last = 0, due = 0, settled = 0, lively = 9, jet = JET.first, back = 0, gaps = [], beat = 0, blind = 8, ember = 2.3;
const F = createFlight(L.course, HEIGHT), R = createFrame(F), hud = createHud(glass), lamps = {}, star = { count: 1, axes: [1, 0, 0, 0, 1, 0, 0, 0, 1] }, scene = { lamps: [lamps, star] };

// ---- the window
function size() {
  if (!innerWidth || !innerHeight) return;
  const was = L.word; L = layout(innerWidth, innerHeight); F.steer(L.course); if (!fleet || was !== L.word) crew();
  if (!G) { paint(glass, L); return; }
  P = Math.min(devicePixelRatio || 1, 2, Math.sqrt(5.2e6 / (L.W * L.H))); canvas.width = Math.round(L.W * P); canvas.height = Math.round(L.H * P);
  if (ready) view.resize(canvas.width, canvas.height, Math.sqrt((L.tall || L.low ? .5 : 1) * TIERS[state.tier][0] * 4 / (canvas.width * canvas.height)));
  settled = 0; Object.assign(state, { stage: L, fleet, flight: F, view }); wake();
}
// The drones for this window. When only the lines of the name change (a phone is turned), they fly over to their new places.
function crew() {
  const n = L.word.pts.length, same = fleet && fleet.n === n, up = fleet && fleet.good;
  if (!same) fleet = createFleet(n);
  fleet.brain = brain; fleet.brief(L.word, L.unit, L.floor(HEIGHT)); if (!up) return;
  if (same) { fleet.form(); lively = state.t + 5; } else fleet.stand();
}

// ---- one picture
function draw() {
  const H = canvas.height, el = L.star[1] * RAD, az = L.star[0] * RAD, far = 6e4;
  Object.assign(lamps, { count: fleet.write(L.scale), data: fleet.buffer, axes: [...R.right, ...R.up, ...R.fw], from: R.from, size: L.lamp(P), span: L.word.w * L.unit * L.scale, low: L.floor(F.z) * L.scale, ember, reach: 40 * ember });
  Object.assign(star, { data: new Float32Array([0, 0, 0, 1, .92, .95, 1, 1]), from: [Math.sin(az) * Math.cos(el) * far, Math.cos(az) * Math.cos(el) * far, Math.sin(el) * far], size: [1.1 * P, 3.6 * P, 2.4, .02] });
  Object.assign(scene, { x: F.x, y: F.y, z: F.z, right: F.right, up: F.up, fw: F.fw, focal: L.focal * P, ax: canvas.width / 2, ay: H * L.hor, steps: TIERS[state.tier][1], foot: L.foot.map(v => v * H) });
  view.clouds(scene); view.picture(scene); hud(F, L, P, F.hands > .01 ? corners() : []); state.frames++;
}
// the corners of the name on the screen, a little outside of it
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function corners() {
  const w = L.word.w * L.unit * L.scale * .5 + 26, h = L.word.h * L.unit * L.scale * .5 + 26;
  return [[-w, h], [w, h], [w, -h], [-w, -h]].map(([x, y]) => {
    const d = [0, 1, 2].map(i => R.from[i] + R.right[i] * x + R.up[i] * y), z = Math.max(1, dot(d, F.fw)); return [L.W / 2 + dot(d, F.right) / z * L.focal, L.H * (1 - L.hor) - dot(d, F.up) / z * L.focal];
  });
}

// ---- time
const wake = () => { raf ||= requestAnimationFrame(frame); };
function frame(now) {
  raf = 0; if (document.hidden || !G) { last = 0; return; }
  if (!ready) {
    if (!G.ready()) return wake();
    if (!G.finish()) return;                                         // the context is lost, and will be back
    const t = performance.now(); view.setup(); ready = true; glass.width = 1; size(); last = 0; blind = 8; state.setup = performance.now() - t;
  }
  // Who prefers less motion gets the finished picture, drawn until the grain is gone; then nothing moves.
  if (still.matches) { if (!fleet.good) fleet.stand(); R.update(F, L, 0); draw(); if (++settled === 12) canvas.classList.add("on"); if (settled < 60) wake(); return; }
  wake();
  // The first frames are full of grain: they are drawn out of sight, before the clock starts, and then fade in over the painted ones.
  if (blind) { R.update(F, L, 0); draw(); if (!--blind) canvas.classList.add("on"); return; }
  if (last && now < due - 3) return;
  const pace = state.t < lively || F.hands > .02 ? 1000 / 60 : 1000 / 30, gap = last ? now - last : pace, dt = Math.min(.05, gap / 1000), t = state.t += dt;
  due = Math.max(due + pace, now - pace); last = now;
  if (!good && t > 4.5) known();
  if (!fleet.good && good && t > 1.6) fleet.launch();
  if (!back && t > jet) { fleet.form(L.jet()); back = t + JET.stay; lively = t + 5; } else if (back && t > back) { fleet.form(); jet = t + JET.every; back = 0; lively = t + 5; }
  F.step(dt); R.update(F, L, dt); fleet.push(R.ax, R.ay); fleet.update(dt); ember += ((fleet.good ? 1 : 2.3) - ember) * (1 - Math.exp(-dt * 2)); draw(); watch(gap, pace); edges(t);
}
// When frames come late, make the clouds coarser, once or twice, and leave it at that.
function watch(gap, pace) {
  if (state.t < 1 || pace !== beat || gap > 400) { beat = pace; gaps = []; return; }
  const n = state.t < 6 ? 24 : 50; gaps.push(gap); if (gaps.length < n) return;
  const s = gaps.sort((a, b) => a - b), at = p => s[p * n | 0]; gaps = []; state.gap = at(.5);
  if (state.tier < TIERS.length - 1 && (at(.7) > at(.1) * 1.3 || at(.5) > Math.max(38, pace * 1.3))) { state.tier++; size(); }
}

// ---- the lessons, in a worker; if that cannot be, the drones know it already
const known = () => { if (!good) { brain = fleet.brain = spare(); good = true; } };
function learn() {
  try {
    const w = new Worker(new URL("./learn.js", import.meta.url), { type: "module" }); w.onerror = known;
    w.onmessage = ({ data }) => { if (good && !data.good) return; brain = fleet.brain = data.g; state.steps = data.steps; if (data.good && !good) { good = true; state.learned = state.t; } };
    w.postMessage({ seed: Math.random() * 4e9 >>> 0 });
  } catch { known(); }
}

// ---- hands: the whole window is the yoke. To the right banks right, towards you lifts the nose.
const KEYS = { ArrowLeft: "l", ArrowRight: "r", ArrowUp: "u", ArrowDown: "d", KeyA: "l", KeyD: "r", KeyW: "u", KeyS: "d" }, held = new Set();
let hand = null;
function hands() {
  const flying = on => document.documentElement.classList.toggle("flying", on), steer = () => F.keys(held.has("r") - held.has("l"), held.has("d") - held.has("u"));
  const drop = e => { if (hand && (!e || e.pointerId === hand.id)) { if (hand.on) F.release(); hand = null; flying(false); } };
  addEventListener("pointerdown", e => { if (!hand && !e.button && !still.matches && !e.target.closest("a")) hand = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false }; });
  addEventListener("pointermove", e => {
    if (!hand || e.pointerId !== hand.id) return;
    const x = e.clientX - hand.x, y = e.clientY - hand.y, full = Math.min(L.W, L.H, 1000) * .26;
    if (hand.on) F.move(x / full, y / full); else if (Math.hypot(x, y) > 5) { Object.assign(hand, { on: true, x: e.clientX, y: e.clientY }); F.grab(); flying(true); }
  });
  addEventListener("pointerup", drop); addEventListener("pointercancel", drop); addEventListener("dragstart", e => e.preventDefault());
  addEventListener("keydown", e => { const k = KEYS[e.code]; if (!k || e.metaKey || e.ctrlKey || e.altKey || still.matches) return; e.preventDefault(); held.add(k); steer(); });
  addEventListener("keyup", e => { held.delete(KEYS[e.code]); steer(); });
  addEventListener("blur", () => { held.clear(); steer(); drop(); });
}

// ---- iPhone: the strip behind the clock takes its colour from the element at the edge of the page, and only looks at new ones
let top = document.querySelector(".edge"), tone = "", next = 0;
function edges(t) {
  if (t < next || !CSS.supports("-webkit-touch-callout", "none")) return; next = t + .4;
  const e = L.hor < 1 ? Math.atan(L.H * (1 - L.hor) / L.focal) / RAD + F.theta / RAD : 0, off = Math.abs(((F.psi / RAD - 270) % 360 + 540) % 360 - 180), c = shown(Math.min(90, e), off).map(v => Math.round(v * 85) * 3).join();
  if (c === tone) return; tone = c; const n = top.cloneNode(); n.style.background = `rgb(${c})`; top.replaceWith(n); top = n;
}

// ---- off we go
function open() { G = createGPU(canvas); if (G) view = createView(G); else document.documentElement.classList.remove("js"); ready = false; }
if (!still.matches) learn();
still.addEventListener("change", () => { settled = 0; if (!still.matches && !good) known(); wake(); });
canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); G = null; ready = false; canvas.classList.remove("on"); if (fleet.good) paint(glass, L); });
canvas.addEventListener("webglcontextrestored", () => { open(); size(); });
document.addEventListener("visibilitychange", wake); addEventListener("resize", size);
open(); size(); hands();
