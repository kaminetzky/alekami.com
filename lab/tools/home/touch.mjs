// What the gesture does: a slow drag, a hold, a flick and the seconds after it, first with the mouse on a laptop, then with a thumb on a phone.
export default async page => {
  const { width: w, height: h } = page, line = (x0, y0, x1, y1, n = 24) => Array.from({ length: n + 1 }, (_, i) => [w * (x0 + (x1 - x0) * i / n), h * (y0 + (y1 - y0) * i / n)]);
  await page.wait(12000); await page.shot("before");
  const p = line(.3, .55, .62, .42); await page.move(...p[0]); await page.down(...p[0]);
  for (const q of p.slice(0, 13)) { await page.move(...q); await page.wait(28); } await page.shot("drag-half");
  for (const q of p.slice(13)) { await page.move(...q); await page.wait(28); } await page.shot("drag-end");
  await page.wait(900); await page.shot("held"); await page.up(...p.at(-1)); await page.wait(350); await page.shot("let-go"); await page.wait(1600); await page.shot("after-2s"); await page.wait(3500); await page.shot("after-5s");
  await page.drag(line(.7, .4, .35, .6, 8), 130); await page.wait(250); await page.shot("flick"); await page.wait(1500); await page.shot("flick-2s"); await page.wait(4000); await page.shot("flick-6s");
};
