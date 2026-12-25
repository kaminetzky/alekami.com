// The sheet: lays the picture out, flies the airplane and the three fleets, and hands both to the press.
const SHEET = (function () {
  const root = document.documentElement, canvas = document.getElementById("sheet"), nav = document.querySelector("nav");
  const calmly = matchMedia("(prefers-reduced-motion: reduce)"), DT = FLIGHT.DT, WAIT = [0, .09, .18];  // each plate sees the turn a little later
  const START = [[-.40, .36, .011], [.06, -.44, -.012], [.48, .10, .016]];                              // metres and a slight twist: how the plates lie at first
  const lim = (x, m) => x > m ? m : x < -m ? -m : x;
  let press, L, K = 0, home, near, core, state, before, where, scale = 1, plane;                                   // K pieces an ink, home: their places in metres

  // ---------- the layout, in CSS pixels ----------
  function layout(W, H, safe) {
    const tall = W / H < .82, side = Math.max(tall ? W * .052 : Math.min(W * .0445, H * .0712), 14), left = side + safe[3], right = W - side - safe[1], wide = right - left;
    const foot = (tall ? Math.max(68, H * .092) : Math.max(56, H * .071)) + safe[2], bottom = H - foot, top = safe[0] + side * (tall ? 1 : .8);
    const pad = tall ? Math.max(0, Math.min(1, (W / H - .52) / .22)) : 0;                                 // a tablet has less height for two lines
    const mid = H * (tall ? .535 + .045 * pad : .56), deep = bottom - mid, sun = Math.min(H * (.167 - .037 * pad), wide * .25);
    // A line as wide as the land. Too high for the sheet: the letters get wider instead.
    const line = (text, most) => {
      let w = .42, word = LETTERS.word(text, w, .155);
      while (wide / word.width > most && w < .8) word = LETTERS.word(text, w += .01, .155 + (w - .42) * .12);
      const size = Math.min(most, wide / word.width);
      return { word, size, x: left + (wide - word.width * size) / 2 };
    };
    const lines = tall ? [line("ALEX", H * .215), line("KAMINETZKY", H * .2)] : [line("ALEX KAMINETZKY", H * .275)];
    const gap = tall ? lines[1].size * .2 : 0, block = lines.reduce((a, l) => a + l.size, 0) + gap, room = mid - sun - top - block;
    let y = top + Math.max(0, room * (tall ? .42 : .36));
    for (const l of lines) { y += l.size; l.y = y; y += gap; }
    return {
      W, H, left, right, side, foot, frame: [left, top, right, bottom], mid: [(left + right) / 2, mid], sun, lines, center: [(left + right) / 2, y - gap - block / 2],
      metre: wide / (tall ? 15 : 22), focus: deep * (tall ? 1.76 : 2.7), height: 2640 * deep / (wide * (tall ? .64 : .39)),
      dots: lim(Math.max(3.4, H / 200), 7), haze: deep * .14, mark: Math.max(6.5, Math.min(12, wide * .0085)),
    };
  }
  function fit() {
    const W = innerWidth, H = canvas.clientHeight || innerHeight, probe = document.querySelector(".edge").appendChild(document.createElement("i"));
    probe.style.cssText = "position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)";
    const c = getComputedStyle(probe), safe = [c.paddingTop, c.paddingRight, c.paddingBottom, c.paddingLeft].map(v => parseFloat(v) || 0); probe.remove();
    L = layout(W, H, safe);
    if (W / H < .82 && L.frame[1] < 14) L.frame[1] = 14;
    root.style.setProperty("--side", L.left + "px"); root.style.setProperty("--foot", L.foot + "px"); root.style.setProperty("--type", Math.round(Math.max(18, Math.min(26, H * .023 + 1.4))) + "px");
    nav.style.right = W - L.right + "px";
    const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(5e6 / (W * H))) * scale;
    L.ratio = ratio; press.size(Math.round(W * ratio), Math.round(H * ratio));
    // Every ink gets the same pieces.
    const pieces = L.lines.flatMap(l => l.word.pieces.map(p => ({ q: p.q, size: l.size, x: (l.x + p.x * l.size - L.center[0]) / L.metre, y: (L.center[1] - l.y + p.y * l.size) / L.metre })));
    K = pieces.length; home = new Float64Array(K * 2); pieces.forEach((p, k) => { home[2 * k] = p.x; home[2 * k + 1] = p.y; });
    // The drones about a letter to the left and to the right, to see how the line bends here.
    near = pieces.flatMap(p => { let a = 0, b = 0, da = 9e9, db = 9e9; pieces.forEach((q, j) => { const y = 2 * Math.abs(q.y - p.y), u = Math.abs(q.x - p.x + 1.2) + y, v = Math.abs(q.x - p.x - 1.2) + y; if (u < da && q.x < p.x + .3) { da = u; a = j; } if (v < db && q.x > p.x - .3) { db = v; b = j; } }); return [a, b]; });
    const shapes = new Float32Array(K * 27); where = where || new Float32Array(K * 18);
    for (let i = 0, o = 0; i < 3; i++) for (let k = 0; k < K; k++, o += 9) { pieces[k].q.forEach((v, j) => { shapes[o + j] = j & 1 ? -v : v; }); shapes[o + 8] = i; where[(i * K + k) * 6 + 3] = pieces[k].size * ratio; }
    let mx = 0, my = 0; for (const p of pieces) { mx += p.x / K; my += p.y / K; }
    core = [mx, my, 0, 0]; for (const p of pieces) { core[2] += (p.x - mx) ** 2 + (p.y - my) ** 2; core[3] += (p.y - my) ** 2; }
    press.cut(shapes);
    if (!state) {
      state = new Float64Array(K * 18);
      if (!calmly.matches) for (let i = 0; i < 3; i++) for (let k = 0; k < K; k++) {
        const o = (i * K + k) * 6, [x, y, turn] = START[i], n = () => Math.random() + Math.random() - 1;
        state[o] = x - turn * home[2 * k + 1] + n() * .05; state[o + 1] = y + turn * home[2 * k] + n() * .05; state[o + 4] = n() * .1; state[o + 5] = n() * .25;
      }
      before = state.slice();
    }
  }

  // ---------- the fleets ----------
  let brain = null, rest = new Float64Array(6), settled = -1, clock = 0, slot = [0, 0, 0];
  // One wind for everybody. It crosses the name from left to right, and the lighter drones feel it more.
  const seed = Math.random() * 1e4, chance = i => { const x = Math.sin((i + seed) * 12.9898) * 43758.5453; return 2 * (x - Math.floor(x)) - 1; };
  const wave = t => { const i = Math.floor(t), f = t - i, a = chance(i); return a + (chance(i + 1) - a) * f * f * (3 - 2 * f); };
  function fleets() {
    // The formation leans a little with the turn. The drones have to follow it.
    const s = plane.seen(0, []), aim = [-1.0 * Math.sin(s[4]), -.9 * lim(s[5] / .23, 1.4), .10 * s[4]];
    const dx = aim[0] - slot[0], dy = aim[1] - slot[1], dr = aim[2] - slot[2]; slot = aim;
    const blow = settled < 0 ? 0 : Math.min(1, (clock - settled) / 4), m = DRONE.WEIGHTS;
    before.set(state);
    for (let k = 0; k < K; k++) {
      const x = home[2 * k], y = home[2 * k + 1], t = clock - x / 9, wx = blow * (.27 * wave(t / 2.3) + .1 * wave(t / .9 + 77)), wy = blow * .14 * wave(t / 1.9 + 333), mx = dx - dr * y, my = dy + dr * x;
      for (let i = 0; i < 3; i++) {
        const o = (i * K + k) * 6; state[o] -= mx; state[o + 1] -= my; before[o] -= mx; before[o + 1] -= my;
        DRONE.fly(brain, state, o, m[i], DT, wx / m[i], wy / m[i]);
        state[o] = lim(state[o], 6); state[o + 1] = lim(state[o + 1], 6);
      }
    }
  }

  // ---------- one picture ----------
  const view = { mid: [0, 0], frame: [0, 0, 0, 0], ray: new Float32Array(9), rayX: new Float32Array(9), rayY: new Float32Array(9), lay: new Float32Array(12), mark: new Float32Array(9), pos: [0, 0], cell: [0, 0] };
  const eye = [[], [], []], slip = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  const swing = a => a * Math.abs(a) / (Math.abs(a) + .1);                                               // a bar hangs under its drone and hides the small tilts
  function draw(f) {                                                                                      // f: how far between the last two steps
    const R = L.ratio, M = L.metre * R, F = L.focus * R, cx = L.center[0] * R, cy = L.center[1] * R, e = settled < 0 ? 0 : Math.min(1, (clock - settled) / 1.5), ease = e * e * (3 - 2 * e);
    const c = Math.cos(slot[2]), s = Math.sin(slot[2]);
    const [mx, my, round, tall] = core;                                                                    // the middle of the name and its spread
    for (let i = 0; i < 3; i++) {
      let ax = 0, ay = 0, ar = 0, tilt = 0; const tx = rest[2 * i] * ease, ty = rest[2 * i + 1] * ease;
      for (let k = 0; k < K; k++) {
        const o = (i * K + k) * 6, w = (i * K + k) * 6, x = home[2 * k], y = home[2 * k + 1], ex = before[o] + (state[o] - before[o]) * f - tx, ey = before[o + 1] + (state[o + 1] - before[o + 1]) * f - ty, a = before[o + 4] + (state[o + 4] - before[o + 4]) * f;
        where[w] = cx + (x * c - y * s + slot[0] + ex) * M; where[w + 1] = cy - (x * s + y * c + slot[1] + ey) * M; where[w + 2] = -swing(a) - slot[2];
        ax += ex; ay += ey; ar += (x - mx) * ey - (y - my) * ex; tilt += (y - my) * ex;
      }
      // Neighbours stay joined while the line bends: every piece leans with the drones around it.
      for (let k = 0; k < K; k++) { const a = i * K + near[2 * k], b = i * K + near[2 * k + 1], run = home[2 * near[2 * k + 1]] - home[2 * near[2 * k]], w = (i * K + k) * 6; where[w + 4] = -tilt / tall; where[w + 5] = run > .5 ? lim((state[a * 6 + 1] - state[b * 6 + 1]) / run, .2) : 0; }
      slip[i][0] = ax / K * M; slip[i][1] = -ay / K * M; slip[i][2] = -ar / round;
    }
    if (calmly.matches) { slip[0][0] = -1.1 * R; slip[0][1] = -.4 * R; slip[2][0] = 1.1 * R; slip[2][1] = .6 * R; for (let i = 0; i < 3; i++) for (let k = 0; k < K; k++) { where[(i * K + k) * 6] += slip[i][0]; where[(i * K + k) * 6 + 1] += slip[i][1]; } }
    const mid = [L.mid[0] * R, L.mid[1] * R];
    for (let i = 0; i < 3; i++) plane.seen(WAIT[i] + (1 - f) * DT, eye[i]);
    const mean = j => (eye[0][j] + eye[1][j] + eye[2][j]) / 3, mp = mean(3), mb = mean(4), me = mean(5);
    for (let i = 0; i < 3; i++) {
      const [, , , psi, phi, el, a] = eye[i], [dx, dy, dr] = slip[i], C = Math.cos(dr), S = Math.sin(dr), n = i * 3;
      const ce = Math.cos(el), se = Math.sin(el), cp = Math.cos(psi), sp = Math.sin(psi), cb = Math.cos(phi) / F, sb = Math.sin(phi) / F;
      const right = [-sp * cb + se * cp * sb, cp * cb + se * sp * sb, -ce * sb], down = [se * cp * cb + sp * sb, se * sp * cb - cp * sb, -ce * cb], ahead = [ce * cp, ce * sp, se];
      const ox = -C * dx - S * dy, oy = S * dx - C * dy;
      for (let j = 0; j < 3; j++) { view.ray[n + j] = ahead[j] + right[j] * ox + down[j] * oy; view.rayX[n + j] = right[j] * C - down[j] * S; view.rayY[n + j] = right[j] * S + down[j] * C; }
      // The edges of the sheet follow the plate: its slip, and the turn it has not seen yet.
      const turn = lim(dr - .5 * (phi - mb), .06), px = lim(dx - F * lim(psi - mp, .1), L.side * R * .9), py = lim(dy + F * lim(el - me, .1), L.side * R * .9);
      view.lay.set([Math.cos(turn), Math.sin(turn), px, py], i * 4);
      view.mark.set([mid[0] + px, mid[1] + F * a + py, L.mark * R], n);
    }
    view.mid = mid; view.frame = L.frame.map(v => Math.round(v * R));
    const u = eye[0][0], v = eye[0][1]; view.cell = [2 * Math.floor(u / FLIGHT.MILE), 2 * Math.floor(v / FLIGHT.MILE)]; view.pos = [u - view.cell[0] * 2640, v - view.cell[1] * 2640];
    view.high = eye[0][2]; view.sun = L.sun / L.focus; view.dots = L.dots * R; view.haze = L.haze / L.focus;
    press.pull(where, view);
  }

  // ---------- time ----------
  let last = 0, left = 0, asked = 0, busy = 0, late = 0, frames = 0;
  function tick(now) {
    asked = requestAnimationFrame(tick);
    const s = eye[0], quiet = settled >= 0 && clock > settled + 6 && !plane.stick && now > busy && Math.abs(s[4]) < .3;
    if (quiet && now - last < 30) return;                                                                 // thirty pictures a second are plenty for a calm flight
    const dt = Math.min(.1, (now - last) / 1000); last = now; left += dt;
    // A slow computer gets fewer pixels, once.
    if (!quiet && scale === 1 && ++frames > 20) { late += (dt > .03 ? 1 : 0) - late * .03; if (late > 14) { scale = .66; fit(); } }
    while (left >= DT) { left -= DT; clock += DT; plane.step(); if (brain) fleets(); }
    if (settled < 0 && clock > 8.5) finish(null);
    draw(left / DT);
  }
  const go = () => { if (asked || calmly.matches || document.hidden) return; last = performance.now(); asked = requestAnimationFrame(tick); };
  const stop = () => { cancelAnimationFrame(asked); asked = 0; };

  // ---------- the school ----------
  let worker = null, lessons = 0;
  // The brain that passed the exam, or the one that was trained before if this device was too slow or unlucky.
  function finish(g) { if (settled >= 0) return; brain = g || BRAIN; rest = DRONE.trim(brain); settled = clock; if (worker) worker.terminate(); worker = null; }
  function learn() {
    if (calmly.matches) return;
    try {
      worker = new Worker("school.js");
      worker.onmessage = ({ data }) => { lessons = data.n; if (data.done) finish(data.done === "good" ? data.g : null); else brain = data.g; };
      worker.onerror = () => finish(null);
    } catch (e) { finish(null); }
  }

  // ---------- hands ----------
  function hands() {
    let from = null; const keys = {};
    const end = e => { if (from && e.pointerId === from[2]) { from = null; plane.stick = null; canvas.classList.remove("held"); busy = performance.now() + 9000; } };
    canvas.addEventListener("pointerdown", e => { if (from || e.button || calmly.matches) return; from = [e.clientX, e.clientY, e.pointerId]; canvas.setPointerCapture(e.pointerId); canvas.classList.add("held"); plane.stick = [0, 0]; });
    canvas.addEventListener("pointermove", e => { if (from && e.pointerId === from[2]) { const r = Math.min(320, Math.min(innerWidth, innerHeight) * .42); plane.stick = [lim((e.clientX - from[0]) / r, 1), lim((e.clientY - from[1]) / r, 1)]; } });
    canvas.addEventListener("pointerup", end); canvas.addEventListener("pointercancel", end);
    const key = e => { if (!/^Arrow/.test(e.key) || calmly.matches || e.metaKey || e.altKey) return; keys[e.key] = e.type === "keydown"; const x = !!keys.ArrowRight - !!keys.ArrowLeft, y = !!keys.ArrowDown - !!keys.ArrowUp; if (!from) { plane.stick = x || y ? [x * .7, y * .7] : null; busy = performance.now() + 9000; } e.preventDefault(); };
    addEventListener("keydown", key); addEventListener("keyup", key); addEventListener("blur", () => { for (const k in keys) keys[k] = false; if (!from) plane.stick = null; });
  }

  function start() {
    try { press = PRINT.press(canvas); } catch (e) { console.warn(e); press = null; }
    if (!press) { root.className = ""; return; }
    plane = FLIGHT.plane(1); fit(); plane = FLIGHT.plane(L.height);
    draw(1); learn(); go(); hands();
    let turn = 0;
    addEventListener("resize", () => { cancelAnimationFrame(turn); turn = requestAnimationFrame(() => { const h = plane.home; fit(); const k = L.height / h; plane.home *= k; plane.rescale(k); draw(1); }); });
    document.addEventListener("visibilitychange", () => { if (worker) worker.postMessage({ pause: document.hidden }); if (document.hidden) stop(); else go(); });
    calmly.addEventListener("change", () => location.reload());
    canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); stop(); });
    canvas.addEventListener("webglcontextrestored", () => { press = PRINT.press(canvas); fit(); draw(1); go(); });
  }
  start();
  return { layout, now: () => plane && ({ clock, settled, lessons, scale, brain, slip: slip.map(s => s.map(v => +(v / (L ? L.ratio : 1)).toFixed(3))), bank: plane.phi * 57.3, psi: plane.psi * 57.3, climb: plane.gam * 57.3, h: plane.h, home: plane.home, v: plane.v, road: plane.road, running: !!asked, L }) };
})();
