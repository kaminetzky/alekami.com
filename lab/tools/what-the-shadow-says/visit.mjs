// Behaviour test. Run: node lab/tools/look.mjs what-the-shadow-says --script lab/tools/what-the-shadow-says/visit.mjs
export default async page => {
  let bad = 0;
  const ok = (name, v, extra = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', name, extra); };
  const st = () => page.eval('(()=>{const s=shadow.state;return {mode:s.mode,index:s.index,locked:s.locked,error:s.error,awake:s.awake,tilt:s.tilt,n:s.n,missing:s.missing,raw:s.raw,light:s.light,quality:s.quality,flying:s.flying}})()');
  await page.wait(3300);
  ok('first piece reads itself out', (await st()).locked);
  // keyboard only
  await page.eval(`document.getElementById('table').focus()`);
  await page.eval('shadow.go(3)'); await page.wait(1800);
  for (let i = 0; i < 160; i++) { const s = await st(); if (s.locked) break; const dx = s.light[0] - s.raw[0], dy = s.light[1] - s.raw[1]; await page.key(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : (dy > 0 ? 'ArrowUp' : 'ArrowDown')); await page.wait(25); }
  await page.wait(500);
  ok('arrow keys can find the answer', (await st()).locked);
  ok('found is announced', (await page.eval(`document.getElementById('live').textContent`)) === 'The shadow says: WE HAVE MET TWICE');
  await page.wait(1500);
  ok('asleep when nothing moves', !(await st()).awake);
  await page.key('ArrowLeft'); await page.wait(500); ok('one more key press leaves the lock', !(await st()).locked);
  await page.key('s'); await page.wait(2200); ok('s looks from the side', (await st()).tilt > 1);
  await page.shot('visit_side');
  await page.resize(900, 700); await page.wait(1800); ok('resize keeps the piece', (await st()).index === 3);
  await page.shot('visit_resized');
  await page.resize(1440, 900); await page.wait(1500);
  await page.key('s'); await page.wait(3200); ok('and back', (await st()).tilt === 0);
  await page.eval('shadow.go(5)'); await page.wait(200); await page.hide(); await page.wait(400);
  ok('stops when hidden', !(await st()).awake); await page.show(); await page.wait(4500); ok('finishes after', !(await st()).flying && !(await st()).awake);
  // text from outside is only ever glyphs
  await page.eval(`document.getElementById('say').focus()`); await page.type('<b>Olá</b> café <3 x'); await page.wait(1200);
  ok('markup is dropped', (await page.eval(`document.getElementById('say').value`)).search(/[<>]/) < 0, await page.eval(`document.getElementById('say').value`));
  await page.eval(`(()=>{const a=document.getElementById('say');a.value='I';a.dispatchEvent(new Event('input'));const b=document.getElementById('mean');b.value='WWWWWWWWWWWWWWWWWWWWWWWW';b.dispatchEvent(new Event('input'))})()`);
  await page.wait(1500); const t = await st(); ok('impossible pair cannot be sent', (await page.eval(`document.getElementById('send').disabled`)) === (t.missing > 0), 'missing ' + t.missing);
  await page.shot('visit_short');
  console.log(bad ? bad + ' failed' : 'all passed');
};
