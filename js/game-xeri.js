// «Ξερή»: το κλασικό ελληνικό παιχνίδι με την τράπουλα.
// Η τηλεόραση είναι το τραπέζι του καφενείου· κάθε κινητό δείχνει τα φύλλα του παίκτη.
// Ο παίκτης πετάει ένα φύλλο. Αν ταιριάζει με το πάνω φύλλο ή είναι Βαλές, μαζεύει όλα τα φύλλα.
// Ξερή = μαζεύεις ένα μόνο φύλλο με το ίδιο νούμερο: 10 πόντοι (Βαλές σε Βαλέ: 20).
// Στο τέλος της τράπουλας: περισσότερα φύλλα 3, Ρήγας/Ντάμα/Βαλές/10 από 1, 10♦ 2, 2♣ 1.
// Τα φύλλα τα ζωγραφίζει το js/xeri-cards.js, κοινό με το κινητό.
(function () {
  'use strict';
  const { Base, U } = Mini;
  const XC = window.XeriCards;

  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const SUITS = ['S', 'H', 'D', 'C'];
  const rankOf = (c) => c.slice(0, -1);
  const suitOf = (c) => c.slice(-1);
  const HAND = 6;
  const TURN_SEC = 25; // αν ο παίκτης δεν παίξει, παίζει μόνο του το χειριστήριο
  const HURRY = 8;     // τόσα δευτερόλεπτα πριν το τέλος δονείται το κινητό
  const HOT = 8;       // από τόσα φύλλα και πάνω το τραπέζι «καίει»
  const XERI_SEC = 2.6;
  // ατάκες που στέλνουν όσοι περιμένουν
  const SAYS = ['Άντε, παίξε!', 'Μπράβο!', 'Κερνάς καφέ!'];
  const SAY_SEC = 2.2, SAY_GAP = 1.5;
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  function cardPts(c) {
    if (c === '10D') return 2;
    if (c === '2C') return 1;
    return ['K', 'Q', 'J', '10'].includes(rankOf(c)) ? 1 : 0;
  }
  const sumPts = (list) => list.reduce((s, c) => s + cardPts(c), 0);

  const pic = {};
  function loadPics() {
    if (pic.table) return;
    pic.table = new Image(); pic.table.onload = () => { pic.ok = true; pic.v = (pic.v || 0) + 1; }; pic.table.src = 'img/xeri/table.webp';
  }

  class XeriGame extends Base {
    constructor(c, h) { super(c, h); this.WIN = 0; }

    resize() { super.resize(); this.bg = null; }

    setup() {
      XC.load(); loadPics();
      this.deck = [];
      for (const s of SUITS) for (const r of RANKS) this.deck.push(r + s);
      shuffle(this.deck);
      // στο τραπέζι 4 φύλλα, χωρίς Βαλέ
      this.pile = [];
      for (let i = 0; i < 4; i++) {
        let k = this.deck.findIndex((c) => rankOf(c) !== 'J');
        this.pile.push(this.mk(this.deck.splice(k, 1)[0]));
      }
      this.parts.forEach((p) => { p.hand = []; p.won = []; p.xeri = 0; p.xpts = 0; p.xc = []; p.score = 0; p.status = ''; p.say = null; p.bump = -9; });
      this.cur = (Math.random() * this.parts.length) | 0;
      this.firstPlayer = this.cur;
      this.lastTaker = null;
      this.round = 0;
      this.rounds = Math.ceil(this.deck.length / (this.parts.length * HAND));
      this.flying = []; this.bits = []; this.pop = null; this.xfx = null; this.shakeT = -9; this.glow = null; this.tid = 0; this.phase = 'deal';
      this.deal();
    }

    mk(c) { return { c, rot: U.rand(-0.3, 0.3), dx: U.rand(-1.8, 1.8), dy: U.rand(-1.3, 1.3) }; }

    // ---------- μοίρασμα ----------
    deal() {
      const n = this.parts.length, per = Math.min(HAND, Math.floor(this.deck.length / n));
      this.round++; this.phase = 'deal';
      this.banner(this.round === 1 ? 'Μοιράζω!' : `Μοιρασιά ${this.round}/${this.rounds}`, '#fff');
      this.sfx('blip');
      let k = 0;
      for (let j = 0; j < per; j++) {
        for (let i = 0; i < n; i++) {
          const p = this.parts[(this.firstPlayer + i) % n], c = this.deck.pop();
          const d = this.deckPos(), s = this.seatPos(p);
          this.fly({ c, face: false, x0: d.x, y0: d.y, x1: s.x, y1: s.fan, delay: k * 0.075, dur: 0.36, s0: 0.9, s1: 0.36, r1: U.rand(5.8, 6.7), arc: 2, snd: k % 2 ? '' : 'step',
            done: () => { p.hand.push(c); this.sortHand(p); } });
          k++;
        }
      }
      this.changed();
      this.after(k * 0.075 + 0.6, () => { if (this.running) this.startTurn(); });
    }

    sortHand(p) {
      p.hand.sort((a, b) => RANKS.indexOf(rankOf(a)) - RANKS.indexOf(rankOf(b)) || SUITS.indexOf(suitOf(a)) - SUITS.indexOf(suitOf(b)));
    }

    startTurn() {
      const p = this.parts[this.cur];
      this.phase = 'turn'; this.tid++; this.turnT = this.time;
      this.fx(p, 'Σειρά σου! 🃏', [40, 30, 40]);
      this.changed();
      const id = this.tid, gone = this.gone(p);
      if (p.bot || gone) this.after(p.bot ? U.rand(0.95, 1.75) : 1.2, () => this.tid === id && this.play(p, this.botPick(p)));
      else {
        this.after(TURN_SEC - HURRY, () => this.tid === id && this.fx(p, 'Παίξε γρήγορα!', [60, 60, 60]));
        this.after(TURN_SEC, () => { if (this.tid !== id) return; this.fx(p, 'Τέλος χρόνου: έπαιξε μόνο του', [120]); this.play(p, this.botPick(p)); });
      }
      const bots = this.parts.filter((q) => q.bot && q !== p);
      if (!p.bot && bots.length) this.after(U.rand(10, 14), () => this.tid === id && this.phase === 'turn' && this.sayIt(U.pick(bots), 0));
    }

    top() { return this.pile.length ? this.pile[this.pile.length - 1].c : null; }
    takes(c) { const t = this.top(); return !!t && (rankOf(c) === 'J' || rankOf(c) === rankOf(t)); }

    // ρομπότ (και αυτόματο παίξιμο όταν κάποιος αργεί ή φύγει)
    botPick(p) {
      const h = p.hand, t = this.top();
      if (t) {
        const m = h.find((c) => rankOf(c) === rankOf(t) && rankOf(c) !== 'J');
        if (m) return m;
        const val = this.pile.reduce((s, e) => s + cardPts(e.c), 0);
        const j = h.find((c) => rankOf(c) === 'J');
        if (j && (this.pile.length >= 4 || val >= 2 || (rankOf(t) === 'J' && this.pile.length === 1))) return j;
      }
      // πέτα το φύλλο με τη μικρότερη αξία (όχι Βαλέ, αν γίνεται)
      const pool = h.filter((c) => rankOf(c) !== 'J' && !this.takes(c));
      const list = pool.length ? pool : h.filter((c) => rankOf(c) !== 'J').length ? h.filter((c) => rankOf(c) !== 'J') : h;
      return [...list].sort((a, b) => cardPts(a) - cardPts(b) || Math.random() - 0.5)[0];
    }

    input(part, msg) {
      if (msg.type !== 'card' || !part) return;
      if (msg.act === 'say') return this.sayIt(part, msg.i | 0);
      if (this.phase !== 'turn' || this.parts[this.cur] !== part) return;
      const c = String(msg.c || '');
      if (!part.hand.includes(c)) return;
      this.play(part, c);
    }

    sayIt(p, i) {
      if (!SAYS[i] || this.phase === 'score' || (p.say && this.time - p.say.t0 < SAY_GAP)) return;
      p.say = { text: SAYS[i], t0: this.time };
      this.sfx('blip');
    }

    play(p, c) {
      if (this.phase !== 'turn' || !c || !p.hand.includes(c)) return;
      this.phase = 'anim'; this.tid++;
      p.hand.splice(p.hand.indexOf(c), 1);
      const take = this.takes(c);
      const xeri = take && this.pile.length === 1 && rankOf(c) === rankOf(this.top());
      const s = this.seatPos(p), e = this.mk(c), pc = this.pilePos();
      this.sfx('throw');
      this.changed();
      this.fly({ c, face: true, flip: true, x0: s.x, y0: s.fan, x1: pc.x + e.dx * this.vh, y1: pc.y + e.dy * this.vh, dur: xeri ? 0.55 : 0.44, s0: 0.4, s1: 1, peak: 1.22, r0: U.rand(-0.5, 0.5), r1: e.rot, arc: 7,
        done: () => {
          const under = this.top(), n = this.pile.length + 1;
          this.pile.push(e); this.landT = this.time;
          this.puff(pc.x, pc.y, take ? 16 : 7, take ? '#ffe9a8' : '#cfe8c8');
          if (!take) { this.sfx('blip'); return this.after(0.35, () => this.next()); }
          const pts = sumPts(this.pile.map((q) => q.c));
          this.glow = { c: p.color.hex, t0: this.time };
          if (xeri) {
            const xp = rankOf(c) === 'J' ? 20 : 10;
            p.xeri++; p.xpts += xp; p.xc.push(c);
            this.sfx('boom'); this.after(0.12, () => this.sfx('finish'));
            this.shakeT = this.time;
            this.xfx = { a: under, b: c, p, pts: xp, t0: this.time };
            this.coins(this.W / 2, this.H * 0.45, 46);
            this.fx(p, `ΞΕΡΗ! +${xp} πόντοι`, [80, 50, 160], true);
            this.parts.filter((q) => q !== p).forEach((q) => this.fx(q, `Ξερή από ${p.name}!`, [30]));
            this.after(1.2, () => { const b = this.parts.find((q) => q.bot && q !== p); if (b && Math.random() < 0.6) this.sayIt(b, 1); else if (p.bot && Math.random() < 0.6) this.sayIt(p, 2); });
          } else {
            this.sfx('point');
            const jack = rankOf(c) === 'J' && rankOf(under) !== 'J';
            this.pop = { text: `${jack ? 'Βαλές! ' : ''}${p.name}: +${n} φύλλα` + (pts ? ` · ${plural(pts, 'πόντος', 'πόντοι')}` : ''), color: p.color.hex, t0: this.time };
            this.fx(p, `Μάζεψες ${n} φύλλα` + (pts ? ` · +${plural(pts, 'πόντος', 'πόντοι')}` : ''), [50, 30, 50]);
          }
          this.after(xeri ? XERI_SEC - 0.35 : 0.8, () => this.sweep(p));
        } });
    }

    sweep(p) {
      const cards = this.pile; this.pile = []; this.glow = null;
      const pc = this.pilePos(), s = this.wonPos(p);
      this.sfx('dash');
      cards.forEach((e, i) => this.fly({ c: e.c, face: true, x0: pc.x + e.dx * this.vh, y0: pc.y + e.dy * this.vh, r0: e.rot,
        x1: s.x, y1: s.y, delay: Math.min(i, 14) * 0.028, dur: 0.46, s0: 1, s1: 0.26, r1: e.rot + 6.28, arc: 3 }));
      p.won.push(...cards.map((e) => e.c));
      this.lastTaker = p;
      this.changed();
      this.after(Math.min(cards.length, 14) * 0.028 + 0.5, () => { p.bump = this.time; p.status = ''; this.next(); });
    }

    next() {
      if (!this.running) return;
      if (this.parts.every((q) => !q.hand.length)) {
        if (this.deck.length) { this.firstPlayer = (this.firstPlayer + 1) % this.parts.length; this.cur = this.firstPlayer; return this.deal(); }
        return this.finishDeck();
      }
      const n = this.parts.length;
      for (let i = 1; i <= n; i++) { const j = (this.cur + i) % n; if (this.parts[j].hand.length) { this.cur = j; break; } }
      this.startTurn();
    }

    // ---------- τέλος τράπουλας: βαθμολογία ----------
    finishDeck() {
      this.phase = 'score';
      if (this.pile.length && this.lastTaker) {
        const p = this.lastTaker;
        this.banner(`Τα τελευταία φύλλα: ${p.name}`, p.color.hex);
        const pc = this.pilePos(), s = this.wonPos(p);
        this.pile.forEach((e, i) => this.fly({ c: e.c, face: true, x0: pc.x, y0: pc.y, x1: s.x, y1: s.y, delay: i * 0.03, dur: 0.45, s0: 1, s1: 0.3 }));
        p.won.push(...this.pile.map((e) => e.c)); this.pile = [];
      }
      const most = Math.max(...this.parts.map((p) => p.won.length));
      const tops = this.parts.filter((p) => p.won.length === most);
      for (const p of this.parts) {
        p.cpts = sumPts(p.won);
        p.mpts = tops.length === 1 && tops[0] === p ? 3 : 0;
        p.score = p.cpts + p.mpts + p.xpts;
        p.status = '';
      }
      this.scoreT = this.time + 1;
      this.changed();
      this.after(1.2, () => this.sfx('point'));
      this.after(9, () => {
        if (!this.running) return;
        this.over = true;
        const w = [...this.parts].sort((a, b) => b.score - a.score || b.won.length - a.won.length)[0];
        this.finish(w);
      });
    }

    finish(winner) {
      this.celebrate(winner.color.hex);
      this.sfx('win');
      const rank = [...this.parts].sort((a, b) => b.score - a.score || b.won.length - a.won.length);
      const tie = rank.filter((q) => q.score === winner.score).length > 1;
      this.h.onOver && this.h.onOver({
        winner,
        stats: `${winner.score} πόντοι · ${winner.won.length} φύλλα · ${winner.xeri} ${winner.xeri === 1 ? 'ξερή' : 'ξερές'}` + (tie ? ' (ισοπαλία στην κορυφή!)' : ''),
        rank: rank.map((q) => ({ name: q.name, color: q.color, st: `${q.score} πόντοι · ${q.won.length} φύλλα · ξερές ${q.xeri}` })),
        icon: '🃏',
      });
    }

    // ---------- χειριστήριο ----------
    ctrl(part) {
      const cur = this.parts[this.cur];
      const mine = this.phase === 'turn' && cur === part;
      const base = {
        mode: 'cards', kind: 'xeri', hand: part.hand.slice(), top: this.top(), pileN: this.pile.length, deckN: this.deck.length,
        turn: cur ? { name: cur.name, color: cur.color.hex } : null, tid: this.tid,
        scoreText: `Μάζεψες ${part.won.length} φύλλα` + (part.xeri ? ` · ξερές ${part.xeri}` : ''),
        won: part.won.length, xeri: part.xeri, pts: part.xpts + sumPts(part.won), say: null,
      };
      if (this.phase === 'score') return { ...base, active: false, label: `Τέλος! Έχεις ${part.score} πόντους`, sub: 'Κοίτα τη βαθμολογία στην τηλεόραση' };
      if (this.phase === 'deal') return { ...base, active: false, label: 'Μοιράζω…', sub: '' };
      if (mine) return { ...base, active: true, label: 'Σειρά σου!', left: Math.max(1, TURN_SEC - (this.time - this.turnT)), limit: TURN_SEC, sub: 'Σύρε ένα φύλλο προς τα πάνω για να το πετάξεις' };
      if (cur === part) return { ...base, active: false, label: 'Έπαιξες!', sub: '' };
      return { ...base, active: false, label: cur ? `Παίζει: ${cur.name}` : '', say: SAYS, sub: 'Διάλεξε από τώρα τι θα ρίξεις' };
    }

    // ---------- κινήσεις ----------
    fly(o) { this.flying.push({ delay: 0, dur: 0.4, s0: 1, s1: 1, r0: 0, r1: 0, arc: 4, ...o, t0: this.time + (o.delay || 0) }); }

    update(dt) {
      for (const f of this.flying) if (f.snd && this.time >= f.t0) { this.sfx(f.snd); f.snd = ''; }
      for (const q of this.bits) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += q.g * dt; q.vx *= 1 - q.d * dt; }
      this.bits = this.bits.filter((q) => q.t < q.life);
      if (this.xfx && this.time - this.xfx.t0 > XERI_SEC) this.xfx = null;
      for (const f of this.flying) if (!f.fin && this.time >= f.t0 + f.dur) { f.fin = true; f.done && f.done(); }
      this.flying = this.flying.filter((f) => !f.fin);
    }

    // ---------- θέσεις ----------
    ch() { return this.vh * 28; }
    pilePos() { return { x: this.W * 0.5, y: this.H * 0.385 }; }
    deckPos() { return { x: this.W * 0.2, y: this.H * 0.42 }; }
    seatGeom() {
      const n = this.parts.length, vh = this.vh;
      const w = Math.min(this.W * 0.22, vh * 42), h = vh * 15.5, gap = vh * 2;
      return { n, w, h, gap, x0: (this.W - (n * w + (n - 1) * gap)) / 2, y: this.H - h - vh * 2.4 };
    }
    // fan: το ύψος όπου κρατάει τα φύλλα του
    seatPos(p) {
      const g = this.seatGeom(), i = this.parts.indexOf(p);
      return { x: g.x0 + i * (g.w + g.gap) + g.w / 2, y: g.y + g.h / 2, fan: g.y - this.vh * 1.5 };
    }
    wonPos(p) {
      const g = this.seatGeom(), i = this.parts.indexOf(p);
      return { x: g.x0 + i * (g.w + g.gap) + g.w - this.vh * 6.4, y: g.y + this.vh * 8.4 };
    }

    // ---------- σωματίδια ----------
    puff(X, Y, n, c) {
      const vh = this.vh;
      for (let i = 0; i < n; i++) {
        const a = U.rand(0, 6.28), v = U.rand(18, 52) * vh / 2;
        this.bits.push({ k: 'dust', x: X + Math.cos(a) * vh * 9, y: Y + Math.sin(a) * vh * 12, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 0, d: 3, r: U.rand(0.25, 0.7) * vh, c, t: 0, life: U.rand(0.35, 0.7) });
      }
    }
    coins(X, Y, n) {
      const vh = this.vh;
      for (let i = 0; i < n; i++) {
        const a = U.rand(-2.9, -0.24), v = U.rand(60, 135) * vh;
        this.bits.push({ k: 'coin', x: X, y: Y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 190 * vh, d: 0.5, r: U.rand(1.3, 2.3) * vh, s: U.rand(6, 13), t: 0, life: 2.3 });
      }
    }
    drawBits(kind) {
      const x = this.ctx;
      for (const q of this.bits) {
        if (q.k !== kind) continue;
        const left = 1 - q.t / q.life;
        if (kind === 'dust') { x.globalAlpha = left * 0.7; x.fillStyle = q.c; x.beginPath(); x.arc(q.x, q.y, q.r * (1.6 - left * 0.6), 0, 7); x.fill(); continue; }
        // νόμισμα που στριφογυρίζει
        const w = Math.cos(q.t * q.s), a = Math.max(0.12, Math.abs(w));
        x.globalAlpha = Math.min(1, left * 4);
        x.fillStyle = '#8a5a12'; x.beginPath(); x.ellipse(q.x + q.r * 0.16, q.y + q.r * 0.1, q.r * a, q.r, 0, 0, 7); x.fill();
        x.fillStyle = w > 0 ? '#ffcf4a' : '#e8a92a'; x.beginPath(); x.ellipse(q.x, q.y, q.r * a, q.r, 0, 0, 7); x.fill();
        x.lineWidth = q.r * 0.14; x.strokeStyle = '#fff0b0'; x.beginPath(); x.ellipse(q.x, q.y, q.r * a * 0.7, q.r * 0.7, 0, 0, 7); x.stroke();
      }
      x.globalAlpha = 1;
    }

    // ---------- σχεδίαση ----------
    // lift: πόσο ψηλά είναι το φύλλο από την τσόχα (μεγαλώνει και απομακρύνεται η σκιά), sx: στροφή γύρω από τον εαυτό του
    drawCard(c, cx, cy, h, rot = 0, face = true, { lift = 0, sx = 1, sh = 1 } = {}) {
      const x = this.ctx, w = h * 0.7, vh = this.vh, dpr = this.c.width / this.W;
      const im = XC.sprite(c, (h < vh * 15 ? vh * 14 : h > vh * 32 ? vh * 46 : this.ch()) * dpr, face);
      if (sh) {
        x.save(); x.translate(cx + h * 0.012 + lift * vh * 0.5, cy + h * 0.022 + lift * vh); x.rotate(rot); x.scale(sx, 1);
        x.fillStyle = `rgba(0,0,0,${(0.34 / (1 + lift * 0.18)) * sh})`;
        U.rr(x, -w / 2 - h * 0.008, -h / 2 - h * 0.008, w + h * 0.016, h * 1.016, h * 0.06); x.fill(); x.restore();
      }
      x.save(); x.translate(cx, cy); x.rotate(rot); x.scale(sx, 1);
      x.drawImage(im, -w / 2, -h / 2, w, h);
      x.restore();
    }

    // σταθερό φόντο: τραπέζι καφενείου και χαρτί με τους κανόνες
    background() {
      const key = pic.v || 0;
      if (this.bg && this.bg.key === key) return this.bg;
      const { W, H, vh } = this, dpr = this.c.width / W;
      const cv = document.createElement('canvas'); cv.width = this.c.width; cv.height = this.c.height; cv.key = key;
      const x = cv.getContext('2d'), keep = this.ctx; x.scale(dpr, dpr);
      if (pic.ok) x.drawImage(pic.table, 0, 0, W, H);
      else { const g = x.createRadialGradient(W / 2, H * 0.4, vh * 5, W / 2, H * 0.45, W * 0.65); g.addColorStop(0, '#1b6b3c'); g.addColorStop(1, '#062414'); x.fillStyle = g; x.fillRect(0, 0, W, H); }
      this.ctx = x;
      // μπλοκάκι του καφενείου
      const pw = vh * 37, ph = vh * 35;
      x.save(); x.translate(W * 0.8, H * 0.49); x.rotate(0.025);
      x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(-pw / 2 + vh * 0.6, -ph / 2 + vh * 0.9, pw, ph);
      x.fillStyle = '#f4ead0'; x.fillRect(-pw / 2, -ph / 2, pw, ph);
      x.fillStyle = '#7d1f2b'; x.fillRect(-pw / 2, -ph / 2, pw, vh * 6.4);
      x.strokeStyle = 'rgba(70,110,150,.28)'; x.lineWidth = vh * 0.12;
      for (let i = 1; i < 7; i++) { const Y = -ph / 2 + vh * (6.4 + i * 4.2); x.beginPath(); x.moveTo(-pw / 2, Y); x.lineTo(pw / 2, Y); x.stroke(); }
      const L = -pw / 2 + vh * 2.4, R = pw / 2 - vh * 2.4, T = -ph / 2;
      this.text('Πώς μαζεύεις', 0, T + vh * 3.3, vh * 2.9, '#fff3d8', { stroke: false });
      const row = (i, a, b, bold) => {
        const Y = T + vh * (8.6 + i * 4.2);
        this.text(a, L, Y, vh * 2.2, '#2a2118', { stroke: false, align: 'left', w: bold ? 800 : 600 });
        if (b) this.text(b, R, Y, vh * 2.5, '#9c1830', { stroke: false, align: 'right', w: 800 });
      };
      row(0, 'Ίδιο νούμερο ή Βαλές (J)', '', true);
      row(1, 'Ξερή, ένα φύλλο μόνο', '10', true);
      row(2, 'Ξερή Βαλέ με Βαλέ', '20', true);
      row(3, 'Περισσότερα φύλλα', '3');
      row(4, 'Το 10 καρό', '2');
      row(5, 'K, Q, J, 10 και 2 σπαθί', '1');
      x.restore();
      this.ctx = keep;
      return (this.bg = cv);
    }

    pill(str, X, Y, size, color, bg = 'rgba(4,18,10,.72)') {
      const x = this.ctx;
      x.font = this.font(size, 800);
      const w = x.measureText(str).width + size * 1.8, h = size * 1.75;
      U.rr(x, X - w / 2, Y - h / 2, w, h, h / 2); x.fillStyle = bg; x.fill();
      this.text(str, X, Y + size * 0.04, size, color, { stroke: false });
      return w;
    }

    draw() {
      const x = this.ctx, W = this.W, H = this.H, vh = this.vh, CH = this.ch();
      x.save();
      const sk = this.time - this.shakeT;
      if (sk < 0.45) { const a = (1 - sk / 0.45) * vh * 1.3; x.translate(Math.sin(sk * 70) * a, Math.cos(sk * 58) * a); }
      x.drawImage(this.background(), 0, 0, W, H);

      const cur = this.parts[this.cur];
      if (cur && (this.phase === 'turn' || this.phase === 'anim')) this.pill(`Παίζει: ${cur.name}`, W / 2, vh * 9.5, vh * 3.3, cur.color.hex);

      // τράπουλα
      const d = this.deckPos(), dn = this.deck.length, layers = Math.min(7, Math.ceil(dn / 6));
      for (let i = 0; i < layers; i++) this.drawCard('', d.x - i * vh * 0.28, d.y - i * vh * 0.42, CH * 0.9, -0.03, false, { sh: i ? 0.25 : 1.2 });
      if (!dn) { U.rr(x, d.x - CH * 0.315, d.y - CH * 0.45, CH * 0.63, CH * 0.9, CH * 0.06); x.lineWidth = vh * 0.25; x.setLineDash([vh, vh]); x.strokeStyle = 'rgba(255,255,255,.28)'; x.stroke(); x.setLineDash([]); }
      this.pill(dn ? `${dn} στην τράπουλα` : 'Τελευταία μοιρασιά', d.x, d.y + CH * 0.6, vh * 2.3, '#e6f5ea');
      this.text(`Μοιρασιά ${Math.max(1, this.round)} από ${this.rounds}`, d.x, d.y + CH * 0.6 + vh * 4.6, vh * 2.2, '#bfe3cb', { stroke: false, w: 700 });

      this.drawPile();
      this.drawSeats();
      this.drawBits('dust');

      // φύλλα που κινούνται
      for (const f of this.flying) {
        if (this.time < f.t0) continue;
        const k = Math.min(1, (this.time - f.t0) / f.dur), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(2 - 2 * k, 2) / 2, up = Math.sin(k * Math.PI);
        let s = f.s0 + (f.s1 - f.s0) * e; if (f.peak) s += (f.peak - 1) * up;
        let sx = 1, face = f.face;
        if (f.flip) { const q = U.clamp(k * 1.7, 0, 1); sx = Math.max(0.04, Math.abs(Math.cos(q * Math.PI))); face = q > 0.5; }
        this.drawCard(f.c, f.x0 + (f.x1 - f.x0) * e, f.y0 + (f.y1 - f.y0) * e - up * vh * f.arc, CH * s, f.r0 + (f.r1 - f.r0) * e, face, { lift: up * f.arc * 0.6, sx });
      }

      this.drawSays();
      if (this.pop) {
        const k = this.time - this.pop.t0;
        if (k > 2) this.pop = null;
        else {
          x.globalAlpha = Math.min(1, (2 - k) * 3);
          this.text(this.pop.text, W / 2, H * 0.2 - k * vh, vh * 5 * U.easeOutBack(Math.min(1, k * 3.5)), '#ffe27a', { sw: vh * 1.1 });
          x.globalAlpha = 1;
        }
      }
      x.restore();
      if (this.xfx) this.drawXeri();
      if (this.phase === 'score' && this.time > this.scoreT) this.drawScoreTable();
    }

    drawPile() {
      const x = this.ctx, vh = this.vh, CH = this.ch(), pc = this.pilePos(), pl = this.pile, n = pl.length, t = this.time;
      const live = this.phase === 'turn' || this.phase === 'anim' || this.phase === 'deal';
      const halo = (c, r, a) => { const g = x.createRadialGradient(pc.x, pc.y, vh * 6, pc.x, pc.y, vh * r); g.addColorStop(0, U.rgba(c, a)); g.addColorStop(1, U.rgba(c, 0)); x.fillStyle = g; x.fillRect(pc.x - vh * r, pc.y - vh * r, vh * r * 2, vh * r * 2); };
      if (!n) {
        U.rr(x, pc.x - CH * 0.35, pc.y - CH / 2, CH * 0.7, CH, CH * 0.06);
        x.lineWidth = vh * 0.3; x.setLineDash([vh * 1.2, vh]); x.strokeStyle = 'rgba(255,255,255,.3)'; x.stroke(); x.setLineDash([]);
        if (live) this.text('Άδειο τραπέζι', pc.x, pc.y, vh * 2.3, 'rgba(255,255,255,.75)', { stroke: false });
        return;
      }
      if (this.glow) halo(this.glow.c, 34, 0.75 * Math.min(1, (t - this.glow.t0) * 5));
      else if (n >= HOT) {
        halo('#ff7a1c', 32 + Math.min(8, n - HOT) + Math.sin(t * 7), 0.42 + 0.1 * Math.sin(t * 5));
        if (Math.random() < 0.3) this.bits.push({ k: 'dust', x: pc.x + U.rand(-14, 14) * vh, y: pc.y + U.rand(4, 13) * vh, vx: U.rand(-3, 3) * vh, vy: -U.rand(9, 20) * vh, g: -6 * vh, d: 0.4, r: U.rand(0.18, 0.42) * vh, c: '#ffb545', t: 0, life: U.rand(0.7, 1.4) });
      } else if (n === 1) halo('#ffe27a', 25 + Math.sin(t * 4) * 1.5, 0.4);
      const from = Math.max(0, n - 11), land = U.clamp((t - (this.landT || -9)) / 0.16, 0, 1);
      for (let i = from; i < n; i++) {
        const e = pl[i], last = i === n - 1;
        this.drawCard(e.c, pc.x + e.dx * vh, pc.y + e.dy * vh, CH * (last ? 1.05 - 0.05 * land : 1), e.rot, true, { sh: i > from ? 0.7 : 1.3 });
      }
      if (!live || this.glow) return;
      const pts = sumPts(pl.map((q) => q.c)), Y = pc.y + CH * 0.5 + vh * 5.4;
      const more = pts ? ` · ${plural(pts, 'πόντος', 'πόντοι')}` : '';
      if (n === 1) this.pill('Ένα φύλλο: ευκαιρία για ξερή!', pc.x, Y, vh * 2.7, '#ffe27a');
      else if (n >= HOT) this.pill(`Ζεστό τραπέζι: ${n} φύλλα${more}`, pc.x, Y, vh * 2.8, '#ffd9a0', 'rgba(120,34,4,.86)');
      else this.pill(`${n} φύλλα${more}`, pc.x, Y, vh * 2.5, '#fff');
    }

    drawSeats() {
      const x = this.ctx, vh = this.vh, g = this.seatGeom(), t = this.time;
      const cur = this.parts[this.cur];
      this.parts.forEach((p, i) => {
        const X = g.x0 + i * (g.w + g.gap), Y = g.y, c = p.color.hex, s = this.seatPos(p);
        const on = cur === p && (this.phase === 'turn' || this.phase === 'anim');
        p.lift = (p.lift || 0) + ((on ? 1 : 0) - (p.lift || 0)) * 0.16;
        // βεντάλια με τα φύλλα του, πίσω από την καρτέλα
        const n = p.hand.length;
        for (let j = 0; j < n; j++) {
          const o = j - (n - 1) / 2, a = o * 0.13;
          this.drawCard('', s.x + o * vh * 3.3, s.fan - p.lift * vh * 2.2 + Math.abs(o) ** 1.6 * vh * 0.42 + (on ? Math.sin(t * 3 + j * 0.6) * vh * 0.2 : 0), vh * 12.5, a, false, { sh: 0.8 });
        }
        if (on) {
          const gl = x.createRadialGradient(s.x, Y + g.h / 2, g.h * 0.3, s.x, Y + g.h / 2, g.w * 0.66);
          gl.addColorStop(0, U.rgba(c, 0.55)); gl.addColorStop(1, U.rgba(c, 0)); x.fillStyle = gl; x.fillRect(X - g.w * 0.2, Y - vh * 6, g.w * 1.4, g.h + vh * 12);
        }
        // καρτέλα από σκούρο ξύλο με μεταλλικό χείλος
        U.rr(x, X, Y, g.w, g.h, vh * 1.6);
        const w = x.createLinearGradient(0, Y, 0, Y + g.h); w.addColorStop(0, '#3b2112'); w.addColorStop(1, '#1d0f08'); x.fillStyle = w; x.fill();
        x.lineWidth = vh * (on ? 0.6 : 0.28); x.strokeStyle = on ? c : 'rgba(224,178,96,.55)'; x.stroke();
        const name = p.name + (this.gone(p) ? ' (εκτός)' : '');
        x.font = this.font(vh * 2.8); x.textAlign = 'left'; x.textBaseline = 'middle';
        let nm = name; while (x.measureText(nm).width > g.w - vh * 15 && nm.length > 2) nm = nm.slice(0, -2) + '…';
        this.text(nm, X + vh * 2, Y + vh * 3.4, vh * 2.8, c, { stroke: false, align: 'left' });
        const pts = this.phase === 'score' ? p.score : p.xpts + sumPts(p.won);
        const b = 1 + 0.35 * Math.max(0, 1 - (t - p.bump) * 2.5);
        this.text(String(pts), X + vh * 2, Y + vh * 8.4, vh * 5 * b, '#ffe27a', { stroke: false, align: 'left', fam: 'Comfortaa', w: 700 });
        x.font = this.font(vh * 5 * b, 700, 'Comfortaa');
        this.text(pts === 1 ? 'πόντος' : 'πόντοι', X + vh * 3.2 + x.measureText(String(pts)).width, Y + vh * 9.2, vh * 2.1, '#e9d6b4', { stroke: false, align: 'left', w: 600 });
        this.text(plural(p.won.length, 'φύλλο', 'φύλλα') + (p.xeri ? ` · ${plural(p.xeri, 'ξερή', 'ξερές')}` : ''), X + vh * 2, Y + vh * 12.9, vh * 2.1, p.xeri ? '#ffe27a' : '#e9d6b4', { stroke: false, align: 'left', w: 700 });
        // όσα μάζεψε· κάθε ξερή μένει πλάγια, όπως στο καφενείο
        const wp = this.wonPos(p), wn = p.won.length, h = vh * 9.4;
        if (!wn) { U.rr(x, wp.x - h * 0.35, wp.y - h / 2, h * 0.7, h, vh * 0.6); x.lineWidth = vh * 0.18; x.strokeStyle = 'rgba(233,214,180,.28)'; x.stroke(); }
        else {
          p.xc.slice(-4).forEach((q, k) => this.drawCard(q, wp.x - vh * 2.6, wp.y - h * 0.24 + k * vh * 1.5, h, -Math.PI / 2, true, { sh: 0.6 }));
          for (let k = 0; k < Math.min(5, Math.ceil(wn / 7)); k++) this.drawCard('', wp.x - k * vh * 0.16, wp.y - k * vh * 0.26, h, 0.04, false, { sh: k ? 0.2 : 0.8 });
        }
        // χρόνος που μένει
        if (on && this.phase === 'turn' && !p.bot) {
          const left = U.clamp(1 - (t - this.turnT) / TURN_SEC, 0, 1), low = left * TURN_SEC < HURRY;
          U.rr(x, X + vh * 2, Y - vh * 0.45, (g.w - vh * 4), vh * 0.9, vh * 0.45); x.fillStyle = 'rgba(0,0,0,.65)'; x.fill();
          U.rr(x, X + vh * 2, Y - vh * 0.45, Math.max(vh * 0.9, (g.w - vh * 4) * left), vh * 0.9, vh * 0.45); x.fillStyle = low && Math.sin(t * 12) > 0 ? '#ff5b4d' : low ? '#ff9a5b' : c; x.fill();
        }
      });
    }

    drawSays() {
      const x = this.ctx, vh = this.vh, g = this.seatGeom();
      for (const p of this.parts) {
        const k = p.say ? this.time - p.say.t0 : 9;
        if (k > SAY_SEC) { p.say = null; continue; }
        const s = this.seatPos(p), sc = U.easeOutBack(Math.min(1, k * 5)) * Math.min(1, (SAY_SEC - k) * 6);
        if (sc <= 0) continue;
        x.save(); x.translate(s.x, g.y - vh * 13); x.scale(sc, sc);
        x.font = this.font(vh * 2.9, 800);
        const w = x.measureText(p.say.text).width + vh * 4.4, h = vh * 6;
        U.rr(x, -w / 2, -h, w, h, vh * 2.4); x.fillStyle = '#fffaf0'; x.fill(); x.lineWidth = vh * 0.45; x.strokeStyle = p.color.hex; x.stroke();
        x.beginPath(); x.moveTo(-vh * 1.6, -vh * 0.3); x.lineTo(0, vh * 2.3); x.lineTo(vh * 1.6, -vh * 0.3); x.fillStyle = '#fffaf0'; x.fill();
        this.text(p.say.text, 0, -h / 2, vh * 2.9, '#2a1a10', { stroke: false });
        x.restore();
      }
    }

    // η μεγάλη στιγμή: τα δύο ίδια φύλλα χτυπούν μεταξύ τους
    drawXeri() {
      const x = this.ctx, W = this.W, H = this.H, vh = this.vh, q = this.xfx, k = this.time - q.t0;
      const a = Math.min(1, k * 7) * Math.min(1, (XERI_SEC - k) * 4), cx = W / 2, cy = H * 0.4;
      x.save(); x.globalAlpha = a;
      x.fillStyle = 'rgba(6,3,2,.78)'; x.fillRect(0, 0, W, H);
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, vh * 85); g.addColorStop(0, 'rgba(255,214,110,.6)'); g.addColorStop(0.45, U.rgba(q.p.color.hex, 0.28)); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.beginPath();
      for (let i = 0; i < 14; i++) { const r = k * 0.28 + i * Math.PI / 7; x.moveTo(cx, cy); x.lineTo(cx + Math.cos(r) * vh * 120, cy + Math.sin(r) * vh * 120); x.lineTo(cx + Math.cos(r + 0.21) * vh * 120, cy + Math.sin(r + 0.21) * vh * 120); }
      x.fill();
      const m = U.easeOutBack(U.clamp(k * 3.2, 0, 1)), h = vh * 44, off = vh * (70 - 56 * m);
      this.drawCard(q.a, cx - off, cy, h, -0.14 - (1 - m) * 0.8, true, { lift: 2 });
      this.drawCard(q.b, cx + off, cy, h, 0.14 + (1 - m) * 0.8, true, { lift: 2 });
      if (k > 0.3 && k < 0.5) { x.globalAlpha = a * (1 - (k - 0.3) / 0.2) * 0.8; x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.globalAlpha = a; }
      if (k > 0.3) {
        const s = 1 + 1.4 * Math.pow(1 - Math.min(1, (k - 0.3) * 5), 2);
        this.text('ΞΕΡΗ!', cx, H * 0.69, vh * 19 * s, '#ffd447', { fam: 'Comfortaa', w: 700, sw: vh * 2.6, ink: '#6d0f1d' });
        this.text(`${q.p.name}  +${q.pts} πόντοι`, cx, H * 0.84, vh * 5.6, '#fff', { sw: vh * 1.1 });
      }
      x.restore();
      this.drawBits('coin');
    }

    drawScoreTable() {
      const x = this.ctx, W = this.W, H = this.H, vh = this.vh, n = this.parts.length;
      const t = this.time - this.scoreT, k = Math.min(1, t / 0.4);
      x.fillStyle = `rgba(6,3,2,${0.72 * k})`; x.fillRect(0, 0, W, H);
      const bw = Math.min(W * 0.84, vh * 146), rowH = vh * 10.5, bh = vh * 21 + n * rowH;
      const bx = (W - bw) / 2, by = (H - bh) / 2 + (1 - k) * vh * 8;
      x.globalAlpha = k;
      U.rr(x, bx, by, bw, bh, vh * 1.4); x.fillStyle = '#f4ead0'; x.fill();
      x.save(); x.clip(); x.fillStyle = '#7d1f2b'; x.fillRect(bx, by, bw, vh * 10); x.restore();
      this.text('Ο λογαριασμός', W / 2, by + vh * 5.2, vh * 5, '#fff3d8', { fam: 'Comfortaa', w: 700, stroke: false });
      const cols = [0.05, 0.4, 0.57, 0.73, 0.9];
      ['Παίκτης', 'Φύλλα', 'Πόντοι φύλλων', 'Ξερές', 'Σύνολο'].forEach((s, i) => this.text(s, bx + bw * cols[i], by + vh * 14.4, vh * 2.3, '#6b5439', { stroke: false, w: 700, align: i ? 'center' : 'left' }));
      const rank = [...this.parts].sort((a, b) => b.score - a.score || b.won.length - a.won.length);
      rank.forEach((p, i) => {
        const y = by + vh * 22.5 + i * rowH, r = t - 0.5 - (n - 1 - i) * 0.55; // ο πρώτος αποκαλύπτεται τελευταίος
        x.strokeStyle = 'rgba(70,110,150,.35)'; x.lineWidth = vh * 0.15; x.beginPath(); x.moveTo(bx + vh * 2, y + rowH / 2); x.lineTo(bx + bw - vh * 2, y + rowH / 2); x.stroke();
        if (r <= 0) return;
        x.globalAlpha = k * Math.min(1, r * 4);
        if (i === 0) { U.rr(x, bx + vh * 2, y - rowH * 0.44, bw - vh * 4, rowH * 0.88, vh * 1.2); x.fillStyle = 'rgba(214,160,40,.3)'; x.fill(); }
        const roll = Math.min(1, r / 0.7), o = { stroke: false }, mid = (s, c, z, col = '#2a2118') => this.text(s, bx + bw * cols[c], y, vh * z, col, o);
        x.fillStyle = p.color.hex; x.beginPath(); x.arc(bx + bw * cols[0] + vh * 1.2, y, vh * 1.7, 0, 7); x.fill(); x.lineWidth = vh * 0.25; x.strokeStyle = 'rgba(40,20,5,.5)'; x.stroke();
        let nm = p.name; x.font = this.font(vh * 3.4); while (x.measureText(nm).width > bw * 0.24 && nm.length > 2) nm = nm.slice(0, -2) + '…';
        this.text(nm, bx + bw * cols[0] + vh * 4.4, y, vh * 3.4, '#2a2118', { ...o, align: 'left' });
        mid(`${p.won.length}` + (p.mpts ? '  (+3)' : ''), 1, 3); mid(`${p.cpts}`, 2, 3);
        mid(p.xeri ? `${p.xeri}  (+${p.xpts})` : '0', 3, 3, p.xeri ? '#9c1830' : '#2a2118');
        this.text(String(Math.round(p.score * roll)), bx + bw * cols[4], y, vh * 5.2, '#9c1830', { ...o, fam: 'Comfortaa', w: 700 });
      });
      x.globalAlpha = 1;
    }
  }

  Mini.games.xeri = XeriGame;
})();
