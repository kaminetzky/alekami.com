// The pictures for the shelf (opening as a sheet, calm state), what a calm second costs, and whether the horizon holds still.
//   node lab/tools/look.mjs /home/registration/ [--phone | --landscape] --script lab/tools/home/registration/final.mjs --wait 9 --png
export default async page => {
  const names = [];
  for (const t of [0, .5, 1, 1.5, 2, 2.5, 3, 4]) { await page.waitFor(`SHEET.now().clock >= ${t}`, 9000); const n = `${t.toFixed(1)} s`; await page.shot(n); names.push(n); }
  if (page.width >= page.height) await page.sheet(names, "moments");
  await page.waitFor("SHEET.now().clock > 8", 14000); await page.shot("calm");
  console.log(JSON.stringify(await page.eval("(() => { const n = SHEET.now(); return { learnt: +n.settled.toFixed(2), lessons: n.lessons, slip: n.slip } })()")));
  await page.waitFor("SHEET.now().clock > 10.5", 14000);
  await page.eval(`(() => { const g = WebGL2RenderingContext.prototype, d = g.drawArrays, r = window.requestAnimationFrame; window.count = 0; window.busy = 0; g.drawArrays = function (...a) { count++; return d.apply(this, a); }; window.requestAnimationFrame = f => r.call(window, t => { const a = performance.now(); f(t); busy += performance.now() - a; }); return 1 })()`);
  await page.wait(3000); console.log("calm:", await page.eval("(count / 3).toFixed(1) + ' pictures a second, ' + (busy / 3).toFixed(1) + ' ms of script a second'"));
  for (let i = 0; i < 4; i++) { await page.shot("still" + i); await page.wait(60); }
  // the S turn of the autopilot
  await page.waitFor("Math.abs(SHEET.now().bank) > 5", 12000); await page.shot("s-turn"); console.log("S turn", JSON.stringify(await page.eval("(() => { const n = SHEET.now(); return [n.bank, n.psi, n.v] })()")));
};
