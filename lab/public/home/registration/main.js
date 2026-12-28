// The sheet: lays the picture out, flies the airplane and the three fleets, and hands both to the press.
const SHEET = (function () {
  const root = document.documentElement, canvas = document.getElementById("sheet"), nav = document.querySelector("nav");
  const calmly = matchMedia("(prefers-reduced-motion: reduce)"), DT = FLIGHT.DT, WAIT = [0, .09, .18];  // each plate sees the turn a little later
  // How the plates lie at first, in metres, and a slight twist. Only the lightest ink lies far off: coral and blue stay within
  // half a stroke of each other and carry the name, so it can be read from the first moment.
  const START = [[-.62, .50, .014], [.02, -.17, -.006], [.17, .03, .007]];
  const REST = [[-1, -.4], [0, 0], [1, .6]], HOLD = .6;                                                   // where they lie in the end, in fringes, and how long the name stays pure black
  const CELL = [4, 2], WHERE = innerHeight < 500 ? 250 : 0;                                               // where over the endless land the flight begins, in feet (a low sheet: a little further, past three hair-thin slivers of fields)
  const lim = (x, m) => x > m ? m : x < -m ? -m : x;
  let press, L, K = 0, home, near, bars, core, state, before, where, slow = false, plane;                          // K pieces an ink, home: their places in metres

  // ---------- the layout, in CSS pixels ----------
  function layout(W, H, safe) {
    const tall = W / H < .64, side = Math.max(tall ? W * .052 : Math.min(W * .0445, H * .0712), 14), left = side + safe[3], right = W - side - safe[1], wide = right - left;
    const foot = (tall ? Math.max(68, H * .092) : Math.max(56, H * .071)) + safe[2], bottom = H - foot, top = safe[0] + side * (tall ? 1 : .8);
    const pad = tall ? Math.max(0, Math.min(1, (W / H - .52) / .22)) : 0;                                 // a short phone has less height for two lines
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
    const type = Math.round(Math.max(18, Math.min(26, H * .023 + 1.4)));
    return {
      W, H, left, right, side, foot, type, trim: bottom + (foot - safe[2] - type) / 2 - 8, fringe: Math.max(1.6, Math.min(4, wide * .0019)), frame: [left, top, right, bottom], mid: [(left + right) / 2, mid], sun, lines, center: [(left + right) / 2, y - gap - block / 2],
      metre: wide / (tall ? 15 : 22), focus: deep * (tall ? 1.76 : 2.7), height: 2640 * deep / (wide * (tall ? .64 : .39)),
      dots: lim(Math.max(3.4, H / 200), 7), haze: deep * .14, mark: Math.max(6.5, Math.min(12, wide * .0085)),
    };
  }
  function fit() {
    const W = innerWidth, H = canvas.clientHeight || innerHeight, probe = document.querySelector(".edge").appendChild(document.createElement("i"));
    probe.style.cssText = "position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)";
    const c = getComputedStyle(probe), safe = [c.paddingTop, c.paddingRight, c.paddingBottom, c.paddingLeft].map(v => parseFloat(v) || 0); probe.remove();
    L = layout(W, H, safe);
    root.style.setProperty("--side", L.left + "px"); root.style.setProperty("--foot", L.foot + "px"); root.style.setProperty("--type", L.type + "px");
    nav.style.right = W - L.right + "px";
    let ratio = Math.min(devicePixelRatio || 1, 2, Math.max(1, Math.sqrt(5e6 / (W * H)))); if (slow) ratio = Math.max(ratio * .66, Math.min(ratio, .8));
    L.ratio = ratio; press.size(Math.round(W * ratio), Math.round(H * ratio));
    // Every ink gets the same pieces.
    const pieces = L.lines.flatMap(l => l.word.pieces.map(p => ({ ...p, size: l.size, x: (l.x + p.x * l.size - L.center[0]) / L.metre, y: (L.center[1] - l.y + p.y * l.size) / L.metre })));
    K = pieces.length; home = new Float64Array(K * 2); pieces.forEach((p, k) => { home[2 * k] = p.x; home[2 * k + 1] = p.y; });
    // The pieces before and after in the same bar, and the way from the one to the other, up or to the right.
    bars = pieces.map((p, k) => { const a = k - (p.from ? 1 : 0), b = k + (p.to ? 1 : 0), j = p.lying ? 0 : 1; return { a, b, lying: p.lying, run: home[2 * b + j] - home[2 * a + j] }; });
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
        const o = (i * K + k) * 6, part = pieces[k].size / pieces[0].size, [x, y, turn] = START[i].map((v, j) => j < 2 ? v * part : v), n = () => (Math.random() + Math.random() - 1) * part;
        state[o] = x - turn * home[2 * k + 1] + n() * .05; state[o + 1] = y + turn * home[2 * k] + n() * .05; state[o + 4] = n() * .1; state[o + 5] = n() * .25;
      }
      before = state.slice();
    }
  }

  // ---------- the fleets ----------
  // settled: when the brain had passed. met: when all three inks lay on each other. Both in seconds of the clock.
  let brain = null, rest = new Float64Array(6), settled = -1, met = -1, clock = 0, slot = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  // One wind for everybody. It crosses the name from left to right, and the lighter drones feel it more.
  const seed = Math.random() * 1e4, chance = i => { const x = Math.sin((i + seed) * 12.9898) * 43758.5453; return 2 * (x - Math.floor(x)) - 1; };
  const wave = t => { const i = Math.floor(t), f = t - i, a = chance(i); return a + (chance(i + 1) - a) * f * f * (3 - 2 * f); };
  function fleets() {
    // The formation leans a little with the turn, each ink with the turn its own plate sees. The drones have to follow it.
    const step = slot.map((old, i) => { const s = plane.seen(WAIT[i], []), aim = [-1.0 * Math.sin(s[4]), -.9 * lim(s[5] / .23, 1.4), .10 * s[4]]; slot[i] = aim; return aim.map((v, j) => v - old[j]); });
    const blow = met < 0 ? 0 : Math.min(1, Math.max(0, clock - met - HOLD) / 4), m = DRONE.WEIGHTS;
    let apart = 0;
    before.set(state);
    for (let k = 0; k < K; k++) {
      const x = home[2 * k], y = home[2 * k + 1], t = clock - x / 9, wx = blow * (.2 * wave(t / 2.3) + .07 * wave(t / .9 + 77)), wy = blow * .1 * wave(t / 1.9 + 333);
      for (let i = 0; i < 3; i++) {
        const o = (i * K + k) * 6, mx = step[i][0] - step[i][2] * y, my = step[i][1] + step[i][2] * x; state[o] -= mx; state[o + 1] -= my; before[o] -= mx; before[o + 1] -= my;
        DRONE.fly(brain, state, o, m[i], DT, wx / m[i], wy / m[i]);
        state[o] = lim(state[o], 6); state[o + 1] = lim(state[o + 1], 6);
        apart = Math.max(apart, Math.abs(state[o] - rest[2 * i]), Math.abs(state[o + 1] - rest[2 * i + 1]));
      }
    }
    if (settled >= 0 && met < 0 && (apart * L.metre < 2 || clock > settled + 1.6)) met = clock;
  }

  // ---------- one picture ----------
  const view = { mid: [0, 0], frame: [0, 0, 0, 0], ray: new Float32Array(9), rayX: new Float32Array(9), rayY: new Float32Array(9), lay: new Float32Array(12), mark: new Float32Array(9), pos: [0, 0], cell: [0, 0] };
  const eye = [[], [], []], slip = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  const swing = a => a * Math.abs(a) / (Math.abs(a) + .1);                                               // a bar hangs under its drone and hides the small tilts
  const smooth = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
  const EX = [], EY = [];
  function draw(f) {                                                                                      // f: how far between the last two steps
    const R = L.ratio, M = L.metre * R, F = L.focus * R, cx = L.center[0] * R, cy = L.center[1] * R, ease = settled < 0 ? 0 : smooth((clock - settled) / .9);
    // After a moment of pure black the plates lie as on every good print: a hairline of yellow on one side, of blue on the other.
    const open = calmly.matches ? 1 : met < 0 ? 0 : smooth((clock - met - HOLD) / 2), fringe = Math.max(2, Math.round(L.fringe * R)) * open;
    const [mx, my, round, tall] = core;                                                                    // the middle of the name and its spread
    for (let i = 0; i < 3; i++) {
      let ax = 0, ay = 0, ar = 0, tilt = 0; const c = Math.cos(slot[i][2]), s = Math.sin(slot[i][2]), lx = REST[i][0] * fringe, ly = REST[i][1] * fringe, tx = rest[2 * i] * ease, ty = rest[2 * i + 1] * ease;
      for (let k = 0; k < K; k++) {
        const o = (i * K + k) * 6, x = home[2 * k], y = home[2 * k + 1], ex = before[o] + (state[o] - before[o]) * f - tx, ey = before[o + 1] + (state[o + 1] - before[o + 1]) * f - ty; EX[k] = ex; EY[k] = ey;
        ax += ex; ay += ey; ar += (x - mx) * ey - (y - my) * ex; tilt += (y - my) * ex;
      }
      // The pieces of a bar share their joints: a bar may bend, it never steps. Neighbour letters stay joined in the same way,
      // every piece leans with the drones around it. While the brain still learns, each drone carries its piece as it can.
      for (let k = 0; k < K; k++) {
        const o = (i * K + k) * 6, w = o, x = home[2 * k], y = home[2 * k + 1], { a: p, b: q, lying, run } = bars[k], both = p < k && q > k ? ease * .25 : 0, l = near[2 * k], r = near[2 * k + 1], wide = home[2 * r] - home[2 * l];
        const ex = EX[k] + (EX[p] - 2 * EX[k] + EX[q]) * both, ey = EY[k] + (EY[p] - 2 * EY[k] + EY[q]) * both, a = before[o + 4] + (state[o + 4] - before[o + 4]) * f;
        let sx = -tilt / tall, sy = wide > .5 ? lim((EY[l] - EY[r]) / wide, .2) : 0;
        if (run) { if (lying) sy += (lim((EY[p] - EY[q]) / run, .2) - sy) * ease; else sx += (lim((EX[p] - EX[q]) / run, .2) - sx) * ease; }
        where[w + 4] = sx; where[w + 5] = sy;
        where[w] = cx + (x * c - y * s + slot[i][0] + ex) * M + lx; where[w + 1] = cy - (x * s + y * c + slot[i][1] + ey) * M + ly;
        where[w + 2] = -swing(a) * (1 - ease) - slot[i][2];                                                // once they can fly the drones hold their bars straight
      }
      slip[i][0] = ax / K * M + lx; slip[i][1] = -ay / K * M + ly; slip[i][2] = -ar / round;
    }
    const mid = [L.mid[0] * R, L.mid[1] * R];
    for (let i = 0; i < 3; i++) plane.seen(WAIT[i] + (1 - f) * DT, eye[i]);
    // Headings are compared as differences, or the plates would jump where east wraps round.
    const mean = j => (eye[0][j] + eye[1][j] + eye[2][j]) / 3, aside = eye.map(e => Math.atan2(Math.sin(e[3] - eye[1][3]), Math.cos(e[3] - eye[1][3]))), mp = (aside[0] + aside[2]) / 3, mb = mean(4), me = mean(5);
    for (let i = 0; i < 3; i++) {
      const [, , , psi, phi, el, a] = eye[i], [dx, dy, dr] = slip[i], C = Math.cos(dr), S = Math.sin(dr), n = i * 3;
      const ce = Math.cos(el), se = Math.sin(el), cp = Math.cos(psi), sp = Math.sin(psi), cb = Math.cos(phi) / F, sb = Math.sin(phi) / F;
      const right = [-sp * cb + se * cp * sb, cp * cb + se * sp * sb, -ce * sb], down = [se * cp * cb + sp * sb, se * sp * cb - cp * sb, -ce * cb], ahead = [ce * cp, ce * sp, se];
      const ox = -C * dx - S * dy, oy = S * dx - C * dy;
      for (let j = 0; j < 3; j++) { view.ray[n + j] = ahead[j] + right[j] * ox + down[j] * oy; view.rayX[n + j] = right[j] * C - down[j] * S; view.rayY[n + j] = right[j] * S + down[j] * C; }
      // The edges of the sheet follow the plate: its slip, and the turn it has not seen yet.
      const turn = lim(dr - .5 * (phi - mb), .06), px = lim(dx - F * lim(aside[i] - mp, .1), L.side * R * .9), py = lim(dy + F * lim(el - me, .1), L.side * R * .9);
      view.lay.set([Math.cos(turn), Math.sin(turn), px, py], i * 4);
      view.mark.set([mid[0] + px, mid[1] + F * a + py, L.mark * R], n);
    }
    view.mid = mid; view.frame = L.frame.map(v => Math.round(v * R)); view.trim = Math.round(L.trim * R);
    const u = eye[0][0] + WHERE, v = eye[0][1], a = Math.floor(u / FLIGHT.MILE), b = Math.floor(v / FLIGHT.MILE); view.cell = [2 * a + CELL[0], 2 * b + CELL[1]]; view.pos = [u - a * FLIGHT.MILE, v - b * FLIGHT.MILE];
    view.high = eye[0][2]; view.sun = L.sun / L.focus; view.dots = L.dots * R; view.haze = L.haze / L.focus;
    press.pull(where, view);
  }

  // ---------- time ----------
  let last = 0, left = 0, asked = 0, busy = 0, late = 0, frames = 0;
  function tick(now) {
    asked = requestAnimationFrame(tick);
    const s = eye[0], quiet = met >= 0 && clock > met + 14 && !plane.stick && now > busy && Math.abs(s[4]) < .3 && Math.abs(s[4] - eye[2][4]) < .007;
    if (now - last < (quiet ? 30 : 10)) return;                                                           // thirty pictures a second are plenty for a calm flight (sixty while it rolls), and nothing needs 120
    const dt = Math.min(.1, (now - last) / 1000); last = now; left += dt;
    // A slow computer gets fewer pixels, once. Thirty pictures a second are not slow: phones that save power do just that.
    if (!quiet && !slow && ++frames > 20) { late += (dt > .042 ? 1 : 0) - late * .03; if (late > 14) { slow = true; fit(); } }
    while (left >= DT) { left -= DT; clock += DT; if (clock > 5 || met >= 0 && clock > met + HOLD) plane.go(); plane.step(); if (brain) fleets(); }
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
    // Whatever goes wrong before the first print: the browser sets the sheet by itself (see the head of index.html).
    const print = () => { press = PRINT.press(canvas); if (!press) return false; root.className = "print"; fit(); if (!plane) plane = FLIGHT.plane(L.height); draw(1); root.dataset.inked = 1; return true; };
    try { if (!print()) throw Error("no WebGL2"); } catch (e) { console.info(e.message); press = null; root.className = ""; return; }
    learn(); go(); hands();
    let turn = 0;
    addEventListener("resize", () => { cancelAnimationFrame(turn); turn = requestAnimationFrame(() => { const h = plane.home; fit(); const k = L.height / h; plane.home *= k; plane.rescale(k); draw(1); }); });
    document.addEventListener("visibilitychange", () => { if (worker) worker.postMessage({ pause: document.hidden }); if (document.hidden) stop(); else go(); });
    calmly.addEventListener("change", () => location.reload());
    canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); stop(); setTimeout(() => { if (press.gl.isContextLost()) root.className = ""; }, 700); });
    canvas.addEventListener("webglcontextrestored", () => { try { if (print()) go(); } catch (e) { root.className = ""; } });
  }
  start();
  return { layout, now: () => plane && ({ clock, settled, met, lessons, slow, brain, slip: slip.map(s => s.map(v => +(v / (L ? L.ratio : 1)).toFixed(3))), bank: plane.phi * 57.3, psi: plane.psi * 57.3, climb: plane.gam * 57.3, h: plane.h, home: plane.home, v: plane.v, road: plane.road, run: plane.run, running: !!asked, L }) };
})();
