// «Πάντα ξέρω!»: τηλεπαιχνίδι γνώσεων με παρουσιαστή τον Μπαμπού το πάντα.
// Τέσσερις γύροι: Ζέσταμα (όλοι μαζί), Τούρτες (πατάς πρώτος, σωστό = τούρτα σε άλλον),
// Βόμβα (γυρνάει από χέρι σε χέρι) και Τελικός (οι πόντοι λιώνουν). Ερωτήσεις και ατάκες: js/quiz-data.js.
// Όλη η σκηνή σχεδιάζεται σε συντεταγμένες 1672×941 (το μέγεθος των εικόνων) και κλιμακώνεται στην οθόνη.
(function () {
  'use strict';
  const { Base, U } = Mini;
  const { CATS, QUESTIONS, LINES, VOICED, VOICE_DIR } = window.QUIZ;

  const SW = 1672, SH = 941;
  const SHOW = 'Dela Gothic One', BODY = 'Commissioner';
  const BULB = '#ffd98a', NIGHT = '#020c35';
  const OPT = [ // χρώμα, χρώμα κειμένου (τα σχήματα: κύκλος, τρίγωνο, τετράγωνο, ρόμβος)
    ['#1a67c4', '#ffffff'], ['#ffa14a', '#2a1200'], ['#17783a', '#ffffff'], ['#f2c21a', '#2a1f00'],
  ];
  // θέση κάθε ζώου ανά χρώμα παίκτη: στήλη εικόνας (x0..x1) και κέντρο βάθρου
  const SEATS = [
    { x0: 430, x1: 765, cx: 615, face: [615, 590], ink: '#ffffff' },   // αλεπού
    { x0: 765, x1: 1068, cx: 918, face: [915, 575], ink: '#ffffff' },  // φώκια
    { x0: 1068, x1: 1370, cx: 1220, face: [1190, 580], ink: '#ffffff' }, // κουκουβάγια
    { x0: 1370, x1: 1672, cx: 1520, face: [1505, 565], ink: '#2a1f00' }, // κατσίκα
  ];
  const COL_Y0 = 452, COL_Y1 = 890, SPLIT = 728;
  const ROUNDS = [
    { name: 'Ζέσταμα', n: 5, rule: 'Απαντούν όλοι. Σωστή +100, ο πιο γρήγορος +50.' },
    { name: 'Τούρτες', n: 5, rule: 'Πάτα πρώτος και βρες το: +200 και μια τούρτα για όποιον θες.' },
    { name: 'Βόμβα', n: 2, rule: 'Σωστή: +50 και φεύγει. Σκάει στα χέρια σου: −300.' },
    { name: 'Τελικός', n: 5, rule: 'Ξεκινάς από 400 και οι πόντοι λιώνουν. Λάθος: −100.' },
  ];
  const LEVELS = [
    { name: 'Παιδιά', sub: 'Εύκολες ερωτήσεις', lv: [1], slow: 1.35 },
    { name: 'Όλοι μαζί', sub: 'Εύκολες και μέτριες', lv: [1, 2], slow: 1.1 },
    { name: 'Δύσκολες', sub: 'Για όσους διαβάζουν', lv: [2, 3], slow: 1 },
  ];
  const T = { warm: 12, race: 12, buzz: 5, bomb: 9, final: 10, pick: 8, level: 15 };
  const POSES = ['idle', 'cheer', 'sad', 'pied', 'soot'];

  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const signed = (n) => (n < 0 ? '−' : '+') + fmt(Math.abs(n));
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  };

  // ---------- εικόνες ----------
  // Οι σκηνές έχουν ίδια κάμερα: φόντο = άδεια βάθρα, και από κάθε πόζα κόβω μία στήλη ανά ζώο με μαλακές άκρες.
  const art = { ready: false, bg: null, col: {}, host: {}, pie: null, bomb: null };
  let artJob = null;
  const loadImg = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  function cut(img, x, y, w, h, mask) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.drawImage(img, -x, -y, SW, SH);
    g.globalCompositeOperation = 'destination-in';
    mask(g, w, h);
    return c;
  }
  function fade(g, w, h, l, r, t, b) {
    const pass = (x0, y0, x1, y1, a, z, len) => {
      if (!a && !z) return;
      const k = g.createLinearGradient(x0, y0, x1, y1);
      k.addColorStop(0, a ? 'rgba(0,0,0,0)' : '#000'); if (a) k.addColorStop(a / len, '#000');
      if (z) k.addColorStop(1 - z / len, '#000'); k.addColorStop(1, z ? 'rgba(0,0,0,0)' : '#000');
      g.fillStyle = k; g.fillRect(0, 0, w, h);
    };
    pass(0, 0, w, 0, l, r, w); pass(0, 0, 0, h, t, b, h);
  }
  function loadArt() {
    if (artJob) return artJob;
    const D = 'img/quiz/';
    artJob = Promise.all([loadImg(D + 'empty.jpg'), ...POSES.map((p) => loadImg(D + p + '.jpg')), loadImg(D + 'pie.webp'), loadImg(D + 'bomb.webp')]).then((im) => {
      if (!im[0] || !im[1]) { artJob = null; return; } // χωρίς δίκτυο: ξαναδοκιμάζει στο επόμενο παιχνίδι
      art.bg = im[0]; art.pie = im[6]; art.bomb = im[7];
      const hostCut = (img) => {
        const c = cut(img, 0, 0, 610, SH, (g, w, h) => {
          // το πάντα: αριστερά όλο το ύψος, και το χέρι του μπροστά από την οθόνη (πιο πάνω είναι το χρονόμετρο)
          const m = document.createElement('canvas'); m.width = w; m.height = h; const q = m.getContext('2d');
          q.fillStyle = '#000'; q.filter = 'blur(4px)'; q.fillRect(-20, -20, 446, h + 40); q.fillRect(-20, 250, 622, 204);
          g.drawImage(m, 0, 0);
        });
        return c;
      };
      art.host.shut = hostCut(im[0]);
      POSES.forEach((p, k) => {
        const img = im[k + 1] || im[1];
        art.host[p] = hostCut(img);
        art.col[p] = SEATS.map((s, i) => cut(img, s.x0, COL_Y0, s.x1 - s.x0, COL_Y1 - COL_Y0, (g, w, h) => {
          fade(g, w, h, 10, i === 3 ? 0 : 10, 22, 8);
        }));
      });
      art.ready = true;
    });
    return artJob;
  }

  class QuizGame extends Base {
    constructor(c, h) {
      super(c, h); this.WIN = 0;
      this.fits = new Map(); this.voice = null; this.say_ = null; this.bits = []; this.pops = [];
    }

    // ---------- αρχή ----------
    setup() {
      loadArt();
      if (document.fonts && document.fonts.load) {
        Promise.all([document.fonts.load(`40px "${SHOW}"`, 'Πάντα 123'), document.fonts.load(`800 40px "${BODY}"`, 'Πάντα abc'), document.fonts.load(`600 40px "${BODY}"`, 'Πάντα abc')])
          .then(() => this.fits.clear(), () => {});
      }
      this.tok = 0; this.round = -1; this.qn = 0; this.asked = 0; this.q = null; this.opts = []; this.dead = [];
      this.bits = []; this.pops = []; this.pie = null; this.bomb = null; this.say_ = null; this.hostPose = null; this.lastLine = {};
      const taken = [];
      for (const p of this.parts) {
        let s = TVP.COLORS.findIndex((c) => c.hex === p.color.hex);
        if (s < 0 || taken.includes(s)) s = [0, 1, 2, 3].find((i) => !taken.includes(i));
        taken.push(s);
        Object.assign(p, { seat: s, right: 0, fast: 0, ans: null, gain: 0, pose: 'idle', poseEnd: 0, poseAt: -9, shown: 0, ready: false });
      }
      this.level = U.clamp(store.get('tvp_quiz_level', 1) | 0, 0, 2);
      this.used = new Set(store.get('tvp_quiz_used', []));
      this.go('hello');
      this.say('hello');
      this.later(3.2, () => this.askLevel());
      this.changed();
    }

    end() { this.hush(); super.end(); }

    // αλλαγή φάσης: ό,τι είχε προγραμματιστεί για την προηγούμενη ακυρώνεται
    go(phase) { this.phase = phase; this.phaseT = this.time; this.tok++; this.limit = 0; }
    later(sec, fn) { const k = this.tok; this.after(sec, () => { if (this.tok === k && this.running) fn(); }); }
    live() { const l = this.parts.filter((p) => !this.gone(p)); return l.length ? l : this.parts; }
    boss() { return this.parts.find((p) => p.p && !this.gone(p)) || this.parts[0]; }
    slow() { return LEVELS[this.level].slow; }

    askLevel() {
      this.go('level'); this.say('level');
      this.limit = T.level;
      this.later(T.level, () => this.setLevel(this.level));
      this.changed();
    }
    setLevel(i) {
      this.level = i; store.set('tvp_quiz_level', i);
      this.sfx('point');
      this.nextRound();
    }

    // ---------- γύροι ----------
    nextRound() {
      this.round++; this.qn = 0; this.q = null; this.bomb = null; this.pie = null;
      if (this.round >= ROUNDS.length) return this.finale();
      this.go('intro');
      this.parts.forEach((p) => { p.ready = false; p.ans = null; });
      this.sfx('go');
      const d = this.say('r' + this.round, true);
      this.later(Math.max(5, d + 0.8), () => this.nextQ());
      this.changed();
    }
    nextQ() {
      if (this.qn >= ROUNDS[this.round].n) return this.standings();
      this.qn++;
      if (this.round === 2) return this.startBomb();
      this.ask();
    }
    standings() {
      if (this.round >= ROUNDS.length - 1) return this.finale();
      this.go('board'); this.q = null; this.bomb = null;
      const r = this.ranked(), tie = r.length > 1 && r[0].score === r[1].score;
      this.boardOrder = r;
      const d = this.say(tie ? 'tie' : 'lead-' + r[0].seat);
      this.sfx('blip');
      this.later(Math.max(4, d + 0.6), () => this.nextRound());
      this.changed();
    }
    ranked() { return [...this.parts].sort((a, b) => b.score - a.score || b.right - a.right || b.fast - a.fast); }

    finale() {
      const w = this.ranked()[0];
      this.go('end'); this.q = null; this.winner = w; this.over = true;
      this.parts.forEach((p) => this.pose(p, p === w ? 'cheer' : 'sad', 99));
      this.host('cheer', 3);
      const d = this.say('win-' + w.seat);
      this.sfx('finish');
      this.changed();
      this.later(Math.max(3.4, d + 0.4), () => this.finish(w));
    }
    winText(w) {
      const n = w.right;
      return `${fmt(w.score)} πόντοι · ${n} ${n === 1 ? 'σωστή απάντηση' : 'σωστές απαντήσεις'}`;
    }

    // ---------- ερωτήσεις ----------
    draw_() {
      const lv = LEVELS[this.level].lv;
      const pool = () => QUESTIONS.filter((q) => lv.includes(q.lv) && !this.used.has(q.id));
      let c = pool();
      if (!c.length) { QUESTIONS.forEach((q) => { if (lv.includes(q.lv)) this.used.delete(q.id); }); c = pool(); }
      // εναλλάξ δυσκολία και όχι δύο φορές στη σειρά η ίδια κατηγορία
      const want = lv[this.asked % lv.length];
      const best = c.filter((q) => q.lv === want && (!this.q || q.cat !== this.q.cat));
      const q = U.pick(best.length ? best : c);
      this.used.add(q.id); store.set('tvp_quiz_used', [...this.used]);
      this.asked++;
      return q;
    }
    ask(quick) {
      const q = this.draw_();
      this.q = q; this.opts = shuffle(q.a); this.correct = this.opts.indexOf(q.a[0]);
      this.dead = []; this.reveal_ = false; this.buzzed = null; this.buzzes = [];
      this.parts.forEach((p) => { p.ans = null; p.gain = 0; p.locked = false; });
      this.go('ask');
      this.sfx('blip');
      const v = VOICED[q.id] ? this.speak(q.id, q.q, true) : 0;
      this.later(Math.max(v, U.clamp(1 + q.q.length * 0.034, 1.8, 3.6) * (quick ? 0.75 : 1) * this.slow()), () => this.open());
      this.changed();
    }
    open() {
      this.go('answer'); this.openAt = performance.now();
      this.sfx('pop');
      const r = this.round;
      if (r === 0 || r === 3) {
        this.limit = (r ? T.final : T.warm) * this.slow();
        this.later(this.limit, () => this.reveal());
        this.live().filter((p) => p.bot).forEach((b) => this.botAnswer(b, 1.8, this.limit * 0.7));
      } else if (r === 1) {
        this.limit = T.race * this.slow();
        this.later(this.limit, () => this.reveal());
        this.botsBuzz();
      } else {
        this.limit = T.bomb * this.slow();
        const h = this.bomb.holder;
        this.later(this.limit, () => this.bombAnswer(h, -1));
        if (h.bot) this.botAnswer(h, 1.2, 4);
      }
      this.changed();
    }

    // ---------- είσοδος από τα κινητά ----------
    input(part, msg, now) {
      if (!part || this.over) return;
      const i = msg.i | 0;
      if (msg.type === 'tap') {
        if (this.phase === 'intro') return this.ready(part);
        if (this.phase === 'answer' && this.round === 1) this.buzz(part, now);
        return;
      }
      if (msg.type !== 'ans' || i < 0 || i > 3) return;
      if (this.phase === 'level') { if (part === this.boss() && i < 3) this.setLevel(i); return; }
      if (this.phase === 'pick') { const t = this.targets[i]; if (this.time - this.phaseT > 0.5 && part === this.buzzed && t) this.throwPie(part, t); return; }
      if (msg.q !== this.asked) return; // άργησε: ήταν για την προηγούμενη ερώτηση
      const at = Math.max(0, now - this.openAt - U.clamp((part.p && part.p.rtt) || 0, 0, 300) / 2) / 1000;
      if (this.phase === 'buzzed') { if (part === this.buzzed) this.buzzAnswer(part, i); return; }
      if (this.phase !== 'answer') return;
      if (this.round === 2) { if (part === this.bomb.holder) this.bombAnswer(part, i); return; }
      if (this.round !== 1) this.lock(part, i, at);
    }
    ready(part) {
      if (part.ready || this.time - this.phaseT < 0.8) return;
      part.ready = true; this.sfx('blip');
      if (this.live().filter((p) => !p.bot).every((p) => p.ready)) { this.hush(); return this.nextQ(); }
      this.changed();
    }

    // ---------- ρομπότ ----------
    botKnows() { return Math.random() < [0, 0.75, 0.55, 0.4][this.q.lv]; }
    botPick() {
      if (this.botKnows()) return this.correct;
      return U.pick([0, 1, 2, 3].filter((i) => i !== this.correct && !this.dead.includes(i)));
    }
    botAnswer(b, a, z) {
      const t = U.rand(a, z);
      this.later(t, () => (this.round === 2 ? this.bombAnswer(b, this.botPick()) : this.lock(b, this.botPick(), t)));
    }
    botsBuzz() {
      for (const b of this.live()) if (b.bot && !b.locked && Math.random() < 0.65) this.later(U.rand(2.4, 7), () => this.buzz(b, performance.now()));
    }

    // ---------- γύροι 1 και 4: απαντούν όλοι ----------
    worth(at) { return Math.max(20, Math.round((400 * (1 - at / this.limit)) / 10) * 10); }
    lock(p, i, at) {
      if (p.ans) return;
      const ok = i === this.correct;
      p.ans = { i, ok, at };
      p.gain = ok ? (this.round === 3 ? this.worth(at) : 100) : this.round === 3 ? -100 : 0;
      this.sfx('pump');
      if (this.live().every((q) => q.ans)) this.later(0.6, () => this.phase === 'answer' && this.reveal());
      this.changed();
    }
    reveal() {
      const all = this.live(), ok = this.parts.filter((p) => p.ans && p.ans.ok).sort((a, b) => a.ans.at - b.ans.at);
      const late = !this.parts.some((p) => p.ans);
      this.go('reveal'); this.reveal_ = true;
      if (this.round !== 1) {
        if (ok.length) { ok[0].fast++; if (this.round === 0) ok[0].gain += 50; }
        for (const p of this.parts) {
          if (p.gain) this.add(p, p.gain);
          if (p.ans) this.pose(p, p.ans.ok ? 'cheer' : 'sad', 3.4);
          if (p.ans && p.ans.ok) p.right++;
          this.buzzPhone(p, !!(p.ans && p.ans.ok));
        }
      }
      this.host(ok.length ? 'cheer' : 'sad', 1.6);
      this.sfx(ok.length ? 'point' : 'buzz');
      const d = this.say(late ? 'late' : !ok.length ? 'none' : ok.length === all.length && all.length > 1 ? 'all' : 'some');
      this.later(Math.max(3.4, d + 0.4), () => this.nextQ());
      this.changed();
    }
    buzzPhone(p, ok) { this.fx(p, '', ok ? [60, 40, 120] : [200], ok); }
    add(p, n) {
      const from = p.score; p.score = Math.max(0, p.score + n);
      p.lost = from - p.score;
      if (p.score !== from) this.pops.push({ p, text: signed(p.score - from), t: this.time, good: n > 0 });
    }

    // ---------- γύρος 2: τούρτες ----------
    buzz(p, now) {
      if (this.phase !== 'answer' || p.locked || this.buzzes.some((b) => b.p === p)) return;
      const lag = U.clamp((p.p && p.p.rtt) || 0, 0, 300) / 2;
      this.buzzes.push({ p, t: now - lag });
      // μικρό περιθώριο, ώστε να μη χάνει όποιος έχει πιο αργό Wi‑Fi
      if (this.buzzes.length === 1) this.later(0.18, () => {
        this.raceLeft = Math.max(5, this.limit - (this.time - this.phaseT));
        this.buzzed = this.buzzes.sort((a, b) => a.t - b.t)[0].p;
        this.buzzes = [];
        this.go('buzzed'); this.limit = T.buzz * this.slow();
        this.sfx('star'); this.say('buzz-' + this.buzzed.seat);
        this.fx(this.buzzed, '', [50]);
        const w = this.buzzed;
        this.later(this.limit, () => this.buzzAnswer(w, -1));
        if (w.bot) this.later(U.rand(1.2, 2.6), () => this.buzzAnswer(w, this.botPick()));
        this.changed();
      });
    }
    buzzAnswer(p, i) {
      if (this.phase !== 'buzzed' || this.dead.includes(i)) return;
      if (i === this.correct) {
        p.right++; p.fast++; p.ans = { i, ok: true };
        this.reveal_ = true; this.add(p, 200);
        this.pose(p, 'cheer', 3); this.host('cheer', 1.2); this.buzzPhone(p, true);
        this.sfx('point');
        this.targets = this.parts.filter((q) => q !== p && !this.gone(q));
        if (!this.targets.length) this.targets = this.parts.filter((q) => q !== p);
        this.go('pick');
        if (!this.targets.length) { this.later(2.6, () => this.nextQ()); return this.changed(); } // έμεινε μόνος του
        if (this.targets.length === 1) this.later(1.5, () => this.throwPie(p, this.targets[0]));
        else {
          this.limit = T.pick; this.say('pick');
          this.later(p.bot ? U.rand(1.6, 2.8) : T.pick, () => this.throwPie(p, p.bot ? [...this.targets].sort((a, b) => b.score - a.score)[0] : U.pick(this.targets)));
        }
        return this.changed();
      }
      p.locked = true; p.ans = { i, ok: false }; if (i >= 0) this.dead.push(i);
      this.add(p, -100); this.pose(p, 'sad', 3); this.buzzPhone(p, false);
      this.sfx('buzz'); this.buzzed = null;
      if (!this.live().some((q) => !q.locked)) return this.reveal();
      this.say('wrong');
      this.go('answer'); this.openAt = performance.now(); this.limit = this.raceLeft;
      this.later(this.limit, () => this.reveal());
      this.botsBuzz();
      this.changed();
    }
    throwPie(from, to) {
      if (this.phase !== 'pick') return;
      this.go('pie');
      this.pie = { from: from.seat, to, t: this.time, hit: false };
      this.sfx('dash');
      this.later(0.65, () => {
        this.pie.hit = true;
        this.pose(to, 'pied', 3.6); this.host('pied', 1.8);
        this.splat(...SEATS[to.seat].face, '#fffaf0');
        this.add(to, -200); this.fx(to, '', [250], true);
        this.sfx('splat');
        const d = this.say('pie-' + to.seat);
        this.later(Math.max(3.2, d + 0.3), () => { this.pie = null; this.nextQ(); });
        this.changed();
      });
      this.changed();
    }

    // ---------- γύρος 3: βόμβα ----------
    startBomb() {
      const l = this.live();
      const holder = this.qn === 1 ? this.ranked().find((p) => l.includes(p)) : U.pick(l);
      const fuse = U.rand(20, 32) * this.slow();
      this.bomb = { holder, from: null, moveT: -9, start: this.time, end: this.time + fuse, tick: 0 };
      this.ask(true);
    }
    bombAnswer(p, i) {
      if (this.phase !== 'answer' || !this.bomb || p !== this.bomb.holder) return;
      const ok = i === this.correct, b = this.bomb;
      p.ans = { i, ok }; this.reveal_ = true;
      this.go('bombres');
      if (ok) {
        p.right++; this.add(p, 50); this.pose(p, 'cheer', 1.4); this.sfx('point');
        const l = this.live(), order = [...l].sort((x, y) => x.seat - y.seat);
        const next = order.find((q) => q.seat > p.seat) || order[0];
        if (next !== p) { b.from = p; b.holder = next; b.moveT = this.time + 0.35; this.after(0.35, () => this.sfx('dash')); this.fx(next, '', [60, 40, 60]); }
      } else { this.pose(p, 'sad', 1.4); this.sfx('buzz'); }
      this.buzzPhone(p, ok);
      this.say(ok ? 'pass' : 'hold');
      this.later(1.7, () => this.ask(true));
      this.changed();
    }
    explode() {
      const b = this.bomb, p = b.holder, [x, y] = SEATS[p.seat].face;
      this.bomb = null; this.boomed = p; this.reveal_ = this.phase === 'bombres';
      this.go('boom'); this.boom = { t: this.time, x, y: y + 40 };
      this.pose(p, 'soot', 4.4); this.host('soot', 2);
      this.add(p, -300); this.fx(p, '', [400, 80, 200], true);
      this.sfx('boom'); this.sfx('gun');
      this.splat(x, y, '#3a3440');
      const d = this.say('boom-' + p.seat);
      this.later(Math.max(4, d + 0.4), () => this.nextQ());
      this.changed();
    }

    // ---------- παρουσιαστής ----------
    say(key, wall) {
      const l = LINES[key]; if (!l) return 0;
      let n = (Math.random() * l.length) | 0;
      if (l.length > 1 && n === this.lastLine[key]) n = (n + 1) % l.length;
      this.lastLine[key] = n;
      return this.speak(`${key}-${n + 1}`, l[n], wall);
    }
    speak(id, text, wall) {
      this.hush();
      const d = VOICED[id] || 1 + text.length * 0.055;
      this.say_ = { text, wall: !!wall, t: this.time, end: this.time + d };
      if (VOICED[id]) {
        const a = (this.voice = new Audio(VOICE_DIR + id + '.mp3'));
        const r = a.play(); if (r && r.catch) r.catch(() => {});
      }
      return d;
    }
    hush() { if (this.voice) { try { this.voice.pause(); } catch (e) {} this.voice = null; } this.say_ = null; }
    host(pose, sec) { this.hostPose = { pose, end: this.time + sec }; }
    pose(p, name, sec) { p.pose = name; p.poseAt = this.time; p.poseEnd = this.time + sec; }

    // ---------- κινητό ----------
    ctrl(p) {
      const c = { mode: 'quiz', view: 'wait', q: this.asked, seat: p.seat, pts: fmt(p.score), label: '', sub: '', active: false };
      const keys = () => Object.assign(c, { view: 'keys', opts: this.opts, dead: this.dead, picked: p.ans ? p.ans.i : null, correct: this.reveal_ ? this.correct : null });
      switch (this.phase) {
        case 'hello': c.label = 'Πάντα ξέρω!'; c.sub = 'Κοίτα την τηλεόραση, ο Μπαμπού σε καλωσορίζει.'; return c;
        case 'level':
          if (p !== this.boss()) { c.label = `Διαλέγει: ${this.boss().name}`; c.sub = 'Σε λίγο ξεκινάμε.'; return c; }
          return Object.assign(c, { view: 'pick', label: 'Πόσο δύσκολα;', active: true, on: this.level, items: LEVELS.map((l) => ({ name: l.name, sub: l.sub })) });
        case 'intro':
          return Object.assign(c, { view: 'dome', dome: 'Πάμε!', active: !p.ready, label: `Γύρος ${this.round + 1}: ${ROUNDS[this.round].name}`, sub: p.ready ? 'Περιμένουμε τους άλλους.' : ROUNDS[this.round].rule });
        case 'board': { const n = this.boardOrder.indexOf(p) + 1; c.label = `Είσαι στη θέση ${n}`; c.sub = `${fmt(p.score)} πόντοι`; return c; }
        case 'end': c.label = p === this.winner ? 'Κέρδισες!' : `Νίκησε: ${this.winner.name}`; c.sub = `${fmt(p.score)} πόντοι`; return c;
        case 'boom': c.label = this.boomed === p ? 'Μπουμ! Έσκασε σε σένα' : 'Μπουμ! Γλίτωσες'; return c;
        case 'ask':
          keys(); c.opts = ['', '', '', '']; c.correct = null; c.label = 'Διάβασε την ερώτηση';
          if (this.round === 1) { c.dome = 'Πάτα!'; }
          if (this.round === 2) c.label = this.bomb.holder === p ? 'Κρατάς τη βόμβα!' : `Βόμβα: ${this.bomb.holder.name}`;
          return c;
        case 'answer':
          keys();
          if (this.round === 1) {
            c.dome = 'Πάτα!'; c.domeOn = !p.locked;
            c.label = p.locked ? 'Λάθος! Παίζουν οι άλλοι' : 'Το ξέρεις; Πάτα πρώτος!';
          } else if (this.round === 2) {
            const h = this.bomb.holder; c.active = h === p;
            c.label = h === p ? 'Κρατάς τη βόμβα!' : `Βόμβα: ${h.name}`;
          } else { c.active = !p.ans; c.label = p.ans ? 'Κλείδωσε!' : 'Διάλεξε απάντηση'; }
          return c;
        case 'buzzed':
          keys(); c.dome = 'Πάτα!'; c.active = this.buzzed === p; c.picked = null;
          c.label = c.active ? 'Απάντησε τώρα!' : `Πρόλαβε: ${this.buzzed.name}`;
          return c;
        case 'pick':
          if (this.buzzed === p && this.targets.length > 1) return Object.assign(c, { view: 'pick', label: 'Ποιος θα φάει την τούρτα;', active: true, items: this.targets.map((t) => ({ name: t.name, sub: fmt(t.score) + ' πόντοι', seat: t.seat })) });
          c.label = this.buzzed === p ? 'Σωστά! +200' : `${this.buzzed.name}: σωστό`; c.sub = this.buzzed === p ? 'Η τούρτα φεύγει.' : 'Κάποιος θα φάει τούρτα…';
          return c;
        case 'pie': c.label = this.pie && this.pie.to === p ? 'Σε σένα η τούρτα!' : 'Κοίτα την τηλεόραση!'; return c;
        default: // reveal, bombres
          keys();
          c.label = !p.ans ? (this.round === 2 ? 'Κοίτα την τηλεόραση!' : this.round === 1 ? 'Κανείς δεν το βρήκε' : 'Δεν απάντησες') : p.ans.ok ? `Σωστά! ${this.round === 2 ? '+50' : signed(p.gain)}` : p.gain < 0 ? `Λάθος! ${signed(p.gain)}` : 'Λάθος!';
          return c;
      }
    }

    // ---------- χρόνος ----------
    update(dt) {
      for (const p of this.parts) {
        p.shown += (p.score - p.shown) * Math.min(1, dt * 7); if (Math.abs(p.score - p.shown) < 1) p.shown = p.score;
        if (p.pose !== 'idle' && this.time > p.poseEnd) { p.pose = 'idle'; p.poseAt = this.time; }
      }
      if (this.say_ && this.time > this.say_.end + 0.5) this.say_ = null;
      if (this.hostPose && this.time > this.hostPose.end) this.hostPose = null;
      this.pops = this.pops.filter((o) => this.time - o.t < 2.4);
      for (const b of this.bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 900 * dt; b.life -= dt; }
      this.bits = this.bits.filter((b) => b.life > 0);

      const left = this.limit ? this.limit - (this.time - this.phaseT) : 0;
      if (this.limit && this.round !== 2 && left > 0 && left < 3.05 && Math.ceil(left) !== this.lastSec) { this.lastSec = Math.ceil(left); this.sfx('count'); }
      if (!this.limit || left > 3.05) this.lastSec = 0;

      const b = this.bomb;
      if (b && (this.phase === 'ask' || this.phase === 'answer' || this.phase === 'bombres')) {
        if (this.gone(b.holder) && this.phase !== 'bombres') { // έφυγε το κινητό του: η βόμβα πάει αλλού
          const o = this.live().filter((p) => p !== b.holder);
          if (o.length && !this.gone(o[0])) { b.from = b.holder; b.holder = o[0]; b.moveT = this.time; return this.ask(true); }
        }
        if (this.time > b.tick) { const k = U.clamp((b.end - this.time) / 26, 0, 1); b.tick = this.time + 0.18 + k * 0.7; this.sfx('tick'); }
        if (this.time > b.end && this.time > b.moveT + 1) this.explode();
      }
      // κλείδωσε το κινητό όποιος είχε τη σειρά: μη μένει το παιχνίδι να περιμένει
      if (this.phase === 'answer' && (this.round === 0 || this.round === 3) && !this.closing && this.live().every((p) => p.ans)) { this.closing = true; this.later(0.6, () => this.reveal()); }
      if (this.phase !== 'answer') this.closing = false;
    }

    splat(x, y, color) {
      for (let i = 0; i < 26; i++) { const a = U.rand(0, 6.28), v = U.rand(120, 520); this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 180, r: U.rand(5, 17), c: color, life: U.rand(0.5, 1) }); }
    }

    // ---------- σχέδιο ----------
    f(size, w, fam) { return `${w || 800} ${size}px "${fam || BODY}", "Noto Sans", sans-serif`; }
    // σπάει το κείμενο σε γραμμές και μικραίνει ώσπου να χωρέσει
    fit(str, maxW, lines, size, w, fam) {
      const key = [str, maxW, lines, size, w, fam].join('|');
      let r = this.fits.get(key); if (r) return r;
      const x = this.ctx; let s = size, out;
      for (; ; s -= 2) {
        x.font = this.f(s, w, fam); out = []; let cur = '', wide = false;
        for (const word of str.split(' ')) {
          const t = cur ? cur + ' ' + word : word;
          if (x.measureText(t).width <= maxW || !cur) cur = t; else { out.push(cur); cur = word; }
          if (x.measureText(cur).width > maxW) wide = true;
        }
        out.push(cur);
        if ((out.length <= lines && !wide) || s <= 16) break;
      }
      if (this.fits.size > 400) this.fits.clear();
      this.fits.set(key, (r = { s, out })); return r;
    }
    say2(str, X, Y, maxW, lines, size, color, o = {}) {
      const x = this.ctx, k = this.fit(str, maxW, lines, size, o.w, o.fam), lh = k.s * (o.lh || 1.2);
      x.font = this.f(k.s, o.w, o.fam); x.textAlign = o.align || 'left'; x.textBaseline = 'middle'; x.fillStyle = color;
      const y0 = o.mid ? Y - ((k.out.length - 1) * lh) / 2 : Y + lh / 2;
      k.out.forEach((l, i) => {
        if (o.stroke) { x.lineJoin = 'round'; x.lineWidth = o.stroke; x.strokeStyle = o.ink || 'rgba(4,8,30,.9)'; x.strokeText(l, X, y0 + i * lh); }
        x.fillText(l, X, y0 + i * lh);
      });
      return k.out.length * lh;
    }
    shape(i, cx, cy, r, color) {
      const x = this.ctx; x.fillStyle = color; x.beginPath();
      if (i === 0) x.arc(cx, cy, r, 0, 7);
      else if (i === 1) { x.moveTo(cx, cy - r); x.lineTo(cx + r * 1.08, cy + r * 0.86); x.lineTo(cx - r * 1.08, cy + r * 0.86); }
      else if (i === 2) x.rect(cx - r * 0.86, cy - r * 0.86, r * 1.72, r * 1.72);
      else { x.moveTo(cx, cy - r * 1.12); x.lineTo(cx + r * 1.12, cy); x.lineTo(cx, cy + r * 1.12); x.lineTo(cx - r * 1.12, cy); }
      x.closePath(); x.fill();
    }

    draw() {
      const x = this.ctx, s = Math.min(this.W / SW, this.H / SH), ox = (this.W - SW * s) / 2, oy = (this.H - SH * s) / 2;
      x.fillStyle = '#0a0a24'; x.fillRect(0, 0, this.W, this.H);
      if (!art.ready) {
        x.font = this.f(this.vh * 6, 400, SHOW); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = BULB;
        x.fillText('Πάντα ξέρω!', this.W / 2, this.H / 2); return;
      }
      const shake = this.boom && this.time - this.boom.t < 0.5 ? (0.5 - (this.time - this.boom.t)) * 36 : 0;
      x.save(); x.beginPath(); x.rect(ox, oy, SW * s, SH * s); x.clip();
      x.translate(ox + U.rand(-shake, shake) * s, oy + U.rand(-shake, shake) * s); x.scale(s, s);
      x.drawImage(art.bg, 0, 0, SW, SH);
      this.drawWall();
      for (const p of this.parts) this.drawPlayer(p);
      this.drawHost();
      for (const p of this.parts) this.drawPod(p);
      this.drawBomb(); this.drawPie(); this.drawBits(); this.drawBoom(); this.drawSay();
      x.restore();
    }

    drawPlayer(p) {
      const x = this.ctx, st = SEATS[p.seat], im = art.col[p.pose][p.seat], w = st.x1 - st.x0, up = SPLIT - COL_Y0;
      const k = this.time - p.poseAt, pop = k < 0.35 ? Math.sin((k / 0.35) * Math.PI) * 0.045 : 0;
      const jump = p.pose === 'cheer' ? Math.abs(Math.sin(this.time * 7 + p.seat)) * 0.03 : 0;
      const sc = 1 + Math.sin(this.time * 2.1 + p.seat * 1.7) * 0.007 + pop + jump;
      x.globalAlpha = this.gone(p) ? 0.35 : 1;
      x.drawImage(im, 0, up, w, COL_Y1 - SPLIT, st.x0, SPLIT, w, COL_Y1 - SPLIT);
      x.drawImage(im, 0, 0, w, up, st.x0, SPLIT - up * sc, w, up * sc);
      x.globalAlpha = 1;
    }
    drawHost() {
      const x = this.ctx, talk = this.say_ && this.time < this.say_.end;
      let im;
      if (this.hostPose) im = art.host[this.hostPose.pose];
      else {
        // στόμα: ανοιγοκλείνει με ακανόνιστο ρυθμό όσο μιλάει
        const t = this.time, open = talk && Math.sin(t * 21) + Math.sin(t * 13.3 + 1) * 0.8 > -0.15;
        im = open ? art.host.idle : art.host.shut;
      }
      const sc = 1 + Math.sin(this.time * 1.7) * 0.002 + (talk ? Math.abs(Math.sin(this.time * 5)) * 0.003 : 0);
      x.drawImage(im, 0, SH - SH * sc, 610, SH * sc);
    }

    drawPod(p) {
      const x = this.ctx, st = SEATS[p.seat], cx = st.cx, hot = this.buzzed === p || (this.bomb && this.bomb.holder === p);
      if (hot) { U.rr(x, cx - 146, 733, 292, 148, 26); x.lineWidth = 7; x.strokeStyle = '#fff'; x.globalAlpha = 0.65 + Math.sin(this.time * 9) * 0.35; x.stroke(); x.globalAlpha = 1; }
      // στην κρέμα και στην κάπνα το βάθρο λερώνεται: σκούρο φόντο για να διαβάζονται οι πόντοι
      if (p.pose === 'pied' || p.pose === 'soot') { U.rr(x, cx - 118, 764, 236, 96, 16); x.fillStyle = 'rgba(8,8,32,.86)'; x.fill(); }
      const ink = p.pose === 'pied' || p.pose === 'soot' ? '#ffffff' : st.ink;
      this.say2(this.gone(p) ? p.name + ' (εκτός)' : p.name, cx, 789, 226, 1, 27, ink, { w: 600, align: 'center', mid: true });
      this.say2(fmt(p.shown), cx, 833, 226, 1, 42, ink, { w: 400, fam: SHOW, align: 'center', mid: true });
      // τι απάντησε: κρυφό ώσπου να βγει η σωστή
      const bx = cx + 116, by = 748;
      if (this.q && p.ans && this.round !== 1 && (this.phase === 'answer' || this.phase === 'reveal' || this.phase === 'bombres') && p.ans.i >= 0) {
        const open = this.reveal_, o = OPT[p.ans.i];
        x.beginPath(); x.arc(bx, by, 27, 0, 7); x.fillStyle = open ? o[0] : NIGHT; x.fill(); x.lineWidth = 5; x.strokeStyle = '#fff'; x.stroke();
        if (open) this.shape(p.ans.i, bx, by, 13, o[1]);
        else this.tickMark(bx, by, 13, '#fff');
      }
      if (this.phase === 'intro' && p.ready) { x.beginPath(); x.arc(bx, by, 27, 0, 7); x.fillStyle = '#17783a'; x.fill(); x.lineWidth = 5; x.strokeStyle = '#fff'; x.stroke(); this.tickMark(bx, by, 13, '#fff'); }
      for (const o of this.pops) if (o.p === p) {
        const k = (this.time - o.t) / 2.4;
        x.globalAlpha = Math.min(1, (1 - k) * 3);
        this.say2(o.text, cx, 520 - U.easeOutBack(Math.min(1, k * 5)) * 34, 280, 1, 58, o.good ? '#8dffb0' : '#ffb3b3', { w: 400, fam: SHOW, align: 'center', mid: true, stroke: 13 });
        x.globalAlpha = 1;
      }
    }
    tickMark(cx, cy, r, c) { const x = this.ctx; x.beginPath(); x.moveTo(cx - r, cy); x.lineTo(cx - r * 0.25, cy + r * 0.75); x.lineTo(cx + r, cy - r * 0.7); x.lineWidth = r * 0.45; x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = c; x.stroke(); x.lineCap = 'butt'; }

    timer(cx, cy, r, left, of, label) {
      const x = this.ctx, k = U.clamp(left / of, 0, 1);
      x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fillStyle = '#24406b'; x.fill();
      x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + k * 6.2832); x.closePath(); x.fillStyle = left < 3 ? '#ff8d7a' : BULB; x.fill();
      x.beginPath(); x.arc(cx, cy, r * 0.79, 0, 7); x.fillStyle = NIGHT; x.fill();
      this.say2(label, cx, cy, r * 1.4, 1, 32, '#fff', { w: 400, fam: SHOW, align: 'center', mid: true });
    }

    drawWall() {
      const x = this.ctx, L = 614, R = 1502, W = R - L, M = 1062;
      const left = this.limit ? Math.max(0, this.limit - (this.time - this.phaseT)) : 0;
      const title = (t, y, size, max = 860) => this.say2(t, M, y, max, 1, size, BULB, { w: 400, fam: SHOW, align: 'center', mid: true });
      const mid = (t, y, size, lines = 2) => this.say2(t, M, y, 850, lines, size, '#fff', { w: 700, align: 'center', mid: true, lh: 1.28 });
      switch (this.phase) {
        case 'hello': title('Πάντα ξέρω!', 215, 104); mid('με τον Μπαμπού', 320, 40, 1); return;
        case 'level':
          title('Πόσο δύσκολα;', 125, 68);
          LEVELS.forEach((l, i) => {
            const X = 640 + i * 285, on = i === this.level;
            U.rr(x, X, 190, 273, 118, 16); x.fillStyle = on ? BULB : '#1b3566'; x.fill();
            this.say2(l.name, X + 138, 232, 250, 1, 34, on ? '#2a1f00' : '#fff', { align: 'center', mid: true });
            this.say2(l.sub, X + 138, 275, 250, 1, 23, on ? '#2a1f00' : '#dfe8ff', { w: 600, align: 'center', mid: true });
          });
          mid(`${this.boss().name}, διάλεξε στο κινητό σου (${Math.ceil(left)}″)`, 366, 32, 1); return;
        case 'intro': {
          const r = ROUNDS[this.round];
          title(r.name, 130, 88);
          mid(r.rule, 250, 38, 2);
          mid('Πατήστε όλοι το κόκκινο κουμπί για να ξεκινήσουμε', 372, 28, 1); return;
        }
        case 'board': {
          const top = Math.max(1, this.boardOrder[0].score), k = Math.min(1, (this.time - this.phaseT) * 1.4);
          title('Βαθμολογία', 92, 46);
          this.boardOrder.forEach((p, i) => {
            const y = 150 + i * 66, w = Math.max(8, 500 * (p.score / top) * (1 - Math.pow(1 - k, 3)));
            this.say2(p.name, 800, y + 24, 180, 1, 30, '#fff', { align: 'right', mid: true });
            U.rr(x, 822, y, w, 48, 10); x.fillStyle = ['#d8202b', '#1a67c4', '#8d2bb3', '#f2b81a'][p.seat]; x.fill();
            this.say2(fmt(p.score), 822 + w + 18, y + 26, 160, 1, 34, '#fff', { w: 400, fam: SHOW, mid: true });
          });
          return;
        }
        case 'end': title(this.winner.name, 180, 104); mid(this.winText(this.winner), 310, 40, 1); return;
        case 'boom': title('Μπουμ!', 200, 120); mid(this.boomed.lost ? `${this.boomed.name}: −${fmt(this.boomed.lost)}` : `${this.boomed.name}: δεν είχε πόντους να χάσει`, 330, 40, 1); return;
      }
      if (!this.q) return;
      const rd = ROUNDS[this.round];
      // επάνω γραμμή: κατηγορία και πού βρισκόμαστε
      this.say2(CATS[this.q.cat], L, 66, 420, 1, 26, BULB, { w: 700 });
      let right = this.round === 2 ? `Βόμβα ${this.qn} από ${rd.n}` : `${rd.name}: ${this.qn} από ${rd.n}`;
      if (this.round === 3 && this.phase === 'answer') right = `Τώρα δίνει ${this.worth(this.time - this.phaseT)}`;
      this.say2(right, R, 66, 440, 1, 26, BULB, { w: 700, align: 'right' });
      this.say2(this.q.q, L, 164, W, 2, 49, '#fff', { mid: true, lh: 1.16 });
      if (left) this.timer(545, 114, 43, left, this.limit, String(Math.ceil(left)));
      else if (this.phase === 'ask') this.timer(545, 114, 43, 1, 1, '?');
      if (this.phase === 'ask') return;
      const k = this.phase === 'answer' && this.round !== 1 ? Math.min(1, (this.time - this.phaseT) * 5) : 1;
      this.opts.forEach((t, i) => {
        const X = L + (i % 2) * 451, Y = 238 + (i >> 1) * 97 + (1 - k) * 20, w = 437, h = 84, o = OPT[i];
        const good = this.reveal_ && i === this.correct, off = (this.reveal_ && !good) || this.dead.includes(i);
        const ink = off ? '#c9d3ea' : o[1];
        x.globalAlpha = k * (off ? 0.3 : 1);
        U.rr(x, X, Y, w, h, 15); x.fillStyle = o[0]; x.fill();
        x.globalAlpha = k;
        this.shape(i, X + 40, Y + h / 2, 17, ink);
        this.say2(t, X + 76, Y + h / 2 + 1, w - 94, 1, 35, ink, { mid: true });
        if (this.dead.includes(i)) x.fillRect(X + 76, Y + h / 2 - 1, Math.min(w - 94, x.measureText(t).width), 4);
        x.globalAlpha = 1;
        if (good) { U.rr(x, X - 4, Y - 4, w + 8, h + 8, 18); x.lineWidth = 7; x.strokeStyle = '#fff'; x.stroke(); }
      });
    }

    handAt(p) { const s = SEATS[p.seat]; return [s.cx - 96, 700]; }
    drawBomb() {
      const b = this.bomb; if (!b || !art.bomb || !this.q) return;
      const x = this.ctx; let [X, Y] = this.handAt(b.holder);
      const k = (this.time - b.moveT) / 0.6;
      if (b.from && k < 1) { const [ax, ay] = this.handAt(b.from), t = Math.max(0, k); X = ax + (X - ax) * t; Y = ay + (Y - ay) * t - Math.sin(t * Math.PI) * 210; }
      const near = U.clamp(1 - (b.end - this.time) / 12, 0, 1), z = 126 * (1 + Math.abs(Math.sin(this.time * (5 + near * 9))) * (0.05 + near * 0.09));
      x.save(); x.translate(X, Y); x.rotate(Math.sin(this.time * 18) * 0.03 * (1 + near * 3)); x.drawImage(art.bomb, -z / 2, -z / 2, z, z);
      const fx = z * this.FUSE[0], fy = z * this.FUSE[1];
      for (let i = 0; i < 9; i++) { const a = U.rand(0, 6.28), l = U.rand(8, 30); x.beginPath(); x.moveTo(fx, fy); x.lineTo(fx + Math.cos(a) * l, fy + Math.sin(a) * l); x.lineWidth = U.rand(2, 5); x.strokeStyle = U.pick(['#fff', '#ffd23f', '#ff8a1f']); x.stroke(); }
      x.restore();
    }
    drawPie() {
      const q = this.pie; if (!q || q.hit || !art.pie) return;
      const x = this.ctx, k = Math.min(1, (this.time - q.t) / 0.65), a = SEATS[q.from], [bx, by] = SEATS[q.to.seat].face;
      const X = a.cx + (bx - a.cx) * k, Y = 690 + (by - 690) * k - Math.sin(k * Math.PI) * 240, z = 170 + k * 40;
      x.save(); x.translate(X, Y); x.rotate(k * 7 * Math.sign(bx - a.cx || 1)); x.drawImage(art.pie, -z / 2, -z / 2, z, z); x.restore();
    }
    drawBits() { const x = this.ctx; for (const b of this.bits) { x.globalAlpha = Math.min(1, b.life * 3); x.beginPath(); x.arc(b.x, b.y, b.r, 0, 7); x.fillStyle = b.c; x.fill(); } x.globalAlpha = 1; }
    drawBoom() {
      const b = this.boom; if (!b) return; const k = (this.time - b.t) / 0.55; if (k > 1) { this.boom = null; return; }
      const x = this.ctx; x.globalAlpha = 1 - k;
      [['#ff7a1f', 300], ['#ffd23f', 210], ['#fff', 120]].forEach(([c, r]) => { x.beginPath(); x.arc(b.x, b.y, r * (0.35 + k * 0.9), 0, 7); x.fillStyle = c; x.fill(); });
      x.globalAlpha = 1;
    }
    drawSay() {
      const s = this.say_; if (!s || s.wall) return;
      this.say2(s.text, 1063, 911, 1160, 2, 30, '#fff', { w: 700, align: 'center', mid: true, lh: 1.1, stroke: 9 });
    }
  }
  QuizGame.prototype.FUSE = [0.25, -0.32]; // άκρη του φιτιλιού ως ποσοστό του μεγέθους της βόμβας

  Mini.games.quiz = QuizGame;
})();
