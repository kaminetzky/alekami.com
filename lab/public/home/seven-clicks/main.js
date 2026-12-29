// Time, clicks, looking round, and the loop.
import { compose } from "./scene.js";
import { pose, ground } from "./view.js";
import { painter, REACH } from "./draw.js";
import { regulators, beacon } from "./lights.js";
import { traffic } from "./planes.js";
import { C, K } from "./airport.js";

let canvas = document.querySelector("canvas"); const quiet = matchMedia("(prefers-reduced-motion: reduce)"), root = document.documentElement;
// The dusk of the style sheet and the signs are on the screen first, then the heavy work begins.
requestAnimationFrame(() => setTimeout(() => {
  let paint = null; try { paint = painter(canvas); } catch (e) { console.warn(e); }
  if (paint) try { return start(paint); } catch (e) { console.warn(e); }
  const fresh = canvas.cloneNode(); canvas.replaceWith(fresh); canvas = fresh; import("./plain.js").then(m => m.plain(canvas, compose)).catch(bare);     // a canvas that was asked for WebGL gives nothing else
}));

function start(paint) {
  const CLICK = .27, IN = 2.5, lights = regulators();
  let scene, planes, W = 0, H = 0, time = 0, busy = 0, share = 1, opened = 0, begin = .6, touched = 0, eyes = .8, lit = false, drawn = 0, lost = false, work = true, tap = [0, 0, 99, 0];
  // How far the visitor has looked round, and how fast that changes: turn and height, each between -1 and 1.
  const look = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, held: false };

  // ---------- the window. While its edge is dragged the picture of the country stays, a moment later it is painted anew.
  let due = 0, later = 0;
  const notch = () => { const s = getComputedStyle(document.querySelector("nav")); return Math.max(parseFloat(s.paddingLeft), parseFloat(s.paddingRight)) || 0; };
  function fit(hurry) {
    const w = innerWidth, h = innerHeight; if (!w || !h || lost) return; const was = scene?.kind; W = w; H = h; scene = compose(W, H, notch());
    if (was !== scene.kind) { const old = planes?.planes[0]; planes = traffic(scene); const p = planes.add(scene.F.H * scene.F.craft.from); if (old || quiet.matches) { p.keyed = true; if (old && (old.state || time > 25)) planes.planes.length = 0; } }
    work = true; paint.set(scene, share * Math.min(devicePixelRatio || 1, 2, Math.sqrt(4.2e6 / (W * H))), hurry); draw(); if (quiet.matches) go();
  }
  addEventListener("resize", () => { due ||= requestAnimationFrame(() => { due = 0; fit(true); clearTimeout(later); later = setTimeout(fit, 180); }); });

  // ---------- one picture
  const power = new Float32Array(lights.data.length), lamps = [], put = (p, c, i, g) => { if (i > .003) lamps.push({ x: p[0], y: p[1], z: p[2], ax: 0, ay: 0, f: c, b: c, i, o: 1, k: K.near, r: .5, g }); };
  // From a place on the airplane to the world: a to the right, b ahead, c up. The same turns as in the drawing of it.
  const on = (q, a, b, c) => { a *= q.size; b *= q.size; c *= q.size; const cb = Math.cos(q.bank), sb = Math.sin(q.bank), cp = Math.cos(q.pitch), sp = Math.sin(q.pitch), ct = Math.cos(q.turn), st = Math.sin(q.turn), x = a * cb + c * sb, z = c * cb - a * sb, y = b * cp - z * sp; return [q.x + x * ct - y * st, q.y + x * st + y * ct, q.z + b * sp + z * cp]; };
  function draw() {
    if (lost) return; const s = quiet.matches ? 0 : 1, t = s ? time : 0, come = s * Math.exp(-time / IN), c = scene.cam, now = beacon(t + .9), begun = s * (1 - Math.exp(-time / 9));
    pose(c, REACH.drift * begun * Math.sin(t * .1257) + look.x * REACH.turn, .008 * begun * Math.sin(t * .083) + look.y * REACH.tip, scene.F.h * .26 * come, scene.F.h * .066 * come);
    lamps.length = 0; put(paint.beacon, C.white, .5 + (s ? 22 : 8) * now.white, 1.5); put(paint.beacon, C.green, 16 * now.green * s, 1.5);
    const seen = planes.planes.map(p => {
      const q = planes.see(p), air = Math.max(.3, Math.min(1, scene.ref / q.y)) * q.far, f = p.beat % 1.15, flash = s ? Math.exp(-f / .035) + (f > .15 ? Math.exp(-(f - .15) / .035) : 0) : .25;
      // We are always behind it: white at the tail, white strobes at the wing tips, a red beacon on its back. Red and green shine ahead.
      put(on(q, 0, -20.2, 1.4), C.white, 2.6 * air, 1.35); for (const m of [-1, 1]) put(on(q, 17.7 * m, -6, 1.4), C.white, (.5 + 15 * flash) * air, 1.4);
      put(on(q, 0, -2, 2.3), C.red, 5 * s * air * Math.exp(-((((p.beat % 1.3) - .5) / .07) ** 2)), 1.3); q.lamp = s ? Math.min(1, .35 + p.t / 1.5) : 1; return q;
    });
    const final = planes.final; if (lit !== lights.step > 0) root.classList.toggle("lit", lit = lights.step > 0);
    for (let i = 0; i < power.length; i++) power[i] = lights.data[i] * (1 + .9 * eyes);                   // the eye opens for the lamps as well
    paint.draw({ power, from: lights.from, time: t, still: s, eyes, tap, run: [t, final ? 1 : 0, 0], lamps, planes: seen });
    if (!drawn) { drawn = Math.round(performance.now()); root.classList.add("on", "drawn"); }
  }

  // ---------- clicks of the microphone. x, y: where, on the ground. mine: made by the visitor
  function click(x, y, mine) {
    busy = time + 1.5; tap = [x, y, 0, mine ? 1 : 0];
    if (mine) {
      if (!lights.step && opened === 7) { opened = 1; begin = time; }                    // when the lights are down after a quarter of an hour, one click is enough: the other six follow by themselves
      touched = time; }
    lights.click(time, x, y);
  }
  const press = (x, y) => { if (!quiet.matches) click(x, y, true); };
  function step(dt) {
    time += dt; tap[2] += dt; const run = scene.run;
    // The first seven clicks come from the airplane that is on its way in, and so do all later ones that nobody has made.
    while (opened < 7 && time > begin + opened * CLICK) { opened++; click(run.x0, run.y0); }
    planes.run(dt, time - touched < 600); const p = planes.final;
    if (p && !p.keyed && p.t > 1.5) { p.keyed = true; if (opened === 7) { opened = 0; begin = time; } }
    if (opened === 7 && lights.step < 3 && lights.step > 0 && time > touched + 8 && !p) planes.call(0);                  // whoever arrives turns them up again
    lights.run(time, dt); eyes += (Math.max(0, 1 - lights.level * 1.12) * [1, .85, .4, 0][lights.step] - eyes) * (1 - Math.exp(-dt / 1.1));
    // A held picture follows the hand, a released one swings back slowly. Both like something heavy.
    for (const [p, v, to] of [["x", "vx", "tx"], ["y", "vy", "ty"]]) { const w = look.held ? 13 : 1.3; look[v] += ((look.held ? look[to] : 0) - look[p]) * w * w * dt - 2 * w * look[v] * dt; look[p] += look[v] * dt; }
  }

  // ---------- the loop: 60 pictures a second while something happens, 30 when it is calm
  let frame = 0, last = 0, seen = 0, pieces = 2, gaps = [];
  function tick(ms) {
    if (quiet.matches) return go(); frame = requestAnimationFrame(tick); const gap = seen ? ms - seen : 16; seen = ms;
    // The country gets finer in small pieces, as many as fit between two pictures.
    if (work) { pieces = gap < 21 ? Math.min(10, pieces + 1) : gap > 34 ? Math.max(1, pieces >> 1) : pieces; work = paint.more(pieces); gaps.length = 0; }
    // A computer that cannot keep up gets fewer pixels, once. Even gaps are not a sign of that: some screens show only 30 pictures a second.
    else if (share === 1 && gap < 250 && gaps.push(gap) === 60) { const g = [...gaps].sort((a, b) => a - b); if (gaps.reduce((a, b) => a + b) / 60 > 24 && (g[53] - g[6] > 5 || g[30] > 36)) { share = .68; fit(); } gaps.length = 0; }
    const wait = ms - last, asleep = lights.level < .08 && time > 60;
    if (wait < (look.held || time < busy || time < 9 ? 12 : asleep ? 60 : 30)) return;
    last = ms; step(Math.min(wait, 60) / 1000); draw();
  }
  function go() {
    cancelAnimationFrame(frame); frame = 0; seen = 0; gaps.length = 0; if (document.hidden || lost) return;
    if (quiet.matches) { opened = 7; eyes = 0; tap[2] = 99; look.x = look.y = look.vx = look.vy = 0; look.held = false; from = null; while (lights.step < 3 && !touched) lights.click(time); lights.run(time + 1, 5); draw(); const on = () => { frame = 0; if (!quiet.matches || lost) return; if (paint.more(3)) frame = requestAnimationFrame(on); draw(); }; frame = requestAnimationFrame(on); return; }
    last = performance.now(); frame = requestAnimationFrame(tick);
  }

  // ---------- one hand on the picture: a tap is one click of the microphone, a drag flies round the name. The land turns like a table under
  // the hand: what is taken hold of behind the name goes with it, and so does what lies in front.
  let from = null; const clip = v => Math.min(.98, Math.max(-.98, v)), place = [], at = (e, o) => ground(scene.cam, e.clientX / scene.s + scene.x, e.clientY / scene.s + scene.y, o);
  canvas.addEventListener("pointerdown", e => { if (from || e.button) return; from = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: look.x, ly: look.y, far: false, way: e.clientY / scene.s + scene.y < scene.F.rows[0].quad[2][1] - 40 ? 1 : -1 }; try { canvas.setPointerCapture(e.pointerId); } catch {} });
  canvas.addEventListener("pointermove", e => {
    if (!from || e.pointerId !== from.id) return; const dx = e.clientX - from.x, dy = e.clientY - from.y;
    if (!from.far && Math.hypot(dx, dy) > 9) { from.far = look.held = !quiet.matches; canvas.classList.toggle("held", from.far); }
    const k = 1.9 / Math.min(Math.max(W, H * .6), 900); look.tx = Math.tanh(Math.atanh(clip(from.lx)) - from.way * dx * k); look.ty = Math.tanh(Math.atanh(clip(from.ly)) + dy * k);
  });
  const up = e => {
    if (!from || e.pointerId !== from.id) return; const quick = !from.far && e.type === "pointerup"; from = null; look.held = false; busy = time + 2.5; canvas.classList.remove("held"); if (!quick) return;
    // The click starts from the place on the airport that is nearest to the finger.
    at(e, place); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const s of scene.plan.strokes) { x0 = Math.min(x0, s.x0, s.x1); x1 = Math.max(x1, s.x0, s.x1); y0 = Math.min(y0, s.y0); y1 = Math.max(y1, s.y1); }
    press(Math.min(x1, Math.max(x0, place[0])), Math.min(y1, Math.max(y0, place[1])));
  };
  canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
  addEventListener("keydown", e => { if (e.key === " " && !e.repeat && !(e.target instanceof HTMLAnchorElement)) { e.preventDefault(); press(scene.run.x0, scene.run.y0); } });

  document.addEventListener("visibilitychange", go); quiet.addEventListener("change", go);
  // Without its graphics the page is the dusk of the style sheet, the name and the signs. It starts again when they come back, but not more than once a minute.
  canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); lost = true; cancelAnimationFrame(frame); frame = 0; bare(); });
  canvas.addEventListener("webglcontextrestored", () => { let was = 0; try { was = +sessionStorage.again || 0; sessionStorage.again = Date.now(); } catch { return; } if (Date.now() - was > 6e4) location.reload(); });
  fit(); go();
  // For tests: jump ahead in time.
  window.field = { stop() { cancelAnimationFrame(frame); }, go, finish() { while (paint.more(16)); work = false; }, skip(s) { const n = Math.max(1, Math.round(s / (s < 3 ? 1 / 60 : .05))); for (let i = 0; i < n; i++) step(s / n); draw(); }, draw, click: () => press(scene.run.x0, scene.run.y0), look, paint, get scene() { return scene; }, get state() { return { drawn, time, level: lights.level, step: lights.step, eyes, planes: planes.planes.map(p => ({ s: p.s, v: p.v, z: p.z, state: p.state })), share, work, look: { ...look } }; } };
}
