/* node scripts/test-cube-solver.js [how many random cubes]
 * Solves random mixed cubes and checks every stage, then checks that impossible cubes are refused. */
const assert = require('node:assert');
const C = require('../cube-solver.js');
const total = Number(process.argv[2]) || 3000;

// known facts about a real cube, independent of the solver
const times = (alg, n) => { let s = C.SOLVED; for (let i = 0; i < n; i++) s = C.apply(s, alg.split(' ')); return s; };
for (const f of C.FACES) { assert.equal(times(f, 4), C.SOLVED); assert.equal(times(`${f} ${f}'`, 1), C.SOLVED); assert.notEqual(times(f, 2), C.SOLVED); }
assert.equal(times("R U R' U'", 6), C.SOLVED); assert.notEqual(times("R U R' U'", 3), C.SOLVED);
assert.equal(times('R U', 105), C.SOLVED); assert.notEqual(times('R U', 35), C.SOLVED);
// after R on a solved cube, the right column of U shows the F colour
assert.equal(C.apply(C.SOLVED, ['R']).slice(0, 9), 'UUFUUFUUF');

const lens = [], perStage = [0, 0, 0, 0, 0, 0, 0], ms = [];
for (let i = 0; i < total; i++) {
  const start = C.apply(C.SOLVED, C.scramble(30));
  assert.equal(C.check(start), null);
  const t = performance.now(), plan = C.solve(start); ms.push(performance.now() - t);
  let s = start, last = 0;
  plan.forEach((p, k) => {
    assert(p.stage >= last, 'stages in order'); last = p.stage; perStage[p.stage]++;
    s = C.apply(s, p.move);
    if (!plan[k + 1] || plan[k + 1].stage > p.stage) assert(C.stageDone(s) >= p.stage, `stage ${p.stage} finished`);
  });
  assert.equal(s, C.SOLVED); lens.push(plan.length);
}
// cubes already partly solved, and tiny mixes
assert.deepEqual(C.solve(C.SOLVED), []);
for (let n = 1; n <= 5; n++) for (let i = 0; i < 40; i++) { const s = C.apply(C.SOLVED, C.scramble(n)); assert.equal(C.apply(s, C.solve(s).map(p => p.move)), C.SOLVED); }

// a twisted corner, a flipped edge and two swapped edges can't be solved, wherever they are
const swap = (s, pairs) => { const a = [...s]; for (const [i, j] of pairs) [a[i], a[j]] = [a[j], a[i]]; return a.join(''); };
for (let i = 0; i < 300; i++) {
  const mix = C.scramble(25), broken = s => C.check(C.apply(s, mix))?.code;
  assert.equal(broken(swap(C.SOLVED, [[7, 19]])), 'impossible');                         // flipped UF
  assert.equal(broken(swap(C.SOLVED, [[8, 9], [9, 20]])), 'impossible');                 // twisted UFR
  assert.equal(broken(swap(C.SOLVED, [[7, 5], [19, 10]])), 'impossible');                // UF and UR swapped
  assert.equal(broken(swap(C.SOLVED, [[8, 9]])), 'piece');                               // mirror-image corner
  assert.equal(broken('R' + C.SOLVED.slice(1)), 'count');
}
lens.sort((a, b) => a - b); ms.sort((a, b) => a - b);
console.log(`${total} cubes solved. Quarter turns: min ${lens[0]}, typical ${lens[total >> 1]}, max ${lens[total - 1]}`);
console.log('average per stage:', perStage.slice(1).map(n => (n / total).toFixed(1)).join(' '));
console.log(`time per cube: typical ${ms[total >> 1].toFixed(0)} ms, slowest ${ms[total - 1].toFixed(0)} ms`);
