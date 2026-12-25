// The opening, the calm and one hard pull at the yoke. Times are those of the page's own clock.
export default async page => {
  const W = page.width, H = page.height, say = async w => console.log(w, JSON.stringify(await page.eval("(() => { const n = SHEET.now(); return { t: +n.clock.toFixed(2), learnt: +n.settled.toFixed(2), lessons: n.lessons, slip: n.slip, bank: +n.bank.toFixed(1), psi: +n.psi.toFixed(1), v: n.v | 0 } })()")));
  const names = [];
  for (const t of [.05, .7, 1.3, 1.9, 2.5, 3.2]) { await page.waitFor(`SHEET.now().clock >= ${t}`, 9000); await page.shot("o" + t); names.push("o" + t); await say("opening"); }
  await page.waitFor("SHEET.now().clock >= 9", 12000); await page.shot("calm"); names.push("calm"); await say("calm");
  console.log("fps calm", JSON.stringify(await page.fps(2)));
  await page.down(W * .5, H * .7); for (let i = 1; i <= 6; i++) { await page.move(W * .5 + i * Math.min(W, H) * .06, H * .7 + i * 6); await page.wait(30); }
  await page.shot("roll1"); names.push("roll1"); await say("roll"); await page.wait(250); await page.shot("roll2"); names.push("roll2"); await page.wait(1500); await page.shot("held"); names.push("held"); await say("held");
  await page.up(W * .8, H * .7); await page.wait(350); await page.shot("back1"); names.push("back1"); await page.wait(1500); await page.shot("back2"); names.push("back2"); await say("back");
  await page.sheet(names, "sheet");
};
