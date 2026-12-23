// The flight from first touch to replay: input, states, words, and what is drawn when.
import { Flight, Hand, lostControl, edge, DT, START, BASE, FLOOR } from "./sim.js";
import { World } from "./world.js";
import { layout, paintPanel, drawAttitude, cover } from "./panel.js";
import { Sound } from "./sound.js";

const $ = (id) => document.getElementById(id);
const DEG = 180 / Math.PI;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const small = matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 700;

const FAR = 5200; // metres to the face of the cloud bank
const IN_CLOUD = 9; // seconds from the first touch until there is only grey
const WIDTH2 = 60; // seconds of cloud on the second flight
const LONGEST = 480; // the longest anybody lasted in the study; past it the cloud ends

const view = $("view"), body = document.body, sound = new Sound();
let world, W = 0, H = 0, dpr = 1, scale = 1, L, over = 0, inset = { l: 0, r: 0, t: 0, b: 0 };
let state = "loading", flight, helper = null, auto = false, round = 1;
let since = 0; // seconds in the present state
let clock = 0, enter = null, lost = null, why = null, entryHeight = START, broke = null, exit = null;
let hold = null; // second flight: a hand keeps the turn going until the visitor takes over
let front = FAR, near = 0, deep = 0, flown = 0, gap = 0;
let worst = 0, idle = 0, seed = (Math.random() * 1e9) | 0;
let dirty = true;
let rush = 0, jolt = 0, jolt0 = 1, shownJolt = 0; // shreds of cloud flying past; bumps in the seat

// ---------------------------------------------------------------- recording

const REC = 14, RATE = 20;
let rec = new Float32Array(REC * 4000), nRec = 0, recT = 0;
function record() {
  if ((nRec + 1) * REC > rec.length) { const b = new Float32Array(rec.length * 2); b.set(rec); rec = b; }
  const f = flight;
  rec.set([f.t, f.q0, f.q1, f.q2, f.q3, f.gx, f.gy, f.gz, f.x, f.y, -f.z, f.V, f.feltHeading, f.pitch], nRec * REC);
  nRec++;
}

// ---------------------------------------------------------------- hands

const stick = { x: 0, y: 0, on: false, x0: 0, y0: 0, kx: 0, ky: 0, tx: 0, ty: 0 };
const keys = new Set();
const curve = (v) => Math.sign(v) * Math.abs(v) ** 1.25;

function touched() {
  idle = 0;
  if (state === "ready") start();
  else if (hold !== null && state === "fly") { hold = null; helper = null; enter = clock; entryHeight = flight.height; clearTimeout(sayTimer); sayTimer = setTimeout(() => say(null), 4500); }
  else if (auto && (state === "fly" || state === "still")) { toReady(); start(); }
}
view.addEventListener("pointerdown", (e) => {
  if (e.button) return;
  demo(false);
  view.setPointerCapture(e.pointerId);
  sound.wake();
  if (state !== "ready" && state !== "fly" && !(auto && state === "still")) return;
  stick.on = true; stick.id = e.pointerId; stick.x0 = e.clientX; stick.y0 = e.clientY; stick.x = stick.y = 0;
  view.classList.add("dragging");
  const h = $("hand"); h.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; h.lastElementChild.style.transform = ""; h.classList.add("on");
});
view.addEventListener("pointermove", (e) => {
  if (!stick.on || e.pointerId !== stick.id) return;
  const R = clamp(Math.min(W, H) * 0.32, 90, 210);
  const dx = clamp((e.clientX - stick.x0) / R, -1, 1), dy = clamp((e.clientY - stick.y0) / R, -1, 1);
  if (state !== "fly" || auto || hold !== null) { if (Math.hypot(dx, dy) * R < 5) return; touched(); }
  stick.x = curve(dx); stick.y = curve(dy);
  $("hand").lastElementChild.style.transform = `translate(${dx * R}px,${dy * R}px)`;
});
const drop = (e) => { if (e.pointerId !== stick.id) return; stick.on = false; stick.x = stick.y = 0; view.classList.remove("dragging"); $("hand").classList.remove("on"); };
view.addEventListener("pointerup", drop); view.addEventListener("pointercancel", drop);
for (const n of ["touchend", "click", "keydown"]) addEventListener(n, () => { if (state !== "loading" && (state !== "ready" || n !== "keydown")) sound.wake(); }, { passive: true });
view.addEventListener("contextmenu", (e) => e.preventDefault());

const ARROWS = { ArrowLeft: "l", ArrowRight: "r", ArrowUp: "u", ArrowDown: "d", a: "l", d: "r", w: "u", s: "d" };
addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || $("notes").open) return;
  const k = ARROWS[e.key] || ARROWS[e.key.toLowerCase()];
  if (k && (state === "ready" || state === "fly" || state === "still")) { demo(false); if (state !== "fly" || auto || hold !== null) touched(); keys.add(k); sound.wake(); e.preventDefault(); }
  if (e.key.toLowerCase() === "m") $("sound").click();
});
addEventListener("keyup", (e) => { const k = ARROWS[e.key] || ARROWS[e.key.toLowerCase()]; if (k) keys.delete(k); });
addEventListener("blur", () => keys.clear());

// Tilting the phone, if asked for.
let tilt = null, tiltZero = null;
function onTilt(e) {
  if (e.beta === null) return;
  const a = (screen.orientation?.angle ?? window.orientation ?? 0) * 1;
  let roll = e.gamma, pitch = e.beta;
  if (a === 90) { roll = e.beta; pitch = -e.gamma; } else if (a === 270 || a === -90) { roll = -e.beta; pitch = e.gamma; }
  if (!tiltZero || tiltZero.a !== a) tiltZero = { a, roll, pitch };
  tilt = [clamp((roll - tiltZero.roll) / 24, -1, 1), clamp((pitch - tiltZero.pitch) / 24, -1, 1)];
  if ((state === "ready" || hold !== null) && Math.abs(tilt[0]) > 0.35) touched();
}
if (small && "DeviceOrientationEvent" in window) $("tilt").hidden = false;
$("tilt").onclick = async () => {
  const b = $("tilt");
  if (tilt || b.getAttribute("aria-pressed") === "true") { removeEventListener("deviceorientation", onTilt); tilt = tiltZero = null; b.setAttribute("aria-pressed", "false"); b.lastElementChild.textContent = "off"; return; }
  try { if (DeviceOrientationEvent.requestPermission && (await DeviceOrientationEvent.requestPermission()) !== "granted") return; } catch { return; }
  tiltZero = null; addEventListener("deviceorientation", onTilt); b.setAttribute("aria-pressed", "true"); b.lastElementChild.textContent = "on";
};

