// The upright phone: opening, calm, a pull with the thumb, then the phone on its side with a notch, and hiding the tab.
export default async page => {
  const names = [], shot = async n => { await page.shot(n); names.push(n); };
  for (const t of [.05, 1, 1.8]) { await page.waitFor(`SHEET.now().clock >= ${t}`, 9000); await shot("p" + t); }
  await page.waitFor("SHEET.now().clock >= 7", 12000); await shot("pcalm");
  const moves = []; for (let i = 0; i <= 8; i++) moves.push([120 + i * 22, 600 - i * 3]);
  const pull = page.swipe(moves, 900); await page.wait(520); await shot("ppull"); await pull; await page.wait(700); await shot("pback");
  await page.hide(); const a = await page.eval("SHEET.now().clock"); await page.wait(700); const b = await page.eval("SHEET.now().clock"); await page.show(); await page.wait(400); console.log("clock while hidden", a, b, "after", await page.eval("SHEET.now().clock"));
  await page.resize(844, 390); await page.wait(500); await page.shot("side"); console.log("fps", JSON.stringify(await page.fps(1)));
  await page.sheet(names, "sheet");
};
