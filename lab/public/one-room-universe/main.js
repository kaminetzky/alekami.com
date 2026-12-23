import { HX, HZ, LX, LZ, DOOR, SIDE } from "./space.js";
import { NU, LEAVES, MAXPL, DOTS, DOT0 } from "./shaders.js";
import { Gpu } from "./gpu.js";
import { drawArt, fonts } from "./art.js";
import { You, angle, EYE } from "./you.js";
import { Plane } from "./plane.js";
import { Sound } from "./sound.js";

const $ = (s) => document.querySelector(s), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), PI = Math.PI;
const cv = $("#view"), say = $("#say"), hintEl = $("#hint"), bThrow = $("#throw"), bSound = $("#sound"), bHow = $("#how"), how = $("#about");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const coarse = matchMedia("(pointer: coarse)");
const Q = new URLSearchParams(location.search);

const you = new You(), sound = new Sound();
const planes = Array.from({ length: 5 }, () => new Plane()), held = new Plane();
let gpu, running = false, W = 1, H = 1, tanH = .6, scale = 1, cap = 1;

// ---------- words
let sayT = 0, sayQ = [];
function tell(text, secs = 5, wait = 0) { sayQ.push({ text, secs, wait }); }
function words(dt) {
  if (sayT > 0) { sayT -= dt; if (sayT <= 0) { say.classList.remove("on"); sayT = -.55; } return; }
  if (sayT < 0) { sayT = Math.min(0, sayT + dt); return; }
  const q = sayQ[0]; if (!q) return; if ((q.wait -= dt) > 0) return;
  sayQ.shift(); say.textContent = q.text; snug(); say.classList.add("on"); sayT = q.secs;
}
function snug() { say.style.width = ""; const r = document.createRange(); r.selectNodeContents(say); const s = getComputedStyle(say); say.style.width = Math.ceil(r.getBoundingClientRect().width + parseFloat(s.paddingLeft) + parseFloat(s.paddingRight) + 1) + "px"; } // no wide empty box round two short lines
let hintNow = "";
function hint(t) { if (t === hintNow) return; hintNow = t; if (t) hintEl.textContent = t; hintEl.classList.toggle("on", !!t); }

// ---------- what has happened so far
const did = { threw: 0, hit: 0, looked: 0, walked: 0, side: 0, up: 0, down: 0, end: 0, lookSum: 0, walkSum: 0 };
let upWait = 0, clock = 0, idle = 0, sinceHit = 0, sinceSide = 0;

// ---------- throwing
const hello = { t: 0 }; // a wave on arrival, until the pointer takes over
let throwT = -1, thrown = false, reload = 0;
const canThrow = () => throwT < 0 && reload <= 0 && you.pocket < .1;
function throwPlane() { if (!canThrow()) return; throwT = 0; thrown = false; hint(""); }
function handRoom(o, up) { // a point near the right hand, in room coordinates
  const h = you.hr, c = Math.cos(you.body), s = Math.sin(you.body), x = c * h[0] - s * h[2], z = s * h[0] + c * h[2];
  o[0] = you.p[0] + x; o[1] = h[1] + you.bob + up; o[2] = you.p[2] + z * you.s; return o;
}
function arms(dt) {
  if (throwT >= 0) {
    throwT += dt; const t = throwT;
    you.pull = t < .22 ? Math.sin(t / .22 * PI / 2) : t < .34 ? 1 - (t - .22) / .12 * 1.45 : Math.min(0, -.45 + (t - .34) * .9);
    if (t > .30 && !thrown) {
      thrown = true; did.threw++; const p = planes.find((x) => !x.on) || planes.filter((x) => x.mode !== "fly").sort((a, b) => b.t - a.t)[0] || planes[0];
      p.launch(handRoom([0, 0, 0], .06), you.s, you.yaw, clamp(you.pitch, -.9, .9), you); p.p[0] = clamp(p.p[0], -HX + .01, HX - .01); p.p[2] = clamp(p.p[2], -HZ + .01, HZ - .01); p.lastDot = 0; wipe(); sound.whoosh();
    }
    if (t > .9) { throwT = -1; you.pull = 0; reload = planes.some((p) => p.on && p.mode === "fly" && p.good) ? 5.2 : 2.4; }
  } else if (reload > 0) reload -= dt;
  const want = (throwT > .62 || reload > .7) ? 1 : 0; you.pocket += (want - you.pocket) * (1 - Math.exp(-dt * 6));
  held.on = !(thrown && throwT >= 0) && reload <= .75;
  bThrow.classList.toggle("empty", !canThrow());
}

