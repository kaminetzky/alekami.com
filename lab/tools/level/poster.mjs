// Stills of the best moments: node lab/tools/look.mjs level --script lab/tools/level/poster.mjs --out some/folder
// Works at any size (--phone, --landscape, --big). Saves first, breakout, replay-mid, replay-end, second.
export default async (page) => {
  const n = [];
  const shot = async (k) => { await page.shot(k); n.push(k); };
  await page.wait(1300);
  await page.eval(`level.seed(${process.env.SEED || 11})`);
  await page.wait(700); await shot("first");
  await page.eval("document.getElementById('say').hidden = true; 0");
  await page.eval("level.skip(12, 'true')");
  let i;
  for (let k = 0; k < 480; k++) { i = await page.eval("level.skip(1, 'felt')"); if (i.broke || i.state !== "fly") break; }
  await page.eval(`level.skip(${process.env.AFTER || 3}, 'felt')`);
  await page.wait(50); await shot("breakout");
  i = await page.eval("level.skip(30, 'felt')");
  console.log(`lost by ${i.why} after ${i.lost.toFixed(0)} s, bank at the end ${i.bank.toFixed(0)}, felt ${i.felt.toFixed(1)}`);
  await page.waitFor("level.state === 'replay'", 9000); await page.wait(1300);
  await page.eval("level.replayAt(0.72)"); await page.wait(900); await shot("replay-mid");
  await page.eval("level.replayAt(1)"); await page.wait(400); await shot("replay-end");
  await page.eval("document.getElementById('say').hidden = false; level.second()"); await page.wait(3300); await shot("second");
  await page.sheet(n, "poster");
};
