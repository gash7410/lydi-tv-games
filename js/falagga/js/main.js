import * as R from './rules.js';
import * as V from './view.js';
import * as A from './audio.js';
import { chooseMove } from './ai.js';
const $ = q => document.querySelector(q), show = (q, on) => $(q).hidden = !on;
const NAME = { general: ['Βασιλιάς', 'Στρατηγός'], elite: 'Επίλεκτος', rider: 'Ιππέας', hoplite: 'Οπλίτης', engineer: 'Μηχανικός', archer: 'Τοξότης', runner: 'Δρομέας', oracle: 'Μάντισσα', trap: 'Παγίδα', flag: 'Λάβαρο' };
const TXT = { general: 'Ο ισχυρότερος. Πρόσεχε τη Μάντισσα.', elite: 'Χάνει μόνο από τον αρχηγό.', rider: 'Κινείται έως 2 τετράγωνα σε ευθεία.', hoplite: 'Η ραχοκοκαλιά του στρατού.', engineer: 'Εξουδετερώνει παγίδες χωρίς να χαθεί.', archer: 'Χτυπά στα 2 τετράγωνα. Ρίχνει όποιον έχει έως 4.', runner: 'Τρέχει όσο θέλει σε ευθεία.', oracle: 'Αποκαλύπτει εχθρό στα 2 τετράγωνα. Αν επιτεθεί στον αρχηγό, τον νικά.', trap: 'Δεν κινείται. Παίρνει μαζί της όποιον την πατήσει.', flag: 'Δεν κινείται. Αν το χάσεις, χάνεις.' };
const name = (t, f) => Array.isArray(NAME[t]) ? NAME[t][f] : NAME[t];
const SIDE = ['Σπάρτη', 'Αθήνα'], THE = ['η Σπάρτη', 'η Αθήνα'];
// Έκδοση για την τηλεόραση: όλες οι κινήσεις έρχονται από το κινητό (window.__tvgame), εδώ φαίνονται πίστα και μονομαχίες.
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
let s, fac = [0, 1], level = +(store.get('kf-level') ?? 1), phase = 'load', sel = null, busy = false, run = 0, tip = 0, fighting = false, board = '', last = [], note = ['', ''], err = '';
const alive = r => r === run, api = window.__tvgame = { ready: false };
const save = () => store.set('kf-save3', JSON.stringify({ s, fac, level })), drop = () => { try { localStorage.removeItem('kf-save3'); } catch {} };
const saved = () => { try { const o = JSON.parse(store.get('kf-save3')); return o && o.s && o.s.pieces.length ? o : null; } catch { return null; } };
const fx = (t, v) => api.onFx && api.onFx(t, v);
const info = (b = '', t = '') => { note = [b, t]; banner(); };
const desc = p => info(name(p.type, fac[p.side]) + (R.TYPES[p.type].p ? ' ' + R.TYPES[p.type].p : ''), TXT[p.type]);
// Τι βλέπει το κινητό: ένα γράμμα ανά τετράγωνο. a-j δικά μου, A-J δικά μου που τα είδε ο εχθρός, k-t γνωστός εχθρός, ? άγνωστος, ! άγνωστος που έχει κινηθεί.
function snap() {
  const b = Array(R.COLS * R.ROWS).fill('.');
  for (const p of s.pieces) if (!p.dead) { const k = R.ORDER.indexOf(p.type); b[p.pos] = p.side ? (p.seen ? String.fromCharCode(107 + k) : p.moved ? '!' : '?') : String.fromCharCode((p.seen ? 65 : 97) + k); }
  board = b.join('');
}
function banner() {
  const b = $('#banner'), mine = !s || s.turn === 0; b.className = ''; b.textContent = '';
  if (phase === 'end') b.textContent = 'Τέλος μάχης';
  else if (note[0] || note[1]) { if (note[0]) { const x = document.createElement('b'); x.textContent = note[0]; b.append(x, '  '); } b.append(note[1]); }
  else if (phase === 'setup') b.textContent = 'Στήσε τον στρατό σου';
  else { b.textContent = mine ? 'Σειρά σου' : `Παίζει ${THE[fac[1]]}`; if (!mine) b.className = 'foe f' + fac[1]; }
}
function hud() {
  const mine = s.turn === 0; banner(); snap();
  $('.me').classList.toggle('on', phase === 'play' && mine); $('.foe').classList.toggle('on', phase === 'play' && !mine);
  for (const [q, l, i] of [['#nMe', '#lost', 0], ['#nFoe', '#taken', 1]]) {
    $(q).textContent = s.pieces.filter(p => p.side === i && !p.dead).length;
    $(l).innerHTML = R.ORDER.map(t => { const n = s.pieces.filter(p => p.side === i && p.dead && p.type === t).length; return n ? `<div><img src="${V.art(fac[i], t)}" alt=""><i>${n}</i></div>` : ''; }).join('');
  }
}
// Μουσική: τίτλος και στήσιμο, μάχη, και άλλο κομμάτι όταν έχει πέσει το ένα τρίτο των πιονιών
const score = () => A.music(phase === 'title' || phase === 'setup' ? 'title' : s.pieces.filter(p => p.dead).length * 3 >= s.pieces.length ? 'late' : 'battle');
const SETUP = ['', 'Άγγιξε δύο πιόνια για να αλλάξουν θέση'];
function enter() { run++; busy = fighting = false; sel = null; last = []; note = ['', '']; show('#title', false); show('#duel', false); show('#hud', true); $('#pMe').src = `assets/port${fac[0]}.webp`; $('#pFoe').src = `assets/hood${fac[1]}.webp`; V.build(s, fac); hud(); score(); }
function start(f) { fac = [f, 1 - f]; s = R.newGame(); phase = 'setup'; tip = 0; enter(); info(...SETUP); A.play('drum'); }
function resume() { const o = saved(); if (!o) return drop(); s = o.s; fac = o.fac; level = o.level; phase = 'play'; enter(); myTurn(); }
function home() { run++; phase = 'title'; busy = fighting = false; sel = null; note = ['', '']; score(); show('#hud', false); show('#duel', false); show('#title', true); }
function myTurn() {
  sel = null; note = ['', '']; hud(); V.clear(); V.hint(new Set(R.allMoves(s, 0).map(m => m.id))); const left = R.NO_CAPTURE_LIMIT - s.quiet;
  if (left <= 20) info('', `Χωρίς μάχη σε ${left} κινήσεις, κερδίζει ο ισχυρότερος στρατός.`); else if (tip < 1) { info('Σειρά σου', 'Στείλε τα πιόνια σου προς τις γέφυρες.'); tip++; }
}
// Ο παίκτης άγγιξε ένα τετράγωνο στο κινητό
function tap(cell) {
  if (fighting) { fast = true; skip?.(); return; }
  if (busy || !s || !(cell >= 0 && cell < R.COLS * R.ROWS) || (phase !== 'setup' && phase !== 'play') || (phase === 'play' && s.turn)) return;
  const hit = R.at(s, cell);
  if (phase === 'setup') {
    if (hit?.side !== 0) return;
    if (sel && sel !== hit) { const a = sel, x = a.pos; a.pos = hit.pos; hit.pos = x; V.clear(); V.go(a, a.pos, 1); V.go(hit, hit.pos, 1); sel = null; A.play('step'); info(...SETUP); snap(); }
    else if (sel === hit) { sel = null; V.clear(); info(...SETUP); } else { sel = hit; V.select(hit.id, []); A.play('pick'); desc(hit); }
    return;
  }
  const m = sel && R.movesFor(s, sel).find(m => m.to === cell); if (m) return void turn(m);
  if (hit?.side === 0) {
    if (hit === sel) return myTurn();
    const list = R.movesFor(s, hit); sel = hit; V.select(hit.id, list); A.play(list.length ? 'pick' : 'bad'); desc(hit); if (!list.length) { if (!R.TYPES[hit.type].fixed) info(note[0], 'Τώρα είναι μπλοκαρισμένος. Διάλεξε άλλον.'); }
  } else if (hit) { sel = null; V.clear(); V.hint(new Set(R.allMoves(s, 0).map(m => m.id))); hit.seen ? desc(hit) : info('Άγνωστος εχθρός', hit.moved ? 'Έχει κινηθεί, άρα δεν είναι παγίδα ούτε λάβαρο.' : 'Δεν έχει κινηθεί ακόμα.'); A.play('pick'); }
  else myTurn();
}
async function turn(m) {
  const me = run; busy = true; sel = null; V.clear(); note = ['', ''];
  await act(m); if (!alive(me)) return;
  while (s.winner === null && s.turn === 1) { note = ['', '']; hud(); await wait(520); if (!alive(me)) return; await act(chooseMove(s, level)); if (!alive(me)) return; }
  if (s.winner !== null) { finish(); return; }
  save(); busy = false; score(); myTurn();
}
async function act(m) {
  const me = run, p = s.pieces.find(x => x.id === m.id), o = m.kind === 'move' ? null : R.at(s, m.to), was = [p.seen, o?.seen], from = p.pos, ev = R.apply(s, m);
  V.setLast(from, m.to); last = [from, m.to];
  if (m.kind === 'move') { snap(); await V.go(p, m.to); A.play('step'); V.look1(p); }
  else if (m.kind === 'attack') {
    fighting = true; await V.lunge(p, m.to); if (!alive(me)) return; await duel(p, o, was, ev.res); if (!alive(me)) return; fighting = false;
    if (o.dead) V.gone(o); if (p.dead) V.gone(p); else if (p.pos === m.to) await V.go(p, m.to, 1); else await V.go(p, from, 1); V.look1(p); V.look1(o);
  } else {
    const who = name(p.type, fac[p.side]), t = name(o.type, fac[o.side]);
    if (m.kind === 'shoot') { A.play('shoot'); await V.arrow(from, m.to); if (o.dead) { A.play('fall'); V.gone(o); } else A.play('clash'); info(who, o.dead ? `Το βέλος βρήκε στόχο. Έπεσε: ${t}.` : `Το βέλος αποκρούστηκε. Είναι: ${t}.`); if (o.side === 0) fx(o.dead ? 'Σε χτύπησε τοξότης!' : 'Απέκρουσες βέλος', 120); }
    else { A.play('magic'); await V.glow(m.to); info(who, `Αποκάλυψε ${o.side ? 'εχθρό' : 'δικό σου πιόνι'}. Είναι: ${t}.`); }
    V.look1(p); V.look1(o); hud(); await wait(1700); if (!alive(me)) return; note = ['', ''];
  }
  hud();
}
let skip = null; const wait = d => new Promise(ok => { const t = setTimeout(done, d); function done() { clearTimeout(t); if (skip === done) skip = null; ok(); } skip = done; });
let fast = false;
async function duel(a, d, was, res) {
  const me = run, D = $('#duel'); fast = false; const mine = a.side ? d : a, foe = a.side ? a : d; // ο παίκτης πάντα αριστερά
  const slot = (q, p, wasSeen, right) => { const e = $(q), f = fac[p.side], u = e.children[0], k = e.children[1], n = R.TYPES[p.type].p; e.getAnimations({ subtree: true }).forEach(x => x.cancel()); u.src = V.art(f, p.type); k.src = `assets/cloak${f}.webp`; u.className = 'u' + ((f === 0) === right ? ' flip' : ''); const hid = !wasSeen && p.side === 1; k.hidden = !hid; u.style.opacity = hid ? 0 : 1; e.children[2].textContent = n || '✕'; e.children[2].style.opacity = e.children[3].style.opacity = hid ? 0 : 1; e.children[3].textContent = name(p.type, f); return { e, u, k, hid, p }; };
  const L = slot('.ft.l', mine, was[a === mine ? 0 : 1], false), Q = slot('.ft.r', foe, was[a === foe ? 0 : 1], true), Ve = $('#verdict'); Ve.getAnimations().forEach(x => x.cancel()); Ve.textContent = ''; show('#duel', true);
  const an = (e, k, d, o = {}) => e.animate(k, { duration: fast ? 60 : d, fill: 'forwards', easing: 'cubic-bezier(.2,.8,.2,1)', ...o });
  an(D, [{ opacity: 0 }, { opacity: 1 }], 180); $('.ray').animate([{ rotate: '0deg' }, { rotate: '30deg' }], { duration: 6000 });
  an(L.e, [{ transform: 'translateX(-90%)', opacity: 0 }, { transform: 'translateX(-6%)', opacity: 1 }], 420); an(Q.e, [{ transform: 'translateX(90%)', opacity: 0 }, { transform: 'translateX(6%)', opacity: 1 }], 420); A.play('drum');
  await wait(620); if (!alive(me)) return;
  if (Q.hid) {
    A.play('cloth'); an(Q.k, [{ transform: 'none', opacity: 1 }, { transform: 'translate(14%,-22%) rotate(9deg) scale(1.35)', opacity: 0 }], 480); Q.u.style.opacity = 1; for (const x of [Q.e.children[2], Q.e.children[3]]) x.style.opacity = 1; an(Q.u, [{ filter: 'brightness(3)' }, { filter: 'brightness(1)' }], 500);
    const b = Q.e.getBoundingClientRect(); for (let i = 0; i < 22; i++) { const x = document.createElement('i'), z = innerHeight * (.01 + Math.random() * .035); x.className = 'shard'; x.style.cssText = `left:${b.x + b.width * (.3 + Math.random() * .4)}px;top:${b.y + b.height * (.2 + Math.random() * .6)}px;width:${z}px;height:${z * .6}px;background:${fac[1] ? '#23489f' : '#8d1c26'}`; D.append(x); x.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${(Math.random() - .3) * 420}px,${-60 - Math.random() * 240}px) rotate(${Math.random() * 700}deg)`, opacity: 0 }], { duration: 700 + Math.random() * 500, easing: 'ease-out' }).onfinish = () => x.remove(); }
    await wait(800); if (!alive(me)) return;
  }
  const atk = a === mine ? L : Q, sg = atk === L ? 1 : -1; an(atk.e, [{ transform: `translateX(${-6 * sg}%)` }, { transform: `translateX(${-18 * sg}%)`, offset: .45 }, { transform: `translateX(${22 * sg}%)` }], 340, { easing: 'ease-in' });
  await wait(330); if (!alive(me)) return;
  A.play(d.type === 'trap' && res === 'tie' ? 'boom' : d.type === 'flag' ? 'cloth' : 'clash'); $('.boom').animate([{ opacity: 1, transform: 'scale(.2)' }, { opacity: 0, transform: 'scale(1.5)' }], { duration: 460 }); D.animate([{ transform: 'translate(9px,-6px)' }, { transform: 'translate(-8px,5px)' }, { transform: 'translate(4px,2px)' }, { transform: 'none' }], { duration: 260 });
  const fall = (x, dir) => an(x.e, [{ transform: `translateX(${6 * dir}%)`, filter: 'none', opacity: 1 }, { transform: `translate(${26 * dir}%,24%) rotate(${34 * dir}deg)`, filter: 'grayscale(1) brightness(.4)', opacity: 0 }], 620, { easing: 'ease-in' });
  if (L.p.dead) fall(L, -1); else an(L.e, [{ transform: 'translateX(8%)' }, { transform: 'translateX(0) scale(1.08)' }], 420); if (Q.p.dead) fall(Q, 1); else an(Q.e, [{ transform: 'translateX(-8%)' }, { transform: 'translateX(0) scale(1.08)' }], 420);
  Ve.textContent = res === 'flag' ? (foe.dead ? 'Πήρες το λάβαρο!' : 'Έχασες το λάβαρο!') : mine.dead && foe.dead ? 'Πέφτουν και οι δύο' : foe.dead ? 'Κέρδισες τη μάχη' : 'Έχασες τη μάχη';
  fx(Ve.textContent, foe.dead && !mine.dead ? 40 : 160); an(Ve, [{ opacity: 0, transform: 'scale(1.7)' }, { opacity: 1, transform: 'none' }], 260); setTimeout(() => A.play('fall'), 260);
  await wait(1150); if (!alive(me)) return; await an(D, [{ opacity: 1 }, { opacity: 0 }], 180).finished; show('#duel', false); V.quake(.08);
}
function finish() {
  phase = 'end'; drop(); for (const p of s.pieces) if (!p.dead) { p.seen = true; V.look1(p); } hud(); const me = run, w = s.winner;
  const n = Math.ceil(s.ply / 2), left = s.pieces.filter(p => p.side === 0 && !p.dead).length;
  const why = (s.why === 'flag' ? (w ? 'Ο εχθρός πήρε το λάβαρό σου' : 'Πήρες το εχθρικό λάβαρο') : s.why === 'time' ? 'Οι στρατοί σταμάτησαν να πολεμούν και μέτρησε η δύναμη' : 'Δεν υπήρχε άλλη κίνηση') + ` σε ${n} γύρους. Σου έμειναν ${left} πιόνια.`;
  A.music(w === 0 ? 'win' : null); if (w !== 0) A.play('lose');
  setTimeout(() => { if (alive(me)) api.onEnd && api.onEnd({ w, me: SIDE[fac[0]], foe: THE[fac[1]], foeHex: fac[1] ? '#7ea6ff' : '#ff7d7d', why }); }, 1800);
}
Object.assign(api, {
  tap: c => { A.unlock(); tap(c | 0); },
  cmd(c, v) {
    A.unlock();
    if (c === 'skip') { if (fighting) { fast = true; skip?.(); } }
    else if (phase === 'title') { if (c === 'army') start(v ? 1 : 0); else if (c === 'level') { level = v ? 1 : 0; store.set('kf-level', level); A.play('pick'); } else if (c === 'cont') resume(); }
    else if (phase === 'setup') { if (c === 'mix') { s = R.newGame(); sel = null; V.build(s, fac); A.play('step'); hud(); info(...SETUP); } else if (c === 'go') { V.clear(); phase = 'play'; save(); A.play('drum'); score(); myTurn(); } }
  },
  home,
  info() {
    const o = { ph: err ? 'err' : fighting ? 'duel' : phase, lv: level }; if (phase === 'title') o.cont = !!saved();
    if (!s || phase === 'title' || phase === 'load') return o;
    const mine = phase === 'play' && !busy && s.turn === 0;
    return Object.assign(o, { me: fac[0], b: board, my: mine, sel: sel ? sel.pos : -1, mv: sel && mine ? R.movesFor(s, sel).map(m => [m.to, m.kind[0]]) : [], can: mine && !sel ? [...new Set(R.allMoves(s, 0).map(m => m.id))].map(id => s.pieces.find(p => p.id === id).pos) : [], last, note });
  },
});
V.init().then(() => { $('#load').style.opacity = 0; setTimeout(() => show('#load', false), 400); A.unlock(); home(); api.ready = true; }).catch(e => { console.error(e); err = String(e && e.message || e); $('#load').textContent = 'Κάτι δεν φορτώθηκε. Βγες και ξαναμπές στο παιχνίδι.'; });
if (location.hash === '#test') window.__t = { get s() { return s; }, get busy() { return busy; }, get phase() { return phase; }, R, A };
