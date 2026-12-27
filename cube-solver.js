/* cube-solver.js: works out the turns for Cube Buddy (cube-buddy.html).
 *
 * Plain <script src="cube-solver.js"></script>; exposes window.CubeSolver. No DOM, so it also runs in Node
 * (see scripts/test-cube-solver.js).
 *
 * A cube is a 54-letter string: 9 stickers for each side in the order U R F D L B, each side read row by row
 * while looking straight at it (U with B at the top, D with F at the top, the others with U at the top).
 * A letter names the side whose middle has that colour. Turns are quarter turns only: "R" or "R'".
 *
 *   CubeSolver.solve(state)    -> [{ move, stage }], layer by layer, stage 1..6
 *   CubeSolver.check(state)    -> null if the cube is possible, else { code, cells: [sticker indexes] }
 *   CubeSolver.stageDone(state)-> 0..6, the highest finished stage
 *   CubeSolver.apply(state, moves), .inverse(move), .scramble(n), .SOLVED, .STICKERS
 *
 * Stages (U is the yellow side, D the white side):
 *   1 flower: 4 white petals round the yellow middle    2 white cross    3 white side with its row
 *   4 middle row    5 yellow side    6 finished
 * Every stage is searched for the fewest quarter turns with short, well-known sequences.
 */
