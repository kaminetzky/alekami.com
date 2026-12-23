import { A, H, LAYOUTS, activeArea, curl, frame, lockPose, makeTracer, pictureRect, sunDir, under } from "./optics.js";
import { PEN, blank, clean, drawing, pack, trace, unpack, word } from "./ink.js";
import { Renderer } from "./render.js";

const $ = id => document.getElementById(id), canvas = $("c"), pencil = $("pencil"), panel = $("panel"), input = $("word"), lift = $("lift");
const calm = matchMedia("(prefers-reduced-motion: reduce)"), touch = matchMedia("(pointer: coarse)").matches, rad = Math.PI / 180;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// ---- the scene for this window ----
let S = null, W = 0, HH = 0, dpr = 1;
const TIERS = [
  { px: 4.6e6, dpr: 2, rays: 320, map: 1280, ss: 4, color: true }, { px: 3e6, dpr: 1.6, rays: 288, map: 1152, ss: 3, color: true },
  { px: 1.8e6, dpr: 1.3, rays: 240, map: 896, ss: 2, color: true }, { px: 1.1e6, dpr: 1, rays: 176, map: 640, ss: 2, color: false }, { px: 6e5, dpr: .75, rays: 128, map: 512, ss: 1, color: false }];
let tier = touch ? 1 : 0, gl = null;

function stage() {
  W = innerWidth; HH = innerHeight; const name = W / HH > 1.05 ? "wide" : "tall", l = LAYOUTS[name], lock = lockPose(l), sun = sunDir(l), r = pictureRect(l), low = HH < 480 && name === "wide";
  const el = (name === "wide" ? 56 : 58) * rad, f = [0, Math.cos(el), -Math.sin(el)], right = [1, 0, 0], up = [0, Math.sin(el), Math.cos(el)];
  const mid = [r.cx / 2, r.cy / 2, 5], eye = [mid[0], mid[1] - f[1] * 112, mid[2] - f[2] * 112];
  const P = p => { const d = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]], z = dot(d, f); return [dot(d, right) / z, dot(d, up) / z]; };
  const g = frame(lock.tx, lock.ty), pts = [];
  for (const x of [-A, A]) for (const y of [-A, A]) for (const z of [-H, H]) { const p = [0, 1, 2].map(i => g.u[i] * x + g.v[i] * y + g.n[i] * z + (i === 2 ? lock.z : 0)), d = -p[2] / sun[2]; pts.push(P(p), P([p[0] + sun[0] * d, p[1] + sun[1] * d, 0])); }
  const x0 = Math.min(...pts.map(p => p[0])), x1 = Math.max(...pts.map(p => p[0])), y0 = Math.min(...pts.map(p => p[1])), y1 = Math.max(...pts.map(p => p[1]));
  // Room to leave free, in pixels: left, right, top, bottom.
  const m = name === "tall" ? [18, 18, 58, Math.max(150, HH * .17)] : low ? [Math.max(236, W * .16), 84, 12, 14] : [W * .055, W * .06, HH * .06, HH * .05];
  const sx = [m[0] / W * 2 - 1, 1 - m[1] / W * 2], sy = [m[3] / HH * 2 - 1, 1 - m[2] / HH * 2], asp = W / HH;
  const tx = Math.max((x1 - x0) / (sx[1] - sx[0]), asp * (y1 - y0) / (sy[1] - sy[0])), ty = tx / asp;
  const view = [tx, ty, (x0 + x1) / 2 - tx * (sx[0] + sx[1]) / 2, (y0 + y1) / 2 - ty * (sy[0] + sy[1]) / 2];
  const old = S?.name; S = { name, l, lock, sun, rect: r, area: activeArea(l), eye, f, r: right, u: up, view, P, aspect: r.w / (r.d * Math.sin(el)), win: name === "wide" ? [.54, -.842, low ? 34 : 27.5, .75] : [.46, -.888, 27, .75] };
  resize(); if (old !== name) { surface = null; if (worker) order(); }
  dirty = true;
}
function resize() {
  const t = TIERS[tier]; dpr = Math.min(devicePixelRatio || 1, t.dpr, Math.sqrt(t.px / (W * HH)));
  if (tier === 0 && (devicePixelRatio || 1) < 1.5) dpr = devicePixelRatio || 1;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(HH * dpr); gl?.setQuality(t);
  const d = Math.min(2, devicePixelRatio || 1); pencil.width = W * d; pencil.height = HH * d; sketch(); dirty = true;
}
const screen = p => { const [x, y] = S.P(p); return [((x - S.view[2]) / S.view[0] * .5 + .5) * W, (.5 - (y - S.view[3]) / S.view[1] * .5) * HH]; };
function onTable(px, py) { const nx = (px / W * 2 - 1) * S.view[0] + S.view[2], ny = (1 - py / HH * 2) * S.view[1] + S.view[3], d = [0, 1, 2].map(i => S.f[i] + S.r[i] * nx + S.u[i] * ny), t = -S.eye[2] / d[2]; return [S.eye[0] + d[0] * t, S.eye[1] + d[1] * t]; }
const toPicture = (px, py) => { const [x, y] = onTable(px, py), r = S.rect; return [(x - r.cx) / r.w + .5, .5 - (y - r.cy) / r.d]; };
const fromPicture = (x, y) => screen([S.rect.cx + (x - .5) * S.rect.w, S.rect.cy + (.5 - y) * S.rect.d, 0]);

