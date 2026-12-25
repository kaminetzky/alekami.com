// A slow computer: how far behind the clock does the opening get, how long do the lessons take, does it still end well?   node lab/tools/look.mjs /home/attitude/ --slow 4 --script lab/tools/home/attitude/slow.mjs --wait 9
export default async page => {
  const row = n => page.eval(`(() => { const n = ATTITUDE.now(); return "${n}: clock " + (performance.now() / 1000).toFixed(2) + " s, flight " + n.t.toFixed(2) + " s, bank " + n.bank.toFixed(1) + ", pitch " + n.pitch.toFixed(1) + ", lessons " + n.lessons + " in " + n.spent.toFixed(0) + " ms, sharp " + n.sharp + ", mark " + n.mark })()`);
  console.log(await row("start")); await page.shot("first");
  console.log("fps in the opening", JSON.stringify(await page.fps(1.5)));
  for (const t of [2.75, 3.6]) { await page.waitFor(`ATTITUDE.now().t >= ${t}`, 20000); console.log(await row("t" + t)); }
  await page.shot("arrived"); await page.waitFor("ATTITUDE.now().mark >= 24", 25000); console.log(await row("school over")); console.log("fps afterwards", JSON.stringify(await page.fps(2)));
  await page.shot("calm");
};
