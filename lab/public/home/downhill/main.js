import { N } from "./net.js";
import { heights, paint, HOURS } from "./land.js";
import { strips, tones, loosened, weightsAt } from "./sky.js";
import { UNIT, draw } from "./flight.js";
import { hire } from "./pilot.js";
import { arrange, top, project, touch } from "./view.js";
import { STORED } from "./stored.js";

const $ = id => document.getElementById(id), picture = $("picture"), sky = $("sky"), land = $("land"), dusk = $("dusk"), air = $("air");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const ink = c => c.getContext("2d"), smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- The window
let place, dpr, school, tone, evening = 0, sharp = 2;
const schools = {};        // what is known about each arrangement of the name: the sheet, the land, the marks of the live training
function enrol(kind) {
  return schools[kind] ||= { kind, ...STORED[kind], marks: [], turn: place.turn, ground: heights(STORED[kind].rings, place.turn) };
}
function fit(c, w, h, y = 0) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); c.style.width = w + "px"; c.style.height = h + "px"; c.style.top = y + "px"; }
function resize() {
  const w = picture.clientWidth, h = picture.clientHeight; if (!w || !h) return;
  place = arrange(w, h); dpr = Math.min(sharp, devicePixelRatio || 1, Math.sqrt(5.2e6 / (w * h)));
  const other = !school || school.kind !== place.kind; school = enrol(place.kind);
  fit(sky, w, Math.ceil(place.view.horizon + 30)); fit(air, w, h);
  tone = null; if (other && pilot) begin(true); paintLand(); evening = -1; shade(); drawSky(); drawAir();
}
// ---------- The land is painted twice, for two hours of the evening, by a worker, strip by strip. Until the first one is there a coarse one stands in.
let painter, job = 0;
function paintLand() {
  const v = place.view, y = top(v), w = place.w, h = place.h - y, k = Math.min(1, 420 / w), cw = Math.round(w * k), ch = Math.round(h * k), id = ++job;
  const px = new ImageData(cw, ch); paint(px.data, cw, ch, school.ground, { ...v, horizon: (v.horizon - y) * k, centre: v.centre * k, focal: v.focal * k, coarse: true }, HOURS[0]);
  const c = document.createElement("canvas"); c.width = cw; c.height = ch; ink(c).putImageData(px, 0, 0);
  fit(land, w, h, y); fit(dusk, w, h, y); ink(land).imageSmoothingQuality = "high"; ink(land).drawImage(c, 0, 0, land.width, land.height);
  painter?.terminate(); painter = new Worker("worker.js", { type: "module" });
  const next = [0, 1].map(() => { const c = document.createElement("canvas"); c.width = land.width; c.height = land.height; return c; });
  painter.onmessage = ({ data }) => {
    if (data.id !== job) return;
    ink(next[data.hour]).putImageData(new ImageData(data.strip, data.wide, data.h), data.x, 0);
    if (!data.last) return;
    const c = data.hour ? dusk : land, t = ink(c); t.clearRect(0, 0, c.width, c.height); t.drawImage(next[data.hour], 0, 0); next[data.hour].width = 0;
    if (data.hour) { painter.terminate(); painter = null; dusk.style.visibility = "visible"; }
  };
  dusk.style.visibility = "hidden";
  for (const hour of [0, 1]) painter.postMessage({ paint: { id, hour, w: land.width, h: land.height, turn: school.turn, rings: school.rings, view: { ...v, horizon: (v.horizon - y) * dpr, centre: v.centre * dpr, focal: v.focal * dpr } } });
}
// The evening goes from apricot to violet and back, once in nine minutes.
function shade() {
  const e = still ? 0 : .5 - .5 * Math.cos(Math.max(0, pilot.now - 20) / 540 * 2 * Math.PI), k = Math.round(e * 60) / 60;
  if (k === evening && tone) return; evening = k; dusk.style.opacity = k; tone = tones(ink(sky), k, place.view.horizon);
  const e1 = document.querySelector(".edge"), e2 = e1.cloneNode(); e2.style.background = tone.top; e1.replaceWith(e2);
}
// ---------- The plane is a point on the sheet of weights: where it is decides what the sky shows.
let pilot;
const begin = settled => { const old = pilot; pilot = hire({ ground: school.ground, relief: place.view.relief, turn: school.turn, xy: school.sheet.xy }); if (old) pilot.now = old.now; settled ? pilot.settle() : pilot.arrive(); };
// ---------- Pictures
const w = new Float32Array(N); let lost = 0, bend = 0;
function drawSky() {
  const t = ink(sky); t.setTransform(dpr, 0, 0, dpr, 0, 0); t.fillStyle = tone.sky; t.fillRect(0, 0, place.w, place.view.horizon + 30);
  const open = pilot.phase === "arrive" ? smooth(.7, 2.6, pilot.now) ** 1.5 : 1; bend = pilot.phase === "arrive" ? 1 : bend * .985;
  if (school.marks.length) school.gain = Math.min(1, (school.gain || 0) + .03);
  lost = weightsAt(w, pilot.plane, school, bend * (school.gain || 0), still ? 0 : open); strips(t, w, place.name, tone, loosened(lost));
}
function drawAir() {
  const t = ink(air), v = place.view; t.setTransform(1, 0, 0, 1, 0, 0); t.clearRect(0, 0, air.width, air.height); const { trail, plane } = pilot;
  t.setTransform(dpr, 0, 0, dpr, 0, 0); const at = p => project(v, p[0] / UNIT, p[1] / UNIT, p[2] / UNIT);
  t.lineCap = "butt"; t.strokeStyle = "#ffe9cf"; let last = null; const n = trail.length;
  for (let i = 0; i <= n; i++) { const s = at(i < n ? trail[i] : [plane.x, plane.y, plane.z]); if (last) { t.globalAlpha = .75 * (i / n) ** 1.6; t.lineWidth = Math.max(.7, Math.min(2.2, s[2] * .0042)); t.beginPath(); t.moveTo(last[0], last[1]); t.lineTo(s[0], s[1]); t.stroke(); } last = s; }
  if (pilot.held) { // the course to the place under the hand
    const h = pilot.held, a = at([h.x, .22 * UNIT, h.z]), l = Math.hypot(a[0] - last[0], a[1] - last[1]) || 1; t.lineWidth = 1.5; t.globalAlpha = .5; t.beginPath(); t.arc(a[0], a[1], 7, 0, 7); t.stroke();
    if (l > 60) { const x = (a[0] - last[0]) / l, y = (a[1] - last[1]) / l; t.globalAlpha = .28; t.lineWidth = 1; t.beginPath(); t.moveTo(last[0] + x * 45, last[1] + y * 45); t.lineTo(a[0] - x * 7, a[1] - y * 7); t.stroke(); }
  }
  t.globalAlpha = 1; const size = place.w < 500 || place.h < 480 ? 2.6 : 2.5, f = (pilot.now + .6) % 1.25;
  draw(t, plane, at, v.eye.map(e => e * UNIT), size, f < .05 || (f > .16 && f < .21));
}
// ---------- The live training
function learn(kind) {
  const s = enrol(kind); if (s.asked || still) return; s.asked = true;
  try {
    const worker = new Worker("worker.js", { type: "module" }), end = setTimeout(() => worker.terminate(), 12000);
    worker.onmessage = ({ data }) => {
      if (data.w) { s.marks[data.mark] = data.w; return; }
      clearTimeout(end); worker.terminate();
      // The same seed gives the same name, so nothing jumps here. Should a device calculate differently, the stored result stays.
      let off = 0; for (let i = 0; i < N; i++) off = Math.max(off, Math.abs(data.sheet.end[i] - s.sheet.end[i]));
      s.took = data.ms; s.off = off; if (off < 1e-3) s.sheet = data.sheet; else s.marks = [];
    };
    worker.onerror = () => clearTimeout(end);
    worker.postMessage({ train: kind });
  } catch { /* the stored result is there */ }
}
// ---------- The hand
const point = e => { const [x, z] = touch(place.view, e.clientX, e.clientY); pilot.hold(Math.max(-2.3, Math.min(2.3, x)), Math.max(-.7, Math.min(2.9, z))); };
let letGo = 0;
picture.addEventListener("pointerdown", e => { if (still || e.button) return; clearTimeout(letGo); picture.setPointerCapture(e.pointerId); picture.classList.add("held"); point(e); });
picture.addEventListener("pointermove", e => { if (picture.classList.contains("held")) point(e); });
for (const n of ["pointerup", "pointercancel"]) picture.addEventListener(n, () => { if (!pilot.held) return; picture.classList.remove("held"); clearTimeout(letGo); letGo = setTimeout(pilot.release, 700); });

