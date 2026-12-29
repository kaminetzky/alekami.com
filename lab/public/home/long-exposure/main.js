// The show: three exposures, then a long calm one, and the drone that comes when somebody draws a line.
import { chase } from "./chase.js";
import { DT, dice } from "./drone.js";
import { film } from "./film.js";
import { HOME, flight, home, signature } from "./flights.js";
import { LOOK as K } from "./look.js";
import { DECK, place } from "./place.js";
import { take } from "./shelf.js";
import { camera, hush, stars } from "./sky.js";

const canvas = document.getElementById("film"), wish = document.querySelector("#wish path"), caption = document.querySelector("footer");
const still = matchMedia("(prefers-reduced-motion: reduce)"), RAD = Math.PI / 180;
const ease = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

// First of all the plain print has to be on the screen: on a cold start the camera keeps the graphics card busy for a second.
await new Promise(go => { setTimeout(go, 400); try { new PerformanceObserver(go).observe({ type: "paint", buffered: true }); } catch { /* the clock will do */ } });
let cam = film(canvas);
let p, plain, sky, see, sigma, burn, clear;                  // the layout and what follows from it
let strokes = [], turn = 0, base = 0;                        // this exposure: what the lamp drew, and how far the stars have turned
let scene = null, since = 0, clock = 3.7;                    // what is going on, for how long, and the time of the lake
const now = { shut: 1, film: 1, lamp: null, drone: null, ring: null, time: 0, quiet: 0, deck: 0, at: 0 };
const X = x => p.jetty + x * p.S, Y = y => p.axis - y * p.S;

// ---------- light on film
const CAP = 4096, moves = new Float32Array(CAP * 9), A = [0, 0], B = [0, 0];
let used = 0, count = 0, fresh = true, soft = true;
const calm = () => scene === CALM && !now.drone?.spin;        // the drone stands on the jetty, and only the lake moves
const flush = () => { cam.expose(moves, used); used = 0; };
function move(x0, y0, x1, y1, r, g, b, lamp, size) {
  if (used === CAP) flush(); const i = 9 * used++, m = moves;
  m[i] = x0; m[i + 1] = y0; m[i + 2] = x1; m[i + 3] = y1; m[i + 4] = r; m[i + 5] = g; m[i + 6] = b; m[i + 7] = lamp; m[i + 8] = size;
}

