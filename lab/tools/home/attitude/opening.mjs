// The first seconds, a flick and a held yoke, with what the airplane was doing at each picture.   node lab/tools/look.mjs /home/attitude/ --script lab/tools/home/attitude/opening.mjs --wait 9
export default async page => {
  const log = [], shot = async n => { const a = await page.eval("(() => { const n = ATTITUDE.now(); return [n.t, n.bank, n.pitch, n.rate, n.lessons, n.mark] })()"); await page.shot(n); log.push(n + ": " + a.map(v => +(+v).toFixed(2)).join(" ")); };
  const names = [];
  for (const [i, t] of [0, .6, 1, 1.4, 1.9, 2.3, 2.7, 3.1, 3.5, 4.2].entries()) { await page.waitFor(`ATTITUDE.now().t >= ${t}`, 9000); const n = "o" + String(i).padStart(2, "0"); await shot(n); names.push(n); }
  await page.sheet(names, "opening");
  console.log("fps", JSON.stringify(await page.fps(2)));
  await page.waitFor("ATTITUDE.now().mark >= 24", 12000); console.log(JSON.stringify(await page.eval("(() => { const { t, spent, mark, lessons, sharp } = ATTITUDE.now(); return { t, spent, mark, lessons, sharp } })()")));
  await shot("calm");
  // a flick to the right with the mouse
  const W = page.width, H = page.height, r = [];
  await page.drag([[W * .4, H * .7], [W * .5, H * .7], [W * .62, H * .69]], 90);
  for (let i = 0; i < 9; i++) { await shot("r" + i); r.push("r" + i); await page.wait(300); }
  await page.sheet(r, "roll"); console.log("fps in the roll", JSON.stringify(await page.fps(1)));
  await page.wait(1500);
  // the yoke: a little left and back, held
  await page.down(W * .5, H * .7); await page.move(W * .5 - 90, H * .7 + 120); await page.wait(900); await shot("yoke"); await page.wait(900); await shot("yoke2"); await page.up(W * .5 - 90, H * .7 + 120); await page.wait(1200); await shot("back1"); await page.wait(2500); await shot("back2");
  console.log(log.join("\n"));
};