(function (root) {
  const FACES = 'URFDLB';
  const SOLVED = [...FACES].map(f => f.repeat(9)).join('');
  const AX = {   // outward normal, "right" and "down" when looking straight at the side
    U: [[0, 1, 0], [1, 0, 0], [0, 0, 1]], R: [[1, 0, 0], [0, 0, -1], [0, -1, 0]], F: [[0, 0, 1], [1, 0, 0], [0, -1, 0]],
    D: [[0, -1, 0], [1, 0, 0], [0, 0, -1]], L: [[-1, 0, 0], [0, 0, 1], [0, -1, 0]], B: [[0, 0, -1], [-1, 0, 0], [0, -1, 0]],
  };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const STICKERS = [];
  for (const f of FACES) for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const [n, right, down] = AX[f];
    STICKERS.push({ face: f, normal: n, pos: n.map((v, i) => v + (c - 1) * right[i] + (r - 1) * down[i]) });
  }
  const at = new Map(STICKERS.map((s, i) => [s.pos + '|' + s.normal, i]));

  // ---------- turns: MAP[move][i] = where the sticker at i goes ----------
  const MAP = {};
  for (const f of FACES) {
    const n = AX[f][0];
    const turn = v => cross(v, n).map((x, i) => x + n[i] * dot(n, v) + 0);   // a quarter turn clockwise, seen from outside
    MAP[f] = STICKERS.map((s, i) => dot(s.pos, n) === 1 ? at.get(turn(s.pos) + '|' + turn(s.normal)) : i);
    MAP[f + "'"] = invert(MAP[f]);
  }
  function invert(map) { const out = []; map.forEach((to, from) => { out[to] = from; }); return out; }
  const inverse = m => m.length === 2 ? m[0] : m + "'";
  function applyMap(state, map) { const out = new Array(54); for (let i = 0; i < 54; i++) out[map[i]] = state[i]; return out.join(''); }
  const apply = (state, moves) => [].concat(moves).reduce((s, m) => applyMap(s, MAP[m]), state);
  const parse = alg => alg.split(' ').filter(Boolean).flatMap(m => m[1] === '2' ? [m[0], m[0]] : [m]);
  function macro(moves) {
    let map = STICKERS.map((_, i) => i);
    for (const m of moves) map = map.map(p => MAP[m][p]);
    return { moves, map, inv: invert(map), cost: moves.length };
  }
  // the same sequence done from each of the four sides
  const SIDE = { F: 'R', R: 'B', B: 'L', L: 'F', U: 'U', D: 'D' };
  function around(alg) {
    const out = []; let moves = parse(alg);
    for (let k = 0; k < 4; k++) { out.push(macro(moves)); moves = moves.map(m => SIDE[m[0]] + m.slice(1)); }
    return out;
  }
  const TOP = ['U', "U'", 'U2'].map(a => macro(parse(a)));

  // ---------- pieces ----------
  const byPos = new Map();
  STICKERS.forEach((s, i) => { const k = String(s.pos); byPos.has(k) ? byPos.get(k).push(i) : byPos.set(k, [i]); });
  const EDGES = [...byPos.values()].filter(p => p.length === 2), CORNERS = [...byPos.values()].filter(p => p.length === 3);
  const nameOf = (state, cells) => cells.map(i => state[i]).sort().join('');
  // where is this piece's first colour now, and where does it belong?
  const find = (state, list, colours) => { const p = list.find(c => nameOf(state, c) === [...colours].sort().join('')); return p.find(i => state[i] === colours[0]); };
  const home = colours => find(SOLVED, colours.length === 2 ? EDGES : CORNERS, colours);

  // ---------- fewest-turns search for four pieces at once ----------
  // The position of one sticker per piece says where the piece is and how it is twisted.
  const N = 54 ** 4;
  let dist = null, how = null;
  function search(start, macros, isGoal, extra) {
    if (!dist) { dist = new Uint8Array(N); how = new Uint8Array(N); }
    dist.fill(255);
    const key = p => ((p[0] * 54 + p[1]) * 54 + p[2]) * 54 + p[3];
    const open = k => [Math.floor(k / 157464), Math.floor(k / 2916) % 54, Math.floor(k / 54) % 54, k % 54];
    const buckets = [[key(start)]]; dist[key(start)] = 0;
    let best = null, bestCost = Infinity;
    for (let d = 0; d < buckets.length && d < bestCost; d++) for (const k of buckets[d] || []) {
      if (dist[k] !== d) continue;
      const p = open(k);
      if (isGoal(p)) { const c = d + (extra ? extra(p) : 0); if (c < bestCost) { bestCost = c; best = k; } }
      for (let i = 0; i < macros.length; i++) {
        const m = macros[i].map, nk = ((m[p[0]] * 54 + m[p[1]]) * 54 + m[p[2]]) * 54 + m[p[3]], nd = d + macros[i].cost;
        if (nd < dist[nk]) { dist[nk] = nd; how[nk] = i; (buckets[nd] || (buckets[nd] = [])).push(nk); }
      }
    }
    if (best === null) throw new Error('no way found');
    const path = [], from = key(start);
    for (let k = best; k !== from;) { const m = macros[how[k]]; path.unshift(...m.moves); k = key(open(k).map(x => m.inv[x])); }
    return path;
  }

  // ---------- stages 1 and 2: flower, then white cross ----------
  const PETALS = ['DF', 'DR', 'DB', 'DL'];
  const TURNS = Object.keys(MAP).map(m => macro([m]));
  const RING = ['F', 'L', 'B', 'R'];                                   // U carries a petal from F to L to B to R
  const TOP_EDGE = RING.map(f => EDGES.find(e => nameOf(SOLVED, e) === ['U', f].sort().join('')).find(i => SOLVED[i] === 'U'));
  function crossFrom(p) {   // p: where the F, R, B, L petals are on top. Best order to fold them down.
    const need = p.map((pos, i) => (RING.indexOf('FRBL'[i]) - TOP_EDGE.indexOf(pos) + 4) % 4);
    let best = null;
    (function go(turned, left, moves) {
      if (best && moves.length >= best.length) return;
      if (!left.length) { best = moves; return; }
      for (const i of left) {
        const t = (need[i] - turned + 4) % 4, f = 'FRBL'[i];
        go((turned + t) % 4, left.filter(x => x !== i), moves.concat([[], ['U'], ['U', 'U'], ["U'"]][t], f, f));
      }
    })(0, [0, 1, 2, 3], []);
    return best;
  }
  const petalsOf = s => PETALS.map(c => find(s, EDGES, c));
  const flower = s => search(petalsOf(s), TURNS, p => p.every(x => TOP_EDGE.includes(x)), p => crossFrom(p).length);

  // ---------- stage 3: white corners ----------
  const same = (a, b) => a.every((x, i) => x === b[i]);
  const triggers = ['R U R\'', 'R U2 R\'', 'R U\' R\'', "F' U F", "F' U2 F", "F' U' F"].flatMap(around);
  const W_CORNERS = ['DFR', 'DRB', 'DBL', 'DLF'], W_HOME = W_CORNERS.map(home);
  const corners = s => search(W_CORNERS.map(c => find(s, CORNERS, c)), TOP.concat(triggers), p => same(p, W_HOME));

  // ---------- stage 4: middle edges ----------
  const inserts = ["R U R' U' F' U' F", "F' U' F U R U R'", "R U' R' U' F' U F", "F' U F U R U' R'", "R U R' U2 R U2 R' U F' U' F"].flatMap(around)
    .filter(m => ['DF', 'DR', 'DB', 'DL'].map(home).concat(W_HOME).every(i => m.map[i] === i));
  const M_EDGES = ['FR', 'RB', 'BL', 'LF'], M_HOME = M_EDGES.map(home);
  const middle = s => search(M_EDGES.map(c => find(s, EDGES, c)), TOP.concat(inserts), p => same(p, M_HOME));

  // ---------- stages 5 and 6: yellow side, then everything ----------
  const keepsBottom = m => STICKERS.every((s, i) => s.pos[1] === 1 || m.map[i] === i);
  const withInverse = algs => algs.flatMap(a => { const m = parse(a); return [a, m.slice().reverse().map(inverse).join(' ')]; });
  const YELLOW = withInverse(["F R U R' U' F'", "F U R U' R' F'", "R U R' U R U2 R'", "L' U' L U' L' U2 L", "R U R' U' R' F R F'",
    "F R U R' U' R U R' U' F'", "R U2 R2 U' R2 U' R2 U2 R", "R U R' U R U' R' U R U2 R'", "R' F R B' R' F' R B", "R U R' U R U' R' U' R' F R F'"]);
  const LAST = withInverse(["R U' R U R U R U' R' U' R2", "R' F R' B2 R F' R' B2 R2", "R U R' U' R' F R2 U' R' U' R U R' F'",
    "F R U' R' U' R U R' F' R U R' U' R' F R F'", "R U R' F' R U R' U' R' F R2 U' R'", "R2 U2 R U2 R2 U2 R2 U2 R U2 R2"]);
  const lastMacros = TOP.concat(LAST.flatMap(around)), yellowMacros = TOP.concat(YELLOW.flatMap(around), LAST.flatMap(around)).sort((a, b) => a.cost - b.cost);
  const bad = yellowMacros.filter(m => !keepsBottom(m));
  if (bad.length) throw new Error('bad sequence: ' + bad[0].moves.join(' '));

  // The top layer as one number: where one sticker of each of its 8 pieces is (much faster than 54-letter strings).
  const TOP_PIECES = EDGES.filter(e => e.some(i => SOLVED[i] === 'U')).map(e => ['U', SOLVED[e.find(i => SOLVED[i] !== 'U')]])
    .concat(CORNERS.filter(c => c.some(i => SOLVED[i] === 'U')).map(c => ['U', ...c.map(i => SOLVED[i]).filter(x => x !== 'U')]));
  const SPOTS = STICKERS.map((k, i) => k.pos[1] === 1 ? i : -1).filter(i => i >= 0), SPOT = STICKERS.map((_, i) => SPOTS.indexOf(i));   // 21 stickers
  const pack = p => p.reduce((n, x) => n * 21 + x, 0);
  const unpack = n => { const p = new Array(8); for (let i = 7; i >= 0; i--) { p[i] = n % 21; n = Math.floor(n / 21); } return p; };
  const topKey = s => pack(TOP_PIECES.map(c => SPOT[find(s, c.length === 2 ? EDGES : CORNERS, c)]));
  const small = m => ({ ...m, map: SPOTS.map(i => SPOT[m.map[i]]), inv: SPOTS.map(i => SPOT[m.inv[i]]) });
  const move8 = (p, map) => { let n = 0; for (let i = 0; i < 8; i++) n = n * 21 + map[p[i]]; return n; };
  const lastSmall = lastMacros.map(small), yellowSmall = yellowMacros.map(small), DONE = topKey(SOLVED);

  let lastTable = null;    // finished yellow side -> { cost, m, next }, built backwards from the solved cube
  function buildLast() {
    lastTable = new Map([[DONE, { cost: 0 }]]);
    const buckets = [[DONE]];
    for (let d = 0; d < buckets.length; d++) for (const s of buckets[d] || []) {
      if (lastTable.get(s).cost !== d) continue;
      const p = unpack(s);
      for (const m of lastSmall) {
        const from = move8(p, m.inv), cost = d + m.cost, old = lastTable.get(from);
        if (!old || cost < old.cost) { lastTable.set(from, { cost, m, next: s }); (buckets[cost] || (buckets[cost] = [])).push(from); }
      }
    }
  }
  function lastLayer(state) {
    if (!lastTable) buildLast();
    // cheapest yellow side, looking ahead to what the finish will then cost
    const start = topKey(state), seen = new Map([[start, { cost: 0 }]]), buckets = [[start]];
    let best = null, bestCost = Infinity;
    for (let d = 0; d < buckets.length && d < bestCost; d++) for (const s of buckets[d] || []) {
      if (seen.get(s).cost !== d) continue;
      const end = lastTable.get(s);
      if (end) { if (d + end.cost < bestCost) { bestCost = d + end.cost; best = s; } continue; }
      const p = unpack(s);
      for (const m of yellowSmall) {
        const cost = d + m.cost; if (cost >= bestCost) break;      // sorted by cost
        const to = move8(p, m.map), old = seen.get(to);
        if (!old || cost < old.cost) { seen.set(to, { cost, m, prev: s }); (buckets[cost] || (buckets[cost] = [])).push(to); }
      }
    }
    if (best === null) throw new Error('no way found');
    const yellow = [], finish = [];
    for (let s = best; s !== start; s = seen.get(s).prev) yellow.unshift(...seen.get(s).m.moves);
    for (let s = best; s !== DONE; s = lastTable.get(s).next) finish.push(...lastTable.get(s).m.moves);
    return [yellow, finish];
  }

  // R then R' is nothing; R R R is R'
  function tidy(moves) {
    const out = [];
    for (const m of moves) {
      const n = out.length;
      if (n && out[n - 1] === inverse(m)) out.pop();
      else if (n > 1 && out[n - 1] === m && out[n - 2] === m) out.splice(n - 2, 2, inverse(m));
      else out.push(m);
    }
    return out;
  }

  // ---------- which stages are finished ----------
  const matches = (s, test) => STICKERS.every((k, i) => !test(k) || s[i] === SOLVED[i]);
  const isEdge = k => k.pos.filter(v => v === 0).length === 1;
  function stageDone(s) {
    if (s === SOLVED) return 6;
    if (matches(s, k => k.pos[1] < 1)) return matches(s, k => k.face === 'U') ? 5 : 4;
    if (matches(s, k => k.pos[1] === -1)) return 3;
    if (matches(s, k => k.pos[1] === -1 && isEdge(k))) return 2;
    return TOP_EDGE.every(i => s[i] === 'D') ? 1 : 0;
  }

  function solve(state) {
    const problem = check(state); if (problem) throw new Error('impossible cube: ' + problem.code);
    const plan = []; let s = state;
    const add = (stage, moves) => { moves = tidy(moves); for (const move of moves) plan.push({ move, stage }); s = apply(s, moves); };
    if (stageDone(s) < 1) add(1, flower(s));
    if (stageDone(s) < 2) add(2, crossFrom(petalsOf(s)));
    if (stageDone(s) < 3) add(3, corners(s));
    if (stageDone(s) < 4) add(4, middle(s));
    if (stageDone(s) < 6) { const [yellow, finish] = lastLayer(s); add(5, yellow); add(6, finish); }
    return plan;
  }

  // ---------- can this cube exist? ----------
  function check(state) {
    if (!/^[URFDLB]{54}$/.test(state)) return { code: 'unfinished', cells: [...state].flatMap((c, i) => FACES.includes(c) ? [] : [i]) };
    const count = {}; for (const c of state) count[c] = (count[c] || 0) + 1;
    const many = [...FACES].filter(f => count[f] > 9);
    if (many.length) return { code: 'count', many, few: [...FACES].filter(f => (count[f] || 0) < 9), cells: [] };
    const perms = [], sums = [0, 0];
    for (const [t, list] of [EDGES, CORNERS].entries()) {
      const names = list.map(c => nameOf(SOLVED, c)), seen = new Map(), perm = [];
      for (const cells of list) {
        const name = nameOf(state, cells), j = names.indexOf(name);
        if (j < 0) return { code: 'piece', cells };
        if (seen.has(name)) return { code: 'twice', cells: cells.concat(seen.get(name)) };
        seen.set(name, cells); perm.push(j);
        sums[t] += twist(state, cells);
      }
      perms.push(perm);
    }
    // a corner's colours must also run round in the right direction
    for (const cells of CORNERS) if (!sameHand(state, cells)) return { code: 'piece', cells };
    if (sums[0] % 2 || sums[1] % 3 || odd(perms[0]) !== odd(perms[1])) return { code: 'impossible', cells: [] };
    return null;
  }
  const clockwise = cells => { // corner stickers in clockwise order, starting from the U or D one
    const first = cells.find(i => 'UD'.includes(STICKERS[i].face)), [a, b] = cells.filter(i => i !== first), v = STICKERS[first].pos;
    return dot(cross(STICKERS[a].normal, STICKERS[b].normal), v) * dot(cross(STICKERS[first].normal, STICKERS[a].normal), v) > 0
      && dot(cross(STICKERS[first].normal, STICKERS[a].normal), v) < 0 ? [first, a, b] : [first, b, a];
  };
  const HANDS = new Set(CORNERS.map(c => clockwise(c).map(i => SOLVED[i]).join('')));
  function sameHand(state, cells) { const n = clockwise(cells).map(i => state[i]).join(''); return [0, 1, 2].some(k => HANDS.has(n.slice(k) + n.slice(0, k))); }
  // an edge's "main" sticker is its U/D one, or F/B if it has none; same rule for where it sits
  const main = (cells, f) => cells.find(i => 'UD'.includes(f(i))) ?? cells.find(i => 'FB'.includes(f(i)));
  function twist(state, cells) {
    if (cells.length === 2) return main(cells, i => state[i]) === main(cells, i => STICKERS[i].face) ? 0 : 1;
    return clockwise(cells).findIndex(i => 'UD'.includes(state[i]));
  }
  function odd(perm) { let n = 0; perm.forEach((a, i) => { for (let j = i + 1; j < perm.length; j++) if (perm[j] < a) n++; }); return n % 2; }

  function scramble(n) {
    const out = [], axis = f => 'URF'.includes(f) ? f : 'URF'['DLB'.indexOf(f)];
    while (out.length < n) {
      const f = FACES[Math.floor(Math.random() * 6)];
      if (out.length && axis(out[out.length - 1][0]) === axis(f)) continue;   // never the same or the opposite side twice running
      out.push(Math.random() < 0.5 ? f : f + "'");
    }
    return out;
  }

  const api = { SOLVED, FACES, STICKERS, MAP, apply, inverse, solve, check, stageDone, scramble };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CubeSolver = api;
})(typeof window !== 'undefined' ? window : globalThis);