// The stars, from one turn of the sky to another (degrees), in steps so short that an arc looks round.
function shine(from, to) {
  for (; to - from > 1.5; from += 1.5) shine(from, from + 1.5);
  const e = K.star * (p.tall ? .5 : 1) * (to - from) * RAD * 60 * p.size, w = K.starWidth * (p.tall ? .7 : Math.max(.75, Math.sqrt(p.size)));
  if (e <= 0) return;
  for (const s of sky) {
    if (!see(s, (base + from) * RAD, A) || !see(s, (base + to) * RAD, B)) continue;
    if (Math.max(A[0], B[0]) < -5 || Math.min(A[0], B[0]) > p.W + 5 || Math.max(A[1], B[1]) < -5) continue;
    // The pole star stands still, so its light would pile up in one point without end.
    const k = s.e * e * (s.d > 1.57 ? 8 / (8 + from) : 1) * (named ? clear((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, s) : 1);
    move(A[0], A[1], B[0], B[1], s.c[0] * k, s.c[1] * k, s.c[2] * k, 0, s.m < 2 ? w * 1.25 : w);
  }
  fresh = true;
}
// In the calm they creep: laying them on the film a few times a second is enough.
let owed = 0, named = true;                                  // and whether this film is for the name, or for what a finger draws
const sweep = (dt, rate) => { owed += rate * dt; if (calm() && (count + 1) % 6) return; shine(turn, turn + owed); turn += owed; owed = 0; };

// The planks remember the light that fell on them, as long as the shutter is open.
function planks(x, h, e) { const w = .0012 * e / (h * h + .03); now.at = (now.at * now.deck + x * w) / (now.deck + w); now.deck += w; }
// The lamp gives the same light in every tick, so the line is brighter where the drone is slow.
function write(s, tick) {
  const l = s.log, end = Math.min(tick, s.n - 1); if (end <= s.to) return;
  for (let i = s.to + 1; i <= end; i++) { const e = s.lamp ? s.lamp[i] : 1; if (e > 0) move(X(l[5 * i - 5]), Y(l[5 * i - 4]), X(l[5 * i]), Y(l[5 * i + 1]), 0, 0, 0, burn * e * s.gain, sigma); if (e > 0 && l[5 * i] < .3) planks(l[5 * i], l[5 * i + 1] - DECK, e); }
  s.to = end; fresh = soft = true;
}
const stroke = (f, lamp, to = 0, gain = 1) => { const s = { log: f.log, n: f.n, lamp, from: to, to, gain }; strokes.push(s); return s; };

// A new piece of film. The sky goes on from where it is, and has already drawn its first short arcs, so no picture begins bald.
function open(name = true) {
  wish.setAttribute("d", ""); base += turn; turn = 5; owed = 0; named = name; strokes = []; now.ring = now.lamp = null; now.film = 1; now.deck = 0;
  cam.clear(); shine(0, turn); fresh = soft = true;
}
// The window changed: everything that this exposure has seen is laid on the new film at once.
function again() {
  cam.clear(); now.deck = 0; shine(0, turn);
  for (const s of strokes) { const to = s.to; s.to = s.from; write(s, to); }
  flush(); fresh = soft = true;
}
function paint(all) {
  flush(); now.time = clock;
  if (soft) { cam.soften(); soft = false; }
  if (all || fresh) { cam.sky(now); fresh = false; }
  cam.lake(now);
}

// ---------- the drone
const brains = {}, last = () => (brains.last || take("last")).g; // from the school, or from the shelf
const pick = k => brains.tall === p.tall && brains[k] || take((p.tall ? "tall" : "wide") + k[0].toUpperCase() + k.slice(1));
// Where it is at a tick of a flight, between two rows.
function at(f, t) {
  const i = Math.min(f.n - 1, Math.max(0, t | 0)), j = Math.min(f.n - 1, i + 1), k = Math.min(1, Math.max(0, t - i)), v = o => f.log[5 * i + o] + (f.log[5 * j + o] - f.log[5 * i + o]) * k;
  return { x: v(0), y: v(1), a: v(2) };
}
const parked = () => ({ x: HOME[0], y: HOME[1], a: 0, spin: 0, seen: 1 });
const glow = (d, power) => { now.lamp = power > 0 ? { x: X(d.x), y: Y(d.y), power } : null; };

// Droplets that catch the light of the lamp for a moment, and a ring on the water.
function splash(x) {
  const drop = () => {
    const u = (Math.random() - .5) * 2.6, v = 1.3 + 2 * Math.random(), n = Math.ceil(v / 9.81 * 2 / DT) + 1, e = .05 + .22 * Math.random() ** 2, log = new Float32Array(n * 5), lamp = new Float32Array(n);
    for (let i = 0; i < n; i++) { const t = i * DT; log[5 * i] = x + u * t; log[5 * i + 1] = Math.max(0, v * t - 4.905 * t * t); lamp[i] = e * Math.exp(-t / .3); }
    return stroke({ log, n }, lamp);
  };
  const drops = Array.from({ length: 14 }, drop);
  return { x, age: 0, power: .16, step(s) { now.ring = this; this.age = s; for (const d of drops) write(d, Math.floor(s / DT)); glow({ x, y: -.03 - .2 * s }, s < .7 ? 1.5 * Math.exp(-s / .13) : 0); } };
}

// ---------- the scenes. Each has start() and go(seconds since then, step), and says itself what comes next.
function start(s) { scene = s; since = 0; s.start(); }
// The shutter: the picture blinks, and there is a new film behind it. It opens again in the frame loop.
const cut = next => { scene = { dark: true, go(s) { now.shut = Math.max(0, 1 - s / .07); if (s > .08) start(next); } }; since = 0; };

// The finished picture, before anything has been learned here. It stays while the drone makes its first hop under it.
const PRINT = {
  start() { turn = 34; named = true; now.film = now.shut = 1; strokes = []; const f = flight(take("last").g, plain, 2); stroke(f, plain.lamp).to = f.n - 1; now.drone = parked(); again(); },
  go(s, dt) { sweep(dt, .5); if ((s > .7 && brains.first) || s > 1.6) start(FIRST); },
};
// It gets off the jetty, does not know what it is doing, and falls into the lake. Nearly in real time.
const FIRST = {
  start() { const b = pick("first"); this.f = flight(b.g, plain, b.wind); this.s = stroke(this.f, null); this.fast = 60 * Math.min(1.35, Math.max(1, this.f.n / 84)); this.wet = null; },
  go(s, dt) {
    sweep(dt, .5); const f = this.f, t = (s - .15) * this.fast;
    if (t < f.n - 1) { const d = at(f, t); write(this.s, Math.floor(t)); now.drone = { ...d, spin: ease(0, .2, s), seen: 1 }; glow(d, ease(0, .12, s)); return; }
    if (!this.wet) { write(this.s, f.n); now.drone = null; this.at = s; this.wet = splash(f.log[5 * (f.n - 1)]); }
    this.wet.step(s - this.at); if (s - this.at > .5) cut(SECOND);
  },
};
// Nearly a word. Writing goes by quickly; when it loses the line, time slows down, and the fall is seen as it happens.
const SECOND = {
  start() {
    open(); const b = pick("second"), f = this.f = flight(b.g, plain, b.wind); this.t = plain.on - 1; this.s = stroke(f, plain.lamp, this.t); this.wet = null;
    let i = f.n - 1; while (i > plain.on && Math.hypot(f.log[5 * i] - plain.x[i], f.log[5 * i + 1] - plain.y[i]) > .3) i--; this.lost = i;
  },
  go(s, dt) {
    sweep(dt, 1.7); const f = this.f;
    if (this.t < f.n - 1) {
      const rate = Math.max(80, Math.min(ease(-.05, .15, s) * (this.lost - plain.on) / 1.05, 80 + 8 * (this.lost - 8 - this.t))); this.t = Math.min(f.n - 1, this.t + rate * dt);
      const d = at(f, this.t); write(this.s, Math.floor(this.t)); now.drone = { ...d, spin: 1, seen: ease(420, 160, rate) }; glow(d, plain.lamp[this.t | 0]); return;
    }
    if (!this.wet) { now.drone = null; this.at = s; this.wet = splash(f.log[5 * (f.n - 1)]); }
    this.wet.step(s - this.at); if (s - this.at > .45) cut(THIRD);
  },
};
// The signature. A minute of flight goes by in three and a half seconds, and the light is there from the first moment. After the
// tail of the y time slows down: one sees the drone rise to the pole star and set the dot on the i.
const THIRD = {
  start() { open(); if (!this.set) this.plan(); this.set = false; this.t = this.c.on - 1; this.s = stroke(this.f, this.c.lamp, this.t); this.lean = 0; this.fade = this.soft; this.soft = false; if (this.fade) now.film = 0; },
  plan(from) { this.hand = 1 + Math.random() * 1e6 | 0; this.fly(from); },
  fly(from) { this.c = signature(p, {}, dice(this.hand), from); this.f = flight(last(), this.c, this.hand, from && { start: [from[0], from[1], from[2] || 0, from[3] || 0, from[4] || 0, 0] }); },
  go(s, dt) {
    const f = this.f, c = this.c, full = (c.tail - c.on) / 3.2, end = f.n - 1; now.film = this.fade ? ease(0, .3, s) : 1;
    const rate = this.t < c.dot ? Math.min(full * ease(-.12, .25, s), 84 + 3.6 * (c.dot - this.t)) : 62; this.t = Math.min(end, this.t + rate * dt);
    const d = at(f, this.t), slow = ease(500, 200, rate); sweep(dt, 1.7 * (1 - .8 * slow)); write(this.s, Math.floor(this.t)); glow(d, c.lamp[this.t | 0]);
    // Time runs so fast here that of the drone itself only a shadow is left.
    this.lean += (d.a - this.lean) * Math.min(1, dt * (9 + 30 * slow)); now.drone = { ...d, a: this.lean, spin: 1, seen: .3 + .7 * slow };
    if (this.t >= end) { CALM.from = f.end; CALM.left = 22; start(waiting.length ? DRAW : CALM); }
  },
};
// The shutter stays open. As soon as the dot is set, the whole sky turns around it, and then it goes on so slowly that one hardly
// sees it. The drone flies home under its line, the lake breathes, the arcs grow.
const CALM = {
  left: 0,                                                   // degrees that the sky still has to turn. A touch only interrupts it
  start() { now.lamp = null; now.film = 1; this.leave(); },
  leave() { const e = this.from; this.f = flight(last(), home(p, e[0], e[1], e[2], e[3]), THIRD.hand + 5, { start: e }); },
  go(s, dt) {
    const w = 7 * ease(0, .8, s) * Math.min(1, this.left / 9); this.left -= w * dt; sweep(dt, .12 + w); const f = this.f, t = s * 78;
    if (t < f.n + 60) { // the last centimetres are led by hand, so that it stands on the wood
      const d = at(f, t), e = at(f, t + 1), k = ease(f.n - 25, f.n - 1, t); fresh = true;
      now.drone = { x: d.x + (HOME[0] - d.x) * k, y: d.y + (HOME[1] - d.y) * k, a: d.a * (1 - k), spin: ease(f.n + 45, f.n, t), seen: 1, u: (e.x - d.x) / DT, v: (e.y - d.y) / DT };
    } else now.drone = parked();
    if (s > 180) start(AGAIN);
  },
};
// The exposure ends: the old light burns down like embers while the drone is already on its way to the first letter.
const AGAIN = {
  start() { wish.setAttribute("d", ""); this.from = this.hover; this.hover = null; THIRD.plan(this.from); if (THIRD.f.wet) return cut(THIRD); this.time = this.from ? Math.min(1.8, .8 + THIRD.c.on * .003) : 1.5; },
  go(s, dt) {
    sweep(dt, .12); const u = Math.min(1, s / this.time), d = at(THIRD.f, (THIRD.c.on - 1) * (this.from ? ease(-.15, 1, u) : u * u * (1.6 - .6 * u))); fresh = true;
    now.film = (1 - ease(0, .92, u)) ** 2.5; now.drone = { ...d, spin: this.from ? 1 : ease(-.3, .25, s), seen: 1 - .7 * ease(.6, 1, u) };
    if (u >= 1) { THIRD.set = THIRD.soft = true; start(THIRD); }
  },
};

// ---------- the gesture: somebody draws a line, and the drone comes and flies it. Who only touches the sky gets one more
// star there, next to the name.
let waiting = [];                                            // touched places that the drone has not been told about yet
const DRAW = {
  // In metres, and whether it is in the sky or in the lake: there one leads the reflection, and the drone flies above it.
  point(x, y) { const m = (p.axis - y) / p.S; const a = (x - p.jetty) / p.S; return [a, Math.max(a < .2 ? .45 : .32, Math.abs(m)), m < 0 ? -1 : 1]; }, // over the planks a little higher
  begin(x, y) { const l = { raw: [this.point(x, y)], done: false }; if (scene === this && !this.keep) this.drone.lines.push(l); else { waiting = []; this.line = l; cut(this); } return l; },
  touch(x, y) {
    const [a, b, m] = this.point(x, y), r = .035, l = { raw: Array.from({ length: 17 }, (_, i) => [a + r * Math.sin(i * .3927), b + r * Math.cos(i * .3927), m]), done: true, dot: true };
    if (scene === this) this.drone.lines.push(l); else { waiting.push(l); if (scene === CALM) start(this); }
  },
  start() {
    this.idle = 0; this.wet = null; this.keep = !this.line;
    if (this.keep) { // on the same film: it comes from where it is
      const d = now.drone; this.drone = chase(last(), Math.random() * 1e6 | 0, [d.x, d.y, d.u || 0, d.v || 0, d.a, 0]); this.drone.lines.push(...waiting); waiting = []; return;
    }
    open(false); const q = this.line.raw[0], side = X(q[0]) > p.W * .3 ? 1 : -1; 
    this.drone = chase(last(), Math.random() * 1e6 | 0, [q[0] - 1.2 * side, Math.max(.5, q[1] - .5)]); this.drone.lines.push(this.line); this.line = null;
  },
  // What is still to be flown stays as a hairline under the finger.
  hair(l) {
    if (l.dot) { const [a, b, m] = l.raw[4], x = X(a - .035).toFixed(1), y = (p.axis - m * b * p.S).toFixed(1); return `M${x} ${y}m-5 0a5 5 0 1 0 10 0a5 5 0 1 0-10 0`; }
    const w = l.dark === false ? l.way.slice(Math.max(0, Math.floor(l.at / l.step))) : l.raw;
    return w.length > 1 ? "M" + w.map(q => X(q[0]).toFixed(1) + " " + (p.axis - q[2] * q[1] * p.S).toFixed(1)).join("L") : "";
  },
  go(s, dt) {
    sweep(dt, this.keep ? .12 : .9); if (this.wet) { this.wet.step(s - this.at); if (s - this.at > 1) cut(THIRD); return; }
    const o = this.drone.step(dt), d = this.drone.s; now.drone = { x: d[0], y: d[1], a: d[4], spin: 1, seen: .9 }; glow(now.drone, o.lit ? 1 : 0); fresh = true;
    if (o.lit) write(stroke(o, null, 0, o.dot ? .5 : 2.2), o.n - 1);
    if (o.wet) { now.drone = null; this.at = s; this.wet = splash(d[0]); }
    wish.setAttribute("d", this.drone.lines.map(l => this.hair(l)).join(""));
    this.idle = o.busy || finger ? 0 : this.idle + dt; if (this.keep && this.idle > .3) { wish.setAttribute("d", ""); CALM.from = Float64Array.from(d); start(CALM); } else if (this.idle > 2.4) { AGAIN.hover = Array.from(d.slice(0, 5)); start(AGAIN); }
  },
};
let finger = null;
canvas.addEventListener("pointerdown", e => { if (finger || e.button > 0 || !cam || still.matches) return; finger = { id: e.pointerId, x: e.clientX, y: e.clientY, line: null }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener("pointermove", e => {
  if (e.pointerId !== finger?.id) return;
  if (!finger.line) { if (Math.hypot(e.clientX - finger.x, e.clientY - finger.y) < 7) return; finger.line = DRAW.begin(finger.x, finger.y); }
  const all = e.getCoalescedEvents?.() || []; for (const q of all.length ? all : [e]) finger.line.raw.push(DRAW.point(q.clientX, q.clientY));
});
for (const what of ["pointerup", "pointercancel"]) canvas.addEventListener(what, e => {
  if (e.pointerId !== finger?.id) return;
  if (finger.line) finger.line.done = true; else if (what === "pointerup" && scene !== PRINT) { if (scene === FIRST || scene === SECOND) cut(THIRD); else if (scene !== AGAIN) DRAW.touch(finger.x, finger.y); }
  finger = null;
});

// ---------- the school
(() => {
  if (still.matches || !cam) return; let w = null; const late = () => { w?.terminate(); w = null; };
  try {
    w = new Worker(new URL("./school.js", import.meta.url), { type: "module" }); w.onerror = late;
    w.onmessage = e => { const m = e.data; if (m.g && (m.what === "last" || m.score > .15)) brains[m.what] = m; if (m.what === "last") late(); };
    setTimeout(late, 9000); brains.tall = innerWidth < innerHeight * .95; w.postMessage({ W: innerWidth, H: innerHeight, seed: 1 + Math.random() * 1e8 | 0 });
  } catch { late(); }
})();

// ---------- the window
let low = false;                                             // a slow device: fewer pixels, thirty pictures a second
function layout() {
  const W = canvas.clientWidth || innerWidth, H = canvas.clientHeight || innerHeight, was = p; p = place(W, H);
  const full = Math.min(devicePixelRatio || 1, 2);            // never so few that the thin lines go soft
  if (!cam.resize(p, Math.min(low ? Math.max(.6 * full, Math.min(full, p.tall || H < 500 ? 1.5 : 1)) : full, Math.sqrt(6e6 / (W * H))))) return false;
  sky = stars(p, K.count); see = camera(p); sigma = K.width * (p.tall ? Math.max(.62, p.unit / .539 * 1.15) : Math.max(.7, p.unit / .539));
  now.quiet = caption.getBoundingClientRect().top + 12;      // from this row on the mirrored light keeps away from the words
  if (was?.tall !== p.tall) plain = signature(p);
  clear = hush(p, plain);
  burn = .4 * K.lamp * plain.speed * p.S * sigma * 2.5066 * DT;
  if (was && was.tall !== p.tall) flip();
  return true;
}
// From wide to upright or back: the name is set in another way, so it is flown again, and what was on the film is there at once.
function flip() {
  if (scene === PRINT || scene === FIRST) start(PRINT); else if (scene === SECOND || scene === AGAIN) cut(THIRD);
  else if (scene === THIRD) { strokes = []; THIRD.fly(); THIRD.t = Math.min(THIRD.t, THIRD.f.n - 1); THIRD.s = stroke(THIRD.f, THIRD.c.lamp, THIRD.c.on - 6); THIRD.s.to = THIRD.t | 0; }
  else if (scene === CALM || (scene === DRAW && DRAW.keep)) { strokes = []; THIRD.fly(); stroke(THIRD.f, THIRD.c.lamp).to = THIRD.f.n - 1; CALM.from = THIRD.f.end; if (scene === DRAW) start(CALM); else CALM.leave(); }
}
function refit() { if (!cam || !layout()) return; again(); paint(true); }

// ---------- the frame
let id = 0, painted = 0, late = 0, beat = 16.7, rest = null;
function frame(t) {
  id = requestAnimationFrame(frame); const quiet = calm(), gap = t - painted;
  if (rest) { painted = t; rest.push(gap); if (rest.length === 7) judge(); return; }
  if (gap < (quiet || low ? 30 : 12)) return;                 // for a lake at dusk thirty pictures a second are enough
  const step = Math.min(.1, gap / 1000); painted = t; clock += step; since += step;
  if (!quiet && !low && (late = gap > beat * 1.56 ? late + 1 : Math.max(0, late - .3)) > 14) rest = [];
  scene.go(since, step); if (!scene.dark) now.shut = Math.min(1, now.shut + step / .15);
  if (quiet && ++count % 6) { fresh = false; paint(false); } else paint(true);
}
// Frames are late. Is the device slow, or does it save power and gives thirty a second to everybody? For a moment nothing is
// drawn: if the frames still come slowly, that is simply the beat here. If not, the drawing gets cheaper, once.
function judge() { const g = rest.slice(2).sort((a, b) => a - b)[2]; rest = null; late = 0; if (g > 26 && beat < 26) beat = g; else { low = true; refit(); } }
function go() { if (id || document.hidden || !scene || still.matches || !cam) return; painted = performance.now(); rest = null; id = requestAnimationFrame(frame); }
function halt() { cancelAnimationFrame(id); id = 0; }
// The plain print stays until the first picture is really finished, however long the graphics card takes for it.
const done = () => new Promise(r => {
  const { gl } = cam, mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), t = performance.now(); gl.flush();
  const look = () => !mark || gl.getSyncParameter(mark, gl.SYNC_STATUS) === gl.SIGNALED || performance.now() - t > 4000 ? r() : setTimeout(look, 8); look();
});
async function appear() { paint(true); await done(); if (cam) { document.body.classList.add("live"); go(); } }
function show() { document.body.classList.toggle("still", still.matches); start(PRINT); appear(); }

if (cam && layout()) {
  show();
  addEventListener("resize", refit);
  document.addEventListener("visibilitychange", () => document.hidden ? halt() : go());
  still.addEventListener?.("change", () => { halt(); show(); });
  // Phones take the graphics memory away from pages in the background. Until it is back, the plain print is there.
  canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); halt(); cam = null; document.body.classList.remove("live"); });
  canvas.addEventListener("webglcontextrestored", () => { cam = film(canvas); if (cam && layout()) { again(); appear(); } });
}