// ---- what is in the glass ----
let made = unpack(location.hash), shared = !!made, worker = null, id = 0, N = 256, queue = [], surface = null, from = null, to = null, mix = 1, version = 0, grinding = false, slow = 0;
const picture = () => !made ? null : made.word ? word(made.word, N, S.aspect) : made.strokes.length ? drawing(made.strokes, N, S.aspect) : blank(N);
function order() { if (!worker) return; grinding = true; slow = performance.now(); worker.postMessage({ id: ++id, layout: S.name, n: N, aspect: S.aspect, picture: picture() }); }
function deliver(e) {
  const m = e.data; if (m.id !== id || m.layout !== S.name) return;
  if (m.step === 0 && slow && performance.now() - slow > 900 && N === 256 && !document.hidden) { N = 128; surface = null; queue = []; order(); return; }
  if (m.n !== N) return; queue.push(m); dirty = true;
}
// The surfaces come faster or slower than they should be seen; they are played at an even pace, one flowing into the next.
let since = 0;
// Before anything is ground, the top is as gently uneven as the underside.
function swell() { const h = new Float32Array(N * N), o = [0, 0, 0], a = S.area; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) h[j * N + i] = 1.5 * under(2 - a.v0 - (a.v1 - a.v0) * j / N, a.u0 + (a.u1 - a.u0) * i / N, o)[0]; return h; }
function flow(dt) {
  if (!surface) { surface = swell(); from = surface.slice(); to = surface.slice(); mix = 1; version++; }
  if (mix >= 1 && queue.length) { from.set(surface); const m = queue.shift(); to.set(m.h); mix = 0; since = m.step; if (m.last) { grinding = false; settled(); } }
  if (mix < 1) { mix = Math.min(1, mix + dt / (calm.matches ? .02 : since < 7 ? .17 : .085)); const k = mix * mix * (3 - 2 * mix), n = surface.length; for (let i = 0; i < n; i++) surface[i] = from[i] + (to[i] - from[i]) * k; version++; }
}

// ---- holding the glass ----
// Its pose is told as a distance from the one that works: lean x, lean y, spin, and centimetres along the sunbeam.
const pose = [-.3, .26, -.24, 3.5], speed = [0, 0, 0, 0], goal = [...pose];
let mode = shared ? "hunt" : "show", clock = 0, touched = false, last = 0, idle = 0, round = 0, tries = 0, dirty = true, found = false, drawMode = false, seen = false;
const OFF = [[-.3, .26, -.24, 3.5], [.36, .2, .36, 4.5], [-.36, -.2, -.3, -4], [.16, -.38, .3, 5]];
const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
if (shared) { pose.splice(0, 4, -.42, .4, 0, 5.5); goal.splice(0, 4, ...pose); }
if (calm.matches && !shared) { pose.fill(0); goal.fill(0); mode = "rest"; }

