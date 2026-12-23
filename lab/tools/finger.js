// A finger for iphone.sh. Nothing can touch the simulated iPhone from a script, so the page touches itself: this sends the
// pointer events that a thumb would make, for the main gesture of each piece, and reports errors and the frame rate.
// It shows that the code works in WebKit. It cannot show whether Safari would have scrolled or zoomed instead.
(() => {
  const PLAN = {
    "": [{ t: 4, scroll: 1.1 }, { t: 6, path: [[.15, .5], [.85, .55]], s: .5 }],
    "falling-cat": [{ t: 6, on: "#grab", by: [.12, .2], s: .9 }],
    "clear-glass": [{ t: 6, path: [[.5, .55], [.7, .5]], s: .8 }],
    "the-hole": [{ t: 7, path: [[.5, .6], [.5, .6]], s: .06 }, { t: 9.5, tap: "#act button" }, { t: 12, path: [[.62, .5], [.35, .5]], s: 1 }],
    "will-it-fly": [{ t: 4, path: [[.86, .3], [.6, .262], [.3, .285], [.12, .3], [.3, .312], [.6, .315], [.86, .3]], s: 1.4 }, { t: 13, on: "#throwKey", by: [-.24, .06], s: .8 }],
    "what-the-shadow-says": [{ t: 5, path: [[.5, .62], [.74, .55]], s: 1 }],
    "all-the-way-down": [{ t: 2.2, tap: "#keys button" }, { t: 5, path: [[.5, .75], [.5, .2]], s: .6 }],
    "loose-thread": [{ t: 6, on: "#thread", by: [-.45, .1], s: 4 }],
    "level": [{ t: 4, path: [[.5, .45], [.66, .5]], s: 3 }],
    "one-room-universe": [{ t: 2.5, tap: "#throw" }],
    "fall": [{ t: 5, path: [[.65, .5], [.2, .42]], s: 1 }],
    "read-it-to-me-again": [{ t: 11, tap: "#dots" }, { t: 12, on: "#dots", by: [.3, .02], s: 1 }],
    "window-seat": [{ t: 5, path: [[.6, .4], [.35, .38]], s: 1 }],
  };
  const slug = location.pathname.replace(/^\/|\/$/g, "");
  const say = (m) => fetch("/__say", { method: "POST", body: (slug || "index") + ": " + m, keepalive: true }).catch(() => {});
  addEventListener("error", (e) => say("ERROR " + (e.message || (e.target && e.target.src) || e.type) + " " + (e.filename || "").split("/").pop() + ":" + (e.lineno || "")), true);
  addEventListener("unhandledrejection", (e) => say("REJECTED " + ((e.reason && e.reason.message) || e.reason)));
  for (const k of ["error", "warn"]) { const old = console[k]; console[k] = (...a) => { say(k.toUpperCase() + " " + a.map(String).join(" ")); old.apply(console, a); }; }

  // a pointer made by a script cannot be captured, so capture is acted as well
  const held = new Map(), E = Element.prototype;
  E.setPointerCapture = function (id) { held.set(id, this); };
  E.releasePointerCapture = function (id) { held.delete(id); };
  E.hasPointerCapture = function (id) { return held.get(id) === this; };

  let id = 40;
  const wait = (s) => new Promise((r) => setTimeout(r, s * 1000)), frame = () => new Promise(requestAnimationFrame);
  const send = (type, x, y) => {
    const el = held.get(id) || document.elementFromPoint(x, y) || document.body, up = type === "pointerup";
    el.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: "touch", isPrimary: true, bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, width: 30, height: 30, button: type === "pointermove" ? -1 : 0, buttons: up ? 0 : 1, pressure: up ? 0 : .5 }));
    return el;
  };
  const middle = (q) => { const el = document.querySelector(q), b = el && el.getBoundingClientRect(); if (!b || !b.width) { say("cannot see " + q); return null; } return [b.left + b.width / 2, b.top + b.height / 2]; };
  async function act(a) {
    id++;
    if (a.scroll) { scrollTo({ top: a.scroll * innerHeight, behavior: "smooth" }); return; }
    if (a.tap) { const p = middle(a.tap); if (!p) return; send("pointerdown", ...p); await wait(.07); const el = send("pointerup", ...p); held.delete(id); el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, composed: true, clientX: p[0], clientY: p[1], detail: 1 })); return; }
    let path = a.path && a.path.map(([x, y]) => [x * innerWidth, y * innerHeight]);
    if (a.on) { const p = middle(a.on); if (!p) return; path = [p, [p[0] + a.by[0] * innerWidth, p[1] + a.by[1] * innerHeight]]; }
    send("pointerdown", ...path[0]);
    for (let t0 = performance.now(), k = 0; k < 1;) {
      await frame(); k = Math.min(1, (performance.now() - t0) / 1000 / a.s);
      const f = k * (path.length - 1), i = Math.min(path.length - 2, Math.floor(f)), g = f - i;
      send("pointermove", path[i][0] + (path[i + 1][0] - path[i][0]) * g, path[i][1] + (path[i + 1][1] - path[i][1]) * g);
    }
    send("pointerup", ...path[path.length - 1]); held.delete(id);
  }
  // ?do=<script in url safe base64> runs two seconds after loading instead of the gesture, to open a late scene directly
  const extra = (new URLSearchParams(location.search).get("do") || "").replace(/\/$/, "").replace(/-/g, "+").replace(/_/g, "/");
  if (extra) addEventListener("load", () => setTimeout(() => { try { (0, eval)(atob(extra)); } catch (e) { say("ERROR in do " + e.message); } }, 2000));

  addEventListener("load", async () => {
    const t0 = performance.now(), since = () => (performance.now() - t0) / 1000;
    if (extra) await wait(3);
    for (const a of extra ? [] : PLAN[slug] || []) { await wait(Math.max(0, a.t - since())); await act(a); }
    let n = 0, worst = 0, last = performance.now(); const start = last;
    while (last - start < 1500) { await frame(); const t = performance.now(); worst = Math.max(worst, t - last); last = t; n++; }
    say(`${(n / (last - start) * 1000).toFixed(0)} frames a second after the gesture, longest gap ${worst.toFixed(0)} ms, window ${innerWidth}x${innerHeight}, loaded after ${(performance.getEntriesByType("navigation")[0].loadEventStart / 1000).toFixed(1)} s`);
  });
})();
