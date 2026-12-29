// What must not break: grabbing in the first half second, a canvas that is lost, keys and buttons whose release never arrives, one point per pixel.
//   node lab/tools/look.mjs /home/attitude/ --script lab/tools/home/attitude/robust.mjs --wait 9
export default async page => {
  const now = () => page.eval("(() => { const n = ATTITUDE.now(); return { t: +n.t.toFixed(2), bank: +n.bank.toFixed(1), pitch: +n.pitch.toFixed(1), rate: +n.rate.toFixed(1), roll: n.roll, sharp: n.sharp } })()"), say = async w => console.log(w.padEnd(34), JSON.stringify(await now()));
  const W = page.width, H = page.height, key = (type, k, more = "") => page.eval(`dispatchEvent(new KeyboardEvent("${type}", { key: "${k}", bubbles: true, cancelable: true${more} }))`);
  const ink = () => page.eval(`(() => { const c = document.getElementById("picture"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] > 128; return +(n / (c.width * c.height)).toFixed(3) })()`);
  await page.wait(150); // Chrome drops what happens before the first picture
  await page.down(W * .4, H * .2); await page.move(W * .4 + 150, H * .2); await say("grabbed at once"); await page.wait(500); await say("held"); await page.up(W * .4 + 150, H * .2); await page.wait(4500); await say("let go, 4.5 s later");
  await key("keydown", "ArrowRight"); await page.wait(250); await key("keydown", "Alt"); await key("keyup", "ArrowRight", ", altKey: true"); await page.wait(3000); await say("right arrow let go under Alt, 3 s");
  await key("keydown", "ArrowLeft"); await page.wait(250); await key("keydown", "Meta"); await page.wait(3000); await say("left arrow held into Cmd, 3 s");
  await page.down(W * .5, H * .2); await page.wait(50); await page.eval(`document.getElementById("picture").dispatchEvent(new PointerEvent("pointermove", { pointerId: 1, pointerType: "mouse", buttons: 1, clientX: 900, clientY: 100 }))`); await page.wait(50);
  await page.eval(`document.getElementById("picture").dispatchEvent(new PointerEvent("pointermove", { pointerId: 1, pointerType: "mouse", buttons: 0, clientX: 1200, clientY: 100 }))`); await page.wait(1500); await say("mouse moved without its button"); console.log("held?", await page.eval("document.getElementById('picture').className")); await page.up(W * .5, H * .2);
  const a = await ink(); await page.eval(`(() => { const c = document.getElementById("picture"); c.width = c.width; c.dispatchEvent(new Event("contextrestored")); })()`); console.log("earth before the loss", a, "and after it", await ink());
  await page.hide(); await page.eval(`(() => { const c = document.getElementById("picture"); c.width = c.width; })()`); await page.wait(300); await page.show(); console.log("after sleep", await ink()); await page.wait(300); await page.shot("after"); await say("the end");
};
