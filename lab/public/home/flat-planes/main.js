// The page: a clock, a finger, and what has to be drawn. The land learns in small slices between the pictures, 120 steps for every second.
globalThis.start = () => {
const $ = q => document.querySelector(q), root = document.documentElement, canvas = $("canvas"), links = [...document.querySelectorAll("a")], pad = $("main");
const SEED = 10, STEP = 1 / 120, OPENING = 384, BACK = 260, quiet = matchMedia("(prefers-reduced-motion: reduce)");
const plan = f => [.008 + .07 * f * f + .02 * f, Math.max(.25, 1.3 - 1.3 * f)];      // how fast, and how closely it looks at the edges
let press, L, net, land, flight, done = 0, back = 0, finger = null, time = 0, last = 0, raf = 0, late = 0, frames = 0, fine = 1, inkTop = "", inkFoot = "", rescue = 0;

function size() {
  const s = getComputedStyle(pad), W = canvas.clientWidth, H = canvas.clientHeight, px = v => parseFloat(v) || 0; if (!W || !H || L && L.W === W && L.H === H) return;
  L = LAND.layout(W, H, Math.max(px(s.paddingLeft), px(s.paddingRight)), px(s.paddingBottom));
  const goal = LAND.country(L); net = new Net(L, goal, LAND.country(L, Net.dice(SEED)), SEED); land = null; back = 0; finger = null;
  // Another window is another country. What was learned is kept: the same number of steps, or the finished land.
  if (done >= OPENING || quiet.matches) { net.w.set(net.goal); done = OPENING; } else for (let i = 0; i < done; i++) net.step(...plan(i / OPENING));
  if (!flight || flight.n !== L.circles) { flight = new FLIGHT.Flight(L.circles); for (let i = 0; i < 8 / STEP; i++) flight.step(STEP); }
  links.forEach((a, i) => { const [x, y, w, h] = L.links[i]; a.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px;font-size:${Math.round(h * .5)}px`; });
}
function learn() {
  if (finger) { finger.x += (finger.to[0] - finger.x) * .14; finger.y += (finger.to[1] - finger.y) * .14; net.step(.05, 1, [finger.x, finger.y, L.press]); }
  else if (done < OPENING) { net.step(...plan(done / OPENING)); if (++done === OPENING) check(); }
  else if (back) { net.step(.06, back > BACK * .6 ? 1 : .4); if (!--back) check(); }
  else if (rescue) { for (let i = 0; i < net.w.length; i++) net.w[i] += (net.goal[i] - net.w[i]) / rescue; rescue--; }
  else return;
  land = null;
}
// The end is always right: if a corner is more than two pixels off, weights that are known to be good take over.
function check() { if (net.free.some(k => net.units[k].kind === "name" && !(net.off(k) < 2))) rescue = 40; }

const hex = c => "#" + c.map(v => Math.round(v * 255).toString(16).padStart(2, "0")).join("");
function draw() {
  const I = LIGHT.light(time), m = L.size; land ||= net.units.map((u, k) => VIEW.land(u.kind, net.planes(k)));
  const at = [flight.x * m, L.line + flight.y * m, L.up], plane = FLIGHT.shape(...at, flight.head, flight.bank, m), solids = [...VIEW.PLAINS, ...land, ...plane.parts.map(VIEW.part)], lamps = [];
  VIEW.colour(solids, I);
  if (I.night) { const i = FLIGHT.seenLamp([-at[0], -at[1]], flight.head); lamps.push({ at: plane.lamps[i], ink: [...[[1, .16, .16], [.1, .92, .5], [1, 1, 1]][i], I.night], big: 3 }); }
  press.frame(L, I, solids, lamps, L.ratio * fine);
  // An iPhone paints the areas behind its bars in the colour of what is fixed at the edges, and looks only at new elements.
  const top = hex(I.sky[0]), foot = hex(LIGHT.paint(I, "hill", L.foot3, 0)[0]);
  if (frames % 40 === 0 && (top !== inkTop || foot !== inkFoot)) { inkTop = top; inkFoot = foot; for (const [q, c] of [[".edge.head", top], [".edge.foot", foot]]) { const old = $(q), e = old.cloneNode(); e.style.background = c; old.replaceWith(e); } $("meta[name=theme-color]").content = top; }
  frames++;
}
function tick(now) {
  raf = requestAnimationFrame(tick);
  const busy = finger || done < OPENING || back || rescue; if (!busy && now - last < 28) return;      // 30 pictures a second are enough when only the aircraft moves
  const gone = (now - last) / 1000, dt = Math.min(.05, gone); last = now;
  if (frames > 5 && fine === 1 && gone < .5) { late += gone > .034 && busy || gone > .055 ? 1 : late > 0 ? -.2 : 0; if (late > 12) fine = .66; }
  time += dt; for (tick.rest = (tick.rest || 0) + dt; tick.rest >= STEP; tick.rest -= STEP) { learn(); flight.step(STEP); }
  draw();
}
function go() { cancelAnimationFrame(raf); if (document.hidden) return; size(); if (quiet.matches) { land = null; draw(); return; } last = performance.now(); raf = requestAnimationFrame(tick); }

try { press = new Press(canvas); } catch { return; }
root.classList.add("live"); size(); draw();
addEventListener("resize", () => { size(); draw(); }); document.addEventListener("visibilitychange", go); quiet.addEventListener("change", go);
canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); cancelAnimationFrame(raf); }); canvas.addEventListener("webglcontextrestored", () => { press = new Press(canvas); go(); });
// A finger or the mouse button presses the land flat. Letting go hands it back to the network.
const where = e => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
canvas.addEventListener("pointerdown", e => { if (quiet.matches || e.button) return; canvas.setPointerCapture(e.pointerId); const p = where(e); finger = { id: e.pointerId, x: p[0], y: p[1], to: p }; root.classList.add("held"); });
canvas.addEventListener("pointermove", e => { if (finger && e.pointerId === finger.id) finger.to = where(e); });
const up = e => { if (!finger || e.pointerId !== finger.id) return; finger = null; root.classList.remove("held"); if (done < OPENING) done = Math.min(done, OPENING >> 2); else back = BACK; };
canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
globalThis.PAGE = { get state() { return { done, back, rescue, error: net.error, fine, ratio: L.ratio, time }; }, set time(t) { time = t; }, get net() { return net; }, get flight() { return flight; }, get L() { return L; } };
go();
};
