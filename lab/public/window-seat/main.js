import { skyAt, starMatrix, localFrame, horizontal, sunPosition, gmst, planets, refraction, D2R, R2D } from "./astro.js";
import { CITIES, byCode, isLand } from "./places.js";
import { makeFlight, positionAt, chooseFlight, visiblePlace, nearestPlace, seaBelow, clockAt, lastTimeIn, groundXY, viewBearing, SPEED_KMS, ALT_KM } from "./flight.js";
import { STARS } from "./stars.js";
import { createRenderer } from "./render.js";
import { createSound } from "./sound.js";

const $ = (id) => document.getElementById(id);
const canvas = $("view"), body = document.body;
const query = new URLSearchParams(location.search);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const small = Math.min(innerWidth, innerHeight) < 520;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mix = (a, b, k) => a + (b - a) * k;

// ---- time. Real time, until somebody holds the light.
const startAt = query.get("t") ? Date.parse(query.get("t")) : 0;
const loadedAt = Date.now();
const realNow = () => (startAt ? startAt + (Date.now() - loadedAt) : Date.now());
let ms = realNow(), rate = 1, holding = false, heldFor = 0;

// ---- the flight
let late = "", fl, pos, sky, eq, ecef, row = 27, drift = [0, 0], moved = 0, cut = true;
let cover = 0, cirrus = 0.8, stormy = false;
const cities = new Float32Array(48);
const seen = new Set();

// Weather for the first look, chosen by eye: where in the made up sky, how much cloud, how much ice cloud above
const FIRST = [[300, 50, -0.025, 0.7], [80, 250, -0.055, 0.6], [520, 330, -0.025, 0.5], [380, 480, -0.025, 0.7], [150, 90, -0.055, 0.8]];
function board(next, first) {
  fl = next;
  row = 24 + Math.floor(Math.random() * 7);
  drift = [Math.random() * 600, Math.random() * 600];
  cover = query.has("cover") ? +query.get("cover") : -0.085 + Math.random() * 0.1;
  cirrus = query.has("cirrus") ? +query.get("cirrus") : 0.35 + Math.random() * 0.65;
  stormy = query.has("storm") || Math.random() < 0.4;
  if (first) {
    const w = FIRST[Math.floor(Math.random() * FIRST.length)];
    drift = [w[0], w[1]];
    if (!query.has("cover")) cover = w[2];
    if (!query.has("cirrus")) cirrus = w[3];
  }
  if (query.has("drift")) drift = query.get("drift").split(",").map(Number);
  seen.clear();
  cut = true;
  noteAt = 0; said.clear();
  ephemeris(true);
  words();
}
function fromQuery() {
  const a = byCode[query.get("from")], b = byCode[query.get("to")];
  if (!a || !b || a === b) return null;
  const side = query.get("seat") === "F" ? "R" : "L";
  const look = query.has("look") ? +query.get("look") * D2R : undefined;
  let f = makeFlight(a, b, 0, side, look);
  if (query.has("left")) f.departMs = +query.get("left") * 60000;
  else f.departMs = ms - (query.has("f") ? +query.get("f") : 0.5) * f.ms;
  if (ms - f.departMs > f.ms) { late = `The flight to ${b.name} has landed. Here is another one.`; return null; }
  if (ms < f.departMs) return null;
  if (!query.has("seat")) f = bestSide(f);
  return f;
}
// Sit where the Sun is, or failing that the Moon
function bestSide(f) {
  const p = positionAt(f, ms), s = skyAt(ms, p.lat, p.lon, p.track);
  const o = s.sun.alt > -14 * D2R ? s.sun : s.moon;
  f.side = Math.sin(o.az - p.track) > 0 ? "R" : "L";
  return f;
}
const sunsetNow = (not, slack) => chooseFlight(ms, Math.random, not, slack) || bestSide(makeFlight(byCode.SCL, byCode.MAD, ms - 6 * 3600e3));

