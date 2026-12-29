// The lap in ordinary browser windows (with bars and tabs, so flatter than the screen): first frame, below the name, at its left end, along the top, calm.
export default async page => {
  for (const [w, h] of [[1440, 789], [1920, 970], [1512, 982]]) {
    await page.resize(w, h); await page.goto("/home/x-frame/"); await page.wait(150); await page.shot(`${w}-0`);
    for (const t of [1.5, 2.2, 2.8, 4]) { await page.waitFor(`pilot.mode === "lap" && pilot.t > ${t}`, 12000); await page.shot(`${w}-lap-${t}`); }
    if (w === 1440) { await page.waitFor("pilot.calm", 9000); await page.shot(`${w}-calm`); }
  }
};
