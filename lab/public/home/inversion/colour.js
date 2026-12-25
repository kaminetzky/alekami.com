// Every minute of the evening, tuned by eye. f is 0 where the page opens, 1 when the last of the sun goes, then dusk.
//       f      top        middle     low        sun        its foot   name       sea        deep       path       sheen      links
const KEYS = [
  [0.00, "#DE5366", "#F2694B", "#F67C4E", "#FFE39A", "#FFA044", "#3B1638", "#57203F", "#481A39", "#FFA654", "#7E3249", "#FFD9A0"],
  [0.30, "#CB4A6B", "#EC5E50", "#F5724A", "#FFD487", "#FF9240", "#361436", "#521D40", "#421838", "#FF9A4C", "#7A2F4B", "#FFD49C"],
  [0.60, "#A8447A", "#DC5563", "#F06A50", "#FFBE6C", "#FF8038", "#301334", "#491B42", "#391638", "#FA8648", "#722C50", "#FFCE9A"],
  [0.85, "#7D4486", "#BE5478", "#E8695C", "#FFA356", "#FF6E33", "#2A1232", "#3E1A42", "#2F1537", "#EE7150", "#653054", "#FFC79C"],
  [1.00, "#61478C", "#A05682", "#DE7067", "#FF8F48", "#FF6430", "#261131", "#361A42", "#291437", "#D96A5E", "#5C3258", "#FBC2A0"],
  [1.28, "#474C82", "#7D5C8A", "#C87C7E", "#FF8F48", "#FF6430", "#1F1030", "#2C1B42", "#211437", "#A8647A", "#523560", "#F2BEA8"],
];
const NAMES = ["top", "mid", "low", "sun", "foot", "name", "sea", "deep", "path", "sheen", "link"];
const TABLE = KEYS.map(k => k.slice(1).map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255)));
// Straight lines between the moments, in the numbers of the screen, which is close to how an eye sees steps.
export function colours(f, out = {}) {
  let i = 0; while (i < KEYS.length - 2 && f > KEYS[i + 1][0]) i++;
  let t = Math.min(1, Math.max(0, (f - KEYS[i][0]) / (KEYS[i + 1][0] - KEYS[i][0]))); 
  NAMES.forEach((n, j) => { const a = TABLE[i][j], b = TABLE[i + 1][j], c = out[n] ||= [0, 0, 0]; for (let q = 0; q < 3; q++) c[q] = a[q] + (b[q] - a[q]) * t; });
  return out;
}
export const css = c => "#" + c.map(v => Math.round(v * 255).toString(16).padStart(2, "0")).join("");
export const DUSK = 1.28;