let ephAt = 0, planetAt = 0;
function ephemeris(force) {
  // positions are cheap, but there is no need to do them thirty times a second
  if (!force && Math.abs(ms - ephAt) < 900) return;
  if (force || Math.abs(ms - planetAt) > 600000) { planetAt = ms; R?.planets(planets(ms)); }
  ephAt = ms;
  pos = positionAt(fl, ms);
  sky = skyAt(ms, pos.lat, pos.lon, pos.track);
  const [a, b, c] = starMatrix(sky.lst, pos.lat, pos.track);
  eq = new Float32Array([a[0], b[0], c[0], a[1], b[1], c[1], a[2], b[2], c[2]]);
  const L = localFrame(pos.lat, pos.lon, pos.track);
  ecef = new Float32Array([...L.fwd, ...L.left, ...L.up]);
  const near = [];
  for (const q of CITIES) {
    if (Math.abs(q.lat - pos.lat) > 0.09) continue;
    const g = groundXY(pos, q, pos.track);
    if (g[2] < 420 && g[1] * (fl.side === "L" ? 1 : -1) > -40) near.push([g[2], g, q.size]);
  }
  near.sort((x, y) => x[0] - y[0]);
  cities.fill(0);
  for (let i = 0; i < 12; i++) {
    if (near[i]) cities.set([near[i][1][0], near[i][1][1], [4, 9, 15, 25][near[i][2]], [0.35, 0.6, 0.85, 1.15][near[i][2]]], i * 4);
    else cities.set([1e5, 1e5, 1, 0], i * 4);
  }
}

// ---- words
const km = (x) => (x < 100 ? Math.round(x) : Math.round(x / 10) * 10).toLocaleString("en-GB").replace(",", " ");
function words() {
  $("route").textContent = `${fl.from.name} to ${fl.to.name}`;
  const c = clockAt(ms, pos);
  $("seat").textContent = `Seat\u00a0${row}${fl.side === "L" ? "A" : "F"}, 36,000\u00a0ft, ${c.text}\u00a0outside`;
  $("clock").textContent = c.text;
  $("now").hidden = Math.abs(ms - realNow()) < 90000;
}
let noteAt = 0, noteKind = 0;
const said = new Set();
function inView(ra, dec) {
  const h = horizontal(ra, dec, pos.lat, pos.lon, gmst(ms)), a = (h.alt + refraction(h.alt * R2D) * D2R) * R2D;
  const off = Math.atan2(Math.sin(h.az - viewBearing(pos.track, fl.side, fl.look)), Math.cos(h.az - viewBearing(pos.track, fl.side, fl.look))) * R2D;
  return a > -1.5 && a < 13 && Math.abs(off) < 11 ? { alt: a, off } : null;
}
function groundAlt(t) { const s = sunPosition(t), h = horizontal(s.ra, s.dec, pos.lat, pos.lon, gmst(t)); return h.alt * R2D; }
function sunNote() {
  const now = groundAlt(ms), soon = groundAlt(ms + 60000), setting = soon < now, a = sky.sun.alt * R2D;
  if (now > -0.833 || a < -3.6) return null;
  const dir = setting ? -1 : 1;
  for (let m = 1; m < 90; m++) if (groundAlt(ms + dir * m * 60000) > -0.833) return setting ? `On the ground below, the Sun set ${m} minute${m > 1 ? "s" : ""} ago.` : `On the ground below, the Sun is ${m} minute${m > 1 ? "s" : ""} from rising.`;
  return null;
}
function brightNote() {
  if (sky.sun.alt * R2D > -9) return null;
  const list = planets(ms).concat(STARS.filter((s) => s.mag < 1.5)).map((s) => ({ s, v: inView(s.ra, s.dec) })).filter((x) => x.v).sort((x, y) => x.s.mag - y.s.mag);
  if (!list.length || moonNote()) return null;
  return `The bright one out there is ${list[0].s.name.replace("Rigil Kentaurus", "Alpha Centauri").replace("Hadar", "Beta Centauri")}.`;
}
function placeNote() {
  const v = visiblePlace(pos, pos.track, fl.side, fl.look, seen);
  if (v && !seen.has(v.place.name)) {
    seen.add(v.place.name);
    const n = v.place.name, plural = /^the (Azores|Faroe|Cape Verde|Seychelles|Galápagos|Victoria Falls|Iguazú)/.test(n);
    return `${n[0].toUpperCase() + n.slice(1)} ${plural ? "are" : "is"} out there, ${km(v.km)} km away.`;
  }
  const near = nearestPlace(pos), sea = seaBelow(pos);
  if (near.km > 200 && sea.s < 1.15 && !isLand(pos.lat * R2D, pos.lon * R2D)) return near.km > 1400 ? `Over ${sea.name}. There is nothing on our chart for ${km(near.km)} km around.` : `Over ${sea.name}. The nearest place on our chart is ${near.place.name}, ${km(near.km)} km away.`;
  return null;
}
function moonNote() {
  const m = sky.moon, off = Math.atan2(Math.sin(m.az - viewBearing(pos.track, fl.side, fl.look)), Math.cos(m.az - viewBearing(pos.track, fl.side, fl.look))) * R2D;
  if (m.alt * R2D < -2 || m.alt * R2D > 13 || Math.abs(off) > 10) return null;
  return `The Moon is ${Math.round(m.lit * 100)}% lit.`;
}
function say(text) {
  const n = $("note");
  if (n.textContent === text) return;
  n.classList.add("off");
  setTimeout(() => { n.textContent = text; n.classList.toggle("off", !text); }, n.textContent ? 900 : 0);
}
function notes(real) {
  if (rate > 4) { say(""); noteAt = real + 1200; return; }
  if (real < noteAt || shade < 0.5) return;
  noteAt = real + 16000;
  const order = [sunNote, placeNote, brightNote, moonNote];
  for (let i = 0; i < order.length; i++) {
    const t = order[(noteKind + i) % order.length]();
    if (t && !said.has(t)) { noteKind = (noteKind + i + 1) % order.length; said.add(t); if (said.size > 12) said.clear(); say(t); return; }
  }
  say("");
}

