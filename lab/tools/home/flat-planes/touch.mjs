// The finger at full size, and the opening in small steps.
export default async page => {
  const names = [], shot = async n => { names.push(n); await page.shot(n); }, W = page.width, H = page.height, tall = H > W;
  for (const n of ["0", "1", "2", "3", "4"]) { await page.wait(n === "0" ? 30 : 330); await shot(n); }
  await page.wait(2500); const y = tall ? H * .47 : H * .47;
  await page.down(W * .3, y); await page.wait(500); await shot("down"); for (let i = 1; i <= 10; i++) { await page.move(W * (.3 + i * .025), y); await page.wait(60); } await page.wait(250); await shot("dragged"); await page.up(W * .55, y);
  await page.wait(180); await shot("let go"); await page.wait(900); await shot("back"); console.log(JSON.stringify(await page.eval("PAGE.state")));
  await page.down(W * .8, H * .75); await page.wait(900); await shot("hill"); await page.up(W * .8, H * .75);
  await page.sheet(names, "touch");
};