function perform(dt) {
  clock += dt; const IN = round ? 5.2 : 4.3, HOLD = round ? 6.5 : 7, OUT = 4.6, t = clock; let e;
  if (t < IN) e = 1 - ease(t / IN); else if (t < IN + HOLD) { e = 0; if (!seen) { seen = true; reveal(); } } else e = ease((t - IN - HOLD) / OUT);
  const k = OFF[(t < IN + HOLD ? round : round + 1) % OFF.length], a = (1 - e) * 1.1, c = Math.cos(a), s = Math.sin(a), b = .006 * (1 - e);
  goal[0] = (k[0] * c - k[1] * s) * e + b * Math.sin(t * .9); goal[1] = (k[0] * s + k[1] * c) * e + b * Math.cos(t * .7); goal[2] = k[2] * e; goal[3] = k[3] * e + .06 * (1 - e) * Math.sin(t * .8);
  if (t > IN + HOLD + 1 && round === 0 && !touched) say("hint");
  if (t > IN + HOLD + OUT) { clock = 0; round++; if (round > 14) { mode = "rest"; goal.fill(0); } }
}
const away = () => Math.hypot(pose[0] / .13, pose[1] / .13, pose[2] / .16, pose[3] / 2.6);
function step(dt) {
  if (mode === "show") perform(dt);
  else if (mode === "hunt" && !calm.matches) { clock += dt; goal[0] = -.42 + .035 * Math.sin(clock * .7); goal[1] = .4 + .035 * Math.sin(clock * .53 + 1); goal[3] = 5.5; }
  else if (mode === "hold" || mode === "rest") goal.fill(0);
  if (mode === "user" && idle > -1e8) goal[2] *= Math.exp(-dt * 1.6);
  if (mode === "user" && !pointers.size) {
    idle += dt; if (away() < 1 + Math.min(1.2, tries * .12) && idle > .12) { goal.fill(0); if (away() < .1 && !found) { found = true; if (shared) { say("found"); reveal(); } } }
    if (idle > (shared && !found ? 1e9 : 16) && !calm.matches && !drawMode && document.activeElement !== input) { mode = "show"; clock = 0; from4(); }
  }
  if (mode === "hold" && !grinding && !drawMode && document.activeElement !== input && !calm.matches) { idle += dt; if (idle > 14) { mode = "show"; clock = 4.3 + 7; round = Math.max(1, round); } }
  const w = mode === "user" ? 11 : mode === "show" ? 7 : 4.2; let move = 0;
  for (let n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; n--;) for (let i = 0; i < 4; i++) { speed[i] += (w * w * (goal[i] - pose[i]) - 2 * w * speed[i]) * h; pose[i] += speed[i] * h; }
  for (let i = 0; i < 4; i++) move += Math.abs(speed[i]) + Math.abs(goal[i] - pose[i]); return move > 2e-5;
}
function from4() { OFF[round % OFF.length] = [...pose]; }
const lowest = () => 2.4 + A * Math.sin(Math.min(1.2, Math.hypot(S.lock.tx + goal[0], S.lock.ty + goal[1])));
function limit() {
  const t = Math.hypot(goal[0], goal[1]); if (t > 1) { goal[0] /= t; goal[1] /= t; }
  goal[3] = clamp(goal[3], (Math.max(5, lowest()) - S.lock.z) / -S.sun[2], (21 - S.lock.z) / -S.sun[2]);
}