// ---- layout
const R = createRenderer(canvas);
let W = 0, H = 0, pxr = 1, winH = 0, cx = 0, cy = 0, quality = 1;
let lean = 1, leanT = 1, head = [0, 0], headT = [0, 0];
const LEAN_MAX = 1.5;
function layout() {
  const w = innerWidth, h = canvas.clientHeight || innerHeight;
  const portrait = h > w * 1.05, low = h < 500;
  pxr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.4e6 / (w * h)));
  W = Math.round(w * pxr); H = Math.round(h * pxr);
  let wh = portrait ? Math.min(h * 0.70, (w * 0.90) / 0.70) : low ? h * 1.10 : h * 0.95;
  let y = portrait ? Math.min(h * 0.5, wh * 0.5 + 46 + (h - wh) * 0.16) : h * 0.5;
  document.documentElement.style.setProperty("--win", wh + "px");
  document.documentElement.style.setProperty("--cy", y + "px");
  winH = wh * pxr; cx = W * (low && !portrait ? 0.53 : 0.5); cy = H - y * pxr;
  const hw = R.ASPECT * 1.05 * winH * LEAN_MAX + 0.05 * winH, hh = 0.5 * winH * LEAN_MAX + 0.05 * winH;
  const x0 = Math.max(0, Math.floor(cx - hw)), x1 = Math.min(W, Math.ceil(cx + hw)), y0 = Math.max(0, Math.floor(cy - hh)), y1 = Math.min(H, Math.ceil(cy + hh));
  const region = [x0, y0, x1 - x0, y1 - y0];
  const scale = Math.min(1, 1200 / region[3], Math.sqrt(1.4e6 / (region[2] * region[3]))) * Math.sqrt(quality);
  R.resize(W, H, region, scale, quality > 0.7 ? 0.8 : 0.6);
  cut = true; dirty = true;
}

// ---- the shade, with a little weight
let shade = 0.032, shadeV = 0, shadeT = 0.032, grabbing = false, adapt = 3, autoOpen = true, ready = false, fade = 0, opened = false;
function moveShade(dt) {
  if (grabbing) return;
  const k = calm ? 5 : 6.5, c = calm ? 5.2 : 4.4;
  shadeV += ((shadeT - shade) * k - shadeV * c) * dt;
  shade += shadeV * dt;
  if (shade > 0.5) opened = true;
  if (shade > 1) { shade = 1; shadeV *= -0.12; }
  if (shade < 0) { shade = 0; shadeV *= -0.12; }
  if (Math.abs(shadeT - shade) < 0.0006 && Math.abs(shadeV) < 0.002) { shade = shadeT; shadeV = 0; }
}
const setShade = (x) => { autoOpen = false; shadeT = clamp(x, 0, 1); wake(); };

