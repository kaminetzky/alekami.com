// The opening, the calm, the finger, the day.
export default async page => {
  const names = [], shot = async n => { names.push(n); await page.shot(n); };
  for (const [ms, n] of [[120, "o1"], [500, "o2"], [500, "o3"], [600, "o4"], [900, "o5"], [1500, "o6"]]) { await page.wait(ms); await shot(n); }
  await page.sheet(names, "opening"); console.log(JSON.stringify(await page.eval("PAGE.state")));
  await page.fps(3);
  const W = page.width, H = page.height; names.length = 0;
  await page.down(W * .5, H * .5); await page.wait(200); await page.move(W * .55, H * .5); await page.wait(700); await shot("p1"); await page.move(W * .7, H * .48); await page.wait(500); await shot("p2"); await page.up(W * .7, H * .48);
  await page.wait(300); await shot("p3"); await page.wait(500); await shot("p4"); await page.wait(1600); await shot("p5"); console.log(JSON.stringify(await page.eval("PAGE.state")));
  for (const t of [60, 86, 112, 150, 230]) { await page.eval(`PAGE.time = ${t}`); await page.wait(700); await shot("t" + t); }
  await page.sheet(names, "later");
};
