// A flight in a link: outline, clip, throw, and the numbers from the tunnel, so that it replays exactly.
//   [version, closed, clip x, clip y, speed, angle hi, angle lo, outline 128, table 180]

import { WORLD } from "./flight.js";

const HEAD = 7, LEN = HEAD + 128 + 180;

// The throw itself is rounded before it is flown, so that both ends fly the same one.
export function tidyThrow(speed, angle) {
  const s = Math.max(1, Math.min(255, Math.round(speed / WORLD.max * 255)));
  const a = Math.max(0, Math.min(65535, Math.round((angle + 3.2) * 10000)));
  return { speed: s / 255 * WORLD.max, angle: a / 10000 - 3.2, s, a };
}
export function tidyClip(c) {
  return c.map((v) => Math.max(-127, Math.min(127, Math.round(v * 254))) / 254);
}

export function encode(shape, clip, thr, table) {
  const b = new Uint8Array(LEN), t = tidyThrow(thr.speed, thr.angle);
  b.set([1, shape.closed ? 1 : 0, Math.round(clip[0] * 254) & 255, Math.round(clip[1] * 254) & 255, t.s, t.a >> 8, t.a & 255]);
  b.set(new Uint8Array(shape.pts.buffer, shape.pts.byteOffset, 128), HEAD);
  b.set(table, HEAD + 128);
  let s = "";
  for (const v of b) s += String.fromCharCode(v);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decode(text) {
  try {
    const s = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
    if (s.length !== LEN || s.charCodeAt(0) !== 1) return null;
    const b = Uint8Array.from(s, (c) => c.charCodeAt(0));
    const i8 = (v) => (v << 24) >> 24;
    return {
      closed: b[1] === 1,
      clip: [i8(b[2]) / 254, i8(b[3]) / 254],
      ...tidyThrow(b[4] / 255 * WORLD.max, ((b[5] << 8) | b[6]) / 10000 - 3.2),
      pts: Int8Array.from(b.subarray(HEAD, HEAD + 128)),
      table: b.slice(HEAD + 128),
    };
  } catch { return null; }
}