function steer(dt) {
  const kx = (keys.has("r") ? 1 : 0) - (keys.has("l") ? 1 : 0), ky = (keys.has("d") ? 1 : 0) - (keys.has("u") ? 1 : 0);
  const k = 1 - Math.exp(-dt / 0.16);
  stick.kx += (kx * 0.6 - stick.kx) * k; stick.ky += (ky * 0.6 - stick.ky) * k;
  flight.stickX = clamp(stick.x + stick.kx + (tilt ? tilt[0] : 0), -1, 1);
  flight.stickY = clamp(stick.y + stick.ky + (tilt ? tilt[1] * 0.8 : 0), -1, 1);
}

// ---------------------------------------------------------------- states

function set(s) { state = s; since = 0; body.dataset.state = s; dirty = true; }
let sayTimer;
function say(a, b, hold) {
  clearTimeout(sayTimer);
  if (a === null) { $("say").classList.add("gone"); return; }
  const put = () => { $("say1").textContent = a; $("say2").textContent = b || ""; $("say").classList.remove("gone"); };
  put();
  if (hold) sayTimer = setTimeout(() => $("say").classList.add("gone"), hold * 1000);
}
const HINT = matchMedia("(pointer: coarse)").matches ? "Drag anywhere to steer. Down lifts the nose." : "Drag anywhere, or use the arrow keys. Down lifts the nose.";

// Before anybody touches it, a hand shows how: the ring is where it took hold, the dot is where it pulls.
let demoOn = false, demoT = 0;
function demo(on) {
  if (demoOn === on) return;
  demoOn = on; const h = $("hand"); h.classList.toggle("on", on);
  if (!on) h.lastElementChild.style.transform = "";
}
function demoBank(dt) { // the bank the hand asks for: right, level, left, level
  demoT += dt;
  if (calm.matches || demoT < 1.6 || stick.on) { demo(false); return 0; }
  demo(true);
  const t = (demoT - 1.6) % 9;
  return (t < 2 ? 1 : t < 4.5 ? 0 : t < 6.5 ? -1 : 0) * 0.17;
}
function demoShow() {
  if (!demoOn) return;
  const h = $("hand"), R = clamp(Math.min(W, H) * 0.32, 90, 210) * 0.8, y = mix(horizonY(), H - L.h - over, 0.6);
  h.style.transform = `translate(${W / 2}px,${y}px)`;
  h.lastElementChild.style.transform = `translate(${(flight.sx * R).toFixed(1)}px,${(flight.sy * R).toFixed(1)}px)`;
}

function fresh(opts) {
  flight = new Flight({ seed: seed++, ...opts });
  nRec = 0; recT = 0; clock = 0; enter = lost = why = broke = exit = null; worst = 0; entryHeight = START; flown = 0; rush = 0; jolt = 0; jolt0 = 1; demoT = 0;
}
function toReady() {
  fresh({ turbulence: 0.55 }); round = 1; auto = false; helper = new Hand("true");
  front = FAR; near = deep = 0; idle = 0; hold = null;
  show("cockpit"); $("lid").classList.remove("off");
  say("Keep the wings level.", HINT); $("tag").classList.add("on");
  sound.level(0);
  set("ready");
}
function start() {
  // Same airplane, same place in the sky; the visitor has it now.
  const f = flight; f.turbulence = 1; clock = 0; nRec = 0; recT = 0; enter = lost = why = broke = exit = null; worst = 0;
  f.t = 0; f.feltHeading = f.heading; round = 1;
  helper = auto ? new Hand("felt", seed) : null;
  if (!auto) sound.level(0.62, 0.8);
  demo(false); say("Keep the wings level.", "Cloud ahead. Stay level as long as you can.", 5);
  set("fly");
}
function startSecond() {
  // Already in cloud, already turning for a while: a turn the body has stopped noticing.
  const side = Math.random() < 0.5 ? -1 : 1;
  fresh({ bank: (side * 25) / DEG, turbulence: 1, eye: 0, h: START });
  round = 2; auto = false; hold = (side * 25) / DEG; idle = 0; helper = new Hand("true"); near = deep = 1; front = 1e6;
  tiltZero = null;
  wash(() => {
    show("cockpit"); $("tag").classList.add("on");
    say("One instrument is uncovered. Obey it.", `Your body says level. You are turning ${side < 0 ? "left" : "right"}.`);
    setTimeout(() => $("lid").classList.add("off"), 700);
    sound.level(0.62, 0.8); set("fly");
  });
}
function wash(fn) {
  const w = $("wash"); w.classList.add("on"); set("wash");
  setTimeout(() => { fn(); dirty = true; setTimeout(() => w.classList.remove("on"), 60); }, 720);
}
function show(which) {
  body.dataset.view = which;
  $("after").hidden = which !== "after";
}

function finish(out) {
  exit = out;
  sound.level(0, out === null ? 0.05 : 0.5); // before the ground: silence, at once
  stick.on = false; stick.x = stick.y = 0; keys.clear(); $("hand").classList.remove("on"); view.classList.remove("dragging");
  set("still");
}

// ---------------------------------------------------------------- one step of flight

