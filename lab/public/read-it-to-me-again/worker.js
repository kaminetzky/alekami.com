// Holds the network, teaches it at a steady pace, and writes the letter out whenever it changes.
import { Net } from "./net.js";

let net, job = null, paused = false, timer = 0, due = 0;

// passes per second are fixed, so that a fast computer and an old phone learn equally fast
// The first two dozen passes decide which word goes where, so they are shown one by one; the
// hundreds after that only make it surer.
const LEARN = {
  passes: 600,
  rate: (n) => (n < 24 ? 3 + n * 0.12 : Math.min(62, 5.9 + (n - 24) * 0.7)),
  show: (n) => (n < 30 ? 1 : n < 80 ? 5 : 18),
};
const READ = { passes: 32, rate: () => 6.4, show: () => 2 };

function page(phase) {
  const acts = new Float32Array(net.T * net.H);
  const { ids, ps } = net.write(acts);
  postMessage({ phase, ids, ps: Float32Array.from(ps), acts, living: net.living, pass: job ? job.done : 0 }, [acts.buffer]);
}

function perfect() {
  return net.write().ids.every((w, t) => w === net.y[t]);
}

function start(kind, plan) {
  clearTimeout(timer);
  job = { kind, ...plan, done: 0 };
  due = performance.now();
  tick();
}

function tick() {
  if (!job || paused) return;
  const now = performance.now();
  if (now - due > 400) due = now - 400;
  let changed = false;
  while (job && due <= now) {
    net.step();
    job.done++;
    due += 1000 / job.rate(job.done);
    if (job.done % job.show(job.done) === 0) changed = true;
    if (job.done >= job.passes && (job.kind !== "learn" || job.done > job.passes + 200 || perfect())) {
      const kind = job.kind;
      job = null;
      page(kind + "ed");
      return;
    }
  }
  if (changed) page(job.kind);
  timer = setTimeout(tick, Math.max(4, due - performance.now()));
}

onmessage = ({ data }) => {
  if (data.seed) {
    net = new Net(data.seed);
    postMessage({ phase: "ready", y: net.y, vocab: net.vocab, hidden: net.H });
    page("learn");
    start("learn", LEARN);
  } else if (data.remove !== undefined) {
    net.remove(data.remove);
    page(job ? job.kind : "hurt");
  } else if (data.read) start("read", READ);
  else if (data.paused !== undefined) {
    paused = data.paused;
    clearTimeout(timer);
    if (!paused) {
      due = performance.now();
      tick();
    }
  } else if (data.rush) {
    // for tests: learn it at once
    clearTimeout(timer);
    job = null;
    for (let i = 0; i < data.rush; i++) net.step();
    page("learned");
  }
};
