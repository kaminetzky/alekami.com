// One state, z: the model's logits as they are shown. What is printed is always their softmax, at a temperature each column has for itself.
(() => {
  const SURE = .9;            // the model has learned the name when its weakest column gives the right letter this much
  const PACE = 42, HOLD = .12; // steps of training a second, and seconds before the first one
  const LONGEST = 380;        // steps; no start in 6000 needed even half as many. After that the start below, which is known to work, is learned at once.
  const KNOWN = 7;
  const HOT = 4.4;            // how far a finger raises the temperature above one
  const canvas = document.getElementById("sheet"), ctx = canvas.getContext("2d", { alpha: false }), main = document.querySelector("main"), links = [...document.querySelectorAll("a")];
  if (!ctx) return;
  document.documentElement.className = "live";
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const z = new Float32Array(N * V), prob = new Float32Array(N * V), heat = new Float32Array(N), source = new Float32Array(N), flow = new Float32Array(N);
  let model = createModel(Math.random() * 2 ** 32), learned = false, plan, sharp = 1;

  const learn = m => { while (m.sure < SURE) m.step(); return m; };
  function softmax() {
    for (let n = 0; n < N; n++) {
      const o = n * V, T = 1 + heat[n]; let top = -1e9, sum = 0;
      for (let v = 0; v < V; v++) top = Math.max(top, z[o + v]);
      for (let v = 0; v < V; v++) sum += prob[o + v] = Math.exp((z[o + v] - top) / T);
      for (let v = 0; v < V; v++) prob[o + v] /= sum;
    }
  }
  const print = () => { softmax(); paint(ctx, plan, prob); };

  // Letters the links. The words themselves stay in the page for screen readers.
  const drawn = links.map(a => { const said = document.createElement("span"), svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), path = document.createElementNS("http://www.w3.org/2000/svg", "path"); said.textContent = a.textContent; svg.setAttribute("aria-hidden", "true"); svg.append(path); a.replaceChildren(said, svg); return { a, svg, path, word: said.textContent.trim().toUpperCase() }; });
  function place() {
    const box = canvas.getBoundingClientRect(), pad = getComputedStyle(main), safe = { left: parseFloat(pad.paddingLeft), right: parseFloat(pad.paddingRight), bottom: parseFloat(pad.paddingBottom) };
    if (!box.width || !box.height) return;
    // Two device pixels are enough for anybody, and six million in all.
    const px = Math.min(devicePixelRatio || 1, 2, Math.sqrt(6e6 / (box.width * box.height))) * sharp, W = Math.round(box.width * px), H = Math.round(box.height * px);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    plan = layout(W, H, px, safe);
    ctx.fillStyle = INK.night; ctx.fillRect(0, plan.base, W, H - plan.base);
    const css = v => v / px + "px", stem = Math.min(...plan.links.map((l, i) => word.stem(drawn[i].word, l.w, l.h, l.g)));
    plan.links.forEach((l, i) => {
      const { a, svg, path, word: text } = drawn[i];
      a.style.cssText = `left:${css(i ? l.x : 0)};top:${css(l.y)};width:${css(l.w + l.bleed)};height:${css(l.h)}`;
      svg.setAttribute("viewBox", `0 0 ${l.w} ${l.h}`); svg.style.cssText = `width:${css(l.w)};left:${css(i ? 0 : l.bleed)}`;
      path.setAttribute("d", word(text, l.w, l.h, l.g, stem));
    });
    print();
  }

  // The hand. It warms the columns it passes over, also those it crossed between two events.
  const hand = { on: false, x: 0, y: 0, from: 0, moved: 0, touch: false };
  function warm(dt) {
    const px = canvas.width / canvas.clientWidth, now = performance.now(), rest = hand.touch ? 1 : Math.max(0, Math.min(1, 2.6 - (now - hand.moved) / 1000)); // a mouse left lying cools down
    const y = hand.y * px, a = Math.min(hand.from, hand.x) * px, b = Math.max(hand.from, hand.x) * px; hand.from = hand.x;
    for (const L of plan.lines) {
      const here = hand.on && y >= L.y && y < L.y + L.h, last = L.to - 1;
      for (let n = L.from; n < L.to; n++) {
        const x0 = L.edge[n - L.from], x1 = L.edge[n - L.from + 1], off = Math.max(0, a - (x0 + x1) / 2, (x0 + x1) / 2 - b) / (L.w / (L.to - L.from));
        source[n] = Math.max(source[n] * Math.exp(-dt / .22), here ? rest * Math.exp(-off * off * 1.1) : 0);
      }
      for (let n = L.from; n < L.to; n++) flow[n] = heat[n > L.from ? n - 1 : n] + heat[n < last ? n + 1 : n] - 2 * heat[n];
    }
    for (let n = 0; n < N; n++) {
      const goal = HOT * source[n], tau = goal > heat[n] ? .16 : .42; // it melts faster than it freezes
      heat[n] = Math.max(0, heat[n] + (goal - heat[n]) * (1 - Math.exp(-dt / tau)) + 1.1 * flow[n] * dt);
    }
  }

  // A warm draught goes through the finished poster now and then, a little doubt from left to right.
  const DRAUGHT = .42, PASS = 6, PAUSE = 7; let draught = -1, timer = 0;
  function blow(dt) { draught += dt / PASS; if (draught > 1) { draught = -1; return; } for (let n = 0; n < N; n++) { const d = (n - (draught * (N + 7) - 4)) / 1.7; heat[n] = Math.max(heat[n], DRAUGHT * Math.exp(-d * d)); } }
  function wait() { clearTimeout(timer); if (!still.matches) timer = setTimeout(() => { if (!document.hidden && learned) { draught = 0; run(); } else wait(); }, PAUSE * 1000); }

  let raf = 0, before = 0, age = 0, owed = 0, late = 0, seen = 0;
  function run() { if (!raf) { before = 0; raf = requestAnimationFrame(frame); } }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const gap = before ? now - before : 33, quiet = learned && (!hand.on || now - hand.moved > 4000);
    if (quiet && gap < 30) return; // thirty frames a second are plenty for the draught
    before = now; const dt = Math.min(gap / 1000, .05); age += dt;
    if (!learned && age > HOLD) {
      // It slows down as it becomes sure, so that the last letters settle.
      owed = Math.min(owed + dt * PACE * Math.max(.35, Math.min(1, (SURE + .05 - model.sure) / .22)), 6);
      while (owed >= 1 && !(model.sure >= SURE)) { model.step(); owed--; }
      if (!(model.sure >= SURE) && model.steps > LONGEST) model = learn(createModel(KNOWN));
      learned = model.sure >= SURE;
    }
    let far = 0; const k = 1 - Math.exp(-dt / .07);
    for (let i = 0; i < z.length; i++) { const d = model.logits[i] - z[i]; z[i] += d * k; far = Math.max(far, Math.abs(d)); }
    warm(dt); if (draught >= 0) blow(dt);
    let hottest = 0; for (const h of heat) hottest = Math.max(hottest, h);
    if (learned && far < .004 && hottest < .004 && draught < 0) { heat.fill(0); source.fill(0); z.set(model.logits); print(); cancelAnimationFrame(raf); raf = 0; wait(); return; }
    print();
    // Ten late frames among the first forty: fewer pixels, once.
    if (sharp === 1 && !quiet && seen < 40) { seen++; late += gap > 34; if (late > 10) { sharp = .6; place(); } }
  }

  const at = e => { hand.x = e.clientX; hand.y = e.clientY; hand.moved = performance.now(); hand.touch = e.pointerType !== "mouse"; if (!hand.on) hand.from = hand.x; hand.on = true; clearTimeout(timer); run(); };
  const off = () => { hand.on = false; };
  canvas.addEventListener("pointerdown", at); canvas.addEventListener("pointermove", at);
  for (const t of ["pointerleave", "pointercancel", "blur"]) canvas.addEventListener(t, off);
  canvas.addEventListener("pointerup", e => { if (e.pointerType !== "mouse") off(); });
  new ResizeObserver(place).observe(canvas);
  document.addEventListener("visibilitychange", () => { before = 0; if (document.hidden) off(); });

  if (still.matches) { learn(model); learned = true; }
  z.set(model.logits); place(); if (!learned) run();
})();