let acc = 0;
function advance(dt) {
  if (state === "ready") {
    const ask = demoBank(dt);
    acc = Math.min(acc + dt, 0.1);
    while (acc >= DT) {
      helper.steer(flight, ask);
      flight.stickX = clamp(flight.stickX - flight.heading * 0.5, -0.4, 0.4);
      flight.stickY = clamp(flight.stickY + (START - flight.height) * 0.006, -0.3, 0.3);
      flight.step(); acc -= DT; flown += flight.u * DT; bump();
    }
    idle += dt;
    if (idle > 45 && !document.hidden) { auto = true; start(); }
    return;
  }
  if (state !== "fly") return;
  if (hold !== null && (idle += dt) > 60) { wash(toReady); return; }
  acc = Math.min(acc + dt, 0.1);
  while (acc >= DT && state === "fly") {
    acc -= DT;
    if (helper) helper.steer(flight, hold || 0, hold === null ? 0 : (START - flight.height) * 0.0006); else steer(DT);
    clock += DT;
    if (round === 1) {
      const t = clock;
      near = smooth(3.6, IN_CLOUD, t); deep = smooth(IN_CLOUD - 1.6, IN_CLOUD + 1, t);
      front = mix(FAR, -900, smooth(0, IN_CLOUD - 0.5, t) ** 1.2);
      flight.eye = 1 - smooth(IN_CLOUD - 3, IN_CLOUD, t); flight.turbulence = edge(t);
      rush = smooth(5.0, 7.2, t) * (1 - smooth(8.4, 11, t));
      if (enter === null && t >= IN_CLOUD) { enter = t; entryHeight = flight.height; }
    } else flight.eye = 0;
    const inside = enter === null ? 0 : clock - enter;
    const width = round === 1 ? LONGEST : WIDTH2;
    if (inside > width && broke === null) { if (exit === null) exit = inside; near = 1 - smooth(0, 5, inside - width); deep = 1 - smooth(0, 2.5, inside - width); }
    else if (enter !== null) deep = Math.min(round === 1 ? smooth(IN_CLOUD - 1.6, IN_CLOUD + 1, clock) : 1, smooth(BASE + 14, BASE + 66, flight.height));
    if (inside > width - 0.5) rush = 0.8 * smooth(width - 0.5, width + 0.6, inside) * (1 - smooth(width + 1.5, width + 4, inside));
    else if (inside > 3) rush = smooth(BASE + 100, BASE + 66, flight.height) * (1 - smooth(BASE + 46, BASE + 10, flight.height));
    flight.step(); flown += flight.u * DT; bump();
    recT -= DT; if (recT <= 0) { record(); recT += 1 / RATE; }
    if (enter !== null && exit === null) {
      if (Math.abs(flight.bank) < 0.14) worst = Math.max(worst, Math.abs(flight.feltBank));
      if (lost === null) { why = lostControl(flight, entryHeight); if (why) lost = clock - enter; }
    }
    if (broke === null && enter !== null && exit === null && flight.height < BASE - 6) broke = clock;
    // Stillness, well before the ground.
    const sink = flight._lastH === undefined ? 0 : (flight._lastH - flight.height) / DT; flight._lastH = flight.height;
    if (flight.height < FLOOR + Math.max(0, sink) * 0.7) { if (lost === null && enter !== null) { lost = clock - enter; why = "height"; } record(); finish(null); }
    else if (broke !== null && clock - broke > 9) { if (lost === null) { lost = broke - enter; why = "height"; } record(); finish(null); }
    else if (exit !== null && inside > width + 7) { record(); finish(exit); }
  }
}

// The seat: only changes of load are shown, never the steady pull of a turn, which would be a clue the eye should not get.
function bump() {
  jolt0 += ((flight.load - jolt0) * DT) / 0.3;
  jolt += ((flight.load - jolt0 - jolt) * DT) / 0.045;
}
function seat() {
  const px = calm.matches ? 0 : clamp(-jolt * (L.wide ? 28 : 46), -8, 8);
  if (Math.abs(px - shownJolt) < 0.06) return;
  shownJolt = px;
  for (const e of [$("panel"), $("ai"), $("lid"), document.querySelector("h1")]) e.style.translate = `0 ${px.toFixed(2)}px`;
}

// ---------------------------------------------------------------- cameras

function basis(q0, q1, q2, q3) {
  return {
    f: [1 - 2 * (q2 * q2 + q3 * q3), 2 * (q1 * q2 + q0 * q3), -2 * (q1 * q3 - q0 * q2)],
    r: [2 * (q1 * q2 - q0 * q3), 1 - 2 * (q1 * q1 + q3 * q3), -2 * (q2 * q3 + q0 * q1)],
    u: [-2 * (q1 * q3 + q0 * q2), -2 * (q2 * q3 - q0 * q1), 1 - 2 * (q1 * q1 + q2 * q2)],
  };
}
function fromEuler(phi, th, psi) {
  const c1 = Math.cos(phi / 2), s1 = Math.sin(phi / 2), c2 = Math.cos(th / 2), s2 = Math.sin(th / 2), c3 = Math.cos(psi / 2), s3 = Math.sin(psi / 2);
  return basis(c1 * c2 * c3 + s1 * s2 * s3, s1 * c2 * c3 - c1 * s2 * s3, c1 * s2 * c3 + s1 * c2 * s3, c1 * c2 * s3 - s1 * s2 * c3);
}
let camK = 1; // buffer pixels for each CSS pixel
function cockpitCam() {
  const f = flight, b = basis(f.q0, f.q1, f.q2, f.q3), c = Math.cos(f.thetaTrim), s = Math.sin(f.thetaTrim);
  const F = [0, 1, 2].map((i) => c * b.f[i] - s * b.u[i]), U = [0, 1, 2].map((i) => c * b.u[i] + s * b.f[i]);
  const w = view.width, h = view.height;
  return { p: [f.x, f.y, f.height], f: F, r: b.r, u: U, foc: 0.72 * Math.max(w, h * 0.92), cx: w / 2, cy: h - horizonY() * camK, vp: [0, 0, w, h] };
}
const horizonY = () => (H - L.h) * (L.wide ? 0.52 : 0.56) + inset.t * 0.3;

