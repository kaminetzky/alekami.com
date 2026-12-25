// Pictures without a browser: node still.mjs out.png width height steps time seconds-of-flight scale cut
import { load, still } from "./eye.mjs"; load("land", "net", "light", "flight", "view");
import { make, plan } from "./learn.mjs";
const out = process.argv[2], [W = 1440, H = 900, steps = 360, time = 0, fly = 8, scale = 1, ...cut] = process.argv.slice(3).map(Number), L = LAND.layout(W, H), net = make(L, +(process.env.SEED ?? 10));
for (let i = 0; i < steps; i++) net.step(...plan(i / 384));
const f = new FLIGHT.Flight(L.circles); for (let i = 0; i < fly * 120; i++) f.step(1 / 120);
console.log(out, "corners, shadow corners", still(net, L, time, { ...f, up: L.up }, out, { scale, cut: cut.length ? cut : null }).join(" "), "at", f.x.toFixed(0), f.y.toFixed(0));
