// The pictures for the shelf: the opening, moment by moment and as a sheet (the last one is the calm state), and what the calm state costs.
//   node lab/tools/look.mjs /home/attitude/ [--phone | --landscape] --script lab/tools/home/attitude/final.mjs --wait 9 --png
export default async page => {
  const names = [], log = [], now = () => page.eval("(() => { const n = ATTITUDE.now(); return [n.t, n.bank, n.pitch, n.rate, n.lessons, n.spent, n.mark, n.sharp].map(v => +v.toFixed(2)) })()");
  for (const t of [-.5, .5, 1.1, 1.7, 2.4, 3.1, 3.5, 4.3]) { await page.waitFor(`ATTITUDE.now().t >= ${t}`, 9000); const n = `${t.toFixed(1)} s`; await page.shot(n); names.push(n); log.push(n + " " + (await now()).join(" ")); }
  await page.sheet(names, "moments");
  // once: how many pictures does it draw while it is calm, and how long does the script work for them?
  if (page.height > 500) {
    await page.waitFor("ATTITUDE.now().mark >= 24", 14000); log.push("school over " + (await now()).join(" "));
    await page.eval(`(() => { const g = CanvasRenderingContext2D.prototype, d = g.clearRect, r = window.requestAnimationFrame; window.count = 0; window.busy = 0; g.clearRect = function (...a) { count++; return d.apply(this, a); }; window.requestAnimationFrame = f => r.call(window, t => { const a = performance.now(); f(t); busy += performance.now() - a; }); return 1 })()`);
    await page.waitFor("ATTITUDE.now().t > 14 && !ATTITUDE.now().roll", 20000); await page.eval("count = busy = 0"); await page.wait(3000); console.log("calm:", await page.eval("(count / 3).toFixed(1) + ' pictures a second, ' + (busy / 3).toFixed(1) + ' ms of script a second'"));
  }
  console.log(log.join("\n"));
};