// ---- the loop
let running = false, last = 0, lastOut = 0, dirty = true, slow = 0, frames = 0, t = 0, sincePointer = 0, flash = [0, 0, 6, 0], flashSeq = null, nextFlash = 6, landed = 0;
const outsideState = {};
let stoppedAt = 0;
function stop() { if (running) { running = false; stoppedAt = Date.now(); } }
function wake() { dirty = true; if (!running && ready && !document.hidden) { running = true; if (stoppedAt) ms += Date.now() - stoppedAt; stoppedAt = 0; last = performance.now(); lastOut = 0; requestAnimationFrame(tick); } }

function lightning(dt) {
  if (!stormy || calm || R.L?.night < 0.3) { flash[3] = 0; return; }
  if (!flashSeq) {
    nextFlash -= dt;
    if (nextFlash < 0) {
      const a = (fl.side === "L" ? 1 : -1) * (Math.PI / 2 - fl.look) + (Math.random() - 0.5) * 0.42, d = 60 + Math.random() * 120;
      flash[0] = Math.cos(a) * d; flash[1] = Math.sin(a) * d; flash[2] = 3 + Math.random() * 2 - (d * d) / 14646;
      flashSeq = Array.from({ length: 2 + Math.floor(Math.random() * 3) }, (_, i) => [i * (0.07 + Math.random() * 0.09), 0.35 + Math.random() * 0.65]);
      flashSeq.t = 0;
      nextFlash = Math.random() < 0.35 ? 0.6 : 4 + Math.random() * 11;
    }
  } else {
    flashSeq.t += dt;
    let v = 0;
    for (const [a, p] of flashSeq) if (flashSeq.t >= a) v = Math.max(v, p * Math.exp(-(flashSeq.t - a) * 13));
    flash[3] = v;
    if (flashSeq.t > 0.9) { flashSeq = null; flash[3] = 0; }
  }
}

function tick(now) {
  if (!running) return;
  const real = (now - last) / 1000, dt = Math.min(0.1, real);
  last = now;
  // time passes faster while the light is held
  heldFor = holding ? heldFor + dt : 0;
  const want = holding ? Math.min(700, 45 * Math.exp(heldFor * 0.42)) : 1;
  rate = Math.exp(mix(Math.log(rate), Math.log(want), 1 - Math.exp(-dt * (holding ? 3 : 2.6))));
  if (!holding && rate < 1.02) rate = 1;
  ms += (rate === 1 ? real : dt * rate) * 1000;
  t += dt;
  moveShade(dt);
  adapt = mix(adapt, mix(3.0, 1, Math.pow(clamp(shade * 1.25, 0, 1), 0.6)), 1 - Math.exp(-dt * 1.0));
  fade = Math.min(1, fade + dt * 1.3);
  const hk = 1 - Math.exp(-dt * 3.2);
  head[0] = mix(head[0], headT[0], hk); head[1] = mix(head[1], headT[1], hk); lean = mix(lean, leanT, 1 - Math.exp(-dt * 2.2));
  const step = SPEED_KMS * Math.min(rate, 20 + Math.sqrt(rate) * 0.4) * dt;
  drift[0] += step; moved += step;

  const moving = Math.abs(shadeT - shade) > 0.0005 || grabbing || Math.hypot(head[0] - headT[0], head[1] - headT[1]) > 0.0006 || Math.abs(lean - leanT) > 0.002;
  const due = now - lastOut > 30.5;
  const shut = shade < 0.0015 && !moving;
  if ((due && !shut) || dirty) {
    const gap = now - lastOut; lastOut = now; dirty = false;
    if (gap > 44 && gap < 400 && frames > 40) slow += gap > 60 ? 2 : 1; else slow = Math.max(0, slow - 0.5);
    if (slow > 40 && quality > 0.35) { quality *= 0.72; slow = 0; frames = 0; layout(); }
    frames++;
    drawOutside(dt);
    drawInside();
  } else if (moving) drawInside();
  if (shut && fade >= 1 && !holding) stop();
  if (running) requestAnimationFrame(tick);
  if (now - said2 > 500 || rate > 3) { said2 = now; words(); room(); notes(now); idle(now); if (pos.f > 0.992 && !landed) land(); }
}
let said2 = 0;