// ---------- the dotted line behind a plane, and the stars when it hits
const trail = [], stars = [];
function draw(p) { if (p.mode !== "fly") return; if (p.far - (p.lastDot || 0) < .22 && p.far > p.lastDot) return; p.lastDot = p.far; trail.push({ p: p.p.slice(), t: 0, end: 1e9, r: 0 }); if (trail.length > DOTS - 10) trail.shift(); }
function wipe(after = 0) { trail.forEach((d, i) => { if (d.end > 1e8) d.end = d.t + after + i * .035; }); } // from the oldest on
function dots(dt) {
  if (trail.length && !planes.some((p) => p.on && p.mode === "fly")) wipe(.4);
  for (const d of trail) { d.t += dt; const k = clamp((d.end - d.t) / .25, 0, 1), g = Math.min(1, d.t / .18); d.r = .015 * g * g * (3 - 2 * g) * k; } while (trail.length && trail[0].t > trail[0].end) trail.shift();
  for (const d of stars) { d.t += dt; const k = Math.exp(-dt * 5); for (let i = 0; i < 3; i++) { d.v[i] *= k; d.p[i] += d.v[i] * dt; } d.r = .032 * clamp((.62 - d.t) / .4, 0, 1); } while (stars.length && stars[0].t > .62) stars.shift();
}
function burst(p) { for (let i = 0; i < 9; i++) { const a = (i / 9 - .1) * 2 * PI, l = Math.hypot(p.v[0], p.v[2]) || 1, c = Math.cos(a) * 1.75, x = -p.v[2] / l * c, z = p.v[0] / l * c; stars.push({ p: [you.p[0] + x * .1, 1.70 + Math.sin(a) * .16, you.p[2] + z * .1], v: [x, Math.sin(a) * 1.75, z], t: 0, r: 0 }); } }