function bodyLine(cam) {
  const f = flight, c = Math.cos(f.thetaTrim), s = Math.sin(f.thetaTrim);
  const gf = c * f.gx + s * f.gz, gr = f.gy, gd = Math.max(0.15, c * f.gz - s * f.gx);
  // Points ahead that the body calls level: Y = (gf + X gr) / gd.
  const a = Math.atan2(gr, gd);
  let y0 = (gf / gd) * cam.foc;
  const lim = horizonY() * camK; y0 = clamp(y0, -(H - L.h) * 0.36 * camK, lim * 0.86);
  const half = Math.min(W * 0.40, Math.max(470, W * 0.26)) * camK;
  const cx = cam.cx, cy = cam.cy + y0, ca = Math.cos(a), sa = Math.sin(a);
  const x0 = cx - ca * half, yy0 = cy - sa * half, x1 = cx + ca * half, y1 = cy + sa * half;
  world.line(cam, x0, yy0, x1, y1, (small ? 2.3 : clamp(W / 560, 2.5, 4)) * camK, 0.92, camK);
  const tag = $("tag");
  const tw = tagW || (tagW = tag.offsetWidth);
  const at = half / camK - tw - 6, lift = 7;
  const tx = cx / camK + ca * at + sa * lift, ty = H - (cy / camK + sa * at - ca * lift);
  tag.style.transform = `translate(${tx.toFixed(1)}px,${ty.toFixed(1)}px) rotate(${(-a * DEG).toFixed(2)}deg)`;
}
let tagW = 0;

// ---------------------------------------------------------------- replay