function drawOutside(dt) {
  ephemeris();
  lightning(dt);
  const bump = calm ? 0 : 1, cyc = (t % 1.12), cyb = (t % 1.3);
  const stro = calm ? 0 : cyc < 0.045 ? 1 : cyc > 0.13 && cyc < 0.175 ? 1 : 0;
  Object.assign(outsideState, {
    sun: sky.sun.dir, moon: sky.moon.dir, moonLit: sky.moon.lit, sunTrue: sky.sun.dir, side: fl.side, look: fl.look,
    deck: 2.5 * D2R, pitch: 4.6 * D2R,
    roll: bump * (0.0022 * Math.sin(t * 0.31) + 0.0016 * Math.sin(t * 0.83 + 1)),
    h: ALT_KM, t, drift, moved: moved, cut, fast: clamp((rate - 4) / 12, 0, 1), anchor: [cx, cy], focal: winH * 1.374,
    cfg: [1.25, 7.0, cover, cirrus], steps: quality > 0.7 ? 84 : 60, cities, flash, eq, ecef,
    flex: 0.62 + bump * (0.030 * Math.sin(t * 1.37) + 0.022 * Math.sin(t * 2.9 + 2) * (0.5 + 0.5 * Math.sin(t * 0.21))),
    strobe: stro, beacon: calm ? 0 : cyb > 0.6 && cyb < 0.72 ? 1 : 0, calm, away: clamp(-Math.cos(sky.sun.az - viewBearing(pos.track, fl.side, fl.look)), 0, 1),
  });
  R.outside(outsideState);
  moved = 0; cut = false;
}
function drawInside() {
  const L = R.L, z = winH * lean;
  R.composite({
    win: [cx + head[0] * winH, cy + head[1] * winH, z], shade, glassOff: [head[0] * 0.05, head[1] * 0.05],
    adapt, cabin: mix(0.068, 0.016, L.night), read: 0.09 * L.night, pxr, fade, calm,
  });
}

// ---- leaving and arriving
function change(next) {
  shadeT = 0; autoOpen = false; holding = false; say(""); wake();
  const wait = () => {
    if (shade > 0.01) return setTimeout(wait, 60);
    ms = realNow(); rate = 1;
    board(next());
    landed = 0; adapt = 2.4;
    setTimeout(() => { shadeT = 1; wake(); }, 450);
  };
  wait();
}
function land() {
  landed = 1; holding = false;
  shadeT = 0; wake();
  say(`Landed in ${fl.to.name}.`);
  setTimeout(() => change(() => sunsetNow(fl)), 5200);
}