// ---------- hands on the picture
const ptr = { down: false, id: 0, x: 0, y: 0, sx: 0, sy: 0, t: 0, moved: false, walk: false, hx: 0, hy: 0, over: false, stir: -9 };
const keys = new Set(); let goal = null, autoTurn = null, raise = 0;
const touchIt = () => { idle = 0; if (auto.on) { auto.on = false; auto.i = 0; you.v[0] *= .5; } autoTurn = null; };
cv.addEventListener("pointerdown", (e) => {
  if (e.button) return; if (ptr.down) return; touchIt(); if (e.pointerType === "mouse") sound.wake(); try { cv.setPointerCapture(e.pointerId); } catch (_) {}
  Object.assign(ptr, { down: true, id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: 0, moved: false, walk: false, touch: e.pointerType !== "mouse" }); goal = null; point(e);
});
function point(e) { ptr.hx = e.clientX / innerWidth * 2 - 1; ptr.hy = 1 - e.clientY / innerHeight * 2; ptr.stir = clock; }
cv.addEventListener("pointermove", (e) => {
  if (e.pointerType === "mouse") { point(e); ptr.over = true; if (!auto.on) idle = Math.min(idle, 1.5); } else if (ptr.down && e.pointerId === ptr.id) point(e);
  if (!ptr.down || e.pointerId !== ptr.id) return; const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y; ptr.x = e.clientX; ptr.y = e.clientY;
  if (!ptr.moved && Math.hypot(e.clientX - ptr.sx, e.clientY - ptr.sy) > 9) ptr.moved = true;
  if (ptr.moved) { const k = 2 * tanH / innerHeight * 1.15; turn(-dx * k, dy * k); }
});
const up = (e) => {
  if (!ptr.down || e.pointerId !== ptr.id) return; ptr.down = false; sound.wake();
  if (e.type === "pointercancel" || ptr.moved || ptr.walk) return;
  tap(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2);
};
cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up); cv.addEventListener("pointerleave", () => { ptr.over = false; });
cv.addEventListener("contextmenu", (e) => e.preventDefault());
function turn(dyaw, dpitch) { you.yaw += dyaw; you.pitch = clamp(you.pitch + dpitch, -1.42, 1.5); did.lookSum += Math.abs(dyaw) + Math.abs(dpitch); if (did.lookSum > .6) did.looked = 1; }
function tap(x, y) {
  if (!did.threw) return throwPlane();
  const a = W / H; if (canThrow() && y < -.05 && x > (a < 1 ? .1 : .28) && x < .85 && y > -.95 && Math.abs(you.pitch) < .7) return throwPlane();
  // walk to where the floor was touched
  const cp = Math.cos(you.pitch), sp = Math.sin(you.pitch), dy = sp + y * tanH * cp, df = cp - y * tanH * sp, dx = x * tanH * a;
  let dist = dy < -.05 ? EYE / -dy * Math.hypot(df, dx) : 3; dist = clamp(dist - .15, .5, 3.6); goal = { yaw: you.yaw + Math.atan2(dx, Math.max(df, .05)), dist, stuck: 0 };
}
addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return; const k = e.code;
  if (k === "Escape" && !how.hidden) { about(false); return; }
  if (e.target !== document.body && e.target !== cv && (k === "Space" || k === "Enter" || k === "Tab")) return;
  if (/^(Arrow|Key[WASDQER]$|Space$)/.test(k)) { e.preventDefault(); touchIt(); sound.wake(); goal = null; if (k === "Space") { if (!e.repeat) throwPlane(); } else keys.add(k); cv.classList.add("used"); }
});
addEventListener("keyup", (e) => keys.delete(e.code)); addEventListener("blur", () => { keys.clear(); ptr.down = false; });
bThrow.addEventListener("click", () => { touchIt(); sound.wake(); throwPlane(); });
const soundLabel = () => { bSound.setAttribute("aria-pressed", String(sound.want)); bSound.setAttribute("aria-label", sound.want ? "Turn sound off" : "Turn sound on"); bSound.classList.toggle("off", !sound.want); };
bSound.addEventListener("click", () => { sound.set(!sound.want); soundLabel(); }); soundLabel();
function about(open) { how.hidden = !open; bHow.setAttribute("aria-expanded", String(open)); if (open) { how.querySelector("button").focus({ preventScroll: true }); how.scrollTop = 0; } else bHow.focus(); }
bHow.addEventListener("click", () => { idle = 0; auto.on = false; about(how.hidden); }); how.querySelector("button").addEventListener("click", () => about(false));