// ---- one frame ----
let shownVersion = -1, state = null;
function describe(time) {
  const k = [S.lock.tx + pose[0], S.lock.ty + pose[1], pose[2]], g = frame(...k), s = S.sun, C = [-s[0] * pose[3], -s[1] * pose[3], S.lock.z - s[2] * pose[3]];
  // Where the light goes, roughly, so that the light map covers all of it.
  const t = makeTracer(S.l, { tx: k[0], ty: k[1], yaw: k[2], z: C[2] }), o = [0, 0, 0, 0]; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, far = 0, m = 0;
  const add = (x, y) => { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }, a = S.area, K = 13, du = (a.u1 - a.u0) / N, dv = (a.v1 - a.v0) / N;
  for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const p = 1 + Math.round((N - 3) * i / (K - 1)), q = 1 + Math.round((N - 3) * j / (K - 1)), w = q * N + p; t(a.u0 + (p + .5) * du, a.v0 + (q + .5) * dv, surface[w], (surface[w + 1] - surface[w - 1]) / 2 / du, (surface[w + N] - surface[w - N]) / 2 / dv, o); if (o[2]) { add(o[0] + C[0], o[1] + C[1]); far += o[3]; m++; } }
  let bx0 = 1e9, bx1 = -1e9, by0 = 1e9, by1 = -1e9; const ll = Math.hypot(1, 1);
  for (const x of [-A, A]) for (const y of [-A, A]) for (const z of [-H - .5, H + .9]) { const p = [0, 1, 2].map(i => C[i] + g.u[i] * x + g.v[i] * y + g.n[i] * z), q = S.P(p), X = (q[0] - S.view[2]) / S.view[0], Y = (q[1] - S.view[3]) / S.view[1]; bx0 = Math.min(bx0, X); bx1 = Math.max(bx1, X); by0 = Math.min(by0, Y); by1 = Math.max(by1, Y); const d = -p[2] / s[2]; add(p[0] + s[0] * d, p[1] + s[1] * d); }
  const half = Math.min(27, Math.max(x1 - x0, y1 - y0) / 2 + 1.2);
  return { g, C, sun: s, map: [(x0 + x1) / 2, (y0 + y1) / 2, half], throw: far / Math.max(1, m), cam: { eye: S.eye, r: S.r, u: S.u, f: S.f, view: S.view }, win: S.win, pic: [S.rect.cx, S.rect.cy], time, box: [bx0, by0, bx1, by1] };
}
const beat = []; let resting = 0;
function tick(now) {
  requestAnimationFrame(tick); if (document.hidden || !gl) return; const dt = Math.min(.05, (now - last) / 1000), real = now - last; last = now;
  try { if (!gl.ready()) return; } catch (e) { plain(e); return; }
  flow(dt); const moving = step(dt);
  if (!moving && !dirty && version === shownVersion) { resting++; return; } resting = 0;
  if (shownVersion !== version) { gl.setTop(surface, N, S.area); shownVersion = version; }
  dirty = false; state = describe(calm.matches ? 0 : now / 1000 % 60); const t = TIERS[tier]; gl.light(state, t.color); gl.view(state, tier === 0 && dpr < 1.5 ? 7 : t.ss); canvas.classList.add("on"); gauge();
  // Too slow for this machine: do less.
  if (real < 200) beat.push(real); if (beat.length > 45) { const s = [...beat].sort((a, b) => a - b)[22]; beat.length = 0; if (s > (touch ? 26 : 21) && tier < TIERS.length - 1) { tier++; resize(); } }
}
let gaugeText = "";
function gauge() {
  const z = S.lock.z - S.sun[2] * pose[3], y = 122 - z * 4.5, a = (S.name === "wide" ? S.lock.tx + pose[0] : -S.lock.ty - pose[1]) / rad, t = `translate(0 ${y.toFixed(1)}) rotate(${a.toFixed(1)} 32 0)`;
  if (t === gaugeText) return; gaugeText = t; lift.querySelector("rect").setAttribute("transform", t); lift.querySelector(".stem").setAttribute("d", `M32 121V${(y + 5).toFixed(1)}`); $("cm").textContent = Math.round(z) + " cm"; lift.setAttribute("aria-valuenow", Math.round(z)); lift.setAttribute("aria-valuetext", Math.round(z) + " centimetres");
}

