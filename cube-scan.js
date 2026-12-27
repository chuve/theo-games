/* cube-scan.js: reads the colours of a real cube from camera pictures, for Cube Buddy (cube-buddy.html).
 *
 * Plain <script src="cube-scan.js"></script> after cube-solver.js; exposes window.CubeScan. No DOM and no camera code,
 * so it also runs in Node (see scripts/test-cube-scan.js). Pictures never leave the page.
 *
 *   CubeScan.look(rgba, n)     -> { cube, cells: [9 x [r,g,b]], grid } for an n x n picture of about one side.
 *                                 cube: does it look like a cube side (nine plain squares with lines between them)?
 *   CubeScan.far(a, b)         -> how different two readings of nine squares are (about 0-5: the same, held still)
 *   CubeScan.sameSide(a, b)    -> are these the same side? The middles are all different, so they decide.
 *   CubeScan.names(sides)      -> a first guess, ['UUFR...', ...]: letters for the sides read so far
 *   CubeScan.fit(sides)        -> { states, best, doubt }: six sides in any order, each held any way up.
 *                                 states: every possible cube (nearly always one). If there is none, best is the closest
 *                                 guess and doubt the index of the side to look at again.
 */
(function (root) {
  const C = typeof module !== 'undefined' && module.exports ? require('./cube-solver.js') : root.CubeSolver;
  const FACES = C.FACES;                                   // U yellow, R orange, F green, D white, L red, B blue
  const TYPICAL = { U: [225, 212, 50], R: [248, 118, 38], F: [35, 165, 85], D: [214, 218, 222], L: [190, 32, 42], B: [22, 82, 188] };

  // ---------- colours ----------
  function lab([r, g, b]) {
    const f = v => { v /= 255; return v > 0.04045 ? Math.pow((v + 0.055) / 1.055, 2.4) : v / 12.92; }, h = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
    r = f(r); g = f(g); b = f(b);
    const x = h((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505), y = h(0.2126 * r + 0.7152 * g + 0.0722 * b), z = h((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  }
  // brightness counts for less than colour: it changes with every tilt of the cube
  const gap = (p, q) => Math.hypot((p[0] - q[0]) * 0.45, p[1] - q[1], p[2] - q[2]);
  const far = (a, b) => a.reduce((s, c, i) => s + gap(lab(c), lab(b[i])), 0) / a.length;
  const turned = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((_, i) => [6, 3, 0, 7, 4, 1, 8, 5, 2][i]);
  const rotate = f => turned.map(i => f[i]);
  // Compared at equal brightness: in a dim room red and orange otherwise look nearly the same.
  const bright = c => { const m = Math.max(...c, 1); return lab(c.map(v => v * 210 / m)); };
  const middleGap = (a, b) => gap(bright(a[4]), bright(b[4]));
  function sameSide(a, b) {
    const d = middleGap(a, b);
    if (d < 9) return true; if (d > 32) return false;
    let r = b, best = Infinity; for (let k = 0; k < 4; k++) { best = Math.min(best, a.reduce((s, c, i) => s + gap(bright(c), bright(r[i])), 0) / 9); r = rotate(r); }   // not sure: is the pattern the same?
    return best < 12;
  }

  // ---------- finding the nine squares ----------
  // Tries many positions, sizes and tilts of a 3 x 3 grid. A good one has plain squares, and between them either
  // a dark line or a change of colour. Sums over boxes come from integral images, so each try is cheap.
  const ANGLES = [0, -0.17, 0.17], SIZES = [1.04, 0.95, 0.86, 0.77, 0.68], GUIDE = 1 / 1.2;   // the square on screen is this part of the picture
  let buf = null;
  function look(rgba, n) {
    const w = n + 1;
    if (!buf || buf.n !== n) buf = { n, sums: [0, 1, 2, 3].map(() => new Float64Array(w * w)) };
    const [Y, P, Q, YY] = buf.sums, step = Math.max(2, Math.round(n / 40)), half = n / 2;
    let best = null;
    for (const angle of ANGLES) {
      const cos = Math.cos(angle), sin = Math.sin(angle);
      for (let y = 0; y < n; y++) {
        let sy = 0, sp = 0, sq = 0, syy = 0;
        for (let x = 0; x < n; x++) {
          const u = x - half, v = y - half, sx = Math.min(n - 1, Math.max(0, Math.round(half + u * cos - v * sin))), ty = Math.min(n - 1, Math.max(0, Math.round(half + u * sin + v * cos)));
          const k = (ty * n + sx) * 4, r = rgba[k], g = rgba[k + 1], b = rgba[k + 2], l = (r + g + b) / 3;
          sy += l; sp += r - g; sq += (r + g) / 2 - b; syy += l * l;
          const o = (y + 1) * w + x + 1, up = o - w; Y[o] = Y[up] + sy; P[o] = P[up] + sp; Q[o] = Q[up] + sq; YY[o] = YY[up] + syy;
        }
      }
      const box = (S, x0, y0, x1, y1) => (S[y1 * w + x1] - S[y0 * w + x1] - S[y1 * w + x0] + S[y0 * w + x0]) / ((x1 - x0) * (y1 - y0));
      const line = (x, y0, y1, tall) => {   // how clearly is there a line here? 0..1
        let top = 0;
        for (let s = -2; s <= 2; s++) {
          const m = x + s, b = (S, a, z) => tall ? box(S, a, y0, z, y1) : box(S, y0, a, y1, z);
          if (m - 6 < 0 || m + 6 > n) continue;
          const l = b(Y, m - 6, m - 3), r = b(Y, m + 3, m + 6), dark = Math.min(l, r) - b(Y, m - 1, m + 1);
          const change = Math.abs(l - r) * 0.5 + Math.abs(b(P, m - 6, m - 3) - b(P, m + 3, m + 6)) + Math.abs(b(Q, m - 6, m - 3) - b(Q, m + 3, m + 6));
          top = Math.max(top, dark / 9, change / 45);
        }
        return Math.min(1, top);
      };
      for (const size of SIZES) {
        const cell = n * GUIDE * size / 3;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
          const x0 = half + dx * step - cell * 1.5, y0 = half + dy * step - cell * 1.5;
          if (x0 < 0 || y0 < 0 || x0 + cell * 3 > n || y0 + cell * 3 > n) continue;
          let rough = 0, worst = 0;
          for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
            const a = Math.round(x0 + (c + 0.25) * cell), b = Math.round(y0 + (r + 0.25) * cell), d = Math.round(cell * 0.5);
            const m = box(Y, a, b, a + d, b + d), sd = Math.sqrt(Math.max(0, box(YY, a, b, a + d, b + d) - m * m)); rough += sd / 9; worst = Math.max(worst, sd);
          }
          if (rough > 26) continue;
          let lines = 0, clear = 0;
          for (let i = 1; i <= 2; i++) for (let j = 0; j < 3; j++) {
            const p = Math.round(y0 + (j + 0.25) * cell), q = Math.round(y0 + (j + 0.75) * cell), a = line(Math.round(x0 + i * cell), p, q, true);
            const s = Math.round(x0 + (j + 0.25) * cell), t = Math.round(x0 + (j + 0.75) * cell), b = line(Math.round(y0 + i * cell), s, t, false);
            lines += a + b; clear += (a > 0.35) + (b > 0.35);
          }
          let edge = 0;
          for (let j = 0; j < 3; j++) {
            const p = Math.round(y0 + (j + 0.25) * cell), q = Math.round(y0 + (j + 0.75) * cell), s = Math.round(x0 + (j + 0.25) * cell), t = Math.round(x0 + (j + 0.75) * cell);
            edge += line(Math.round(x0), p, q, true) + line(Math.round(x0 + 3 * cell), p, q, true) + line(Math.round(y0), s, t, false) + line(Math.round(y0 + 3 * cell), s, t, false);
          }
          const score = lines / 12 + 0.35 * edge / 12 - rough / 22;
          if (!best || score > best.score) best = { score, clear, rough, worst, x0, y0, cell, angle };
        }
      }
    }
    if (!best) best = { score: 0, clear: 0, rough: 99, worst: 99, cell: n * GUIDE / 3, x0: half - n * GUIDE / 2, y0: half - n * GUIDE / 2, angle: 0 };
    // colours: the middle of each square, without its brightest part (a lamp's reflection)
    const cos = Math.cos(best.angle), sin = Math.sin(best.angle), cells = [];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      const px = [];
      for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) {
        const u = best.x0 + (c + 0.28 + 0.055 * i) * best.cell - half, v = best.y0 + (r + 0.28 + 0.055 * j) * best.cell - half;
        const sx = Math.min(n - 1, Math.max(0, Math.round(half + u * cos - v * sin))), sy = Math.min(n - 1, Math.max(0, Math.round(half + u * sin + v * cos))), k = (sy * n + sx) * 4;
        px.push([rgba[k], rgba[k + 1], rgba[k + 2]]);
      }
      px.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2]);
      const keep = px.slice(16, 57); cells.push([0, 1, 2].map(i => Math.round(keep.reduce((s, p) => s + p[i], 0) / keep.length)));
    }
    return { cube: best.clear >= 10 && best.rough < 13 && best.worst < 30, cells, grid: best };
  }

  // ---------- which colour is which ----------
  const TYPICAL_LAB = Object.fromEntries(Object.entries(TYPICAL).map(([f, c]) => [f, lab(c)]));
  // give every middle its own letter, so that all together fit best (this is what tells orange from red)
  function nameMiddles(mids) {
    let best = null, bestCost = Infinity;
    (function go(i, used, cost, out) {
      if (cost >= bestCost) return;
      if (i === mids.length) { best = out; bestCost = cost; return; }
      for (const f of FACES) if (!used.includes(f)) go(i + 1, used + f, cost + gap(mids[i], TYPICAL_LAB[f]) ** 2, out + f);
    })(0, '', 0, '');
    return best;
  }
  function names(sides) {
    const mids = sides.map(s => lab(s[4])), own = nameMiddles(mids);
    const ref = Object.fromEntries([...FACES].map(f => [f, own.includes(f) ? mids[own.indexOf(f)] : TYPICAL_LAB[f]]));
    return sides.map((s, i) => s.map((c, k) => { if (k === 4) return own[i]; const p = lab(c); return [...FACES].reduce((a, f) => gap(p, ref[f]) < gap(p, ref[a]) ? f : a); }).join(''));
  }
  // cheapest way to give each row its own column (Hungarian method)
  function match(cost) {
    const n = cost.length, u = new Array(n + 1).fill(0), v = new Array(n + 1).fill(0), p = new Array(n + 1).fill(0), way = new Array(n + 1).fill(0);
    for (let i = 1; i <= n; i++) {
      p[0] = i; let j0 = 0; const min = new Array(n + 1).fill(Infinity), used = new Array(n + 1).fill(false);
      do {
        used[j0] = true; const i0 = p[j0]; let delta = Infinity, j1 = 0;
        for (let j = 1; j <= n; j++) if (!used[j]) { const c = cost[i0 - 1][j - 1] - u[i0] - v[j]; if (c < min[j]) { min[j] = c; way[j] = j0; } if (min[j] < delta) { delta = min[j]; j1 = j; } }
        for (let j = 0; j <= n; j++) if (used[j]) { u[p[j]] += delta; v[j] -= delta; } else min[j] -= delta;
        j0 = j1;
      } while (p[j0]);
      do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
    }
    const out = []; for (let j = 1; j <= n; j++) out[p[j] - 1] = j - 1; return out;
  }
  // every colour is there exactly nine times: share the 48 other squares out over the six middles
  function shareOut(sides) {
    const own = nameMiddles(sides.map(s => lab(s[4]))), all = sides.flatMap((s, i) => s.map((c, k) => ({ p: lab(c), i, k })));
    const rest = all.filter(c => c.k !== 4); let ref = [...own].map((_, i) => lab(sides[i][4])), got;
    for (let round = 0; round < 4; round++) {
      got = match(rest.map(c => Array.from({ length: 48 }, (_, j) => gap(c.p, ref[j >> 3]) ** 2))).map(j => j >> 3);
      ref = ref.map((_, g) => { const mine = rest.filter((_, k) => got[k] === g).map(c => c.p).concat([lab(sides[g][4])]); return [0, 1, 2].map(d => mine.reduce((s, p) => s + p[d], 0) / mine.length); });
    }
    const letters = sides.map((_, i) => { const a = new Array(9); a[4] = own[i]; return a; }), info = [];
    rest.forEach((c, k) => { letters[c.i][c.k] = own[got[k]]; info.push({ i: c.i, k: c.k, letter: own[got[k]], cost: Object.fromEntries([...own].map((f, g) => [f, gap(c.p, ref[g]) ** 2])) }); });
    return { letters, info };
  }

  // ---------- fitting the six sides together ----------
  const spins = f => { const out = [f]; for (let i = 0; i < 3; i++) out.push(rotate(out[i])); return [...new Set(out.map(x => x.join('')))]; };
  const PIECES = (() => { const m = new Map(); C.STICKERS.forEach((s, i) => { const k = String(s.pos); m.has(k) ? m.get(k).push(i) : m.set(k, [i]); }); return [...m.values()].filter(p => p.length > 1); })();
  const nameOf = (s, p) => p.map(i => s[i]).sort().join(''), REAL = new Set(PIECES.map(p => nameOf(C.SOLVED, p)));
  const FIRST = PIECES.map(p => Math.max(...p.map(i => Math.floor(i / 9))));    // a piece can be checked once its last side is placed
  function assemble(letters) {      // all ways to turn the six sides so that they make a possible cube
    const by = {}; letters.forEach(l => { by[l[4]] = spins([...l]); }); const found = [];
    (function go(f, s) {
      if (f === 6) { if (!C.check(s)) found.push(s); return; }
      for (const side of by[FACES[f]]) { const t = s + side; if (PIECES.every((p, k) => FIRST[k] !== f || REAL.has(nameOf(t, p)))) go(f + 1, t); }
    })(0, '');
    return found;
  }
  function closest(letters) {       // no way fits: the one with the most real pieces
    const by = {}; letters.forEach(l => { by[l[4]] = spins([...l]); }); let best = null, most = -1;
    (function go(f, s, bad) {
      if (20 - bad <= most) return;
      if (f === 6) { best = s; most = 20 - bad; return; }
      for (const side of by[FACES[f]]) { const t = s + side, seen = new Set(); let b = bad; PIECES.forEach((p, k) => { if (FIRST[k] === f) { const n = nameOf(t, p); if (!REAL.has(n) || seen.has(n)) b++; seen.add(n); } }); go(f + 1, t, b); }
    })(0, '', 0);
    return best;
  }
  function fit(sides) {
    const { letters, info } = shareOut(sides);
    let states = assemble(letters);
    if (!states.length) {           // perhaps two squares were mixed up: try the likeliest swaps
      const swaps = [];
      info.forEach((a, i) => info.slice(i + 1).forEach(b => { if (a.letter !== b.letter) swaps.push([a.cost[b.letter] + b.cost[a.letter] - a.cost[a.letter] - b.cost[b.letter], a, b]); }));
      swaps.sort((x, y) => x[0] - y[0]);
      for (const [cost, a, b] of swaps.slice(0, 60)) {
        if (cost > 1800) break;
        const l = letters.map(x => x.slice()); l[a.i][a.k] = b.letter; l[b.i][b.k] = a.letter;
        states = assemble(l); if (states.length) break;
      }
    }
    if (!states.length) states = assemble(letters.map(l => [2, 1, 0, 5, 4, 3, 8, 7, 6].map(i => l[i])));   // some cameras send a mirror picture
    if (states.length) return { states, best: states[0], doubt: -1 };
    const best = closest(letters), wrong = [0, 0, 0, 0, 0, 0];
    for (const p of PIECES) if (!REAL.has(nameOf(best, p))) p.forEach(i => { wrong[Math.floor(i / 9)]++; });
    const unsure = letters.map((l, i) => wrong[FACES.indexOf(l[4])] * 1000 + info.filter(c => c.i === i).reduce((s, c) => s + c.cost[c.letter], 0) / 8);
    return { states: [], best, doubt: unsure.indexOf(Math.max(...unsure)) };
  }

  const api = { look, far, sameSide, middleGap, names, fit, GUIDE };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CubeScan = api;
})(typeof window !== 'undefined' ? window : globalThis);
