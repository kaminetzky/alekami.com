// A pilot sets the runway lights from the air: 3 clicks of the microphone within 5 seconds for low, 5 for medium, 7 for high. They stay
// up for 15 minutes after the last click and then fall back to the glow they are left on with overnight (FAA AIM 2-1-8, table 2-1-3).
// The regulators come in one after the other, so every click runs over the field from the place where it was made. Pure.

const AMPERES = [4.15, 4.8, 5.5, 6.6], HOT = 3000, STAY = 15 * 60, SPREAD = .62, N = 24;
const kelvin = a => (a / 6.6) ** .764;
// The colour of a glowing body against the same lamp at full current, brightest channel at 1. While the lamps are low they look like embers.
const tint = t => { const f = l => (Math.exp(l / HOT) - 1) / (Math.exp(l / Math.max(t * HOT, 900)) - 1), r = f(23590), g = f(26160), b = f(30940); return [1, g / r, b / r]; };

// data: for N places between the click (0) and the far end of the airport (1), what the lamps there give: red, green, blue.
export function regulators() {
  const all = Array.from({ length: N }, () => ({ T: kelvin(AMPERES[0]), step: 0, orders: [] })), data = new Float32Array(N * 3), from = [0, 0];
  let first = -Infinity, n = 0, step = 0, last = -Infinity;
  const settled = () => all.every(r => !r.orders.length && Math.abs(r.T - all[0].T) < .004);
  const fill = () => all.forEach((r, i) => { const l = r.T ** 8.1, c = tint(r.T); for (let k = 0; k < 3; k++) data[3 * i + k] = l * c[k]; }); fill();
  // While one change is still on its way over the field, the next one follows it from the same place.
  const order = (t, x, y, to) => { if (settled()) { from[0] = x; from[1] = y; } all.forEach((r, i) => r.orders.push([t + SPREAD * i / (N - 1), to])); };
  return {
    data, from, N,
    get step() { return step; }, get level() { return all.reduce((s, r) => s + r.T ** 8.1, 0) / N; }, get still() { return settled() && Math.abs(all[0].T - kelvin(AMPERES[step])) < .002; },
    // seconds until they go down by themselves
    left(t) { return step ? STAY - (t - last) : 0; },
    // Returns the number of this click in its series.
    click(t, x = 0, y = 0) {
      // Five seconds after the first click, or a moment after a complete seven, the count begins anew: a single late click never turns anything down.
      if (t - first >= 5 || n >= 7 && t - last > 1.6) { first = t; n = 0; }
      n++; last = t; const to = n >= 7 ? 3 : n >= 5 ? 2 : n >= 3 ? 1 : step; if (to !== step) { step = to; order(t, x, y, to); } return n;
    },
    // A filament takes in what the current gives and loses heat with the fourth power of its temperature.
    run(t, dt) {
      if (step && t - last > STAY) { step = 0; order(t, 0, 0, 0); }
      for (const r of all) { while (r.orders.length && r.orders[0][0] <= t) r.step = r.orders.shift()[1]; const to = kelvin(AMPERES[r.step]) ** 4; for (let n = Math.ceil(dt / .004), h = dt / n; n--;) r.T += (to - r.T ** 4) / .17 * h; }
      fill();
    },
  };
}

// The airport beacon turns once in 4.6 seconds with a white and a green lens back to back: 26 flashes a minute.
export function beacon(t) {
  const turn = t / 4.6 % 1, off = Math.min(turn, 1 - turn), back = Math.abs(turn - .5);
  return { white: Math.exp(-((off / .024) ** 2)), green: Math.exp(-((back / .024) ** 2)) };
}
