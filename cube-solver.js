/* cube-solver.js: works out the turns for Cube Buddy (cube-buddy.html).
 *
 * Plain <script src="cube-solver.js"></script>; exposes window.CubeSolver. No DOM, so it also runs in Node
 * (see scripts/test-cube-solver.js).
 *
 * A cube is a 54-letter string: 9 stickers for each side in the order U R F D L B, each side read row by row
 * while looking straight at it (U with B at the top, D with F at the top, the others with U at the top).
 * A letter names the side whose middle has that colour. Turns are quarter turns only: "R" or "R'".
 *
 *   CubeSolver.solve(state)    -> [{ move, stage, group, trick, piece }], layer by layer, stage 1..8
 *       group: turns that belong together (get ready, then the trick); trick: is this turn part of the trick?
 *       piece: colours of the piece being brought home, e.g. 'DFR' (stages 1-4 only, else '')
 *   CubeSolver.check(state)    -> null if the cube is possible, else { code, cells: [sticker indexes] }
 *   CubeSolver.stageDone(state)-> 0..8, the highest finished stage
 *   CubeSolver.apply(state, moves), .inverse(move), .scramble(n), .SOLVED, .STICKERS
 *
 * Stages (U is the yellow side, D the white side):
 *   1 flower: 4 white petals round the yellow middle    2 white cross    3 white side with its row
 *   4 middle row    5 yellow cross    6 yellow side    7 last corners    8 last edges, finished
 * Every stage uses ONE trick (seen from any of the four sides, or mirrored), the same as in the official Rubik's
 * videos that cube-buddy.html links to, so it can be explained before it is used. Within that, fewest turns.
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
    return { moves, map, inv: invert(map), cost: moves.length, trick: true };
  }
  // the same sequence done from each of the four sides
  const SIDE = { F: 'R', R: 'B', B: 'L', L: 'F', U: 'U', D: 'D' };
  function around(alg) {
    const out = []; let moves = parse(alg);
    for (let k = 0; k < 4; k++) { out.push(macro(moves)); moves = moves.map(m => SIDE[m[0]] + m.slice(1)); }
    return out;
  }
  const TOP = ['U', "U'", 'U2'].map(a => ({ ...macro(parse(a)), trick: false }));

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
  function search(start, macros, isGoal) {   // -> the macros to do, in order
    if (!dist) { dist = new Uint8Array(N); how = new Uint8Array(N); }
    dist.fill(255);
    const key = p => ((p[0] * 54 + p[1]) * 54 + p[2]) * 54 + p[3];
    const open = k => [Math.floor(k / 157464), Math.floor(k / 2916) % 54, Math.floor(k / 54) % 54, k % 54];
    const buckets = [[key(start)]]; dist[key(start)] = 0;
    let best = null, bestCost = Infinity;
    for (let d = 0; d < buckets.length && d < bestCost; d++) for (const k of buckets[d] || []) {
      if (dist[k] !== d) continue;
      const p = open(k);
      if (isGoal(p)) { bestCost = d; best = k; break; }
      for (let i = 0; i < macros.length; i++) {
        const m = macros[i].map, nk = ((m[p[0]] * 54 + m[p[1]]) * 54 + m[p[2]]) * 54 + m[p[3]], nd = d + macros[i].cost;
        if (nd < dist[nk]) { dist[nk] = nd; how[nk] = i; (buckets[nd] || (buckets[nd] = [])).push(nk); }
      }
    }
    if (best === null) throw new Error('no way found');
    const path = [], from = key(start);
    for (let k = best; k !== from;) { const m = macros[how[k]]; path.unshift(m); k = key(open(k).map(x => m.inv[x])); }
    return path;
  }

  // ---------- stages 1 and 2: flower, then white cross (turn the top to match, fold down) ----------
  const PETALS = ['DF', 'DR', 'DB', 'DL'];
  const TURNS = Object.keys(MAP).map(m => macro([m]));
  const RING = ['F', 'L', 'B', 'R'];                                   // U carries a petal from F to L to B to R
  const TOP_EDGE = RING.map(f => EDGES.find(e => nameOf(SOLVED, e) === ['U', f].sort().join('')).find(i => SOLVED[i] === 'U'));
  function crossFrom(p) {   // p: where the F, R, B, L petals are on top. Best order to fold them down.
    const need = p.map((pos, i) => (RING.indexOf('FRBL'[i]) - TOP_EDGE.indexOf(pos) + 4) % 4);
    let best = null;
    (function go(turned, left, moves) {
      if (best && moves.length >= best.length) return;
      if (!left.length) { best = moves; return; }   // [move, is it part of the trick?]
      for (const i of left) {
        const t = (need[i] - turned + 4) % 4, f = 'FRBL'[i];
        go((turned + t) % 4, left.filter(x => x !== i), moves.concat([[], ['U'], ['U', 'U'], ["U'"]][t].map(m => [m, false]), [[f, true], [f, true]]));
      }
    })(0, [0, 1, 2, 3], []);
    return best;
  }
  const petalsOf = s => PETALS.map(c => find(s, EDGES, c));
  // one petal at a time, so that every few turns have a clear aim
  const up = p => p.filter(x => TOP_EDGE.includes(x)).length;
  const petal = s => { const p = petalsOf(s), n = up(p); return search(p, TURNS, q => up(q) > n); };

  // ---------- stage 3: white corners (open, slide, close) ----------
  const same = (a, b) => a.every((x, i) => x === b[i]);
  const triggers = ['R U R\'', 'R U2 R\'', 'R U\' R\'', "F' U F", "F' U2 F", "F' U' F"].flatMap(around);
  const W_CORNERS = ['DFR', 'DRB', 'DBL', 'DLF'], W_HOME = W_CORNERS.map(home);
  const corners = s => search(W_CORNERS.map(c => find(s, CORNERS, c)), TOP.concat(triggers), p => same(p, W_HOME));

  // ---------- stage 4: middle edges (one door, then the other) ----------
  const inserts = ["R U' R' U' F' U F", "F' U F U R U' R'"].flatMap(around);
  const M_EDGES = ['FR', 'RB', 'BL', 'LF'], M_HOME = M_EDGES.map(home);
  const middle = s => search(M_EDGES.map(c => find(s, EDGES, c)), TOP.concat(inserts), p => same(p, M_HOME));

  // ---------- stages 5 to 8: the yellow layer, one trick each ----------
  // the trick from the videos, and the same trick in a mirror
  const TRICKS = { 5: ["F U R U' R' F'", "F' U' L' U L F"], 6: ["R U R' U R U2 R'", "L' U' L U' L' U2 L"],
    7: ["R' F R' B2 R F' R' B2 R2", "L F' L B2 L' F L B2 L2"], 8: ["F2 U L R' F2 L' R U F2", "F2 U' R' L F2 R L' U' F2"] };

  // The top layer as one number: where one sticker of each of its 8 pieces is (much faster than 54-letter strings).
  const TOP_PIECES = EDGES.filter(e => e.some(i => SOLVED[i] === 'U')).map(e => ['U', SOLVED[e.find(i => SOLVED[i] !== 'U')]])
    .concat(CORNERS.filter(c => c.some(i => SOLVED[i] === 'U')).map(c => ['U', ...c.map(i => SOLVED[i]).filter(x => x !== 'U')]));
  const SPOTS = STICKERS.map((k, i) => k.pos[1] === 1 ? i : -1).filter(i => i >= 0), SPOT = STICKERS.map((_, i) => SPOTS.indexOf(i));   // 21 stickers
  const pack = p => p.reduce((n, x) => n * 21 + x, 0);
  const unpack = n => { const p = new Array(8); for (let i = 7; i >= 0; i--) { p[i] = n % 21; n = Math.floor(n / 21); } return p; };
  const topKey = s => pack(TOP_PIECES.map(c => SPOT[find(s, c.length === 2 ? EDGES : CORNERS, c)]));
  const small = m => ({ ...m, map: SPOTS.map(i => SPOT[m.map[i]]), inv: SPOTS.map(i => SPOT[m.inv[i]]) });
  const move8 = (p, map) => { let n = 0; for (let i = 0; i < 8; i++) n = n * 21 + map[p[i]]; return n; };
  const SMALL = Object.fromEntries(Object.entries(TRICKS).map(([k, algs]) => [k, TOP.concat(algs.flatMap(around)).map(small)]));
  const HOME8 = unpack(topKey(SOLVED)), YELLOW = SPOTS.map(i => STICKERS[i].face === 'U');
  const LAST_GOAL = {   // p: where the yellow stickers of the 4 edges, then of the 4 corners are
    5: p => p.slice(0, 4).every(x => YELLOW[x]), 6: p => p.every(x => YELLOW[x]),
    7: p => p.every((x, i) => YELLOW[x] && (i < 4 || x === HOME8[i])), 8: p => p.every((x, i) => x === HOME8[i]),
  };
  // Fewest turns for all four stages together: every way to finish one stage is a possible start for the next.
  function lastLayer(state) {   // -> { 5: [macros], 6: [macros], ... }
    const start = topKey(state), levels = [];
    let seeds = new Map([[start, 0]]);
    for (let stage = 5; stage <= 8; stage++) {
      const seen = new Map(), buckets = [], ends = new Map(); let first = Infinity;
      for (const [k, cost] of seeds) { seen.set(k, { cost }); (buckets[cost] || (buckets[cost] = [])).push(k); }
      for (let d = 0; d < buckets.length && d <= first + 16; d++) for (const s of buckets[d] || []) {
        if (seen.get(s).cost !== d || ends.has(s)) continue;
        const p = unpack(s);
        if (LAST_GOAL[stage](p)) { ends.set(s, d); first = Math.min(first, d); if (stage === 8) d = 1e9; continue; }
        for (const m of SMALL[stage]) {
          const cost = d + m.cost, to = move8(p, m.map), old = seen.get(to);
          if (!old || cost < old.cost) { seen.set(to, { cost, m, prev: s }); (buckets[cost] || (buckets[cost] = [])).push(to); }
        }
      }
      if (!ends.size) throw new Error('no way found');
      levels[stage] = seen; seeds = ends;
    }
    const out = {}; let k = [...seeds.keys()][0];
    for (let stage = 8; stage >= 5; stage--) { out[stage] = []; for (let e; (e = levels[stage].get(k)).m; k = e.prev) out[stage].unshift(e.m); }
    return out;
  }

  // ---------- which stages are finished ----------
  const matches = (s, test) => STICKERS.every((k, i) => !test(k) || s[i] === SOLVED[i]);
  const isEdge = k => k.pos.filter(v => v === 0).length === 1;
  function stageDone(s) {
    if (s === SOLVED) return 8;
    if (matches(s, k => k.pos[1] < 1)) {
      if (!matches(s, k => k.face === 'U' && isEdge(k))) return 4;
      if (!matches(s, k => k.face === 'U')) return 5;
      return matches(s, k => !isEdge(k)) ? 7 : 6;
    }
    if (matches(s, k => k.pos[1] === -1)) return 3;
    if (matches(s, k => k.pos[1] === -1 && isEdge(k))) return 2;
    return TOP_EDGE.every(i => s[i] === 'D') ? 1 : 0;
  }

  function solve(state) {
    const problem = check(state); if (problem) throw new Error('impossible cube: ' + problem.code);
    const plan = []; let s = state, group = 0;
    const add = (stage, steps, piece = '') => { for (const [move, trick] of steps) { plan.push({ move, stage, group, trick, piece }); s = apply(s, move); } };
    // macros -> groups: any turns of the top to get ready, then one trick
    const addMacros = (stage, macros) => macros.forEach((m, i) => { add(stage, m.moves.map(x => [x, m.trick])); if (m.trick || i === macros.length - 1) group++; });
    // which piece does each group bring home? If it brings none home it takes one out, for the next group.
    const label = (stage, before, pieces, isHome) => {
      let at = before, piece = ''; const mine = plan.filter(p => p.stage === stage), ends = [];
      mine.forEach((p, i) => { at = apply(at, p.move); if (!mine[i + 1] || mine[i + 1].group !== p.group) ends.push([p.group, at]); });
      let from = before;
      const brought = ends.map(([g, state]) => { const c = pieces.find(c => isHome(state, c) && !isHome(from, c)); from = state; return [g, c]; });
      for (const [g, c] of brought.reverse()) { piece = c || piece; mine.forEach(p => { if (p.group === g) p.piece = piece; }); }
    };
    const isHome = (state, c) => find(state, c.length === 2 ? EDGES : CORNERS, c) === home(c);
    let before = s;
    if (stageDone(s) < 1) {
      while (up(petalsOf(s)) < 4) { add(1, petal(s).flatMap(m => m.moves.map(x => [x, true]))); group++; }
      label(1, before, PETALS, (state, c) => TOP_EDGE.includes(find(state, EDGES, c)));
    }
    before = s;
    if (stageDone(s) < 2) {
      const steps = crossFrom(petalsOf(s));
      steps.forEach((x, i) => { add(2, [x]); if (x[1] && i && steps[i - 1][0] === x[0] && steps[i - 1][1]) group++; });
      label(2, before, PETALS, isHome);
    }
    before = s; if (stageDone(s) < 3) { addMacros(3, corners(s)); label(3, before, W_CORNERS, isHome); }
    before = s; if (stageDone(s) < 4) { addMacros(4, middle(s)); label(4, before, M_EDGES, isHome); }
    if (stageDone(s) < 8) { const last = lastLayer(s); for (let k = 5; k <= 8; k++) addMacros(k, last[k]); }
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

  const api = { TRICKS, SOLVED, FACES, STICKERS, MAP, apply, inverse, solve, check, stageDone, scramble };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CubeSolver = api;
})(typeof window !== 'undefined' ? window : globalThis);