// ---- hands
let ptr = null;
const shadeAt = (y) => ((H - y * pxr - (cy + head[1] * winH)) / (winH * lean) + 0.5) / 0.968;
const inWindow = (x, y) => { const q = [(x * pxr - cx) / (winH * lean), (H - y * pxr - cy) / (winH * lean)]; return Math.abs(q[0]) < R.ASPECT + 0.02 && Math.abs(q[1]) < 0.52; };
canvas.addEventListener("pointerdown", (e) => {
  if (!ready || (ptr && ptr.id !== e.pointerId)) return;
  touch(e);
  if (!$("ticket").hidden) return ask(false);
  if (!inWindow(e.clientX, e.clientY)) return;
  try { canvas.setPointerCapture(e.pointerId); } catch {}
  const s = shadeAt(e.clientY), onLip = s < shade + 0.10 && s > shade - 0.05;
  ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now(), off: s - shade, mode: onLip || s > shade ? "shade" : "wait", lastY: e.clientY, v: 0 };
  if (ptr.mode === "wait") ptr.timer = setTimeout(() => { if (ptr && ptr.mode === "wait") { ptr.mode = "time"; hold(true); } }, 230);
  wake();
});
canvas.addEventListener("pointermove", (e) => {
  touch(e);
  if (e.pointerType === "mouse" || !ptr) headT = [-(e.clientX / innerWidth - 0.5) * 0.075, (e.clientY / innerHeight - 0.5) * 0.05];
  if (e.pointerType === "mouse" && !ptr) {
    const s = shadeAt(e.clientY), over = inWindow(e.clientX, e.clientY), lip = over && s > shade - 0.05;
    canvas.classList.toggle("lip", lip); canvas.classList.toggle("pane", over && !lip);
  }
  if (!ptr || ptr.id !== e.pointerId) return wake();
  const dy = e.clientY - ptr.y, dx = e.clientX - ptr.x;
  if (ptr.mode === "wait" && Math.hypot(dx, dy) > 12) {
    clearTimeout(ptr.timer);
    if (Math.abs(dy) > Math.abs(dx)) { ptr.mode = "shade"; ptr.off = shadeAt(e.clientY) - shade; } else ptr.mode = "look";
  }
  if (ptr.mode === "look") headT = [clamp(headT[0] + (e.clientX - (ptr.lx ?? e.clientX)) / innerWidth * 0.3, -0.05, 0.05), headT[1]];
  ptr.lx = e.clientX;
  if (ptr.mode === "shade") {
    autoOpen = false; grabbing = true; $("hint").classList.remove("on");
    const s = clamp(shadeAt(e.clientY) - ptr.off, 0, 1), now = performance.now();
    ptr.v = mix(ptr.v, (s - shade) / Math.max(0.008, (now - (ptr.t || now - 16)) / 1000), 0.4); ptr.t = now;
    shade = shadeT = s;
  }
  wake();
});
const release = (e) => {
  if (!ptr || ptr.id !== e.pointerId) return;
  clearTimeout(ptr.timer);
  if (ptr.mode === "time") hold(false);
  if (ptr.mode === "shade") {
    const tapped = !grabbing;
    grabbing = false;
    if (tapped) { if (shade < 0.5) setShade(1); }
    else { const v = clamp(performance.now() - (ptr.t || 0) < 90 ? ptr.v : 0, -4, 4); shadeV = v; const aim = shade + v * 0.22; shadeT = aim > 0.82 || (!opened && aim < 0.3) ? 1 : aim < 0.1 ? 0 : clamp(aim, 0, 1); }      // the first touch never leaves it shut
  }
  ptr = null; wake();
};
canvas.addEventListener("pointerup", release);
canvas.addEventListener("pointercancel", release);
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
canvas.addEventListener("wheel", (e) => { e.preventDefault(); leanT = clamp(leanT * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0012)), 1, LEAN_MAX); touch(e); wake(); }, { passive: false });
addEventListener("deviceorientation", (e) => {
  if (e.gamma == null || calm || ptr) return;
  tilt0 ||= [e.gamma, e.beta];
  tilt0[0] = mix(tilt0[0], e.gamma, 0.01); tilt0[1] = mix(tilt0[1], e.beta, 0.01);
  const n = [clamp((e.gamma - tilt0[0]) * 0.0022, -0.045, 0.045), clamp((e.beta - tilt0[1]) * 0.0018, -0.03, 0.03)];
  if (Math.hypot(n[0] - headT[0], n[1] - headT[1]) > 0.002) { headT = n; wake(); }
});
let tilt0 = null;

let hinted = false;
function hold(on) {
  if (holding === on || (on && (shade < 0.12 || landed))) return;
  holding = on;
  if (on) { hinted = true; $("hint").classList.remove("on"); }
  $("clock").classList.toggle("on", on);
  body.classList.toggle("holding", on);
  wake();
}
function hint() {
  if (hinted || ptr || shade < 0.5 || body.classList.contains("asking")) return;
  $("hint").textContent = "Hold the light to let time pass";
  $("hint").classList.add("on");
  setTimeout(() => $("hint").classList.remove("on"), 7000);
}
// leaning in close, the glass can reach the words: then the words step aside
let tight = false;
function room() {
  const c = $("card").getBoundingClientRect(), v = (cx + head[0] * winH - R.ASPECT * winH * lean) / pxr;
  const now = innerWidth > innerHeight && lean > 1.02 && c.left + Math.min(c.width, 250) > v - 6;
  if (now !== tight) body.classList.toggle("tight", (tight = now));
}
function touch(e) { sincePointer = performance.now(); if (body.classList.contains("idle")) body.classList.remove("idle"); }
function idle(now) { if (now - sincePointer > 12000 && !body.classList.contains("asking") && shade > 0.5) body.classList.add("idle"); }
addEventListener("pointermove", touch, { passive: true });
addEventListener("focusin", touch);

