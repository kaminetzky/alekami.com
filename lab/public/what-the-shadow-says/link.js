// A pair of sentences as a short string for the address bar. Lightly scrambled, so the
// link does not give the second sentence away. Decoding accepts known glyphs only.
import { clean, MAX_CHARS } from './font.js';

const CODE = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,:!?\'-+/&\u00d1\u00a1\u00bf\u2665|';
const DIGIT = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

export function encode(a, b) {
  const s = clean(a).trim() + '|' + clean(b).trim();
  let sum = 0;
  for (const c of s) sum = (sum * 7 + CODE.indexOf(c) + 1) % 4096;
  let k = sum & 63, out = DIGIT[k] + DIGIT[sum >> 6];
  for (const c of s) { k = (CODE.indexOf(c) + k * 5 + 23) & 63; out += DIGIT[k]; }
  return out;
}

export function decode(t) {
  if (typeof t !== 'string' || t.length < 5 || t.length > MAX_CHARS * 2 + 3) return null;
  const d = Array.from(t, c => DIGIT.indexOf(c));
  if (d.includes(-1)) return null;
  let k = d[0], s = '', sum = 0;
  for (let i = 2; i < d.length; i++) {
    const c = (((d[i] - k * 5 - 23) % 64) + 64) % 64;
    if (c >= CODE.length) return null;
    s += CODE[c]; k = d[i]; sum = (sum * 7 + c + 1) % 4096;
  }
  if ((sum & 63) !== d[0] || sum >> 6 !== d[1]) return null;
  const p = s.split('|');
  if (p.length !== 2) return null;
  const a = clean(p[0]).trim(), b = clean(p[1]).trim();
  return a && b ? [a, b] : null;
}
