// The worker: learns to fly from nothing, hands over what it knows on the way, checks the result and ends.
importScripts("fly.js", "learn.js");
onmessage = e => {
  const { seed, stops, all, limit } = e.data, s = new School(seed), t0 = performance.now(), late = () => performance.now() - t0 > limit;
  for (let i = 0; i <= all && !late(); i++) {
    if (stops.includes(i)) postMessage({ stop: stops.indexOf(i), w: s.w.slice() });
    if (i < all) s.step(all);
  }
  let ok = good(s.w);
  for (let i = 0; !ok && i < 6 && !late(); i++) { for (let k = 0; k < 60; k++) s.step(all); ok = good(s.w); }
  postMessage({ done: true, ok, w: s.w, steps: s.n, ms: Math.round(performance.now() - t0) });
  close();
};
