// Prints any moment of the page without a browser, from the page's own code.
//   node still.cjs out.png 1440x900[x2] [seconds of the opening, or end] [seed] [column in doubt, 0 to 14] [its share]
const { load, print, play } = require("./page.cjs"), [file, size, when = "end", seed = 7, column, share = .36] = process.argv.slice(2);
if (!size) { console.log("usage: node still.cjs out.png 1440x900[x2] [seconds|end] [seed] [column] [share]"); process.exit(1); }
const P = load(), [w, h, px = 1] = size.split("x").map(Number); let shown;
const { model } = play(P, +seed, (t, z) => { if (!shown && t >= +when) shown = Float32Array.from(z); });
print(P, file, w, h, px, shown || model.logits, { still: !shown, keep: column ? { [column]: +share } : {} });
