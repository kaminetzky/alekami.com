// Is the flying right? Radius over the ground, bank, wings level over the line.
import { load } from "./eye.mjs"; load("flight");
for (const n of [3, 2, 1]) {
  const f = new FLIGHT.Flight(n), dt = 1 / 120, deg = 180 / Math.PI; let worst = 0, most = 0, least = 99, y = 0, out = [], path = [], span = [1e9, -1e9, 1e9, -1e9];
  for (let i = 0; i < 120 * 300; i++) { f.step(dt); const e = Math.abs(Math.hypot(f.x - f.center(f.on), f.y) - FLIGHT.RADIUS), b = Math.abs(f.bank) * deg; if (i > 1200) worst = Math.max(worst, e); most = Math.max(most, b); if (f.away && Math.abs(f.y) > 30) least = Math.min(least, b);
    span = [Math.min(span[0], f.x), Math.max(span[1], f.x), Math.min(span[2], f.y), Math.max(span[3], f.y)];
    if (y * f.y < 0) out.push(`${(i * dt).toFixed(0)}s x${f.x.toFixed(0)} ${(f.bank * deg).toFixed(0)}`); y = f.y; }
  console.log(n, "off the circle by at most", worst.toFixed(1), "m  bank", least.toFixed(0), "to", most.toFixed(0), " box", span.map(v => v.toFixed(0)).join(" "), "\n  crossings:", out.slice(0, 14).join("  "));
}
