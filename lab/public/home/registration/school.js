// The worker: trains the brain of the drones while they already fly with it. It learns at the pace of the flight,
// about eighty lessons a second, in short slices, and leaves as soon as the exam is passed.
importScripts("drone.js");
const PACE = 80, SAFE = 2, ENOUGH = .035, FAIR = .09, LONGEST = 7000;
const school = DRONE.school(Math.random() * 2e9 | 0);
let n = 0, head = 0, time = 0, last = performance.now(), paused = false;
const send = done => postMessage({ g: school.g.slice(), n, done });
onmessage = e => { paused = e.data.pause; last = performance.now(); if (!paused) slice(); };
function slice() {
  if (paused) return;
  const now = performance.now(); time += Math.min(100, now - last); last = now;
  while (n < head + time * PACE / 1000 && performance.now() - now < 14) {
    n = school.step();
    if (n >= 150 && n % 25 === 0) {
      const err = school.exam(24);
      if (err < ENOUGH || n >= 1000) { send(err < FAIR ? "good" : "bad"); close(); return; }
    }
  }
  if (time > LONGEST) { send(school.exam(24) < FAIR ? "good" : "bad"); close(); return; }
  send(); setTimeout(slice, 24);
}
// Before the first take-off (a few hundredths of a second): until nobody loops or falls out of the sky any more.
while (head < 200 && school.exam(9) > SAFE) for (let i = 0; i < 5; i++) head = n = school.step();
last = performance.now(); send(); setTimeout(slice, 0);
