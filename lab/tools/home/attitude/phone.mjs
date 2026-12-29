// The opening on a phone, a flick with the thumb, the turn that comes by itself.   node lab/tools/look.mjs /home/attitude/ --phone (or --landscape) --script lab/tools/home/attitude/phone.mjs --wait 9
export default async page => {
  const log = [], at = async t => page.waitFor(`ATTITUDE.now().t >= ${t}`, 9000), W = page.width, H = page.height, names = [];
  const shot = async n => { await page.shot(n); const a = await page.eval("(() => { const n = ATTITUDE.now(); return [n.t, n.bank, n.pitch, n.rate, n.lessons] })()"); log.push(n + ": " + a.map(v => +(+v).toFixed(2)).join(" ")); names.push(n); };
  for (const t of [0, .7, 1.4, 2.1, 2.7, 3.2, 4]) { await at(t); await shot("t" + t); }
  await page.sheet(names, "opening"); names.length = 0;
  await page.waitFor("ATTITUDE.now().t > 14.6 && !ATTITUDE.now().roll", 20000); await shot("calm");
  await page.swipe([[W * .3, H * .6], [W * .45, H * .6], [W * .7, H * .595]], 60); for (let i = 0; i < 9; i++) { await shot("r" + i); await page.wait(260); } await page.sheet(names, "roll");
  await page.wait(500); console.log("fps", JSON.stringify(await page.fps(1)));
  await page.waitFor("Math.abs(ATTITUDE.now().bank) > 14.6 && ATTITUDE.now().t > 24", 26000); await page.wait(700); await shot("turn");
  console.log(log.join("\n"), JSON.stringify(await page.eval("(() => { const n = ATTITUDE.now(); return [n.spent, n.mark, n.sharp] })()")));
};
