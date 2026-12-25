// The colours of the sky in late dusk, from the horizon upwards: ember, a breath of rose, blue green, deep blue. Linear light.
// Height in window heights, then red, green, blue.
const STOPS = [[0, 1.42, .22, .012], [.007, 1.04, .21, .032], [.018, .53, .138, .066], [.036, .186, .086, .095], [.062, .056, .062, .102], [.10, .0145, .039, .075], [.16, .0050, .018, .044], [.26, .0023, .0092, .0245]];

// A smooth curve through the logarithms of the stops: straight steps would show as bands.
export function dusk(e) {
  const n = STOPS.length, ln = (i, c) => Math.log(STOPS[i][c]), slope = (i, c) => i === n - 1 ? 0 : (ln(i + 1, c) - ln(Math.max(0, i - 1), c)) / (STOPS[i + 1][0] - STOPS[Math.max(0, i - 1)][0]);
  let k = 0; while (k < n - 2 && e > STOPS[k + 1][0]) k++;
  const h = STOPS[k + 1][0] - STOPS[k][0], t = Math.min(1, Math.max(0, (e - STOPS[k][0]) / h)), u = t * t * (3 - 2 * t);
  return [1, 2, 3].map(c => Math.exp(ln(k, c) * (1 - u) + ln(k + 1, c) * u + h * t * (1 - t) * ((1 - t) * slope(k, c) - t * slope(k + 1, c))));
}
