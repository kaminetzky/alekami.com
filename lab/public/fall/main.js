import * as P from "./physics.js";
import { Renderer } from "./render.js";
import { LINES, GAZE, LENS, LIGHT } from "./story.js";
import { Drone } from "./sound.js";

const $ = (id) => document.getElementById(id);
let canvas = $("view"); const body = document.body;
const query = new URLSearchParams(location.search);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const END = P.FALL_S, rad = Math.PI / 180;

// ---- the fall ----
const S = { t: Math.min(END, Math.max(0, parseFloat(query.get("t")) || 0)), state: "loading", shown: 0, last: 0 };

// ---- where the eyes point ----
// Base frame: a = straight up (away from the hole), n = toward the gas axis, w = the third one.
const LAT = 15 * rad;                                  // how far above the plane of the gas the fall runs
const up = [Math.cos(LAT), 0, Math.sin(LAT)];
const north = [-Math.sin(LAT), 0, Math.cos(LAT)];
const east = [0, 1, 0];                                // north x up
let cam = new Float32Array(9), held = null, idle = 99, own = 0;
const spin = [0, 0], tilt = [0, 0], head = [0, 0];

const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const turn = (v, k, a) => { const c = Math.cos(a), s = Math.sin(a), d = (v[0] * k[0] + v[1] * k[1] + v[2] * k[2]) * (1 - c), x = cross(k, v);
  return [v[0] * c + x[0] * s + k[0] * d, v[1] * c + x[1] * s + k[1] * d, v[2] * c + x[2] * s + k[2] * d]; };

