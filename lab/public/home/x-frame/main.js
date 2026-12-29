(function () {
  "use strict";
  const $ = s => document.querySelector(s), canvas = $("#page"), c = canvas.getContext("2d", { alpha: false }), nav = $("nav"), links = [...document.querySelectorAll("a")];
  const still = matchMedia("(prefers-reduced-motion: reduce)"), DT = FLY.DT;
  const SEEDS = [314, 128, 17, 320, 313], STOPS = [0, 25, 90], STEPS = 900;       // openings that were flown in advance and look best: see tools
  const seed = SEEDS[Math.random() * SEEDS.length | 0], p = new PILOT.Pilot(seed);
  let view, last = 0, owed = 0, raf = 0, set, words;

  // The same letters on the links as in the name.
  function letter() {
    if (words === view.words[0].width) return; words = view.words[0].width;
    links.forEach((a, i) => {
      const l = view.words[i], old = a.querySelector("svg"); if (old) old.remove();
      const path = l.letters.map(g => g.parts.map(q => { let s = ""; for (let i = 0; i < q.length; i += 2) s += (i ? "L" : "M") + (g.x + q[i]).toFixed(3) + " " + q[i + 1].toFixed(3); return s + "Z"; }).join("")).join("");
      a.insertAdjacentHTML("beforeend", `<svg viewBox="0 0 ${l.width.toFixed(3)} 1" aria-hidden="true"><path d="${path}"/></svg>`);
    });
  }
  const inset = document.createElement("i"); inset.style.cssText = "position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)"; document.body.append(inset);
  function size() {
    const W = canvas.clientWidth, H = canvas.clientHeight; if (!W || !H) return;
    const q = getComputedStyle(inset), e = { t: parseFloat(q.paddingTop) || 0, r: parseFloat(q.paddingRight) || 0, b: parseFloat(q.paddingBottom) || 0, l: parseFloat(q.paddingLeft) || 0 };
    const dense = devicePixelRatio || 1, k = Math.max(Math.min(dense, 1), Math.min(dense, 2, Math.sqrt(5.5e6 / (W * H))) * sharp), now = [W, H, k, ...Object.values(e)].join(); if (now === set) return;
    const moved = !set || [W, H].join() !== set.split(",", 2).join(); set = now;
    canvas.width = Math.round(W * k); canvas.height = Math.round(H * k);
    view = LIGHT.layout(W, H, e, k); letter();
    const [a, b] = view.links; for (const [n, v] of Object.entries({ "--cap": view.cap, "--gap": b.x - a.x - a.w, "--h": a.h, "--x": a.x, "--y": H - a.y - a.h })) nav.style.setProperty(n, v.toFixed(3) + "px");
    links.forEach((l, i) => l.style.width = view.links[i].w.toFixed(3) + "px");
    p.breath = view.breath; if (moved) p.route(view.lap); show(1);
  }

  const was = new Float64Array(12), now = new Float64Array(12), pose = { R: new Float64Array(9), spin: p.spin, speed: new Float64Array(4) }, drawn = { x: 9, y: 0, z: 1, R: new Float64Array(9) };
  function keep(to) { to.set(p.d.s.subarray(0, 3)); to.set(p.d.R, 3); }
  // k: how far between the last two steps of the physics. calm: leave the picture alone while nothing in it would move by a third of a pixel.
  function show(k, calm) {
    if (!view) return;
    const m = i => was[i] + (now[i] - was[i]) * k; pose.x = m(0); pose.y = m(1); pose.z = m(2); for (let i = 0; i < 9; i++) pose.R[i] = m(3 + i);
    if (calm && LIGHT.change(view, drawn, pose) < .35) return;
    for (let i = 0; i < 4; i++) pose.speed[i] = p.d.s[13 + i];
    c.setTransform(canvas.width / view.W, 0, 0, canvas.height / view.H, 0, 0); LIGHT.draw(c, view, pose);
    drawn.x = pose.x; drawn.y = pose.y; drawn.z = pose.z; drawn.R.set(pose.R);
  }
  function frame(t) {
    raf = requestAnimationFrame(frame);
    const gone = t - last, calm = p.calm && !p.finger; if (calm && gone < 30) return;           // calm air: 30 pictures a second are enough
    last = t; owed += Math.min(.1, gone / 1000);
    while (owed >= DT) { was.set(now); p.step(); keep(now); owed -= DT; }
    show(owed / DT, calm); if (!calm) late(gone);
  }
  // Late pictures: try fewer pixels, once. If that does not help, the browser itself holds the pictures back (a phone that saves power): sharp again.
  let sharp = 1, tried = 0, before = 0, gaps = [];
  function late(gone) {
    if (tried > 1 || gone > 200 || gaps.push(gone) < 40) return;
    const half = gaps.sort((a, b) => a - b)[20]; gaps = [];
    if (!tried) { if (half > 24) { tried = 1; before = half; sharp = .7; size(); } }
    else { tried = 2; if (half > before * .8) { sharp = 1; size(); } }
  }
  function run() { cancelAnimationFrame(raf); raf = 0; if (document.hidden) return; if (still.matches) return show(1); last = performance.now(); raf = requestAnimationFrame(frame); }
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
    const S = view.S, r = .19 * S, b = view.links, x0 = b[0].x - r, x1 = b[1].x + b[1].w + r, y0 = b[0].y - r; let x = Math.max(8, Math.min(view.W - 8, e.clientX)), y = Math.max(8, Math.min(view.H - 8, e.clientY));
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
  canvas.addEventListener("contextrestored", () => show(1));
  (function dense() { const m = matchMedia(`(resolution: ${devicePixelRatio || 1}dppx)`), f = () => { size(); dense(); }; if (m.addEventListener) m.addEventListener("change", f, { once: true }); })();      // the window moved to another screen
  const change = () => { if (still.matches) calm(); else learn(); size(); run(); }; if (still.addEventListener) still.addEventListener("change", change); else still.addListener(change);
  if (still.matches) calm(); else { keep(was); keep(now); learn(); }
  size(); run(); window.pilot = p;
})();
