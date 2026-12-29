// The page: a clock, a finger, and what has to be drawn. The land learns in small slices between the pictures.
globalThis.start = () => {
const $ = q => document.querySelector(q), root = document.documentElement, canvas = $("canvas"), nav = $("nav"), quiet = matchMedia("(prefers-reduced-motion: reduce)");
const { STEP, ALL } = SCHOOL, EVENING = 45, GLIDE = 6;       // seconds: how long the evening rises, how long the eye glides
let press, L, cam, still, school, flight, lamps, finger = null, time = 0, last = 0, rest = 0, raf = 0, nap = 0, late = 0, frames = 0, fine = 1, drawn = -1, shown = true, ready = false;
const smooth = t => (t = Math.max(0, Math.min(1, t)), t * t * (3 - 2 * t));

// Where the K and the links begin is written in the style sheet; the land follows it.
function size() {
  const W = canvas.clientWidth, H = canvas.clientHeight, left = nav.getBoundingClientRect().left, safe = parseFloat(getComputedStyle(nav).paddingRight) || 0; if (!W || !H) return false; if (L && L.W === W && L.H === H && L.left === left) return true;
  L = LAND.layout(W, H, left, safe); still = [VIEW.plain(LAND.PLAIN), ...LAND.country(L)].map(u => VIEW.solid(u, u.planes, L.cam)); flight = new FLIGHT.Flight(L.turn); drawn = -1; finger = null; root.classList.remove("held");
  // Another window is another country. What was learned is kept: the same number of steps, or the finished land.
  const done = school ? school.done : 0; school = new SCHOOL.School(L); if (done >= ALL || quiet.matches) school.finish(); else while (school.done < done) school.step();
  lamps ||= L.letters.map((_, i) => i < 4 ? 1 : 0); return true;
}
// How far the finger is from a letter on the screen, and so how high it leaves it.
const apart = (o, x, y) => { let best = 1e9, inside = true, turn = 0; o.forEach((a, i) => { const b = o[(i + 1) % o.length], X = b[0] - a[0], Y = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * X + (y - a[1]) * Y) / (X * X + Y * Y))), side = Math.sign(X * (y - a[1]) - Y * (x - a[0])); best = Math.min(best, Math.hypot(x - a[0] - X * t, y - a[1] - Y * t)); if (turn && side !== turn) inside = false; turn = side; }); return inside ? 0 : best; };
const pressed = () => L.letters.map(l => { const d = Math.min(...l.map(q => apart(q.map(p => L.cam.see([...p, LAND.RISE / 2])), finger.x, finger.y))); return .1 + .9 * smooth((d / L.press - .12) / .88); });

// Everything moves on by a moment. True when the land has to be drawn again.
function live(dt) {
  let busy = false; time += dt;
  for (rest += dt; rest >= STEP; rest -= STEP) { if (finger) { finger.x += (finger.to[0] - finger.x) * .08; finger.y += (finger.to[1] - finger.y) * .08; } if (school.step(finger && pressed())) busy = true; }
  const evening = level(); L.letters.forEach((_, i) => { const up = school.net.height(i) > LAND.shade(evening, L.middle[i]), v = Math.max(0, Math.min(1, lamps[i] + (up ? dt / .45 : -dt / .16))); if (v !== lamps[i]) { lamps[i] = v; busy = true; } });
  return busy || time < GLIDE;
}
const dusk = () => quiet.matches ? 1 : 1 - (1 - Math.min(1, time / EVENING)) ** 1.6, level = () => L.first + (L.last - L.first) * dusk();
function land() {
  const away = quiet.matches ? 0 : (1 - Math.min(1, time / GLIDE)) ** 3; cam = away ? LAND.camera(L.W, L.H, L.f, L.dist, L.pitch + L.glide[1] * away, L.glide[0] * away) : L.cam;
  press.land(L, cam, [...still, ...VIEW.sweep(school.net.units.map((u, k) => VIEW.solid(u, school.net.planes(k), cam)), cam)], lamps.map(smooth), level(), dusk(), L.ratio * fine); drawn = time;
}
// The aircraft, if any of it is in the picture.
function craft() {
  const a = flight.pose(quiet.matches ? L.turn.best : time - L.turn.steady, L.cam.at), q = cam.see(a.at), span = FLIGHT.SPAN / q[2] * L.f, m = span * .6; if (q[2] < 60 || q[0] < -m || q[0] > L.W + m || q[1] < -m || q[1] > L.H + m) return null;
  const s = FLIGHT.shape(a, LAND.sun, cam.at), l = cam.see(s.lamp.at); const g = cam.see(s.glint.at); return { ...s, x: q[0], y: q[1], span, lamps: [{ x: l[0], y: l[1], c: s.lamp.c, big: 1, soft: 0 }, ...s.glint.big > .1 ? [{ x: g[0], y: g[1], c: [1, .99, .95], big: s.glint.big, soft: 1 }] : []] };
}
function draw(all) { if (all) land(); const c = craft(); if (all || c || shown) press.frame(L, cam, c); shown = !!c; frames++; }

