// Where things stand in the picture, for every window; the frame that carries the name ahead of the aircraft; and what the view needs
// to know for one picture.
import { write } from "./letters.js";
import { jet } from "./jet.js";
import { RATE } from "./fleet.js";
import { axes } from "./flight.js";
const RAD = Math.PI / 180, AHEAD = 1400, words = {}, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export function layout(W, H) {
  const tall = W / H < .8, low = H < 520, small = tall || low || W < 900, r = small ? 2 : 3;
  const L = { W, H, tall, low, fov: tall ? 60 : 42, hor: tall ? .545 : .55, y: tall ? .218 : low ? .23 : .205 };  // height of the horizon, from the bottom; of the name, from the top
  L.focal = H / 2 / Math.tan(L.fov / 2 * RAD);
  L.course = tall ? 261.5 : 250;                                                                      // a narrow window looks more towards the Sun
  L.start = tall ? [17185, -9037] : [17668, 29119];                                                              // where over the sea of cloud the flight begins: metres east and north
  L.star = tall ? [256.6, 25.2] : [246.5, 17.6];                                                        // where the evening star stands: degrees from north, and up
  L.foot = tall ? [.36, .17] : low ? [.42, .16] : [.32, .072];                                         // where the dusk behind the words begins, and where it is complete
  L.word = words[[tall, r]] ||= write(tall ? ["ALEX", "KAMINETZKY"] : ["ALEX KAMINETZKY"], tall ? 11 : small ? 9 : 14, r, { wide: tall ? 8 : undefined, left: tall });
  L.unit = small ? .135 : .17; L.dot = Math.min((tall ? .88 : .81) * W, tall ? 700 : 1e9) / L.word.w;    // metres, and pixels, from lamp to lamp
  // a lamp: how wide its light is and how wide its halo (canvas pixels), how bright, how quickly cloud swallows it. Never thinner than
  // half a pixel: smaller lights would twinkle with the pixels they fall on.
  L.lamp = P => [Math.max(.55, L.dot * P * (small ? .195 : .175)), Math.max(1.6, L.dot * P * .5), small ? 6.4 : 6, .05];
  L.scale = L.dot / L.focal * AHEAD / L.unit;                                                        // metres of the world for one of the drones'
  L.up = Math.atan(H * (1 - L.hor - L.y) / L.focal);                                                  // how high the name hangs over the horizon
  L.floor = height => -(height + AHEAD * Math.sin(L.up)) / (L.scale * Math.cos(L.up));                // the tops of the cloud, as the drones see them
  // the jet, when it is wanted: just under a third of the window high, or as the lamps allow
  L.jet = () => { const N = L.word.pts.length; let n = Math.min(H * .30 / L.dot, Math.sqrt(N / .25)) | 0, p = jet(n); while (p.length > N) p = jet(--n); return p.map(q => [q[0] * L.unit, q[1] * L.unit, q[2]]); };
  return L;
}

