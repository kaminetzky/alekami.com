// The picture, the clock and the hands.
const ATTITUDE = (() => {
  const F = FLIGHT, D = Math.PI / 180, STEP = 1 / 60;
  const root = document.documentElement, still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  root.className = "live"; // from here on the canvas prints the name, see style.css
  let cv, g, nav, SKY, EARTH, ORANGE;

  // ---------- The poster: where everything is, in device pixels. Its unit is u; an upright stroke of the name is about 33 u wide.
  let L, dpr, sharp = 1;
  const name = document.createElement("canvas"); // the letters, printed once and then only copied
  const trace = (c, points, x = 0, y = 0) => { points.forEach(([a, b], i) => c[i ? "lineTo" : "moveTo"](Math.round(a) + x, Math.round(b) + y)); c.closePath(); };

  function layout() {
    const w = Math.max(200, cv.clientWidth), h = Math.max(200, cv.clientHeight), css = getComputedStyle(nav.parentNode);
    dpr = devicePixelRatio || 1;
    const q = Math.min(dpr, 2, Math.sqrt(8e6 / (w * h))) * sharp, px = v => Math.round(v * q), pad = side => px(parseFloat(css["padding" + side]) || 0);
    const W = cv.width = px(w), H = cv.height = px(h), left = pad("Left"), sill = pad("Top"), foot = px(nav.getBoundingClientRect().top), width = W - left - pad("Right");

    // Upright there are two lines and the horizon rests between them. Otherwise it rests in the middle of the letters. (style.css asks the same question.)
    const two = matchMedia("(max-aspect-ratio: 19/20)").matches; let lines, high, gap = 0, cx = left + (width >> 1), cy, notch;
    if (two) {
      high = Math.round(Math.min(H * .217, width * .52)); cy = Math.round((sill + foot) / 2);
      lines = [LETTERS.line("ALEX", width, high, { sigma: .34, gap: .44 }), LETTERS.line("KAMINETZKY", width, high, { sigma: .42, gap: .4 })];
      gap = lines[0].s >> 1;
    } else {
      high = Math.round(Math.min(H * .385, width * .3) / 2) * 2; cy = Math.round(H / 2);
      lines = [LETTERS.line("ALEX KAMINETZKY", width, high, { centre: "M" })];
      const { s, at: { M: [x, wide] } } = lines[0], d = s * LETTERS.NOTCH;
      notch = [[x + d, 0], [x + wide - d, 0], [x + wide / 2, high / 2]]; cx = left + Math.round(x + wide / 2);
    }
    const half = two ? high + gap : high / 2, top = cy - half, bottom = cy + half;
    const u = clamp(Math.min(lines[0].s / 33, (top - sill) / 200), .55 * q, 1.8 * q), tip = sill + Math.round(30 * u), bar = Math.round(6 * u);

    name.width = width + 4; name.height = bottom - top + 4; const n = name.getContext("2d");
    n.fillStyle = EARTH; n.beginPath();
    lines.forEach((l, i) => l.polys.forEach(p => trace(n, p, 2, 2 + i * (high + 2 * gap))));
    if (notch) trace(n, notch, 2, 2); // orange will cover it; filled, no light shows along the edge
    n.fill("evenodd");

    // Orange is what does not move: the index at the top, and the airplane.
    const fixed = new Path2D(), block = (x, wide) => trace(fixed, [[x, cy - bar], [x + wide, cy - bar], [x + wide, cy + bar], [x, cy + bar]]);
    trace(fixed, [[cx, tip], [cx - tip * .6, 0], [cx + tip * .6, 0]]);
    if (two) { block(cx - 62 * u, 46 * u); block(cx - bar, 2 * bar); block(cx + 16 * u, 46 * u); }
    else { const wing = left - 14 * u; block(0, wing); block(W - wing, wing); trace(fixed, notch, left, top); } // the nose fills the notch of the M and ends in the very middle

    // k is pixels per degree. The 10 degree lines stand between the name and the bank scale, and no line may lie so close to the
    // scale that it comes and goes while the airplane breathes.
    const r = cy - tip, inner = r - 50 * u; let k = Math.min((half + 66 * u) / 10, inner / 12);
    for (const a of [15, 20]) if (Math.abs(inner / k - a) < 1.4) k = inner / (a - 1.4);
    L = { W, H, q, cx, cy, top, bottom, left, u, fixed, r, inner, k, low: two ? foot - 12 * u : 2 * H, reach: clamp(w * .25, 100, 220), bank: 9, pitch: 9 };
    for (const a of nav.children) word(a);
  }

  // The words on the links, in the letters of the name, a little wider and lighter because they are small. Their text stays in the page.
  function word(a) {
    const text = a.dataset.text ||= a.textContent.trim(), h = Math.round(a.clientHeight * dpr / 4) * 2;
    const l = LETTERS.line(text.toUpperCase(), 0, h, { sigma: .34, gap: .75, unit: Math.min(h * .54, a.clientWidth * dpr * .1) });
    const d = l.polys.map(p => "M" + p.map(q => q.map(v => +v.toFixed(1)).join(" ")).join("L") + "z").join("");
    a.innerHTML = `<span class="said">${text}</span>
      <svg aria-hidden="true" viewBox="0 0 ${l.width} ${h}" width="${l.width / dpr}" height="${h / dpr}"><path fill-rule="evenodd" d="${d}"/></svg>`;
  }

  // ---------- One frame. Earth is printed on a clear canvas over a page of sky. Where two shapes of earth meet they cancel ("xor") and
  // sky shows: so letters and marks change ink exactly on the horizon, smooth and without a seam.
  function draw(bank, pitch) {
    const { W, H, cx, cy, k } = L, c = Math.cos(bank), s = -Math.sin(bank), far = W + H;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, W, H); g.fillStyle = g.strokeStyle = EARTH;
    // Like the real one it never loses the horizon: a strip of earth or sky stays at the edge until the nose is nearly straight up or down.
    const deg = pitch / D, off = deg * k, edge = Math.abs(W / 2 * s) + Math.abs((off * c > 0 ? H - cy : cy) * c) + (.09 * ease(66, 82, Math.abs(deg)) - .07) * H, soft = edge * .8;
    const line = Math.abs(off) < soft ? off : Math.sign(off) * (edge - (edge - soft) * Math.exp((soft - Math.abs(off)) / (edge - soft)));
    g.setTransform(c, s, -s, c, cx, cy); g.fillRect(-far, line, 2 * far, 2 * far);
    g.globalCompositeOperation = "xor"; ladder(off, c, s); scale(bank);
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(name, L.left - 2, L.top - 2);
    g.globalCompositeOperation = "source-over"; g.fillStyle = ORANGE; g.fill(L.fixed);
    strip(0, 6 * L.q - cy, c, s, line); strip(1, H - 6 * L.q - cy, c, s, line);
  }
  // Marks live where the name is not: this is the way from a height to the name.
  const free = y => (y < L.cy ? L.top - y : y - L.bottom) - 12 * L.u, thick = () => Math.max(1, Math.round(5 * L.u));

  // Pitch lines every 5 degrees, with numbers at 10, 20 and so on. Beyond 50 up and 30 down arrows show the way back.
  function ladder(off, c, s) {
    const { cy, u, inner, k, low } = L, th = thick(), slope = Math.max(1e-3, Math.abs(s));
    for (let a = -90; a <= 90; a += 5) {
      const y = off - a * k, at = cy + y * c, ten = a % 10 === 0, half = (ten ? 58 : 27) * u, room = Math.min(free(at), low - at, inner - Math.abs(y));
      if (!a || room <= 0) continue;
      if (!ten && (a > 50 || a < -30)) {
        const w = Math.min(34 * u, (room - 9 * u) / (.5 * Math.abs(c) + slope)), d = Math.sign(a), tail = y - .5 * d * w, tip = y + .5 * d * w, t = 9 * u * d;
        if (w < 16 * u) continue;
        g.beginPath(); for (const [px, py] of [[-w, tail], [0, tip], [w, tail], [w, tail - t], [0, tip - t], [-w, tail - t]]) g.lineTo(px, py); g.fill(); continue;
      }
      // A line that comes near the name gets shorter and never touches it. Its numbers need more room, and go first.
      const reach = Math.min(ease(0, 20 * u, room) * (half + 48 * u), (room + 6 * u) / slope), way = Math.min(half, reach), size = ten ? ease(half + 28 * u, half + 40 * u, reach) : 0;
      if (way < 2 * th) continue;
      g.fillRect(-way, y - th / 2, 2 * way, th);
      if (size) for (const side of [-1, 1]) number(Math.abs(a), side * (half + 24 * u), y, 1.55 * u * size);
    }
  }
  const DIGITS = LETTERS.DIGIT.map(d => new Path2D(d));
  function number(v, x, y, size) {
    const t = String(v); g.save(); g.translate(x, y); g.scale(size, size); g.translate(-(t.length * 7.1 - 1.5) / 2 + .8, -4); g.lineWidth = 1.9;
    for (const d of t) { g.stroke(DIGITS[d]); g.translate(7.1, 0); }
    g.restore();
  }

  // The bank scale turns with the horizon, the orange index above it does not. Marks at 10, 20, 30, 45 and 60 degrees, longer at 30 and 60.
  // Near the name and near the sides of the page they shrink away.
  function scale(bank) {
    const { W, cx, cy, u, r } = L, th = thick();
    for (const a of [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60]) {
      const v = a * D - bank, down = Math.cos(v), full = (a ? a % 30 ? 19 : 34 : 24) * u;
      const len = Math.min(full * ease(0, 10 * u, W - cx - r * Math.abs(Math.sin(v))), (free(cy - r * down) + 6 * u) / Math.max(.05, Math.abs(down)));
      if (len < th) continue;
      g.save(); g.rotate(a * D);
      if (a) g.fillRect(-th / 2, -r, th, len); else { g.beginPath(); g.moveTo(0, -r); g.lineTo(-len * .6, len - r); g.lineTo(len * .6, len - r); g.fill(); }
      g.restore();
    }
  }

  // Safari on an iPhone paints the areas behind its bars in the colour of the two strips at the edges of the page. It looks only at new
  // elements, so a new ink needs a new strip. Where the horizon crosses the edge, the strip ends.
  const phone = CSS.supports("-webkit-touch-callout", "none"), strips = [];
  function strip(i, y, c, s, line) {
    const it = strips[i] ||= { el: document.querySelectorAll(".edge")[i], ink: [SKY, EARTH][i] }, ink = y * c > line ? EARTH : SKY;
    if (ink !== it.ink) {
      const fresh = it.el.cloneNode(); fresh.style.background = it.ink = ink; it.el.replaceWith(fresh); it.el = fresh;
      if (!i) document.querySelector("[name=theme-color]").content = ink;
    }
    if (!phone) return;
    const half = L.W / L.q / 2, x = (y * c - line) / s / L.q;
    it.el.style.clipPath = Math.abs(x) < half ? `inset(0 ${x > 0 ? half - x : 0}px 0 ${x > 0 ? 0 : half + x}px)` : "";
  }

  // ---------- The flight. It opens in a right bank of 20 degrees with the student at the controls.
  const s = F.attitude(still ? 0 : 20 * D, 0), was = s.slice(), yoke = new Float64Array(2), seen = new Float64Array(F.NI), nerves = new Float64Array(F.NH);
  const school = still ? null : F.school(), air = F.wind(Math.random);
  let pilot = still ? F.SPARE : school.w, t = 0, calm = 0, spent = 0, mark = still ? F.FLIGHTS : 0, hands = null, roll = null;
  if (!still) s[7] = .1; // the student holds the stick a little too far back

  function step() {
    t += STEP; was.set(s);
    if (mark < F.FLIGHTS) learn();
    const gust = air(STEP, still ? 0 : ease(4.5, 10, t)); let lag;
    if (hands) { yoke.set(hands); lag = .06; calm = 0; roll = null; }
    else {
      // Every now and then a standard rate turn, one to the right, one to the left: 3 degrees a second takes 15.35 degrees of bank at this speed.
      calm += STEP; const leg = calm % 120, turn = still ? 0 : ease(9, 14, leg) * ease(32, 27, leg) - ease(69, 74, leg) * ease(92, 87, leg);
      // An aileron roll, flown by the book: nose up first, then full aileron all the way round. The network keeps the elevator.
      F.think(pilot, s, turn * 15.35 * D, seen, nerves, yoke, roll && roll.gone < 1.9 ? .276 : 0);
      if (roll) { yoke[0] = roll.way; lag = .06; roll.gone += roll.way * s[3] * STEP; if (roll.gone > roll.end) roll = null; }
    }
    F.step(s, yoke[0], yoke[1], STEP, gust[0], gust[1], lag);
  }
  // Lessons in small slices, then the exam, one flight at a time. A device that is far too slow, or a bad mark, gets the pilot that was trained before.
  function learn() {
    const t0 = performance.now(), over = school.attend(t); spent += performance.now() - t0;
    if (over ? F.exam(pilot, mark++) > 3 : school.lessons > 9 && spent / school.lessons > 12) { pilot = F.SPARE; mark = F.FLIGHTS; }
  }

  // ---------- The clock: fixed steps, and a picture in between. Half the pictures are enough while nothing much moves.
  let raf = 0, last = 0, rest = 0, late = 0;
  const wake = () => { if (!raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const sleep = () => { cancelAnimationFrame(raf); raf = 0; };
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = (now - last) / 1000, quiet = t > 5 && calm > 1 && !roll && Math.hypot(s[3], s[4]) < .05;
    if (quiet && dt < .031) return;
    last = now; rest += clamp(dt, 0, .1);
    for (let n = 0; rest >= STEP && n < 4; n++) { step(); rest -= STEP; }
    rest = Math.min(rest, STEP); // slow motion rather than a jump
    if (dpr !== devicePixelRatio) layout(); // the window went to another screen
    paint();
    // Too many late pictures: fewer pixels, once. (30 a second are not late: a phone that saves its battery shows no more.)
    late = quiet ? 0 : dt > .04 ? late + 1 : Math.max(0, late - .5); if (late > 20 && sharp === 1) { sharp = .6; layout(); paint(); }
    if (still && !hands && s[2] > .9999999 && Math.hypot(s[3], s[4]) < 1e-3) sleep();
  }
  function paint() {
    const a = rest / STEP, mix = i => was[i] + (s[i] - was[i]) * a, gy = mix(1), gz = mix(2), bank = Math.atan2(gy, gz), pitch = Math.atan2(-mix(0), Math.hypot(gy, gz));
    if (Math.abs(bank - L.bank) * L.W / 2 + Math.abs(pitch - L.pitch) * L.k / D < .2) return; // moved by less than a fifth of a pixel
    draw(L.bank = bank, L.pitch = pitch);
  }

  // ---------- The hands. Dragging is a yoke, not a handle: left and right roll, down is nose up. A flick rolls all the way round.
  const soft = v => { const a = Math.min(1, Math.abs(v)); return Math.sign(v) * a * (.4 + .6 * a); };
  function listen() {
    let id = null, x0, y0, trail; const keys = new Set();
    const on = (types, f, target = cv) => types.split(" ").forEach(type => target.addEventListener(type, f));
    on("pointerdown", e => {
      if (id !== null || e.button) return;
      id = e.pointerId; x0 = e.clientX; y0 = e.clientY; trail = [[x0, y0, e.timeStamp]]; hands = [0, 0]; cv.className = "held"; cv.setPointerCapture(id); wake();
    });
    on("pointermove", e => {
      if (e.pointerId !== id) return;
      trail.push([e.clientX, e.clientY, e.timeStamp]); if (trail.length > 40) trail.shift();
      hands = [soft((e.clientX - x0) / L.reach), soft((e.clientY - y0) / L.reach)];
    });
    on("pointerup pointercancel lostpointercapture", e => {
      if (e.pointerId !== id) return;
      id = null; hands = null; cv.className = "";
      if (e.type !== "pointerup" || still) return;
      const [x, y, when] = trail.find(p => e.timeStamp - p[2] < 90) || trail[trail.length - 1], dx = e.clientX - x, fast = Math.abs(dx) / Math.max(8, e.timeStamp - when);
      const way = Math.sign(dx), flick = fast > (e.pointerType === "mouse" ? 1.2 : .8) && Math.abs(dx) > 1.5 * Math.abs(e.clientY - y);
      if (flick) roll = { way, gone: 0, end: 2 * Math.PI - way * F.bank(s) - 30 * D }; // the network rolls out the last 30 degrees
    });
    on("keydown keyup", e => {
      if (!/^Arrow/.test(e.key) || e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault(); keys[e.type === "keydown" ? "add" : "delete"](e.key);
      const pull = (a, b) => (keys.has("Arrow" + a) - keys.has("Arrow" + b)) * .7;
      if (id === null) { hands = keys.size ? [pull("Right", "Left"), pull("Down", "Up")] : null; wake(); }
    }, window);
    on("blur", () => { keys.clear(); if (id === null) hands = null; }, window);
    on("resize", () => { layout(); paint(); }, window);
    on("contextmenu", e => { if (e.pointerType === "touch") e.preventDefault(); });
    on("visibilitychange", () => document.hidden ? sleep() : wake(), document);
  }

  function start() {
    cv = document.getElementById("picture"); g = cv.getContext("2d"); nav = document.querySelector("nav");
    [SKY, EARTH, ORANGE] = ["--sky", "--earth", "--orange"].map(v => getComputedStyle(root).getPropertyValue(v).trim());
    layout(); paint(); listen(); if (!still) wake();
  }
  // now() and set() are for the tests.
  const now = () => ({ t, bank: F.bank(s) / D, pitch: F.pitch(s) / D, rate: s[3] / D, lessons: school?.lessons, spent, mark, sharp });
  const set = (bank, pitch) => { F.attitude(bank * D, pitch * D, s); s.fill(0, 3); was.set(s); paint(); };
  return { start, now, set };
})();