function drive(dt) {
  let fx = 0, fz = 0, sp = 1.5; const K = (a) => keys.has(a);
  // keyboard: left and right turn, A and D step sideways
  const t = (K("ArrowRight") || K("KeyE") ? 1 : 0) - (K("ArrowLeft") || K("KeyQ") ? 1 : 0); drive.r = (drive.r || 0) + (t * 1.9 - (drive.r || 0)) * (1 - Math.exp(-dt * 9)); if (Math.abs(drive.r) > .002) turn(drive.r * dt, 0);
  const fw = (K("ArrowUp") || K("KeyW") ? 1 : 0) - (K("ArrowDown") || K("KeyS") ? 1 : 0), st = (K("KeyD") ? 1 : 0) - (K("KeyA") ? 1 : 0);
  if (fw || st) { const n = Math.hypot(fw, st), s = Math.sin(you.yaw), c = Math.cos(you.yaw); fx = (s * fw + c * st) / n; fz = (-c * fw + s * st) / n; }
  raise = K("KeyR") ? 1 : 0;
  if (ptr.down) {
    ptr.t += dt; if (!ptr.moved && ptr.t > .24 && !ptr.walk && did.threw) ptr.walk = true;
    if (ptr.walk) { fx = Math.sin(you.yaw); fz = -Math.cos(you.yaw); const sx = ptr.x / innerWidth * 2 - 1; if (!ptr.moved) { const e = Math.abs(sx) > .22 ? sx - Math.sign(sx) * .22 : 0; turn(e * 1.5 * dt, 0); you.pitch += (0 - you.pitch) * dt * 1.2; } }
  }
  if (goal) {
    fx = Math.sin(goal.yaw); fz = -Math.cos(goal.yaw); sp = Math.min(1.5, .35 + goal.dist * 2);
    you.yaw += angle(goal.yaw - you.yaw) * (1 - Math.exp(-dt * 2.6)); you.pitch += (0 - you.pitch) * (1 - Math.exp(-dt * 1.5));
    if (goal.dist <= .02 || goal.stuck > .35) goal = null;
  }
  if (autoTurn) { const d = angle(autoTurn.yaw - you.yaw), e = autoTurn.pitch - you.pitch; autoTurn.r = Math.min(1, (autoTurn.r || 0) + dt * 1.1); const m = (autoTurn.max || 1.15) * dt * autoTurn.r; you.yaw += clamp(d * dt * 2.4, -m, m); you.pitch += clamp(e * dt * 2.4, -m, m); if (Math.abs(d) < .01 && Math.abs(e) < .01) autoTurn = null; }
  const side0 = you.side, steps0 = you.steps; const real = you.move(dt, fx * sp, fz * sp); did.walkSum += real * dt; if (did.walkSum > 1.2) did.walked = 1;
  if (goal) { goal.dist -= real * dt; goal.stuck = real < .12 ? goal.stuck + dt : 0; }
  if (you.side !== side0) crossed();
  return steps0;
}

// ---------- the story
function crossed() {
  did.side++; sinceSide = 0; sayQ.length = 0; if (sayT > 0) sayT = .01;
  if (did.side === 1) { tell("Nothing in the room was flipped. You were.", 7, 2.2); tell("Go through the coral door again to be put right.", 6, 5); }
  else if (you.s > 0) { tell("Twice through, and you are yourself again.", 5, 1.2); if (!did.end) { did.end = 1; tell("Astronomers have looked for repeats like these in the real sky. None found so far.", 11, 1.5); } }
  else tell("You are mirrored again.", 3.5, 1.4);
}
function story(dt) {
  if (did.hit) sinceHit += dt; if (did.side) sinceSide += dt;
  // look at what the mirror did, unless you are busy
  if (did.side === 1 && you.s < 0 && !did.faced && !ptr.down && !keys.size && !goal && !auto.on && sinceSide > .8 && idle > .7) { did.faced = 1; autoTurn = { yaw: you.yaw + angle(wallYaw() - you.yaw), pitch: .0, max: 1.3 }; }
  if (!did.up && you.pitch > .95 && glassAt()) { did.up = 1; tell("Those are your shoes.", 3.5, .5); }
  const touch = coarse.matches; let h = "";
  if (!auto.on && sayT <= 0) {
    if (!did.threw) { if (clock > 4.5) h = touch ? "Tap to throw" : "Click to throw"; }
    else if (did.hit && sinceHit > 6.5 && !sayQ.length) {
      if (!did.looked) h = "Drag to look";
      else if (!did.up && glassAt() && upWait < 9) { h = "Look up"; upWait += dt; }
      else if (!did.walked) h = touch ? "Hold to walk" : "Hold to walk, or use the arrow keys";
    }
  }
  hint(h);
  if (did.hit && did.looked && !did.side && !did.told && sinceHit > (did.up || did.walked ? 8 : 17) && sayT <= 0 && !sayQ.length) { did.told = 1; tell(coral(), 6, .5); }
}
// where the nearest coral door is, seen from where you look
const coral = () => { const r = angle(PI / 2 - you.yaw), l = angle(-PI / 2 - you.yaw), a = Math.abs(r) < Math.abs(l) ? r : l; return Math.abs(a) < .6 ? "Now try the coral door." : `Now try the coral door, on your ${a > 0 ? "right" : "left"}.`; };
const wallYaw = () => Math.atan2(.8 - you.p[0], (HZ - .12 + you.p[2]) * you.s);  // towards the wall between the door and the note, from wherever you stand
const glassAt = () => Math.abs(you.p[0]) < .85 && you.p[2] > -.8 && you.p[2] < 1.5;

