// Κανόνες παιχνιδιού — καθαρή λογική, χωρίς γραφικά.
export const COLS = 9, ROWS = 9, RIVER = 4, BRIDGES = [1, 4, 8];
export const TYPES = {
  general:  { p: 8, n: 1, v: 10 },
  elite:    { p: 7, n: 2, v: 7 },
  rider:    { p: 6, n: 2, v: 6, range: 2 },
  hoplite:  { p: 5, n: 3, v: 4.5 },
  engineer: { p: 4, n: 2, v: 3.8 },
  archer:   { p: 3, n: 2, v: 4.5, act: 'shoot' },
  runner:   { p: 2, n: 2, v: 2.5, range: 9 },
  oracle:   { p: 1, n: 1, v: 3.5, act: 'reveal' },
  trap:     { p: 0, n: 2, v: 3, fixed: true },
  flag:     { p: 0, n: 1, v: 100, fixed: true },
};
export const ORDER = Object.keys(TYPES);
// Ζωγραφισμένα στην πίστα: ελιές (3,2) και (5,0), ερείπια σε δύο τετράγωνα (3,6-7) και (5,6-7).
export const OBST = [[3, 2], [3, 6], [3, 7], [5, 0], [5, 6], [5, 7]].map(([r, c]) => ({ r, c }));
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const NO_CAPTURE_LIMIT = 80;
export const idx = (r, c) => r * COLS + c;
export const rc = i => [Math.floor(i / COLS), i % COLS];
const inside = (r, c) => r >= 0 && c >= 0 && r < ROWS && c < COLS;
const obst = new Set(OBST.map(o => idx(o.r, o.c)));
export const walkable = (r, c) => inside(r, c) && !obst.has(idx(r, c)) && (r !== RIVER || BRIDGES.includes(c));

const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// Τυχαία αλλά λογική παράταξη: side 0 κάτω (σειρές 7-8), side 1 πάνω (σειρές 0-1).
export function formation(side) {
  const back = side ? 0 : ROWS - 1, front = side ? 1 : ROWS - 2, put = {}, free = () => [...Array(18).keys()].map(k => idx(k < 9 ? back : front, k % 9)).filter(i => !(i in put));
  const fc = Math.floor(Math.random() * 9);
  put[idx(back, fc)] = 'flag';
  const near = shuffle([[back, fc - 1], [back, fc + 1], [front, fc]].filter(([r, c]) => inside(r, c)));
  put[idx(...near[0])] = 'trap';
  const bluff = shuffle(free());
  put[Math.random() < .6 && near[1] ? idx(...near[1]) : bluff[0]] = 'trap';
  const take = (type, pref) => { const f = shuffle(free()); const i = f.find(x => rc(x)[0] === pref) ?? f[0]; put[i] = type; };
  take('general', Math.random() < .7 ? back : front); take('oracle', back);
  take('engineer', back); take('runner', front); take('elite', front); take('hoplite', front); take('hoplite', front);
  const rest = shuffle(['elite', 'rider', 'rider', 'hoplite', 'engineer', 'archer', 'archer', 'runner']);
  free().forEach((i, k) => put[i] = rest[k]);
  return Object.entries(put).map(([i, type]) => ({ type, pos: +i }));
}
export function newGame() {
  let id = 0; const pieces = [];
  for (const side of [0, 1]) for (const f of formation(side)) pieces.push({ id: id++, side, type: f.type, pos: f.pos, seen: false, moved: false, fast: false, dead: false });
  return { pieces, turn: 0, quiet: 0, ply: 0, winner: null, why: '', hist: [[], []] };
}
export const at = (s, pos) => s.pieces.find(p => !p.dead && p.pos === pos);

