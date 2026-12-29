// The look of the picture. Light is linear, the film turns it into colour at the very end.
export const LOOK = {
  // The dusk above the ridge, as it should look on the finished picture: height (1 is 900 px), toward the sun, away from it.
  sky: [
    [0, "#f08c3a", "#a06c54"], [.02, "#ec984c", "#8f7264"], [.045, "#dba269", "#7a7a76"], [.08, "#b5a183", "#5d7a80"], [.125, "#7f978f", "#436f81"], [.18, "#4c7c8a", "#2d5f7b"],
    [.26, "#275c7c", "#1d4a70"], [.36, "#154165", "#12385f"], [.48, "#0c2b4f", "#0b264a"], [.64, "#071a38", "#071935"], [1, "#040c20", "#030b1e"],
  ],
  sun: -.02, spread: .50,
  haze: [.13, 1], hill: [.026, .034, .052], land: [.0010, .0015, .0022], water: [.0006, .0022, .0034],
  core: [1, .62, .275], skirt: [1, .52, .17], halo: [1, .44, .13], wide: [1, .46, .15], mirror: [1.15, .575, .215], glow: [.46, .08, .13], radius: [2.1, 7, 40], lamp: 1.95, width: .78, trail: 1,
  star: .9, starWidth: .66, count: 1300,
  slope: .014, micro: .004, windDir: .5, lens: 1.5,
  mid: .26, gamma: 1.2, corner: .55, grain: .013,
};

const toLight = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
// Light to film and back, for one channel. The curve is an S over the logarithm of the light: it never clips.
export const film = x => { const e = x ** LOOK.gamma; return e / (e + LOOK.mid ** LOOK.gamma); };
const unfilm = t => LOOK.mid * (t / (1 - t)) ** (1 / LOOK.gamma);
// A table of n heights times two (away from the sun, toward it), four floats each. Height is squeezed so that the horizon gets more room.
export const N = 128, squeeze = h => Math.sqrt(h);
export function dusk() {
  const out = new Float32Array(N * 2 * 4), S = LOOK.sky.map(([h, a, b]) => [squeeze(h), ...[b, a].map(c => [1, 3, 5].map(i => Math.log(unfilm(toLight(parseInt(c.slice(i, i + 2), 16) / 255)))))]);
  for (let row = 0; row < 2; row++) for (let i = 0; i < N; i++) {
    const h = i / (N - 1); let k = 1; while (k < S.length - 1 && S[k][0] < h) k++;
    // A smooth curve through the stops (Catmull and Rom, on the logarithm of the light).
    const at = j => S[Math.min(S.length - 1, Math.max(0, j))], [A, B, C, D] = [at(k - 2), at(k - 1), at(k), at(k + 1)], w = C[0] - B[0], t = Math.min(1, Math.max(0, (h - B[0]) / w));
    for (let c = 0; c < 3; c++) {
      const a = A[row + 1][c], b = B[row + 1][c], d = C[row + 1][c], e = D[row + 1][c], m0 = k > 1 ? (d - a) / (C[0] - A[0]) * w : d - b, m1 = k < S.length - 1 ? (e - b) / (D[0] - B[0]) * w : d - b;
      out[(row * N + i) * 4 + c] = Math.exp((2 * t ** 3 - 3 * t * t + 1) * b + (t ** 3 - 2 * t * t + t) * m0 + (3 * t * t - 2 * t ** 3) * d + (t ** 3 - t * t) * m1);
    }
    out[(row * N + i) * 4 + 3] = 1;
  }
  return out;
}