// Left alone, the figure does it all by itself.
const auto = { on: false, i: 0, t: 0, d: 0 };
const PLAN = [
  { throw: 1, t: 10.5 }, { look: [0, 1.12], t: 4.2 }, { look: [0, 0], t: 2.0 }, { walk: () => 0, d: LZ, t: 6 }, { wait: 1, t: 1.2 },
  { look: [PI / 2, -.02], t: 2.2 }, { line: 1, t: 3 }, { walk: () => PI / 2, d: LX, t: 6 }, { face: 1, t: 8.5 }, { look: [PI / 2, 0], t: 2 }, { walk: () => PI / 2, d: LX, t: 6 }, { look: [2 * PI + .1, 0], t: 4, max: 2.2 }, { wait: 1, t: 15 },
];
function autopilot(dt) {
  if (!auto.on) { if (idle > (did.threw ? 26 : 5.6) && how.hidden && !ptr.down) { if (calm.matches && did.threw) return; auto.on = true; auto.i = did.threw ? (did.side % 2 ? 9 : 5) : 0; auto.t = -1; you.yaw = angle(you.yaw); if (auto.i === 5 && you.yaw < -PI / 2) you.yaw += 2 * PI; } else return; }
  if (calm.matches && auto.i > 0) { auto.on = false; idle = -1e9; return; } // no walking about on its own
  const s = PLAN[auto.i];
  if (auto.t < 0) { auto.t = 0; auto.d = 0; autoTurn = null; goal = null; if (s.throw) throwPlane(); if (s.look) { if (s.look[0] > 6) s.y = you.yaw + angle(s.look[0] - you.yaw); autoTurn = { yaw: you.yaw + angle(s.look[0] - you.yaw), pitch: s.look[1], max: s.max }; } if (s.walk) goal = { yaw: you.yaw + angle(s.walk() - you.yaw), dist: s.d, stuck: 0 }; if (s.face) autoTurn = { yaw: you.yaw + angle(wallYaw() - you.yaw), pitch: 0 }; if (s.line) { const z = you.p[2] * you.s; if (Math.abs(z) > .15) goal = { yaw: you.yaw, dist: 0, stuck: 0, slide: z }; } }
  if (s.line && Math.abs(you.p[2]) > .1) { const z = -Math.sign(you.p[2]) * .7; you.move(dt, 0, z * you.s); goal = null; }
  auto.t += dt; const done = s.walk ? !goal && auto.t > .3 : s.line ? Math.abs(you.p[2]) <= .1 : false;
  if (done || auto.t > s.t) { auto.i++; auto.t = -1; if (auto.i >= PLAN.length) { auto.i = 0; auto.on = false; idle = 0; } }
}

