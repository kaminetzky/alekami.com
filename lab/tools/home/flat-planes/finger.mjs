// A finger presses the learned land flat and lets go. How flat does it get, and does every letter come back, how fast?   node finger.mjs tries width height
import { off, make, plan } from "./learn.mjs";
const [tries = 20, W = 1440, H = 900] = process.argv.slice(2).map(Number), L = LAND.layout(W, H), dice = Net.dice(5), first = make(L, 1), rate = +(process.env.RATE ?? .1), R = L.press;
for (let i = 0; i <= 360; i++) first.step(...plan(i / 360));
const w0 = first.w.slice(), log = [0, 1, 2, 3, 4, 5].map(() => []), press = [];
for (let t = 0; t < tries; t++) {
  const net = first; net.w = w0.slice(); net.c.fill(0); net.wrong.fill(0); net.steps = 0;
  let x = (.1 + .8 * dice()) * W, y = L.head + (L.foot - L.head) * dice(); const vx = (dice() - .5) * 6 * L.k, vy = (dice() - .5) * 2 * L.k;
  for (let i = 0; i < 150; i++) { net.step(rate, 1, [x, y, R]); x += vx; y += vy; }
  press.push(Math.min(...net.units.flatMap((u, k) => u.kind === "name" ? [net.planes(k).reduce((a, p) => Math.hypot(p[0], p[1]) < Math.hypot(a[0], a[1]) ? p : a)[2]] : [])));
  for (let i = 0; i <= 250; i++) { if (i % 50 === 0) log[i / 50].push(...off(net)); net.step(rate, i < 60 ? 1 : .4); }
}
const at = (a, q) => [...a].sort((x, y) => x - y)[Math.floor(q * (a.length - 1))].toFixed(1);
console.log("height under the finger: middle", at(press, .5), "worst", at(press, 1), " off after 0,50.. steps, 95/99/worst:", log.map(l => [.95, .99, 1].map(q => at(l, q)).join("/")).join("  "));