const re = { grow: 0, slide: false, small: 0, full: 0, t: 0, t0: 0, t1: 1, play: false, u: 0, half: [], heads: null, D: 40, sketch: 1 };
const row = (i, k) => rec[i * REC + k];
function prepare() {
  re.t0 = Math.max(0, (enter || 0) - 2.5); re.t1 = row(nRec - 1, 0);
  // Chase heading: follows each airplane until control goes, then stands still and lets it circle.
  const n = nRec, stop = lost === null ? 1e9 : (enter || 0) + lost;
  re.feltPos = new Float32Array(n * 3); re.az = new Float32Array(n); re.azF = new Float32Array(n); re.bank = new Float32Array(n); re.head = new Float32Array(n);
  let h = 0, prev = 0, sm = 0, x = 0, y = 0, z = 0, hf = 0, first = true, az = 0;
  for (let i = 0; i < n; i++) {
    const [q0, q1, q2, q3] = [row(i, 1), row(i, 2), row(i, 3), row(i, 4)];
    const psi = Math.atan2(2 * (q0 * q3 + q1 * q2), 1 - 2 * (q2 * q2 + q3 * q3));
    if (first) { h = prev = sm = az = psi; x = row(0, 8); y = row(0, 9); z = row(0, 10); }
    let d = psi - prev; prev = psi; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
    h += d; re.head[i] = h;
    re.bank[i] = Math.atan2(2 * (q0 * q1 + q2 * q3), 1 - 2 * (q1 * q1 + q2 * q2));
    const t = row(i, 0);
    if (!first) {
      const dt = t - row(i - 1, 0); hf = row(i, 12) - row(0, 12) + re.head[0];
      const gp = Math.asin(clamp(-row(i, 5), -1, 1)) - flight.thetaTrim;
      x += Math.cos(hf) * 55 * dt; y += Math.sin(hf) * 55 * dt; z = Math.max(60, z + 55 * Math.sin(gp) * dt * 0.6);
    } else hf = h;
    re.feltPos.set([x, y, z], i * 3);
    if (t < stop) az = h - 0.0;
    sm = first ? az : sm + (az - sm) * 0.03;
    re.az[i] = sm; re.azF[i] = hf;
    first = false;
  }
  // How far back the camera has to go to hold the last part of the flight.
  const from = Math.max(0, n - Math.round(RATE * TRAIL));
  let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9];
  for (let i = from; i < n; i++) for (let k = 0; k < 3; k++) { const v = row(i, 8 + k); a[k] = Math.min(a[k], v); b[k] = Math.max(b[k], v); }
  re.mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  re.size = clamp(Math.hypot(b[0] - a[0], b[1] - a[1], (b[2] - a[2]) * 1.3) * 0.5, 160, 900);
  // Time map for playing: quickly through the calm part, slowly at the end.
  const span = re.t1 - re.t0; re.slow = Math.min(span * 0.55, 34); re.len = [Math.min(7, 2 + (span - re.slow) * 0.09), 9.5];
  drawGraph();
}
const TRAIL = 42;
function playTime(u) { // seconds of playing to flight time
  const [a, b] = re.len, cut = re.t1 - re.slow;
  if (u < a) return mix(re.t0, cut, u / a);
  const v = clamp((u - a) / b, 0, 1);
  return mix(cut, re.t1, v);
}
function sample(t) {
  const i = clamp((t - row(0, 0)) * RATE, 0, nRec - 1.001), a = Math.floor(i), f = i - a, b = Math.min(nRec - 1, a + 1);
  const g = (k) => mix(row(a, k), row(b, k), f);
  let s = 0; for (let k = 1; k < 5; k++) s += row(a, k) * row(b, k);
  s = s < 0 ? -1 : 1;
  const q = [1, 2, 3, 4].map((k) => row(a, k) * (1 - f) + row(b, k) * f * s), n = Math.hypot(...q) || 1;
  const l = (A, w = 1, o = 0) => mix(A[a * w + o], A[b * w + o], f);
  const gx = g(5), gy = g(6), gz = g(7);
  return {
    i: a, f, q: q.map((v) => v / n), pos: [g(8), g(9), g(10)], V: g(11), bank: l(re.bank), pitch: g(13), az: l(re.az), azF: l(re.azF),
    feltPos: [l(re.feltPos, 3, 0), l(re.feltPos, 3, 1), l(re.feltPos, 3, 2)], feltBank: Math.atan2(gy, gz), feltPitch: Math.asin(clamp(-gx, -1, 1)),
  };
}
function lookFrom(target, az, el, D, vp, shift) {
  const f = [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), -Math.sin(el)];
  const r = [-Math.sin(az), Math.cos(az), 0], u = [Math.sin(el) * Math.cos(az), Math.sin(el) * Math.sin(az), Math.cos(el)];
  const p = [0, 1, 2].map((k) => target[k] - f[k] * D); p[2] = Math.max(p[2], 14);
  return { p, f, r, u, foc: 1.25 * Math.min(vp[2], vp[3] * 1.25), cx: vp[2] / 2, cy: vp[3] * (0.5 + shift), vp };
}
// Keep the airplane inside its half of the picture, whatever the camera would rather look at.
function keepIn(c, pos, span) {
  const d = [0, 1, 2].map((k) => pos[k] - c.p[k]), dot = (v) => d[0] * v[0] + d[1] * v[1] + d[2] * v[2];
  const z = Math.max(1, dot(c.f)), m = (span * c.foc) / z + 8, x = (c.foc * dot(c.r)) / z, y = (c.foc * dot(c.u)) / z;
  const hx = Math.max(c.vp[2] * 0.06, c.vp[2] / 2 - m), up = Math.max(c.vp[3] * 0.04, c.vp[3] * 0.80 - c.cy - m * 0.7), dn = Math.max(c.vp[3] * 0.04, c.cy - m * 0.7);
  const ox = ((x - clamp(x, -hx, hx)) * z) / c.foc, oy = ((y - clamp(y, -dn, up)) * z) / c.foc;
  c.p = [0, 1, 2].map((k) => c.p[k] + c.r[k] * ox + c.u[k] * oy); c.p[2] = Math.max(c.p[2], 14);
}
function halves() {
  const band = $("band").offsetHeight, top = H - band, w = view.width, g = Math.max(1, Math.round(camK * 1.5));
  const y = Math.round(band * camK), h = view.height - y;
  re.row = W > top * 1.05;
  if (re.row) { const a = Math.round(w / 2) - g; return [[0, y, a, h], [w - a, y, a, h]]; }
  const a = Math.round(h / 2) - g; return [[0, y + h - a, w, a], [0, y, w, a]];
}
function trail(s, which, camera, scale, D0) {
  const D = world.ribData, step = 2, max = Math.floor((TRAIL * RATE) / step);
  let n = 0;
  const put = (pos, rw, age) => {
    for (const side of [-1, 1]) { const o = n * 16 + (side < 0 ? 0 : 8); D[o] = pos[0]; D[o + 1] = pos[1]; D[o + 2] = pos[2]; D[o + 3] = age; D[o + 4] = rw[0]; D[o + 5] = rw[1]; D[o + 6] = rw[2]; D[o + 7] = side; }
    n++;
  };
  const dir = (i) => {
    if (!which) { const q = basis(row(i, 1), row(i, 2), row(i, 3), row(i, 4)); return q.r; }
    return fromEuler(Math.atan2(row(i, 6), row(i, 7)), 0, re.azF[i]).r;
  };
  const A = which ? fromEuler(s.feltBank, s.feltPitch, s.azF) : basis(...s.q), at = which ? s.feltPos : s.pos;
  put([0, 1, 2].map((k) => at[k] - A.f[k] * 4.4 * scale), A.r, 0);
  for (let k = 0; k < max; k++) {
    const i = (s.i - (s.i % step)) - k * step; if (i < 0) break;
    if (Math.hypot(...[0, 1, 2].map((c) => at[c] - (which ? re.feltPos[i * 3 + c] : row(i, 8 + c)))) < 5.5 * scale && k < 60) continue;
    const pos = which ? [re.feltPos[i * 3], re.feltPos[i * 3 + 1], re.feltPos[i * 3 + 2]] : [row(i, 8), row(i, 9), row(i, 10)];
    put(pos, dir(i), (k + 1) / max);
  }
  if (!which) {
    const z = []; for (let i = 0; i < n * 2; i++) { z.push(D[i * 8 + 2], D[i * 8 + 4], D[i * 8 + 5], D[i * 8 + 6]); D[i * 8 + 2] = 1.5; const h = Math.hypot(D[i * 8 + 4], D[i * 8 + 5]) || 1; D[i * 8 + 4] /= h; D[i * 8 + 5] /= h; D[i * 8 + 6] = 0; }
    world.ribbon(camera, n, 0.9 * scale, 0, D0 * 0.8, 1);
    for (let i = 0; i < n * 2; i++) { D[i * 8 + 2] = z[i * 4]; D[i * 8 + 4] = z[i * 4 + 1]; D[i * 8 + 5] = z[i * 4 + 2]; D[i * 8 + 6] = z[i * 4 + 3]; }
  }
  world.ribbon(camera, n, 2.7 * scale, which, D0);
}
function drawReplay(t) {
  const s = sample(t), vp = halves();
  const end = lost === null ? re.t1 - 6 : Math.max((enter || 0) + lost - 6, re.t1 - 26);
  const out = smooth(end, re.t1 - 1, t);
  const D = mix(re.row ? 22 : 20, re.size * (re.row ? 2.7 : 2.5), out ** 2.2), sc = Math.max(1, (D / (re.row ? 23 : 19)) ** 0.85);
  const el = mix(0.17, 0.27, out), look = mix(0.42, 0.55, out);
  world.begin(time); world.gloom = 0; world.expo = 1;
  for (const felt of [1, 0]) {
    const pos = felt ? s.feltPos : s.pos, az = (felt ? s.azF : s.az) + look;
    const hold = out ** 1.6 * 0.85;
    const target = felt ? [0, 1, 2].map((k) => pos[k] - (k < 2 ? [Math.cos(s.azF), Math.sin(s.azF)][k] * D * 0.12 : 0)) : [0, 1, 2].map((k) => mix(pos[k], re.mid[k], hold));
    const v = vp[felt ? 0 : 1], cam = lookFrom(target, az, el, D, v, felt ? mix(0.02, -0.06, out) : mix(0.02, 0, out));
    keepIn(cam, pos, 5.6 * sc);
    const R = felt ? fromEuler(s.feltBank, s.feltPitch, s.azF) : basis(...s.q);
    world.land(cam, felt);
    trail(s, felt, cam, sc, D);
    world.plane(cam, [...R.f, ...R.r, ...R.u], pos, sc, felt, felt ? 0 : 1 - Math.exp(-D / 30000), camK);
  }
  world.gl.disable(world.gl.SCISSOR_TEST);
  // Words beside the picture.
  $("capFelt").lastElementChild.textContent = words(s.feltBank, s.feltPitch - flight.thetaTrim);
  $("capFlew").lastElementChild.textContent = words(s.bank, s.pitch - flight.thetaTrim);
  const inside = t - (enter || 0);
  const shown = Math.max(0, Math.min(inside, lost ?? exit ?? inside));
  $("num").textContent = Math.floor(shown + 1e-3); $("unit").textContent = Math.floor(shown + 1e-3) === 1 ? "second" : "seconds";
  const u = (t - re.t0) / (re.t1 - re.t0);
  $("knob").style.left = (u * 100).toFixed(3) + "%"; $("slide").value = Math.round(u * 1000);
  $("slide").setAttribute("aria-valuetext", `${Math.max(0, inside).toFixed(0)} seconds in cloud. You felt: ${words(s.feltBank, s.feltPitch - flight.thetaTrim)}. You flew: ${words(s.bank, s.pitch - flight.thetaTrim)}.`);
}
function words(b, p) {
  const B = Math.round(Math.abs(b) * DEG), P = Math.round(Math.abs(p) * DEG);
  const a = B < 3 ? "Wings level" : `Banked ${B}° ${b < 0 ? "left" : "right"}`;
  return P < 4 ? a : `${a}, nose ${P}° ${p < 0 ? "down" : "up"}`;
}
function drawGraph() {
  const w = 1000, h = 100, span = re.t1 - re.t0, all = Array.from({ length: 200 }, (_, k) => sample(re.t0 + (span * k) / 199)).flatMap((s) => [s.bank * DEG, s.feltBank * DEG]);
  const lo = Math.min(-9, ...all), hi = Math.max(9, ...all), y = (b) => 96 - ((clamp(b * DEG, lo, hi) - lo) / (hi - lo)) * 92, zero = y(0).toFixed(1);
  let a = "", b = "";
  const n = 420;
  for (let k = 0; k <= n; k++) {
    const t = re.t0 + (span * k) / n, s = sample(t), x = ((k / n) * w).toFixed(1);
    a += `${k ? "L" : "M"}${x} ${y(s.bank).toFixed(1)}`; b += `${k ? "L" : "M"}${x} ${y(s.feltBank).toFixed(1)}`;
  }
  $("graph").setAttribute("viewBox", `0 0 ${w} ${h}`);
  $("gz").setAttribute("d", `M0 ${zero}H${w}`); $("gtrue").setAttribute("d", a); $("gfelt").setAttribute("d", b); $("gfill").setAttribute("d", a + `L${w} ${zero}L0 ${zero}Z`);
  const lab = $("glabel");
  if (lost !== null) {
    const u = ((enter || 0) + lost - re.t0) / span;
    $("gloss").setAttribute("d", `M${(u * w).toFixed(1)} 0V${h}`); lab.hidden = false; lab.style.left = (u * 100).toFixed(2) + "%";
    $("gy").hidden = true;
    // Where there is most room between the two lines.
    const wide = clamp((lab.offsetWidth + 12) / ($("graph").clientWidth || 800), 0.03, 0.4), ys = [0, 0.25, 0.5, 0.75, 1].flatMap((k) => { const s0 = sample((enter || 0) + lost + (u > 0.5 ? -1 : 1) * span * wide * k); return [y(s0.bank), y(s0.feltBank)]; }), pick = [12, 24, 36, 48, 60, 72, 86].sort((p, q) => Math.min(...ys.map((v) => Math.abs(v - q))) - Math.min(...ys.map((v) => Math.abs(v - p))))[0];
    lab.style.top = `calc(${pick}% - 0.75em)`; lab.style.transform = u > 0.5 ? "translateX(calc(-100% - 7px))" : "translateX(7px)";
  } else { $("gloss").setAttribute("d", ""); lab.hidden = true; }
}

