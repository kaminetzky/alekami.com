// The opening without a browser, with the page's own network: node begin.mjs out.png W H left dpr crop(x,y,w,h or -) seconds...      One picture, moments below each other. SWAP as in still.mjs.
import { load, render, save } from "./eye.mjs"; load("land", "light", "view", "net", "school");
const [out, W, H, left, dpr, box, ...times] = process.argv.slice(2).map((v, i) => i && i !== 5 ? +v : v), L = LAND.layout(W, H, left), S = new SCHOOL.School(L), lamps = L.letters.map((_, i) => i < 4 ? 1 : 0), smooth = t => (t = Math.max(0, Math.min(1, t)), t * t * (3 - 2 * t));
const still = [VIEW.plain(LAND.PLAIN), ...LAND.country(L)], part = box === "-" ? [0, 0, W, H] : box.split(",").map(Number), [w, h] = part.slice(2).map(v => Math.round(v * dpr)), GAP = 6, all = { w, h: (h + GAP) * times.length, data: new Float32Array(w * 3 * (h + GAP) * times.length).fill(1) };
let time = 0; const dt = SCHOOL.STEP;
times.forEach((t, n) => { while (time < t) { S.step(); time += dt; L.letters.forEach((_, i) => { const up = S.net.height(i) > LAND.shade(L.first, L.middle[i]); lamps[i] = Math.max(0, Math.min(1, lamps[i] + (up ? dt / .45 : -dt / .16))); }); }
  const away = (1 - Math.min(1, t / 6)) ** 3, cam = away ? LAND.camera(L.W, L.H, L.f, L.dist, L.pitch + L.glide[1] * away, L.glide[0] * away) : L.cam;
  const p = render(L, cam, VIEW.sweep([...still.map(u => VIEW.solid(u, u.planes, L.cam)), ...S.net.units.map((u, k) => VIEW.solid(u, S.net.planes(k), cam))], cam), lamps.map(smooth), L.first, { ss: 2, dpr, box: part }); all.data.set(p.data, n * (h + GAP) * w * 3); });
save(out, all); while (S.done < SCHOOL.ALL) S.step(); console.log(out.split("/").pop(), "rescue", S.rescue, "worst corner at the end", Math.max(...S.net.units.map((_, k) => S.net.off(k))).toFixed(2), "px");
