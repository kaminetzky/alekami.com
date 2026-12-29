import { heights, paint, between, HOURS } from "./land.js";
import { sunset, tones, Show } from "./sky.js";
import { UNIT, draw, tail } from "./flight.js";
import { hire } from "./pilot.js";
import { arrange, top, project, touch } from "./view.js";
import { STORED } from "./stored.js";

const $ = id => document.getElementById(id), picture = $("picture"), skies = [$("sky0"), $("sky1")], name = $("name"), lands = [$("land0"), $("land1")], rough = $("rough"), air = $("air");
const quiet = matchMedia("(prefers-reduced-motion: reduce)"), ink = c => c.getContext("2d"); let still = quiet.matches;

// ---------- The window
let place, dpr, school, tone, evening = -1, sharp = 2, pilot, show = new Show(), written = "";
const schools = {};        // what is known about each arrangement of the name: the sheet, the land, the marks of the live training
const enrol = kind => schools[kind] ||= { kind, ...STORED[kind], marks: [], turn: place.turn, ground: heights(STORED[kind].rings, place.turn) };
function fit(c, w, h, y, d) { c.width = Math.round(w * d); c.height = Math.round(h * d); c.style.cssText += `;width:${w}px;height:${h}px;top:${y}px`; }
function resize() {
  const w = picture.clientWidth, h = picture.clientHeight; if (!w || !h) return;
  place = arrange(w, h); dpr = Math.min(sharp, devicePixelRatio || 1, Math.sqrt(5.2e6 / (w * h)));
  if (!school || school.kind !== place.kind) { const first = !school; school = enrol(place.kind); begin(!first || still); }
  fit(name, w, Math.ceil(place.view.horizon + 30), 0, dpr); fit(air, w, h, 0, dpr);
  tone = null; skies[1].ready = false; shade(); paintSky(0); paintLand(); drawName(); drawAir();
}
function begin(settled) { const now = pilot?.now || 0; pilot = hire({ ground: school.ground, turn: school.turn, view: place.view }); pilot.now = now; show = new Show(); settled ? pilot.settle() : pilot.arrive(); show.step(0, pilot.plane, pilot.arriving, school); }

