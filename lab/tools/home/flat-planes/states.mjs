// First frame, resize in the opening, hidden tab, keyboard, the finger at full size, dusk with lights.
export default async page => {
  await page.wait(60); await page.shot("s0"); await page.wait(900); await page.shot("s1"); await page.resize(1200, 800); await page.wait(400); await page.shot("s2-resized"); await page.resize(1440, 900); await page.wait(3000);
  await page.shot("s3-calm"); const a = await page.eval("PAGE.state"); await page.hide(); await page.wait(1500); const b = await page.eval("PAGE.state"); await page.show(); console.log("hidden for 1.5 s, clock went on", (b.time - a.time).toFixed(2), JSON.stringify(a));
  await page.key("Tab"); await page.wait(300); await page.shot("s4-focus"); await page.move(300, 820); await page.wait(200); await page.shot("s5-hover");
  await page.eval("PAGE.time = 112"); await page.wait(4000); await page.shot("s6-dusk"); console.log(JSON.stringify(await page.fps(3)));
  await page.eval("PAGE.time = 80"); await page.wait(4000); await page.shot("s7-red");
  await page.down(500, 450); await page.wait(300); await page.move(620, 440); await page.wait(900); await page.shot("s8-pressed"); await page.up(620, 440);
};
