// The laptop: opening, calm, a guided flight, a throw, frame times.
export default async page => {
  const at = [.15, 1.2, 1.7, 2.6, 3.6, 5, 6.5, 7.8, 9, 10.2, 11.4, 12.6, 14], names = []; let t = 0;
  for (const s of at) { await page.wait(Math.max(0, (s - t) * 1000)); t = s; const n = "o" + String(s).replace(".", "_"); await page.shot(n); names.push(n); if (s === 5) console.log("learned", JSON.stringify(await page.eval("window.learned && {ok:learned.ok,steps:learned.steps,ms:learned.ms}"))); }
  await page.sheet(names, "opening");
  console.log("calm", JSON.stringify(await page.fps(3)), await page.eval("pilot.mode"));
  await page.eval(() => { const g = CanvasRenderingContext2D.prototype; const t = []; const f = LIGHT.draw; LIGHT.draw = (...a) => { const s = performance.now(); f(...a); t.push(performance.now() - s); }; window.costs = t; });
  await page.down(700, 700); await page.wait(1200); await page.shot("g1"); await page.move(300, 760); await page.wait(900); await page.shot("g2"); console.log("flying", JSON.stringify(await page.fps(1))); await page.move(900, 500); await page.wait(500); await page.up(900, 500);
  await page.wait(300); await page.shot("g3"); await page.wait(4500); await page.shot("g4");
  const home = await page.eval("[view=0,pilot.mode,...pilot.d.s.slice(0,3)].join(' ')"); console.log("after", home);
  await page.drag([[1210, 230], [1000, 400], [500, 550], [300, 500]], 350); for (const k of [1, 2, 3]) { await page.wait(140); await page.shot("t" + k); } await page.wait(5000); await page.shot("t4");
  console.log("after throw", await page.eval("pilot.mode+' '+pilot.d.s.slice(0,3).join(' ')"), "draw ms", await page.eval("(()=>{const a=costs.slice().sort((x,y)=>x-y);return a[a.length>>1].toFixed(2)+' '+a[a.length*.95|0].toFixed(2)})()"));
  await page.sheet(["g1", "g2", "g3", "g4", "t1", "t2", "t3", "t4"], "gesture");
};
