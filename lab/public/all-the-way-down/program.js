// The program that runs on the chip, its assembler, and a plain interpreter
// that serves as the reference the gates are checked against.

export const OPS = ["LDA", "LDI", "STA", "STP", "LDP", "ADM", "ADD", "SUB", "AND", "XRP", "ROR", "TAP", "IN", "JMP", "JZ", "JC"];
export const OP = Object.fromEntries(OPS.map((n, i) => [n, i]));

// Data memory: 0 to 31 is the picture (16 rows of 2 bytes), 32 to 47 are the variables.
export const VAR = { X: 32, Y: 33, PASS: 34, KEY: 35, I: 36, L: 37, R: 38, N: 39, TICK: 40, BUB: 41, S: 42 };

export const FISH_LEFT = ["..XXX..X", ".XXXXXXX", "X.XXXXX.", "XXXXXXX.", ".XXXXXXX", "..XXX..X"];
const bits = (row) => parseInt(row.replace(/\./g, "0").replace(/X/g, "1"), 2);
const L = FISH_LEFT.map(bits);
const R = FISH_LEFT.map((r) => bits([...r].reverse().join("")));

const load = (rows) => rows.map((b, i) => `LDI ${b}\nSTA ${VAR.S + i}`).join("\n");
// Weed and gravel, drawn once.
const scene = [
  [31, "XX.XXX.X"], [30, "X.XXX.XX"],
  [28, "..X....."], [26, "...X...."], [24, "..X....."], [22, "...X...."],
  [29, ".....X.."], [27, "....X..."],
].map(([a, r]) => `LDI ${bits(r)}\nSTA ${a}`).join("\n");

// Before each step of 1 there is a step of 0. It changes nothing in the sum but leaves every carry
// where the next instruction finds it, so that the carry can be seen to travel.
export const SOURCE = `
${load(L)}
${scene}
LDI 9
STA X
LDI 5
STA Y
LDI 13
STA BUB
LDI 64
STA TICK
LDI 1
STA PASS
LDA BUB
ADM BUB
TAP
LDI 2
XRP
STP
JMP draw

loop:
IN
JZ idle
STA KEY
LDI 0
STA PASS
JMP draw

idle:
LDA TICK
ADD 1
STA TICK
JZ bubble
JMP loop
>LDI 0

bubble:
LDA BUB
ADM BUB
TAP
LDI 2
XRP
STP
LDA BUB
SUB 1
STA BUB
JZ under
JMP rise
under:
LDI 13
STA BUB
rise:
ADM BUB
TAP
LDI 2
XRP
STP
LDI 64
STA TICK
JMP loop
>LDI 0

draw:
LDI 0
STA I
row:
LDI 42
ADM I
TAP
LDP
STA L
LDI 0
STA R
LDA X
AND 8
JZ near
LDA L
STA R
LDI 0
STA L
near:
LDA X
AND 7
shift:
JZ put
>STA N
LDA R
ROR
LDA L
ROR
STA L
LDA R
ROR
STA R
LDA N
JMP shift
>SUB 1
put:
LDA Y
ADM I
STA N
ADM N
AND 31
STA N
TAP
LDA L
XRP
STP
LDA N
ADD 1
TAP
LDA R
XRP
STP
LDA I
ADD 1
STA I
SUB 6
JZ drawn
JMP row

drawn:
LDA PASS
JZ move
release:
IN
JZ loop
JMP release

move:
LDI 1
STA PASS
LDA KEY
ROR
JC left
ROR
JC right
ROR
JC up
LDA Y
ADD 0
ADD 1
JMP sety
up:
LDA Y
SUB 0
SUB 1
sety:
AND 15
STA Y
JMP draw
left:
${load(L)}
LDA X
SUB 0
SUB 1
JMP setx
right:
${load(R)}
LDA X
ADD 0
ADD 1
setx:
AND 15
STA X
JMP draw
`;

export function assemble(src) {
  const lines = src.split("\n").map((s) => s.trim()).filter(Boolean);
  // The next instruction is already on its way when a jump is carried out, so it is done as well.
  // A line that starts with > makes use of that, otherwise something harmless goes there.
  // The waiting loop clears the accumulator there, so that a key is the first thing to stir it.
  for (let i = 0; i < lines.length; i++) if (/^>?J/.test(lines[i])) lines[i + 1]?.startsWith(">") ? (lines[i + 1] = lines[i + 1].slice(1)) : lines.splice(i + 1, 0, "AND 255");
  const labels = {}, out = [];
  let pc = 0;
  for (const l of lines) l.endsWith(":") ? (labels[l.slice(0, -1)] = pc) : pc++;
  const listing = [];
  for (const l of lines) {
    if (l.endsWith(":")) continue;
    const [op, arg] = l.split(" ");
    let n = 0;
    if (arg !== undefined) n = arg in labels ? labels[arg] : arg in VAR ? VAR[arg] : +arg;
    if (!(op in OP) || !(n >= 0 && n < 256)) throw new Error("bad line: " + l);
    out.push((OP[op] << 8) | n);
    listing.push(l);
  }
  return { words: out, labels, listing };
}

export const PROGRAM = assemble(SOURCE);

// The reference: a plain interpreter of the instruction set.
export class Interpreter {
  constructor(words) { this.w = words; this.pc = 0; this.ir = 0; this.a = 0; this.p = 0; this.c = 0; this.m = new Uint8Array(64); this.keys = 0; }
  step() {
    const w = this.ir, op = w >> 8, n = w & 255, m = this.m, a = this.a;
    let next = (this.pc + 1) & 255, s;
    switch (op) {
      case 0: this.a = m[n & 63]; break;
      case 1: this.a = n; break;
      case 2: m[n & 63] = a; break;
      case 3: m[this.p] = a; break;
      case 4: this.a = m[this.p]; break;
      case 5: s = a + m[n & 63]; this.a = s & 255; this.c = s >> 8; break;
      case 6: s = a + n; this.a = s & 255; this.c = s >> 8; break;
      case 7: s = a + (n ^ 255) + 1; this.a = s & 255; this.c = s >> 8; break;
      case 8: this.a = a & n; break;
      case 9: this.a = a ^ m[this.p]; break;
      case 10: this.a = (this.c << 7) | (a >> 1); this.c = a & 1; break;
      case 11: this.p = a & 63; break;
      case 12: this.a = this.keys; break;
      case 13: next = n; break;
      case 14: if (!a) next = n; break;
      case 15: if (this.c) next = n; break;
    }
    this.ir = this.w[this.pc] ?? 0xfff; this.pc = next;
  }
}