export function movesFor(s, p) {
  const T = TYPES[p.type], out = [];
  if (p.dead || T.fixed) return out;
  const [r, c] = rc(p.pos), h = s.hist[p.side];
  const stuck = h.length >= 4 && h.slice(-4).every(m => m.id === p.id) &&
    h[h.length - 1].to === h[h.length - 3].to && h[h.length - 2].to === h[h.length - 4].to ? h[h.length - 2].to : -1;
  for (const [dr, dc] of DIRS) {
    for (let k = 1; k <= (T.range || 1); k++) {
      const R = r + dr * k, C = c + dc * k; if (!walkable(R, C)) break;
      const o = at(s, idx(R, C));
      if (!o) { if (idx(R, C) !== stuck) out.push({ id: p.id, to: idx(R, C), kind: 'move' }); continue; }
      if (o.side !== p.side) out.push({ id: p.id, to: o.pos, kind: 'attack' });
      break;
    }
    if (T.act) {
      const R = r + dr * 2, C = c + dc * 2; if (!inside(R, C) || obst.has(idx(r + dr, c + dc))) continue;
      const o = at(s, idx(R, C)); if (!o || o.side === p.side) continue;
      if (T.act === 'reveal' ? !o.seen : (!o.seen || (TYPES[o.type].p <= 4 && !TYPES[o.type].fixed))) out.push({ id: p.id, to: o.pos, kind: T.act });
    }
  }
  return out;
}
export const allMoves = (s, side = s.turn) => s.pieces.filter(p => p.side === side).flatMap(p => movesFor(s, p));

// Αποτέλεσμα επίθεσης: 'win' | 'lose' | 'tie' | 'flag'
export function clash(a, d) {
  if (d === 'flag') return 'flag';
  if (d === 'trap') return a === 'engineer' ? 'win' : 'tie';
  if (a === 'oracle' && d === 'general') return 'win';
  const x = TYPES[a].p, y = TYPES[d].p;
  return x > y ? 'win' : x < y ? 'lose' : 'tie';
}
export const shotKills = t => !TYPES[t].fixed && TYPES[t].p <= 4;

export function apply(s, m) {
  const p = s.pieces.find(x => x.id === m.id), o = m.kind === 'move' ? null : at(s, m.to), ev = { ...m, from: p.pos, piece: p, target: o, res: null };
  const [r, c] = rc(p.pos), [R, C] = rc(m.to), dist = Math.abs(R - r) + Math.abs(C - c);
  s.quiet++; s.ply++;
  if (m.kind === 'move' || m.kind === 'attack') {
    p.moved = true;
    if (dist > 2) p.seen = true; else if (dist === 2) p.fast = true;
  }
  if (m.kind === 'move') p.pos = m.to;
  if (m.kind === 'attack') {
    ev.res = clash(p.type, o.type); p.seen = o.seen = true; s.quiet = 0;
    if (ev.res !== 'lose') o.dead = true;
    if (ev.res === 'lose' || ev.res === 'tie') p.dead = true; else p.pos = m.to;
    if (ev.res === 'flag') { s.winner = p.side; s.why = 'flag'; }
  }
  if (m.kind === 'shoot') { p.seen = o.seen = true; ev.res = shotKills(o.type) ? 'win' : 'blocked'; if (ev.res === 'win') { o.dead = true; s.quiet = 0; } }
  if (m.kind === 'reveal') { p.seen = o.seen = true; ev.res = 'seen'; }
  s.hist[p.side].push({ id: p.id, to: p.pos }); if (s.hist[p.side].length > 6) s.hist[p.side].shift();
  s.turn = 1 - s.turn;
  if (s.winner === null) {
    if (!allMoves(s).length) { const other = allMoves(s, 1 - s.turn).length; s.winner = other ? 1 - s.turn : -1; s.why = 'stuck'; }
    else if (s.quiet >= NO_CAPTURE_LIMIT) { const f = strength(s, 0) - strength(s, 1); s.winner = f > 0 ? 0 : f < 0 ? 1 : -1; s.why = 'time'; }
  }
  return ev;
}
export const strength = (s, side) => s.pieces.filter(p => p.side === side && !p.dead).reduce((a, p) => a + TYPES[p.type].p, 0);