addEventListener("keydown", (e) => {
  if ((e.target !== canvas && e.target !== body) || e.metaKey || e.ctrlKey || e.altKey) return;
  touch(e);
  if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!e.repeat) hold(true); }
  else if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); const d = e.key === "ArrowUp" ? 1 : -1; setShade(e.repeat ? shadeT + d * 0.06 : clamp(shadeT + d * 0.25, 0, 1)); }
  else if (e.key === "ArrowLeft" || e.key === "ArrowRight") { headT = [clamp(headT[0] + (e.key === "ArrowLeft" ? 0.015 : -0.015), -0.045, 0.045), headT[1]]; wake(); }
  else if (e.key === "+" || e.key === "=" || e.key === "-") { leanT = clamp(leanT * (e.key === "-" ? 0.9 : 1.1), 1, LEAN_MAX); wake(); }
});
addEventListener("keyup", (e) => { if (e.key === " " || e.key === "Enter") hold(false); });
addEventListener("blur", () => hold(false));

$("side").addEventListener("click", () => {
  const at = ms, r = rate;
  shadeT = 0; autoOpen = false; wake();
  const wait = () => {
    if (shade > 0.01) return setTimeout(wait, 60);
    fl.side = fl.side === "L" ? "R" : "L"; cut = true; said.clear(); noteAt = 0; ephemeris(true); words(); R.invalidate(); adapt = 2.4;
    setTimeout(() => { shadeT = 1; wake(); }, 350);
  };
  wait();
});
$("now").addEventListener("click", () => {
  const f = fl;
  change(() => { const el = realNow() - f.departMs; return el > 0 && el < f.ms * 0.98 ? f : sunsetNow(f); });
});

// ---- the ticket
const flights = CITIES.filter((c) => c.code).sort((a, b) => a.name.localeCompare(b.name));
for (const id of ["from", "to"]) for (const c of flights) $(id).add(new Option(c.name, c.code));
function ask(on) {
  $("ticket").hidden = !on;
  body.classList.toggle("asking", on);
  $("change").setAttribute("aria-expanded", on);
  if (on) {
    $("from").value = fl.from.code; $("to").value = fl.to.code;
    $("left").value = clockIn(fl.departMs, fl.from.tz); timed = false; answer();
    $("from").focus({ preventScroll: true });
  } else $("change").focus({ preventScroll: true });
}
const clockIn = (m, tz) => new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(m);
$("change").addEventListener("click", () => ask(true));
$("close").addEventListener("click", () => ask(false));
$("any").addEventListener("click", () => { ask(false); history.replaceState(null, "", location.pathname); change(() => sunsetNow(fl)); });
addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("ticket").hidden) ask(false); });
// Where they are, said while you are still choosing. A time nobody has typed follows the cities, so that there is always somebody up there.
let timed = false;
const span = (x) => { const m = Math.max(1, Math.round(x / 60000)), h = Math.floor(m / 60); return h ? `${h} h ${m % 60} min` : `${m} minute${m > 1 ? "s" : ""}`; };
const landedText = (over) => `By our reckoning they landed ${over > 5400e3 ? "about " + Math.round(over / 3600e3) + " hours" : span(over)} ago.`;
function answer() {
  const a = byCode[$("from").value], b = byCode[$("to").value], now = realNow();
  if (a === b) return void ($("answer").textContent = "That is a short flight. Pick two cities.");
  if (!timed && (a !== fl.from || b !== fl.to)) $("left").value = clockIn(now - makeFlight(a, b, 0).ms * 0.45, a.tz);
  if (!$("left").value) return void ($("answer").textContent = "");
  const [h, m] = $("left").value.split(":").map(Number), f = makeFlight(a, b, lastTimeIn(now, a.tz, h, m)), left = f.departMs + f.ms - now;
  if (left < 0) return void ($("answer").textContent = landedText(-left));
  const p = positionAt(f, now), near = nearestPlace(p), sea = seaBelow(p), wet = !isLand(p.lat * R2D, p.lon * R2D);
  const where = near.km > 200 && wet && sea.s < 1.15 ? `over ${sea.name}` : near.km < 60 ? `over ${near.place.name}` : `${km(near.km)} km from ${near.place.name}`;
  $("answer").textContent = `Now ${where}, where it is ${clockAt(now, p).text}. About ${span(left)} to go.`;
}
for (const id of ["from", "to"]) $(id).addEventListener("change", answer);
$("left").addEventListener("input", () => { timed = true; answer(); });
$("ticket").addEventListener("submit", (e) => {
  e.preventDefault();
  const a = byCode[$("from").value], b = byCode[$("to").value], [h, m] = ($("left").value || "0:0").split(":").map(Number), now = realNow();
  if (a === b) return void ($("answer").textContent = "That is a short flight. Pick two cities.");
  const f = makeFlight(a, b, lastTimeIn(now, a.tz, h, m)), over = now - f.departMs - f.ms;
  if (over > 0) return void ($("answer").textContent = landedText(over));
  ask(false);
  history.replaceState(null, "", `?from=${a.code}&to=${b.code}&left=${Math.round(f.departMs / 60000)}`);
  change(() => { setTimeout(() => { say("The address of this page is now the way to this seat. Send it to them."); noteAt = performance.now() + 14000; }, 3500); return bestSide(f); });
});

