// The page always throws the same dice, but every window size is another country. Does the land get finished in all of them?   node windows.mjs how-many
import { make, off, plan } from "./learn.mjs";
const dice = Net.dice(77), bad = [], n = +(process.argv[2] ?? 60); let worst = 0;
for (let i = 0; i < n; i++) { const tall = i % 2, W = Math.round(tall ? 320 + dice() * 500 : 640 + dice() * 1900), H = Math.round(tall ? W * (1.3 + dice()) : W * (.42 + dice() * .3)), L = LAND.layout(W, H, tall ? 0 : dice() * 50, dice() * 30), net = make(L, 10);
  for (let s = 0; s < 384; s++) net.step(...plan(s / 384)); const m = Math.max(...off(net)); if (m > 1.5) bad.push(`${W}x${H} ${m.toFixed(0)}`); else worst = Math.max(worst, m); }
console.log(n, "windows, worst corner of the good ones", worst.toFixed(2), "px, left for the spare weights:", bad.length, bad.join("  "));
