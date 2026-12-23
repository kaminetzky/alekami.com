// Will it fly? Draw, measure, throw.
//
//   tunnel   the big smoke tunnel; the visitor draws in it, or the page does
//   sheet    thirty six tunnels measure the shape at every angle
//   hold     the shape hangs on a rubber band at the edge of the cliff
//   fly      it flies on the measured numbers
//   rest     it lies in the snow, the whole path in view

import { openGL, makeTexture } from "./gl.js";
import { Tunnels, tunnelsReady } from "./tunnel.js";
import { Survey, COUNT, START, angleOf } from "./survey.js";
import { Darkroom } from "./smoke.js";
import { Winter, NEAR } from "./winter.js";
import { Ink, ORANGE } from "./ink.js";
import { Flight, WORLD, pack, unpack, lookup, flyOut, verdict, body as makeBody } from "./flight.js";
import { fromStroke, fromPoints, snap, PRESETS, GRID, HALF } from "./shape.js";
import { Sound } from "./sound.js";
import { encode, decode, tidyThrow, tidyClip } from "./codec.js";

const $ = (id) => document.getElementById(id);
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };
const DEG = Math.PI / 180;

const glc = $("gl"), inkc = $("ink");
let ctx = null;
try { ctx = location.hash === "#plain" ? null : openGL(glc); } catch (e) { console.warn(e); }

if (location.hash === "#bench") { /* the test scripts drive the modules themselves */ }
else if (!ctx) import("./plain.js").then((m) => m.plain($));
else begin();