// ---- words on the page ----
const LINES = {
  intro: "This is a piece of clear glass. That is its shadow.",
  hint: touch ? "Turn it with a finger, pinch to raise it. The picture has one angle and one height." : "Drag to turn it, scroll to raise it. The picture has one angle and one height.",
  word: "Somebody put a word in this glass. Turn it until you can read it.", art: "Somebody put a drawing in this glass. Turn it until you see it.",
  found: "There. Your turn.", grind: "Grinding.", done: "Nothing is printed on the glass. It only moves the light.", draw: "Draw on the light.",
  sent: "Link copied. Your friend gets the glass out of focus.", nocopy: "The link is in the address bar now.", saved: "Saved as an STL file. Nobody has tried it in a real workshop yet.",
};
let saying = "", sayTimer = 0;
function say(k) { if (saying === k) return; saying = k; const p = $("line"); p.classList.add("off"); clearTimeout(sayTimer); sayTimer = setTimeout(() => { p.textContent = LINES[k]; p.classList.remove("off"); }, 460); }
function reveal() { $("form").classList.add("on"); }
function settled() { $("send").hidden = !made || !(made.word || made.strokes?.length); if (saying === "grind") say(made ? "done" : "intro"); pencil.style.opacity = 0; clearTimeout(settled.t); settled.t = setTimeout(() => { fresh = []; sketch(); }, 1700); }

// ---- making a new one ----
let typing = 0, fresh = [], strokes = [], stroke = null;
function make(v) { made = v; shared = false; found = true; if (location.hash) history.replaceState(null, "", location.pathname + location.search); mode = "hold"; idle = 0; order(); $("send").hidden = !(v && (v.word || v.strokes.length)); }
input.addEventListener("input", () => { clearTimeout(typing); const t = clean(input.value).trim(); if (drawMode) setDraw(false); mode = "hold"; idle = 0; touched = true; typing = setTimeout(() => { if (t === (made?.word || "")) return; say("grind"); make(t ? { word: t } : null); }, 380); });
input.addEventListener("focus", () => { mode = "hold"; idle = 0; });
input.addEventListener("blur", () => scrollTo(0, 0));
$("form").addEventListener("submit", e => { e.preventDefault(); input.blur(); });
function setDraw(on) {
  drawMode = on; canvas.classList.toggle("draw", on); $("draw").textContent = on ? "Start over" : "Draw instead";
  if (on) { input.value = ""; strokes = []; fresh = []; sketch(); touched = true; make({ strokes: [] }); say("draw"); }
}
$("draw").onclick = () => setDraw(true);
function sketch() {
  const g = pencil.getContext("2d"), d = pencil.width / W; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, HH); const all = stroke ? [...fresh, stroke] : fresh; if (!all.length) return;
  g.lineCap = g.lineJoin = "round"; g.strokeStyle = "#4b525b"; trace(g, all, fromPicture, (x, y) => PEN * .8 * Math.abs(fromPicture(x, 1)[1] - fromPicture(x, 0)[1]));
}
$("send").onclick = async () => {
  const url = new URL(location.href); url.hash = pack(made); const link = url.href;
  if (touch && navigator.share) { try { await navigator.share({ title: "Clear Glass", text: "Turn the glass until you can read it.", url: link }); return; } catch (e) { if (e.name === "AbortError") return; } }
  try { await navigator.clipboard.writeText(link); say("sent"); } catch { history.replaceState(null, "", "#" + pack(made)); say("nocopy"); }
};
$("stl").onclick = () => {
  if (!surface) return; const K = 220, M = K + 1, a = S.area, top = [], bot = [], o = [0, 0, 0], tri = [];
  const at = (u, v) => { const du = u - clamp(u, a.u0, a.u1), dv = v - clamp(v, a.v0, a.v1), x = clamp((u - a.u0) / (a.u1 - a.u0) * N - .5, 0, N - 1.001), y = clamp((v - a.v0) / (a.v1 - a.v0) * N - .5, 0, N - 1.001), i = x | 0, j = y | 0, p = x - i, q = y - j, k = j * N + i, s = surface; return (s[k] * (1 - p) + s[k + 1] * p) * (1 - q) + (s[k + N] * (1 - p) + s[k + N + 1] * p) * q + curl(Math.abs(du)) + curl(Math.abs(dv)); };
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const u = (i / K * 2 - 1) * A, v = (j / K * 2 - 1) * A; top.push([u * 10, v * 10, (H + at(u, v)) * 10]); under(u, v, o); bot.push([u * 10, v * 10, (-H + o[0]) * 10]); }
  for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const q = j * M + i, r = q + 1, s = q + M, t = s + 1; tri.push(top[q], top[r], top[t], top[q], top[t], top[s], bot[q], bot[t], bot[r], bot[q], bot[s], bot[t]); }
  for (let i = 0; i < K; i++) for (const [p, q] of [[i, i + 1], [i * M + K, (i + 1) * M + K], [K * M + i + 1, K * M + i], [(i + 1) * M, i * M]]) tri.push(bot[p], bot[q], top[q], bot[p], top[q], top[p]);
  const n = tri.length / 3, b = new DataView(new ArrayBuffer(84 + n * 50)); b.setUint32(80, n, true);
  for (let i = 0; i < n; i++) { const [p, q, r] = [tri[3 * i], tri[3 * i + 1], tri[3 * i + 2]], e = [0, 1, 2].map(k => q[k] - p[k]), f = [0, 1, 2].map(k => r[k] - p[k]), m = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...m) || 1; let c = 84 + i * 50; for (const v of [m.map(x => x / l), p, q, r]) for (const x of v) { b.setFloat32(c, x, true); c += 4; } }
  const u = URL.createObjectURL(new Blob([b.buffer], { type: "model/stl" })), l = document.createElement("a"); l.href = u; l.download = "clear-glass.stl"; l.click(); setTimeout(() => URL.revokeObjectURL(u), 5e3); say("saved");
};

