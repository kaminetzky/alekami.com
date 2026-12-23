// The network. One hidden layer, written out by hand: forward, backward, Adam.
// The hidden units compete (a softmax over them), so each one ends up holding a few places
// in the letter. That is why losing one costs a phrase, and why its neighbours fill the gap
// with a word that belongs somewhere else.
// Used by the worker in the page and, unchanged, by the tests in lab/tools/read-it-to-me-again.
//
// It sees where it is on the page (sines of the position) and the words it wrote last
// (fixed random vectors), and answers with a probability for every word it has ever seen.
// There is no bias on the output, so everything it knows passes through the hidden
// units: take them all away and every word is equally likely.

export const LETTER = `Dear Ana,
I went to the lake today. The water was cold and I went in anyway, because you would have gone in. The blue boat is still there. Nobody has painted it. I sat on our wall and ate my lunch, and I gave the crusts to the ducks, because you would have given the crusts to the ducks. Then it rained and I stayed, because you would have stayed.
I talked to you all the way home. I put the kettle on. I put out two cups. I always put out two cups.
Goodnight, Ana.
Your Tomas`;

export const BREAK = "\n";
const KEEP = /^(I|Ana|Tomas)\b/;

// Words carry their own punctuation. Capitals at the start of a sentence are a habit
// of the hand and not something to remember, so tokens are kept in lower case.
export function tokenize(text) {
  const out = [];
  for (const line of text.split("\n")) {
    if (out.length) out.push(BREAK);
    for (const w of line.split(" ")) out.push(KEEP.test(w) ? w : w.toLowerCase());
  }
  return out;
}

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gauss(r) {
  return Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
}

// Every number here was chosen by tools/read-it-to-me-again/decline.mjs: with these, the letter
// is learned in about 450 passes and is lost slowly and in real words.
export const SIZE = {
  hidden: 144, // the dots
  position: 48, // sines and cosines that say where on the page it is
  shortest: 3, // the finest of them, in words
  context: 2, // how many of its own last words it looks back at
  embed: 24,
  place: 2.5, // how much it trusts the place
  words: 0.25, // and how much the words before
  rest: 2, // a word cannot come back sooner than this
  lr: 0.01,
  limit: [0.12, 0.5, 8], // no connection can grow past this
};

export class Net {
  constructor(seed = 1, opts = {}) {
    const o = (this.o = { ...SIZE, ...opts });
    const r = rng(seed);
    this.tokens = o.tokens || tokenize(LETTER);
    this.vocab = [...new Set(this.tokens)];
    const id = new Map(this.vocab.map((w, i) => [w, i]));
    this.y = Int32Array.from(this.tokens, (w) => id.get(w));
    this.T = this.y.length;
    this.V = this.vocab.length;
    this.H = o.hidden;
    this.P = o.position;
    this.C = o.context;
    this.E = o.embed;
    this.D = this.P + this.C * this.E;
    const { T, V, H, D, P, C, E } = this;

    this.emb = new Float32Array((V + 1) * E); // the last row stands for "before the letter"
    for (let i = 0; i < this.emb.length; i++) this.emb[i] = gauss(r) * o.words;

    this.W1 = new Float32Array(H * D);
    this.b1 = new Float32Array(H);
    this.W2 = new Float32Array(H * V);
    for (let i = 0; i < H * D; i++) this.W1[i] = gauss(r) * Math.sqrt(1.6 / D);
    for (let i = 0; i < H * V; i++) this.W2[i] = gauss(r) * 0.12;
    this.params = [this.W1, this.b1, this.W2];
    this.grads = this.params.map((p) => new Float32Array(p.length));
    this.m = this.params.map((p) => new Float32Array(p.length));
    this.v = this.params.map((p) => new Float32Array(p.length));
    this.t = 0;
    this.alive = new Uint8Array(H).fill(1);
    this.living = H;

    this.pos = new Float32Array(T * P);
    for (let t = 0; t < T; t++)
      for (let k = 0; k < P / 2; k++) {
        const wave = 2 * T * Math.pow(o.shortest / (2 * T), k / (P / 2 - 1));
        this.pos[t * P + 2 * k] = Math.sin((2 * Math.PI * t) / wave);
        this.pos[t * P + 2 * k + 1] = Math.cos((2 * Math.PI * t) / wave);
      }
    this.x = new Float32Array(D);
    this.h = new Float32Array(H);
    this.dh = new Float32Array(H);
    this.p = new Float32Array(V);
  }

  input(t, prev) {
    const { x, P, C, E, V, emb, pos } = this;
    for (let i = 0; i < P; i++) x[i] = this.o.place * pos[t * P + i];
    for (let c = 0; c < C; c++) {
      const w = prev(c);
      const e = (w < 0 ? V : w) * E;
      for (let i = 0; i < E; i++) x[P + c * E + i] = emb[e + i];
    }
  }

