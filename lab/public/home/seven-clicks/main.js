// Time, clicks, looking round, and the loop.
import { compose, REACH } from "./scene.js";
import { aim, ground } from "./view.js";
import { painter } from "./draw.js";
import { regulators, beacon } from "./lights.js";
import { traffic } from "./planes.js";
import { C, K } from "./airport.js";

const canvas = document.querySelector("canvas"), quiet = matchMedia("(prefers-reduced-motion: reduce)"), root = document.documentElement;
// The dusk of the style sheet and the signs are on the screen first, then the heavy work begins.
let paint; requestAnimationFrame(() => setTimeout(() => { paint = painter(canvas); if (paint) start(); else import("./plain.js").then(m => m.plain(canvas, compose)); }));

function start() {
  const CLICK = .23, lights = regulators(40);
  let scene, planes, lit = false, drawn = 0, W = 0, H = 0, time = 0, busy = 0, share = 1, opened = 0, begin = .25, from7 = null;
  // How far the visitor has looked round, and how fast that changes: turn and tilt, each between -1 and 1.
  const look = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, held: false };

  function fit() {
    const w = innerWidth, h = innerHeight; if (!w || !h) return;
    if (w !== W || h !== H) { const old = planes; W = w; H = h; scene = compose(W, H, notch()); paint.set(scene); planes = traffic(scene); lights.place(scene.plan.strokes.map(s => [(s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2])); if (old) planes.planes.splice(0, 2, ...old.planes); }
    paint.size(W, H, share * Math.min(devicePixelRatio || 1, 2, Math.sqrt(4.2e6 / (W * H))));
    if (!running()) draw();
  }
  // The width of the notch on a phone that lies on its side.
  const notch = () => { const s = getComputedStyle(document.querySelector("nav")); return Math.max(parseFloat(s.paddingLeft), parseFloat(s.paddingRight)) || 0; };
  // A click of the microphone from a place on the ground: it flashes, and it counts.
  const flash = (x, y) => { busy = time + 1.5; if (!quiet.matches) lights.flash(time, x, y); };
  // When the lights have gone out after a quarter of an hour, one click is enough: the other six follow by themselves.
  const count = (x, y) => {
    busy = time + 1.5; if (quiet.matches) time = Math.max(time, performance.now() / 1000);
    if (!lights.step && opened === 7) { opened = 1; begin = time; from7 = [x, y]; busy = time + 3; }
    lights.click(time, x, y); if (quiet.matches) { lights.run(time + 1, 5); draw(); }
  };
  const click = (x = 0, y = 0) => { flash(x, y); count(x, y); };

  const moving = [], beams = new Float32Array(8), still = () => quiet.matches ? 0 : 1;
  function draw() {
    const s = still(), t = s ? time : 0, come = s * Math.exp(-time / 1.8), c = scene.cam, now = beacon(t), [bx, by] = scene.beacon;
    // a very slow arc, and at the start the last of the turn that brought us here
    aim(c, scene.rest + .016 * Math.sin(t * .067) - .05 * come + look.x * REACH.turn, scene.tilt + .008 * Math.sin(t * .1) + look.y * REACH.tilt);
    moving.length = 0;
    const lamp = (col, i, z) => moving.push({ x: bx, y: by, z, ax: 0, ay: 0, f: col, b: col, i, o: 1, k: K.always, r: .5 });
    lamp(C.red, .5, 26); lamp(C.white, (s ? 11 : 3) * now.white, 30); lamp(C.green, 9 * now.green * s, 30);
    planes.lamps([c.d * c.k * c.ts, -c.d * c.k * c.tk], s, moving, beams);
    if (lit !== lights.step > 0) root.classList.toggle("lit", lit = lights.step > 0);
    paint.draw({ level: lights.level, power: lights.data, time: t, still: s, moving, beams });
    if (!drawn) { drawn = Math.round(performance.now()); root.classList.add("drawn"); }
  }

  function step(dt) {
    time += dt;
    // The first seven clicks come from the airplane that is on its way in.
    while (opened < 7 && time > begin + opened * CLICK) { opened++; const p = planes.place(planes.planes[0]?.s ?? 0); click(...from7 || [p.x, p.y]); }
    lights.run(time, dt); planes.run(dt, lights.left(time));
    // A held picture follows the hand, a released one swings back slowly. Both like something heavy.
    for (const [p, v, to] of [["x", "vx", "tx"], ["y", "vy", "ty"]]) { const w = look.held ? 13 : 1.3; look[v] += ((look.held ? look[to] : 0) - look[p]) * w * w * dt - 2 * w * look[v] * dt; look[p] += look[v] * dt; }
  }

  // ---------- the loop: 60 pictures a second while something happens, 30 when it is calm
  let frame = 0, last = 0, seen = 0, late = 0, frames = 0;
  const running = () => frame !== 0;
  function tick(ms) {
    frame = requestAnimationFrame(tick);
    // A computer that cannot keep up gets fewer pixels, once.
    if (seen && share === 1) { late += Math.min(ms - seen, 200); if (++frames === 90) { if (late / frames > 38 && time > 2) { share = .68; fit(); } late = frames = 0; } }
    seen = ms;
    const wait = ms - last, dark = lights.level < .001 && time > 60;
    if (wait < (look.held || time < busy || time < 3 ? 14 : dark ? 60 : 30)) return;
    last = ms; step(Math.min(wait, 60) / 1000); draw();
  }
  function go() {
    cancelAnimationFrame(frame); frame = 0; seen = last = 0;
    if (document.hidden) return;
    if (quiet.matches) { opened = 7; while (lights.step < 3) lights.click(time); lights.run(time + 1, 5); draw(); return; }
    last = performance.now(); frame = requestAnimationFrame(tick);
  }

  // ---------- one hand on the picture: a tap is one click of the microphone, a drag looks round. The land turns like a table under the
  // hand: what is taken hold of behind the name goes with it, and so does what lies in front.
  let from = null;
  const reach = v => Math.tanh(v);
  canvas.addEventListener("pointerdown", e => { if (from || e.button) return; from = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: look.x, ly: look.y, far: false, way: e.clientY < scene.top ? 1 : -1 }; try { canvas.setPointerCapture(e.pointerId); } catch {} const p = ground(scene.cam, e.clientX, e.clientY); from.on = [p.x, p.y]; flash(p.x, p.y); });
  canvas.addEventListener("pointermove", e => {
    if (!from || e.pointerId !== from.id) return; const dx = e.clientX - from.x, dy = e.clientY - from.y;
    if (!from.far && Math.hypot(dx, dy) > 9) { from.far = look.held = true; canvas.classList.add("held"); }
    const k = 1.9 / Math.min(Math.max(W, H * .6), 900); look.tx = reach(Math.atanh(clip(from.lx)) + from.way * dx * k); look.ty = reach(Math.atanh(clip(from.ly)) - from.way * dy * k);
  });
  const clip = v => Math.min(.98, Math.max(-.98, v));
  const up = e => { if (!from || e.pointerId !== from.id) return; if (!from.far && e.type === "pointerup") count(...from.on); from = null; look.held = false; busy = time + 2.5; canvas.classList.remove("held"); };
  canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
  addEventListener("keydown", e => { if (e.key === " " && !e.repeat && !(e.target instanceof HTMLAnchorElement)) { e.preventDefault(); click(); } });

  addEventListener("resize", fit); document.addEventListener("visibilitychange", go); quiet.addEventListener("change", go);
  canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); cancelAnimationFrame(frame); }); canvas.addEventListener("webglcontextrestored", () => location.reload());
  fit(); go();
  // For tests: jump ahead in time.
  window.field = { stop() { cancelAnimationFrame(frame); }, skip(s) { const n = Math.max(1, Math.round(s / (s < 3 ? 1 / 60 : .05))); for (let i = 0; i < n; i++) step(s / n); draw(); }, click, get state() { return { drawn, time, level: lights.level, step: lights.step, planes: planes.planes.map(p => ({ s: p.s, v: p.v })), share, look: { ...look } }; } };
}