// ---------- everything the ray needs to know
const camR = [0, 0, 0], camU = [0, 0, 0], camF = [0, 0, 0], eye = [0, 0, 0];
function uniforms() {
  const U = gpu.U, set = (i, a, b, c, d) => { i *= 4; U[i] = a; U[i + 1] = b; U[i + 2] = c; U[i + 3] = d; }, s = you.s;
  const g = calm.matches ? 0 : 1, yaw = you.yaw + you.gaze[0] * .045 * g, pit = you.pitch + you.gaze[1] * .03 * g + you.kick * (calm.matches ? .3 : 1), sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pit), cp = Math.cos(pit), cr = Math.cos(you.roll), sr = Math.sin(you.roll);
  const f = [sy * cp, sp, -cy * cp], r = [cy, 0, sy], u = [-sy * sp, cp, cy * sp];
  for (let i = 0; i < 3; i++) { const k = i === 2 ? s : 1; camR[i] = (r[i] * cr + u[i] * sr) * k; camU[i] = (u[i] * cr - r[i] * sr) * k; camF[i] = f[i] * k; }
  const ef = .1 * cp - .145 * sp + .12 * clamp(-pit, 0, 1), eu = .1 * sp + .145 * cp; eye[0] = you.p[0] + sy * ef; eye[1] = 1.47 + eu + you.bob; eye[2] = you.p[2] - cy * ef * s;
  // the eye may already be through the door while the feet are not
  const e = eye; let er = 1; if (e[0] >= HX || e[0] < -HX) { e[0] -= Math.sign(e[0]) * LX; e[2] = -e[2]; er = -1; } if (e[2] >= HZ) e[2] -= LZ; else if (e[2] < -HZ) e[2] += LZ;
  const now = new Date(), S = now.getSeconds() + tick(now.getMilliseconds() / 1000), M = now.getMinutes() + S / 60, h = now.getHours() % 12 + M / 60, tau = 2 * PI;
  set(0, W, H, tanH, gpu.wraps); set(1, e[0], e[1], e[2], expo);
  set(2, camR[0], camR[1], camR[2] * er, M / 60 * tau); set(3, camU[0], camU[1], camU[2] * er, S / 60 * tau); set(4, camF[0], camF[1], camF[2] * er, 0);
  let nd = 0; for (const L of [stars, trail]) for (const d of L) if (d.r > 0 && nd < DOTS) { set(DOT0 + nd, d.p[0], d.p[1], d.p[2], d.r); nd++; } U[19] = nd;
  const bp = you.p; set(5, bp[0], 0, bp[2], s); set(6, Math.cos(you.body), Math.sin(you.body), you.bob, you.amp);
  set(7, ...you.er, you.hatY); set(8, ...you.hr, 0); set(9, ...you.el, you.brim); set(10, ...you.hl, 0); set(11, ...you.fl); set(12, ...you.fr); set(13, ...you.kl, 0); set(14, ...you.kr, 0);
  set(15, you.sway[0], you.sway[1], you.tail[0], you.tail[1]);
  const ry = yaw - you.body + you.gaze[0] * .55, hp = clamp(pit + you.gaze[1] * .28, -.8, 1.0) * .9; set(16, Math.cos(ry), Math.sin(ry), Math.cos(hp), Math.sin(hp));
  const tip = you.hat[0] + you.tip; set(17, Math.cos(tip), Math.sin(tip), Math.cos(you.hat[1]), Math.sin(you.hat[1]));
  // a body in a doorway sticks out of both sides of the box
  let q = null; const near = .62; if (HX - Math.abs(bp[0]) < near && Math.abs(bp[2]) < SIDE.half + .1) q = [bp[0] - Math.sign(bp[0]) * LX, -bp[2], -s]; else if (HZ - Math.abs(bp[2]) < near && Math.abs(bp[0]) < DOOR.half + .1) q = [bp[0], bp[2] - Math.sign(bp[2]) * LZ, s];
  if (q) set(19, q[0], 0, q[1], q[2]); else set(19, 0, 0, 0, 0);
  let n = 0; const add = (p) => {
    if (n >= MAXPL) return; const o = (20 + n * 4) * 4; U[o] = p.p[0]; U[o + 1] = p.p[1]; U[o + 2] = p.p[2]; U[o + 3] = p.size; p.axes(U, o + 4); n++;
    const x = p.p[0], z = p.p[2], ax = HX - Math.abs(x) < .25, az = HZ - Math.abs(z) < .25; if ((ax || az) && n < MAXPL) { const k = (20 + n * 4) * 4; for (let i = 0; i < 16; i++) U[k + i] = U[o + i]; if (ax) { U[k] = x - Math.sign(x) * LX; U[k + 2] = -z; U[k + 6] *= -1; U[k + 10] *= -1; U[k + 14] *= -1; } else U[k + 2] = z - Math.sign(z) * LZ; n++; }
  };
  if (held.on) { handRoom(held.p, .062); held.s = s; held.yaw = yaw; held.pitch = you.pitch * .85 + .20 + you.arm * .62 + you.pull * .15; held.roll = -.06; held.size = (you.narrow ? .66 : .86) * clamp((1 - you.pocket) * 1.6, .02, 1); const o = held.p, c = camF; o[0] += c[0] * .075; o[1] += .012; o[2] += c[2] * .075; if (o[0] >= HX || o[0] < -HX) { o[0] -= Math.sign(o[0]) * LX; o[2] = -o[2]; held.s = -s; } if (o[2] >= HZ || o[2] < -HZ) o[2] -= Math.sign(o[2]) * LZ; add(held); }
  for (const p of planes) if (p.on) add(p);
  set(18, Math.max(.44, .3 + Math.hypot(you.hand[0], you.hand[2]) * .72, .14 + Math.hypot(you.hl[0], you.hl[2])), Math.max(1.93 + (you.hatY > 0 ? you.hatY + .14 : 0), you.hr[1] + .1, you.hl[1] + .13), h / 12 * tau, n);
}
const tick = (m) => { const x = clamp(m / .16, 0, 1); return x < 1 ? 1 - Math.pow(1 - x, 2) * Math.cos(x * 7) - 1 + (x >= 1 ? 1 : 0) : 0; }; // the second hand jumps and settles

