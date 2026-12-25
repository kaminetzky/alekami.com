(function () {
  "use strict";
  const $ = s => document.querySelector(s), canvas = $("#page"), c = canvas.getContext("2d", { alpha: false }), nav = $("nav"), links = [...document.querySelectorAll("a")];
  const still = matchMedia("(prefers-reduced-motion: reduce)"), css = getComputedStyle(document.documentElement), DT = FLY.DT;
  const SEEDS = [314, 128, 17, 320, 313], STOPS = [0, 25, 90], STEPS = 900;       // openings that were flown in advance and look best: see tools
  const seed = SEEDS[Math.random() * SEEDS.length | 0], p = new PILOT.Pilot(seed);
  let view, sharp = 1, last = 0, owed = 0, raf = 0, slow = 0, seen = 0, words;

  // The same letters on the links as in the name.
  function letter() {
    const w = innerWidth < innerHeight ? .72 : .86; if (words && words.w === w) return; words = [];
    links.forEach(a => {
      const l = LETTERS.line(a.textContent.trim().toUpperCase(), w, .14); words.push(l.width); const old = a.querySelector("svg"); if (old) old.remove();
      const path = l.letters.map(g => g.parts.map(q => { let s = ""; for (let i = 0; i < q.length; i += 2) s += (i ? "L" : "M") + (g.x + q[i]).toFixed(3) + " " + q[i + 1].toFixed(3); return s + "Z"; }).join("")).join("");
      a.insertAdjacentHTML("beforeend", `<svg viewBox="0 0 ${l.width.toFixed(3)} 1" aria-hidden="true"><path d="${path}"/></svg>`);
    });
    words.w = w;
  }
  const inset = document.createElement("i"); inset.style.cssText = "position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)"; document.body.append(inset);
  function size() {
    const W = canvas.clientWidth, H = canvas.clientHeight; if (!W || !H) return;
    const q = getComputedStyle(inset), e = { t: parseFloat(q.paddingTop) || 0, r: parseFloat(q.paddingRight) || 0, b: parseFloat(q.paddingBottom) || 0, l: parseFloat(q.paddingLeft) || 0 };
    const k = Math.min(devicePixelRatio || 1, 2, Math.sqrt(5.5e6 / (W * H))) * sharp;
    canvas.width = Math.round(W * k); canvas.height = Math.round(H * k); c.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    view = LIGHT.layout(W, H, e); letter();
    // Upright phones: the links fill the same width as the name.
    const wide = view.up && W < 560, pad = wide ? 14 : 18, gap = wide ? 8 : 10, cap = wide ? (view.block[2] - view.block[0] - 4 * pad - gap) / (words[0] + words[1]) : Math.max(17, Math.min(34, view.up ? W * .028 : view.U * .07));
    const h = Math.round(cap + (wide ? 32 : cap * 1.6)), x = view.block[0], y = Math.max(view.m, e.b + (wide ? 10 : 8));
    for (const [n, v] of Object.entries({ "--cap": cap, "--pad": wide ? pad : cap * .9, "--gap": gap, "--h": Math.max(46, h), "--x": x, "--y": y })) nav.style.setProperty(n, v.toFixed(2) + "px");
    view.links = links.map(a => { const r = a.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
    p.route(view.lap); show(1);
  }

  const was = new Float64Array(12), now = new Float64Array(12), pose = { R: new Float64Array(9), spin: p.spin, speed: new Float64Array(4) };
  function keep(to) { to.set(p.d.s.subarray(0, 3)); to.set(p.d.R, 3); }
  function show(k) {                                             // k: how far between the last two steps of the physics
    const m = i => was[i] + (now[i] - was[i]) * k; pose.x = m(0); pose.y = m(1); pose.z = m(2); for (let i = 0; i < 9; i++) pose.R[i] = m(3 + i);
    for (let i = 0; i < 4; i++) pose.speed[i] = p.d.s[13 + i];
    LIGHT.draw(c, view, pose);
  }
  function frame(t) {
    raf = requestAnimationFrame(frame);
    const gone = t - last; if (p.calm && !p.finger && gone < 30) return;           // calm air: 30 pictures a second are enough
    last = t; owed += Math.min(.1, gone / 1000);
    while (owed >= DT) { was.set(now); p.step(); keep(now); owed -= DT; }
    show(owed / DT);
    // Late pictures: draw fewer pixels, once, and stay there.
    if (!p.calm && sharp === 1 && ++seen > 20 && gone < 200) { slow += gone > 25 ? 1 : -.5; if (slow < 0) slow = 0; if (slow > 25) { sharp = .6; size(); } }
  }
  function run() { cancelAnimationFrame(raf); raf = 0; if (document.hidden || still.matches) return; last = performance.now(); raf = requestAnimationFrame(frame); }
  function calm() { const s = p.d.s; s.fill(0); s[2] = PILOT.HOVER; s[6] = 1; for (let i = 13; i < 17; i++) s[i] = FLY.HOVER; FLY.rotation(s, 6, p.d.R); keep(was); keep(now); }

  let worker, timer, asked;
  function learn() {
    if (asked) return; asked = true;
    const spare = () => { if (p.best) return; const s = document.createElement("script"); s.src = "spare.js"; s.onload = () => p.finish(Float64Array.from(SPARE)); document.head.append(s); clearTimeout(timer); if (worker) worker.terminate(); };
    try {
      worker = new Worker("school.js"); worker.onerror = spare; timer = setTimeout(spare, 9000);
      worker.onmessage = e => { const m = e.data; if (!m.done) p.brains[m.stop] = m.w; else if (m.ok) { clearTimeout(timer); p.finish(m.w); window.learned = m; } else spare(); };
      worker.postMessage({ seed, stops: STOPS, all: STEPS, limit: 7000 });
    } catch (e) { spare(); }
  }

  // The finger. Close to the links the drone keeps its distance, so they can always be read.
  function place(e) {
    const S = view.S, r = .16 * S, b = view.links, x0 = b[0].x - r, x1 = b[1].x + b[1].w + r, y0 = b[0].y - r; let x = Math.max(8, Math.min(view.W - 8, e.clientX)), y = Math.max(8, Math.min(view.H - 8, e.clientY));
    if (x > x0 && x < x1 && y > y0) { if (x1 - x < y - y0 && x1 < view.W - r) x = x1; else y = y0; }
    p.touch((x - view.home[0]) / S, (view.home[1] - y) / S);
  }
  let id = null;
  canvas.addEventListener("pointerdown", e => { if (id !== null || e.button || still.matches) return; id = e.pointerId; try { canvas.setPointerCapture(id); } catch (x) { /* a finger that is gone already */ } place(e); });
  canvas.addEventListener("pointermove", e => { if (e.pointerId === id) place(e); });
  const up = e => { if (e.pointerId === id) { id = null; p.release(); } };
  for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) canvas.addEventListener(n, up);

  document.addEventListener("visibilitychange", run); addEventListener("pageshow", run);
  new ResizeObserver(size).observe(canvas); addEventListener("orientationchange", size);
  still.addEventListener("change", () => { if (still.matches) calm(); else learn(); size(); run(); });
  if (still.matches) calm(); else { keep(was); keep(now); learn(); }
  size(); run(); window.pilot = p;
})();
