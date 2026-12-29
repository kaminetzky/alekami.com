// The opening, moment by moment: node lab/tools/look.mjs /home/flat-planes/ --script lab/tools/home/flat-planes/opening.mjs --wait 9 --out <folder>
export default async page => { const names = []; let t = 0;
  for (const s of [.15, .8, 1.4, 2, 2.6, 3.8, 5, 7, 10]) { await page.wait((s - t) * 1000 - 60); names.push("o" + s); await page.shot("o" + s); t = await page.eval("PAGE.time"); }
  await page.sheet(names, "opening"); console.log(await page.eval("JSON.stringify(PAGE.state)")); };