// ---- hands ----
const pointers = new Map(); let pinch = 0;
function grab() { if (mode !== "user") { goal.splice(0, 4, ...pose); mode = "user"; } touched = true; idle = 0; found = found && !shared; }
canvas.addEventListener("pointerdown", e => {
  if (e.button > 0) return; canvas.setPointerCapture(e.pointerId); if (document.activeElement === input) input.blur(); const [x, y] = toPicture(e.clientX, e.clientY);
  if (drawMode && !pointers.size && x > -.02 && x < 1.02 && y > -.02 && y < 1.02) { stroke = [clamp(x, 0, 1), clamp(y, 0, 1)]; pencil.style.transitionDuration = "0s"; pencil.style.opacity = .9; clearTimeout(settled.t); clearTimeout(typing); mode = "hold"; idle = 0; sketch(); pointers.set(e.pointerId, { draw: true }); return; }
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); grab(); tries++; canvas.classList.add("held");
  if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
});
canvas.addEventListener("pointermove", e => {
  const p = pointers.get(e.pointerId); if (!p) return;
  if (p.draw) { for (const q of e.getCoalescedEvents?.() || [e]) { const [x, y] = toPicture(q.clientX, q.clientY), n = stroke.length, X = clamp(x, 0, 1), Y = clamp(y, 0, 1); if (Math.hypot(X - stroke[n - 2], Y - stroke[n - 1]) > .006) stroke.push(X, Y); } sketch(); idle = 0; return; }
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; idle = 0;
  if (pointers.size === 2) { const [a, b] = [...pointers.values()], d = Math.hypot(a.x - b.x, a.y - b.y); goal[3] += (d - pinch) * .06; pinch = d; limit(); return; }
  const k = 1.9 / Math.min(700, Math.max(320, Math.min(W, HH))); goal[0] += dx * k; goal[1] -= dy * k; goal[2] *= .985; limit();
});
const drop = e => {
  const p = pointers.get(e.pointerId); if (!p) return; pointers.delete(e.pointerId); if (!pointers.size) canvas.classList.remove("held"); idle = 0;
  if (p.draw && stroke) { strokes.push(stroke); fresh.push(stroke); stroke = null; clearTimeout(typing); typing = setTimeout(() => { say("grind"); pencil.style.transitionDuration = ""; make({ strokes: strokes.map(s => [...s]) }); setTimeout(() => { if (!stroke) pencil.style.opacity = 0; }, 500); }, 750); }
};
canvas.addEventListener("pointerup", drop); canvas.addEventListener("pointercancel", drop);
canvas.addEventListener("wheel", e => { e.preventDefault(); grab(); goal[3] += clamp(-e.deltaY * (e.deltaMode ? 16 : 1), -90, 90) * .012; limit(); }, { passive: false });
for (const t of ["gesturestart", "gesturechange"]) document.addEventListener(t, e => e.preventDefault());
canvas.addEventListener("keydown", e => {
  const k = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [1, 1], ArrowDown: [1, -1], "+": [3, 1], "=": [3, 1], "-": [3, -1], PageUp: [3, 1], PageDown: [3, -1] }[e.key]; if (!k) return;
  e.preventDefault(); grab(); goal[k[0]] += k[1] * (k[0] === 3 ? .7 : .05); limit();
});
lift.addEventListener("keydown", e => { const k = { ArrowUp: 1, ArrowRight: 1, PageUp: 4, ArrowDown: -1, ArrowLeft: -1, PageDown: -4, Home: -99, End: 99 }[e.key]; if (!k) return; e.preventDefault(); grab(); goal[3] += k * .8; limit(); });
let hold = null;
lift.addEventListener("pointerdown", e => { lift.setPointerCapture(e.pointerId); grab(); hold = e.clientY; pointers.set("lift", {}); });
lift.addEventListener("pointermove", e => { if (hold === null) return; idle = 0; goal[3] -= (e.clientY - hold) / (lift.querySelector("svg").clientHeight / 132 * 4.5) / -S.sun[2]; hold = e.clientY; limit(); });
for (const t of ["pointerup", "pointercancel"]) lift.addEventListener(t, () => { hold = null; pointers.delete("lift"); idle = 0; });

