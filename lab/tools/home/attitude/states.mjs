// Everything that is not the plain opening: hover, focus, keys, a hidden tab, a resize in flight, a flick with the mouse and one with the thumb, and the page without scripts.
export default async page => {
  const now = () => page.eval("(() => { const n = ATTITUDE.now(); return { t: +n.t.toFixed(2), bank: +n.bank.toFixed(2), pitch: +n.pitch.toFixed(2), rate: +n.rate.toFixed(1), lessons: n.lessons } })()"), say = async w => console.log(w, JSON.stringify(await now()));
  const W = page.width, H = page.height;
  await page.waitFor("ATTITUDE.now().t > 1", 9000); await say("before the resize"); await page.resize(900, 700); await say("after the resize"); await page.wait(150); await page.shot("resized"); await page.resize(W, H); await say("back again");
  // hidden for two seconds: the airplane waits
  await page.hide(); await say("hidden"); await page.wait(2000); await say("still hidden"); await page.show(); await page.wait(300); await say("shown again");
  await page.waitFor("ATTITUDE.now().mark >= 24", 14000);
  const box = i => page.eval(`(() => { const r = document.querySelectorAll("a")[${i}].getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] })()`);
  const [x, y] = await box(0); await page.move(x, y); await page.wait(150); await page.shot("hover"); await page.move(W / 2, H * .3);
  await page.key("Tab"); await page.wait(100); await page.shot("focus1"); await page.key("Tab"); await page.wait(100); await page.shot("focus2"); console.log("focus is on", await page.eval("document.activeElement.textContent.trim()"));
  // keys: right for 0.7 s, then hands off
  await page.key("ArrowRight", 700); await say("after 0.7 s of right aileron"); await page.wait(2500); await say("2.5 s later");
  await page.key("ArrowDown", 700); await say("after 0.7 s of back stick"); await page.wait(2500); await say("2.5 s later");
  // a flick to the left with the mouse: 300 pixels in about a tenth of a second
  await page.drag([[W * .7, H * .75], [W * .6, H * .75], [W * .5, H * .75]], 60); const t0 = (await now()).t; await say("flick"); await page.wait(1600); await say("half way"); await page.shot("half");
  await page.waitFor("Math.abs(ATTITUDE.now().bank) < 1.5 && Math.abs(ATTITUDE.now().pitch) < 1.5 && Math.abs(ATTITUDE.now().rate) < 8", 9000); console.log("level again", ((await now()).t - t0).toFixed(2), "s after the flick");
  // the same with a thumb, to the right, on the upright phone
  await page.resize(390, 844); await page.wait(400); await page.swipe([[110, 500], [180, 500], [290, 498]], 60); const t1 = (await now()).t; await page.wait(900); await say("thumb, 0.9 s later"); await page.shot("thumb");
  await page.waitFor("Math.abs(ATTITUDE.now().bank) < 1.5 && Math.abs(ATTITUDE.now().pitch) < 1.5 && Math.abs(ATTITUDE.now().rate) < 8", 9000); console.log("level again", ((await now()).t - t1).toFixed(2), "s after the thumb");
  // without scripts: the heading and the two links as the browser finds them in the file
  await page.eval("(() => { document.documentElement.className = ''; document.querySelectorAll('a').forEach(a => { a.textContent = a.dataset.text; }); })()"); await page.wait(150); await page.shot("noscript-phone"); await page.resize(W, H); await page.wait(150); await page.shot("noscript");
};
