// Puts it all together: the aircraft flies itself, the drones learn and then write the name, the view draws it; hands may take over.
import { createGPU } from "./gpu.js";
import { createView } from "./view.js";
import { createFlight } from "./flight.js";
import { createFleet } from "./fleet.js";
import { layout, createFrame, compose } from "./stage.js";
import { createHud } from "./hud.js";
import { shown } from "./sky.js";
import { paint } from "./plain.js";
import { spare } from "./spare.js";

const page = document.documentElement.classList, [canvas, glass] = document.querySelectorAll("canvas:not(#soft)"), still = matchMedia("(prefers-reduced-motion: reduce)");
const HEIGHT = 175, EMBER = 9, RAD = Math.PI / 180;
// how good the picture is, in steps: rays through the cloud, steps on each, pixels for one of the page, pixels of the canvas
const TIERS = [[130e3, 96, 2, 5.2e6], [76e3, 88, 2, 5.2e6], [40e3, 72, 1.5, 2.6e6], [20e3, 52, 1.25, 2e6]];
const JET = { first: 48, every: 95, stay: 9 };                       // seconds: when the drones become a jet, how often, how long
export const state = { t: 0, frames: 0, tier: 0 };

let G = null, view = null, ready = false, L = layout(innerWidth, innerHeight), P = 1, fleet = null, brain = null, good = false;
let raf = 0, last = 0, due = 0, settled = 0, lively = 9, jet = JET.first, back = 0, gaps = [], beat = 0, blind = 8, ember = EMBER, written = Infinity;
const F = createFlight(L.course, HEIGHT, L.start), R = createFrame(F), hud = createHud(glass);

// ---- the window
function size() {
  if (!innerWidth || !innerHeight) return;
  const was = L.word; L = layout(innerWidth, innerHeight); R.turn(F.turn(L.course)); if (!fleet || was !== L.word) crew();
  if (!G) { paint(glass, L); return; }
  const [rays, , most, area] = TIERS[state.tier]; P = Math.min(devicePixelRatio || 1, most, Math.sqrt(area / (L.W * L.H)));
  const w = Math.round(L.W * P), h = Math.round(L.H * P); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  if (ready) view.resize(w, h, Math.sqrt((L.tall || L.low ? .5 : 1) * rays * 4 / (w * h)));
  // a canvas that changes its size is empty: the next frame must not be left out
  settled = last = 0; Object.assign(state, { stage: L, fleet, flight: F, frame: R, view }); wake();
}
// The drones for this window. When only the lines of the name change (a phone is turned), they fly over to their new places.
function crew() {
  const n = L.word.pts.length, same = fleet && fleet.n === n, up = fleet && fleet.good;
  if (!same) fleet = createFleet(n);
  fleet.brain = brain; fleet.brief(L.word, L.unit, L.floor(HEIGHT)); if (!up) return;
  if (same) { fleet.form(); lively = state.t + 5; } else fleet.stand();
  back = 0; jet = state.t + JET.first; written = state.t + (same ? 3 : 0);
}

// ---- one picture
function draw() {
  const s = compose(L, F, R, fleet, ember, P, canvas.width, canvas.height); s.steps = TIERS[state.tier][1];
  view.clouds(s); view.picture(s); hud(F, L, P, R); state.frames++;
}
// The small name at the foot is there until the large one can be read, and whenever it cannot: as a jet, or down in the cloud.
let handed = false;
const handOver = on => { if (on !== handed) page.toggle("written", handed = on); };

