// The opening and the roll after the exam, moment by moment.   node lab/tools/look.mjs /home/attitude/ [--phone] --script lab/tools/home/attitude/roll.mjs --wait 9
export default async page => {
  const log = [], now = () => page.eval("(() => { const n = ATTITUDE.now(); return [n.t, n.bank, n.pitch, n.rate, n.lessons, n.mark, n.spent, n.calm].map(v => +v.toFixed(2)) })()");
  const row = async (times, sheet) => { const names = []; for (const t of times) { await page.waitFor(`ATTITUDE.now().t >= ${t}`, 20000); const n = `${t.toFixed(1)}s`; await page.shot(n); names.push(n); log.push(n + ": " + (await now()).join(" ")); } await page.sheet(names, sheet); };
  await row([-.4, .6, 1.2, 1.7, 2.3, 3.1, 3.5, 4.3], "opening"); await row([7.4, 7.9, 8.4, 9, 9.5, 10, 10.5, 11, 11.5, 12, 12.6, 14], "roll"); await row([21], "turn");
  console.log(log.join("\n"));
};
