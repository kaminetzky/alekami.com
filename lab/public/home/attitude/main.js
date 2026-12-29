// The picture, the clock and the hands.
const ATTITUDE = (() => {
  const F = FLIGHT, D = Math.PI / 180, STEP = 1 / 60;
  const root = document.documentElement, still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  let cv, g, nav, SKY, EARTH, ORANGE;

  // ---------- The poster: where everything is, in device pixels. Its unit is u, one pixel on a laptop.
  let L, dpr, sharp = 1;
  const trace = (c, points, x = 0, y = 0) => { points.forEach(([a, b], i) => c[i ? "lineTo" : "moveTo"](Math.round(a) + x, Math.round(b) + y)); c.closePath(); };

  function layout() {
    const w = Math.max(200, cv.clientWidth), h = Math.max(200, cv.clientHeight), css = getComputedStyle(nav.parentNode);
    dpr = devicePixelRatio || 1;
    // At most two pixels per point, and never less than one: this page is nothing but edges.
    const q = Math.max(Math.min(1, dpr), Math.min(dpr, 2, Math.sqrt(8e6 / (w * h))) * sharp), px = v => Math.round(v * q), pad = side => px(parseFloat(css["padding" + side]) || 0);
    const W = cv.width = px(w), H = cv.height = px(h), left = pad("Left"), sill = pad("Top"), foot = px(nav.getBoundingClientRect().top), width = W - left - pad("Right");

    // Upright there are two lines and the horizon rests between them. Otherwise it rests in the middle of the letters. (style.css asks the same question.)
    const two = matchMedia("(max-aspect-ratio: 19/20)").matches; let lines, high, gap = 0, cx = left + (width >> 1), cy, notch;
    if (two) {
      high = Math.round(Math.min(H * .26, width * .62)); cy = Math.round((sill + foot) / 2); gap = Math.round(width * .042);
      lines = [LETTERS.line("ALEX", width, high, { sigma: .28, gap: .52 }), LETTERS.line("KAMINETZKY", width, high, { sigma: .42, gap: .44 })];
    } else {
      high = Math.round(Math.min(H * .42, width * .32) / 2) * 2; cy = Math.round(H / 2);
      lines = [LETTERS.line("ALEX KAMINETZKY", width, high, { sigma: .39, gap: .49, centre: "M" })];
      const { s, at: { M: [x, wide] } } = lines[0], d = s * LETTERS.NOTCH;
      notch = [[x + d, 0], [x + wide - d, 0], [x + wide / 2, high / 2]]; cx = left + Math.round(x + wide / 2);
    }
    const half = two ? high + gap : high / 2, top = cy - half, bottom = cy + half, sky = top - sill;
    const u = clamp(Math.min(width / (two ? 500 : 1264), sky / 160), .6 * q, 2 * q), bar = Math.round(6.5 * u);

    const name = new Path2D();
    lines.forEach((l, i) => l.polys.forEach(p => trace(name, p, left, top + i * (high + 2 * gap))));
    if (notch) trace(name, notch, left, top); // orange will cover it; filled, no light shows along the edge

    // Orange is what does not move: the airplane, as wide as the page. Upright it has a dot in the middle, on wide pages a nose, which
    // fills the notch of the M and ends in the very middle.
    const fixed = new Path2D(), block = (x, wide) => trace(fixed, [[x, cy - bar], [x + wide, cy - bar], [x + wide, cy + bar], [x, cy + bar]]);
    const wing = Math.round(two ? W * .256 : left - 14 * u); block(0, wing); block(W - wing, wing);
    if (two) block(cx - bar, 2 * bar); else trace(fixed, notch, left, top);

    // k is pixels per degree: at rest the 10 degree lines stand in the sky and in the earth that the name leaves free.
    L = { W, H, q, cx, cy, top, bottom, u, name, fixed, k: (half + .46 * sky) / 10, low: two ? foot : 2 * H, reach: clamp(w * .25, 100, 220), bank: 9, pitch: 9 };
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
    g.globalCompositeOperation = "xor"; ladder(off, c, s);
    g.setTransform(1, 0, 0, 1, 0, 0); g.fill(L.name, "evenodd");
    g.globalCompositeOperation = "source-over"; g.fillStyle = ORANGE; g.fill(L.fixed);
    strip(0, 6 * L.q - cy, c, s, line); strip(1, H - 6 * L.q - cy, c, s, line);
  }
  // Pitch lines every 10 degrees, with their numbers. Beyond 50 up and 30 down arrows show the way back to the horizon. They live where the
  // name is not, nor upright the links: a mark that comes near gets smaller as a whole, and is gone before it could touch a letter.
  function ladder(off, c, s) {
    const { cy, top, bottom, low, u, k } = L, high = Math.abs(c), wide = Math.abs(s);
    for (let a = -90; a <= 90; a += 5) {
      const ten = a % 10 === 0, y = off - a * k, at = cy + y * c, room = (at < cy ? top - at : Math.min(at - bottom, low - at)) - 12 * u;
      if (!a || room <= 0 || !ten && a < 50 && a > -30) continue;
      const fit = Math.min(1, room / (ten ? 98 * u * wide + 9 * u * high : 34 * u * (wide + high))), z = u * fit * ease(.4, .85, fit);
      if (z < .4 * u) continue;
      if (ten) { const th = Math.max(1, Math.round(6.5 * z)); g.fillRect(-56 * z, y - th / 2, 112 * z, th); for (const side of [-1, 1]) number(Math.abs(a), side * 84 * z, y, 2 * z); }
      else { const d = Math.sign(a) * z; g.beginPath(); for (const [px, py] of [[-34, 17], [0, -17], [34, 17], [34, 6], [0, -28], [-34, 6]]) g.lineTo(px * z, y - py * d); g.fill(); }
    }
  }
  const DIGITS = LETTERS.DIGIT.map(d => new Path2D(d));
  function number(v, x, y, size) {
    const t = String(v); g.save(); g.translate(x, y); g.scale(size, size); g.translate(-(t.length * 7.1 - 1.5) / 2 + .8, -4); g.lineWidth = 1.9;
    for (const d of t) { g.stroke(DIGITS[d]); g.translate(7.1, 0); }
    g.restore();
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
  const SHOW = 7.2, s = F.attitude(still ? 0 : 20 * D, 0), was = s.slice(), yoke = new Float64Array(2), seen = new Float64Array(F.NI), nerves = new Float64Array(F.NH);
  const school = still ? null : F.school(), air = F.wind(Math.random);
  let pilot = still ? F.SPARE : school.w, t = -.5, calm = 0, spent = 0, mark = still ? F.FLIGHTS : 0, hands = null, roll = null, proud = !still;
  if (!still) s[7] = .1; // the student holds the stick a little too far back

  function step() {
    was.set(s);
    if ((t += STEP) < 0) { if (!hands) return; t = 0; } // the first picture stands for half a second, so that it can be read
    if (mark < F.FLIGHTS) learn();
    const gust = air(STEP, still ? 0 : ease(5, 10, t)); let lag;
    if (hands) { yoke.set(hands); lag = .06; calm = 0; roll = null; proud = false; }
    else {
      // The exam is passed: one aileron roll, once, before the pilot settles down to work.
      if (proud && t > SHOW && mark >= F.FLIGHTS) { proud = false; roll = F.roll(s, 1, .8, .24, 1.6); roll.calm = 3; }
      // Then every now and then a quarter of a circle, one to the right, one to the left, at standard rate: 3 degrees a second takes 15.35
      // degrees of bank at this speed, and 25 seconds plus the time to roll in and out make 90 degrees.
      calm += STEP; const leg = calm % 120, turn = still || proud || roll ? 0 : ease(6, 11, leg) * ease(41, 36, leg) - ease(66, 71, leg) * ease(101, 96, leg);
      F.think(pilot, s, turn * 15.35 * D, seen, nerves, yoke, F.nose(roll));
      if (roll) { lag = F.around(roll, s, yoke, STEP) || undefined; if (!lag) { calm = roll.calm; roll = null; } }
    }
    F.step(s, yoke[0], yoke[1], STEP, gust[0], gust[1], lag);
  }
  // Lessons in small slices, then the exam, one flight at a time. A device that is far too slow, or a bad mark, gets the pilot that was trained before.
  function learn() {
    const t0 = performance.now(), over = school.attend(t, t0 + 5); spent += performance.now() - t0;
    if (over ? F.exam(pilot, mark++) > 3 : school.lessons > 9 && spent / school.lessons > 12) { pilot = F.SPARE; mark = F.FLIGHTS; }
  }

  // ---------- The clock: fixed steps, and a picture in between. Half the pictures are enough while nothing much moves.
  let raf = 0, last = 0, rest = 0, late = 0, slow = false;
  const wake = () => { if (!raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const sleep = () => { cancelAnimationFrame(raf); raf = 0; };
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = (now - last) / 1000, quiet = t > 5 && calm > 1 && !roll && Math.hypot(s[3], s[4]) < .05;
    if ((quiet || slow) && dt < .031) return;
    last = now; rest += clamp(dt, 0, .1);
    for (let n = 0; rest >= STEP && n < 4; n++) { step(); rest -= STEP; }
    rest = Math.min(rest, STEP); // slow motion rather than a jump
    if (dpr !== devicePixelRatio) layout(); // the window went to another screen
    paint();
    // Too many late pictures: fewer pixels, once, and where a point has only one pixel, half the pictures. (30 a second are not late: a phone that saves its battery shows no more.)
    late = quiet || t < 1 ? 0 : dt > .04 ? late + 1 : Math.max(0, late - .5); if (late > 20 && sharp === 1) { sharp = .6; slow = dpr <= 1; layout(); paint(); }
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
    let id = null, x0, y0, trail, pressed; const keys = new Set();
    const on = (types, f, target = cv) => types.split(" ").forEach(type => target.addEventListener(type, f));
    const drop = () => { id = null; hands = null; cv.className = ""; };
    on("pointerdown", e => {
      if (id !== null || e.button || e.ctrlKey && e.pointerType === "mouse") return; // on a Mac that is the menu, and it swallows the release
      id = e.pointerId; pressed = false; x0 = e.clientX; y0 = e.clientY; trail = [[x0, y0, e.timeStamp]]; hands = [0, 0]; cv.className = "held"; cv.setPointerCapture(id); wake();
    });
    on("pointermove", e => {
      if (e.pointerId !== id) return;
      if (e.buttons) pressed = true; else if (pressed) return drop(); // the button came up somewhere else
      trail.push([e.clientX, e.clientY, e.timeStamp]); if (trail.length > 40) trail.shift();
      hands = [soft((e.clientX - x0) / L.reach), soft((e.clientY - y0) / L.reach)];
    });
    on("pointerup pointercancel lostpointercapture", e => {
      if (e.pointerId !== id) return;
      drop(); if (e.type !== "pointerup" || still) return;
      const [x, y, when] = trail.find(p => e.timeStamp - p[2] < 90) || trail[trail.length - 1], dx = e.clientX - x, fast = Math.abs(dx) / Math.max(8, e.timeStamp - when);
      const way = Math.sign(dx), flick = fast > (e.pointerType === "mouse" ? 1.2 : .8) && Math.abs(dx) > 1.5 * Math.abs(e.clientY - y);
      if (flick) { roll = F.roll(s, way, 1, .276); roll.calm = 0; }
    });
    on("keydown keyup", e => {
      const down = e.type === "keydown", had = keys.size;
      if (e.key === "Meta") keys.clear(); // a Mac does not tell when a key is let go under Cmd
      else if (!/^Arrow/.test(e.key) || down && (e.metaKey || e.ctrlKey || e.altKey)) return;
      else { e.preventDefault(); keys[down ? "add" : "delete"](e.key); }
      const pull = (a, b) => (keys.has("Arrow" + a) - keys.has("Arrow" + b)) * .7;
      if (id === null && (had || keys.size)) { hands = keys.size ? [pull("Right", "Left"), pull("Down", "Up")] : null; wake(); }
    }, window);
    on("blur", () => { keys.clear(); drop(); }, window);
    const fresh = () => { layout(); paint(); };
    on("resize", fresh, window);
    on("contextmenu", e => { if (e.pointerType === "touch") e.preventDefault(); });
    // A sleeping tab or a new graphics driver may lose the canvas: print it again.
    on("contextrestored", fresh); on("pageshow", fresh, window);
    on("visibilitychange", () => { if (document.hidden) sleep(); else { fresh(); wake(); } }, document);
    on("change", () => location.reload(), matchMedia("(prefers-reduced-motion: reduce)"));
    document.addEventListener("touchstart", () => {}, { passive: true }); // without it an iPhone shows no pressed links
  }

  function start() {
    cv = document.getElementById("picture"); g = cv.getContext("2d"); nav = document.querySelector("nav");
    [SKY, EARTH, ORANGE] = ["--sky", "--earth", "--orange"].map(v => getComputedStyle(root).getPropertyValue(v).trim());
    if (!SKY) throw Error("no style"); // then index.html shows the page without scripts
    layout(); paint(); listen(); if (!still) wake();
  }
  // now() and set() are for the tests.
  const now = () => ({ t, bank: F.bank(s) / D, pitch: F.pitch(s) / D, rate: s[3] / D, roll: !!roll, calm, lessons: school?.lessons, spent, mark, sharp });
  const set = (bank, pitch) => { F.attitude(bank * D, pitch * D, s); s.fill(0, 3); was.set(s); paint(); };
  root.className = "live"; // from here on the canvas prints the name, see style.css
  return { start, now, set };
})();