// ---- sound
let sound = null;
$("sound").addEventListener("click", () => {
  sound ||= createSound();
  const on = sound.toggle();
  $("sound").setAttribute("aria-pressed", on);
});

// ---- opening
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { hold(false); rate = 1; stop(); sound?.hide(true); }
  else { sound?.hide(false); wake(); }
});
let rz = 0;
addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { if (ready) { layout(); wake(); } }, 60); });
canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); stop(); ready = false; setTimeout(() => location.reload(), 1500); });

function fail() {
  body.classList.add("failed");
  $("hint").textContent = "This browser cannot draw the view. The Sun is out there anyway.";
  $("hint").classList.add("on");
  $("side").hidden = $("sound").hidden = true;
}

async function open() {
  board(fromQuery() || sunsetNow(null, 0.35), true);
  if (!R) return fail();
  layout0();
  while (!R.ready()) await new Promise((r) => setTimeout(r, 30));
  try {
    R.finish();
    layout();
    const t0 = performance.now(); if (query.has('time')) console.log('linked', t0);
    for (const k of R.setup(small)) { if (query.has('time')) console.log(k.toFixed(2), Math.round(performance.now())); await new Promise((r) => requestAnimationFrame(r)); }
  } catch (err) { console.error(err); return fail(); }
  ready = true; if (query.has('time')) console.log('setup done', performance.now());
  if (query.has("shade")) { shade = shadeT = +query.get("shade"); autoOpen = false; adapt = 1; }
  canvas.classList.add("lit"); setTimeout(() => body.classList.add("lit-up"), 1200);
  sincePointer = performance.now();
  wake();
  setTimeout(() => { if (autoOpen) { shadeT = 1; wake(); } }, 2000);
  if (late) { say(late); noteAt = performance.now() + 14000; }
  setTimeout(hint, 7000);
}
function layout0() {
  const h = innerHeight, w = innerWidth, wh = h > w * 1.05 ? Math.min(h * 0.7, (w * 0.9) / 0.7) : h < 500 ? h * 1.1 : h * 0.95;
  document.documentElement.style.setProperty("--win", wh + "px");
  if (h > w * 1.05) document.documentElement.style.setProperty("--cy", Math.min(h * 0.5, wh * 0.5 + 46 + (h - wh) * 0.16) + "px");
}
// for tests
window.seat = { R, redraw(both) { if (both) drawOutside(0.03); drawInside(); }, get s() { return { ms, rate, shade, quality, f: pos.f, fl, sunAlt: sky.sun.alt * R2D, moonAlt: sky.moon.alt * R2D, lit: sky.moon.lit, lat: pos.lat * R2D, lon: pos.lon * R2D, track: pos.track * R2D, running, V: R.V, L: R.L }; }, strike() { nextFlash = 0; flashSeq = null; stormy = true; }, weather(d, c, i) { drift = d; cover = c; cirrus = i; cut = true; wake(); }, jump(minutes) { ms += minutes * 60000; ephemeris(true); wake(); } };
open();
