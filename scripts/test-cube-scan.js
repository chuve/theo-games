/* node scripts/test-cube-scan.js [how many cubes]
 * Draws made-up camera pictures of mixed cubes (tilted, off-centre, too small, coloured lamps, noise, reflections),
 * reads them with cube-scan.js and checks that the same cube comes out. Real rooms still need a real test. */
const assert = require('node:assert');
const C = require('../cube-solver.js'), Scan = require('../cube-scan.js');
const total = Number(process.argv[2]) || 60, N = 160;
let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, r = (a, b) => a + rnd() * (b - a);
// a coloured-plastic cube without black lines, as a webcam sees it
const PAINT = { U: [222, 214, 60], R: [238, 112, 44], F: [40, 160, 88], D: [212, 216, 220], L: [186, 38, 46], B: [28, 84, 180] };
const LAMPS = { day: [1, 1, 1], warm: [1.08, 0.97, 0.74], cool: [0.9, 1, 1.12], dim: [0.55, 0.52, 0.48], 'dim and warm': [0.56, 0.47, 0.34] };

function picture(face, o) {
  const px = new Uint8ClampedArray(N * N * 4), size = N * Scan.GUIDE * o.size, cos = Math.cos(o.tilt), sin = Math.sin(o.tilt), shine = [r(-0.4, 0.4), r(-0.4, 0.4)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const a = x - N / 2 - o.dx * N, b = y - N / 2 - o.dy * N, u = (a * cos + b * sin) / size + 0.5, v = (-a * sin + b * cos) / size + 0.5;
    let c;
    if (u < 0 || v < 0 || u >= 1 || v >= 1) c = [120 + 40 * Math.sin(x / 17), 105 + 30 * Math.sin(y / 23 + x / 31), 95];       // the room
    else {
      const gu = Math.abs(u * 3 - Math.round(u * 3)), gv = Math.abs(v * 3 - Math.round(v * 3)), groove = Math.min(gu, gv) < 0.03 ? o.groove : 1;
      const glare = o.glare * Math.exp(-((u - 0.5 - shine[0]) ** 2 + (v - 0.5 - shine[1]) ** 2) / 0.006);
      c = PAINT[face[Math.floor(v * 3) * 3 + Math.floor(u * 3)]].map(k => k * groove * (1 + 0.16 * (u - 0.5)) + glare);
    }
    const k = (y * N + x) * 4; for (let i = 0; i < 3; i++) px[k + i] = c[i] * o.lamp[i] * o.light + r(-o.noise, o.noise); px[k + 3] = 255;
  }
  return px;
}
const spin = (f, n) => { for (let i = 0; i < n; i++) f = [6, 3, 0, 7, 4, 1, 8, 5, 2].map(k => f[k]); return f; };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