  forward() {
    const { x, h, p, W1, b1, W2, H, D, V, alive } = this;
    p.fill(0);
    let top = -Infinity;
    for (let j = 0; j < H; j++) {
      if (!alive[j]) continue;
      let s = b1[j];
      const o = j * D;
      for (let i = 0; i < D; i++) s += W1[o + i] * x[i];
      h[j] = s;
      if (s > top) top = s;
    }
    let all = 0;
    for (let j = 0; j < H; j++) if (alive[j]) all += h[j] = Math.exp(h[j] - top);
    for (let j = 0; j < H; j++) {
      if (!alive[j]) continue;
      const a = (h[j] /= all);
      if (a < 1e-6) continue;
      const q = j * V;
      for (let k = 0; k < V; k++) p[k] += W2[q + k] * a;
    }
    let max = -Infinity;
    for (let k = 0; k < V; k++) if (p[k] > max) max = p[k];
    let sum = 0;
    for (let k = 0; k < V; k++) sum += p[k] = Math.exp(p[k] - max);
    for (let k = 0; k < V; k++) p[k] /= sum;
  }

  // One pass over the whole letter, then one step of Adam. Returns the mean loss.
  step() {
    const { y, T, H, D, V, x, h, dh, p, W1, W2, alive, grads, o } = this;
    const [g1, gb, g2] = grads;
    g1.fill(0);
    gb.fill(0);
    g2.fill(0);
    let loss = 0;
    for (let t = 0; t < T; t++) {
      this.input(t, (c) => {
        const u = t - 1 - c;
        return u < 0 ? -1 : y[u];
      });
      this.forward();
      loss -= Math.log(p[y[t]] + 1e-12);
      p[y[t]] -= 1;
      let mean = 0;
      for (let j = 0; j < H; j++) {
        if (!alive[j]) continue;
        const a = h[j];
        const q = j * V;
        let d = 0;
        for (let k = 0; k < V; k++) {
          d += W2[q + k] * p[k];
          g2[q + k] += p[k] * a;
        }
        dh[j] = d;
        mean += d * a;
      }
      for (let j = 0; j < H; j++) {
        if (!alive[j]) continue;
        const d = h[j] * (dh[j] - mean);
        gb[j] += d;
        const w = j * D;
        for (let i = 0; i < D; i++) g1[w + i] += d * x[i];
      }
    }
    this.t++;
    const c1 = 1 - Math.pow(0.9, this.t);
    const c2 = 1 - Math.pow(0.999, this.t);
    const lr = (o.lr * Math.sqrt(c2)) / c1;
    for (let q = 0; q < 3; q++) {
      const w = this.params[q], g = grads[q], m = this.m[q], v = this.v[q];
      const row = w.length / H, lim = o.limit[q];
      for (let j = 0; j < H; j++) {
        if (!alive[j]) continue;
        for (let i = j * row; i < (j + 1) * row; i++) {
          const gi = g[i] / T;
          m[i] += 0.1 * (gi - m[i]);
          v[i] += 0.001 * (gi * gi - v[i]);
          w[i] = Math.max(-lim, Math.min(lim, w[i] - (lr * m[i]) / (Math.sqrt(v[i]) + 1e-8)));
        }
      }
    }
    return loss / T;
  }

  remove(j) {
    if (!this.alive[j]) return;
    this.alive[j] = 0;
    this.living--;
    this.h[j] = 0;
  }

  // Writes the letter from its own words, always taking the likeliest next one that it
  // has not only just written (the letter itself never repeats a word that closely).
  // `acts`, when given, receives what every unit did at every word.
  write(acts) {
    const { V, H, T, p, h, o } = this;
    const ids = [], ps = [];
    for (let t = 0; t < T; t++) {
      this.input(t, (c) => (t - 1 - c < 0 ? -1 : ids[t - 1 - c]));
      this.forward();
      let best = -1;
      for (let k = 0; k < V; k++) {
        let used = false;
        for (let c = 1; c <= o.rest && c <= t; c++) used ||= ids[t - c] === k;
        if (!used && (best < 0 || p[k] > p[best])) best = k;
      }
      ids.push(best);
      ps.push(p[best]);
      if (acts) for (let j = 0; j < H; j++) acts[t * H + j] = this.alive[j] ? h[j] : 0;
    }
    return { ids, ps };
  }
}

// Turns tokens back into text, with capitals where a hand would put them.
export function compose(words) {
  let up = true;
  return words.map((w) => {
    if (w === BREAK) {
      up = true;
      return w;
    }
    const s = up ? w[0].toUpperCase() + w.slice(1) : w;
    up = /[.]$/.test(w);
    return s;
  });
}