function leaves() { // golden angle round the stem, flatter at the bottom
  const U = gpu.U, o = NU - LEAVES * 2;
  for (let i = 0; i < LEAVES; i++) { const a = i * 2.39996 + .5, k = i / (LEAVES - 1), ph = .12 + k * .95, L = .50 - .17 * k, c = Math.cos(a), s = Math.sin(a); U.set([c * Math.cos(ph), Math.sin(ph), s * Math.cos(ph), L], (o + i) * 4); U.set([-s, 0, c, .115 - .03 * k], (o + LEAVES + i) * 4); }
}

// ---------- size and speed
function fit() {
  const w = innerWidth, h = innerHeight, a = w / h, dpr = Math.min(devicePixelRatio || 1, 2); you.narrow = a < .8;
  tanH = a < 1 ? Math.max(Math.tan(.50), Math.tan(.355) / a) : Math.min(Math.tan(.535), Math.tan(.80) / a); if (tanH > .92) tanH = .92;
  const px = w * h * dpr * dpr, max = gpu.small ? 620e3 : 1.9e6; cap = Math.min(1, Math.sqrt(max / px)) * dpr; const m = Math.min(scale, 1) * cap;
  W = Math.max(2, Math.round(w * m)); H = Math.max(2, Math.round(h * m)); gpu.size(W, H);
}
let slow = 0, fast = 0, ema = 16;
function pace(ms) {
  if (Q.has("fixed")) return; ema += (Math.min(ms, 80) - ema) * .06;
  if (ema > 21) { slow += ms; fast = 0; } else { slow = 0; if (ema < 17.6) fast += ms; else fast = 0; }
  if (slow > 900 && scale > .36) { scale *= ema > 33 ? .75 : .87; slow = 0; ema = 17; fit(); triedUp = 0; }
  if (fast > 9000 && scale < 1 && triedUp < 1) { scale = Math.min(1, scale * 1.12); fast = 0; triedUp++; fit(); }
}
let triedUp = 0, last = 0, raf = 0, expo = 1.0, acc = 0, since = 0;
const EXPO = 1.55;
function step(dt) {
  clock += dt; idle += dt; autopilot(dt); const st = drive(dt); arms(dt);
  // the pointer is a string tied to you: head, eyes and the nearer arm follow it at once
  const live = (ptr.over && !(ptr.down && ptr.moved) && clock - ptr.stir < 7) || (ptr.down && ptr.touch && !ptr.walk), ease = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  if (ptr.stir > 0) hello.t = 9; else if (clock > .3) hello.t += dt; const hi = hello.t > 0 && hello.t < 2.6 ? 1 : 0; you.wave += ((calm.matches ? 0 : hi) - you.wave) * (1 - Math.exp(-dt * 7));
  const high = live ? ease(-.3, .62, ptr.hy) : 0, lift = Math.max(raise, high * (1 - ease(.1, .5, -ptr.hx))), liftL = Math.max(hi, high * ease(0, .4, -ptr.hx)), kg = 1 - Math.exp(-dt * 9);
  you.gaze[0] += ((live ? ptr.hx : 0) - you.gaze[0]) * kg; you.gaze[1] += ((live ? ptr.hy : 0) - you.gaze[1]) * kg;
  you.reach[0] += ((live ? ptr.hx : 0) - you.reach[0]) * (1 - Math.exp(-dt * 9));
  you.pose(dt, lift, liftL, calm.matches); if (you.landed) { you.landed = 0; sound.hat(); } if (you.steps !== st) sound.step(you);
  for (const p of planes) { const ev = p.step(dt, you); if (p.on) draw(p); if (ev === "pass") sound.fly(); else if (ev === "hit") { you.jolt(); burst(p); wipe(.9); sound.thump(); did.hit++; if (did.hit === 1) { sinceHit = 0; tell("This universe is one room big.", 5, 2.1); } } else if (ev === "bump") sound.bump(); }
  dots(dt); story(dt); words(dt);
}
function frame(t) {
  raf = requestAnimationFrame(frame); const ms = last ? t - last : 16; last = t; if (ms > 1) pace(ms);
  let dt = Math.min(ms / 1000, .1); acc += dt; const h = 1 / 120; let n = 0; while (acc >= h && n++ < 14) { step(h); acc -= h; }
  sound.tick(ptr);
  // never more than about 60 pictures a second, and far fewer when only the coat is breathing
  const busy = idle < 3 || auto.on || clock < 6 || planes.some((p) => p.on && p.mode !== "rest") || gpu.pass < gpu.maxPass || throwT >= 0 || reload > 0; since += ms; if (since < (busy ? 13.5 : idle > 20 ? 62 : 30)) return; since = 0;
  expo += (EXPO - expo) * (1 - Math.exp(-dt * 3.2)); gpu.bake(gpu.pass < 160 ? 3 : 1); uniforms(); gpu.frame();
}
function run(on) { if (on === running) return; running = on; if (on) { last = 0; raf = requestAnimationFrame(frame); } else { cancelAnimationFrame(raf); keys.clear(); ptr.down = false; } sound.hidden(!on); }