function tick(now) {
  if (quiet.matches) return go();      // asked for while it moves, and not every browser says so
  raf = requestAnimationFrame(tick);
  const busy = finger || school.done < ALL || school.back || school.rescue || time < GLIDE; if (!busy && now - last < 28) return;      // 30 pictures a second are enough when only the aircraft moves
  const gone = Math.max(0, now - last) / 1000; last = now; if (frames > 5 && fine === 1 && busy && gone < .5) { late += gone > .045 ? 1 : late > 0 ? -.2 : 0; if (late > 10) fine = .66; }
  // While only the evening rises, its edge needs ten pictures a second. When it stands, the land is not drawn at all.
  const moved = live(Math.min(.05, gone)); draw(moved || drawn < 0 || drawn < EVENING && time - drawn > .1);
  if (!moved && time > EVENING && drawn >= EVENING && !press.rested) { press.rest(); press.rested = true; } else if (moved) press.rested = false;
  if (!shown && !busy && time > EVENING) { cancelAnimationFrame(raf); nap = setTimeout(go, 120); }      // nothing moves until the aircraft comes back
}
function stop() { cancelAnimationFrame(raf); clearTimeout(nap); }
function go() {
  stop(); if (document.hidden || !ready) return;
  if (quiet.matches) { school.finish(); lamps.fill(1); finger = null; root.classList.remove("held"); draw(true); return; }
  last = performance.now(); raf = requestAnimationFrame(tick);
}
// The picture takes the place of the poster only when it has really been drawn. If anything fails, the poster stays or comes back: it shows the same land.
function open() { try { if (!size()) return; press ||= new Press(canvas); draw(true); ready = true; root.classList.add("live"); go(); } catch (e) { press = null; ready = false; root.classList.remove("live"); } }
open();
addEventListener("resize", () => { if (!ready) return open(); if (size()) { draw(true); if (time > EVENING) go(); } });
document.addEventListener("visibilitychange", go); quiet.addEventListener("change", go);
canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); stop(); ready = false; press = null; root.classList.remove("live"); }); canvas.addEventListener("webglcontextrestored", open);

// A finger or the mouse button presses the land into the shade. Letting go hands it back to the network.
const where = e => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
const up = e => { if (!finger || e.pointerId !== undefined && e.pointerId !== finger.id) return; finger = null; root.classList.remove("held"); };
canvas.addEventListener("pointerdown", e => { if (!ready || quiet.matches || e.button || e.ctrlKey) return; try { canvas.setPointerCapture(e.pointerId); } catch {} const p = where(e); finger = { id: e.pointerId, x: p[0], y: p[1], to: p }; root.classList.add("held"); go(); });
canvas.addEventListener("pointermove", e => { if (finger && e.pointerId === finger.id) finger.to = where(e); });
for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) canvas.addEventListener(n, up);
addEventListener("blur", up); addEventListener("contextmenu", up);                // a menu can swallow the release
document.addEventListener("touchstart", () => {}, { passive: true });      // so that the links answer a finger on an iPhone
globalThis.PAGE = { get state() { return { done: school.done, back: school.back, rescue: school.rescue, fine, ratio: L.ratio, time, ready, frames, drawn, shown }; }, set time(t) { time = t; drawn = -1; }, get time() { return time; }, get L() { return L; }, get lamps() { return lamps; }, get school() { return school; }, go };
};