function toReplay() {
  prepare();
  const n = Math.floor(lost ?? exit), secs = n === 1 ? "second" : "seconds";
  const again = $("again"), same = $("same");
  // Share of the time in cloud, up to the loss of control, with the felt wings within 5 degrees of level.
  let lev = 0, all = 0; for (let i = 0; i < nRec; i++) { const t = row(i, 0) - (enter || 0); if (t < 0 || t > (lost ?? exit)) continue; all++; if (Math.abs(Math.atan2(row(i, 6), row(i, 7))) * DEG < 5) lev++; }
  const pct = Math.floor((100 * lev) / Math.max(1, all));
  const st = "In 1954 the University of Illinois tested 20 people without instrument training in a real airplane, unable to see out. All 20 ended in a dangerous attitude, after 178 seconds on average.";
  if (round === 1) {
    $("what").textContent = auto ? "Nobody was flying. A simple rule kept the pencil line level."
      : lost === null ? "You kept control for as long as anybody in the study did."
      : `in cloud before you lost control. ${pct > 99 ? "You felt level the whole time." : `For ${pct}% of that time you felt level.`}`;
    $("study").textContent = st; $("model").hidden = false;
    again.textContent = auto ? "Fly it yourself" : "Fly again with one instrument"; same.textContent = "Fly again by feel"; same.hidden = auto;
  } else {
    const w = Math.round(worst * DEG);
    $("what").textContent = lost === null ? `through the cloud and out the other side. Your body was wrong by up to ${w}°, and you flew level anyway.` : `in cloud before you lost control. The instrument was right the whole time.${w > 4 ? ` Your body was wrong by up to ${w}°.` : ""}`;
    $("model").hidden = true; $("study").textContent = "The 20 people in the study then had a few hours of training on their instruments. They passed 59 of 60 trials.";
    again.textContent = lost === null ? "Fly again by feel" : "Try the instrument again"; same.textContent = "Start over"; same.hidden = lost === null;
  }
  $("share").hidden = auto; $("share").textContent = "Share my time";
  re.share = round === 1 ? `I kept a small airplane under control in cloud for ${n} ${secs}, by feel. In a 1954 study the average was 178. Your turn:` : `I flew through the cloud on one instrument while my body insisted it was wrong. Your turn:`;
  $("tag").classList.remove("on"); say(null);
  show("after");
  drawGraph(); // again, now that the label has a width
  place();
  re.u = 0; re.play = !calm.matches; re.t = re.play ? re.t0 : re.t1;
  re.slide = false; re.grow = re.play ? 0 : 1; place();
  $("band").classList.toggle("playing", re.play);
  $("num").textContent = "0";
  set("replay");
}
$("again").onclick = () => { if (auto || (round === 2 && lost === null)) wash(() => { toReady(); }); else startSecond(); };
$("same").onclick = () => wash(() => toReady());
$("share").onclick = async () => {
  const url = location.href.split(/[?#]/)[0], text = re.share;
  try { if (navigator.share && small) { await navigator.share({ text, url }); return; } await navigator.clipboard.writeText(`${text} ${url}`); $("share").textContent = "Copied"; } catch { /* closed by the visitor */ }
};
const slide = $("slide");
slide.addEventListener("input", () => { re.play = false; $("band").classList.remove("playing"); re.t = mix(re.t0, re.t1, slide.value / 1000); idle = 0; dirty = true; });
for (const n of ["pointerup", "pointercancel", "change"]) slide.addEventListener(n, () => { re.slide = false; });
slide.addEventListener("pointerdown", () => { re.slide = true; re.play = false; $("band").classList.remove("playing"); });

function place() {
  if (body.dataset.view !== "after") return;
  const band = $("band"), min = H < 480 ? 0.42 : W < 720 ? 0.38 : 0.30;
  band.style.height = "auto"; const need = band.scrollHeight; re.full = Math.round(clamp(Math.max(need, H * min), 0, Math.max(H * 0.62, Math.min(need, H - 150))));
  // While it plays, only the graph and the seconds; the words get their room afterwards.
  const box = band.getBoundingClientRect(), sc = $("score").getBoundingClientRect(), foot = parseFloat(getComputedStyle(band).paddingBottom);
  re.small = Math.min(re.full, Math.round(sc.bottom - box.top + foot * 0.8));
  spread();
}
function spread() {
  const band = $("band"), g = re.grow * re.grow * (3 - 2 * re.grow); band.style.height = mix(re.small, re.full, g).toFixed(1) + "px";
  const top = H - band.offsetHeight, m = clamp(W * 0.034, 20, 52), row = W > top * 1.05;
  const a = $("capFelt").style, b = $("capFlew").style, t = clamp(H * 0.044, 14, 44) + inset.t;
  a.left = m + inset.l + "px"; a.top = t + "px";
  b.left = (row ? W / 2 + m : m) + "px"; b.top = (row ? t : top / 2 + 14) + "px";
  dirty = true;
}

// ---------------------------------------------------------------- the rest of the page

$("sound").onclick = () => { const on = sound.toggle(); $("sound").setAttribute("aria-pressed", on); $("sound").lastElementChild.textContent = on ? "on" : "off"; };
document.querySelectorAll(".about").forEach((b) => (b.onclick = () => { $("notes").showModal(); $("notes").scrollTop = 0; keys.clear(); const w = sound.want; if (w) { sound.level(0, 0.2); $("notes").addEventListener("close", () => { if (state === "fly") sound.level(w, 0.4); }, { once: true }); } }));
$("notes").addEventListener("click", (e) => { if (e.target === $("notes")) $("notes").close(); });
$("spread").innerHTML = "<b>Not your fault.</b> A simple rule that does nothing except hold the pencil line level flew this 400 times. It always lost control, after 52 to 257 seconds. The same rule on the attitude indicator never did.";

let paintedKey = "";
function resize() {
  const cs = getComputedStyle(document.documentElement);
  const probe = resize.p || (resize.p = document.body.appendChild(Object.assign(document.createElement("div"), { style: "position:fixed;visibility:hidden;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)" })));
  const ps = getComputedStyle(probe); inset = { t: parseFloat(ps.paddingTop) || 0, r: parseFloat(ps.paddingRight) || 0, b: parseFloat(ps.paddingBottom) || 0, l: parseFloat(ps.paddingLeft) || 0 };
  W = view.clientWidth || innerWidth; H = view.clientHeight || innerHeight;
  dpr = Math.min(devicePixelRatio || 1, 2);
  const area = W * H, cap = Math.min(dpr, Math.sqrt((small ? 1.5e6 : 3.3e6) / area));
  camK = Math.max(0.5, cap * scale);
  const w = Math.round(W * camK), h = Math.round(H * camK);
  if (view.width !== w || view.height !== h) { view.width = w; view.height = h; }
  camK = w / W;
  L = layout(W, H, inset);
  const key = [W, H, dpr, inset.b].join();
  if (key !== paintedKey) {
    paintedKey = key;
    over = paintPanel($("panel"), W, L, dpr);
    const d = L.ai.d, ai = $("ai"), lid = $("lid");
    for (const e of [ai, lid]) { e.style.left = L.ai.x - d / 2 + "px"; e.style.top = L.ai.y + over - d / 2 + "px"; }
    lid.width = lid.height = Math.round(d * dpr); lid.style.width = lid.style.height = d + "px";
    const c = lid.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0); cover(c, d / 2, d / 2, d / 2, L.aiIndex);
    tagW = 0;
  }
  place();
  dirty = true;
}
addEventListener("resize", resize);
new ResizeObserver(resize).observe(view);

// Frame times: lower the resolution when they are slow. If that does not help, something else
// limits the rate (a phone saving power shows 30 frames whatever we do), so put it back.
let slowCount = 0, trial = null, settled = false;
function pace(ms) {
  if (state === "still" || document.hidden || ms > 200) return;
  if (settled) return;
  pace.avg = pace.avg ? pace.avg * 0.96 + ms * 0.04 : ms;
  if (trial && ++trial.n > 80) {
    if (pace.avg > trial.was * 0.94 && pace.avg < 40) { scale = trial.scale; settled = true; resize(); }
    trial = null; slowCount = 0;
  }
  if (ms > 21) slowCount++; else slowCount = Math.max(0, slowCount - 0.5);
  if (!trial && slowCount > 40 && scale > 0.5) { trial = { n: 0, was: pace.avg, scale }; scale *= 0.8; slowCount = 0; resize(); }
}

let time = 0, last = 0;
function drawFlight() {
  const cam = cockpitCam();
  const under = enter === null || exit !== null ? 0 : smooth(BASE + 40, BASE - 30, flight.height);
  world.begin(time); world.gloom = enter !== null && exit === null ? 1 : 0; world.rush = rush;
  // The lit edge of the cloud is brighter than anything before it; under the cloud it is a duller day.
  world.expo = 1 + (round === 1 && state === "fly" ? 0.13 * smooth(4.6, 6.9, clock) * (1 - smooth(7.2, 9.6, clock)) : 0) - 0.09 * under;
  if (deep < 0.998) world.land(cam);
  const nx = 0.62, ny = 0.785;
  world.cloud(cam, [flight.x + nx * front, flight.y + ny * front], near, deep, flown * (calm.matches ? 0.25 : 1), small ? 0.42 : 0.4);
  bodyLine(cam);
  world.gl.disable(world.gl.SCISSOR_TEST);
  if (round === 2) drawAttitude($("ai"), L.ai.d, dpr, flight.bank, flight.pitch - flight.thetaTrim);
}
function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden) { last = now; return; }
  const ms = now - last; last = now;
  const dt = clamp(ms / 1000, 0, 0.1);
  if (state === "ready" || state === "fly" || state === "replay") pace(ms);
  time += dt; since += dt;
  if (state === "loading") return;
  if (state === "ready" || state === "fly") {
    if ($("notes").open) return;
    advance(dt);
    if (state === "fly") sound.fly(flight.V, flight.rpm, rush);
    seat(); demoShow();
    drawFlight();
  } else if (state === "still") {
    // Hold. Nothing moves.
    if (dirty) { drawFlight(); dirty = false; }
    if (since > (exit === null ? 2.6 : 1.6)) wash(toReplay);
  } else if (state === "replay") {
    if (re.play) {
      if (since > 0.7) re.u += dt;
      re.t = playTime(re.u); dirty = true;
      if (re.u >= re.len[0] + re.len[1]) { re.play = false; $("band").classList.remove("playing"); }
    } else if (auto) { idle += dt; if (idle > 70) { idle = 0; wash(toReady); } }
    const to = re.play || re.slide ? 0 : 1;
    if (re.grow !== to && !(re.slide && re.grow > 0)) { re.grow = calm.matches ? to : clamp(re.grow + (to ? dt : -dt) / 0.9, 0, 1); spread(); dirty = true; }
    if (dirty) { drawReplay(re.t); dirty = false; }
  } else if (state === "wash" && dirty) {
    dirty = false; if (body.dataset.view === "after") drawReplay(re.t); else drawFlight();
  }
}
document.addEventListener("visibilitychange", () => { sound.hide(document.hidden); keys.clear(); last = performance.now(); acc = 0; dirty = true; });