// ---------- Time
let clock = 0, rest = 0, frame = 0, late = 0, drawn = 0;
function tick(t) {
  frame = requestAnimationFrame(tick);
  const busy = pilot.phase !== "home" || pilot.held, gone = (t - clock) / 1000; if (gone < (busy ? .012 : .031)) return;
  clock = t; rest += Math.min(.1, gone); while (rest >= 1 / 60) { pilot.step(1 / 60); rest -= 1 / 60; }
  shade(); if (busy || !(drawn % 3)) drawSky(); drawAir(); drawn++;
  if (busy && gone > .034 && gone < .2) { if (++late > 90 && sharp > 1) { sharp = 1; late = -1e9; resize(); } }
}
const run = () => { cancelAnimationFrame(frame); if (still || document.hidden) return; clock = performance.now(); frame = requestAnimationFrame(tick); };
document.addEventListener("visibilitychange", run);

place = arrange(picture.clientWidth, picture.clientHeight); school = enrol(place.kind); begin(still); resize(); window.flying = Math.round(performance.now());
if (still && document.fonts) document.fonts.ready.then(drawSky);
learn(place.kind); run();
let wait = 0; new ResizeObserver(() => { clearTimeout(wait); wait = setTimeout(() => { if (picture.clientWidth !== place.w || picture.clientHeight !== place.h) resize(); }, 120); }).observe(picture);
if (location.search === "?look") window.look = { get s() { const { now, phase, plane } = pilot; return { now, phase, plane: { ...plane }, lost, took: school.took, off: school.off, marks: school.marks.length, dpr, first: window.flying }; }, jump(s) { for (let i = 0; i < s * 60; i++) pilot.step(1 / 60); }, evening(k) { pilot.now = 20 + 540 * Math.acos(1 - 2 * k) / 2 / Math.PI; } };
