// The page: sizes, the clock and the one gesture.
import { CLOSE, PERIOD, view } from "./plan.js";
import { painter } from "./draw.js";
import { scene } from "./scene.js";

const root = document.documentElement;
const [main, nav, canvas, theme] = ["main", "nav", "canvas", "[name=theme-color]"].map(q => document.querySelector(q));
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const STILL = CLOSE + 3.8;                                               // the moment that is shown when nothing should move
const hands = new Map();                                                 // the lines that are being drawn, one for every finger
let paint, V, S;                                                         // the painter, the view, and what is in it
let now = calm.matches ? STILL : 0, loop = 0, last = 0, drawn = 0, fresh = true;     // the clock, in seconds, and the frames, in milliseconds
let ratio = 0, quality = 1, late = 0, bars = "";

function start() {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
  if (!gl) throw new Error("no WebGL2");
  paint = painter(gl); measure(); root.classList.add("on");
}
function measure() {
  const W = main.clientWidth, H = main.clientHeight, css = getComputedStyle(root), inset = k => parseFloat(css.getPropertyValue("--" + k)) || 0;
  if (!W || !H) return;
  ratio = devicePixelRatio;
  const px = quality * Math.min(ratio || 1, 2, Math.sqrt(6.2e6 / (W * H)));
  canvas.width = Math.round(W * px); canvas.height = Math.round(H * px);
  V = view(W, H, { t: inset("t"), r: inset("r"), b: inset("b"), l: inset("l") }, H - nav.offsetTop);
  root.style.setProperty("--side", V.box[0].toFixed(1) + "px");          // the links stand under the first letter
  const before = S?.mine; S = scene(V, hands); if (before) S.keep(before);
  paint.size(V, canvas.width, canvas.height); draw(performance.now());
}
function draw(ms) {
  paint.paint(S.at(now), now); drawn = ms; fresh = false;
  const c = paint.edge(); if (c === bars) return;
  // Safari takes the colour behind its bars from the strips at the edges, but only when they are new.
  bars = theme.content = c;
  const e = document.querySelector(".edge"), n = e.cloneNode(); n.style.background = c; e.replaceWith(n);
}
const go = () => { if (!loop && !document.hidden) { last = 0; loop = requestAnimationFrame(frame); } };
function frame(ms) {
  loop = 0; if (document.hidden) return;
  const dt = last ? Math.min(.1, (ms - last) / 1000) : 0; last = ms;
  if (calm.matches) now = STILL; else { now += dt; loop = requestAnimationFrame(frame); }
  if (ratio !== devicePixelRatio) measure();                             // moved to another screen
  // Every frame while a name is written and while somebody plays, thirty pictures a second for the rest of the evening.
  const c = (now - CLOSE + 8) % PERIOD, quick = now < CLOSE + 3 || c > 0 && c < 11 || S.busy(now);
  if (!fresh && !quick && ms - drawn < 29) return;
  draw(ms);
  // A computer that cannot keep up with that gets fewer pixels, once and for good.
  if (quick && dt) { late += (dt - late) * .05; if (late > .037 && now > 2 && quality === 1) { quality = .7; measure(); } }
}

// One gesture: draw a line across the sky and let go, and somebody flies it.
const at = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const on = (name, f) => canvas.addEventListener(name, e => {
  if (name === "pointerdown" ? e.button : !hands.has(e.pointerId)) return;
  f(e.pointerId, e); fresh = true; go();
});
on("pointerdown", (id, e) => { const p = at(e); hands.set(id, [...p, ...p]); canvas.setPointerCapture(id); });
on("pointermove", (id, e) => hands.get(id).splice(2, 2, ...at(e)));
on("pointerup", id => { S.fly(hands.get(id), now, calm.matches); hands.delete(id); });
on("pointercancel", id => hands.delete(id));

const fail = e => { root.classList.remove("sky", "on"); console.info("no sky: " + e.message); };     // then the name is set in type
try {
  start(); go();
  new ResizeObserver(() => { if (main.clientWidth !== V?.W || main.clientHeight !== V?.H) { measure(); go(); } }).observe(main);
  document.addEventListener("visibilitychange", go); calm.addEventListener("change", go);
  canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); cancelAnimationFrame(loop); loop = -1; });
  canvas.addEventListener("webglcontextrestored", () => { loop = 0; try { start(); go(); } catch (e) { fail(e); } });
} catch (e) { fail(e); }