// ---- without WebGL ----
let failed = false;
async function plain(why) {
  if (failed) return; failed = true; gl = null; console.info("Clear Glass: flat version,", why?.message || why);
  const { flat } = await import("./flat.js"); flat({ canvas, S, get: () => ({ surface, N }), order, onSurface: f => { worker.onmessage = e => { deliver(e); if (queue.length) { const m = queue.shift(); surface = m.h; if (m.last) { grinding = false; settled(); } f(); } }; } });
  $("line").textContent = "This browser cannot draw the glass, so here is only its shadow."; reveal(); $("lift").hidden = $("draw").hidden = true;
}

// ---- go ----
stage(); surface = null; flow(0);
worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" }); worker.onmessage = deliver;
if (made?.word) { input.value = made.word; input.value = ""; Promise.race([document.fonts?.load('600 40px Jost'), new Promise(r => setTimeout(r, 1500))]).finally(order); } else order();
if (!made) document.fonts?.load("600 40px Jost").catch(() => {});
if (shared) { $("line").textContent = LINES[made.word ? "word" : "art"]; saying = made.word ? "word" : "art"; }
if (calm.matches && !shared) reveal();
try { gl = new Renderer(canvas); gl.setQuality(TIERS[tier]); } catch (e) { plain(e); }
canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); gl = null; }); canvas.addEventListener("webglcontextrestored", () => { try { gl = new Renderer(canvas); gl.setQuality(TIERS[tier]); shownVersion = -1; dirty = true; } catch (e) { plain(e); } });
addEventListener("resize", stage); document.addEventListener("visibilitychange", () => { last = performance.now(); dirty = true; beat.length = 0; });
setTimeout(() => lift.classList.add("on"), 1200); requestAnimationFrame(t => { last = t; tick(t); });
addEventListener("hashchange", () => { const m = unpack(location.hash); if (m) location.reload(); });

// For the tests.
window.glass = { get gl() { return gl; }, wake() { dirty = true; }, get pose() { return [...pose]; }, set pose(p) { mode = "user"; idle = -1e9; goal.splice(0, 4, ...p); pose.splice(0, 4, ...p); speed.fill(0); dirty = true; }, get S() { return S; }, get grinding() { return grinding || queue.length > 0 || mix < 1; }, get tier() { return tier; }, get resting() { return resting; }, get mode() { return mode; }, picture: () => picture(), tally: () => gl.tally(state), get state() { return state; }, get N() { return N; }, screen, fromPicture, get surface() { return surface; } };
