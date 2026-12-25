// The phone, with a finger: opening, a guided flight, a throw, turning the phone while it flies, hiding the page.
export default async page => {
  const names = [], shot = async n => { await page.shot(n); names.push(n); }; let t = 0;
  for (const s of [.2, 2.2, 6.3, 8, 10, 14.5]) { await page.wait((s - t) * 1000); t = s; await shot("p" + String(s).replace(".", "_")); }
  await page.swipe([[100, 600], [100, 600], [300, 520], [300, 820]], 2600); await shot("near-links"); await page.wait(900); await shot("back");
  await page.resize(844, 390); await page.wait(500); await shot("turned"); await page.wait(3000); await shot("turned-calm"); await page.resize(390, 844); await page.wait(400); await shot("upright");
  await page.hide(); const a = await page.eval("pilot.clock"); await page.wait(800); const b = await page.eval("pilot.clock"); await page.show(); await page.wait(500); console.log("while hidden", b - a, "after", await page.eval("pilot.clock") - b);
  await page.sheet(names, "phone"); console.log(await page.eval("JSON.stringify({m:pilot.mode,s:[...pilot.d.s.slice(0,3)],px:[document.querySelector('canvas').width,innerWidth],learned:learned.ms,over:document.documentElement.scrollHeight-innerHeight})"));
};
