// A small language model: it reads the last three characters and gives a probability to each of the 27 that could come next.
// Embedding, one hidden layer, softmax over 27, trained with cross entropy and Adam on one line of text. One step takes far less
// than a millisecond, so it learns between two frames and needs no worker.
const CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ ", TEXT = "ALEX KAMINETZKY";
const V = CHARS.length, N = TEXT.length;

function createModel(seed, { reach = 3, dim = 10, hidden = 40, rate = .004, fade = .3, small = .15 } = {}) {
  let r = seed >>> 0;
  const random = () => { r = r + 0x6d2b79f5 | 0; let t = Math.imul(r ^ r >>> 15, 1 | r); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const normal = s => s * Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(6.283185307 * random());
  const I = reach * dim, pad = V, target = Int8Array.from(TEXT, c => CHARS.indexOf(c));
  const context = Array.from({ length: N }, (_, n) => Array.from({ length: reach }, (_, k) => n - 1 - k < 0 ? pad : target[n - 1 - k]));
  // The weights start small and random. The further back a character is, the fainter the model hears it: first it learns which
  // letters are common, then which one follows which, and only at the end that the A of ALEX and the A of KAMINETZKY differ.
  const weights = [new Float32Array((V + 1) * dim), new Float32Array(I * hidden), new Float32Array(hidden), new Float32Array(hidden * V), new Float32Array(V)];
  const [E, W, B, U, C] = weights;
  for (let i = 0; i < E.length; i++) E[i] = normal(small * 2);
  for (let i = 0; i < W.length; i++) W[i] = normal(small * 2 / Math.sqrt(dim));
  for (let i = 0; i < U.length; i++) U[i] = normal(small * 2 / Math.sqrt(hidden));
  const slope = weights.map(w => new Float32Array(w.length)), mean = weights.map(w => new Float32Array(w.length)), spread = weights.map(w => new Float32Array(w.length));
  const x = new Float32Array(I), h = new Float32Array(hidden), g = new Float32Array(hidden), q = new Float32Array(V);
  const logits = new Float32Array(N * V);
  let steps = 0, sure = 0; // sure: the probability of the right character, in the column where it is lowest

  function read(n) {
    for (let k = 0; k < reach; k++) for (let d = 0; d < dim; d++) x[k * dim + d] = E[context[n][k] * dim + d] * Math.pow(fade, k);
    for (let j = 0; j < hidden; j++) h[j] = B[j];
    for (let i = 0; i < I; i++) for (let j = 0, a = x[i], o = i * hidden; j < hidden; j++) h[j] += a * W[o + j];
    for (let j = 0; j < hidden; j++) h[j] = Math.tanh(h[j]);
    const z = n * V; let top = -1e9, sum = 0;
    for (let v = 0; v < V; v++) logits[z + v] = C[v];
    for (let j = 0; j < hidden; j++) for (let v = 0, a = h[j], o = j * V; v < V; v++) logits[z + v] += a * U[o + v];
    for (let v = 0; v < V; v++) top = Math.max(top, logits[z + v]);
    for (let v = 0; v < V; v++) sum += q[v] = Math.exp(logits[z + v] - top);
    for (let v = 0; v < V; v++) q[v] /= sum;
    return q[target[n]];
  }
  const look = () => { sure = 1; for (let n = 0; n < N; n++) sure = Math.min(sure, read(n)); };

  function step() {
    for (const s of slope) s.fill(0);
    const [sE, sW, sB, sU, sC] = slope;
    for (let n = 0; n < N; n++) {
      read(n); q[target[n]] -= 1; g.fill(0);
      for (let v = 0; v < V; v++) sC[v] += q[v] / N;
      for (let j = 0; j < hidden; j++) for (let v = 0, o = j * V, a = h[j] / N; v < V; v++) { sU[o + v] += a * q[v]; g[j] += U[o + v] * q[v] / N; }
      for (let j = 0; j < hidden; j++) sB[j] += g[j] *= 1 - h[j] * h[j];
      for (let i = 0; i < I; i++) {
        let back = 0; const a = x[i], o = i * hidden;
        for (let j = 0; j < hidden; j++) { sW[o + j] += a * g[j]; back += W[o + j] * g[j]; }
        sE[context[n][Math.floor(i / dim)] * dim + i % dim] += back * Math.pow(fade, Math.floor(i / dim));
      }
    }
    steps++;
    const a = 1 - Math.pow(.9, steps), b = 1 - Math.pow(.999, steps);
    weights.forEach((w, k) => { const s = slope[k], m = mean[k], v = spread[k]; for (let i = 0; i < w.length; i++) { m[i] += .1 * (s[i] - m[i]); v[i] += .001 * (s[i] * s[i] - v[i]); w[i] -= rate * (m[i] / a) / (Math.sqrt(v[i] / b) + 1e-8); } });
    look();
  }
  look();
  return { logits, target, step, get steps() { return steps; }, get sure() { return sure; } };
}
if (typeof module !== "undefined") module.exports = { createModel, CHARS, TEXT, V, N };
