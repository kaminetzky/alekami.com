(function () {
  "use strict";
  const E = window.Eye, D = window.Draw, $ = (id) => document.getElementById(id);
  const stage = $("stage"), big = $("big"), say = $("say"), act = $("act"), caps = $("caps"), note = $("note"), nav = document.querySelector("nav");
  const dot = $("dot"), ring = $("ring"), cross = $("cross"), kingG = $("king"), floor = $("floor"), wall = $("wall"), paper = $("paper"), mine = $("mine"), rooms = $("rooms"), flood = $("flood"), cardG = $("card");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, touch = matchMedia("(pointer: coarse)").matches;
  const probe = document.body.appendChild(Object.assign(document.createElement("div"), { id: "probe" }));
  const DOT = 0.166;      // dot width per distance from the cross: 2.5 degrees when it meets the hole
  const RATE = 0.1;       // the dot moves away by a tenth of its distance each second
  const PASS = 2.9;       // degrees per second while the outline is traced
  const PROBE = 0.6;      // degrees across, while the outline is traced

  let W = 0, H = 0, turned = false, tall = false, small = false, side = 1, cx = 0, cy = 0, m = 24, inset = [0, 0, 0, 0], T0 = 0;
  let scene = "find", tick = null, last = 0, raf = 0, tweens = [], timers = [], onTap = null, ppm = 5, sure = false;
  let since = 0;          // when this scene began, so that one press too many does not skip it
  let lost = 0;           // where the dot was when it was lost, from the cross
  const holes = {};       // measured outlines, by side
  let x = 0, dir = 1, vel = 0; // the sweep

  // ---- clock
  function frame(t) {
    raf = 0;
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    for (const w of [...tweens]) {
      w.t += dt; const u = Math.min(1, w.t / w.d); w.f(w.e(u));
      if (u === 1) { tweens = tweens.filter((q) => q !== w); w.done && w.done(); }
    }
    if (tick) tick(dt, t);
    if (tick || tweens.length) raf = requestAnimationFrame(frame);
  }
  function run() { if (!raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  const snap = (u) => 1 - Math.pow(1 - u, 4), both = (u) => (u < 0.5 ? 8 * u ** 4 : 1 - Math.pow(-2 * u + 2, 4) / 2);
  function tween(d, f, e = snap, done) { tweens.push({ t: 0, d: calm ? Math.min(d, 0.01) : d, f, e, done }); run(); }
  const later = (ms, f) => timers.push(setTimeout(f, ms));
  const mix = (a, b, u) => a + (b - a) * u;

  // ---- layout
  function measure() {
    const vw = innerWidth, vh = stage.parentElement.clientHeight || innerHeight, s = getComputedStyle(probe);
    let [t, r, b, l] = [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft].map(parseFloat);
    turned = (scene === "map") && vh > vw && vw < 600;
    if (turned) { W = vh; H = vw; [t, r, b, l] = [r, b, l, t]; } else { W = vw; H = vh; }
    stage.style.width = W + "px"; stage.style.height = H + "px";
    stage.style.transform = turned ? `translate(${vw}px,0) rotate(90deg)` : "none";
    inset = [t, r, b, l];
    tall = H > W * 1.05; small = Math.min(W, H) < 560;
    m = small ? (tall ? 20 : 24) : Math.round(Math.max(40, W * 0.055));
    ppm = sure ? ppm : E.scale(screen.width, screen.height, devicePixelRatio, touch, navigator.userAgent);
    const sayPx = small ? (tall && W > 350 ? 22 : 19) : Math.round(Math.min(50, Math.max(24, Math.min(W * 0.0205, H * 0.034))));
    const css = stage.style;
    css.setProperty("--say", sayPx + "px"); css.setProperty("--act", (small ? (W > 370 ? 19 : 16) : Math.max(20, sayPx * 0.8)) + "px");
    css.setProperty("--nav", Math.round(small ? 16 : Math.min(25, Math.max(16, sayPx * 0.58))) + "px"); css.setProperty("--cap", (small ? 16 : Math.max(17, sayPx * 0.72)) + "px");
    css.setProperty("--note", (small ? (tall ? 24 : 21) : Math.min(44, W * 0.029)) + "px");
    css.setProperty("--m", m + "px"); css.setProperty("--it", t + "px"); css.setProperty("--ir", r + "px"); css.setProperty("--ib", b + "px"); css.setProperty("--il", l + "px");
    const left = m + l, right = m + r;
    nav.style.cssText = `top:${t + (small ? 8 : m * 0.5)}px;` + (side > 0 && !tall ? `right:${right}px` : `left:${left}px`) + (tall ? `;right:${right}px;justify-content:space-between` : "");
    T0 = t + (tall ? (small ? 60 : 92) : small ? 14 : m * 0.62 + 8);
    const half = small ? 11 : 17;
    cx = side > 0 ? left + (small ? half - 2 : half) : W - right - (small ? half - 2 : half);
    const lines = tall ? 5 : 3;
    cy = tall ? Math.max(T0 + sayPx * 1.12 * lines + 44, H * (small ? 0.335 : 0.3)) : small ? T0 + sayPx * 1.12 * 3 + 30 : T0 + sayPx * 1.12 * 3 + Math.max(44, H * 0.06);
    if (scene === "result" && tall) cy = Math.max(T0 + sayPx * 1.12 * 2 + (small ? 40 : 80), H > 760 ? H * 0.27 : 0);
    if (scene === "king" && small && !tall) cy = T0 + sayPx * 1.12 * 2 + 24;
    if (scene === "map") cy = H * 0.5 - 0.06 * W;
    if (scene === "map" && cy < T0 + sayPx * 2.4 + 24) cy = T0 + sayPx * 2.4 + 24;
    cross.setAttribute("d", `M${cx - half} ${cy}h${2 * half}M${cx} ${cy - half}v${2 * half}`);
    cross.setAttribute("stroke-width", small ? 4 : 6);
    const edge = side > 0 ? W - r - cx : cx - l;
    reachX = edge;
    // how far out the dot goes: from people who sit very close to people who lean back
    if (tall && small) { hiX = edge - 2; loX = hiX * 0.6; }
    else {
      const [near, far] = ppm > 5.8 ? [200, 430] : ppm > 4.8 ? [380, 780] : [450, 950];
      hiX = Math.min(edge - W * 0.05, far * ppm * 0.3134); loX = Math.min(near * ppm * 0.2493, hiX * 0.6);
    }
  }
  let hiX = 0, loX = 0, reachX = 0;
  const X = (d) => cx + side * d;

  // ---- words
  function setBig(lines, o = {}) {
    if (lines) {
      big.innerHTML = lines.map((l) => `<span class="line"><span>${l}</span></span>`).join("");
      big.classList.remove("in"); if (!o.still) { void big.offsetWidth; big.classList.add("in"); }
    }
    big.dataset.cap = o.cap || big.dataset.cap || ""; big.className = (big.classList.contains("in") ? "in " : "") + (o.white ? "white" : "");
    fitBig();
  }
  function fitBig() {
    const rows = [...big.querySelectorAll(".line > span:not(.out)")]; if (!rows.length) return 0;
    big.style.fontSize = "100px";
    const wide = Math.max(...rows.map((r) => r.offsetWidth)) - 3, cap = +big.dataset.cap || (tall ? 0.42 : 0.5);
    const room = W - 2 * m - inset[1] - inset[3];
    const size = Math.min(100 * room / wide, cap * H / (rows.length * 0.86));
    big.style.fontSize = size + "px";
    big.style.left = m + inset[3] - size * 0.045 + "px";
    big.style.bottom = inset[2] + m * (tall ? 0.9 : 0.7) + (scene === "map" && small ? 12 : 0) - size * 0.02 + (small && !tall ? -4 : 0) + "px";
    bigTop = H - inset[2] - m * 0.8 - rows.length * size * 0.86; bigSize = size;
    return size;
  }
  let bigTop = 0, bigSize = 0;
  // The count turns over like a counter: the old number leaves upward, the new one follows.
  const reads = () => (big.querySelector(".line > span:not(.out)") || big).textContent;
  function roll(text) {
    const old = reads(); big.innerHTML = `<span class="line"><span class="out">${old}</span><span>${text}</span></span>`;
    big.className = "roll"; big.dataset.cap = 0.34; fitBig();
  }
  function setSay(lines, quiet) {
    say.innerHTML = lines.map((l) => (l === "" ? "" : l[0] === "^" ? `<span class="gap">${l.slice(1)}</span>` : `<span>${l}</span>`)).join("");
    say.classList.remove("in"); if (!quiet) { void say.offsetWidth; say.classList.add("in"); }
    putSay();
  }
  function putSay() {
    const s = say.style; s.bottom = "auto"; s.top = T0 + "px";
    if (side > 0) { s.left = m + inset[3] + "px"; s.right = "auto"; s.textAlign = "left"; } else { s.right = m + inset[1] + "px"; s.left = "auto"; s.textAlign = tall ? "right" : "right"; }
    s.maxWidth = (tall ? W - 2 * m : W * 0.62) + "px";
    const h = say.offsetHeight, half = small ? 11 : 17; s.top = Math.max(T0, cy - half - (small ? 18 : 30) - h) + "px";
  }
  function setAct(list, words) {
    act.innerHTML = ""; act.classList.remove("in"); void act.offsetWidth; act.classList.add("in");
    list.forEach(([label, f], i) => { const b = document.createElement("button"); b.textContent = label; if (!i) b.className = "main"; b.onclick = () => { b.blur(); f(); }; act.append(b); });
    if (words) { const p = document.createElement("p"); p.innerHTML = words; act.prepend(p); }
    putAct();
  }
  function putAct() {
    const s = act.style; s.left = s.right = s.top = s.bottom = "auto";
    if (tall) { s.left = m + "px"; s.right = m + "px"; s.bottom = H - bigTop + (small ? 14 : 30) + "px"; s.justifyContent = "flex-start"; s.maxWidth = "none"; s.textAlign = "left"; }
    else { s.right = m + inset[1] + "px"; s.bottom = inset[2] + m * 0.8 + bigSize * 0.1 + "px"; s.justifyContent = "flex-end"; s.maxWidth = W * (small ? 0.6 : scene === "result" ? 0.37 : 0.5) + "px"; s.textAlign = "right"; }
  }

  // Does the headline touch the buttons, or a shape given as points? If so it gets smaller, line by line it may still sit beside them.
  function fitAround(points, from, to) {
    if (tall) return;
    const gap = small ? 8 : 22, l0 = m + inset[3];
    for (let c = from; c >= to; c -= 0.012) {
      big.dataset.cap = c; fitBig(); putAct();
      const rows = [...big.querySelectorAll(".line > span:not(.out)")].map((r, i) => [l0 + r.offsetWidth, bigTop + bigSize * (i * 0.86 + 0.08), bigTop + bigSize * (i * 0.86 + 0.98)]);
      const al = act.offsetLeft, at = act.offsetTop;
      if (!rows.some(([r, t, b]) => (al - gap * 1.4 < r && b > at - 4 && t < at + act.offsetHeight) || points.some((p) => p[0] - gap < r && p[1] + gap > t && p[1] - gap < b))) return;
    }
  }

  // ---- the dot
  let dx = 0, dy = 0, dr = 0;
  // The one red thing. It is always somewhere: when a scene draws it as a face, a shape or a flood, `red` says where,
  // so that the next scene can pick it up from there.
  let red = [0, 0, 0];
  function setDot(px, py, r) { dx = px; dy = py; dr = r; if (r > 0.01) red = [px, py, r]; dot.setAttribute("cx", px.toFixed(2)); dot.setAttribute("cy", py.toFixed(2)); dot.setAttribute("r", Math.max(0, r).toFixed(2)); }
  const onRay = (d) => [X(d), cy + d * E.SLOPE, d * DOT / 2];
  function home() { // the o of hole
    const o = big.querySelector("i"); if (!o) return [W / 2, H * 0.8, 40];
    let p = o, l = 0, t = 0; while (p && p !== stage) { l += p.offsetLeft; t += p.offsetTop; p = p.offsetParent; }
    return [l + o.offsetWidth * 0.485 + bigSize * 0.03, t + bigSize * 0.612, bigSize * 0.283];
  }
  function sweep(dt, rate = RATE) {
    const u = Math.log(x), room = 0.05;
    if (dir > 0 && u > Math.log(hiX) - room) dir = -1; else if (dir < 0 && u < Math.log(loX) + room) dir = 1;
    vel += (dir * rate - vel) * Math.min(1, dt / 0.4);
    x = Math.min(hiX, Math.max(loX * 0.98, Math.exp(u + vel * dt)));
  }

  // ---- the edges of the phone, which Safari continues behind its bars. It looks only at new elements, not at new colours.
  let edged = ["#fff", "#fff"], shown = "";
  const paint = (c) => { if (shown === (shown = c.join())) return; document.querySelectorAll(".edge").forEach((e, i) => { const n = e.cloneNode(); n.style.background = c[i]; e.replaceWith(n); }); };
  const edges = (a, b) => paint(edged = [a, b]);

  // ---- scenes
  function clear() {
    timers.forEach(clearTimeout); timers = []; tweens = []; tick = null; onTap = null;
    act.innerHTML = ""; caps.innerHTML = ""; ring.style.display = "none"; stage.classList.remove("held"); big.style.setProperty("--wait", "0s"); act.style.setProperty("--wait", "0s");
    for (const g of [mine, rooms, cardG]) g.innerHTML = ""; shut2 = null;
  }
  let bow = null, shut2 = null; // how the king leaves the stage, how the white holes close
  const noKing = () => { kingG.innerHTML = ""; floor.setAttribute("height", 0); paper.setAttribute("height", 0); };
  function enter(name, keep) {
    const was = scene, flat = turned;
    clear(); scene = name; since = performance.now(); stage.dataset.scene = name; measure();
    if (flat !== turned) red = turned ? [red[1], H - red[0], red[2]] : [W - red[1], red[0], red[2]];
    if (name !== "king" && !keep) {
      const leave = bow; bow = null;
      if (was === "king" && leave && !calm && flat === turned) { tween(0.7, leave, (u) => u * u, noKing); big.style.setProperty("--wait", ".5s"); } else noKing();
    }
    if (name !== "fits") flood.setAttribute("height", 0);
    $("art").setAttribute("aria-label", { find: "A black cross and a red dot that moves slowly away from it and back.", gone: "The red dot, still on the page, with a ring as large as the hole around it.", king: "A small angry king paces along a striped wall. Arrow keys move him.", map: "A black cross and a small red dot that crosses the hole from twelve directions.", result: "A cross and the outline of your own hole in red.", card: "A black bank card. Arrow keys change its size.", both: "A cross with the holes of both eyes in red, one on each side, at their true angles.", fits: "Four white holes: an egg, a face, a person and a jumbo jet, each at its true size." }[name]);
    cross.style.stroke = ""; cross.style.display = name === "fits" || name === "card" ? "none" : "";
    document.querySelector("meta[name=theme-color]").content = name === "fits" ? D.RED : "#ffffff";
    edges("#fff", name === "king" || keep ? "#000" : "#fff");
    $("other").textContent = side > 0 ? "Left eye" : "Right eye";
  }
  const shut = () => (side > 0 ? "left" : "right");
  // From the red poster the white holes close before the red goes home.
  function go(f) {
    if (scene !== "fits" || calm || !shut2) return f();
    const close = shut2; shut2 = null; act.innerHTML = ""; caps.innerHTML = ""; red = [W / 2, H / 2, Math.hypot(W, H) / 2];
    tween(0.3, (u) => close(1 - u), (u) => u * u, f);
  }
  // Two eyes seen from the inside, left on the left. One of them shuts, the other looks at the cross.
  function eyes(shutSide) {
    const eye = (x, open) => `<g transform="translate(${x} 0)"><g class="open${open ? "" : " shuts"}"><path d="M2 12Q14-3 26 12Q14 27 2 12z"/><circle cx="${14 - side * 3}" cy="13.5" r="4.6"/></g>${open ? "" : '<path class="lid" d="M2 11Q14 23 26 11M14 17v6M6.5 15l-2.6 4.6M21.5 15l2.6 4.6"/>'}</g>`;
    return `<svg class="eyes" viewBox="0 0 64 26" aria-hidden="true">${eye(0, shutSide !== -1)}${eye(36, shutSide !== 1)}</svg>`;
  }
  // us: feet and inches first, for people who are likely to own that ruler.
  let us = false;
  try {
    const place = new Intl.Locale(navigator.language).region, zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    us = place === "US" && /^US\/|^Pacific\/Honolulu|^America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Detroit|Boise|Anchorage|Juneau|Sitka|Nome|Adak|Metlakatla|Yakutat|Menominee|Indiana|Kentucky|North_Dakota)/.test(zone);
  } catch (e) { /* centimetres */ }
  const press = touch ? "Tap" : "Press space";

  function find(first) {
    enter("find");
    const from = red;
    setBig(tall ? ["The h<i>o</i>le", "in your", "eye"] : ["The h<i>o</i>le", "in your eye"], { cap: tall ? 0.42 : small ? 0.37 : 0.52, still: first });
    setSay(findWords());
    if (tall) setAct([]);
    const h = home(); x = loX; dir = 1; vel = 0;
    let t = 0, sweeps = 0, was = 1;
    if (!first && from[2]) tween(0.5, (u) => setDot(mix(from[0], h[0], u), mix(from[1], h[1], u), mix(from[2], h[2], u)), both); else setDot(...h);
    const start = first ? 1.0 : 0.9;
    onTap = null;
    tick = (dt) => {
      t += dt;
      if (t < start) return;
      const u = Math.min(1, (t - start) / (calm ? 0.01 : 0.85)), a = home(), b = onRay(x);
      if (u < 1) { const k = both(u); setDot(mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)); return; }
      if (!onTap) onTap = gone;
      sweep(dt); setDot(...onRay(x));
      if (dir !== was) { was = dir; sweeps++; if (sweeps === 3) setSay(tall && small ? ["Still there? Come closer.", `Cover your ${shut()} eye with a hand`, "and look only at the cross."] : ["Still there?", `Cover your ${shut()} eye with a hand,`, "look only at the cross."]); if (sweeps === 7) { sweeps = 0; setSay(findWords()); } }
    };
    run();
  }
  function findWords() {
    const w = [`Close your ${shut()} eye.${eyes(-side)}`, "Look at the cross."];
    if (tall && small) return ["Hold the phone a hand\u2019s length", "from your nose.", "^" + w[0], w[1], press + " when the dot is gone."];
    return [...w, press + " when the dot is gone."];
  }

  function gone() {
    lost = x; enter("gone"); setDot(...onRay(x));
    setSay(["Open both eyes." + eyes(0), "The dot is where you lost it.", "The hole is about this big."]);
    if (tall) say.style.top = T0 + "px";
    setBig(["It never", "left."], { cap: tall ? 0.36 : small ? 0.37 : 0.52 });
    // the headline makes room for the ring
    for (let c = 0.5; !tall && c > 0.28; c -= 0.02) {
      const row = big.querySelector(".line > span"), low = cy + lost * (E.SLOPE + E.UNIT * (E.HIGH / 2 + 0.25)), near = side > 0 ? cx + lost * (1 - E.UNIT * 3.4) : 0;
      if (low < bigTop || near > m + inset[3] + row.offsetWidth) break;
      big.dataset.cap = c; fitBig();
    }
    setAct([["Behead a king", king], ["Again", () => find()]]);
    ring.setAttribute("stroke-width", small ? 2 : 3);
    const r = dr, u1 = E.UNIT * lost; ring.style.display = ""; ring.setAttribute("cx", dx); ring.setAttribute("cy", dy);
    tween(0.9, (u) => { ring.setAttribute("rx", mix(r, u1 * E.WIDE / 2, u)); ring.setAttribute("ry", mix(r, u1 * E.HIGH / 2, u)); });
  }

  // His head is as large as it can be and still fit in all twelve measured eyes (see tools/the-hole/test.mjs).
  const LIFT = 0.2, HEAD = D.king.findIndex((p) => p[2]);
  // The king paces along the same line. His head and crown are what the dot was.
  function king() {
    dragger = null; const begin = Math.min(hiX, Math.max(loX, (lost || mix(loX, hiX, 0.5)) * 0.78));
    enter("king"); const from = red;
    setSay([`Close your ${shut()} eye.${eyes(-side)}`, "Look at the cross."]);
    if (tall) say.style.top = T0 + "px";
    setBig(["Off with", "his head."], { white: true, cap: tall ? 0.24 : small ? 0.25 : 0.28 });
    setAct([["Trace my hole", () => map()], ["What else fits", () => fits()]], tall && H < 640 ? "" : "<span>Charles II of England is said to have done this to his courtiers. His father lost his head the usual way.</span>");
    kingG.innerHTML = `${D.svg(D.king.slice(0, HEAD))}<g transform="translate(0 .408) scale(.8)">${D.svg(D.king.slice(HEAD))}</g>`; const parts = [...kingG.querySelectorAll("path")]; let t = 0, drag = null;
    x = begin; dir = 1; vel = 0;
    let rise = calm ? 1 : 0, rest = 0, told = false;
    const place = () => {
      const top = tall ? act.offsetTop - (small ? 14 : 28) : Math.min(bigTop - (small ? 2 : m * 0.25), act.offsetTop - (small ? 8 : 18));
      floor.setAttribute("x", 0); floor.setAttribute("width", W); floor.setAttribute("y", mix(H, top, rise)); floor.setAttribute("height", H - top + 2); floor.dataset.top = top;
      const wx = tall ? (small ? 60 : 110) : say.offsetWidth + (small ? 14 : m * 0.4), wy = tall ? T0 + say.offsetHeight + (small ? 16 : 30) : small ? inset[0] + 52 : inset[0] + m * 0.5 + 58;
      const x0 = side > 0 ? cx + wx : 0, x1 = side > 0 ? W : cx - wx;
      paper.setAttribute("x", x0); paper.setAttribute("width", Math.max(0, x1 - x0)); paper.setAttribute("y", wy); paper.setAttribute("height", Math.max(0, (top - wy) * rise));
      const [px, py] = onRay(x), u = E.UNIT * x; red = [px, py + (0.408 + 0.8 * 0.87 - LIFT) * u, 1.17 * 0.8 * u]; const k = small ? 0.5 : 1;
      $("stripes").setAttribute("patternTransform", `translate(${x0} 0) scale(${k})`);
      kingG.setAttribute("transform", `translate(${px.toFixed(2)} ${(py - LIFT * u).toFixed(2)}) scale(${u.toFixed(3)}) rotate(${calm ? 0 : (0.9 * Math.sin(Math.log(x) * 46)).toFixed(2)} 0 12)`);
      bow2[0] = px; bow2[1] = py - LIFT * u; bow2[2] = u;
      const wink = t % 3.7 < 0.13 ? 0.1 : 1; parts[HEAD + 4].setAttribute("transform", `translate(${-0.05 * side} ${0.62 * (1 - wink)}) scale(1 ${wink})`);
    };
    // Off with it: everything but the head goes down with the balcony, and the head becomes the dot again.
    bow = (u) => {
      const top = +floor.dataset.top, wy = +paper.getAttribute("y"), drop = (H - top + 40) * u;
      parts.forEach((p, i) => { if (i === HEAD) p.style.opacity = 0; });
      floor.setAttribute("y", top + drop); kingG.setAttribute("transform", `translate(${bow2[0]} ${bow2[1] + drop * 1.6}) scale(${bow2[2]})`);
      paper.setAttribute("height", Math.max(0, (top - wy) * (1 - 2.4 * Math.sqrt(u))));
    };
    const bow2 = [0, 0, 1];
    // his collar stays above the balcony, or losing the head would leave nothing to see
    const floorY = tall ? act.offsetTop - (small ? 14 : 28) : Math.min(bigTop - (small ? 2 : m * 0.25), act.offsetTop - (small ? 8 : 18));
    hiX = Math.max(60, Math.min(hiX, (floorY - cy) / 0.31, reachX * 0.955)); loX = Math.min(loX, hiX * 0.7); x = Math.min(hiX, x);
    // the dot becomes his face
    const face = parts[HEAD];
    parts.forEach((p) => { if (p !== face) p.style.opacity = calm ? 1 : 0; });
    setDot(0, 0, 0);
    place();
    const [px, py] = onRay(x), u0 = E.UNIT * x, fy = py + (0.408 + 0.8 * 0.87 - LIFT) * u0, fr = 1.17 * 0.8 * u0;
    if (!calm && !from[2]) { parts.forEach((p) => (p.style.opacity = 1)); tween(0.7, (u) => { rise = u; }); }
    else if (!calm) {
      face.style.opacity = 0;
      tween(0.55, (u) => setDot(mix(from[0], px, u), mix(from[1], fy, u), mix(from[2], fr, u)), both, () => {
        setDot(0, 0, 0); face.style.opacity = 1;
        parts.forEach((p, i) => { if (i < HEAD) p.style.opacity = 1; });
        tween(0.5, (u) => { parts.forEach((p, i) => { if (i > HEAD && i < HEAD + 4) { p.style.opacity = 1; p.setAttribute("transform", `translate(0 ${-3 * (1 - u)})`); } }); }, (u) => u * u * (2.4 - 1.4 * u), () => parts.forEach((p) => (p.style.opacity = 1)));
      });
      tween(0.7, (u) => { rise = u; });
    }
    tick = (dt) => { t += dt; if (t > 1.6 && !drag) { rest -= dt; if (rest < 0) sweep(dt, RATE * 0.65); } if (t > 17 && !told) { told = true; setSay(["Look at the cross.", "You can move him, too."]); if (tall) say.style.top = T0 + "px"; } place(); };
    dragger = {
      down: (p) => { drag = { p, x }; stage.classList.add("held"); },
      move: (p) => { if (drag) x = Math.min(hiX, Math.max(loX * 0.75, drag.x + side * (p - drag.p))); },
      up: () => { if (drag) { drag = null; vel = 0; rest = 5; x = Math.min(hiX, Math.max(loX, x)); stage.classList.remove("held"); } },
      nudge: (d) => { x = Math.min(hiX, Math.max(loX, x * (1 + 0.02 * d * side))); rest = 5; vel = 0; },
    };
    run();
  }
  let dragger = null;

  // ---- tracing the outline
  function map() {
    enter("map"); let from = red, wait = 1.8;
    let unit = 0, hx = 0, hy = 0, queue = [], points = [], delays = [], fails = 0, row = 0, turns = 0, pass = null;
    const words = (a, b, quiet) => setSay(b ? [a, b] : [a], quiet);
    const intro = () => words(tall || turned || small ? "Same eye closed. Same distance." : `Keep your ${shut()} eye closed. Look at the cross.`, press + " when the dot goes. " + press + " when it is back.");
    intro();
    setBig([turned ? "This way." : "Ready."], { cap: 0.34 });
    // First one long pass along the line, to find where the hole is.
    const far = reachX - 12, lo = Math.max(loX * 0.8, 120), k = 0.06;
    x = lo; let t = -wait, seekGone = 0;
    const seek = (dt) => {
      t += dt; if (t < 0) { const a = onRay(x), u = both(Math.min(1, (t + wait) / 0.8)); setDot(mix(from[0], a[0], u), mix(from[1], a[1], u), mix(from[2], x * k / 2, u)); return; }
      x *= Math.exp(0.13 * dt); setDot(...onRay(x).slice(0, 2), x * k / 2);
      if (x > far) { x = lo; again2(); if (++turns > 1) return stuck(["No hole yet."], `Cover your ${shut()} eye with a hand and come closer.`); words(seekGone ? "It has to come back too. A little closer." : "Look only at the cross. A little closer.", press + " when the dot goes, and when it is back."); seekGone = 0; }
    };
    const again2 = () => { from = red; wait = 0.9; t = -wait; };
    // Somebody who is lost is asked, once, and shown the way out.
    function stuck(title, line) {
      tick = null; pass = null; onTap = null; since = performance.now(); words(line); const r0 = dr;
      tween(0.3, (u) => setDot(dx, dy, r0 * (1 - u))); setBig(title, { cap: 0.34 });
      setAct([["Try again", () => map()], ["Skip this", () => fits()]]); fitAround([], small ? 0.3 : 0.34, 0.1);
    }
    const seekTap = () => {
      if (t < 0.2) return;
      const at = x / Math.exp(0.13 * 0.4);
      if (!seekGone) { seekGone = at; blink(); return; }
      if (at < seekGone * 1.12) return;
      blink();
      const mid = Math.sqrt(seekGone * at) * 1.005, wide = at / seekGone;
      if (wide > 2.1) { seekGone = 0; x = lo; again2(); words("That was too long. Once more."); return; }
      hx = mid; hy = hx * E.SLOPE; unit = E.UNIT * hx;
      queue = []; for (let i = 0; i < 12; i++) queue.push({ a: i * Math.PI / 6 });
      for (let i = queue.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [queue[i], queue[j]] = [queue[j], queue[i]]; }
      queue.splice(2, 0, { real: true }); queue.splice(9, 0, { real: true });
      tick = null; later(250, next);
    };
    // Where the probe can start: as far out as the screen allows.
    const reach = (a) => {
      let R = 5.5 * unit; const c = Math.cos(a), s = Math.sin(a), pad = 10;
      if (c > 0.01) R = Math.min(R, (reachX - pad - hx) / c); if (c < -0.01) R = Math.min(R, (hx - 34) / -c);
      const y = cy + hy; if (s > 0.01) R = Math.min(R, (H - pad - y) / s); if (s < -0.01) R = Math.min(R, (y - pad) / -s);
      return R;
    };
    const blink = () => { cross.style.stroke = D.RED; later(110, () => (cross.style.stroke = "")); };
    function next(msg) {
      if (!queue.length) return done();
      const q = queue[0], n = String(queue.length); if (reads() !== n) roll(n);
      if (typeof msg === "string") words(msg); else words(press + " when it goes.", press + " when it is back.", true);
      const r = PROBE * unit / 2; pass = { q, t: -(0.75 + Math.random() * 0.45) - (typeof msg === "string" ? 0.7 : 0), gone: null, back: null, r };
      if (q.real) Object.assign(pass, { off: 0.9 + Math.random() * 1.0, on: 0, px: X(hx - 4.9 * unit), py: cy + hy + (Math.random() - 0.5) * 2 * unit }), (pass.on = pass.off + 1.1 + Math.random() * 0.7);
      else { pass.R = reach(q.a); pass.end = pass.R + reach(q.a + Math.PI); if (pass.R < 3.9 * unit || pass.end - pass.R < 3.9 * unit) { tick = null; words("Come a little closer. Once more."); later(1500, map); return; } }
      // The dot walks around the hole to where it starts next.
      const a0 = Math.atan2(red[1] - cy - hy, side * (red[0] - cx) - hx), r0 = Math.hypot(red[0] - X(hx), red[1] - cy - hy), end = q.real ? [pass.px, pass.py] : where(pass.R);
      const a1 = Math.atan2(end[1] - cy - hy, side * (end[0] - cx) - hx), r1 = Math.hypot(end[0] - X(hx), end[1] - cy - hy), turn = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)), size0 = red[2];
      pass.walk = (u) => { const a = a0 + turn * u, far = u > 0 && u < 1 ? Math.min(mix(r0, r1, u) + Math.sin(u * Math.PI) * 0.8 * unit, Math.max(3.9 * unit, reach(a))) : mix(r0, r1, u); setDot(X(hx + far * Math.cos(a)), cy + hy + far * Math.sin(a), mix(size0, r, u)); };
      pass.from = pass.t;
      tick = walk; run();
    }
    const v = () => PASS * unit;
    const where = (s) => [X(hx + s * Math.cos(pass.q.a)), cy + hy + s * Math.sin(pass.q.a)];
    function walk(dt) {
      const p = pass; p.t += dt; p.stamp = performance.now();
      if (p.t < 0) { p.walk(both(Math.min(1, (p.t - p.from) / 0.65))); return; }
      if (p.q.real) {
        const on = p.t < p.off || p.t > p.on; setDot(p.px, p.py, on ? p.r : 0);
        if (p.t > p.on + 1.6) miss("Your eye moved. Once more.");
        return;
      }
      const s = Math.max(0, p.t) * v(); setDot(...where(p.R - Math.min(s, p.end)), p.r);
      if (s > p.end + v() * 0.35) miss(p.gone === null ? "Your eye moved. Once more." : `${press} again when it is back.`);
    }
    function mapTap() {
      const p = pass; if (!p || p.t < 0.12) return;
      const t = p.t + Math.min(0.03, (performance.now() - (p.stamp || 0)) / 1000);
      if (p.q.real) {
        if (p.gone === null) { if (t < p.off + 0.1) return miss("It was still there. Once more."); p.gone = t; blink(); if (t > p.on) miss("Your eye moved. Once more."); return; }
        if (t < p.on + 0.1) return miss("Not back yet. Once more.");
        delays.push(p.gone - p.off, t - p.on); blink(); return good();
      }
      if (p.gone === null) { p.gone = t; blink(); return; }
      if (t - p.gone < 0.35) return;
      const a = p.R - p.gone * v(), b = t * v() - p.R, chord = a + b;
      if (chord < 1.2 * unit || a > 5.2 * unit || b > 6.4 * unit || a < -2.6 * unit) return miss("Your eye moved. Once more.");
      const ang = p.q.a;
      points.push({ a: ang, r: a, going: 1 }, { a: ang + Math.PI, r: b, going: -1 }); blink(); good();
    }
    function good() { queue.shift(); row = 0; pass = null; tick = null; later(160, next); }
    function miss(msg) {
      fails++; if (++row > 2) return stuck(["You moved."], "The hole moves with you, so it is best to start over.");
      if (fails > 7) return stuck(["Too shaky."], "Rest your chin on a hand and try again.");
      const q = queue.shift(); queue.splice(Math.min(queue.length, 2), 0, q);
      pass = null; tick = null; later(250, () => next(msg));
    }
    function done() {
      if (points.length < 14) return stuck(["Too shaky."], "Rest your chin on a hand and try again.");
      const react = Math.min(0.9, Math.max(0.2, delays.length ? E.median(delays) : 0.42));
      const o = E.outline(points, { cx: hx, cy: hy, v: v(), react, probe: PROBE * unit / 2, side });
      // taps that fit no hole at all: say so instead of drawing nonsense
      if (!(o.sd < 1.2 * unit && o.wide > 3.5 && o.wide < 10 && o.high > 3.5 && o.high < 12)) return stuck(["No hole there."], "Those taps do not agree. Keep looking at the cross.");
      holes[side] = o; tick = null; result();
    }
    onTap = () => (unit ? mapTap() : seekTap());
    tick = seek; run();
  }

  // ---- your hole, and how far away you are
  // A red shape that starts as the dot and ends as an outline: v holds the outline as steps from its centre c.
  let blob = null;
  const drawBlob = (c, v, r0, u) => D.closed(v.map(([a, b]) => { const l = Math.hypot(a, b) || 1; return [c[0] + mix(a / l * r0, a, u), c[1] + mix(b / l * r0, b, u)]; }));
  function result(back) {
    const o = holes[side]; if (!o) return king();
    enter("result"); const from = red, fresh = !back && !calm; setDot(0, 0, 0);
    const g = E.range(o.d, ppm, sure ? 0.01 : E.doubt(screen.width, screen.height, navigator.userAgent)), cm = [g.lo / 10, g.hi / 10].map(Math.round), inch = [g.lo / 25.4, g.hi / 25.4].map(Math.round);
    if (inch[0] === inch[1]) inch[1]++;
    const [near, far, unit] = us ? [...inch, "inches"] : [...cm, "cm"], other = us ? `${cm[0]} to ${cm[1]} cm` : `${inch[0]} to ${inch[1]} inches`;
    if (fresh) { big.style.setProperty("--wait", "1.75s"); act.style.setProperty("--wait", "1.75s"); }
    const whose = `Your ${side > 0 ? "right" : "left"} eye\u2019s hole`, two = holes[-side];
    setSay([whose + ".", "Look at the cross: the red goes."]);
    if (tall) say.style.top = T0 + "px";
    setBig(["You are", `${near} to ${far} ${unit}`, "away."], { cap: tall ? (H < 720 ? 0.27 : 0.32) : 0.5 });
    const vague = !sure && E.doubt(screen.width, screen.height, navigator.userAgent) > 0.05;
    setAct([two ? ["See both eyes", () => both2()] : ["What fits in it", () => fits()], ...(sure ? [] : [["Use a bank card", card]])],
      `No camera. The hole told the page. Check it with a ruler.<span>${tall && H < 680 ? "" : `That is ${other}${vague ? ", on a guess of your screen\u2019s size" : ""}. `}Estimated from an average eye. Not a medical test.</span>`);
    // The headline makes room for the hole, line by line. The same picture at any distance is the same angle, so the hole may shrink to fit a narrow page.
    const right = Math.max(...o.edge.map((p) => p[0])), low = Math.max(...o.edge.map((p) => p[1]));
    let f = Math.min(1, (reachX - (small ? 8 : 20)) / right);
    const at = (p) => [X(p[0] * f), cy + p[1] * f];
    if (tall) f = Math.min(f, (act.offsetTop - 16 - cy) / low);
    else fitAround(o.edge.map(at), 0.5, 0.28);
    if (f < 0.9) setSay([whose + ".", "Look at the cross. Come closer."], true);
    if (tall) say.style.top = T0 + "px";
    const c = at([o.x, o.y]), v = o.edge.map((p) => { const q = at(p); return [(q[0] - c[0]) * 0.96, (q[1] - c[1]) * 0.96]; });
    mine.innerHTML = `<path class="red"/>`; const fill = mine.firstChild;
    const mean = v.reduce((a, p) => a + Math.hypot(...p), 0) / v.length; blob = { c, v };
    const shape = (r0, u) => fill.setAttribute("d", drawBlob(c, v, r0, u));
    const rest = () => { red = [c[0], c[1], mean]; };
    if (!from[2] || calm) { shape(0, 1); rest(); return; }
    const r1 = Math.min(from[2], mean);
    if (!fresh) { tween(0.6, (u) => { const r = mix(from[2], r1, u); setDot(mix(from[0], c[0], u), mix(from[1], c[1], u), r); }, both, () => { setDot(0, 0, 0); tween(0.5, (u) => shape(r1, u)); rest(); }); return; }
    // Every tap was a point on the edge. They come back around the clock, then the dot goes to the middle and fills them.
    const taps = o.points.filter((p) => p.ok).map((p) => at([p.x, p.y])).sort((p, q) => Math.atan2(p[1] - c[1], p[0] - c[0]) - Math.atan2(q[1] - c[1], q[0] - c[0]));
    mine.insertAdjacentHTML("beforeend", taps.map(([a, b]) => `<circle cx="${a}" cy="${b}" r="0"/>`).join(""));
    const marks = [...mine.querySelectorAll("circle")], R = small ? 2.6 : 5;
    marks.forEach((k, i) => { later(150 + i * 28, () => tween(0.18, (u) => k.setAttribute("r", R * u))); });
    tween(0.75, (u) => setDot(mix(from[0], c[0], u), mix(from[1], c[1], u), mix(from[2], r1, u)), both, () => {
      later(120, () => { setDot(0, 0, 0); tween(0.8, (u) => shape(r1, u), both, rest); });
    });
    later(3200, () => marks.forEach((k, i) => later(i * 14, () => tween(0.25, (u) => k.setAttribute("r", R * (1 - u)), both, () => k.remove()))));
  }

  // ---- both eyes, left and right of the cross, at true angles
  function both2(back) {
    if (!holes[1] || !holes[-1]) return result(true);
    enter("both"); const from = red, X0 = cx, Y0 = cy, all = [-1, 1].map((k) => ({ k, h: holes[k] })); setDot(0, 0, 0);
    const l = inset[3], r = inset[1], mid = (W + l - r) / 2;
    setSay(["Both your holes, at true angles.", "You look at the cross."]);
    say.style.top = T0 + "px"; if (side < 0) { say.style.left = m + l + "px"; say.style.right = "auto"; say.style.textAlign = "left"; }
    nav.style.left = tall ? nav.style.left : "auto"; nav.style.right = m + r + "px";
    setBig(["Each covers", "for the other."], { cap: tall ? 0.24 : small ? 0.27 : 0.33 });
    setAct([["What fits in them", () => fits()], ["Save poster", () => keep(holes[side].shape, side)]]);
    fitAround([], small ? 0.27 : 0.33, 0.2);
    const wide = Math.max(...all.map(({ h }) => E.SIDE + Math.max(...h.shape.map((p) => Math.abs(p[0]))))), high = Math.max(...all.map(({ h }) => h.below + Math.max(...h.shape.map((p) => p[1])))), up = Math.max(...all.map(({ h }) => Math.max(...h.shape.map((p) => -p[1])) - h.below));
    const top = T0 + say.offsetHeight + (small ? 16 : 34), foot = (tall ? act.offsetTop : bigTop) - (small ? 52 : 100);
    const k = Math.min((W - l - r - 2 * (small ? 16 : m)) / 2 / wide, Math.max(4, (foot - top) / (high + up))), y0 = tall ? top + (foot - top - k * (high + up)) * 0.5 + k * up : Math.max(top + k * up, (small ? T0 + 40 : H * 0.29));
    const half = small ? 11 : 17, move = (u) => { const x = mix(X0, mid, u), y = mix(Y0, y0, u); cross.setAttribute("d", `M${x - half} ${y}h${2 * half}M${x} ${y - half}v${2 * half}`); };
    mine.innerHTML = all.map(() => `<path class="red"/>`).join("");
    const paths = [...mine.children], still = back || calm || !from[2];
    all.forEach(({ k: s, h }, i) => {
      const c = [mid + s * E.SIDE * k, y0 + h.below * k], v = h.shape.map((p) => [p[0] * k, p[1] * k]), r = Math.max(...v.map((p) => p[1]));
      const a = [from[0], from[1], Math.min(from[2], r * 1.6)], set = (u) => paths[i].setAttribute("d", drawBlob([mix(a[0], c[0], u), mix(a[1], c[1], u)], v, mix(a[2], r, u), u));
      if (still) set(1); else { set(0); later(s === side ? 0 : 160, () => tween(0.9, set, both)); }
      const p = document.createElement("p"); p.className = "dark"; p.innerHTML = `${s > 0 ? "Right" : "Left"} eye<br>${h.wide.toFixed(1)}° × ${h.high.toFixed(1)}°`;
      p.style.top = c[1] + Math.max(...v.map((q) => q[1])) + (small ? 8 : 16) + "px"; p.style.width = "12em"; p.style.left = `calc(${c[0]}px - 6em)`; caps.append(p);
      if (s === side) red = [c[0], c[1], r];
    });
    if (still) move(1); else { move(0); tween(0.9, move, both); }
    blob = null;
  }

  // ---- how large a pixel is here
  function card() {
    enter("card"); const from = red; setDot(0, 0, 0); setBig([], { still: true }); big.innerHTML = "";
    let f = ppm; const up = tall && small;
    const draw = () => {
      if (dr) { tweens = []; setDot(0, 0, 0); }
      const w = (up ? 53.98 : 85.6) * f, h = (up ? 85.6 : 53.98) * f, l = m + inset[3], t = T0 + say.offsetHeight + (small ? 14 : 34), r = 3.18 * f, s = small ? 44 : 56, hy = Math.min(t + h - r, H - inset[2] - s * 0.7);
      cardG.innerHTML = `<rect x="${l}" y="${t}" width="${w}" height="${h}" rx="${r}"/><circle class="red" cx="${l + w - r}" cy="${hy}" r="${s / 2}"/><path fill="none" stroke="#fff" stroke-width="3" d="M${l + w - r - 8} ${hy - 8}l16 16m0-9v9h-9m-7-7v-9h9"/>`;
      card.box = [l, t, w, h]; red = [l + w - r, hy, s / 2];
    };
    setSay(up ? ["Lay a bank card on the black.", "Drag the red dot until it fits.", "Only its size is used."] : ["Lay a bank card on the black. Only its size is used.", "Drag the red dot until it fits."]);
    say.style.top = T0 + "px"; bigTop = H - m; bigSize = 0;
    setAct([["It fits", () => { ppm = f; sure = true; holes[side] ? result(true) : find(); }]]); draw();
    act.style.left = "auto"; act.style.right = m + inset[1] + "px"; act.style.bottom = m + inset[2] + "px";
    if (from[2] && !calm) { const to = red, knob = cardG.querySelector("circle"); knob.style.opacity = 0; tween(0.6, (u) => setDot(mix(from[0], to[0], u), mix(from[1], to[1], u), mix(from[2], to[2], u)), both, () => { setDot(0, 0, 0); knob.style.opacity = 1; }); }
    let grab = null;
    dragger = {
      down: (p, q) => { grab = { p, q, f }; },
      move: (p, q) => { if (grab) { f = Math.min(9, Math.max(2.5, grab.f * (1 + ((p - grab.p) + (q - grab.q)) / (card.box[2] / f + card.box[3] / f) / grab.f))); draw(); } },
      up: () => (grab = null), nudge: (d) => { f = Math.min(9, Math.max(2.5, f * (1 + d * 0.004))); draw(); },
    };
  }

  // ---- the poster
  function fits(still) {
    const own = !!(holes[side] || holes[-side]), o = holes[side] || holes[-side], shape = own ? o.shape : D.average(E), grown = scene === "result" ? blob : null, wasKing = scene === "king";
    enter("fits", wasKing); blob = null; const from = red[2] ? red : [...onRay(x || loX)]; setDot(0, 0, 0); stage.dataset.scene = "flood";
    flood.setAttribute("fill", D.RED); flood.setAttribute("width", W); flood.setAttribute("height", 0);
    const far = Math.hypot(W, H), jet = D.jumbo(shape, us);
    const build = () => {
      if (wasKing) { bow = null; noKing(); }
      stage.dataset.scene = "fits"; edges(D.RED, D.RED);
      flood.setAttribute("height", H); setDot(0, 0, 0); mine.innerHTML = ""; red = [W / 2, H / 2, far / 2];
      setBig(["Room for a", "jumbo jet."], { white: true, cap: tall ? (H < 680 ? 0.17 : 0.215) : small ? 0.27 : 0.31 });
      const two = holes[1] && holes[-1], size = `${o ? o.wide.toFixed(1) : E.WIDE}° wide, ${o ? o.high.toFixed(1) : E.HIGH}° high`;
      setSay(own ? [`Your hole: ${size}.`, "This is what it can hide."] : ["The average hole can hide all this.", "Trace yours in about a minute."]);
      if (small && (!tall || H < 680)) setSay([say.firstChild.textContent]);
      say.style.top = (small ? T0 : inset[0] + m * 0.62) + "px";
      say.style.left = m + inset[3] + "px"; say.style.right = "auto"; say.style.textAlign = "left"; nav.style.left = tall ? m + "px" : "auto"; nav.style.right = m + inset[1] + "px";
      const save = ["Save poster", () => keep(shape, own && o.side)], next = two ? ["Both eyes", () => go(both2)] : holes[side] ? [side > 0 ? "Left eye next" : "Right eye next", () => go(swap)] : ["Trace my hole", () => go(map)];
      setAct(own ? [save, next] : [next, save]);
      place(shape);
    };
    if (calm || still === true) build();
    else if (grown) { // the outline itself grows until there is nothing else
      mine.innerHTML = `<path class="red"/>`; const least = Math.min(...grown.v.map((p) => Math.hypot(...p)));
      tween(0.7, (u) => mine.firstChild && mine.firstChild.setAttribute("d", drawBlob(grown.c, grown.v.map((p) => { const z = 1 + u * far / least; return [p[0] * z, p[1] * z]; }), 0, 1)), (u) => u ** 3, build);
    } else tween(0.7, (u) => setDot(from[0], from[1], mix(from[2], far, u)), (u) => u ** 3, build);

    // The jet gets the large hole, because the headline is about the jet. All four are at their true size in degrees.
    function place(s) {
      const x0 = Math.min(...s.map((p) => p[0])), x1 = Math.max(...s.map((p) => p[0])), y0 = Math.min(...s.map((p) => p[1])), y1 = Math.max(...s.map((p) => p[1])), wi = x1 - x0, hi = y1 - y0;
      const L = m + inset[3], Rr = W - m - inset[1], under = small ? 5 : 12, spots = [];
      const top = say.offsetTop + say.offsetHeight + (small ? 12 : 26); let foot = tall ? act.offsetTop - (small ? 12 : 30) : bigTop - (small ? 2 : 12);
      if (tall) {
        const capH = small ? 57 : 58, gap = small ? 12 : 28, room = foot - top - capH - gap, col = (Rr - L) / 3;
        const v = Math.min(room * 0.33 / hi, col * 0.86 / wi), u = Math.min((room - v * hi) / hi, (Rr - L) * 0.72 / wi);
        spots.push([L, top, u, L + u * wi + (small ? 12 : 24), top + u * hi - capH - under]);
        for (let i = 0; i < 3; i++) spots.push([L + col * i, top + u * hi + gap, v]);
      } else {
        const capH = small ? 22 : 34, t1 = inset[0] + (small ? 48 : m * 0.5 + 62), b1 = act.offsetTop - (small ? 8 : 26) - capH;
        let u = Math.min((b1 - t1) / hi, (Rr - L) * (small ? 0.4 : 0.44) / wi); const at = () => s.map((p) => [Rr - (x1 - p[0]) * u, t1 + (p[1] - y0) * u]);
        fitAround(at(), small ? 0.27 : 0.31, 0.24);
        for (let i = 0; i < 12 && at().some((p) => p[0] - 16 < L + big.querySelector(".line > span").offsetWidth && p[1] > bigTop + bigSize * 0.1); i++) u *= 0.97;
        foot = bigTop - (small ? 2 : 12);
        const X1 = Rr - u * wi, col = (X1 - L - (small ? 14 : 50)) / 3, v = Math.min(col * 0.88 / wi, (foot - top - (small ? 40 : 64)) / hi);
        spots.push([X1, t1, u]); for (let i = 0; i < 3; i++) spots.push([L + col * i, tall ? top : foot - (small ? 38 : 62) - v * hi - Math.max(0, (foot - top - (small ? 40 : 64) - v * hi) * 0.5), v]);
      }
      rooms.innerHTML = ""; caps.innerHTML = ""; const sets = [];
      [jet, D.things[0], D.things[1], D.things[2]].forEach((t, i) => {
        const [l, y, u, cl, ct] = spots[i], px = l - x0 * u, py = y - y0 * u, k = 180 / Math.PI / t.d, g = document.createElementNS("http://www.w3.org/2000/svg", "g");
        g.innerHTML = `<path fill="#fff" d="${D.closed(s)}"/><g transform="scale(${k})">${D.svg(t.parts)}</g>`;
        rooms.append(g); const set = (z) => g.setAttribute("transform", `translate(${px} ${py}) scale(${Math.max(1e-4, u * z)})`); sets.push(set); set(calm || still === true ? 1 : 0);
        if (!calm && still !== true) later(110 * i + 40, () => tween(i ? 0.5 : 0.75, set));
        const p = document.createElement("p"); p.innerHTML = i || tall ? `<b>${t.name}</b>${t.where}` : `<b class="row">${t.name}</b> ${t.where}`;
        p.style.left = (cl || l) + "px"; p.style.top = (ct || y + u * hi + under) + "px"; if (!i && !tall) { p.style.left = "auto"; p.style.right = m + inset[1] + "px"; p.style.top = y + u * hi + (small ? 2 : 10) + "px"; } if (i && small) p.style.width = (tall ? (Rr - L) / 3 - 6 : 130) + "px"; caps.append(p);
      });
      shut2 = (z) => sets.forEach((f) => f(z));
    }
  }
  async function keep(shape, own) {
    const c = D.poster(E, { shape, own, holes, jet: D.jumbo(shape, us) });
    const blob = await new Promise((r) => c.toBlob(r, "image/png")), file = new File([blob], "the-hole.png", { type: "image/png" });
    if (touch && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch (e) { /* closed */ } return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "the-hole.png"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  function swap() { side = -side; lost = 0; find(); }

  // ---- hands
  const inside = (e) => e.target.closest("button, a, aside");
  const along = (e) => (turned ? [e.clientY, -e.clientX] : [e.clientX, e.clientY]);
  stage.addEventListener("pointerdown", (e) => {
    if (inside(e) || !e.isPrimary || e.button > 0) return;
    if (dragger && (scene === "king" || scene === "card")) { try { stage.setPointerCapture(e.pointerId); } catch (_) { /* gone */ } dragger.down(...along(e)); return; }
    if (onTap) onTap();
  });
  stage.addEventListener("pointermove", (e) => dragger && dragger.move(...along(e)));
  for (const n of ["pointerup", "pointercancel"]) stage.addEventListener(n, () => dragger && dragger.up());
  stage.addEventListener("contextmenu", (e) => e.preventDefault());
  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !note.hidden) return close();
    if (!note.hidden || e.repeat && !/^Arrow/.test(e.key) || e.metaKey || e.ctrlKey || e.altKey) return;
    if ((e.key === " " || e.key === "Enter") && !(e.target.closest && e.target.closest("button, a"))) {
      e.preventDefault(); if (onTap) onTap(); else if (act.firstChild && (scene !== "king" || e.key === "Enter") && performance.now() - since > 1200) act.querySelector("button").click();
    }
    if (dragger && (scene === "king" || scene === "card")) { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); dragger.nudge(d); } }
  });
  $("other").onclick = (e) => { e.currentTarget.blur(); go(swap); };
  let held = null;
  $("why").onclick = () => { note.hidden = false; paint(["#000", "#000"]); $("why").setAttribute("aria-expanded", "true"); $("shut").focus({ preventScroll: true }); held = tick; tick = null; };
  function close() { note.hidden = true; paint(edged); $("why").setAttribute("aria-expanded", "false"); $("why").focus({ preventScroll: true }); $("why").blur(); if (scene === "map") return map(); tick = held; if (tick) run(); }
  $("shut").onclick = close;

  function again() { // draw the current scene again after the window changed
    const s = scene; if (s === "find") return find(true); if (s === "king") { lost = x / 0.78; red = [0, 0, 0]; return king(); }
    if (s === "gone") { x = Math.min(hiX, x); const keepX = x; measure(); x = Math.min(hiX, Math.max(loX, keepX)); return gone(); }
    if (s === "map") return map(); if (s === "result") return result(true); if (s === "card") return card(); if (s === "both") return both2(true); fits(true);
  }
  let size = [innerWidth, innerHeight], wait = 0;
  addEventListener("resize", () => { clearTimeout(wait); wait = setTimeout(() => {
    const [w, h] = size; if (w === innerWidth && h === innerHeight) return;
    if (scene === "map" && turned && w === innerWidth && Math.abs(h - innerHeight) < 120) return; // only the address bar
    size = [innerWidth, innerHeight]; again();
  }, 120); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else if (scene === "map") map(); else if (tick || tweens.length) run(); });

  window.__hole = { get s() { return { scene, x, loX, hiX, cx, cy, W, H, ppm, dx, dy, dr, side, turned }; }, holes, set us(v) { us = v; }, go: { both: both2, find, gone, king, map, result, fits, card, swap } };
  const fonts = document.fonts && document.fonts.load ? document.fonts.load('800 100px "Archivo"') : null;
  find(true);
  if (fonts) fonts.then(() => { if (scene === "find" && !onTap) find(true); else if (scene === "find") fitBig(); }).catch(() => {});
})();
