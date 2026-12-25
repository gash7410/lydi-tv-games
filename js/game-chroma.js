// «Χρωμοφύλλα»: παιχνίδι με χρωματιστά φύλλα (ξεφορτώσου πρώτος τα φύλλα σου).
// Η τηλεόραση είναι το τραπέζι· κάθε κινητό δείχνει τα φύλλα του παίκτη (ίδια λογική με την Ξερή).
// Ρίχνεις φύλλο με ίδιο χρώμα ή ίδιο νούμερο/σύμβολο με το πάνω φύλλο, ή ένα «Ουράνιο τόξο».
// Αν δεν έχεις, τραβάς ένα· αν κάνει, το παίζεις, αλλιώς «ΠΑΣΟ».
// Ειδικά φύλλα: ⊘ χάνει σειρά ο επόμενος, ⇄ αλλάζει φορά, +2 / +4 τραβάει ο επόμενος και χάνει σειρά,
// Ουράνιο τόξο: διαλέγεις χρώμα. Όταν σου μένει ένα φύλλο πάτα «ΤΕΛΕΥΤΑΙΟ!»· αν το ξεχάσεις, οι άλλοι βλέπουν
// «ΠΙΑΣ' ΤΟΝ!» στο κινητό τους: αν σε προλάβουν τραβάς 2, αν το πεις εσύ πρώτος (ή δεν σε πιάσει κανείς) γλιτώνεις.
// Όποιος περιμένει στέλνει ατάκες, που βγαίνουν σε συννεφάκι πάνω από τη θέση του.
(function () {
  'use strict';
  const { Base, U } = Mini;

  const COLS = ['R', 'Y', 'G', 'B'];
  const CC = window.ChromaCards, CHEX = CC.HEX;
  const CNAME = { R: 'Κόκκινο', Y: 'Κίτρινο', G: 'Πράσινο', B: 'Μπλε' };
  const VALS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'S', 'V', 'D'];
  const HAND = 7;
  const TURN_SEC = 60;
  const GRACE = 1.3;    // χρόνος για να πεις «ΤΕΛΕΥΤΑΙΟ!» πριν μπορούν να σε πιάσουν
  const CATCH = 6;      // μετά, για τόσα δευτ. οι άλλοι μπορούν να σε πιάσουν
  const SAYS = ['Χα χα!', 'Άντε, παίξε!', 'Ωχ, όχι!', 'Μπράβο!'];
  const SAY_SEC = 2.6, SAY_GAP = 1.5;
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // κωδικός φύλλου: «R5.17» (χρώμα + αξία + μοναδικός αριθμός) · «W.3» ουράνιο τόξο · «F.7» +4
  const base = (c) => String(c).split('.')[0];
  const colOf = (c) => { const b = base(c); return COLS.includes(b[0]) ? b[0] : null; };
  const valOf = (c) => { const b = base(c); return COLS.includes(b[0]) ? b.slice(1) : b; };
  const isWild = (c) => !colOf(c);
  const pts = (c) => { const v = valOf(c); return isWild(c) ? 50 : /\d/.test(v) ? +v : 20; };

  // ---------- εικόνα τραπεζιού, λάμψεις, σκιά φύλλου (φτιάχνονται μία φορά) ----------
  const table = new Image();
  let tableOk = false;
  const loadTable = (cb) => { if (table.src) return; table.onload = () => { tableOk = true; cb(); }; table.src = 'img/chroma/table.webp'; };
  const glows = {};
  function glow(hex) {
    if (glows[hex]) return glows[hex];
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, U.rgba(hex, 0.85)); g.addColorStop(0.45, U.rgba(hex, 0.42)); g.addColorStop(1, U.rgba(hex, 0));
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    return (glows[hex] = c);
  }
  let shadowC = null;
  function cardShadow() {
    if (shadowC) return shadowC;
    shadowC = document.createElement('canvas'); shadowC.width = 123; shadowC.height = 165;
    const x = shadowC.getContext('2d'); x.shadowColor = 'rgba(20,0,14,.75)'; x.shadowBlur = 12; x.shadowOffsetX = 400;
    x.fillStyle = '#000'; U.rr(x, 14 - 400, 14, 95, 137, 13); x.fill();
    return shadowC;
  }

  class ChromaGame extends Base {
    constructor(c, h) { super(c, h); this.WIN = 0; }

    setup() {
      CC.load(); loadTable(() => { this.bg = null; });
      this.petals = []; this.landT = this.shakeT = -9;
      let k = 0;
      this.deck = [];
      for (const col of COLS) for (const v of VALS) for (let i = 0; i < (v === '0' ? 1 : 2); i++) this.deck.push(`${col}${v}.${k++}`);
      for (let i = 0; i < 4; i++) { this.deck.push(`W.${k++}`); this.deck.push(`F.${k++}`); }
      shuffle(this.deck);
      this.parts.forEach((p) => { p.hand = []; p.score = 0; p.status = ''; p.called = false; p.lastAt = 0; p.open = false; p.say = null; p.drawn = 0; p.played = 0; });
      this.pile = []; this.color = null; this.dir = 1;
      this.cur = (Math.random() * this.parts.length) | 0;
      this.flying = []; this.pop = null; this.tid = 0; this.phase = 'deal'; this.drew = null;
      this.dirSpin = 0; this.colT = -9;
      this.deal();
    }

    mk(c, col) { return { c, col, rot: U.rand(-0.3, 0.3), dx: U.rand(-1.4, 1.4), dy: U.rand(-1.2, 1.2) }; }
    top() { return this.pile.length ? this.pile[this.pile.length - 1].c : null; }
    sortHand(p) {
      const o = (c) => (isWild(c) ? 4 + (valOf(c) === 'F' ? 1 : 0) : COLS.indexOf(colOf(c))) * 20 + VALS.indexOf(valOf(c));
      p.hand.sort((a, b) => o(a) - o(b));
    }
    ok(c) {
      if (!c) return false;
      if (isWild(c)) return true;
      const t = this.top();
      return colOf(c) === this.color || (!!t && !isWild(t) && valOf(c) === valOf(t));
    }

    // ---------- μοίρασμα ----------
    deal() {
      const n = this.parts.length;
      this.banner('Μοιράζω!', '#fff');
      this.sfx('blip');
      let k = 0;
      for (let j = 0; j < HAND; j++) for (let i = 0; i < n; i++) {
        const p = this.parts[(this.cur + i) % n];
        this.flyTo(p, this.deck.pop(), k++ * 0.06);
      }
      this.changed();
      this.after(k * 0.06 + 0.6, () => {
        if (!this.running) return;
        // πρώτο φύλλο στο τραπέζι: πάντα αριθμός
        const i = this.deck.findIndex((c) => /\d/.test(valOf(c)));
        const c = this.deck.splice(i, 1)[0], e = this.mk(c, colOf(c)), d = this.deckPos(), pc = this.pilePos();
        this.sfx('throw');
        this.fly({ c, face: true, x0: d.x, y0: d.y, x1: pc.x, y1: pc.y, dur: 0.5, s0: 0.9, s1: 1, r1: e.rot,
          done: () => { this.pile.push(e); this.landT = this.time; this.setColor(e.col); this.petalBurst(e.col, 14); this.changed(); this.after(0.6, () => this.running && this.startTurn()); } });
      });
    }

    flyTo(p, c, delay = 0, cb) {
      if (!c) return;
      const d = this.deckPos(), s = this.seatPos(p);
      this.fly({ c, face: false, x0: d.x, y0: d.y, x1: s.x + this.vh * 6, y1: s.y - this.vh * 3, delay, dur: 0.34, s0: 0.9, s1: 0.34,
        done: () => { p.hand.push(c); this.sortHand(p); this.changed(); cb && cb(); } });
    }

    // τραβάει ένα φύλλο από την τράπουλα (ανακατεύει το τραπέζι αν τελείωσε)
    pull() {
      if (!this.deck.length && this.pile.length > 1) {
        const keep = this.pile.pop();
        this.deck = shuffle(this.pile.map((e) => e.c));
        this.pile = [keep];
        this.banner('Ανακάτεμα! 🔀', '#fff');
        this.sfx('pump');
      }
      return this.deck.pop() || null;
    }

    give(p, k, cb) {
      let got = 0;
      for (let i = 0; i < k; i++) {
        const c = this.pull();
        if (!c) break;
        got++; p.drawn++;
        this.flyTo(p, c, i * 0.14);
      }
      p.called = false; this.noCatch(p);
      this.changed();
      this.after(got * 0.14 + 0.45, () => cb && cb());
      return got;
    }

    setColor(col) { if (col !== this.color) this.colT = this.time; this.color = col; }

    startTurn() {
      const p = this.parts[this.cur];
      this.phase = 'turn'; this.tid++; this.turnT = this.time; this.drew = null;
      this.fx(p, 'Σειρά σου! 🎴', [40, 30, 40]);
      this.changed();
      this.armTimer();
      const id = this.tid, bots = this.parts.filter((q) => q.bot && q !== p);
      if (!p.bot && bots.length) this.after(U.rand(13, 18), () => this.tid === id && this.phase === 'turn' && this.sayIt(U.pick(bots), 1));
    }

    armTimer() {
      const p = this.parts[this.cur], id = this.tid, gone = !p.bot && !(p.p && p.p.connected);
      if (p.bot || gone) this.after(p.bot ? U.rand(1.1, 2) : 1.2, () => this.tid === id && this.auto(p));
      else this.after(TURN_SEC, () => this.tid === id && this.auto(p));
    }

    // ---------- ρομπότ (και αυτόματο παίξιμο όταν κάποιος αργεί ή φύγει) ----------
    bestColor(p, skip) {
      const cnt = { R: 0, Y: 0, G: 0, B: 0 };
      p.hand.forEach((c) => { if (c !== skip && colOf(c)) cnt[colOf(c)] += 1 + (/\d/.test(valOf(c)) ? 0 : 0.5); });
      const m = Math.max(...Object.values(cnt));
      return m ? U.pick(COLS.filter((k) => cnt[k] === m)) : U.pick(COLS);
    }
    botPick(p) {
      const can = this.drew ? [this.drew].filter((c) => this.ok(c)) : p.hand.filter((c) => this.ok(c));
      if (!can.length) return null;
      const nx = this.parts[this.nextIdx(1)];
      const danger = nx && nx !== p && nx.hand.length <= 2;
      const score = (c) => {
        const v = valOf(c);
        let s = 0;
        if (isWild(c)) s = v === 'F' ? (danger ? 90 : -40) : -30;
        else if (v === 'D' || v === 'S') s = danger ? 80 : 10;
        else if (v === 'V') s = danger ? 60 : 8;
        else s = +v;
        if (colOf(c) === this.color) s += 3;
        return s + Math.random() * 2;
      };
      return can.sort((a, b) => score(b) - score(a))[0];
    }
    auto(p) {
      if (this.phase !== 'turn' || this.parts[this.cur] !== p) return;
      const c = this.botPick(p);
      if (c) {
        if (p.hand.length === 2 && (p.bot ? Math.random() < 0.82 : true)) p.called = true;
        return this.play(p, c, isWild(c) ? this.bestColor(p, c) : null);
      }
      if (this.drew) return this.pass(p);
      this.pick(p);
    }

    input(part, msg) {
      if (!part || msg.type !== 'card') return;
      if (msg.act === 'last') return this.callLast(part);
      if (msg.act === 'say') return this.sayIt(part, msg.i | 0);
      if (msg.act === 'catch') return this.doCatch(part, this.parts[msg.i | 0]);
      if (this.phase !== 'turn' || this.parts[this.cur] !== part) return;
      if (msg.act === 'draw') return this.pick(part);
      if (msg.act === 'pass') return this.pass(part);
      const c = String(msg.c || '');
      if (!part.hand.includes(c) || !this.ok(c) || (this.drew && c !== this.drew)) return;
      if (msg.last && part.hand.length === 2) part.called = true;
      const col = COLS.includes(msg.col) ? msg.col : this.bestColor(part, c);
      this.play(part, c, isWild(c) ? col : null);
    }

    callLast(p) {
      if (p.called || p.hand.length > 2 || !p.hand.length) return;
      if (p.hand.length === 2 && !(this.parts[this.cur] === p && this.phase === 'turn')) return;
      p.called = true; this.noCatch(p);
      this.sfx('star');
      this.pop = { text: `${p.name}: ΤΕΛΕΥΤΑΙΟ!`, color: p.color.hex, t0: this.time, small: true };
      this.fx(p, 'Το είπες! ☝', [30]);
      p.status = '☝ τελευταίο!';
      this.changed();
    }

    // ---------- ατάκες ----------
    sayIt(p, i) {
      if (!SAYS[i] || this.phase === 'score' || (p.say && this.time - p.say.t0 < SAY_GAP)) return;
      p.say = { text: SAYS[i], t0: this.time };
      this.sfx('pop');
    }

    // «ΤΡΑΒΑ»: παίρνει ένα φύλλο από την τράπουλα
    pick(p) {
      if (this.drew || this.phase !== 'turn') return;
      this.phase = 'anim'; this.tid++;
      const c = this.pull();
      if (!c) { this.phase = 'turn'; return this.pass(p, true); }
      p.drawn++; p.called = false; this.noCatch(p);
      this.sfx('tick');
      p.status = 'τράβηξε';
      this.flyTo(p, c, 0, () => {
        if (!this.running) return;
        if (this.ok(c)) {
          this.phase = 'turn'; this.drew = c; this.tid++;
          this.fx(p, 'Το φύλλο κάνει! Παίξ\' το ή πάτα «ΠΑΣΟ»', [30, 30, 30]);
          this.changed();
          const id = this.tid, gone = !p.bot && !(p.p && p.p.connected);
          this.after(p.bot || gone ? U.rand(0.7, 1.2) : 25, () => this.tid === id && this.auto(p));
        } else this.after(0.35, () => { p.status = 'πάσο'; this.next(0); });
      });
    }

    pass(p, force) {
      if (!force && (!this.drew || this.phase !== 'turn')) return;
      this.tid++; this.phase = 'anim';
      p.status = 'πάσο';
      this.sfx('blip');
      this.after(0.3, () => this.next(0));
    }

    play(p, c, col) {
      if (this.phase !== 'turn' || !c || !p.hand.includes(c)) return;
      this.phase = 'anim'; this.tid++; this.drew = null;
      p.hand.splice(p.hand.indexOf(c), 1);
      p.played++;
      const s = this.seatPos(p), e = this.mk(c, col || colOf(c)), pc = this.pilePos();
      p.status = '';
      this.sfx('throw');
      this.changed();
      this.fly({ c, col: e.col, face: true, x0: s.x, y0: s.y - this.vh * 4, x1: pc.x + e.dx * this.vh, y1: pc.y + e.dy * this.vh, dur: 0.42, s0: 0.4, s1: 1, r1: e.rot,
        done: () => this.land(p, e) });
    }

    land(p, e) {
      this.pile.push(e); this.landT = this.time;
      this.setColor(e.col);
      this.petalBurst(e.col, isWild(e.c) ? 34 : 14);
      if (valOf(e.c) === 'D' || valOf(e.c) === 'F') this.shakeT = this.time;
      const v = valOf(e.c), n = this.parts.length;
      if (!p.hand.length) return this.win(p);
      if (p.hand.length === 1) this.lastCheck(p);
      let skip = 0, nx = this.parts[this.nextIdx(1)];
      if (isWild(e.c)) {
        this.sfx(v === 'F' ? 'boom' : 'pwr');
        this.pop = { text: v === 'F' ? `${nx.name}: τραβάς 4!` : `Χρώμα: ${CNAME[e.col]}`, color: CHEX[e.col], t0: this.time, sym: v, col: e.col };
      }
      if (v === 'S') { skip = 1; this.sfx('buzz'); this.pop = { text: `${nx.name}: χάνεις σειρά!`, color: nx.color.hex, t0: this.time, small: true, sym: 'S' }; this.fx(nx, 'Χάνεις τη σειρά σου! 🚫', [80]); }
      if (v === 'V') {
        this.dir *= -1; this.dirSpin = this.time; this.sfx('zap');
        if (n === 2) { skip = 1; this.fx(nx, 'Ανάποδα: χάνεις σειρά! 🔄', [80]); }
        this.pop = { text: 'Αλλάζει η φορά!', color: CHEX[e.col], t0: this.time, sym: 'V' };
        nx = this.parts[this.nextIdx(1)];
      }
      if (v === 'D' || v === 'F') {
        const k = v === 'D' ? 2 : 4;
        skip = 1;
        if (v === 'D') { this.sfx('hurt'); this.pop = { text: `${nx.name}: τραβάς 2!`, color: nx.color.hex, t0: this.time, sym: 'D' }; }
        this.fx(nx, `Τραβάς ${k} φύλλα! 😱`, [100, 50, 100], true);
        if (nx.bot && Math.random() < 0.5) this.after(U.rand(0.5, 1), () => this.sayIt(nx, 2));
        else if (p.bot && Math.random() < 0.45) this.after(U.rand(0.5, 1), () => this.sayIt(p, 0));
        nx.status = `+${k} 😵`;
        this.changed();
        return this.after(0.7, () => this.give(nx, k, () => this.next(skip)));
      }
      this.changed();
      this.after(isWild(e.c) ? 0.9 : 0.45, () => this.next(skip));
    }

    // όταν μένει ένα φύλλο: λίγος χρόνος για το «ΤΕΛΕΥΤΑΙΟ!», μετά μπορούν να σε πιάσουν οι άλλοι
    lastCheck(p) {
      if (p.called) { this.callFx(p); return; }
      const t0 = p.lastAt = this.time, mine = () => this.running && p.lastAt === t0 && this.canCatch(p);
      this.changed();
      if (p.bot && Math.random() < 0.6) this.after(U.rand(0.6, 3), () => p.lastAt === t0 && this.callLast(p));
      this.after(GRACE, () => {
        if (!this.running || p.lastAt !== t0 || p.called || p.hand.length !== 1 || this.phase === 'score') return;
        p.open = true;
        this.sfx('blip');
        this.changed();
        this.parts.forEach((q) => {
          if (q === p) return;
          if (!q.bot) this.sendTo(q, { type: 'fx', text: '', vib: [30, 30, 30] });
          else if (Math.random() < (p.bot ? 0.35 : 0.75)) this.after(U.rand(1, 3.6), () => mine() && this.doCatch(q, p));
        });
        this.after(CATCH, () => { if (mine()) { this.noCatch(p); this.changed(); } });
      });
    }
    noCatch(p) { p.lastAt = 0; p.open = false; }
    canCatch(p) { return p.open && !p.called && p.hand.length === 1 && this.phase !== 'score'; }
    doCatch(by, p) {
      if (!p || by === p || !this.canCatch(p)) return;
      this.noCatch(p);
      this.sfx('hurt'); this.shakeT = this.time;
      this.pop = { text: `${by.name} έπιασε: ${p.name} +2`, color: by.color.hex, t0: this.time, small: true };
      this.fx(by, `Έπιασες: ${p.name}! 🎯`, [40, 30, 80], true);
      this.fx(p, 'Σε έπιασαν! Ξέχασες το «ΤΕΛΕΥΤΑΙΟ!»: +2 φύλλα', [100, 50, 100], true);
      p.status = 'πιάστηκε! +2';
      if (by.bot && Math.random() < 0.6) this.sayIt(by, 0);
      this.give(p, 2);
    }
    callFx(p) {
      this.sfx('star');
      this.pop = { text: `${p.name}: ΤΕΛΕΥΤΑΙΟ!`, color: p.color.hex, t0: this.time, small: true };
      p.status = '☝ τελευταίο!';
    }

    nextIdx(step) {
      const n = this.parts.length;
      return (((this.cur + this.dir * step) % n) + n) % n;
    }

    next(skip) {
      if (!this.running || this.phase === 'score') return;
      this.cur = this.nextIdx(1 + (skip || 0));
      const p = this.parts[this.cur];
      if (p.status === 'πάσο' || p.status === 'τράβηξε') p.status = '';
      this.parts.forEach((q) => { if (q !== p && (q.status === 'πάσο' || q.status === 'τράβηξε')) q.status = ''; });
      this.startTurn();
    }

    // ---------- τέλος ----------
    win(p) {
      this.phase = 'score'; this.tid++;
      this.sfx('finish');
      this.pop = { text: `${p.name}: ΤΕΛΕΙΩΣΕ!`, color: p.color.hex, t0: this.time };
      for (const q of this.parts) { q.left = q.hand.reduce((s, c) => s + pts(c), 0); q.status = ''; }
      p.score = this.parts.reduce((s, q) => s + q.left, 0);
      this.winner = p;
      this.scoreT = this.time + 2;
      this.changed();
      this.after(2.2, () => this.sfx('point'));
      this.after(10, () => { if (this.running) { this.over = true; this.finish(p); } });
    }

    finish(w) {
      this.celebrate(w.color.hex);
      this.sfx('win');
      const rank = [w, ...this.parts.filter((q) => q !== w).sort((a, b) => a.left - b.left || a.hand.length - b.hand.length)];
      this.h.onOver && this.h.onOver({
        winner: w,
        stats: `Ξεφορτώθηκε πρώτος τα φύλλα · ${w.score} πόντοι από τα φύλλα των άλλων`,
        rank: rank.map((q) => ({ name: q.name, color: q.color, st: q === w ? `${q.score} πόντοι` : `έμειναν ${q.hand.length} φύλλα (${q.left})` })),
        icon: '🎴',
      });
    }

    // ---------- χειριστήριο ----------
    ctrl(part) {
      const cur = this.parts[this.cur];
      const mine = this.phase === 'turn' && cur === part;
      const lastOn = !part.called && part.hand.length && this.phase !== 'score' &&
        ((part.hand.length === 2 && mine && part.hand.some((c) => this.ok(c))) || (part.hand.length === 1 && part.lastAt));
      const b = {
        mode: 'cards', kind: 'chroma', hand: part.hand.slice(), top: this.top(), col: this.color, dir: this.dir,
        pileN: this.pile.length, deckN: this.deck.length, drew: mine ? this.drew : null, last: !!lastOn, called: !!part.called,
        turn: cur ? { name: cur.name, color: cur.color.hex } : null, tid: this.tid,
        scoreText: `${part.hand.length} ${part.hand.length === 1 ? 'φύλλο' : 'φύλλα'}`,
      };
      const q = this.parts.find((r) => r !== part && this.canCatch(r));
      b.catch = q ? { i: this.parts.indexOf(q), name: q.name } : null;
      b.say = cur !== part && (this.phase === 'turn' || this.phase === 'anim') ? SAYS : null;
      if (this.phase === 'score') {
        const w = this.winner;
        return { ...b, active: false, label: w === part ? 'Κέρδισες! 🎉' : `Κέρδισε: ${w.name}`, sub: 'Κοίτα τη βαθμολογία στην τηλεόραση' };
      }
      if (this.phase === 'deal') return { ...b, active: false, label: 'Μοιράζω…', sub: '' };
      if (mine && this.drew) return { ...b, active: true, label: 'Το φύλλο κάνει!', sub: 'Παίξ\' το ή πάτα «ΠΑΣΟ»' };
      if (mine) {
        const any = part.hand.some((c) => this.ok(c));
        return { ...b, active: true, label: 'Σειρά σου!', sub: any ? `Ρίξε ${CNAME[this.color]} ή ίδιο σύμβολο · ή «ΤΡΑΒΑ»` : 'Δεν έχεις φύλλο που κάνει: πάτα «ΤΡΑΒΑ»' };
      }
      if (cur === part) return { ...b, active: false, label: 'Έπαιξες!', sub: '' };
      return { ...b, active: false, label: cur ? `Παίζει: ${cur.name}` : '', sub: `Χρώμα τώρα: ${CNAME[this.color] || '—'}` };
    }

    // ---------- κινήσεις ----------
    fly(o) { this.flying.push({ delay: 0, dur: 0.4, s0: 1, s1: 1, r0: 0, r1: 0, ...o, t0: this.time + (o.delay || 0) }); }
    update(dt) {
      for (const f of this.flying) if (!f.fin && this.time >= f.t0 + f.dur) { f.fin = true; f.done && f.done(); }
      this.flying = this.flying.filter((f) => !f.fin);
      for (const q of this.petals) { q.vx *= 1 - 2.2 * dt; q.vy += (this.vh * 46 - q.vy * 1.6) * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.r += q.vr * dt; q.life -= dt; }
      this.petals = this.petals.filter((q) => q.life > 0);
    }

    // ---------- θέσεις ----------
    ch() { return this.vh * 29; }
    pilePos() { return { x: this.W * 0.5, y: this.H * 0.4 }; }
    deckPos() { return { x: this.W * 0.2, y: this.H * 0.41 }; }
    seatGeom() {
      const n = this.parts.length, vh = this.vh;
      const w = Math.min(this.W * 0.215, vh * 42), h = vh * 17, gap = vh * 2;
      return { n, w, h, gap, x0: (this.W - (n * w + (n - 1) * gap)) / 2, y: this.H - h - vh * 2.2 };
    }
    seatPos(p) {
      const g = this.seatGeom(), i = this.parts.indexOf(p);
      return { x: g.x0 + i * (g.w + g.gap) + g.w / 2, y: g.y + g.h / 2 };
    }

    // ---------- σχεδίαση ----------
    resize() { super.resize(); this.bg = null; }
    px() { return this.c.width / this.W; }

    // cx, cy = κέντρο· h = ύψος· turn = γύρισμα στον αέρα (0 πλάτη, 1 όψη)
    drawCard(c, cx, cy, h, rot = 0, face = true, chosen = null, turn = 1, spr = h) {
      const x = this.ctx, w = h * 0.7;
      const flip = Math.abs(Math.cos(turn * Math.PI)), im = CC.sprite(c, spr * this.px(), face && turn > 0.5, chosen);
      x.save(); x.translate(cx, cy); x.rotate(rot);
      const s = h * 0.09;
      x.drawImage(cardShadow(), -w / 2 * flip - s, -h / 2 - s * 0.35, w * flip + s * 2, h + s * 2);
      x.drawImage(im, -w / 2 * flip, -h / 2, w * flip, h);
      x.restore();
    }

    makeTable() {
      const k = this.px(), W = this.W, H = this.H;
      this.bg = document.createElement('canvas'); this.bg.width = this.c.width; this.bg.height = this.c.height;
      const x = this.bg.getContext('2d'); x.scale(k, k);
      if (tableOk) { const s = Math.max(W / table.width, H / table.height), w = table.width * s, h = table.height * s; x.drawImage(table, (W - w) / 2, (H - h) / 2, w, h); }
      else {
        const g = x.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H * 0.45, W * 0.65);
        g.addColorStop(0, '#7a1038'); g.addColorStop(1, '#26001c'); x.fillStyle = g; x.fillRect(0, 0, W, H);
      }
    }

    // πέταλα στο χρώμα του φύλλου όταν ακουμπάει στο τραπέζι
    petalBurst(col, n) {
      const p = this.pilePos(), vh = this.vh;
      for (let i = 0; i < n; i++) {
        const a = U.rand(0, Math.PI * 2), v = vh * U.rand(26, 70), r = this.ch() * 0.4;
        this.petals.push({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, vx: Math.cos(a) * v, vy: Math.sin(a) * v - vh * 12, r: a, vr: U.rand(-7, 7), s: vh * U.rand(0.9, 1.9), c: U.shade(CHEX[col], U.pick([0.35, 0, 0, -0.25])), life: U.rand(0.6, 1.2) });
      }
    }

    draw() {
      const x = this.ctx, W = this.W, H = this.H, vh = this.vh, CH = this.ch(), pc = this.pilePos();
      if (!this.bg) this.makeTable();
      x.drawImage(this.bg, 0, 0, W, H);
      const sh = Math.max(0, 1 - (this.time - this.shakeT) / 0.45);
      x.save();
      if (sh > 0) x.translate(Math.sin(this.time * 70) * vh * 1.1 * sh, Math.cos(this.time * 83) * vh * 0.7 * sh);

      // τίτλος
      const tt = 'Χρωμοφύλλα';
      CC.clover(x, W * 0.05 + vh * 2.4, vh * 15, vh * 3.2);
      x.font = this.font(vh * 5, 700, 'Comfortaa');
      let tx = W * 0.05 + vh * 6.6;
      [...tt].forEach((ch, i) => {
        x.font = this.font(vh * 5, 700, 'Comfortaa');
        const cw = x.measureText(ch).width;
        this.text(ch, tx + cw / 2, vh * 15.3, vh * 5, U.shade(CHEX[COLS[i % 4]], 0.12), { fam: 'Comfortaa', w: 700, ink: '#1d0016' });
        tx += cw;
      });

      const cur = this.parts[this.cur];
      if (cur && (this.phase === 'turn' || this.phase === 'anim')) {
        const t = `Σειρά: ${cur.name}`;
        x.font = this.font(vh * 3.4, 800);
        const tw = x.measureText(t).width + vh * 6;
        U.rr(x, W / 2 - tw / 2, vh * 4.5, tw, vh * 7.4, vh * 3.7);
        x.fillStyle = 'rgba(24,2,20,.88)'; x.fill(); x.lineWidth = vh * 0.5; x.strokeStyle = cur.color.hex; x.stroke();
        this.text(t, W / 2, vh * 8.3, vh * 3.4, '#fff', { stroke: false });
        if (this.phase === 'turn' && !cur.bot) {
          const left = (this.drew ? 25 : TURN_SEC) - (this.time - this.turnT);
          if (left < 15 && left > 0) this.text(`${Math.ceil(left)}″`, W / 2 + tw / 2 + vh * 4, vh * 8.3, vh * 3.4, '#ffc93d');
        }
      }

      // τράπουλα: στοίβα με πάχος που λιγοστεύει
      const d = this.deckPos(), dn = this.deck.length, dh = CH * 0.9;
      const layers = Math.ceil(dn / 5), me = cur && this.phase === 'turn' && !this.drew && !cur.bot;
      if (me) { const r = CH * (0.86 + 0.05 * Math.sin(this.time * 4)); x.globalAlpha = 0.6; x.drawImage(glow('#ffd27a'), d.x - r, d.y - r, r * 2, r * 2); x.globalAlpha = 1; }
      if (dn) {
        const w = dh * 0.7, th = layers * vh * 0.17;
        x.drawImage(cardShadow(), d.x - w / 2 - vh * 2, d.y - dh / 2 - vh, w + vh * 5, dh + vh * 5);
        for (let i = 0; i < layers; i++) {
          const o = th - i * vh * 0.17;
          U.rr(x, d.x - w / 2 + o * 0.6, d.y - dh / 2 + o, w, dh, dh * 0.085);
          x.fillStyle = i % 2 ? '#fffaf0' : '#c9b9a4'; x.fill();
        }
        x.drawImage(CC.sprite('', dh * this.px(), false), d.x - w / 2, d.y - dh / 2, w, dh);
      } else { U.rr(x, d.x - dh * 0.35, d.y - dh / 2, dh * 0.7, dh, dh * 0.085); x.setLineDash([vh, vh]); x.lineWidth = vh * 0.4; x.strokeStyle = 'rgba(255,230,190,.5)'; x.stroke(); x.setLineDash([]); }
      this.text(dn ? `${dn} φύλλα` : 'τελείωσε', d.x, d.y + CH * 0.6 + vh * 2.4, vh * 2.7, '#ffe9c9', { stroke: false, w: 800 });
      if (me) this.text('«ΤΡΑΒΑ» από εδώ', d.x, d.y + CH * 0.6 + vh * 6.2, vh * 2.3, '#ffd27a', { stroke: false, w: 600 });

      // τρέχον χρώμα: λάμψη στο τραπέζι και βέλη που δείχνουν τη φορά
      if (this.color) {
        const k = Math.min(1, (this.time - this.colT) / 0.5), hex = CHEX[this.color], r = CH * (1.25 + 0.05 * Math.sin(this.time * 3)) * (0.7 + 0.3 * U.easeOutBack(k));
        x.globalAlpha = 0.95 * k; x.drawImage(glow(hex), pc.x - r * 1.25, pc.y - r, r * 2.5, r * 2); x.globalAlpha = 1;
        const sp = this.time * 0.6 * this.dir + Math.max(0, 1 - (this.time - this.dirSpin)) * 6 * this.dir, R = CH * 0.78;
        x.save(); x.translate(pc.x, pc.y); x.lineJoin = 'round';
        const col = U.shade(hex, 0.55);
        for (let i = 0; i < 3; i++) {
          // κάθε βέλος λεπταίνει προς την ουρά
          const a0 = sp + i * Math.PI * 2 / 3, D = this.dir, L = 1.35;
          x.beginPath();
          for (let j = 0; j <= 10; j++) { const a = a0 + D * L * j / 10, q = R + vh * 0.75 * j / 10; x.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
          const e = a0 + D * L;
          x.lineTo(Math.cos(e) * (R + vh * 2), Math.sin(e) * (R + vh * 2)); x.lineTo(Math.cos(e + D * 0.17) * R, Math.sin(e + D * 0.17) * R); x.lineTo(Math.cos(e) * (R - vh * 2), Math.sin(e) * (R - vh * 2));
          for (let j = 10; j >= 0; j--) { const a = a0 + D * L * j / 10, q = R - vh * 0.75 * j / 10; x.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
          x.closePath(); x.lineWidth = vh * 0.5; x.strokeStyle = 'rgba(24,2,20,.55)'; x.stroke(); x.fillStyle = col; x.fill();
        }
        x.restore();
      }
      const pl = this.pile, from = Math.max(0, pl.length - 7);
      for (let i = from; i < pl.length; i++) {
        const e = pl[i], hit = i === pl.length - 1 ? Math.max(0, 1 - (this.time - this.landT) / 0.22) : 0;
        this.drawCard(e.c, pc.x + e.dx * vh, pc.y + e.dy * vh, CH * (1 + 0.1 * hit), e.rot, true, isWild(e.c) ? e.col : null, 1, CH);
      }
      if (this.color) {
        const t = CNAME[this.color], y = pc.y + CH * 0.6;
        x.font = this.font(vh * 3, 800);
        const tw = x.measureText(t).width + vh * 5;
        U.rr(x, pc.x - tw / 2, y, tw, vh * 5.2, vh * 2.6);
        x.fillStyle = U.shade(CHEX[this.color], -0.12); x.fill(); x.lineWidth = vh * 0.4; x.strokeStyle = '#fffdf6'; x.stroke();
        this.text(t, pc.x, y + vh * 2.7, vh * 3, '#fff', { sw: vh * 0.7, ink: CC.DARK[this.color] });
      }
      this.drawRules(W * 0.81, pc.y);
      for (const q of this.petals) {
        x.save(); x.globalAlpha = Math.min(1, q.life * 2.5); x.translate(q.x, q.y); x.rotate(q.r); x.scale(1, 0.55 + 0.45 * Math.sin(q.r * 2));
        x.fillStyle = q.c; x.beginPath(); x.moveTo(-q.s, 0); x.quadraticCurveTo(0, -q.s * 0.95, q.s, 0); x.quadraticCurveTo(0, q.s * 0.95, -q.s, 0); x.fill(); x.restore();
      }

      this.drawSeats();

      for (const f of this.flying) {
        if (this.time < f.t0) continue;
        const k = Math.min(1, (this.time - f.t0) / f.dur), e = 1 - Math.pow(1 - k, 3);
        const fx = f.x0 + (f.x1 - f.x0) * e, fy = f.y0 + (f.y1 - f.y0) * e - Math.sin(k * Math.PI) * vh * 5;
        this.drawCard(f.c, fx, fy, CH * (f.s0 + (f.s1 - f.s0) * e), f.r0 + (f.r1 - f.r0) * e, f.face, f.col, f.face ? Math.min(1, k * 1.7) : 0, CH);
      }
      x.restore();

      this.drawPop();
      this.drawSays();
      if (this.phase === 'score' && this.time > this.scoreT) this.drawScoreTable();
    }

    // μήνυμα κάτω από τη στοίβα, ώστε να μην κρύβει το φύλλο που μόλις έπεσε
    drawPop() {
      const x = this.ctx, vh = this.vh, q = this.pop;
      if (!q) return;
      const k = this.time - q.t0;
      if (k > 2.2) { this.pop = null; return; }
      let sz = (q.small ? 6.2 : 8) * vh;
      x.font = this.font(sz, 700, 'Comfortaa');
      const sg = q.sym ? sz * 1.5 : 0;
      sz *= Math.min(1, (this.W * 0.84) / (x.measureText(q.text).width + sg));
      x.font = this.font(sz, 700, 'Comfortaa');
      const tw = x.measureText(q.text).width, s = U.easeOutBack(Math.min(1, k * 3)), gap = q.sym ? sz * 1.5 : 0, bw = tw + gap + vh * 7, bh = sz * 1.55;
      x.save(); x.globalAlpha = Math.min(1, (2.2 - k) * 4); x.translate(this.W / 2, this.H * 0.69); x.scale(s, s);
      U.rr(x, -bw / 2, -bh / 2, bw, bh, bh / 2); x.fillStyle = 'rgba(24,2,20,.92)'; x.fill(); x.lineWidth = vh * 0.6; x.strokeStyle = q.color; x.stroke();
      if (q.sym) CC.sym(x, q.sym, -bw / 2 + vh * 3 + sz * 0.6, 0, sz * 1.15, '#fff', U.shade(q.color, -0.6), q.col);
      this.text(q.text, gap / 2, sz * 0.05, sz, '#fff', { fam: 'Comfortaa', w: 700, stroke: false });
      x.restore();
    }

    // συννεφάκι πάνω από τη θέση όποιου έστειλε ατάκα
    drawSays() {
      const x = this.ctx, vh = this.vh, g = this.seatGeom();
      for (const p of this.parts) {
        const k = p.say ? this.time - p.say.t0 : 99;
        if (k > SAY_SEC) continue;
        const s = U.easeOutBack(Math.min(1, k * 5)), X = this.seatPos(p).x;
        x.font = this.font(vh * 4, 800);
        const w = x.measureText(p.say.text).width + vh * 5, h = vh * 7;
        x.save(); x.globalAlpha = Math.min(1, (SAY_SEC - k) * 5); x.translate(X, g.y - vh * 0.4); x.scale(s, s); x.rotate(Math.sin(k * 9) * 0.03 * Math.max(0, 1 - k));
        // σώμα και μύτη σε ένα σχήμα, ώστε το περίγραμμα να μην κόβεται
        const y1 = -vh * 2.2, y0 = y1 - h, r = vh * 2.6;
        x.beginPath(); x.moveTo(-w / 2 + r, y0); x.arcTo(w / 2, y0, w / 2, y1, r); x.arcTo(w / 2, y1, -w / 2, y1, r);
        x.lineTo(vh * 1.8, y1); x.lineTo(0, 0); x.lineTo(-vh * 1.8, y1); x.arcTo(-w / 2, y1, -w / 2, y0, r); x.arcTo(-w / 2, y0, w / 2, y0, r); x.closePath();
        x.fillStyle = '#fffdf6'; x.fill(); x.lineJoin = 'round'; x.lineWidth = vh * 0.8; x.strokeStyle = p.color.hex; x.stroke();
        this.text(p.say.text, 0, (y0 + y1) / 2 + vh * 0.2, vh * 4, '#2a0a22', { stroke: false, w: 800 });
        x.restore();
      }
    }

    drawRules(ix, cy) {
      const x = this.ctx, vh = this.vh, X = ix - vh * 20;
      U.rr(x, X, cy - vh * 18, vh * 40, vh * 39, vh * 2);
      x.fillStyle = 'rgba(24,2,20,.72)'; x.fill(); x.lineWidth = vh * 0.25; x.strokeStyle = 'rgba(222,170,92,.7)'; x.stroke();
      this.text('Τι ρίχνεις', ix, cy - vh * 14, vh * 3, '#ffd27a', { stroke: false, w: 800 });
      this.text('ίδιο χρώμα ή ίδιο σύμβολο', ix, cy - vh * 9.8, vh * 2.4, '#fff', { stroke: false, w: 600 });
      const rows = [['S', 'R', 'χάνει σειρά ο επόμενος'], ['V', 'G', 'αλλάζει η φορά'], ['D', 'B', 'ο επόμενος τραβάει 2'], ['W', null, 'διαλέγεις χρώμα'], ['F', null, '+4 και διαλέγεις χρώμα']];
      rows.forEach(([v, c, t], i) => {
        const y = cy - vh * 4.4 + i * vh * 5.4, sx = X + vh * 5;
        if (c) { U.rr(x, sx - vh * 2.3, y - vh * 2.3, vh * 4.6, vh * 4.6, vh * 1.2); x.fillStyle = CHEX[c]; x.fill(); CC.sym(x, v, sx, y, vh * (v === 'D' ? 3 : 3.8), '#fff', CC.DARK[c]); }
        else { CC.clover(x, sx, y, vh * 2.5); if (v === 'F') CC.sym(x, 'F', sx, y, vh * 2.9, '#fff', CC.DARK.W); }
        this.text(t, sx + vh * 4, y, vh * 2.3, '#fbe9e0', { stroke: false, w: 600, align: 'left' });
      });
    }

    drawSeats() {
      const x = this.ctx, vh = this.vh, g = this.seatGeom();
      const cur = this.parts[this.cur];
      this.parts.forEach((p, i) => {
        const X = g.x0 + i * (g.w + g.gap), Y = g.y, c = p.color.hex;
        const on = cur === p && (this.phase === 'turn' || this.phase === 'anim');
        if (on) { const m = vh * (7 + Math.sin(this.time * 5)); x.drawImage(glow(c), X - m, Y - m, g.w + m * 2, g.h + m * 2); }
        U.rr(x, X, Y, g.w, g.h, vh * 1.8);
        x.fillStyle = 'rgba(30,4,26,.95)'; x.fill();
        x.lineWidth = vh * (on ? 0.7 : 0.3); x.strokeStyle = on ? c : 'rgba(222,170,92,.55)'; x.stroke();
        const name = p.name + (p.bot ? ' 🤖' : '') + (p.p && !p.p.connected ? ' (εκτός)' : '');
        x.beginPath(); x.arc(X + vh * 3, Y + vh * 3.6, vh * 1.1, 0, 7); x.fillStyle = c; x.fill();
        x.font = this.font(vh * 2.9); x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = '#fff';
        let nm = name; while (x.measureText(nm).width > g.w - vh * 7 && nm.length > 2) nm = nm.slice(0, -2) + '…';
        x.fillText(nm, X + vh * 5, Y + vh * 3.7);
        // φύλλα στο χέρι (πλάτες)
        const n = p.hand.length, bh = vh * 10, shown = Math.min(n, 12), sp = Math.min(vh * 2, vh * 13 / Math.max(1, shown));
        for (let j = 0; j < shown; j++) {
          const q = j - (shown - 1) / 2, a = q * Math.min(0.09, 0.6 / shown);
          this.drawCard('', X + g.w - vh * 12 + q * sp, Y + vh * 11 + Math.abs(a) * Math.abs(q) * vh * 0.9, bh, a, false, null, 0, bh);
        }
        x.font = this.font(vh * 4.6, 800); x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = n === 1 ? '#ffd27a' : '#fff';
        x.fillText(`${n}`, X + vh * 2, Y + vh * 9);
        const nw = x.measureText(`${n}`).width;
        x.font = this.font(vh * 2.2, 600); x.fillStyle = '#f0d9e2';
        x.fillText(n === 1 ? 'φύλλο!' : 'φύλλα', X + vh * 2.8 + nw, Y + vh * 9.4);
        if (p.lastAt && !p.called && p.hand.length === 1) {
          const left = GRACE + CATCH - (this.time - p.lastAt);
          x.font = this.font(vh * 2.3, 800); x.fillStyle = p.open && (this.time * 3) % 1 < 0.5 ? '#ffd27a' : '#ff9d9d';
          x.fillText(p.open ? `πιάστε τον! ${Math.max(1, Math.ceil(left))}″` : 'θα το πει;', X + vh * 2, Y + vh * 13.8);
        } else if (p.status) {
          x.font = this.font(vh * 2.3, 800); x.fillStyle = '#ffd27a';
          x.fillText(p.status, X + vh * 2, Y + vh * 13.8);
        }
      });
    }

    drawScoreTable() {
      const x = this.ctx, W = this.W, H = this.H, vh = this.vh, n = this.parts.length, w = this.winner;
      const k = Math.min(1, (this.time - this.scoreT) / 0.4);
      x.fillStyle = `rgba(0,0,0,${0.6 * k})`; x.fillRect(0, 0, W, H);
      const bw = Math.min(W * 0.78, vh * 130), rowH = vh * 9, bh = vh * 20 + n * rowH;
      const bx = (W - bw) / 2, by = (H - bh) / 2 - vh * 4 + (1 - k) * vh * 8;
      x.globalAlpha = k;
      U.rr(x, bx, by, bw, bh, vh * 3); x.fillStyle = '#3a0826'; x.fill(); x.lineWidth = vh * 0.5; x.strokeStyle = '#deaa5c'; x.stroke();
      this.text('Βαθμολογία', W / 2, by + vh * 7, vh * 4.4, '#ffe27a', { fam: 'Comfortaa', w: 700 });
      const cols = [0.24, 0.55, 0.82];
      ['Παίκτης', 'Φύλλα στο χέρι', 'Πόντοι'].forEach((t, i) => this.text(t, bx + bw * cols[i], by + vh * 14, vh * 2.2, '#f0d9e2', { stroke: false, w: 700 }));
      const rank = [w, ...this.parts.filter((q) => q !== w).sort((a, b) => a.left - b.left)];
      rank.forEach((p, i) => {
        const y = by + vh * 20 + i * rowH;
        if (this.time - this.scoreT < 0.5 + i * 0.35) return;
        if (i === 0) { U.rr(x, bx + vh * 2, y - rowH * 0.45, bw - vh * 4, rowH * 0.9, vh * 2); x.fillStyle = 'rgba(255,226,122,.12)'; x.fill(); }
        this.text((i === 0 ? '👑 ' : '') + p.name, bx + bw * cols[0], y, vh * 3, p.color.hex, { sw: vh * 0.45 });
        this.text(i === 0 ? 'κανένα!' : `${p.hand.length} φύλλα (${p.left} π.)`, bx + bw * cols[1], y, vh * 2.8, '#fff', { stroke: false });
        this.text(i === 0 ? `${p.score}` : '0', bx + bw * cols[2], y, vh * 4, '#ffe27a', { fam: 'Comfortaa', w: 700 });
      });
      x.globalAlpha = 1;
    }
  }

  ChromaGame.CHEX = CHEX;
  Mini.games.chroma = ChromaGame;
})();
