// Reduced motion, then the plain page without JavaScript (its styles only), then a keyboard.
export default async page => {
  await page.wait(500); await page.shot("still"); const a = await page.eval("pilot.clock"); await page.wait(1000); console.log("steps while still", await page.eval("pilot.clock") - a, "learned", await page.eval("!!window.learned"));
  await page.key("Tab"); await page.wait(200); await page.shot("focus"); console.log(await page.eval("document.activeElement.textContent"));
  await page.eval("document.documentElement.className='';document.querySelectorAll('a svg').forEach(s=>s.remove());document.activeElement.blur()"); await page.wait(200); await page.shot("plain"); await page.resize(390, 844); await page.wait(300); await page.shot("plain-phone");
};