function fail(e) { console.warn("one room universe:", e && e.message); document.body.classList.add("flat"); $("#flat p").hidden = false; }
async function start() {
  const small = Math.min(innerWidth, innerHeight) < 600 && coarse.matches || Q.has("small");
  try {
    gpu = new Gpu(cv, small); gpu.art(drawArt(2048)); leaves(); fonts().then(() => { gpu.art(drawArt(2048)); });
    await gpu.ready();
  } catch (e) { return fail(e); }
  if (innerWidth / innerHeight > 1) { you.yaw = .13; you.p[2] = .36; } else { you.p[2] = .46; you.yaw = .055; you.pitch = -.06; }
  for (let i = 0; i < 6; i++) { gpu.bake(small ? 5 : 8); await new Promise(requestAnimationFrame); } fit(); you.pose(1 / 60, 0, 0, true); arms(0); uniforms(); gpu.frame(); await gpu.settled(); document.body.classList.add("ready"); $("#flat").setAttribute("aria-hidden", "true"); run(!document.hidden);
  addEventListener("resize", () => { fit(); snug(); }); document.addEventListener("visibilitychange", () => run(!document.hidden));
  cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); run(false); }); cv.addEventListener("webglcontextrestored", () => location.reload());
  window.__room = { born: performance.now(), hello, you, planes, did, auto, gpu, step, frame: () => { uniforms(); gpu.frame(); }, throwPlane, get size() { return [W, H, scale, ema]; }, run, tap, set goal(g) { goal = g; }, setIdle: (v) => { idle = v; }, quiet: () => { idle = -1e9; auto.on = false; } };
}
start();
