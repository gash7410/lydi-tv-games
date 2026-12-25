// Γέφυρα τηλεόρασης: δέχεται εντολές από το game-agkathis.js της εφαρμογής (χειριστήριο κινητού).
// Φορτώνει ΠΡΙΝ το game2.js. Δεν παίρνει ποτέ focus, ώστε το τηλεχειριστήριο να μένει στην εφαρμογή.
(function () {
  'use strict';
  const $ = (i) => document.getElementById(i), T = (window.__tvgame = { res: 720, end: null });
  let sel = null, moved = false, shown = false, cardT = 0, jt = 0, last = '', mv = { d: 0, v: 0 }, mvT = 0;
  const g = () => window.__g, inCard = () => !$('msg').hidden;
  const list = () => [...document.querySelectorAll('#msg button')].filter((b) => !b.disabled && !b.hidden && b.id !== 'mu');
  const reset = () => { sel = null; moved = false; cardT = performance.now(); };
  function release() { if (!g()) return; clearTimeout(jt); for (const k of 'LRJDX') g().press(k, 0); mv = { d: 0, v: 0 }; }
  function paint() {
    const c = inCard();
    document.body.classList.toggle('cardon', c);
    if (c && !shown) { reset(); release(); }
    shown = c;
    if (!c) return;
    const l = list();
    const mb = l.find((b) => b.id === 'mb');
    // όσο δεν έχει κουνηθεί ο μοχλός, διαλεγμένο είναι το κύριο κουμπί (ανάβει μόλις φορτώσει το παιχνίδι)
    if (!l.includes(sel) || (!moved && mb && sel !== mb)) { sel = mb || l[0] || null; if (sel) cardT = performance.now(); }
    document.querySelectorAll('#msg button.sel').forEach((b) => b !== sel && b.classList.remove('sel'));
    if (sel) sel.classList.add('sel');
  }
  function nav(dx, dy) {
    if (!sel) return;
    const a = sel.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    let best = null, bs = Infinity;
    for (const b of list()) {
      if (b === sel) continue;
      const r = b.getBoundingClientRect(), x = r.left + r.width / 2 - ax, y = r.top + r.height / 2 - ay;
      const f = dx ? x * dx : y * dy, o = Math.abs(dx ? y : x);
      if (f < 8 || (dx && o > a.height)) continue;
      const s = dx ? f + o * 2.5 : f * 5 + o; // πάνω/κάτω: πρώτα η πιο κοντινή σειρά
      if (s < bs) { bs = s; best = b; }
    }
    if (best) { sel = best; moved = true; paint(); }
  }
  function ok() {
    if (!sel || performance.now() - cardT < 450) return; // να μη χαθεί κάρτα από πάτημα άλματος
    const b = sel; reset(); b.click(); paint();
  }
  const tap = (k) => { g().press(k, 0); g().press(k, 1); setTimeout(() => g().press(k, 0), 80); };
  T.input = function (m) {
    if (!g() || window.__hold) return;
    if (inCard()) {
      if (m.type === 'jump') ok();
      else if (m.type === 'move') { const c = m.d !== mv.d || m.v !== mv.v; mv = { d: m.d || 0, v: m.v || 0 }; if (c && (mv.d || mv.v)) mv.d ? nav(mv.d, 0) : nav(0, mv.v); }
      return;
    }
    if (m.type === 'move') {
      const v = m.v || 0, d = m.d || 0; mvT = performance.now();
      g().press('L', d < 0); g().press('R', d > 0);
      if (v > 0 && !(mv.v > 0)) tap('D');
      mv = { d, v };
    } else if (m.type === 'jump') { // το κινητό στέλνει μόνο το πάτημα → πάντα ολόκληρο άλμα
      clearTimeout(jt); g().press('J', 0); g().press('J', 1); jt = setTimeout(() => g().press('J', 0), 300);
    } else if (m.type === 'dash') tap('X');
    else if (m.type === 'extra' && m.on) tap('D');
  };
  T.release = release;
  T.pause = () => { if (g() && !inCard() && g().s.state === 'play') $('ps').click(); };
  T.hold = (v) => { if (!!window.__hold !== v) { window.__hold = v; if (v) release(); } };
  T.info = () => {
    const s = g() ? g().s : { state: 'load', hp: 3, ol: 0, lv: 0 };
    return { card: inCard(), ready: !!(inCard() ? list().length : s.state !== 'load'), hp: Math.max(0, s.hp), ol: s.ol, lv: s.lv, choices: inCard() ? list().length : 0 };
  };
  // αργή τηλεόραση → μικρότερη ανάλυση ζωγραφικής (720 → 576 → 450 γραμμές)
  let pt = 0, n = 0, sum = 0;
  (function tick(t) {
    paint();
    if (!inCard() && mv.d && performance.now() - mvT > 1300) release(); // χάθηκε το κινητό με πατημένο μοχλό
    const dt = t - pt; pt = t;
    if (!inCard() && dt > 0 && dt < 250) { sum += dt; if (++n === 90) { if (sum / n > 26 && T.res > 450) T.res = T.res === 720 ? 576 : 450; T.ms = sum / n; n = sum = 0; } }
    requestAnimationFrame(tick);
  })(0);
})();
