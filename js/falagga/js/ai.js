// Αντίπαλος: βλέπει ΜΟΝΟ ό,τι θα έβλεπε ένας άνθρωπος (δεν κρυφοκοιτάζει τα κρυμμένα πιόνια).
import { TYPES, ORDER, COLS, ROWS, idx, rc, walkable, allMoves, clash, shotKills } from './rules.js';
const N = COLS * ROWS, D = [];
for (let s = 0; s < N; s++) {
  const d = Array(N).fill(99); d[s] = 0; const q = [s];
  while (q.length) { const [r, c] = rc(q[0]), k = d[q.shift()]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (walkable(r + a, c + b) && d[idx(r + a, c + b)] === 99) { d[idx(r + a, c + b)] = k + 1; q.push(idx(r + a, c + b)); } }
  D.push(d);
}
const V = t => t === 'flag' ? 60 : TYPES[t].v;

function beliefs(s, me) {
  const left = Object.fromEntries(ORDER.map(t => [t, TYPES[t].n])), foes = s.pieces.filter(p => p.side !== me);
  for (const p of foes) if (p.dead || p.seen) left[p.type]--;
  const map = new Map();
  for (const p of foes) {
    if (p.dead) continue;
    if (p.seen) { map.set(p.id, { [p.type]: 1 }); continue; }
    const back = rc(p.pos)[0] === (me ? ROWS - 1 : 0), b = {}; let sum = 0;
    for (const t of ORDER) {
      let w = left[t]; if (w <= 0) continue;
      if (TYPES[t].fixed && p.moved) continue;
      if (p.fast && t !== 'rider' && t !== 'runner') continue;
      if (t === 'flag') w *= back ? 2.5 : .15; if (t === 'trap' && back) w *= 1.5;
      if (TYPES[t].fixed) w *= 1 + Math.min(2, s.ply / 40);
      b[t] = w; sum += w;
    }
    for (const t in b) b[t] /= sum; map.set(p.id, b);
  }
  return map;
}
// Πόσο καλή είναι η θέση μου (απειλές, προέλαση, άμυνα λαβάρου).
function posture(mine, foes, B, seenByFoe) {
  let sc = 0; const flag = mine.find(p => p.type === 'flag');
  for (const p of mine) {
    if (p.type === 'flag') continue;
    let danger = 0, chance = 0;
    for (const f of foes) {
      const d = D[p.pos][f.pos], b = B.get(f.id);
      if (d === 1) {
        let lose = 0, gain = 0;
        for (const t in b) { if (!TYPES[t].fixed) { const r = clash(t, p.type); if (r === 'win') lose += b[t]; else if (r === 'tie') lose += b[t] * .4; } if (!TYPES[p.type].fixed) { const r = clash(p.type, t); if (r === 'win' || r === 'flag') gain += b[t] * Math.min(14, V(t)); } }
        danger = Math.max(danger, lose * V(p.type) * (seenByFoe(p) ? .9 : .5)); chance = Math.max(chance, gain * .22);
      }
      if (!TYPES[p.type].fixed && d < 99) {
        let pull = 0; for (const t in b) { const r = clash(p.type, t); if (r === 'win') pull += b[t] * V(t) * .5; else if (r === 'flag') pull += b[t] * 26; else if (r === 'lose') pull -= b[t] * V(p.type) * .35; else pull -= b[t] * V(p.type) * .12; }
        if (pull > 0) chance = Math.max(chance, pull * .5 / (d + 1.5));
      }
    }
    sc += chance - danger;
  }
  if (flag) for (const f of foes) { const d = D[flag.pos][f.pos], b = B.get(f.id); let mob = 0; for (const t in b) if (!TYPES[t].fixed) mob += b[t]; if (d <= 3) sc -= mob * [0, 14, 4, 1.2][d]; }
  return sc;
}
export function chooseMove(s, level = 1) {
  const me = s.turn, B = beliefs(s, me), mine = s.pieces.filter(p => p.side === me && !p.dead), foes = s.pieces.filter(p => p.side !== me && !p.dead);
  const seen = p => p.seen, base = posture(mine, foes, B, seen), hist = s.hist[me];
  let best = null, bs = -1e9;
  for (const m of allMoves(s)) {
    const p = mine.find(x => x.id === m.id), o = m.kind === 'move' ? null : foes.find(x => x.pos === m.to);
    let sc = 0;
    if (m.kind === 'move') {
      sc = posture(mine.map(x => x === p ? { ...x, pos: m.to } : x), foes, B, seen) - base;
      if (!p.moved) sc -= .12; if (hist.some(h => h.id === p.id && h.to === m.to)) sc -= .9 + s.quiet * .01;
      if (Math.abs(rc(m.to)[0] - rc(p.pos)[0]) + Math.abs(rc(m.to)[1] - rc(p.pos)[1]) > 2) sc -= .5;
      sc += (me ? 1 : -1) * (rc(m.to)[0] - rc(p.pos)[0]) * .12;
    } else {
      const b = B.get(o.id);
      for (const t in b) {
        const w = b[t]; let g = 0;
        if (m.kind === 'attack') { const r = clash(p.type, t); g = r === 'win' ? V(t) + (o.seen ? 0 : .6) - (p.seen ? 0 : V(p.type) * .1) : r === 'flag' ? 200 : r === 'lose' ? -V(p.type) + (o.seen ? 0 : 1.4) : V(t) - V(p.type); }
        else if (m.kind === 'shoot') g = (shotKills(t) ? V(t) : .9) - (p.seen ? 0 : .8);
        else g = 1.5 - (p.seen ? 0 : .7);
        sc += w * g;
      }
      sc += s.quiet * .02;
      // Μετά την επίθεση: μένω εκτεθειμένος;
      const rest = foes.filter(x => x !== o), after = posture(mine.map(x => x === p && m.kind === 'attack' ? { ...x, pos: m.to, seen: true } : x), rest, B, seen) - posture(mine, rest, B, seen);
      sc += after * .5;
    }
    sc += Math.random() * (level ? .12 : 2.6);
    if (sc > bs) { bs = sc; best = m; }
  }
  return best;
}
