// Slow computer, blocked fonts, no WebGL, reduced motion: run it with the flag in question. Pictures at the start, at 3 s and at the end.
export default async page => {
  const has = await page.eval("typeof SHEET !== 'undefined' && !!SHEET.now()");
  await page.shot("s0"); if (!has) { console.log("no picture, class", await page.eval("document.documentElement.className")); return; }
  await page.wait(2500); await page.shot("s1"); await page.wait(8000); await page.shot("s2");
  const [x, y] = await page.eval("(() => { const r = document.querySelector('a').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] })()"); await page.move(x, y); await page.key("Tab"); await page.key("Tab"); await page.wait(150); await page.shot("links");
  console.log(JSON.stringify(await page.eval("(() => { const n = SHEET.now(); return { t: n.clock, learnt: n.settled, lessons: n.lessons, scale: n.scale, running: n.running, slip: n.slip } })()"))); console.log("fps", JSON.stringify(await page.fps(2)));
};
