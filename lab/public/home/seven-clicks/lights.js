// A pilot sets the runway lights from the air: 3 clicks of the microphone within 5 seconds for low, 5 for medium, 7 for high. They stay
// on for 15 minutes after the last click (FAA AIM 2-1-8). Every runway hangs on its own regulator, and they come in one after the
// other, so every click runs over the field from the place where it was made. Pure.

const AMPERES = [0, 4.8, 5.5, 6.6], HOT = 3000, STAY = 15 * 60, SPREAD = .34;

export function regulators(count) {
  const all = Array.from({ length: count }, () => ({ x: 0, y: 0, T: 300, step: 0, flash: -9, orders: [] })), data = new Float32Array(count * 2);
  let first = -Infinity, n = 0, step = 0, last = -Infinity, reach = 1;
  const spread = (t, x, y, tell) => { for (const r of all) tell(r, t + SPREAD * Math.min(1, Math.hypot(r.x - x, r.y - y) / reach)); };
  return {
    data,                                                          // for every runway: temperature of the filaments over 3000 K, strength of its flashers
    get step() { return step; }, get level() { return all.reduce((s, r) => s + (r.T / HOT) ** 8.1, 0) / all.length; },
    // seconds until they go out by themselves
    left(t) { return step ? STAY - (t - last) : 0; },
    // spots: the middle of every runway. It is another one when the phone is turned.
    place(spots) { spots.forEach(([x, y], i) => { all[i].x = x; all[i].y = y; }); reach = Math.max(1, ...all.map(a => Math.max(...all.map(b => Math.hypot(a.x - b.x, a.y - b.y))))); },
    // The flashers at the runway ends answer at once, wherever the picture is touched. A click also counts.
    flash(t, x = 0, y = 0) { spread(t, x, y, (r, due) => { r.next = due; }); },
    click(t, x = 0, y = 0) {
      // Five seconds after the first click, or a moment after a complete seven, the count begins anew: a single late click never turns anything down.
      if (t - first >= 5 || n >= 7 && t - last > 1.6) { first = t; n = 0; }
      n++; last = t; const to = n >= 7 ? 3 : n >= 5 ? 2 : n >= 3 ? 1 : step;
      if (to !== step) { step = to; spread(t, x, y, (r, due) => r.orders.push([due, to])); }
    },
    // A filament takes in what the current gives and loses heat with the fourth power of its temperature.
    run(t, dt) {
      if (step && t - last > STAY) { step = 0; spread(t, 0, 0, (r, due) => r.orders.push([due, 0])); }
      all.forEach((r, i) => {
        while (r.orders.length && r.orders[0][0] <= t) r.step = r.orders.shift()[1];
        if (r.next <= t) { r.flash = r.next; r.next = undefined; }
        const to = (HOT * (AMPERES[r.step] / 6.6) ** .764 / HOT) ** 4;
        for (let n = Math.ceil(dt / .002), h = dt / n; n--;) r.T = Math.max(300, r.T + (to - (r.T / HOT) ** 4) * HOT / .17 * h);
        data[2 * i] = r.T / HOT; data[2 * i + 1] = t < r.flash ? 0 : 14 * Math.exp((r.flash - t) / .075);
      });
    },
  };
}

// The airport beacon turns once in 4.6 seconds with a white and a green lens back to back: 26 flashes a minute.
export function beacon(t) {
  const turn = t / 4.6 % 1, off = Math.min(turn, 1 - turn), back = Math.abs(turn - .5);
  return { white: Math.exp(-((off / .024) ** 2)), green: Math.exp(-((back / .024) ** 2)) };
}