// smooth curve through [time, value] pairs
function curve(keys, t) {
  const n = keys.length;
  if (t <= keys[0][0]) return keys[0][1];
  if (t >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 0; while (t > keys[i + 1][0]) i++;
  const [t0, a] = keys[i], [t1, b] = keys[i + 1], h = t1 - t0, q = (t - t0) / h;
  const m = (j) => { if (j <= 0 || j >= n - 1) return 0; const l = (keys[j][1] - keys[j - 1][1]) / (keys[j][0] - keys[j - 1][0]), r = (keys[j + 1][1] - keys[j][1]) / (keys[j + 1][0] - keys[j][0]); return l * r <= 0 ? 0 : (2 * l * r) / (l + r); };
  const q2 = q * q, q3 = q2 * q;
  return (2 * q3 - 3 * q2 + 1) * a + (q3 - 2 * q2 + q) * h * m(i) + (3 * q2 - 2 * q3) * b + (q3 - q2) * h * m(i + 1);
}

function autoCam(t) {
  const step = calm ? GAZE.calm.filter((k) => k[0] <= t).pop() : null;
  const p = (calm ? step[1] : curve(GAZE.pitch, t)) * rad;
  const y = (calm ? step[2] : curve(GAZE.yaw, t) + 1.2 * Math.sin(t * 0.21)) * rad, r = (calm ? step[3] : curve(GAZE.roll, t) + 0.8 * Math.sin(t * 0.13 + 1)) * rad;
  let f = [0, 1, 2].map((i) => -up[i] * Math.cos(p) + north[i] * Math.sin(p));
  let u = [0, 1, 2].map((i) => north[i] * Math.cos(p) + up[i] * Math.sin(p));
  f = turn(f, u, y);
  u = turn(u, f, r);
  return [f, u];
}

const setCam = (f, u) => { const r = cross(f, u); cam.set([...r, ...u, ...f]); };
const camF = () => [cam[6], cam[7], cam[8]], camU = () => [cam[3], cam[4], cam[5]], camR = () => [cam[0], cam[1], cam[2]];

// turn the view by dx, dy radians about its own axes
function look(dx, dy) {
  let f = camF(), u = camU(), r = camR();
  f = turn(f, u, dx); r = turn(r, u, dx);
  f = turn(f, r, dy); u = turn(u, r, dy);
  f = norm(f); u = norm(cross(cross(f, u), f)); setCam(f, u);
}

function gaze(t, dt) {
  idle += dt;
  const free = held || idle < (t > 78 ? 2.5 : 7);         // near the end the view goes home sooner, so that nobody misses it
  own += ((free ? 1 : 0) - own) * (1 - Math.exp(-dt * (free ? 12 : 0.55)));
  if (!held) { const k = Math.exp(-dt * 3.2); if (Math.hypot(...spin) > 1e-4) { look(spin[0] * dt, spin[1] * dt); idle = Math.min(idle, 0.5); } spin[0] *= k; spin[1] *= k; }
  const [f, u] = autoCam(t);
  if (own < 0.002) { setCam(f, u); return; }
  if (free) return;
  const k = 1 - Math.exp((-dt * (1 - own)) * 1.6), cf = camF(), cu = camU();
  let nf = cf.map((x, i) => x + (f[i] - x) * k), nu = cu.map((x, i) => x + (u[i] - x) * k);
  if (Math.hypot(...nf) < 0.2) nf = cf.map((x, i) => x + (u[i] - x) * k);
  nf = norm(nf); nu = norm(cross(cross(nf, nu), nf)); setCam(nf, nu);
  if (Math.hypot(...nf.map((x, i) => x - f[i])) + Math.hypot(...nu.map((x, i) => x - u[i])) < 0.004) own = 0;
}

// ---- words and clocks ----
const line = $("line"), mine = $("mine"), far = $("far");
let current = -1, looked = false;
// sentences stay whole when the line has to break
const say = (s) => line.replaceChildren(...s.split(/(?<=\.) /).flatMap((x, i) => { const e = document.createElement("span"); e.textContent = x; return i ? [" ", e] : [e]; }));
function words(t) {
  let i = -1;
  for (let k = 0; k < LINES.length; k++) if (t >= LINES[k][0] && t < LINES[k][1] && !(LINES[k][3] && looked)) i = k;
  if (i === current) return;
  current = i;
  line.classList.remove("on");
  clearTimeout(words.timer);
  if (i >= 0) words.timer = setTimeout(() => { say(LINES[i][2]); boxes(); line.classList.add("on"); }, line.textContent ? 650 : 0);
}
const digits = (el, s) => { // fixed places, so nothing jitters
  const str = `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}.${Math.floor((s * 10) % 10)}`;
  if (el._s === str) return; el._s = str;
  while (el.children.length < str.length) el.append(document.createElement("i"));
  for (let k = 0; k < str.length; k++) if (el.children[k].textContent !== str[k]) { el.children[k].textContent = str[k]; el.children[k].className = /\d/.test(str[k]) ? "" : "p"; }
};

// ---- frame ----
let R, raf = 0, frames = 0;
const drone = new Drone();
const view = { cam: new Float32Array(9), up: new Float32Array(up), r: P.R0, now: 0, half: 1, boxes: [[0, 0, 1, 1], [0, 0, 1, 1], [0, 0, 1, 1]], exposure: 1, fade: 0, seed: 0, shift: 0 };

// tell the picture where the words are: a band along the bottom and the two upper corners
let top = 0;
function boxes() {
  const w = innerWidth, clocks = mine.parentNode.getBoundingClientRect().top, g = document.createRange(); g.selectNodeContents(line);
  top = line.textContent ? Math.min(clocks, g.getBoundingClientRect().top) : clocks;
  const h = $("home").firstElementChild.getBoundingClientRect(), s = ($("tilt").hidden ? $("sound") : $("tilt")).getBoundingClientRect();
  view.boxes[1] = [h.right / 2, h.bottom / 2, h.right / 2, h.bottom / 2];
  view.boxes[2] = [(s.left + 12 + w) / 2, h.bottom / 2, (w - s.left - 12) / 2, h.bottom / 2];
  band(1);
}
function band(k) {
  const b = view.boxes[0], y = b[1] - b[3], t = y + (top - y) * k, h = Math.max(1, innerHeight - t);
  view.boxes[0] = [innerWidth / 2, t + h / 2, innerWidth / 2, h / 2];
}

function size() {
  R.resize(innerWidth, innerHeight, devicePixelRatio || 1);
  boxes();
  if (S.state === "over") R.black(); else if (S.state !== "loading") render();
}

function lens(t) {
  // the wide lens is for looking up at the sky. Looking down at the hole it stays narrow.
  const f = view.cam, c = Math.max(0, Math.min(1, (f[6] * up[0] + f[7] * up[1] + f[8] * up[2] + 0.55) / 0.9)), wide = c * c * (3 - 2 * c);
  const near = Math.min(curve(LENS, t), 56) * rad, a = near + (curve(LENS, t) * rad - near) * wide;
  if (t < 72) return a;
  const ring = 2 * Math.atan(Math.tan(P.edgeAngle(P.radiusAt((END - Math.min(t, 88)) / P.TG)) / 2) / 0.86);
  const q = Math.min(1, (t - 72) / 9), k = q * q * (3 - 2 * q);
  return a + (ring - a) * k * wide;
}

function render() {
  const t = S.t, left = Math.max(END - t, 0.004) / P.TG;
  view.r = P.radiusAt(left);
  view.now = 1500 + t / P.TG;
  view.fade = S.shown;
  if (calm) { // no turning: look away for a moment, then look somewhere else
    let d = 9; for (const k of GAZE.calm) if (k[0]) d = Math.min(d, Math.abs(t - k[0]));
    view.fade *= Math.min(1, d / 0.9);
  }
  // tilting the phone turns the head a little further than wherever it already looks
  let f = camF(), u = camU();
  if (head[0] || head[1]) { f = turn(f, u, head[0]); const r = cross(f, u); f = turn(f, r, head[1]); u = turn(u, r, head[1]); }
  view.cam.set([...cross(f, u), ...u, ...f]);
  view.half = lens(t);
  view.exposure = Math.min(calm ? 1.6 : 9, curve(LIGHT, t));
  view.seed = calm ? 0 : (frames % 61) * 0.37;
  R.draw(view);
}

function frame(ms) {
  raf = requestAnimationFrame(frame);
  if (ms - S.last < 10.5) return;                      // on a 120 Hz screen every second picture is enough
  const dt = Math.min(0.5, Math.max(0, (ms - S.last) / 1000)); S.last = ms;
  frames++;
  S.t += S.freeze ? 0 : dt;
  if (S.t >= END) return finish();
  S.shown = Math.min(1, S.shown + dt / 1.3);
  gaze(S.t, dt);
  if (tilt[0] || tilt[1]) for (const i of [0, 1]) { tilt[i] *= Math.exp(-dt / 14); head[i] += (tilt[i] - head[i]) * (1 - Math.exp(-dt * 13)); } // a sensor trembles, a head does not
  render();
  words(S.t);
  digits(mine, S.t); digits(far, P.farClockS(view.r));
  drone.at(S.t, view.r);
  pace(dt * 1000);
}

// Keep the pace: draw fewer pixels when pictures are late, more again when there is room. The slowest
// picture of each window does not count, so one hiccup changes nothing. If fewer pixels do not help
// (a phone saving its battery shows thirty pictures a second whatever we do), the pixels come back.
const win = { n: 0, sum: 0, max: 0, good: 0, first: null, locked: false };
function pace(ms) {
  if (ms > 400) return;
  win.n++; win.sum += ms; win.max = Math.max(win.max, ms);
  if (win.sum < 1000 || win.n < 5) return;
  const m = (win.sum - win.max) / (win.n - 1), q = R.quality;
  win.n = win.sum = win.max = 0;
  if (win.locked) return;
  let to = q;
  if (m > 21.5) {
    win.good = 0;
    if (!win.first) win.first = { m, q };
    if (q > 0.36) to = Math.max(0.35, q * Math.max(0.6, Math.min(0.88, Math.sqrt(16 / m))));
    else { win.locked = true; if (m > win.first.m * 0.85) to = win.first.q * 0.8; }
  } else if (m < 17.6 && q < 1 && ++win.good > 6) { win.good = 0; if (win.first) win.locked = true; to = Math.min(1, q * 1.15); }
  if (to !== q) { R.quality = to; R.makeTargets(); }
}

function run() { if (raf || document.hidden || S.state !== "falling") return; S.last = performance.now(); raf = requestAnimationFrame(frame); }
function stop() { cancelAnimationFrame(raf); raf = 0; }

function finish() {
  stop(); S.state = "over"; S.t = END;
  R.black(); drone.cut();
  digits(mine, END); digits(far, P.farClockS(1e-9));
  current = -1; clearTimeout(words.timer); line.classList.remove("on"); line.textContent = "";
  body.className = "over";
  S.later = setTimeout(() => body.classList.add("said"), 1600);
  S.later2 = setTimeout(() => body.classList.add("still"), 5200);
  S.later3 = setTimeout(() => body.classList.add("again"), 8000);
}

function again() {
  clearTimeout(S.later); clearTimeout(S.later2); clearTimeout(S.later3);
  body.className = "falling"; line.textContent = "";
  S.t = 0; S.shown = 0; S.state = "falling"; own = 0; idle = 99; spin[0] = spin[1] = 0; current = -1;
  drone.restart(); canvas.focus({ preventScroll: true }); run();
}

// ---- hands ----
const perPx = () => (2 * Math.tan(view.half / 2)) / (0.5 * Math.min(innerWidth, innerHeight)) * 0.9;
function hands() {
canvas.addEventListener("pointerdown", (e) => {
  if (held || S.state !== "falling") return;
  held = { id: e.pointerId, x: e.clientX, y: e.clientY, ms: e.timeStamp }; spin[0] = spin[1] = 0; idle = 0;
  canvas.setPointerCapture(e.pointerId); body.classList.add("holding");
});
canvas.addEventListener("pointermove", (e) => {
  if (!held || e.pointerId !== held.id) return;
  const k = perPx(), dx = (e.clientX - held.x) * k, dy = (e.clientY - held.y) * k, dt = Math.max(0.004, (e.timeStamp - held.ms) / 1000);
  look(dx, dy); idle = 0; own = 1;
  spin[0] += (dx / dt - spin[0]) * 0.35; spin[1] += (dy / dt - spin[1]) * 0.35;
  held.x = e.clientX; held.y = e.clientY; held.ms = e.timeStamp;
  looked = true;
});
const letGo = (e) => { if (!held || e.pointerId !== held.id) return; if (e.timeStamp - held.ms > 90 || calm) spin[0] = spin[1] = 0; held = null; body.classList.remove("holding"); };
canvas.addEventListener("pointerup", letGo); canvas.addEventListener("pointercancel", letGo);
}
hands();

addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const a = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
  if (a && S.state === "falling") { e.preventDefault(); own = 1; idle = 0; spin[0] = a[0] * 0.9; spin[1] = a[1] * 0.9; looked = true; }
  if (e.key === "s" || e.key === "S") $("sound").click();
});
$("again").addEventListener("click", again);
$("send").addEventListener("click", async () => { // phones have a sheet for this, computers get the link
  const b = $("send"), url = location.origin + location.pathname;
  try {
    if (navigator.share && matchMedia("(pointer: coarse)").matches) return await navigator.share({ title: "Fall", url });
    await navigator.clipboard.writeText(url); b.textContent = "Link copied";
  } catch (e) { if (e.name === "AbortError") return; b.textContent = url.replace(/^https?:\/\//, ""); }
  setTimeout(() => { b.textContent = "Send it to someone"; }, 4000);
});
$("sound").addEventListener("click", () => {
  const on = drone.toggle(); $("sound").setAttribute("aria-pressed", on); $("sound").firstElementChild.textContent = on ? "Sound on" : "Sound";
});
document.addEventListener("visibilitychange", () => { if (document.hidden) { stop(); drone.sleep(); } else { drone.wake(); run(); } });
addEventListener("resize", () => { if (R) size(); });

// ---- tilt ----
let before = null;
function tilted(e) {
  if (e.alpha === null || S.state !== "falling") return;
  const [a, b, g] = [e.alpha * rad, e.beta * rad, e.gamma * rad], [ca, sa, cb, sb, cg, sg] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(g), Math.sin(g)];
  const m = [ca * cg - sa * sb * sg, -cb * sa, ca * sg + cg * sa * sb, cg * sa + ca * sb * sg, ca * cb, sa * sg - ca * cg * sb, -cb * sg, sb, cb * cg];
  if (before) { // small turn since the last reading, about the phone's own axes
    const d = (i, j) => before[i] * m[j] + before[3 + i] * m[3 + j] + before[6 + i] * m[6 + j];
    const wx = (d(2, 1) - d(1, 2)) / 2, wy = (d(0, 2) - d(2, 0)) / 2, q = ((screen.orientation && screen.orientation.angle) || 0) * rad;
    if (Math.abs(wx) + Math.abs(wy) < 0.5) {
      tilt[0] = Math.max(-1.3, Math.min(1.3, tilt[0] + wx * Math.sin(q) + wy * Math.cos(q)));
      tilt[1] = Math.max(-1.3, Math.min(1.3, tilt[1] + wx * Math.cos(q) - wy * Math.sin(q)));
      if (Math.hypot(...tilt) > 0.35) looked = true;
    }
  }
  before = m;
}
if (window.DeviceOrientationEvent && !calm && matchMedia("(pointer: coarse)").matches) {
  if (DeviceOrientationEvent.requestPermission) { // iPhone asks first, and only after a tap
    const b = $("tilt"); b.hidden = false;
    b.addEventListener("click", async () => { try { if ((await DeviceOrientationEvent.requestPermission()) === "granted") addEventListener("deviceorientation", tilted); } catch {} b.hidden = true; });
  } else addEventListener("deviceorientation", tilted);
}

// ---- begin ----
(async () => {
  const wait = setTimeout(() => { say("Working out the light."); line.classList.add("on"); }, 1200);
  try {
    if (query.has("plain")) throw new Error("asked for the plain version");
    R = new Renderer(canvas);
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); stop(); });
    canvas.addEventListener("webglcontextrestored", async () => { R = new Renderer(canvas); await R.ready(); size(); run(); });
    await R.ready();
  } catch (e) {
    console.info("Drawing the simple version:", e.message);
    const { Plain } = await import("./plain.js");
    const c = canvas.cloneNode(); canvas.replaceWith(c); canvas = c; hands(); R = new Plain(c);
    LINES.splice(LINES.findIndex((l) => l[2].includes("gas")), 1);
    document.querySelector(".note").textContent = "The hole here does not spin. Without WebGL2 there is no gas either, only the stars, placed as calculated.";
  }
  clearTimeout(wait); line.classList.remove("on");
  S.state = "ready"; gaze(S.t, 0);
  if (R.probe) R.quality = 0.4;
  size(); if (R.probe) R.probe(view);
  S.shown = 0.12;
  S.state = "falling"; body.className = "falling"; run();
  digits(mine, S.t); digits(far, 0); boxes();
  if (document.fonts) document.fonts.ready.then(boxes);
})();

globalThis.fall = { S, say, boxes, view, look, get R() { return R; }, hold() { idle = 0; own = 1; }, aim(p, y = 0, r = 0) { own = 1; idle = -1e9; const s = calm; let q = p * rad;
  let f = [0, 1, 2].map((i) => -up[i] * Math.cos(q) + north[i] * Math.sin(q)), u = [0, 1, 2].map((i) => north[i] * Math.cos(q) + up[i] * Math.sin(q)); f = turn(f, u, y * rad); u = turn(u, f, r * rad); setCam(f, u); } };