// The frame follows the aircraft like somebody flying ahead of it: a little late into the turn, and leaning only half as far. Whoever
// leads the fleet looks back: the name never leaves the window. Near the edge it is held softly, and where it does not fit (in a
// steep bank it lies across the window) the fleet pulls ahead until it does.
export function createFrame(F) {
  const R = { right: [1, 0, 0], up: [0, 0, 1], fw: [0, 1, 0], from: [0, 0, 0], ax: 0, ay: 0, far: 1 }, s = [[F.psi, 0, 2.1], [0, 0, 2.3], [0, 0, 1.8], [0, 0, 4], [1, 0, 2.2]];
  const r = [1, 0, 0], u = [0, 0, 1], f = [0, 1, 0], half = [0, 0]; let P = [0, 0];
  // the corners of the name as offsets in the window from the point straight ahead (x right, y up), d: how much wider than the name
  const box = (d = 0) => [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => {
    const x = a * (half[0] + d * R.far), y = b * (half[1] + d * R.far), p = [0, 1, 2].map(i => R.from[i] + R.right[i] * x + R.up[i] * y), z = Math.max(1, dot(p, F.fw)); return [dot(p, F.right) / z * P[0], dot(p, F.up) / z * P[0]];
  });
  const put = (X, Y) => { const d = [0, 1, 2].map(i => F.fw[i] + (F.right[i] * X + F.up[i] * Y) / P[0]), n = AHEAD * R.far / Math.hypot(...d); for (let i = 0; i < 3; i++) R.from[i] = d[i] * n; };
  const soft = (v, room) => room > 0 ? room * Math.tanh(v / room) : 0;
  R.corners = d => box(d);
  R.turn = a => { s[0][0] += a; };
  R.update = (F, L, dt) => {
    P = [L.focal]; half[0] = L.word.w * L.unit * L.scale / 2; half[1] = L.word.h * L.unit * L.scale / 2;
    const m = L.tall || L.low ? 13 : Math.min(40, L.W * .028), low = L.H * (1 - L.foot[1] - .06), need = s[4][3] || 1;
    const want = [F.psi + 1.5 * F.rate / 2.1, F.gamma, F.phi * .5, F.phi, need], acc = [0, 0, 0, 0, 0], n = Math.max(1, Math.ceil(dt / .017)), h = dt / n;
    s.forEach((q, i) => { for (let k = 0; k < n; k++) { acc[i] = q[2] * q[2] * (want[i] - q[0]) - 2 * q[2] * q[1]; q[1] += acc[i] * h; q[0] += q[1] * h; } });
    axes({ psi: s[0][0], theta: s[1][0] + L.up, phi: s[2][0] }, R.right, R.up, R.fw); axes({ psi: s[0][0], theta: s[1][0], phi: s[3][0] }, r, u, f);
    R.far = Math.max(1, s[4][0]);
    const at = [0, 1, 2].map(i => f[i] * Math.cos(L.up) + u[i] * Math.sin(L.up)), z = Math.max(.2, dot(at, F.fw)); let X = dot(at, F.right) / z * L.focal, Y = dot(at, F.up) / z * L.focal;
    const rest = L.H * (1 - L.hor - L.y); let fits = 1;
    for (let k = 0, soften = true; k < 4; k++) {
      put(X, Y); const c = box(), xs = c.map(p => p[0]), ys = c.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), w = x1 - x0, t = y1 - y0, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
      const hi = L.H * (1 - L.hor) - m - t / 2, lo = L.H * (1 - L.hor) - low + t / 2, home = Math.max(lo, Math.min(hi, rest)), room = Math.max(0, L.W / 2 - m - w / 2), dy = my - home;
      if (!k) { fits = Math.max(1, w * R.far / (L.W - 2 * m), t * R.far / (low - m)); if (fits > R.far) { R.far = fits; continue; } }
      X += (!soften ? Math.max(-room, Math.min(room, mx)) : soft(mx, room)) - mx;
      Y += (!soften ? Math.max(Math.min(lo, hi) - home, Math.min(hi - home, dy)) : dy > 0 ? soft(dy, hi - home) : -soft(-dy, home - lo)) - dy; soften = false;
    }
    put(X, Y); s[4][3] = fits;
    // what the drones feel of it
    const k = 1 / (L.scale * RATE * RATE); R.ax = (AHEAD * acc[0] + F.v * F.rate) * k; R.ay = (AHEAD * acc[1] + F.v * F.q) * k;
  };
  return R;
}

// Everything the view has to know for one picture. W and H: the canvas, P: its pixels for one of the page.
const lamps = {}, star = { data: new Float32Array([0, 0, 0, 1, .62, .74, 1, 1]), count: 1, axes: [1, 0, 0, 0, 1, 0, 0, 0, 1], from: [0, 0, 0] }, scene = { lamps: [lamps, star] };
export function compose(L, F, R, fleet, ember, P, W, H) {
  const el = L.star[1] * RAD, az = L.star[0] * RAD, far = 6e4, size = L.lamp(P);
  Object.assign(lamps, { count: fleet.write(L.scale), data: fleet.buffer, axes: [...R.right, ...R.up, ...R.fw], from: R.from, size: [size[0] / R.far, size[1] / R.far, size[2], size[3]], span: L.word.w * L.unit * L.scale, low: L.floor(F.z) * L.scale, ember, high: fleet.high });
  star.from = [Math.sin(az) * Math.cos(el) * far, Math.cos(az) * Math.cos(el) * far, Math.sin(el) * far]; star.size = [.62 * P, 1.7 * P, 2.1, .02];
  return Object.assign(scene, { x: F.x, y: F.y, z: F.z, home: F.start, right: F.right, up: F.up, fw: F.fw, focal: L.focal * P, ax: W / 2, ay: H * L.hor, foot: L.foot.map(v => v * H) });
}
