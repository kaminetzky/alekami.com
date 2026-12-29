import { dip } from "./air.js";
import { DUSK, colours, css } from "./colour.js";
import { CRAFT_SIZE, painter } from "./draw.js";
import { hush, look, pitch } from "./rows.js";
import { SCENES, SINK, SUN, UNIT, layout, waves } from "./scene.js";
import { STARTS } from "./starts.js";

const root = document.documentElement, canvas = document.querySelector("canvas"), still = matchMedia("(prefers-reduced-motion: reduce)");
const HOLD = .25, LENGTH = 2.9;                              // seconds: the torn name can be read, then the air is put right
const FAR = 12e3, SPEED = 46.3;                              // the aeroplane: metres away, metres a second (90 knots), seen exactly from its side
const paint = painter(canvas);
if (!paint) root.classList.remove("js"); else {
  const mod = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  let la, scene, air, data, dpr = 1, limit = 2, sunX = 0, w, lesson = null, time = 0, cost = 0;
  // The evening: seconds since the page opened in its first light, running to dusk and back again as a morning.
  let clock = still.matches ? 16 : 0, pace = 1, course = 1, craft = -1, flown = false;
  // The gesture: how far the eye is from the one height where everything fits, 0 there, -1 at the water.
  let away = 0, speed = 0, wish = 0, grip = null, keys = 0;
  const ray = {}, colors = {}, numbers = { craft: new Float32Array(4), linkA: new Float32Array(4), linkB: new Float32Array(4), hush: new Float32Array(40) };

  // Training happens in a worker, and is watched afterwards at a pace for eyes: as much change in the picture every second,
  // with a slow start and a slow end.
  function learn(kind) {
    const start = Float64Array.from(STARTS[kind][Math.random() * STARTS[kind].length | 0], v => v / 1e3), l = { kind, start, kept: null, way: null, at: 0 };
    const done = r => {
      if (!r || !(r.error < 3)) r = { kept: Array.from({ length: 40 }, (_, i) => start.map((v, j) => v + (SCENES[kind].spare[j] - v) * mod(0, 39, i))) };
      l.kept = r.kept; l.way = way(SCENES[kind], r.kept); worker?.terminate(); clearTimeout(late); kick();
    };
    let worker = null, late = 0;
    try {
      worker = new Worker(new URL("worker.js", import.meta.url), { type: "module" }); worker.onmessage = e => done(e.data); worker.onerror = () => done(null);
      worker.postMessage({ kind, start }); late = setTimeout(() => done(null), 5000);
    } catch { done(null); }
    return l;
  }
  // How much the picture has changed up to each kept step.
  function way(s, kept) {
    const a = s.air(), out = [0]; let was = null;
    for (let i = 0; i < kept.length; i++) {
      a.fill(kept[i]); const now = []; for (let j = 0; j < s.rows.length; j += 4) { a.trace(s.eye, s.slopes[j], s.D, ray); now.push(ray.hit ? 0 : ray.z / s.D / UNIT); }
      if (was) out.push(out[i - 1] + now.reduce((t, z, j) => t + Math.min(12, Math.abs(z - was[j])), 1)); was = now;
    }
    return out;
  }
  // The temperatures at a share p of the way from torn to whole.
  function weatherAt(p) {
    const { kept, way: d } = lesson, goal = p * d[d.length - 1]; let i = 0; while (i < d.length - 2 && d[i + 1] < goal) i++;
    const f = Math.min(1, Math.max(0, (goal - d[i]) / (d[i + 1] - d[i]))), a = kept[i], b = kept[i + 1]; for (let j = 0; j < w.length; j++) w[j] = a[j] + (b[j] - a[j]) * f;
  }

  function fit() {
    const W = canvas.clientWidth, H = canvas.clientHeight, s = getComputedStyle(document.querySelector("#safe")); if (!W || !H || la?.W === W && la.H === H && dpr <= limit) return;
    la = layout(W, H, parseFloat(s.paddingLeft), parseFloat(s.paddingRight)); const was = scene; scene = SCENES[la.kind];
    if (scene !== was) { air = scene.air(); w = Float64Array.from(scene.spare); if (!still.matches) { const l = learn(la.kind); l.quiet = !!was; if (was) l.at = 99; lesson = l; } }
    dpr = Math.min(devicePixelRatio || 1, limit, Math.sqrt(5.2e6 / W / H)); sunX = paint.resize(la, scene, dpr); data = new Float32Array((la.H + 2) * 4);
    root.style.setProperty("--margin", la.margin + "px"); root.style.setProperty("--word", la.k * 42 + "px"); root.style.setProperty("--shore", la.horizon + "px"); words(); kick();
  }
  // Where the two words lie: the sea is quiet there.
  function words() {
    document.querySelectorAll("a").forEach((a, i) => { const r = a.getBoundingClientRect(), em = parseFloat(getComputedStyle(a).fontSize); numbers[i ? "linkB" : "linkA"].set([r.left + .35 * em, r.top + .36 * em, r.right - .35 * em, r.bottom - .3 * em]); });
  }

  let last = 0, frame = 0, due = 0, painted = 0;
  function step(dt) {
    time += dt;
    if (lesson && (lesson.kept || lesson.at < HOLD)) lesson.at += dt;
    // The sun turns round slowly at dusk and in full light. A real one does not, but nobody should wait for tomorrow.
    if (clock > DUSK * (scene.high - scene.set) / SINK) course = -1; else if (clock < 0) course = 1;
    pace += Math.sign(course - pace) * Math.min(Math.abs(course - pace), dt / 7);
    clock += pace * dt;
    if (pace > .9 && clock > 8.2 && clock < 14 && !flown) { flown = true; craft = 0; } if (clock > 60) flown = false;
    if (craft >= 0) craft += dt;
    // The eye is a heavy thing on a soft spring.
    const goal = grip ? wish : keys, pull = grip || keys ? 26 : 5; speed += ((goal - away) * pull - speed * 2 * Math.sqrt(pull)) * dt; away += speed * dt;
  }
  function show() {
    const s = scene, eye = s.eye * (1 + away), whole = lesson?.kept && !still.matches ? mod(HOLD, HOLD + LENGTH, lesson.at) : lesson && !still.matches && !lesson.quiet ? 0 : 1, less = mod(0, .18, away);
    if (lesson && !still.matches) {
      if (lesson.kept) weatherAt(whole); else if (!lesson.quiet) w.set(lesson.start);
      // Off that one height the air goes back to what it was, and further when climbing. Above the thin layers the sun is whole again.
      const g = mod(.05, .5, Math.abs(away)) + mod(.05, .4, away), l = less * .85;
      if (g || l) for (let j = 0; j < w.length; j++) w[j] += (lesson.start[j] - s.spare[j]) * g - s.spare[j] * l * Math.min(1, Math.max(0, (j - 20) / 3));
    }
    air.fill(w, still.matches ? undefined : waves(s, time), less); const shore = look(air, s, la, eye, data); hush(data, s, la, shore, numbers.hush);
    const f = clock * SINK / (s.high - s.set), sunY = s.high - clock * SINK, set = s.set - 1.23 * (dip(eye) - dip(s.eye)) / UNIT, seen = Math.min(1, Math.max(0, (sunY - set) / (2 * SUN)));
    colours(f, colors);
    // The aeroplane: a few hundred feet above the sea, about as high as the eye.
    const m = la.k / FAR / UNIT, cw = CRAFT_SIZE[0] * m, cx = craft * SPEED * m - cw, cy = la.horizon + (pitch(s, eye) - (la.kind === "wide" ? 372 : 503)) * la.k; if (cx > la.W) craft = -1;
    numbers.craft.set([craft >= 0 ? cx : -99, cy, cw, CRAFT_SIZE[1] * m]);
    Object.assign(numbers, { dpr, k: la.k, shore, sunX, sunY, city: s.D / 1e3, units: s.tall, breath: s.breath, roof: s.roof, seen, green: 1 - mod(.015, .06, seen), time, narrow: la.kind === "wide" ? 0 : 1, settled: mod(.9, 1, whole) * (1 - mod(.01, .06, Math.abs(away))) });
    paint.draw(data, numbers, colors);
    if (Math.abs(clock - painted) > 2.5 || !painted) { painted = clock || .001; tint(); }
  }
  // The links follow the light, and so do the bars of a phone, which look only at elements that are new.
  function tint() {
    root.style.setProperty("--link", css(colors.link)); root.style.setProperty("--ink", css(colors.deep)); root.style.setProperty("--top", css(colors.top));
    document.querySelector("meta[name=theme-color]").content = css(colors.top);
    for (const e of document.querySelectorAll(".edge")) { const n = e.cloneNode(); n.style.background = css(e.classList.contains("foot") ? colors.deep : colors.top); e.replaceWith(n); }
  }
  let slow = 0, wasBusy = false;
  function tick(now) {
    frame = 0; if (document.hidden) return;
    const busy = !!(lesson && lesson.at < HOLD + LENGTH + .5 && !lesson.quiet || grip || keys || Math.abs(away) > .002 || craft >= 0);
    // 60 pictures a second while something happens, 30 when all is calm.
    if (now < due - 4) return kick(); due = now + 1000 / (busy ? 60 : 30);
    const gap = now - last; last = now; let dt = Math.min(.1, gap / 1e3);
    for (; dt > 1e-4; dt -= 1 / 120) step(Math.min(dt, 1 / 120));
    const t0 = performance.now(); show(); cost += (performance.now() - t0 - cost) * .05;
    // Late again and again: fewer pixels, once. A phone that saves power gives 30 a second, and that is not late.
    if (busy !== wasBusy) slow = 0; else if (busy && gap < 200) { slow = gap > 40 ? slow + 1 : Math.max(0, slow - 1); if (slow > 20 && limit > 1.25) { limit = 1.25; slow = 0; dpr = 9; fit(); } }
    wasBusy = busy; if (!still.matches) kick();
  }
  const kick = () => { if (!frame && !document.hidden) frame = requestAnimationFrame(tick); };

  // Dragging up and down is climbing and descending. There is a floor and a ceiling, and both are soft.
  const reach = y => y > 0 ? .5 * Math.tanh(y / .5) : .93 * Math.tanh(y / .93);
  const letGo = e => { if (e && grip?.id !== e.pointerId) return; grip = null; root.classList.remove("held"); };
  canvas.addEventListener("pointerdown", e => { if (e.button || still.matches || grip) return; canvas.setPointerCapture(e.pointerId); grip = { id: e.pointerId, y: e.clientY, from: away }; wish = away; root.classList.add("held"); kick(); });
  canvas.addEventListener("pointermove", e => { if (grip?.id === e.pointerId) wish = Math.min(.5, Math.max(-.93, reach(grip.from + (grip.y - e.clientY) / la.H * 1.9))); });
  for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) canvas.addEventListener(n, letGo);
  addEventListener("keydown", e => { if (!still.matches && (e.key === "ArrowUp" || e.key === "ArrowDown")) { keys = e.key === "ArrowUp" ? .4 : -.6; e.preventDefault(); kick(); } });
  addEventListener("keyup", () => { keys = 0; });
  addEventListener("blur", () => { keys = 0; letGo(); });
  addEventListener("visibilitychange", () => { last = performance.now(); if (!document.hidden) kick(); });
  // Without a picture the name in the HTML takes its place, until the picture is back.
  canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); root.classList.remove("js"); });
  canvas.addEventListener("webglcontextrestored", () => { root.classList.add("js"); if (paint.begin()) { la = null; fit(); show(); } else root.classList.remove("js"); });
  still.addEventListener("change", () => { away = speed = keys = 0; letGo(); craft = -1; if (lesson) lesson.at = 99; w = Float64Array.from(scene.spare); kick(); });
  document.fonts?.addEventListener("loadingdone", () => { words(); kick(); });
  new ResizeObserver(() => { fit(); show(); }).observe(canvas);
  fit(); last = performance.now(); show(); root.classList.add("on");
  globalThis.inversion = { set: s => { clock = s; }, get: () => ({ clock, away, dpr, learnt: !!lesson?.kept, at: lesson?.at, cost }) };
}