function begin() {
  const { gl } = ctx;
  const phone = matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 900;
  let level = phone ? "low" : "high";
  const ink = new Ink(inkc), dark = new Darkroom(ctx), winter = new Winter(ctx, phone), sound = new Sound();
  let hero, survey;

  // ---------------------------------------------------------------- state
  let W = 0, H = 0, dpr = 1, scale = 1, safe = [0, 0, 0, 0];
  let phase = "tunnel", since = 0, clock = 0, demo = true, demoStep = 0, dirty = 2;
  let shape = null, sdf = null, clip = [0, 0], table = null, bytes = null;
  let stroke = null;                       // points of the line being drawn, css pixels
  let pull = [0, 0], lastThrow = { speed: 5, angle: 0.1 }, flight = null, rest = null, trail = [], ghosts = [];
  let friend = null, loose = 0, release = null, drag = null, pointer = null, hot = 0, acc = 0, gauge = 14, slow = 16;
  let inset = 0;                           // 0: the sheet fills the screen, 1: it is the print in the corner
  let heroMode = "stage", heroAngle = 0, live = null, fillAt = 0, spoken = "", restTimer = 0, idle = 0, wake = 0;
  let best = 0;
  try { best = +localStorage.getItem("will-it-fly.best") || 0; } catch { /* private window */ }

  const cam = { X: 0, ax: 0.4, Y: 0, ay: 0.5, hz: 0.5, ls: 5, v: [0, 0, 0, 0, 0, 0], snapTo: true };

  // ---------------------------------------------------------------- size
  function resize() {
    const w = innerWidth, h = document.documentElement.clientHeight || innerHeight;
    if (w === W && h === H && dpr === Math.min(2, devicePixelRatio || 1)) return;
    const old = W ? W / H : 0;
    W = w; H = h; dpr = Math.min(2, devicePixelRatio || 1);
    const probe = document.querySelector("header").getBoundingClientRect();
    safe = [probe.left, probe.top];
    ink.size(W, H, dpr);
    sizeGL();
    if (!hero || Math.abs(old - W / H) > 0.06) makeHero();
    layoutInset();
    cam.snapTo = true;
    dirty = 3;
  }
  function sizeGL() {
    const most = phone ? 1.5e6 : 4.6e6;
    const k = Math.min(1, Math.sqrt(most / (W * H * dpr * dpr))) * scale;
    const w = Math.round(W * dpr * k), h = Math.round(H * dpr * k);
    if (glc.width !== w || glc.height !== h) { glc.width = w; glc.height = h; }
  }
  const px = () => glc.width / W;           // canvas pixels for one css pixel

  function makeHero() {
    const keep = hero && shape && phase !== "tunnel";
    hero?.dispose();
    const cells = phone ? 52000 : 84000;
    const aspect = W / H, h = Math.round(clamp(Math.sqrt(cells / aspect), 120, 420)), w = Math.round(h * aspect);
    hero = new Tunnels(ctx, {
      w: Math.min(w, 620), h, size: 52, U: 0.12, Re: 1000, drift: 4, hold: 2, pivotX: Math.min(w, 620) * 0.5,
      lines: Math.round(h / 6.8), slots: Math.min(700, Math.round(Math.min(w, 620) / 0.96) + 12),
    });
    hero.setAngles([0]);
    live = null;
    hero.fillSmoke();
    heroClear();
    if (shape && phase === "tunnel" && !stroke) shape = null;
    if (keep) heroShape(heroAngle);
  }
  const heroZoom = () => W / (hero.w - 10);     // css pixels for one cell when it fills the screen
  const toCell = (x, y) => [hero.w / 2 + (x - W / 2) / heroZoom(), hero.h / 2 - (y - H / 2) / heroZoom()];

  function heroClear() {
    live ||= { d: new Float32Array(hero.w * hero.h), tex: makeTexture(gl, hero.w, hero.h, gl.R16F, gl.RED, gl.FLOAT, null) };
    live.d.fill(30);
    live.last = null;
    heroUpload();
    heroMode = "stage";
    hero.turn = 0;
  }
  function heroUpload() {
    gl.bindTexture(gl.TEXTURE_2D, live.tex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, hero.w, hero.h, gl.RED, gl.FLOAT, live.d);
    hero.setField(live.tex);
  }
  // The line is solid from the moment it is drawn: every new piece goes straight into the air.
  function heroSegment(a, b) {
    const w = hero.w, h = hero.h, r = 1.35, R = 6, bx = b[0] - a[0], by = b[1] - a[1], il = 1 / Math.max(1e-6, bx * bx + by * by);
    const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0]) - R)), x1 = Math.min(w - 1, Math.ceil(Math.max(a[0], b[0]) + R));
    const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1]) - R)), y1 = Math.min(h - 1, Math.ceil(Math.max(a[1], b[1]) + R));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - a[0], dy = y + 0.5 - a[1], t = clamp((dx * bx + dy * by) * il, 0, 1);
      const e = Math.hypot(dx - t * bx, dy - t * by) - r, k = y * w + x;
      if (e < live.d[k]) live.d[k] = e;
    }
    live.changed = true;
  }
  function heroShape(angle, size = 52, at = [0, 0]) {
    heroMode = "body"; heroAngle = angle;
    hero.setAngles([angle]);
    hero.setShape(sdf, size, at);
    hero.bodyAt = [hero.pivotX + at[0], hero.pivotY + at[1]]; hero.bodySize = size;
  }

  function needSurvey() {
    if (survey && survey.level === level) return;
    survey?.tun.dispose();
    survey = new Survey(ctx, { level });
    survey.level = level;
  }

  // ---------------------------------------------------------------- words
  // One line, or a large one with a small one under it.
  function say(text, now, under = "") {
    if (text + under === spoken) return;
    spoken = text + under;
    const el = $("say"), put = () => {
      el.textContent = "";
      if (under) { const h = document.createElement("strong"); h.textContent = text; el.append(h, " ", under); } else el.textContent = text;
      el.classList.toggle("off", !text);
    };
    clearTimeout(say.t);
    if (now || !el.textContent) { put(); return; }
    el.classList.add("off");
    say.t = setTimeout(put, 260);
  }
  const invite = (now) => say("Draw anything.", now, "One stroke, facing right. Then it goes off a cliff.");
  function acts(list) {
    const el = $("acts"), key = list.map((a) => a[0]).join();
    if (el.dataset.key === key) return;
    el.dataset.key = key;
    const had = el.contains(document.activeElement);
    el.textContent = "";
    for (const [label, fn] of list) {
      if (!fn) { const s = document.createElement("span"); s.textContent = label; el.append(s); continue; }
      const b = document.createElement("button");
      b.type = "button"; b.textContent = label;
      b.addEventListener("click", (e) => { e.stopPropagation(); fn(b); });
      el.append(b);
    }
    if (had) el.querySelector("button")?.focus({ preventScroll: true });
  }
  const presetActs = () => acts([["or take a", null], ...["wing", "fish", "potato", "chair"].map((k) => [k, () => take(k)])]);
  const mineActs = () => acts([["Draw your own", () => fresh()]]);
  const againActs = () => acts([["Throw again", () => { hold(); if ($("acts").contains(document.activeElement) || document.activeElement === document.body) keyed && $("throwKey").focus(); }], ["Draw another", () => fresh()], ["Copy link", copyLink]]);

  function score(v, note) {
    $("score").hidden = v === null;
    if (v === null) return;
    const t = (Math.abs(v) < 0.05 ? 0 : v).toFixed(1).replace("-", "\u2212");
    if ($("metres").textContent !== t) $("metres").textContent = t;
    if (note !== undefined && $("best").textContent !== note) $("best").textContent = note;
  }

  async function copyLink(b) {
    const url = location.href.split("#")[0] + "#" + encode(shape, clip, lastThrow, bytes);
    try { await navigator.clipboard.writeText(url); b.textContent = "Copied"; }
    catch { history.replaceState(null, "", url); b.textContent = "It is in the address bar"; }
    setTimeout(() => { b.textContent = "Copy link"; }, 1800);
  }

  // ---------------------------------------------------------------- phases
  let edged = "";
  function go(p) {
    phase = p; since = 0; dirty = 3; restTimer = 0;
    const snow = p === "hold" || p === "fly" || p === "rest";
    document.body.className = snow ? "light " + p : "dark " + p;
    if (!snow || p !== "fly") sound.still();
    document.querySelector("meta[name=theme-color]").content = snow ? "#8fa9c6" : "#0b0b0a";
    // the phone's bars continue the picture; Safari looks only at new elements, not at new colours
    const skin = !snow ? ["#0b0b0a", "#0b0b0a"] : ["#7b95bb", p === "hold" ? "#566a88" : "#cfd3e2"];
    if (skin.join() !== edged) { edged = skin.join(); document.querySelectorAll(".edge").forEach((e, i) => { const n = e.cloneNode(); n.style.background = skin[i]; e.replaceWith(n); }); }
    $("clipKey").hidden = $("throwKey").hidden = !(p === "hold" && !demo);
    inkc.setAttribute("aria-label", {
      tunnel: "A smoke tunnel. Draw a shape in it with one stroke.",
      sheet: "Thirty six small smoke tunnels, each with the shape at a different angle.",
      hold: "The shape on a rubber band at the edge of a cliff above a snowfield.",
      fly: "The shape in flight over the snow.", rest: "The shape in the snow, with the path it flew.",
    }[p]);
  }

  // an empty tunnel, ready for a line
  function fresh(keepDemo) {
    demo = !!keepDemo;
    friend = null; shape = null; ghosts = []; trail = []; flight = null; rest = null; stroke = null; fillAt = 0;
    if (location.hash.length > 8) history.replaceState(null, "", location.pathname + location.search);
    heroClear(); hero.reset(); hero.fillSmoke();
    score(null);
    go("tunnel");
    invite();
    presetActs();
  }

  function take(name) {
    const p = PRESETS[name];
    fresh(); demo = false;
    auto = { name, path: place(p.path), t: 0, dur: calm.matches ? 0.5 : 1.0, clip: null };
  }
  // Puts a ready made path in the middle of the screen.
  function place(path) {
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (const [x, y] of path) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const s = Math.min(W * 0.52 / (x1 - x0), H * 0.42 / (y1 - y0), 620 / (x1 - x0));
    return path.map(([x, y]) => [W * 0.5 + (x - (x0 + x1) / 2) * s, H * 0.49 - (y - (y0 + y1) / 2) * s]);
  }
  let auto = null;    // a shape that draws itself

  function runAuto(dt) {
    if (!auto) return;
    auto.t += dt;
    if (auto.t < 0) return;
    const n = auto.path.length, k = Math.min(n - 1, Math.floor(ease(auto.t / auto.dur) * (n - 1)));
    if (!stroke) beginStroke(auto.path[0][0], auto.path[0][1]);
    for (let i = (auto.i || 0) + 1; i <= k; i++) addPoint(auto.path[i][0], auto.path[i][1]);
    auto.i = k;
    if (auto.t >= auto.dur + 0.12) { const a = auto; auto = null; endStroke(a); }
  }

  function beginStroke(x, y) { heroClear(); stroke = [[x, y]]; live.last = toCell(x, y); shape = null; }
  function addPoint(x, y) {
    const l = stroke[stroke.length - 1];
    if (Math.hypot(x - l[0], y - l[1]) < 2) return;
    stroke.push([x, y]);
    const c = toCell(x, y);
    heroSegment(live.last, c); live.last = c;
  }
  function endStroke(from) {
    const cells = stroke.map((p) => toCell(p[0], p[1]));
    const s = fromStroke(cells, 7);
    stroke = null;
    if (!s) { heroClear(); return; }
    setShape(s);
    heroShape(0, s.place.size, [s.place.x - hero.pivotX, s.place.y - hero.pivotY]);
    fillAt = clock;
    clip = tidyClip(snap(s, s.cx + 0.2, s.cy)); own = !demo;
    startSheet(from);
  }
  function setShape(s) {
    shape = s;
    if (sdf) gl.deleteTexture(sdf);
    sdf = makeTexture(gl, GRID, GRID, gl.R16F, gl.RED, gl.FLOAT, s.sdf, gl.LINEAR);
  }

  function startSheet() {
    needSurvey();
    survey.start(sdf);
    table = bytes = null; ghosts = []; trail = []; inset = 0; gauge = Math.max(10, gauge);
    go("sheet");
    if (demo) mineActs(); else acts([]);
    say(friend ? `Somebody threw this ${friend.x.toFixed(1)} metres.` : "");
    survey.begun = performance.now();
  }

  function finishSheet() {
    if (friend) bytes = friend.table; else bytes = pack(survey.table());
    table = unpack(bytes);
    if (friend) { clip = friend.clip; lastThrow = { speed: friend.speed, angle: friend.angle }; }
    const took = performance.now() - survey.begun;
    if (took > 7600 && level === "high" && survey.tun.t < survey.goal) level = "low";
    if (demo && !friend) tuneDemo(); else if (own && !friend) firstClip();
    own = false;
    heroPrint();
    hold();
  }
  function heroPrint() { hero.reset(); hero.fillSmoke(); heroShape(lastThrow.angle * 0); }

  // A fresh drawing gets its clip where a middling throw comes off tolerably. The good places are left to be found.
  let own = false;
  function firstClip() {
    const thr = [[4.6, 0.02], [5.8, 0.12], [7, 0.22]].map((t) => tidyThrow(...t));
    const tried = (list) => list.map((dx) => {
      const c = tidyClip(snap(shape, shape.cx + dx, shape.cy)), x = thr.map((t) => flyOut(shape, c, table, START, t, 999).x).sort((a, b) => a - b);
      return [x[1] + x[0], c];
    }).sort((a, b) => b[0] - a[0]);
    // nose first if that works at all, tail first if it must be
    let all = tried([0.06, 0.12, 0.18, 0.24, 0.3, 0.36]);
    if (all[0][0] < 16) all = all.concat(tried([-0.04, -0.12, -0.2])).sort((a, b) => b[0] - a[0]);
    clip = all.filter((a) => a[0] > all[0][0] * 0.7).pop()[1];
  }

  // The page throws its own shapes well: it tries a handful of clips first, as anybody would.
  function tuneDemo() {
    let top = -1;
    for (const dx of [0.34, 0.27, 0.2, 0.13]) for (const dy of [0.03, -0.05, -0.12]) for (const speed of [5.5, 7]) {
      const c = tidyClip(snap(shape, shape.cx + dx, shape.cy + dy)), t = tidyThrow(speed, 0.24);
      const r = flyOut(shape, c, table, START, t, 999);
      if (r.x > top) { top = r.x; clip = c; lastThrow = t; }
    }
  }

  function hold() {
    if (flight && trail.length) { ghosts.push({ p: trail, x: rest ? rest.x : 0 }); if (ghosts.length > 5) ghosts.shift(); }
    flight = null; rest = null; trail = []; pull = [0, 0]; release = null; drag = null; loose = 0;
    const was = phase;
    go("hold");
    if (was === "rest") cam.v.fill(0);
    if (was === "sheet") cam.snapTo = true;
    score(null);
    if (demo) { mineActs(); say(friend ? "" : "The clip is the balance. A little forward is usually right."); }
    else {
      say(ghosts.length ? "Move the clip, or pull back and let go." : "Pull back and let go. Drag the clip to move the balance.");
      acts([["Draw another", () => fresh()]]);
    }
    placeKeys();
  }

  function throwIt(speed, angle) {
    lastThrow = tidyThrow(speed, angle);
    release = { t: 0, from: pull.slice(), dur: clamp(2 * Math.hypot(...pull) / lastThrow.speed, 0.05, 0.6) };
    if (!demo) acts([]);
    say("");
    $("clipKey").hidden = $("throwKey").hidden = true;
  }
  function launch() {
    release = null;
    flight = new Flight(shape, clip, table, START, lastThrow);
    trail = [[flight.x, flight.y, flight.th, 0, flight.speed, 0]];
    acc = 0; puffed = 0; loose = 1;
    go("fly");
    sound.twang(lastThrow.speed / WORLD.max);
    hero.turn = 0;
    score(0, best && !demo ? `Best ${best.toFixed(1)} m` : "");
  }
  let puffed = 0;

  function landed() {
    rest = { x: flight.x };
    trail.push([flight.x, flight.y, flight.th, flight.alpha, flight.speed, flight.t]);
    go("rest");
    const x = flight.x;
    let note = "";
    if (friend && demo) {
      note = "";
      demo = false;
      say("Your turn.", false, "Move the clip, or draw something better.");
    } else if (demo) invite();
    else {
      const record = x > best + 0.05, was = best;
      if (record) { best = Math.round(x * 10) / 10; try { localStorage.setItem("will-it-fly.best", String(best)); } catch { /* fine */ } }
      const rival = friend ? friend.x : 0;
      const wrights = x > FIRST && was <= FIRST;
      note = wrights ? `Past the Wrights\u2019 first flight, ${FIRST} m in 1903. They had no cliff.` : rival && x > rival ? `Beats ${rival.toFixed(1)} m` : rival ? `${rival.toFixed(1)} m to beat` : record ? "Your best so far" : `Best ${best.toFixed(1)} m`;
      say(...judge(x));
    }
    score(x, note);
    if (demo) presetActs(); else againActs();
  }

  // One sentence about the flight, and one about the clip that is only said when it is true:
  // the same throw is flown again with the clip a little further forward and a little further back.
  function judge(x) {
    const v = verdict(trail, flight.touched || flight.t, x);
    const times = ["", "One full somersault.", "Two somersaults.", "Three somersaults.", "Four somersaults."][v.turns] || `${v.turns} somersaults.`;
    const first = {
      tumble: times + (x < 12 ? " No style points." : ""),
      backwards: "Backwards, all the way.",
      porpoise: "Climb, stall, dive, repeat.",
      mush: x > 18 ? "Mostly falling, but forwards." : "Nose in the air, going nowhere.",
      brick: "It fell. Very straight.",
      dive: "It knew where the ground was.",
      glide: (v.ratio || 1) > 3 ? "That is a glider." : "Falling, with some style.",
    }[v.kind];
    // it went out and came home again
    if (Math.max(...trail.map((p) => p[0])) > x + 2.2) first[v.kind] = x < 0 ? "Straight back to the sender." : "It turned round and came back.";
    const far = (dx) => { const c = tidyClip(snap(shape, clip[0] + dx, clip[1])); return Math.abs(c[0] - clip[0]) < 0.02 ? -9 : flyOut(shape, c, table, START, lastThrow, 999).x; };
    const ahead = Math.max(...[0.05, 0.1, 0.18, 0.28].map(far)), behind = Math.max(...[-0.05, -0.1, -0.18, -0.28].map(far));
    const slower = flyOut(shape, clip, table, START, tidyThrow(Math.max(3, lastThrow.speed * 0.68), lastThrow.angle), 999).x;
    const faster = flyOut(shape, clip, table, START, tidyThrow(Math.min(WORLD.max, lastThrow.speed * 1.35), lastThrow.angle), 999).x;
    const [gain, second_] = [[ahead, "Try the clip further forward."], [behind, "Try the clip further back."], [slower, "Throw it more gently."], [faster, "Throw it harder."]].sort((a, b) => b[0] - a[0])[0];
    let second = gain > x + 1.5 ? second_ : x > 25 ? "The clip is about right." : "The clip is not the problem.";
    if (v.kind === "glide") second = `${(v.ratio || 1).toFixed(1)} m forward for every metre down. ` + second;
    return [first, false, second];
  }

  // ---------------------------------------------------------------- pointer
  const handAt = () => [pull[0], WORLD.cliff + WORLD.hand + pull[1]];
  const view = () => {
    const f = 1.12 * Math.max(W * 0.86, H), s = Math.exp(cam.ls), d = f / s;
    let x = cam.X - (cam.ax - 0.5) * W / s;
    const y = Math.max(0.35, cam.Y - (cam.hz - cam.ay) * H / s);
    return { x, y, d, f, rise: (0.5 - cam.hz) * H, s };
  };
  function clipOnScreen() {
    const v = view(), b = makeBody(shape, clip), L = WORLD.size, th = holdAngle(), [x, y] = handAt();
    const cs = Math.cos(th), sn = Math.sin(th), px_ = clip[0] - b.gx, py = clip[1] - b.gy;
    return ink.at(v, x + (cs * px_ - sn * py) * L, y + (sn * px_ + cs * py) * L, -0.25);
  }
  const holdAngle = () => (Math.hypot(...pull) > 0.03 ? Math.atan2(-pull[1], -pull[0]) : drag || release ? lastThrow.angle : mix(0.06, 0, 0));

  inkc.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || e.button > 0) return;
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
    try { inkc.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
    idle = 0; keyed = false; if (e.pointerType === "mouse") sound.wake();   // a finger only counts once it is lifted
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    // after a landing the very next touch is already the next throw
    if (phase === "rest" && !demo) hold();
    if (phase === "hold" && !demo && !release) {
      const c = clipOnScreen();
      if (Math.hypot(c[0] - e.clientX, c[1] - e.clientY) < (e.pointerType === "mouse" ? 26 : 40)) drag = { what: "clip", ox: c[0] - e.clientX, oy: c[1] - e.clientY };
      else drag = { what: "pull", x: e.clientX, y: e.clientY };
      document.body.classList.add("grabbing");
      dirty = 3;
    } else if (phase === "tunnel" && !auto && !demo) { beginStroke(e.clientX, e.clientY); say("", true); acts([]); }
  });
  inkc.addEventListener("pointermove", (e) => {
    if (!pointer || pointer.id !== e.pointerId) {
      if (phase === "hold" && !demo && e.pointerType === "mouse") {
        const c = clipOnScreen(), h = Math.hypot(c[0] - e.clientX, c[1] - e.clientY) < 26 ? 1 : 0;
        if (h !== hot) { hot = h; dirty = 2; }
        document.body.classList.add("grab");
      }
      return;
    }
    const x = e.clientX, y = e.clientY;
    if (!pointer.moved && Math.hypot(x - pointer.x, y - pointer.y) > 9) {
      pointer.moved = true;
      // drawing interrupts whatever the page is showing
      if ((demo || phase === "sheet") && !stroke_mine()) { auto = null; fresh(); beginStroke(pointer.x, pointer.y); say("", true); acts([]); pointer.mine = true; }
    }
    if (drag) { dirty = 3; dragTo(x, y); return; }
    if (phase === "tunnel" && stroke && !auto) {
      const list = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      for (const q of list.length ? list : [e]) addPoint(q.clientX, q.clientY);
    }
  });
  const stroke_mine = () => phase === "tunnel" && stroke && !auto && !demo;
  const up = (e) => {
    if (!pointer || pointer.id !== e.pointerId) return;
    const p = pointer; pointer = null; sound.wake();
    document.body.classList.remove("grabbing");
    if (drag) {
      const d = drag; drag = null; dirty = 3;
      if (d.what === "pull") { const m = Math.hypot(...pull); if (m > 0.12) throwIt(speedOf(m), Math.atan2(-pull[1], -pull[0])); else { pull = [0, 0]; } }
      placeKeys();
      return;
    }
    if (phase === "tunnel" && stroke && !auto) {
      if (stroke.length > 3) endStroke();
      else { stroke = null; heroClear(); }
      if (phase === "tunnel") { invite(); presetActs(); }
      return;
    }
  };
  inkc.addEventListener("pointerup", up);
  inkc.addEventListener("pointercancel", up);
  inkc.addEventListener("contextmenu", (e) => e.preventDefault());

  let creak = 0, keyed = false;
  const FIRST = 36.6;                          // metres, 120 feet: Orville Wright, 17 December 1903
  const REACH = 1.0, speedOf = (m) => 1.2 + (WORLD.max - 1.2) * clamp(m / REACH, 0, 1);
  function dragTo(x, y) {
    aim();
    const s = Math.exp(spot.ls);               // the scale the camera is on its way to
    if (drag.what === "pull") {
      let dx = (x - drag.x) / s, dy = -(y - drag.y) / s;
      // a stretch that stiffens towards its end
      const m = Math.hypot(dx, dy);
      if (m < 0.01) { pull = [0, 0]; return; }
      let a = Math.atan2(-dy, -dx);
      a = clamp(a, -1.25, 1.45);
      const r = REACH * (1 - Math.exp(-m * 1.25 / REACH)) * 1.04;
      pull = [-Math.cos(a) * Math.min(REACH, r), -Math.sin(a) * Math.min(REACH, r)];
      const notch = Math.floor(Math.hypot(...pull) * 16);
      if (notch !== creak) { creak = notch; sound.stretch(notch / 16); }
      say("");
    } else {
      const v = view(), b = makeBody(shape, clip), th = holdAngle(), k = v.f / (v.d - 0.25);
      const [ox, oy] = drawnAt || handAt();
      const wx = (x + drag.ox - W / 2) / k + v.x - ox, wy = -((y + drag.oy - H / 2 + v.rise) / k) + v.y - oy;
      const cs = Math.cos(th), sn = Math.sin(th), L = WORLD.size;
      const c = snap(shape, (cs * wx + sn * wy) / L + (drawnG ? drawnG[0] : b.gx), (-sn * wx + cs * wy) / L + (drawnG ? drawnG[1] : b.gy));
      clip = tidyClip(c);
    }
  }
  // While the clip moves the paper stays where it is and the balance point wanders over it.
  let drawnAt = null, drawnG = null;

  // ---------------------------------------------------------------- keyboard
  function placeKeys() {
    if (phase !== "hold" || !shape) return;
    const c = clipOnScreen(), v = view(), [x, y] = handAt(), q = ink.at(v, x, y);
    $("clipKey").style.transform = `translate(${c[0]}px,${c[1]}px)`; $("clipKey").style.left = $("clipKey").style.top = "0";
    $("throwKey").style.transform = `translate(${q[0]}px,${q[1]}px)`; $("throwKey").style.left = $("throwKey").style.top = "0";
  }
  $("clipKey").addEventListener("keydown", (e) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (!d) return;
    e.preventDefault();
    for (const k of [0.024, 0.05, 0.09, 0.14]) {
      const c = tidyClip(snap(shape, clip[0] + d[0] * k, clip[1] + d[1] * k));
      if (Math.hypot(c[0] - clip[0], c[1] - clip[1]) > 0.008) { clip = c; break; }
    }
    dirty = 3; placeKeys();
  });
  addEventListener("keydown", (e) => {
    keyed = true; sound.wake();
    if ((e.key === "Enter" || e.key === " ") && phase === "rest" && !demo && document.activeElement === document.body) { e.preventDefault(); hold(); $("throwKey").focus(); }
    if (e.key === "Escape" && phase !== "tunnel") fresh();
  });
  $("snd").addEventListener("click", () => { sound.set(!sound.on); showSound(); });
  const showSound = () => { $("snd").setAttribute("aria-pressed", String(sound.on)); $("snd").setAttribute("aria-label", sound.on ? "Sound is on. Turn it off." : "Sound is off. Turn it on."); };
  showSound();
  let keyPull = { m: 0.6, a: 0.12 };
  const setKeyPull = () => { pull = [-Math.cos(keyPull.a) * keyPull.m, -Math.sin(keyPull.a) * keyPull.m]; dirty = 3; placeKeys(); };
  $("throwKey").addEventListener("focus", setKeyPull);
  $("throwKey").addEventListener("blur", () => { if (phase === "hold" && !drag && !release) { pull = [0, 0]; dirty = 3; } });
  $("throwKey").addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (!release) throwIt(speedOf(keyPull.m), keyPull.a); return; }
    const d = { ArrowLeft: [0.05, 0], ArrowRight: [-0.05, 0], ArrowUp: [0, 0.04], ArrowDown: [0, -0.04] }[e.key];
    if (!d) return;
    e.preventDefault();
    keyPull.m = clamp(keyPull.m + d[0], 0.12, REACH); keyPull.a = clamp(keyPull.a + d[1], -1.25, 1.45);
    setKeyPull();
  });

  // ---------------------------------------------------------------- the print in the corner
  let block = null;
  function layoutInset() {
    const tall = H > W * 1.15, gap = 5;
    const r = Math.max(14, W - safe[0] - (W - 2 * safe[0]));
    let pw, ph, x, y;
    if (tall) { pw = (W - 2 * safe[0] - gap) / 2; ph = pw * 0.68; x = safe[0]; y = safe[1] + 40; }
    else { ph = clamp(H * 0.19, 84, 230); pw = ph * 1.5; x = W - r - 2 * pw - gap; y = Math.max(12, safe[1] - 2); }
    block = { x, y, w: 2 * pw + gap, h: ph, pw, ph, gap };
    document.documentElement.style.setProperty("--block", ph + "px");
  }
  function sheetLayout(w, h) {
    let bestC = 6, err = 1e9;
    for (const c of [4, 6, 9, 12]) { const a = (w / c) / (h / (COUNT / c)), e = Math.abs(Math.log(a / 1.36)); if (e < err) { err = e; bestC = c; } }
    return bestC;
  }

  // rects are y down in css pixels, relative to the picture
  function drawTunnels(seedTime) {
    const k = px();
    const u = inset, e = ease(u);
    const full = phase === "tunnel" || phase === "sheet";
    const R = full ? { x: 0, y: 0, w: W, h: H } : { x: mix(0, block.x, e), y: mix(0, block.y, e), w: mix(W, block.w, e), h: mix(H, block.h, e) };
    dark.begin(R.w * k, R.h * k);
    const flip = (x, y, w, h) => [x * k, (R.h - y - h) * k, w * k, h * k];
    labels = null;

    if (full && phase === "tunnel") {
      const z = heroZoom();
      dark.tunnel(hero, { grid: flip(0, 0, W, H), focus: [hero.w / 2, hero.h / 2], zoom: z * k, thick: clamp(z * 0.34, 0.9, 1.7) * k }, null);
    } else {
      // how far has the camera drawn back from the one tunnel to all of them
      const out = full ? (calm.matches ? 1 : ease((since - 0.45) / 1.55)) : 1;
      const sheetIn = full && !calm.matches ? ease((since - 0.12) / 0.45) : 1;
      // black paper above and below the contact sheet, where the words go
      const top = bars()[0], tall = H - top - bars()[1];
      const S = full ? { x: 0, y: top, w: W, h: tall } : { x: mix(0, block.pw + block.gap, e), y: mix(top, 0, e), w: mix(W, block.pw, e), h: mix(tall, block.ph, e) };
      const across = full || e < 0.02 ? (sheetAcross = sheetLayout(W, tall)) : sheetAcross, down = COUNT / across;
      const g = full ? 5 : mix(5, 1.5, e);
      const tw = (S.w - g * (across - 1)) / across, th = (S.h - g * (down - 1)) / down;
      const t = survey.tun, lv = t.w / 160;
      const cell0 = Math.max(tw / (112 * lv), th / (84 * lv));
      const Z0 = Math.max(1.3, hero.bodySize * heroZoom() / (t.size * cell0)), Z = Math.exp(mix(Math.log(Z0), 0, out));
      const i0 = 15, cx = (i0 % across + 0.5) * (tw + g) - g / 2, cy = (Math.floor(i0 / across) + 0.5) * (th + g) - g / 2;
      const qx = Z0 > 1.01 ? (S.w / 2 - cx * Z0) / (1 - Z0) : 0, qy = Z0 > 1.01 ? (S.h / 2 - cy * Z0) / (1 - Z0) : 0;
      const X = (x) => S.x + qx + (x - qx) * Z, Y = (y) => S.y + qy + (y - qy) * Z;
      const zoom = cell0 * Z;
      const grid = flip(X(0), Y(0), tw * Z, th * Z), pitch = [(tw + g) * Z * k, (th + g) * Z * k];
      const focus = [t.pivotX - 5 * lv, t.pivotY];
      const thick = clamp(zoom * 0.30 * lv, full ? 0.62 : 0.42, 1.7) * k;
      const bodyV = { place: [t.pivotX, t.pivotY], size: t.size, fill: 9 };
      const lit = phase === "fly" || (phase === "rest" && false) ? tileOf(flight.alpha) : -1;

      if (full && sheetIn < 1) {
        // the drawing slides to the middle of its own tunnel while the light changes over
        const a = 1 - sheetIn, z = heroZoom(), m = ease((since - 0.0) / 0.55);
        const b = hero.bodySize, zz = mix(z, zoom * t.size / b, m);
        const cxp = X(cx), cyp = Y(cy);
        const p0 = [W / 2 + (hero.bodyAt[0] - hero.w / 2) * z, H / 2 - (hero.bodyAt[1] - hero.h / 2) * z];
        const want = [cxp + (t.pivotX - focus[0]) * zoom, cyp];
        const at = [mix(p0[0], want[0], m), mix(p0[1], want[1], m)];
        const fo = [hero.bodyAt[0] - (at[0] - W / 2) / zz, hero.bodyAt[1] + (at[1] - H / 2) / zz];
        if (sheetIn > 0) dark.tunnel(t, { grid, pitch, across, focus, zoom: zoom * k, thick, gain: sheetIn }, null);
        dark.tunnel(hero, { grid: flip(0, 0, W, H), focus: fo, zoom: zz * k, thick: 1.4 * k, gain: a }, sdf, { place: hero.bodyAt, size: b, fill: (clock - fillAt) * 1.6 });
      } else {
        dark.tunnel(t, { grid, pitch, across, focus, zoom: zoom * k, thick, gain: lit >= 0 ? 0.38 : full ? 1 : mix(1, 0.5, e) }, sdf, { ...bodyV, light: lit >= 0 ? 0.55 : 1 });
        if (lit >= 0) dark.tunnel(t, { grid, pitch, across, focus, zoom: zoom * k, thick: thick * 1.15, gain: 1.1, only: lit }, sdf, bodyV);
      }
      labels = { X, Y, tw: tw * Z, th: th * Z, pw: (tw + g) * Z, ph: (th + g) * Z, across, zoom, out, R, lit, full, focus, t };
      if (!full && e > 0.02) {
        const zz = block.ph / 86;
        dark.tunnel(hero, { grid: flip(0, 0, block.pw * e, S.h), focus: [hero.bodyAt[0] - 8, hero.bodyAt[1]], zoom: zz * k, thick: 0.95 * k, gain: e }, sdf, { place: hero.bodyAt, size: hero.bodySize, fill: 9 });
      }
    }
    dark.show([R.x * k, (H - R.y - R.h) * k, R.w * k, R.h * k], glc.width, glc.height, { seed: seedTime, frame: full ? 1 : 0.5, unit: k });
    return R;
  }
  let labels = null, sheetAcross = 6;
  const bars = () => (H < 480 ? [44, 64] : W < H ? [safe[1] + 38, 132] : [safe[1] + 42, 74]);
  const tileOf = (a) => ((Math.round((a / DEG - START) / 10) % COUNT) + COUNT) % COUNT;

  function inkTunnels() {
    const g = ink.g, L = labels;
    if (phase === "tunnel") {
      // nozzles
      const z = heroZoom();
      g.strokeStyle = "rgba(233,230,220,.34)"; g.lineWidth = 2; g.lineCap = "butt";
      g.beginPath();
      for (let i = 0; i < hero.lines; i++) { const y = H / 2 - (hero.first + hero.gap * i - hero.h / 2) * z; g.moveTo(W, y); g.lineTo(W - 9, y); }
      g.stroke(); g.lineCap = "round";
      if (stroke && stroke.length) {
        g.strokeStyle = ORANGE; g.fillStyle = ORANGE; g.lineWidth = Math.max(5, 2.7 * z);
        g.beginPath(); g.moveTo(...stroke[0]);
        for (let i = 1; i < stroke.length - 1; i++) g.quadraticCurveTo(...stroke[i], (stroke[i][0] + stroke[i + 1][0]) / 2, (stroke[i][1] + stroke[i + 1][1]) / 2);
        g.lineTo(...stroke[stroke.length - 1]);
        g.stroke();
      }
      if (auto) ink.pencil(...(stroke ? stroke[stroke.length - 1] : auto.path[0]), clamp(Math.min(H * 0.2, W * 0.27), 88, 230), auto.t < 0 ? -auto.t * 2 : ease((auto.t - auto.dur) / 0.12) * 0.15);
      return;
    }
    if (!L) return;
    const show = L.full ? ease((L.out - 0.55) / 0.45) : 0;
    if (show > 0) {
      const size = clamp(L.th * 0.105, 10, 17);
      g.font = `600 ${size}px "Saira Condensed", "Avenir Next Condensed", "Arial Narrow", sans-serif`;
      g.textBaseline = "alphabetic"; g.textAlign = "left";
      const strong = clamp((survey.tun.t / survey.settle - 0.25) * 2, 0, 1);
      for (let i = 0; i < COUNT; i++) {
        const x = L.X(0) + (i % L.across) * L.pw, y = L.Y(0) + Math.floor(i / L.across) * L.ph;
        const a = angleOf(i);
        g.globalAlpha = show * 0.92; g.fillStyle = "#e9e6dc";
        g.fillText((a < 0 ? "\u2212" : "") + (a === -180 ? 180 : Math.abs(a)) + "\u00b0", x + size * 0.5, y + L.th - size * 0.5);
        // the push of the air, drawn from where it acts
        const cd = survey.now[i * 3], cl = survey.now[i * 3 + 1], cm = survey.now[i * 3 + 2];
        const C2 = cd * cd + cl * cl, C = Math.sqrt(C2);
        if (C < 0.02 || !strong) continue;
        const L0 = survey.tun.size * L.zoom, cx = x + L.tw / 2 + (L.t.pivotX - L.focus[0]) * L.zoom, cy = y + L.th / 2;
        // force (fx left, fy up) and moment: the line of action passes the middle at M / F
        const fx = -cd, fy = cl, off = clamp(cm / C2, -0.5, 0.5);
        const ox = cx + fy * off * L0, oy = cy + fx * off * L0;
        const k = L0 * 0.62 * strong;
        const tx = ox + fx * k, ty = oy - fy * k;
        g.save(); g.beginPath(); g.rect(x, y, L.tw, L.th); g.clip();
        g.globalAlpha = show; g.strokeStyle = "#fff"; g.lineWidth = Math.max(1.4, L.th * 0.012);
        g.beginPath(); g.moveTo(ox, oy); g.lineTo(tx, ty); g.stroke();
        const an = Math.atan2(ty - oy, tx - ox), h = Math.max(4, L.th * 0.035);
        g.fillStyle = "#fff"; g.beginPath(); g.moveTo(tx + Math.cos(an) * h, ty + Math.sin(an) * h);
        g.lineTo(tx + Math.cos(an + 2.4) * h * 0.8, ty + Math.sin(an + 2.4) * h * 0.8); g.lineTo(tx + Math.cos(an - 2.4) * h * 0.8, ty + Math.sin(an - 2.4) * h * 0.8); g.fill();
        g.restore();
      }
      g.globalAlpha = 1;
    }
    if (!L.full && inset > 0.9) {
      const a = ease((inset - 0.9) * 10);
      const x0 = L.R.x, y0 = L.R.y;
      g.globalAlpha = a;
      g.strokeStyle = "#f4f1ea"; g.lineWidth = 3; g.lineJoin = "miter";
      g.strokeRect(x0 - 1.5, y0 - 1.5, L.R.w + 3, L.R.h + 3);
      g.fillStyle = "#f4f1ea"; g.fillRect(x0 + block.pw, y0, block.gap, L.R.h);
      if (L.lit >= 0) {
        const x = x0 + L.X(0) + (L.lit % L.across) * L.pw, y = y0 + L.Y(0) + Math.floor(L.lit / L.across) * L.ph;
        g.strokeStyle = ORANGE; g.lineWidth = 2.5; g.strokeRect(x - 1, y - 1, L.tw + 2, L.th + 2);
      }
      g.lineJoin = "round";
      if (flight && phase === "fly") {
        const size = clamp(block.ph * 0.13, 13, 24), d = Math.round(flight.alpha / DEG);
        g.font = `600 ${size}px "Saira Condensed", "Avenir Next Condensed", "Arial Narrow", sans-serif`;
        g.fillStyle = "#e9e6dc"; g.textAlign = "left";
        g.fillText((d < 0 ? "\u2212" : "") + Math.abs(d) + "\u00b0 to the air", x0 + size * 0.5, y0 + L.R.h - size * 0.5);
        g.textAlign = "right";
        g.fillText(flight.speed.toFixed(1) + " m/s", x0 + block.pw - size * 0.5, y0 + L.R.h - size * 0.5);
      }
      g.globalAlpha = 1;
    }
  }

  // ---------------------------------------------------------------- the camera in the snow
  const spot = {};
  function aim() {
    const tall = W < H, hx = 0, hy = WORLD.cliff + WORLD.hand;
    if (phase === "hold") {
      const s = tall ? W * 0.53 : clamp(H * 0.31, 104, 460);
      Object.assign(spot, { X: hx, ax: tall ? 0.70 : 0.40, Y: hy, ay: tall ? 0.52 : 0.385, hz: tall ? 0.60 : 0.53, ls: Math.log(s) });
    } else if (phase === "fly") {
      // near enough to see it pitch; a little wider when it is fast, wider again for the landing
      const y = flight.y, low = clamp(1 - (y - 1) / 7, 0, 1), start = Math.exp(-flight.t * 1.6), quick = clamp((flight.speed - 5) / 9, 0, 1);
      let s = (tall ? W * 0.37 : clamp(H * 0.20, 74, 300)) * (1 - 0.24 * quick);
      s = mix(s, tall ? W * 0.30 : H * 0.155, ease(low));
      s = mix(s, tall ? W * 0.52 : H * 0.27, start);
      const lead = clamp(flight.vx * 0.016, -0.07, 0.11);
      Object.assign(spot, { X: flight.x, ax: (tall ? 0.50 : 0.47) - lead, Y: y, ay: mix(tall ? 0.52 : 0.43, 0.66, low), hz: mix(tall ? 0.56 : 0.50, 0.50, low), ls: Math.log(s) });
    } else {
      // the whole flight in one picture
      const far = Math.max(6, flight.x, ...ghosts.map((g) => g.x)), near = Math.min(0, flight.x), top = Math.max(WORLD.cliff + 2, flight.top);
      const span = far - near;
      const left = Math.max(5, span * 0.10), right = Math.max(4, span * 0.10);
      const s = Math.min(W / (span + left + right), H * (tall ? 0.40 : H < 480 ? 0.40 : 0.53) / (top + 1));
      const room = W / s - span - left - right;
      Object.assign(spot, { X: near - left - room * 0.35, ax: 0, Y: 0, ay: tall ? 0.80 : H < 480 ? 0.715 : 0.815, hz: tall ? 0.66 : H < 480 ? 0.54 : 0.60, ls: Math.log(s) });
    }
  }
  function moveCam(dt) {
    aim();
    const keys = ["X", "ax", "Y", "ay", "hz", "ls"];
    if (cam.snapTo || calm.matches) {
      const jump = Math.abs(cam.ls - spot.ls) > 0.02;
      for (const k of keys) cam[k] = spot[k];
      cam.v.fill(0); cam.snapTo = false;
      return jump;
    }
    // critically damped; the point it looks at is followed tightly in flight, everything else slowly
    let moving = false;
    keys.forEach((k, i) => {
      const w = phase === "fly" ? (k === "X" || k === "Y" ? 9 : 2.0) : phase === "rest" ? 2.4 : 5.2;
      if (phase === "fly" && (k === "X" || k === "Y")) {
        cam.v[i] = 0; const a = 1 - Math.exp(-dt * 14); cam[k] += (spot[k] - cam[k]) * a; moving = true; return;
      }
      const x = cam[k] - spot[k], n = Math.exp(-w * dt), t = (cam.v[i] + w * x) * dt;
      cam.v[i] = (cam.v[i] - w * t) * n; cam[k] = spot[k] + (x + t) * n;
      if (Math.abs(cam[k] - spot[k]) > (k === "X" || k === "Y" ? 0.004 : 0.0006)) moving = true;
    });
    return moving;
  }

  function drawSnow(dt) {
    const v = view(), k = px();
    // never let the lens end up inside the rock
    if (v.y < WORLD.cliff + 0.2) v.x = Math.max(v.x, 0.8);
    winter.draw({ x: v.x, y: v.y, d: v.d, f: v.f * k, rise: v.rise * k }, glc.width, glc.height, WORLD.cliff, friend ? friend.x : (phase !== "hold" && !demo ? best : 0));
    const b = makeBody(shape, clip);
    if (flight && phase === "fly") breath(v, k, b);
    ink.begin();
    const far = 30;
    ink.flags(v, far);
    ink.record(v, FIRST, "Wright brothers, 1903", `${FIRST} m`);
    const fade = phase === "rest" ? 1 : 0.6;
    for (const g of ghosts) { ink.g.globalAlpha = 0.62 * fade; ink.path(v, g.p, "#5f7890", 1.2); ink.g.globalAlpha = 1; }
    if (trail.length > 1) {
      const now = phase === "rest", size = Math.max(now ? (W < 700 ? 15 : 20) : 0, v.s * WORLD.size), step = (now ? 1.18 : 1.35) * size / v.s;
      // while it flies, the line stays clear of the figures in the corner
      let from = 0;
      if (!now) {
        const c = $("score").getBoundingClientRect(), z = v.s;
        for (let i = trail.length - 1; i >= 0; i--) { const q = ink.at(v, trail[i][0], trail[i][1]); if (q[1] < -40 || q[0] < -40 || (q[0] < c.right + 0.25 * z && q[1] < c.bottom + 0.16 * z)) { from = i + 1; break; } }
      }
      ink.path(v, now && flight.touched ? trail.filter((p) => p[5] <= flight.touched) : from ? trail.slice(from) : trail, now ? "rgba(255,79,0,.6)" : "rgba(255,79,0,.85)", now ? 1.3 : 1.6);
      // the same shape again and again along the way, as a camera with an open shutter would have it
      for (let i = trail.length - 1, d = 0; i > from; i--) {
        d += Math.hypot(trail[i][0] - trail[i - 1][0], trail[i][1] - trail[i - 1][1]);
        if (d < step) continue;
        d = 0;
        const p = trail[i], age = flight.t - p[5];
        if (flight.touched && p[5] > flight.touched) continue;
        if (!now && age > 2.4) break;
        ink.echo(v, shape, { x: p[0], y: p[1], th: p[2], gx: b.gx, gy: b.gy, big: size / (v.s * WORLD.size) }, now ? 0.55 : 0.46 * (1 - age / 2.4));
      }
      if (flight && flight.touched) groove(v);
    }
    let o;
    if (flight) {
      o = { x: flight.x, y: flight.y, th: flight.th, gx: b.gx, gy: b.gy };
      const small = v.s * WORLD.size, want = W < 700 ? 18 : 27;
      o.big = small < want ? Math.min(6, want / small) : 1;
      if (o.big > 1 && phase === "rest") o.y += 0.1 * (o.big - 1);
      o.floor = flight.x < 0 ? WORLD.cliff : 0;
    } else {
      const [x, y] = handAt();
      o = { x, y, th: holdAngle(), gx: b.gx, gy: b.gy, floor: WORLD.cliff };
      // moving the clip must not move the paper: hold the paper, let the balance wander
      if (drag?.what === "clip") {
        if (!drawnG) { drawnG = [b.gx, b.gy]; drawnAt = [x, y]; }
        o.gx = drawnG[0]; o.gy = drawnG[1];
      } else if (drawnG) {
        const a = 1 - Math.exp(-dt * 9);
        drawnG[0] += (b.gx - drawnG[0]) * a; drawnG[1] += (b.gy - drawnG[1]) * a;
        if (Math.hypot(b.gx - drawnG[0], b.gy - drawnG[1]) < 0.002) drawnG = drawnAt = null; else { o.gx = drawnG[0]; o.gy = drawnG[1]; }
        dirty = 2;
      }
    }
    if (flight) ink.shadow(v, shape, o);
    const m = Math.hypot(...pull);
    if (!flight || flight.t < 1.2) ink.stake(v, flight ? 0.02 : o.x, flight ? WORLD.cliff + WORLD.hand - 0.05 : o.y, flight ? 0 : m);
    ink.thing(v, shape, o, clip, phase === "hold" ? (drag?.what === "clip" || hot ? 2 : 1) : 0);
    if (!flight || flight.t < 1.2) ink.stakeFront();
    if (phase === "fly" && !flight.touched) push(v);
    if (phase === "hold" && !release) {
      // the balance point, at rest exactly where the band holds the paper
      const L = WORLD.size, cs = Math.cos(o.th), sn = Math.sin(o.th), dx = b.gx - o.gx, dy = b.gy - o.gy;
      const p = ink.at(v, o.x + (cs * dx - sn * dy) * L, o.y + (sn * dx + cs * dy) * L, -0.25);
      ink.balance(p[0], p[1], clamp(v.s * 0.022, 6, 10));
      if (m > 0.12 && !demo) {
        const g = ink.g, q = ink.at(v, 0, WORLD.cliff + WORLD.hand), a = Math.atan2(-pull[1], -pull[0]);
        g.font = `600 ${clamp(H * 0.026, 17, 26)}px "Saira Condensed", "Avenir Next Condensed", "Arial Narrow", sans-serif`;
        g.fillStyle = "#1b2833"; g.textAlign = "left"; g.textBaseline = "alphabetic";
        g.fillText(`${tidyThrow(speedOf(m), a).speed.toFixed(1)} m/s`, q[0] + 26, q[1] - 22 - 8);
      }
    }
    if (flight || ink.flakes.length) ink.snow(v, dt, flight && flight.x < 0 ? WORLD.cliff : 0);
    if (phase === "rest") pin(v);
    // light figures where the rock stands behind them
    const e0 = ink.at(v, 0.2, WORLD.cliff, -NEAR), e1 = ink.at(v, 1.5, WORLD.cliff, 8), edge = [Math.max(e0[0], e1[0]), Math.max(e0[1], e1[1])];
    document.body.classList.toggle("rock", phase === "fly" && edge[0] > safe[0] + 70 && edge[1] < safe[1] + 70);
  }

  // The smoke of the big tunnel, laid round the shape itself.
  function breath(v, k, b) {
    const L = WORLD.size, cs = Math.cos(flight.th), sn = Math.sin(flight.th);
    const x = flight.x - (cs * b.gx - sn * b.gy) * L, y = flight.y - (sn * b.gx + cs * b.gy) * L, p = ink.at(v, x, y, -0.25), s = v.f / (v.d - 0.25) * L;
    const gone = flight.touched ? clamp(1 - (flight.t - flight.touched) * 5, 0, 1) : 1;
    const amount = 0.62 * ease(flight.t * 1.6) * clamp(flight.speed / 3.5, 0.25, 1) * gone;
    if (amount < 0.02 || heroMode !== "body") return;
    dark.halo(hero, { mid: [p[0] * k, (H - p[1]) * k], half: 2.35 * s * k, zoom: s / hero.bodySize * k, focus: hero.bodyAt, thick: clamp(s / 90, 0.7, 1.5) * k, turn: flight.th - flight.alpha, amount, W: glc.width, H: glc.height });
  }
  // What the air does to it, as an arrow. As long as the shape is wide when it carries the whole weight.
  function push(v) {
    const c = flight.c, V = flight.speed, q = 0.5 * WORLD.air * V * V * WORLD.size / (flight.b.m * WORLD.g), a = flight.th - flight.alpha;
    let fx = q * (-c[1] * Math.cos(a) - c[0] * Math.sin(a)), fy = q * (-c[1] * Math.sin(a) + c[0] * Math.cos(a));
    const m = Math.hypot(fx, fy), l = 1.05 * WORLD.size * v.s * Math.min(m, 2.2) / Math.max(m, 1e-6), p = ink.at(v, flight.x, flight.y, -0.26);
    ink.arrow(p[0], p[1], fx * l, -fy * l);
  }

  function groove(v) {
    const p = trail.filter((a) => a[5] >= flight.touched), g = ink.g;
    if (p.length < 2) return;
    const fl = flight.x < 0 ? WORLD.cliff : 0;
    g.globalAlpha = 0.5; g.strokeStyle = "#8aa2c2"; g.lineWidth = Math.max(1.2, v.s * 0.07);
    g.beginPath(); g.moveTo(...ink.at(v, p[0][0], fl)); g.lineTo(...ink.at(v, p[p.length - 1][0], fl)); g.stroke(); g.globalAlpha = 1;
  }

  function pin(v) {
    const a = ease((since - 0.8) / 0.7);
    if (a <= 0) return;
    const g = ink.g;
    g.globalAlpha = a;
    // where the earlier throws came down
    g.fillStyle = "#5f7890"; g.font = `600 ${clamp(H * 0.02, 15, 20)}px "Saira Condensed", "Arial Narrow", sans-serif`; g.textAlign = "center"; g.textBaseline = "alphabetic";
    for (const o of ghosts) {
      if (Math.abs(o.x - flight.x) * v.s < 40 || o.x < 0) continue;
      const q = ink.at(v, o.x, 0);
      g.fillText(o.x.toFixed(1), clamp(q[0], 24, W - 24), q[1] - 9);
    }
    g.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- one frame
  let last = 0, ready = false, waited = 0, heroAcc = 0;
  function frame(now) {
    wake = requestAnimationFrame(frame);
    const raw = last ? now - last : 16; last = now;
    const dt = Math.min(0.05, raw / 1000);
    if (raw < 200) slow += (raw - slow) * 0.08;
    if (!ready) {
      waited += raw;
      if (!(tunnelsReady(ctx) && dark.ready())) return;
      ready = true; open();
    }
    clock += dt; since += dt;
    pace(raw);
    const snow = phase === "hold" || phase === "fly" || phase === "rest";

    if (phase === "tunnel") {
      winter.bake(); sound.tunnel(1);
      if (stroke && !auto && pointer) { const n = stroke.length; sound.pencil((n - (frame.n || 0)) * 60 * 6); frame.n = n; } else { frame.n = 0; sound.pencil(0); }
      runAuto(dt);
      if (phase !== "tunnel") return;
      if (live.changed) { live.changed = false; heroUpload(); }
      hero.run(Math.round(clamp(dt * (calm.matches ? 260 : 640), 2, phone ? 14 : 26)));
      drawTunnels(Math.floor(clock * 14) % 7);
      ink.begin(); inkTunnels();
      return;
    }
    if (phase === "sheet") {
      winter.bake(); sound.tunnel(1);
      if (since < 0.6) hero.run(6);
      survey.run(Math.round(survey.tun.t < survey.goal ? gauge : Math.min(gauge, 24)));
      drawTunnels(Math.floor(clock * 14) % 7);
      ink.begin(); inkTunnels();
      if (since > 1.5 && spoken === "" && !friend) say("A flat slice at Reynolds number 1,000. Expect a small paper glider.");
      const took = since, done = survey.tun.t >= survey.goal && survey.tun.pending.length === 0;
      const enough = survey.samples > 40;
      if ((done && took > (demo ? 4.6 : 4.0)) || (took > 6.9 && enough) || (friend && took > 4.4)) finishSheet();
      return;
    }

    // ---- outside
    if (snow) {
      sound.tunnel(phase === "rest" ? 0.25 : 0.4);
      if (inset < 1) { inset = calm.matches ? 1 : Math.min(1, inset + dt / 1.15); dirty = 2; }
      if (demo) runDemo(dt);
      if (release) {
        release.t += dt; dirty = 2;
        const u = Math.min(1, release.t / release.dur), k = 1 - u * u;
        pull = [release.from[0] * k, release.from[1] * k];
        if (u >= 1) { pull = [0, 0]; launch(); }
      }
      if (phase === "fly") fly(dt);
      const moving = moveCam(dt);
      if (ink.flakes.length) dirty = Math.max(dirty, 2);
      if (phase === "rest" && since < 1.8) dirty = 2;
      if (!(moving || dirty > 0 || phase === "fly" || drag)) return;
      dirty--;
      // the big tunnel keeps blowing on the shape, turned to the angle it has right now
      if (phase === "fly" || (phase === "hold" && inset < 1) || drag || release) {
        const a = flight ? flight.alpha : 0;
        if (!hero.bodyAt || heroMode !== "body") heroPrint();
        if (Math.abs(a - heroAngle) > 0.003) {
          let d = a - heroAngle; d -= Math.round(d / 6.2832) * 6.2832;
          d = clamp(d, -0.25, 0.25);
          hero.turn = 0; heroShape(heroAngle + d);
        }
        hero.run(phone ? 10 : 22);
      }
      drawSnow(dt);
      drawTunnels(3);
      inkTunnels();
      if (phase === "hold") placeKeys();
    }
  }

  function fly(dt) {
    acc += dt;
    let n = 0;
    while (acc >= WORLD.dt && !flight.done) {
      acc -= WORLD.dt; flight.step();
      if (++n % 6 === 0) trail.push([flight.x, flight.y, flight.th, flight.alpha, flight.speed, flight.t]);
    }
    if (!flight.touched || flight.x < 0) trail.push([flight.x, flight.y, flight.th, flight.alpha, flight.speed, flight.t]);
    if (flight.hit) {
      const v = Math.hypot(flight.vx, flight.vy), fl = flight.x < 0 ? WORLD.cliff : 0;
      if (!puffed) { sound.snow(v); ink.puff(flight.x, fl, flight.vx, flight.vy, Math.round(clamp(v * 14, 10, 90))); puffed = 1; }
      else if (v > 0.8) ink.puff(flight.x, fl, flight.vx, 0.4, Math.round(v * 0.9));
    } 
    score(flight.x);
    if (!flight.touched) sound.flight(flight.speed, flight.alpha, flight.w); else sound.still();
    if (flight.done) landed();
  }

  // What the page does when nobody touches it.
  function runDemo(dt) {
    if (phase === "hold" && !release) {
      const t0 = calm.matches ? 0.8 : 1.5, t1 = t0 + 1.0;
      const m = clamp((lastThrow.speed - 1.2) / (WORLD.max - 1.2), 0.1, 1) * ease((since - t0) / 1.0);
      pull = [-Math.cos(lastThrow.angle) * m, -Math.sin(lastThrow.angle) * m];
      if (since > t0) dirty = 2;
      if (since > t1 + 0.25) throwIt(lastThrow.speed, lastThrow.angle);
    }
    if (phase === "rest") {
      restTimer += dt;
      if (restTimer > 7 && demoStep < 3 && !calm.matches) { demoStep++; startDemo(); }
      else if (restTimer < 7.1 && demoStep < 3 && !calm.matches) idle = 1;
    }
  }
  const TOUR = ["fish", "wing", "chair", "potato"];
  function startDemo() {
    fresh(true);
    auto = { path: place(PRESETS[TOUR[demoStep % 4]].path), t: demoStep ? -0.5 : 0.62, dur: 1.9 };
  }

  function open() {
    needSurvey();
    const f = location.hash.length > 100 ? decode(location.hash.slice(1)) : null;
    if (f) {
      demo = true; friend = f;
      setShape(fromPoints(f.pts, f.closed));
      clip = f.clip; table = unpack(f.table); bytes = f.table;
      friend.x = Math.round(flyOut(shape, clip, table, START, { speed: f.speed, angle: f.angle }, 999).x * 10) / 10;
      heroShape(0, Math.min(hero.w * 0.42, hero.h * 0.5), [0, 0]);
      fillAt = clock;
      hero.run(200);
      startSheet();
    } else startDemo();
  }

  // Keeps the picture moving: fewer steps when frames are late, then fewer pixels.
  let late = 0;
  function pace(raw) {
    if (phase === "sheet") {
      if (raw > 30) gauge = Math.max(5, gauge * 0.86); else if (raw < 21) gauge = Math.min(64, gauge * 1.08 + 0.2);
      return;
    }
    if (raw > 200) return;
    if (slow > 27) late++; else late = Math.max(0, late - 2);
    if (late > 40 && scale > 0.5) { scale = Math.max(0.5, scale * 0.8); late = 0; slow = 18; sizeGL(); dirty = 3; }
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { cancelAnimationFrame(wake); wake = 0; sound.rest(true); }
    else if (!wake) { last = 0; dirty = 3; wake = requestAnimationFrame(frame); if (sound.c) sound.wake(); }
  });
  addEventListener("resize", resize);
  addEventListener("orientationchange", resize);
  addEventListener("hashchange", () => { if (location.hash.length > 100) location.reload(); });
  glc.addEventListener("webglcontextlost", (e) => { e.preventDefault(); cancelAnimationFrame(wake); wake = 0; say("The graphics chip took a break. Reload to go on."); });
  document.fonts?.load?.('400 90px "Saira Stencil One"', "0123456789").then((f) => { if (f.length) { winter.setDigits('"Saira Stencil One", Impact, sans-serif'); dirty = 3; } }).catch(() => {});

  resize();
  invite(true);
  presetActs();
  wake = requestAnimationFrame(frame);

  window.__fly = { get phase() { return phase; }, get state() { return { demo, since, x: flight?.x, t: flight?.t, alpha: flight?.alpha, inset, scale, slow, gauge, level, clip, lastThrow, best, steps: survey?.tun.t, goal: survey?.goal, ghosts: ghosts.length, wake: !!wake }; }, get clip() { return clipOnScreen(); }, get table() { return table; }, link: () => encode(shape, clip, lastThrow, bytes), get shape() { return shape; }, get trail() { return trail; } };
}
