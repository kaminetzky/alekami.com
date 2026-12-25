// Where things stand in the picture, for every window; and the frame that carries the name ahead of the aircraft.
import { write } from "./letters.js";
import { jet } from "./jet.js";
import { RATE } from "./fleet.js";
import { axes } from "./flight.js";
const RAD = Math.PI / 180, AHEAD = 1400, words = {};

export function layout(W, H) {
  const tall = W / H < .8, low = H < 520, small = tall || low || W < 900, r = small ? 2 : 3;
  const L = { W, H, tall, low, fov: tall ? 60 : 42, hor: tall ? .545 : .55, y: tall ? .265 : low ? .23 : .232 };  // height of the horizon, from the bottom; of the name, from the top
  L.focal = H / 2 / Math.tan(L.fov / 2 * RAD);
  L.course = tall ? 261.5 : 250;                                                                      // a narrow window looks more towards the Sun
  L.star = tall ? [257, 24] : [261.5, 15.4];                                                          // where the evening star stands: degrees from north, and up
  L.foot = tall ? [.40, .19] : low ? [.42, .16] : [.32, .075];                                          // where the dark behind the words begins, and where it is complete
  L.word = words[[tall, r]] ||= write(tall ? ["ALEX", "KAMINETZKY"] : ["ALEX KAMINETZKY"], small ? 9 : 14, r, { left: tall });
  L.unit = small ? .135 : .17; L.dot = Math.min((tall ? .88 : .81) * W, tall ? 700 : 1e9) / L.word.w;    // metres, and pixels, from lamp to lamp
  // a lamp: how wide its light is and how wide its halo (canvas pixels), how bright, how quickly cloud swallows it. Never thinner than
  // half a pixel: smaller lights would twinkle with the pixels they fall on.
  L.lamp = P => [Math.max(.55, L.dot * P * .152), Math.max(1.6, L.dot * P * .5), 7, .05];
  L.scale = L.dot / L.focal * AHEAD / L.unit;                                                        // metres of the world for one of the drones'
  L.up = Math.atan(H * (1 - L.hor - L.y) / L.focal);                                                  // how high the name hangs over the horizon
  L.floor = height => -(height + AHEAD * Math.sin(L.up)) / (L.scale * Math.cos(L.up));                // the tops of the cloud, as the drones see them
  // the jet, when it is wanted: just under a third of the window high, or as the lamps allow
  L.jet = () => { const N = L.word.pts.length; let n = Math.min(H * .30 / L.dot, Math.sqrt(N / .25)) | 0, p = jet(n); while (p.length > N) p = jet(--n); return p.map(q => [q[0] * L.unit, q[1] * L.unit, q[2]]); };
  return L;
}

// The frame follows the aircraft like somebody flying ahead of it: a little late, and only half as far into the bank.
export function createFrame(F) {
  const R = { right: [1, 0, 0], up: [0, 0, 1], fw: [0, 1, 0], from: [0, 0, 0], ax: 0, ay: 0 }, s = [[F.psi, 0, 2.1], [0, 0, 2.3], [0, 0, 1.8]];
  R.update = (F, L, dt) => {
    const want = [F.psi, F.gamma, F.phi * .5], acc = [0, 0, 0], n = Math.max(1, Math.ceil(dt / .017)), h = dt / n;
    s.forEach((q, i) => { for (let k = 0; k < n; k++) { acc[i] = q[2] * q[2] * (want[i] - q[0]) - 2 * q[2] * q[1]; q[1] += acc[i] * h; q[0] += q[1] * h; } });
    axes({ psi: s[0][0], theta: s[1][0] + L.up, phi: s[2][0] }, R.right, R.up, R.fw);
    for (let i = 0; i < 3; i++) R.from[i] = R.fw[i] * AHEAD;
    // what the drones feel of it
    const k = 1 / (L.scale * RATE * RATE); R.ax = (AHEAD * acc[0] + F.v * F.rate) * k; R.ay = (AHEAD * acc[1] + F.v * F.q) * k;
  };
  return R;
}