// ---- time
const wake = () => { raf ||= requestAnimationFrame(frame); };
function frame(now) {
  raf = 0; if (document.hidden || !G) { last = 0; return; }
  if (!ready) {
    if (!G.ready()) return wake();
    try {
      if (!G.finish()) return;                                       // the context is lost, and will be back
      const t = performance.now(); view.setup(); ready = true; glass.width = 1; size(); last = 0; blind = 8; state.setup = performance.now() - t;
    } catch (e) { state.why = String(e); return plain(); }
  }
  // Who prefers less motion gets the finished picture, drawn until the grain is gone; then nothing moves.
  if (still.matches) { if (!fleet.good) fleet.stand(); ember = 1; R.update(F, L, 0); draw(); if (++settled === 12) { canvas.classList.add("on"); handOver(true); } if (settled < 60) wake(); return; }
  wake();
  // The first frames are full of grain: they are drawn out of sight, before the clock starts, and then fade in over the painted ones.
  if (blind) { R.update(F, L, 0); draw(); if (!--blind) canvas.classList.add("on"); return; }
  if (last && now < due - 3) return;
  const pace = state.t < lively || F.hands > .02 ? 1000 / 60 : 1000 / 30, gap = last ? now - last : pace, dt = Math.min(.05, gap / 1000), t = state.t += dt;
  due = Math.max(due + pace, now - pace); watch(gap, pace); last = now;
  if (!good && t > 4.5) known();
  if (!fleet.good && good && t > 1.6) { fleet.launch(); written = t + 4.4; }
  if (!back && t > jet && fleet.good) { fleet.form(L.jet()); back = t + JET.stay; lively = t + 5; written = Infinity; } else if (back && t > back) { fleet.form(); jet = t + JET.every; back = 0; lively = t + 5; written = t + 3.4; }
  F.step(dt); R.update(F, L, dt); fleet.push(R.ax, R.ay); fleet.update(dt); ember += ((fleet.good ? 1 : EMBER) - ember) * (1 - Math.exp(-dt * 2)); draw(); handOver(t > written && F.z > 120); edges(t);
}
// When frames come late, make the picture coarser, once or twice, and leave it at that. On screens whose rate does not divide by 60
// the gaps are uneven although nothing is late: then their mean is right.
function watch(gap, pace) {
  if (state.t < 1 || pace !== beat || gap > 400) { beat = pace; gaps = []; return; }
  const n = state.t < 6 ? 24 : 50; gaps.push(gap); if (gaps.length < n) return;
  const mean = gaps.reduce((a, b) => a + b) / n, s = gaps.sort((a, b) => a - b), at = p => s[p * n | 0]; gaps = []; state.gap = at(.5);
  if (state.tier < TIERS.length - 1 && (mean > pace * 1.2 && at(.85) > at(.1) * 1.3 || at(.5) > Math.max(38, pace * 1.3))) { state.tier++; size(); }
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
  const flying = on => page.toggle("flying", on), steer = () => F.keys(held.has("r") - held.has("l"), held.has("d") - held.has("u"));
  const drop = e => { if (hand && (!e || e.pointerId === hand.id)) { if (hand.on) F.release(); hand = null; flying(false); } };
  addEventListener("pointerdown", e => { if (!hand && !e.button && !e.ctrlKey && !still.matches && !e.target.closest("a")) hand = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false }; });
  addEventListener("pointermove", e => {
    if (!hand || e.pointerId !== hand.id) return;
    if (e.buttons) hand.held = true; else if (hand.held) return drop(e); // the button was let go where we could not see it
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
// Without WebGL2, or when the graphics driver refuses it: the name in lamps over the painted evening.
function plain() { G = null; ready = false; canvas.classList.remove("on"); page.remove("js"); paint(glass, L); handOver(true); }
function open() { ready = false; try { G = createGPU(canvas); if (G) view = createView(G); } catch (e) { state.why = String(e); G = null; } if (!G) plain(); }
if (!still.matches) learn();
still.addEventListener("change", () => { settled = 0; if (!still.matches && !good) known(); wake(); });
canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); G = null; ready = false; canvas.classList.remove("on"); canvas.style.transition = "none"; if (fleet.good) paint(glass, L); });
canvas.addEventListener("webglcontextrestored", () => { canvas.style.transition = ""; open(); size(); });
document.addEventListener("visibilitychange", wake); addEventListener("resize", size);
// a window that moves to a screen with other pixels says nothing but this
(function dense() { matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener("change", () => { size(); dense(); }, { once: true }); })();
open(); size(); hands();