// ---------- The evening goes from apricot to violet and back, once in nine minutes: two pictures of the sky and two of the land lie on each other.
function shade() {
  const e = still ? 0 : .5 - .5 * Math.cos(Math.max(0, pilot.now - 20) / 540 * 2 * Math.PI), k = Math.round(e * 60) / 60; if (k === evening && tone) return;
  evening = k; tone = tones(ink(name), k, place.view.horizon); written = ""; if (k && !skies[1].ready) paintSky(1);
  skies[1].style.opacity = k; lands[1].style.opacity = lands[1].ready ? k : 0;
  // Safari colours the areas behind its bars like the elements at the edges of the window, but only when they are new.
  const colours = [tone.top, foot[0] && `rgb(${foot[0].map((v, i) => Math.round(v + ((foot[1] || foot[0])[i] - v) * k)).join()})`];
  document.querySelectorAll(".edge").forEach((e, i) => { if (!colours[i]) return; const n = e.cloneNode(); n.style.background = colours[i]; e.replaceWith(n); }); if (colours[1]) document.documentElement.style.background = colours[1];
}
function paintSky(i) {
  const c = skies[i], w = Math.ceil(place.w), h = Math.ceil(place.view.horizon + 30), px = new ImageData(w, h); fit(c, w, h, 0, 1); c.ready = true;
  sunset(px.data, w, h, { horizon: place.view.horizon, high: place.h, glow: place.glow, hour: HOURS[i] }); ink(c).putImageData(px, 0, 0);
}
// The land is painted by two workers. Until it is there a coarser picture of the same moment lies over it, and then fades.
let crew = [], job = 0, learning = false; const foot = [];
function paintLand() {
  const v = place.view, y = top(v), w = place.w, h = place.h - y, k = Math.min(1000, w * dpr) / w, id = ++job, open = [0, 0];
  fit(rough, w, h, y, k); rough.style.transition = "none"; rough.style.opacity = 1; const px = new ImageData(rough.width, rough.height);
  paint(px.data, px.width, px.height, school.ground, { ...v, horizon: (v.horizon - y) * k, centre: v.centre * k, focal: v.focal * k, coarse: true }, between(evening)); ink(rough).putImageData(px, 0, 0);
  for (const c of lands) { fit(c, w, h, y, dpr); c.ready = false; } lands[1].style.opacity = 0;
  for (const c of crew) c.terminate(); const mine = crew = [0, 1].map(() => new Worker("worker.js", { type: "module" }));
  const view = { ...v, horizon: (v.horizon - y) * dpr, centre: v.centre * dpr, focal: v.focal * dpr }, sum = [[0, 0, 0], [0, 0, 0]];
  const ask = hour => mine.forEach((c, part) => c.postMessage({ id, hour, part, of: mine.length, w: lands[0].width, h: lands[0].height, ground: school.ground, view }));
  mine.later = () => { if (id === job && lands[0].ready && !learning && !mine.asked) { mine.asked = true; ask(1); } };
  for (const c of mine) c.onmessage = ({ data }) => {
    const hour = data.hour; if (data.id !== job) return;
    if (!data.end) { ink(lands[hour]).putImageData(new ImageData(data.strip, data.wide, data.h), data.x, 0); data.foot.forEach((v, i) => sum[hour][i] += v); return; }
    if (++open[hour] < mine.length) return;
    lands[hour].ready = true; foot[hour] = sum[hour]; if (hour) { for (const c of mine) c.terminate(); if (!skies[1].ready) paintSky(1); } else mine.later();
    if (hour || !evening) requestAnimationFrame(() => { rough.style.transition = "opacity .6s"; rough.style.opacity = 0; }); tone = null; shade();
  };
  ask(0);
}
// ---------- The hand. The sky shows the place under it at once, and the plane sets off to fly there.
let finger = null, down = 0, letGo = 0;
const point = e => pilot.hold(...touch(place.view, e.clientX, e.clientY));
picture.addEventListener("pointerdown", e => { if (still || e.button || finger !== null) return; clearTimeout(letGo); finger = e.pointerId; down = performance.now(); picture.setPointerCapture(finger); picture.classList.add("held"); point(e); });
picture.addEventListener("pointermove", e => { if (e.pointerId === finger) point(e); });
for (const n of ["pointerup", "pointercancel"]) picture.addEventListener(n, e => { if (e.pointerId !== finger) return; finger = null; picture.classList.remove("held"); clearTimeout(letGo); letGo = setTimeout(pilot.release, Math.max(250, 600 - performance.now() + down)); });
function step(dt) { pilot.step(dt); show.step(dt, pilot.paper(dt), pilot.arriving, school); }
// ---------- Pictures
function drawName() { // once it is finished it is painted only when the light has changed
  const now = show.set === 1 ? "done" : ""; if (now && now === written) return; written = now;
  const t = ink(name); t.setTransform(1, 0, 0, 1, 0, 0); t.clearRect(0, 0, name.width, name.height); t.setTransform(dpr, 0, 0, dpr, 0, 0); show.draw(t, place, tone);
}
function drawAir() {
  const t = ink(air), v = place.view, { trail, plane } = pilot, n = trail.length; t.setTransform(1, 0, 0, 1, 0, 0); t.clearRect(0, 0, air.width, air.height); t.setTransform(dpr, 0, 0, dpr, 0, 0);
  const at = p => project(v, p[0] / UNIT, p[1] / UNIT, p[2] / UNIT), line = trail.map(at); line.push(at(tail(plane, 2.5)));
  // The trail is one ribbon in sixteen layers of light, each begins a little nearer to the plane. So it fades without a single joint.
  const ribbon = line.map((p, i) => { const a = line[i - 1] || p, b = line[i + 1] || p, dx = b[0] - a[0], dy = b[1] - a[1], r = Math.max(.35, Math.min(1.1, p[2] * .0021)) / (Math.hypot(dx, dy) || 1); return [p[0] - dy * r, p[1] + dx * r, p[0] + dy * r, p[1] - dx * r]; });
  t.fillStyle = "#ffe9cf"; t.globalCompositeOperation = "lighter"; t.globalAlpha = .75 / 16;
  for (let k = 0; k < 16; k++) { const from = Math.round(n * ((k + .5) / 16) ** .625); t.beginPath(); for (let i = from; i <= n; i++) t.lineTo(ribbon[i][0], ribbon[i][1]); for (let i = n; i >= from; i--) t.lineTo(ribbon[i][2], ribbon[i][3]); t.fill(); }
  t.globalCompositeOperation = "source-over"; t.globalAlpha = 1; const f = (pilot.now + .6) % 1.25; draw(t, plane, at, v.eye.map(e => e * UNIT), place.w < 500 || place.h < 480 ? 2.6 : 2.5, !still && (f < .05 || (f > .16 && f < .21)));
}
// ---------- The live training
function learn() {
  const s = school; if (s.asked || still) return; s.asked = learning = true; let worker, end; const over = () => { clearTimeout(end); worker?.terminate(); s.done = true; learning = false; crew.later?.(); };
  try {
    worker = new Worker("worker.js", { type: "module" }); end = setTimeout(over, 9000); worker.onerror = over;
    worker.onmessage = ({ data }) => {
      if (data.w) { s.marks[data.mark] = data.w; return; }
      // The same seed gives the same name, so nothing jumps at the end. Should a device calculate differently, the stored result stays.
      const mine = s.marks.at(-1); s.off = mine.reduce((m, v, i) => Math.max(m, Math.abs(v - s.sheet.end[i])), 0); s.took = data.ms; s.learned = s.marks.length; if (s.off > 1e-3) s.marks = []; over();
    };
    worker.postMessage({ train: s.kind });
  } catch { over(); }
}
// ---------- Time
let clock = 0, rest = 0, frame = 0, late = 0;
function tick(t) {
  frame = requestAnimationFrame(tick);
  const busy = pilot.phase !== "home" || pilot.held || show.set < 1, gone = (t - clock) / 1000; if (gone < (busy ? .012 : .031)) return;
  clock = t; rest += Math.min(.1, gone); while (rest >= 1 / 60) { step(1 / 60); rest -= 1 / 60; }
  shade(); drawName(); drawAir();
  // A device that is late again and again gets a coarser picture, once.
  if (busy && gone < .2) { late = Math.max(0, late + (gone > .034 ? 1 : -.25)); if (late > 90 && sharp > 1) { sharp = 1; late = -1e9; resize(); } }
}
function run() { cancelAnimationFrame(frame); if (still || document.hidden) return; clock = performance.now(); frame = requestAnimationFrame(tick); }
document.addEventListener("visibilitychange", run);
quiet.addEventListener("change", () => { still = quiet.matches; if (still) { begin(true); tone = null; shade(); drawName(); drawAir(); } run(); });

resize(); learn(); run();
let wait = 0; const again = () => { clearTimeout(wait); wait = setTimeout(() => { if (picture.clientWidth !== place.w || picture.clientHeight !== place.h) resize(); }, 120); }; new ResizeObserver(again).observe(picture);
for (const c of [name, rough, air, ...skies, ...lands]) c.addEventListener("contextrestored", () => { clearTimeout(wait); wait = setTimeout(resize, 60); });
if (location.search === "?look") { const first = Math.round(performance.now()); window.look = { get s() { const { now, phase, plane, arriving } = pilot, { lost, set, shown } = show; return { now, phase, arriving, lost, set, shown, plane: { ...plane }, took: school.took, off: school.off, learned: school.learned, dpr, first, late, evening, ready: lands.map(c => c.ready), still }; }, jump(s) { for (let i = 0; i < s * 60; i++) step(1 / 60); }, evening(k) { pilot.now = 20 + 540 * Math.acos(1 - 2 * k) / 2 / Math.PI; } }; }
