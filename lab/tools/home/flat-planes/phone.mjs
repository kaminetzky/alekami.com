// First frame, opening, circle, finger on a phone.
export default async page => {
  const names = [], shot = async n => { names.push(n); await page.shot(n); };
  for (const [ms, n] of [[80, "a1"], [700, "a2"], [900, "a3"], [2500, "a4"]]) { await page.wait(ms); await shot(n); }
  for (const t of [0, 1, 2, 3]) { await page.wait(5000); await shot("b" + t); }
  await page.sheet(names, "phone");
};