for (const [name, lamp] of Object.entries(LAMPS)) {
  let right = 0, wrong = 0, none = 0, seen = 0, near = 99, apart = 0, missed = 0, ms = 0, fitMs = 0;
  for (let t = 0; t < total; t++) {
    const state = C.apply(C.SOLVED, C.scramble(25)), sides = [];
    for (const f of shuffle([0, 1, 2, 3, 4, 5])) {
      const face = spin([...state.slice(f * 9, f * 9 + 9)], Math.floor(rnd() * 4));
      const p = picture(face, { lamp, light: r(0.85, 1.1), size: r(0.78, 1.02), tilt: r(-0.2, 0.2), dx: r(-0.05, 0.05), dy: r(-0.05, 0.05), noise: 9, groove: r(0.55, 0.8), glare: rnd() < 0.4 ? 90 : 0 });
      const t0 = performance.now(), got = Scan.look(p, N); ms += performance.now() - t0; seen += got.cube; sides.push(got.cells);
    }
    for (let i = 0; i < 6; i++) for (let j = 0; j < i; j++) { near = Math.min(near, Scan.middleGap(sides[i], sides[j])); assert(!Scan.sameSide(sides[i], sides[j]), `${name}: two sides look the same`); }
    { // the same side shown again, a bit differently
      const f = [...state.slice(0, 9)], one = () => Scan.look(picture(f, { lamp, light: r(0.8, 1.15), size: 0.9, tilt: r(-0.15, 0.15), dx: 0, dy: 0, noise: 9, groove: 0.7, glare: 0 }), N).cells, a = one(), b = spin(one(), t % 4);
      apart = Math.max(apart, Scan.middleGap(a, b)); missed += !Scan.sameSide(a, b);
    }
    const t0 = performance.now(), out = Scan.fit(sides); fitMs += performance.now() - t0;
    if (out.states.includes(state)) right++; else if (out.states.length) wrong++; else { none++; assert(out.doubt >= 0 && out.best.length === 54); }
  }
  console.log(`${name}: ${right}/${total} cubes read right, ${wrong} wrong, ${none} asked to show again; ${(100 * seen / total / 6).toFixed(0)}% of sides noticed by themselves; ${(ms / total / 6).toFixed(1)} ms a picture, ${(fitMs / total).toFixed(0)} ms to fit; middles: different sides at least ${near.toFixed(0)} apart, the same side at most ${apart.toFixed(0)}, ${missed} repeats missed`);
  assert(right >= total * 0.95, name);
}
// one badly misread square: the fit repairs it, or asks for a side again, but never quietly returns another cube
{
  let repaired = 0, again = 0, other = 0;
  for (let t = 0; t < total; t++) {
    const state = C.apply(C.SOLVED, C.scramble(25)), sides = [0, 1, 2, 3, 4, 5].map(f => [...state.slice(f * 9, f * 9 + 9)].map(x => PAINT[x].map(v => v + r(-8, 8))));
    const f = Math.floor(rnd() * 6), k = [0, 1, 2, 3, 5, 6, 7, 8][Math.floor(rnd() * 8)]; sides[f][k] = PAINT['URFDLB'[Math.floor(rnd() * 6)]];
    const out = Scan.fit(sides); if (out.states.includes(state)) repaired++; else if (out.states.length) other++; else again++;
  }
  console.log(`one wrong square: ${repaired} repaired, ${again} asked to show again, ${other} read as another cube (the "Does your cube look like mine?" question is for these)`);
}
// a finished cube and a barely mixed one: whole sides in one colour, only thin lines to go by
for (const n of [0, 2]) {
  const state = C.apply(C.SOLVED, C.scramble(n)), looks = [0, 1, 2, 3, 4, 5].map(f => Scan.look(picture([...state.slice(f * 9, f * 9 + 9)], { lamp: LAMPS.warm, light: 1, size: 0.9, tilt: 0.1, dx: 0.02, dy: 0, noise: 9, groove: 0.7, glare: 0 }), N));
  assert(looks.every(l => l.cube), 'plain sides are noticed'); assert(Scan.fit(looks.map(l => l.cells)).states.includes(state));
}
// things that are not a cube must not be taken for one
const blank = f => { const p = new Uint8ClampedArray(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const c = f(x, y); for (let i = 0; i < 3; i++) p[(y * N + x) * 4 + i] = c[i] + r(-9, 9); } return p; };
const face = (x, y) => { const d = Math.hypot((x - 80) / 50, (y - 80) / 66); if (d > 1) return [90, 100, 110]; if (Math.hypot(x - 60, y - 66) < 7 || Math.hypot(x - 100, y - 66) < 7) return [40, 30, 30]; if (Math.abs(y - 112) < 4 && Math.abs(x - 80) < 18) return [170, 70, 70]; return [215 - 30 * d, 165 - 30 * d, 140 - 30 * d]; };
assert(!Scan.look(blank(() => [210, 208, 200]), N).cube, 'a wall'); assert(!Scan.look(blank(face), N).cube, 'a face');
assert(!Scan.look(blank((x, y) => [60 + x, 60 + x, 70 + x]), N).cube, 'a shadow'); assert(!Scan.look(blank(x => x % 30 < 15 ? [200, 40, 40] : [230, 230, 230]), N).cube, 'a striped shirt');
console.log('a wall, a face, a shadow and a striped shirt are not cubes');
