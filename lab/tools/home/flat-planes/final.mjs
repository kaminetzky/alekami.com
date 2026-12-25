// The finished pictures: the opening and the day on one sheet, the calm state after half a minute.
export default async page => {
  const names = [], shot = async n => { names.push(n); await page.shot(n); };
  for (const [ms, n] of [[40, "0.1 s"], [550, "0.7 s"], [500, "1.3 s"], [600, "2 s"], [1300, "3.4 s"]]) { await page.wait(ms); await shot(n); }
  console.log(JSON.stringify(await page.eval("PAGE.state"))); await page.wait(22000); await page.shot("calm"); names.push("calm");
  const W = page.width, H = page.height; await page.down(W * .42, H * .45); await page.wait(200); await page.move(W * .46, H * .45); await page.wait(900); await shot("finger"); await page.up(W * .46, H * .45); await page.wait(400); await shot("0.4 s later");
  for (const [t, n] of [[66, "1 min"], [84, "sunset"], [108, "dusk"], [148, "morning"]]) { await page.eval(`PAGE.time = ${t}`); await page.wait(2500); await shot(n); }
  await page.sheet(names, "moments");
};