async function boot() {
  try { world = new World(view, { small }); } catch { $("fail").hidden = false; $("cockpit").hidden = true; $("say").hidden = $("tag").hidden = true; return; }
  view.addEventListener("webglcontextlost", (e) => { e.preventDefault(); set("loading"); sound.level(0); });
  view.addEventListener("webglcontextrestored", () => location.reload());
  $("say2").textContent = HINT;
  resize();
  const t0 = performance.now();
  while (!world.compiled() && performance.now() - t0 < 15000) await new Promise((r) => setTimeout(r, 30));
  await new Promise((r) => setTimeout(r, 0));
  world.finish();
  toReady();
  document.fonts?.ready.then(() => { tagW = 0; });
  requestAnimationFrame((n) => { last = n; frame(n); });
}
boot();

// For tests: run the flight ahead without waiting, by a hand that follows "felt", "true" or nothing.
window.level = {
  get state() { return state; }, get info() { return { state, clock, rush, jolt, grow: re.grow, enter, lost, why, broke, exit, scale, camK, h: flight?.height, bank: flight?.bank * DEG, pitch: flight?.pitch * DEG, felt: flight?.feltBank * DEG, V: flight?.V, worst: worst * DEG }; },
  seed(s) { seed = s; toReady(); },
  second() { startSecond(); }, idle(s) { idle = s; },
  skip(seconds, how) {
    if (state === "ready" || hold !== null) touched();
    const h = helper; helper = how ? new Hand(how, 3) : h;
    for (let i = 0; i < seconds * 20 && state === "fly" && !(how === "felt" && broke !== null && clock - broke > (window.level.after ?? 99)); i++) { acc = 0; advance(0.05); }
    helper = h; acc = 0; dirty = true; return window.level.info;
  },
  replayAt(u) { re.play = false; $("band").classList.remove("playing"); re.t = mix(re.t0, re.t1, u); dirty = true; },
};
