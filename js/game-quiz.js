// «Πάντα ξέρω!»: τηλεπαιχνίδι γνώσεων με παρουσιαστή τον Μπαμπού το πάντα.
// Δέκα γύροι (ROUNDS). Ο κώδικας κοιτάει πάντα το id του γύρου (this.kind), όχι τον αριθμό του,
// ώστε η σειρά να αλλάζει ελεύθερα. Ερωτήσεις, ατάκες, διαφημίσεις και βραβεία: js/quiz-data.js.
// Όλη η σκηνή σχεδιάζεται σε συντεταγμένες 1672×941 (το μέγεθος των εικόνων) και κλιμακώνεται στην οθόνη.
(function () {
  'use strict';
  const { Base, U } = Mini;
  const { CATS, QUESTIONS, MORE, ADS, SHOUTS, AWARDS, NO_AWARD, LINES, VOICED, VOICE_DIR } = window.QUIZ;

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
    { id: 'warm', name: 'Ζέσταμα', n: 3, rule: 'Απαντούν όλοι. Σωστή +100, ο πιο γρήγορος +50.' },
    { id: 'fact', name: 'Αλήθεια ή μούσι;', n: 4, rule: 'Σωστή +100. Όποιος το χάψει, βγάζει μούσι!' },
    { id: 'pie', name: 'Τούρτες', n: 4, rule: 'Πάτα πρώτος και βρες το: +200 και μια τούρτα για όποιον θες.' },
    { id: 'word', name: 'Έφαγα τα φωνήεντα', n: 4, rule: 'Τι έγραφε; Ξεκινάς από 200 και πέφτει, όσο ο Μπαμπού τα βγάζει πίσω.' },
    { id: 'num', name: 'Στο περίπου', n: 3, rule: 'Πιο κοντά +200, διάνα +300. Ο πιο άσχετος τρώει παντόφλα.' },
    { id: 'bomb', name: 'Βόμβα', n: 2, rule: 'Σωστή: +50 και φεύγει. Σκάει στα χέρια σου: −300.' },
    { id: 'sneak', name: 'Σσσς, κοιμάται!', n: 1, rule: 'Όσο κοιμάται, πάτα γρήγορα και κλέβε μπαμπού (+3). Ξύπνησε; Ακίνητοι!' },
    { id: 'crazy', name: 'Τρελάθηκε η οθόνη', n: 4, rule: 'Σωστή +150. Για ζαλάδες δεν ευθυνόμαστε.' },
    { id: 'bet', name: 'Τα ρέστα μου', n: 3, rule: 'Βλέπεις μόνο την κατηγορία και ποντάρεις. Σωστή: τα παίρνεις. Λάθος: πάνε.' },
    { id: 'final', name: 'Τελικός', n: 5, rule: 'Ξεκινάς από 400 και οι πόντοι λιώνουν. Λάθος: −100.' },
  ];
  const TOGETHER = ['warm', 'fact', 'word', 'num', 'crazy', 'bet', 'final']; // γύροι όπου απαντούν όλοι μαζί
  const BREAKS = { pie: 'ad', bomb: 'bird', bet: 'ad' }; // βαθμολογία και αστείο διάλειμμα μετά από αυτούς τους γύρους
  const SHOUT_IN = ['hello', 'level', 'board', 'loot', 'boom', 'pie', 'bird', 'awards', 'reveal'];
  const BAMBOO = 3; // πόντοι ανά κλεμμένο μπαμπού
  const LEVELS = [
    { name: 'Παιδιά', sub: 'Εύκολες ερωτήσεις', lv: [1], slow: 1.35 },
    { name: 'Όλοι μαζί', sub: 'Εύκολες και μέτριες', lv: [1, 2], slow: 1.1 },
    { name: 'Δύσκολες', sub: 'Για όσους διαβάζουν', lv: [2, 3], slow: 1 },
  ];
  const T = { warm: 12, fact: 9, word: 13, num: 18, crazy: 15, bet: 12, final: 10, race: 12, buzz: 5, bomb: 9, pick: 8, level: 15, stake: 12, sneak: 27 };
  const POSES = ['idle', 'cheer', 'sad', 'pied', 'soot', 'beard', 'barrel', 'sneak', 'slipper'];

  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const signed = (n) => (n < 0 ? '−' : '+') + fmt(Math.abs(n));
  // κεφαλαία χωρίς τόνους, για τις λέξεις που έφαγε ο Μπαμπού
  const caps = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  };

  // ---------- εικόνες ----------
  // Οι σκηνές έχουν ίδια κάμερα: φόντο = άδεια βάθρα, και από κάθε πόζα κόβω μία στήλη ανά ζώο με μαλακές άκρες.
  const art = { ready: false, bg: null, col: {}, host: {}, pie: null, bomb: null, slipper: null, bird: null, ads: [] };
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
    artJob = Promise.all([loadImg(D + 'empty.jpg'), ...POSES.map((p) => loadImg(D + p + '.jpg')), ...['pie', 'bomb', 'slipper', 'pigeon'].map((n) => loadImg(D + n + '.webp'))]).then((im) => {
      if (!im[0] || !im[1]) { artJob = null; return; } // χωρίς δίκτυο: ξαναδοκιμάζει στο επόμενο παιχνίδι
      art.bg = im[0]; [art.pie, art.bomb, art.slipper, art.bird] = im.slice(1 + POSES.length);
      ADS.forEach((a, i) => loadImg(D + `ad-${i}.jpg`).then((m) => { art.ads[i] = m; }));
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
      this.bits = []; this.pops = []; this.pie = null; this.bomb = null; this.say_ = null; this.hostPose = null; this.hostBase = null; this.lastLine = {};
      this.nap = null; this.bird = null; this.next = null; this.shouts = []; this.adOrder = shuffle(ADS.map((a, i) => i)); this.tricks = shuffle(['flip', 'mirror', 'drunk', 'torch']);
      const taken = [];
      for (const p of this.parts) {
        let s = TVP.COLORS.findIndex((c) => c.hex === p.color.hex);
        if (s < 0 || taken.includes(s)) s = [0, 1, 2, 3].find((i) => !taken.includes(i));
        taken.push(s);
        Object.assign(p, { seat: s, right: 0, fast: 0, ans: null, gain: 0, pose: 'idle', poseEnd: 0, poseAt: -9, base: 'idle', hop: false, shown: 0, ready: false, stake: 0, loot: 0, tapAt: 0, stunned: 0, shoutAt: -9,
          st: { pies: 0, booms: 0, barrels: 0, slips: 0, loot: 0, beards: 0, fast: 0, shouts: 0 } });
      }
      this.level = U.clamp(store.get('tvp_quiz_level', 1) | 0, 0, 2);
      this.used = new Set(store.get('tvp_quiz_used', []));
      this.go('hello');
      const d = this.say('hello');
      this.later(Math.max(3.2, d + 0.9), () => this.askLevel());
      this.changed();
    }

    end() { this.hush(); super.end(); }

    get kind() { return this.round >= 0 && this.round < ROUNDS.length ? ROUNDS[this.round].id : ''; }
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
      this.round++; this.qn = 0; this.q = null; this.bomb = null; this.pie = null; this.next = null; this.hostBase = null;
      if (this.round >= ROUNDS.length) return this.awards();
      this.go('intro');
      this.parts.forEach((p) => { p.ready = false; p.ans = null; p.stake = 0; this.wear(p, 'idle'); });
      this.sfx('go');
      const d = this.say('r-' + this.kind);
      this.later(Math.max(6, d + 1), () => this.nextQ());
      this.changed();
    }
    nextQ() {
      if (this.qn >= ROUNDS[this.round].n) return this.standings();
      this.qn++;
      if (this.kind === 'bomb') return this.startBomb();
      if (this.kind === 'sneak') return this.startNap();
      if (this.kind === 'bet') return this.askStake();
      this.ask();
    }
    // βαθμολογία μόνο κάθε τρεις γύρους, για να μην κόβεται ο ρυθμός
    standings() {
      const gag = BREAKS[this.kind];
      if (!gag) return this.nextRound();
      this.go('board'); this.q = null; this.bomb = null;
      this.parts.forEach((p) => this.wear(p, 'idle'));
      const r = this.ranked(), tie = r.length > 1 && r[0].score === r[1].score;
      this.boardOrder = r;
      const d = this.say(tie ? 'tie' : 'lead-' + r[0].seat);
      this.sfx('blip');
      this.later(Math.max(4, d + 0.6), () => (gag === 'ad' ? this.startAd() : this.startBird()));
      this.changed();
    }

    // ---------- διαλείμματα ----------
    startAd() {
      this.go('ad'); this.parts.forEach((p) => { p.ready = false; });
      const d = this.say('ad'), i = this.adOrder.shift();
      this.ad = { i, at: this.time + d + 0.3 };
      this.later(d + 0.3, () => { this.hush(); this.sfx('jingle'); this.changed(); });
      this.later(d + 7.5, () => this.nextRound());
      this.changed();
    }
    // το περιστέρι κουτσουλάει τον τελευταίο, και αυτό (λένε) φέρνει γούρι
    startBird() {
      const r = this.ranked().filter((p) => !this.gone(p)), to = r[r.length - 1] || this.parts[0], cx = SEATS[to.seat].face[0];
      this.go('bird'); this.bird = { to, t: this.time, x: cx, hit: false };
      this.say('bird'); this.sfx('coo');
      this.later(1.9, () => {
        this.sfx('slip');
        this.bird.drop = this.time;
      });
      this.later(2.35, () => {
        const [x, y] = SEATS[to.seat].face;
        this.bird.hit = true; this.pose(to, 'pied', 3.4); this.splat(x, y - 40, '#f4f7ef');
        this.sfx('splat'); this.add(to, 100); this.fx(to, '', [80, 60, 160], true);
        const d = this.say('luck');
        this.later(Math.max(3, d + 0.3), () => { this.bird = null; this.nextRound(); });
        this.changed();
      });
      this.changed();
    }

    // ---------- βραβεία που δεν ζήτησε κανείς ----------
    awards() {
      this.go('awards'); this.q = null; this.cards = [];
      this.parts.forEach((p) => { p.st.fast = p.fast; });
      const all = [];
      AWARDS.forEach((a, n) => {
        const top = Math.max(...this.parts.map((p) => p.st[a.k]));
        for (const p of this.parts) if (p.st[a.k] > 0) all.push({ a, p, n, best: p.st[a.k] === top ? 0 : 1 });
      });
      all.sort((x, y) => x.best - y.best || x.n - y.n);
      const got = new Map(), used = new Set();
      for (const o of all) if (!got.has(o.p) && !used.has(o.a)) { got.set(o.p, o.a); used.add(o.a); }
      for (const p of [...this.parts].sort((a, b) => a.seat - b.seat)) {
        const a = got.get(p) || NO_AWARD, n = a.k ? p.st[a.k] : 1;
        this.cards.push({ p, name: a.name, text: n === 1 ? a.one : a.many.replace('{n}', fmt(n)), k: a.k });
      }
      const face = { pies: 'pied', booms: 'soot', barrels: 'barrel', slips: 'slipper', loot: 'sneak', beards: 'beard' };
      const d = this.say('awards'), gap = 3.6;
      this.card = -1;
      this.cards.forEach((c, i) => this.later(d + 0.4 + i * gap, () => {
        this.card = i; this.sfx('fanfare');
        this.pose(c.p, face[c.k] || 'cheer', 99); this.host('cheer', 1.4);
        this.fx(c.p, '', [60, 40, 60], true); this.changed();
      }));
      this.later(d + 0.4 + this.cards.length * gap, () => this.finale());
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
      const src = MORE[this.kind] || QUESTIONS;
      const pool = () => src.filter((q) => lv.includes(q.lv) && !this.used.has(q.id));
      let c = pool();
      if (!c.length) { src.forEach((q) => { if (lv.includes(q.lv)) this.used.delete(q.id); }); c = pool(); }
      // εναλλάξ δυσκολία και όχι δύο φορές στη σειρά η ίδια κατηγορία
      const want = lv[this.asked % lv.length];
      const best = c.filter((q) => q.lv === want && (!q.cat || !this.q || q.cat !== this.q.cat));
      const q = U.pick(best.length ? best : c);
      this.used.add(q.id); store.set('tvp_quiz_used', [...this.used]);
      this.asked++;
      return q;
    }
    ask(quick) {
      const q = this.next || this.draw_(); this.next = null;
      this.q = q; this.opts = this.kind === 'fact' ? ['Αλήθεια', 'Μούσι!'] : shuffle(q.a); this.correct = this.opts.indexOf(q.a[0]);
      this.dead = []; this.reveal_ = false; this.buzzed = null; this.buzzes = [];
      this.parts.forEach((p) => { p.ans = null; p.gain = 0; p.locked = false; });
      if (this.kind === 'word') this.vowels = shuffle([...caps(q.q)].map((ch, i) => (/[ΑΕΗΙΟΥΩ]/.test(ch) ? i : -1)).filter((i) => i >= 0));
      let v = 0; // πότε τελειώνει η ανάγνωση της ερώτησης
      this.go('ask');
      if (this.kind === 'crazy') { this.trick = this.tricks[(this.qn - 1) % this.tricks.length]; if (this.qn % 2) { this.sfx('glitch'); v = this.say('crazy') + 0.15; } }
      this.sfx('blip');
      if (VOICED[q.id]) {
        if (v) this.later(v, () => this.speak(q.id, q.q, true)); else this.speak(q.id, q.q, true);
        v += VOICED[q.id];
      }
      if (quick) v = 0; // με τη βόμβα στο χέρι δεν περιμένουμε να τελειώσει την ανάγνωση
      this.later(Math.max(v, U.clamp(1 + (this.kind === 'word' ? 12 : q.q.length) * 0.034, 1.8, 3.6) * (quick ? 0.75 : 1) * this.slow()), () => this.open());
      this.changed();
    }
    open() {
      this.go('answer'); this.openAt = performance.now();
      this.sfx('pop');
      const r = this.kind;
      if (r === 'pie') {
        this.limit = T.race * this.slow();
        this.later(this.limit, () => this.reveal());
        this.botsBuzz();
      } else if (r === 'bomb') {
        this.limit = T.bomb * this.slow();
        const h = this.bomb.holder;
        this.later(this.limit, () => this.bombAnswer(h, -1));
        if (h.bot) this.botAnswer(h, 1.2, 4);
      } else {
        this.limit = T[r] * this.slow();
        this.later(this.limit, () => this.reveal());
        this.live().filter((p) => p.bot).forEach((b) => this.botAnswer(b, 1.8, this.limit * 0.7));
      }
      this.changed();
    }

    // ---------- είσοδος από τα κινητά ----------
    input(part, msg, now) {
      if (!part || this.over) return;
      const i = msg.i | 0;
      if (msg.type === 'tap') {
        if (this.phase === 'intro' || (this.phase === 'ad' && this.time > this.ad.at)) return this.ready(part);
        if (this.phase === 'nap') return this.steal(part, now);
        if (this.phase === 'answer' && this.kind === 'pie') this.buzz(part, now);
        return;
      }
      if (msg.type === 'extra') return this.shout(part);
      if (msg.type !== 'ans' || i < 0 || i > 3) return;
      if (this.phase === 'level') { if (part === this.boss() && i < 3) this.setLevel(i); return; }
      if (this.phase === 'pick') { const t = this.targets[i]; if (this.time - this.phaseT > 0.5 && part === this.buzzed && t) this.throwPie(part, t); return; }
      if (this.phase === 'stake') { if (msg.q === this.asked) this.setStake(part, i); return; }
      if (msg.q !== this.asked) return; // άργησε: ήταν για την προηγούμενη ερώτηση
      const at = Math.max(0, now - this.openAt - U.clamp((part.p && part.p.rtt) || 0, 0, 300) / 2) / 1000;
      if (this.phase === 'buzzed') { if (part === this.buzzed) this.buzzAnswer(part, i); return; }
      if (this.phase !== 'answer') return;
      if (this.kind === 'bomb') { if (part === this.bomb.holder) this.bombAnswer(part, i); return; }
      if (this.kind === 'num') { if (Number.isFinite(msg.v)) this.lockNum(part, msg.v); return; }
      if (this.kind !== 'pie' && i < this.opts.length) this.lock(part, i, at);
    }
    ready(part) {
      if (part.ready || this.time - this.phaseT < 0.8) return;
      part.ready = true; this.sfx('blip');
      if (this.live().filter((p) => !p.bot).every((p) => p.ready)) { this.hush(); return this.phase === 'ad' ? this.nextRound() : this.nextQ(); }
      this.changed();
    }

    // ---------- ρομπότ ----------
    botKnows() { return Math.random() < [0, 0.75, 0.55, 0.4][this.q.lv]; }
    botPick() {
      if (this.botKnows()) return this.correct;
      return U.pick(this.opts.map((o, i) => i).filter((i) => i !== this.correct && !this.dead.includes(i)));
    }
    botAnswer(b, a, z) {
      const t = U.rand(a, z);
      this.later(t, () => {
        if (this.kind === 'bomb') return this.bombAnswer(b, this.botPick());
        if (this.kind === 'num') return this.lockNum(b, this.q.v + (Math.random() + Math.random() - 1) * (this.q.hi - this.q.lo) * 0.22);
        this.lock(b, this.botPick(), t);
      });
    }
    botsBuzz() {
      for (const b of this.live()) if (b.bot && !b.locked && Math.random() < 0.65) this.later(U.rand(2.4, 7), () => this.buzz(b, performance.now()));
    }

    // ---------- απαντούν όλοι μαζί ----------
    worth(at) {
      if (this.kind === 'word') return Math.max(60, Math.round((200 - 140 * (at / this.limit)) / 10) * 10);
      return Math.max(20, Math.round((400 * (1 - at / this.limit)) / 10) * 10);
    }
    lock(p, i, at) {
      if (p.ans) return;
      const ok = i === this.correct;
      p.ans = { i, ok, at };
      const k = this.kind;
      p.gain = k === 'bet' ? (ok ? p.stake : -p.stake) : ok ? (k === 'final' || k === 'word' ? this.worth(at) : k === 'crazy' ? 150 : 100) : k === 'final' ? -100 : 0;
      this.sfx('pump');
      if (this.live().every((q) => q.ans)) this.later(0.6, () => this.phase === 'answer' && this.reveal());
      this.changed();
    }
    reveal() {
      if (this.kind === 'num') return this.revealNum();
      const all = this.live(), ok = this.parts.filter((p) => p.ans && p.ans.ok).sort((a, b) => a.ans.at - b.ans.at), k = this.kind;
      const late = !this.parts.some((p) => p.ans);
      let key = late ? 'late' : !ok.length ? 'none' : ok.length === all.length && all.length > 1 ? 'all' : 'some', wait = 3.4;
      this.go('reveal'); this.reveal_ = true;
      if (k !== 'pie') {
        if (ok.length) { ok[0].fast++; if (k === 'warm') ok[0].gain += 50; }
        for (const p of this.parts) {
          const good = !!(p.ans && p.ans.ok), broke = k === 'bet' && !good && p.allIn;
          if (k === 'bet' && !p.ans) p.gain = -p.stake;
          if (p.gain) this.add(p, p.gain);
          if (k === 'fact' && !good && p.base !== 'beard' && !this.gone(p)) { this.wear(p, 'beard'); p.st.beards++; }
          if (broke) { this.wear(p, 'barrel'); p.st.barrels++; key = 'barrel'; }
          if (p.ans) this.pose(p, good ? 'cheer' : 'sad', 3.4);
          if (good) p.right++;
          this.buzzPhone(p, good);
        }
      }
      if (k === 'fact' && !late) { key = 'fact-' + (key === 'none' ? 'none' : ok.length === all.length ? 'all' : 'some'); wait = 5; if (ok.length < all.length) this.host('beard', 2.4); }
      else if (k === 'word' && ok.length && this.qn % 2) { key = 'eat'; this.after(0.5, () => this.sfx('burp')); }
      else if (k === 'bet' && key !== 'barrel' && !late) key = ok.length ? 'bet-win' : 'bet-lose';
      if (!this.hostPose || this.time > this.hostPose.end) this.host(ok.length ? 'cheer' : 'sad', 1.6);
      this.sfx(ok.length ? 'point' : 'buzz');
      const d = this.say(key);
      this.later(Math.max(wait, d + 0.4), () => this.nextQ());
      this.changed();
    }

    // ---------- στο περίπου: ένας αριθμός από τον καθένα ----------
    lockNum(p, v) {
      if (p.ans || this.phase !== 'answer') return;
      const q = this.q;
      v = U.clamp(q.lo + Math.round((v - q.lo) / q.step) * q.step, q.lo, q.hi);
      p.ans = { i: 0, v, ok: false }; this.sfx('pump');
      if (this.live().every((o) => o.ans)) this.later(0.6, () => this.phase === 'answer' && this.reveal());
      this.changed();
    }
    revealNum() {
      // διάνα = το πιο κοντινό σκαλί του κινητού (ο Όλυμπος, 2.918, πηγαίνει ανά 10)
      const q = this.q, off = (p) => { const d = Math.abs(p.ans.v - q.v); return d * 2 <= q.step ? 0 : d; }, l = this.parts.filter((p) => p.ans).sort((a, b) => off(a) - off(b));
      this.go('reveal'); this.reveal_ = true;
      let slip = null;
      if (l.length) {
        const best = off(l[0]), far = off(l[l.length - 1]), wide = q.hi - q.lo;
        // μόνος του παίζει με το πόσο κοντά έπεσε· παρέα παίζουν ο ένας με τον άλλον
        const second = l.find((p) => off(p) > best);
        for (const p of l) {
          const d = off(p);
          p.gain = d === 0 ? 300 : l.length === 1 ? (d < wide * 0.04 ? 200 : d < wide * 0.12 ? 100 : 0) : d === best ? 200 : l.length > 2 && d === off(second) && d < far ? 100 : 0;
          p.ans.ok = p.gain > 0;
          if (p.gain) { this.add(p, p.gain); p.right++; }
          this.pose(p, p.ans.ok ? 'cheer' : 'sad', 3.2); this.buzzPhone(p, p.ans.ok);
        }
        const w = l[l.length - 1];
        if (!w.gain && (l.length === 1 || off(w) > best)) slip = w;
        this.host('cheer', 1.4); this.sfx(best === 0 ? 'fanfare' : 'point');
      } else { this.host('sad', 1.6); this.sfx('buzz'); }
      const d = this.say(!l.length ? 'late' : off(l[0]) === 0 ? 'num-bull' : 'num-near');
      if (slip) this.later(Math.max(2.4, d + 0.3), () => {
        this.say('num-slip'); this.slipper(slip);
        this.later(3.8, () => this.nextQ());
      });
      else this.later(Math.max(4.4, d + 0.4), () => this.nextQ());
      this.changed();
    }
    // η παντόφλα φεύγει από το χέρι του Μπαμπού και βρίσκει πάντα στόχο
    slipper(to) {
      this.host('slipper', 2); this.sfx('dash'); to.st.slips++;
      const f = { to, t: this.time, x: 430, y: 330, img: 'slipper', hit: false };
      this.pie = f;
      this.after(0.5, () => {
        f.hit = true; if (!this.running) return;
        this.pose(to, 'slipper', 2.6); this.sfx('slap'); this.fx(to, '', [180], true);
        this.splat(SEATS[to.seat].face[0], SEATS[to.seat].face[1] - 60, '#ff9fc4');
      });
    }

    // ---------- σσσς, κοιμάται: κλέβουμε μπαμπού ----------
    startNap() {
      this.go('nap'); this.q = null; this.limit = T.sneak; this.hostBase = 'sneak'; this.hush();
      this.nap = { state: 'sleep', t: this.time, until: this.time + 4, dirty: 0, snore: 0 };
      this.parts.forEach((p) => { p.loot = 0; p.stunned = 0; p.tapAt = 0; p.botAt = 0; this.wear(p, 'sneak'); });
      this.later(this.limit, () => this.endNap());
      this.changed();
    }
    napStep() {
      const n = this.nap;
      if (this.time > n.until) {
        const left = this.limit - (this.time - this.phaseT), set = (state, sec) => { n.state = state; n.t = this.time; n.until = this.time + sec; };
        if (n.state === 'sleep') { if (left > 3.4) { set('stir', U.rand(0.7, 1.1)); this.sfx('snort'); } else n.until += 9; }
        else if (n.state === 'stir' && Math.random() < 0.35 && !n.fooled) { n.fooled = true; set('sleep', U.rand(1.2, 2.6)); } // μας κορόιδεψε, το επόμενο είναι αληθινό
        else if (n.state === 'stir') {
          n.fooled = false; set('awake', U.rand(1.8, 2.4)); this.hostBase = 'slipper'; this.sfx('buzz'); this.say('awake');
          this.parts.forEach((p) => this.wear(p, 'idle')); // όλοι σφυρίζουν αδιάφορα
        } else { set('sleep', U.rand(2.6, 5)); this.hostBase = 'sneak'; this.parts.forEach((p) => this.wear(p, 'sneak')); }
      }
      if (n.state === 'sleep' && this.time > n.snore) { n.snore = this.time + 1.9; this.sfx('snore'); }
      for (const p of this.parts) if (p.bot && this.time > p.botAt) {
        if (n.state !== 'awake' || (this.time - n.t < 0.5 && Math.random() < 0.05)) this.steal(p, performance.now());
        p.botAt = this.time + U.rand(0.14, 0.26);
      }
      if (n.dirty && this.time > n.dirty) { n.dirty = 0; this.changed(); }
    }
    steal(p, now) {
      const n = this.nap;
      if (!n || this.time < p.stunned || now - p.tapAt < 100) return;
      p.tapAt = now;
      if (n.state === 'awake') {
        // λίγη ανοχή: το δάχτυλο θέλει χρόνο να σταματήσει
        if (this.time - n.t < 0.45) return;
        const lose = Math.ceil(p.loot / 2); p.loot -= lose; p.stunned = this.time + 2.8;
        if (lose) this.pops.push({ p, text: `−${lose} μπαμπού`, t: this.time, good: false });
        this.say('caught'); this.slipper(p);
        return this.changed();
      }
      p.loot++; p.st.loot++; if (p.loot % 3 === 0) this.sfx('step');
      this.bits.push({ x: SEATS[p.seat].cx + U.rand(-60, 60), y: 690, vx: U.rand(-90, 90), vy: U.rand(-520, -380), r: U.rand(5, 9), c: U.pick(['#7ddc4a', '#4fae2c', '#b4f07a']), life: 0.7 });
      if (!n.dirty) n.dirty = this.time + 0.3; // όχι μήνυμα στα κινητά σε κάθε πάτημα
    }
    endNap() {
      this.go('loot'); this.nap = null; this.hostBase = null; this.sfx('finish');
      const top = Math.max(...this.parts.map((p) => p.loot));
      for (const p of this.parts) {
        this.wear(p, 'idle'); if (p.loot) this.add(p, p.loot * BAMBOO);
        this.pose(p, p.loot === top && top ? 'cheer' : 'sneak', 4.4); this.buzzPhone(p, p.loot > 0);
      }
      const d = this.say('sneak-end');
      this.later(Math.max(4.6, d + 0.5), () => this.nextQ());
      this.changed();
    }

    // ---------- τα ρέστα μου: πρώτα ποντάρεις, μετά βλέπεις ----------
    stakes(p) { return [50, 100, 200, U.clamp(p.score, 100, 800)]; }
    askStake() {
      this.next = this.draw_(); this.q = null;
      this.go('stake'); this.limit = T.stake; this.sfx('blip');
      this.parts.forEach((p) => { p.stake = 0; p.allIn = false; p.ans = null; });
      this.live().forEach((b) => { if (b.bot) this.later(U.rand(1, 3.5), () => this.setStake(b, U.pick([0, 1, 1, 2, 3]))); });
      this.later(this.limit, () => this.stakesIn());
      this.changed();
    }
    setStake(p, i) {
      if (p.stake || this.phase !== 'stake') return;
      p.stake = this.stakes(p)[i]; p.allIn = i === 3; this.sfx(i === 3 ? 'charge' : 'pump');
      if (this.live().every((q) => q.stake)) this.later(0.9, () => this.stakesIn());
      this.changed();
    }
    stakesIn() {
      if (this.phase !== 'stake') return;
      this.parts.forEach((p) => { if (!p.stake) p.stake = 50; });
      this.ask();
    }

    // όποιος πατάει τη φάτσα του στο κινητό, το ζώο του φωνάζει
    shout(p) {
      if (this.time - p.shoutAt < 1.1 || !SHOUT_IN.includes(this.phase)) return;
      p.shoutAt = this.time; p.st.shouts++;
      this.shouts = this.shouts.filter((o) => o.p !== p);
      this.shouts.push({ p, t: this.time, text: U.pick(SHOUTS[p.seat]) });
      this.sfx('cry' + p.seat);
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
      this.pie = { x: SEATS[from.seat].cx, y: 690, img: 'pie', to, t: this.time, hit: false };
      this.sfx('dash');
      this.later(0.65, () => {
        this.pie.hit = true;
        this.pose(to, 'pied', 3.6); this.host('pied', 1.8);
        this.splat(...SEATS[to.seat].face, '#fffaf0');
        this.add(to, -200); this.fx(to, '', [250], true); to.st.pies++;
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
      const d = this.say(ok ? 'pass' : 'hold');
      this.later(Math.max(1.7, d + 0.3), () => this.ask(true));
      this.changed();
    }
    explode() {
      const b = this.bomb, p = b.holder, [x, y] = SEATS[p.seat].face;
      this.bomb = null; this.boomed = p; p.st.booms++; this.reveal_ = this.phase === 'bombres';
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
    // το μούσι και το βαρέλι φοριούνται ως το τέλος του γύρου: χαρά και λύπη από πάνω τους
    pose(p, name, sec) {
      p.hop = name === 'cheer';
      p.pose = (name === 'cheer' || name === 'sad') && (p.base === 'beard' || p.base === 'barrel') && !this.over ? p.base : name;
      p.poseAt = this.time; p.poseEnd = this.time + sec;
    }
    wear(p, base) { if (p.base === base) return; const was = p.base; p.base = base; if (p.pose === was) { p.pose = base; p.poseAt = this.time; } }

    // ---------- κινητό ----------
    ctrl(p) {
      const c = this.ctrl_(p);
      c.shout = c.view === 'wait' && SHOUT_IN.includes(this.phase); // η φάτσα γίνεται κουμπί που φωνάζει
      return c;
    }
    ctrl_(p) {
      const c = { mode: 'quiz', view: 'wait', q: this.asked, seat: p.seat, pts: fmt(p.score), label: '', sub: '', active: false };
      const keys = () => Object.assign(c, { view: 'keys', opts: this.opts, dead: this.dead, picked: p.ans ? p.ans.i : null, correct: this.reveal_ ? this.correct : null });
      switch (this.phase) {
        case 'hello': c.label = 'Πάντα ξέρω!'; c.sub = 'Κοίτα την τηλεόραση, ο Μπαμπού σε καλωσορίζει.'; return c;
        case 'level':
          if (p !== this.boss()) { c.label = `Διαλέγει: ${this.boss().name}`; c.sub = 'Σε λίγο ξεκινάμε.'; return c; }
          return Object.assign(c, { view: 'pick', label: 'Πόσο δύσκολα;', active: true, on: this.level, items: LEVELS.map((l) => ({ name: l.name, sub: l.sub })) });
        case 'intro':
          return Object.assign(c, { view: 'dome', dome: 'Πάμε!', active: !p.ready, label: `Γύρος ${this.round + 1}: ${ROUNDS[this.round].name}`, sub: p.ready ? 'Περιμένουμε τους άλλους.' : ROUNDS[this.round].rule });
        case 'ad':
          if (this.time < this.ad.at) { c.label = 'Διαφημίσεις!'; c.sub = 'Μην αλλάξεις κανάλι.'; return c; }
          return Object.assign(c, { view: 'dome', dome: 'Φτάνει!', active: !p.ready, label: 'Παράλειψη διαφήμισης', sub: p.ready ? 'Περιμένουμε κι αυτούς που τους αρέσει.' : 'Κόβεται μόλις το πατήσετε όλοι.' });
        case 'bird': c.label = this.bird && this.bird.hit ? (this.bird.to === p ? 'Γούρι! +100' : 'Τη γλίτωσες') : 'Κάτι πετάει…'; c.sub = this.bird && this.bird.hit && this.bird.to === p ? 'Μην το σκουπίσεις ακόμα.' : 'Κοίτα την τηλεόραση!'; return c;
        case 'awards': {
          const mine = this.cards.findIndex((o) => o.p === p);
          if (this.card >= mine && mine >= 0) { c.label = this.cards[mine].name; c.sub = this.cards[mine].text; } else { c.label = 'Βραβεία!'; c.sub = 'Ετοίμασε λόγο. Σύντομο.'; }
          return c;
        }
        case 'nap':
          return this.time < p.stunned
            ? Object.assign(c, { label: 'Έφαγες παντόφλα!', sub: `Σου έμειναν ${p.loot} μπαμπού. Περίμενε λίγο.` })
            : Object.assign(c, { view: 'dome', dome: 'Κλέψε!', multi: true, active: true, label: `${p.loot} μπαμπού`, sub: 'Πάτα γρήγορα, αλλά κοίτα την τηλεόραση: αν ξυπνήσει, σταμάτα!' });
        case 'loot': c.label = `Έκλεψες ${p.loot} μπαμπού`; c.sub = p.loot ? `${signed(p.loot * BAMBOO)} πόντοι` : 'Τίμιος. Και φτωχός.'; return c;
        case 'stake': {
          if (p.stake) { c.label = p.allIn ? 'Τα ρέστα σου!' : `Πόνταρες ${fmt(p.stake)}`; c.sub = p.allIn ? 'Ό,τι έγινε, έγινε.' : 'Περιμένουμε τους άλλους.'; return c; }
          const v = this.stakes(p);
          return Object.assign(c, { view: 'pick', active: true, label: `Κατηγορία: ${CATS[this.next.cat]}`, items: [
            { name: `${v[0]} πόντοι`, sub: 'Φοβάμαι και λίγο' }, { name: `${v[1]} πόντοι`, sub: 'Κάτι θυμάμαι' }, { name: `${v[2]} πόντοι`, sub: 'Το έχω!' }, { name: 'Τα ρέστα μου!', sub: `${fmt(v[3])} πόντοι ή βαρέλι` }] });
        }
        case 'board': { const n = this.boardOrder.indexOf(p) + 1; c.label = `Είσαι στη θέση ${n}`; c.sub = `${fmt(p.score)} πόντοι`; return c; }
        case 'end': c.label = p === this.winner ? 'Κέρδισες!' : `Νίκησε: ${this.winner.name}`; c.sub = `${fmt(p.score)} πόντοι`; return c;
        case 'boom': c.label = this.boomed === p ? 'Μπουμ! Έσκασε σε σένα' : 'Μπουμ! Γλίτωσες'; return c;
        case 'ask':
          if (this.kind === 'num') { c.label = 'Διάβασε την ερώτηση'; c.sub = 'Μετά βάζεις τον αριθμό σου.'; return c; }
          keys(); c.opts = this.opts.map(() => ''); c.correct = null; c.label = 'Διάβασε την ερώτηση';
          if (this.kind === 'pie') { c.dome = 'Πάτα!'; }
          if (this.kind === 'bomb') c.label = this.bomb.holder === p ? 'Κρατάς τη βόμβα!' : `Βόμβα: ${this.bomb.holder.name}`;
          return c;
        case 'answer':
          if (this.kind === 'num') {
            const q = this.q;
            if (p.ans) { c.label = 'Κλείδωσε!'; c.sub = `Είπες ${this.num(p.ans.v)}. Περιμένουμε τους άλλους.`; return c; }
            return Object.assign(c, { view: 'num', active: true, label: 'Στο περίπου, πόσο;', lo: q.lo, hi: q.hi, step: q.step, unit: q.unit });
          }
          keys();
          if (this.kind === 'pie') {
            c.dome = 'Πάτα!'; c.domeOn = !p.locked;
            c.label = p.locked ? 'Λάθος! Παίζουν οι άλλοι' : 'Το ξέρεις; Πάτα πρώτος!';
          } else if (this.kind === 'bomb') {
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
          if (this.kind === 'num') {
            c.label = !p.ans ? 'Δεν έβαλες αριθμό' : p.gain === 300 ? 'Διάνα! +300' : p.gain ? `Κοντά! ${signed(p.gain)}` : 'Λίγο άσχετο…';
            c.sub = `Σωστό: ${this.num(this.q.v)} ${this.q.unit}`.trim() + (p.ans ? ` · Είπες ${this.num(p.ans.v)}` : ''); return c;
          }
          keys();
          c.label = !p.ans ? (this.kind === 'bomb' ? 'Κοίτα την τηλεόραση!' : this.kind === 'pie' ? 'Κανείς δεν το βρήκε' : 'Δεν απάντησες') : p.ans.ok ? `Σωστά! ${this.kind === 'bomb' ? '+50' : signed(p.gain)}` : p.gain < 0 ? `Λάθος! ${signed(p.gain)}` : 'Λάθος!';
          return c;
      }
    }

    // ---------- χρόνος ----------
    update(dt) {
      for (const p of this.parts) {
        p.shown += (p.score - p.shown) * Math.min(1, dt * 7); if (Math.abs(p.score - p.shown) < 1) p.shown = p.score;
        if (p.pose !== p.base && this.time > p.poseEnd) { p.pose = p.base; p.poseAt = this.time; }
        if (this.time > p.poseEnd) p.hop = false;
        if (p.stunned && this.time > p.stunned) { p.stunned = 0; if (this.phase === 'nap') this.changed(); }
      }
      if (this.say_ && this.time > this.say_.end + 0.5) this.say_ = null;
      if (this.hostPose && this.time > this.hostPose.end) this.hostPose = null;
      this.pops = this.pops.filter((o) => this.time - o.t < 2.4);
      for (const b of this.bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 900 * dt; b.life -= dt; }
      this.bits = this.bits.filter((b) => b.life > 0);

      if (this.phase === 'nap') this.napStep();
      const left = this.limit ? this.limit - (this.time - this.phaseT) : 0;
      if (this.limit && this.kind !== 'bomb' && left > 0 && left < 3.05 && Math.ceil(left) !== this.lastSec) { this.lastSec = Math.ceil(left); this.sfx('count'); }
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
      if (this.phase === 'answer' && TOGETHER.includes(this.kind) && !this.closing && this.live().every((p) => p.ans)) { this.closing = true; this.later(0.6, () => this.reveal()); }
      if (this.phase !== 'answer') this.closing = false;
      this.shouts = this.shouts.filter((o) => this.time - o.t < 1.7);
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
      if (this.drawAd()) { x.restore(); return; }
      x.drawImage(art.bg, 0, 0, SW, SH);
      this.drawWall();
      for (const p of this.parts) this.drawPlayer(p);
      this.drawHost();
      for (const p of this.parts) this.drawPod(p);
      this.drawBomb(); this.drawPie(); this.drawBird(); this.drawBits(); this.drawBoom(); this.drawShouts(); this.drawSay();
      x.restore();
    }

    drawPlayer(p) {
      const x = this.ctx, st = SEATS[p.seat], im = art.col[p.pose][p.seat], w = st.x1 - st.x0, up = SPLIT - COL_Y0;
      const k = this.time - p.poseAt, pop = k < 0.35 ? Math.sin((k / 0.35) * Math.PI) * 0.045 : 0;
      const jump = p.hop ? Math.abs(Math.sin(this.time * 7 + p.seat)) * 0.03 : 0;
      const sc = 1 + Math.sin(this.time * 2.1 + p.seat * 1.7) * 0.007 + pop + jump;
      x.globalAlpha = this.gone(p) ? 0.35 : 1;
      x.drawImage(im, 0, up, w, COL_Y1 - SPLIT, st.x0, SPLIT, w, COL_Y1 - SPLIT);
      x.drawImage(im, 0, 0, w, up, st.x0, SPLIT - up * sc, w, up * sc);
      x.globalAlpha = 1;
    }
    drawHost() {
      const x = this.ctx, talk = this.say_ && this.time < this.say_.end;
      let im;
      const wear = this.hostPose ? this.hostPose.pose : this.hostBase;
      if (wear) im = art.host[wear];
      else {
        // στόμα: ανοιγοκλείνει με ακανόνιστο ρυθμό όσο μιλάει
        const t = this.time, open = talk && Math.sin(t * 21) + Math.sin(t * 13.3 + 1) * 0.8 > -0.15;
        im = open ? art.host.idle : art.host.shut;
      }
      const sc = 1 + Math.sin(this.time * 1.7) * 0.002 + (talk ? Math.abs(Math.sin(this.time * 5)) * 0.003 : 0);
      // ο ύπνος ανασαίνει βαριά, και λίγο πριν ξυπνήσει ο Μπαμπού τρέμει
      const n = this.nap, nap = n && n.state !== 'awake' ? Math.sin((this.time * 6.28) / 1.9) * 0.012 : 0, tr = n && n.state === 'stir' ? Math.sin(this.time * 60) * 5 : 0;
      x.drawImage(im, tr, SH - SH * (sc + nap), 610, SH * (sc + nap));
    }

    drawPod(p) {
      const x = this.ctx, st = SEATS[p.seat], cx = st.cx, hot = this.buzzed === p || (this.bomb && this.bomb.holder === p);
      if (hot) { U.rr(x, cx - 146, 733, 292, 148, 26); x.lineWidth = 7; x.strokeStyle = '#fff'; x.globalAlpha = 0.65 + Math.sin(this.time * 9) * 0.35; x.stroke(); x.globalAlpha = 1; }
      // στην κρέμα και στην κάπνα το βάθρο λερώνεται: σκούρο φόντο για να διαβάζονται οι πόντοι
      const dirty = p.pose === 'pied' || p.pose === 'soot' || p.pose === 'beard';
      if (dirty) { U.rr(x, cx - 118, 764, 236, 96, 16); x.fillStyle = 'rgba(8,8,32,.86)'; x.fill(); }
      const ink = dirty ? '#ffffff' : st.ink;
      this.say2(this.gone(p) ? p.name + ' (εκτός)' : p.name, cx, 789, 226, 1, 27, ink, { w: 600, align: 'center', mid: true });
      this.say2(fmt(p.shown), cx, 833, 226, 1, 42, ink, { w: 400, fam: SHOW, align: 'center', mid: true });
      // τι απάντησε: κρυφό ώσπου να βγει η σωστή
      const bx = cx + 116, by = 748;
      if (this.q && p.ans && this.kind !== 'pie' && !(this.kind === 'num' && this.reveal_) && (this.phase === 'answer' || this.phase === 'reveal' || this.phase === 'bombres') && p.ans.i >= 0) {
        const open = this.reveal_, o = OPT[p.ans.i];
        x.beginPath(); x.arc(bx, by, 27, 0, 7); x.fillStyle = open ? o[0] : NIGHT; x.fill(); x.lineWidth = 5; x.strokeStyle = '#fff'; x.stroke();
        if (open) this.shape(p.ans.i, bx, by, 13, o[1]);
        else this.tickMark(bx, by, 13, '#fff');
      }
      // πάνω από το κεφάλι: τι πόνταρε, τι αριθμό είπε, πόσα έκλεψε
      let tag = '';
      if (this.phase === 'nap' || this.phase === 'loot') tag = `${p.loot} μπαμπού`;
      else if (this.kind === 'num' && this.phase === 'reveal' && p.ans) tag = this.num(p.ans.v);
      else if (this.kind === 'bet' && p.stake && ['stake', 'ask', 'answer'].includes(this.phase)) tag = this.phase === 'stake' ? 'Πόνταρε' : p.allIn ? `Τα ρέστα: ${fmt(p.stake)}` : `Παίζει ${fmt(p.stake)}`;
      if (tag && !this.pops.some((o) => o.p === p)) {
        x.font = this.f(27, 800); const w = x.measureText(tag).width + 34;
        U.rr(x, cx - w / 2, 716, w, 42, 21); x.fillStyle = 'rgba(2,12,53,.94)'; x.fill(); x.lineWidth = 3; x.strokeStyle = BULB; x.stroke();
        this.say2(tag, cx, 738, 300, 1, 27, '#fff', { align: 'center', mid: true });
      }
      if ((this.phase === 'intro' || this.phase === 'stake') && (p.ready || p.stake)) { x.beginPath(); x.arc(bx, by, 27, 0, 7); x.fillStyle = '#17783a'; x.fill(); x.lineWidth = 5; x.strokeStyle = '#fff'; x.stroke(); this.tickMark(bx, by, 13, '#fff'); }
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
        case 'ad': title('Διαφημίσεις!', 180, 92); mid('Επιστρέφουμε αμέσως. Δυστυχώς.', 310, 38, 1); return;
        case 'bird': if (this.bird && this.bird.hit) { title('Γούρι!', 180, 104); mid(`${this.bird.to.name}: +100 για την ταλαιπωρία`, 310, 40, 1); } else { title('Μισό λεπτό…', 180, 80); mid('Ακούγονται φτερά', 300, 40, 1); } return;
        case 'awards': {
          const c = this.cards[this.card];
          if (!c) { title('Βραβεία', 180, 104); mid('που δεν ζήτησε κανείς', 310, 40, 1); return; }
          this.say2('Το βραβείο', M, 92, 850, 1, 30, '#dfe8ff', { w: 600, align: 'center', mid: true });
          title(c.name, 178, 78); mid(`πάει: ${c.p.name}`, 270, 44, 1); mid(c.text, 366, 36, 1); return;
        }
        case 'nap': {
          const n = this.nap, w = n.state === 'awake';
          if (left) this.timer(545, 114, 43, left, this.limit, String(Math.ceil(left)));
          if (w) { U.rr(x, 606, 54, 904, 384, 22); x.fillStyle = '#9c1220'; x.fill(); title('Ακίνητοι!', 190, 128); mid('Μην αγγίζετε τίποτα!', 330, 46, 1); return; }
          if (n.state === 'stir') { title('Χμμ;', 200, 130); mid('Κάτι μυρίστηκε…', 330, 46, 1); return; }
          title('Κλέψτε μπαμπού!', 110, 60);
          for (let i = 0; i < 4; i++) { // τα ζζζ ανεβαίνουν από το στόμα του
            const k = (this.time * 0.35 + i / 4) % 1; x.globalAlpha = Math.sin(k * Math.PI);
            this.say2('Ζ', 640 + k * 620 + Math.sin(k * 9) * 20, 400 - k * 190, 200, 1, Math.round((40 + k * 80) / 6) * 6, '#9fc0ff', { w: 400, fam: SHOW, align: 'center', mid: true });
          }
          x.globalAlpha = 1; return;
        }
        case 'loot': title('Καλημέρα!', 180, 104); mid('Κάθε μπαμπού μετράει +3', 310, 40, 1); return;
        case 'stake': title(CATS[this.next.cat], 180, 88); mid(`Πόσα παίζεις; Διάλεξε στο κινητό σου (${Math.ceil(left)}″)`, 310, 38, 1); return;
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
          this.say2(`Γύρος ${this.round + 1} από ${ROUNDS.length}`, M, 70, 600, 1, 28, '#dfe8ff', { w: 700, align: 'center', mid: true });
          title(r.name, 145, 84);
          mid(r.rule, 258, 38, 2);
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
      const rd = ROUNDS[this.round], kd = this.kind, bent = kd === 'crazy' && !this.reveal_;
      // επάνω γραμμή: κατηγορία και πού βρισκόμαστε
      const cat = kd === 'fact' ? 'Ο Μπαμπού λέει:' : kd === 'word' ? this.q.hint : kd === 'num' ? 'Χωρίς σκονάκι' : CATS[this.q.cat];
      if (!bent) this.say2(cat, L, 66, 420, 1, 26, BULB, { w: 700 });
      let right = `${rd.name.replace(/[;!]$/, '')}: ${this.qn} από ${rd.n}`;
      if ((kd === 'final' || kd === 'word') && this.phase === 'answer') right = `Τώρα δίνει ${this.worth(this.time - this.phaseT)}`;
      if (!bent) this.say2(right, R, 66, 460, 1, 26, BULB, { w: 700, align: 'right' });
      if (left) this.timer(545, 114, 43, left, this.limit, String(Math.ceil(left)));
      else if (this.phase === 'ask') this.timer(545, 114, 43, 1, 1, '?');
      if (bent) { x.save(); this.bend(M); }
      if (kd === 'word' && !this.reveal_) this.say2(this.masked(), M, 164, W, 2, 62, '#fff', { align: 'center', mid: true, lh: 1.05 });
      else this.say2(this.q.q, kd === 'word' ? M : L, 164, W, 2, kd === 'word' ? 58 : 49, '#fff', { mid: true, lh: 1.16, align: kd === 'word' ? 'center' : 'left' });
      if (this.phase !== 'ask') { if (kd === 'num') this.drawNum(L, W, M); else this.drawOpts(L); }
      if (bent) { x.restore(); if (this.trick === 'torch') this.torch(); }
      if (kd === 'fact' && this.reveal_) this.say2(this.q.note, M, 385, W, 2, 34, '#fff', { w: 700, align: 'center', mid: true });
    }
    drawOpts(L) {
      const x = this.ctx, k = this.phase === 'answer' && this.kind !== 'pie' ? Math.min(1, (this.time - this.phaseT) * 5) : 1;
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
    // «Στο περίπου»: όσο γράφουν, οδηγία· μετά ο σωστός αριθμός και πού έπεσε ο καθένας πάνω στη γραμμή
    num(v) { return this.q && !this.q.unit ? String(v) : fmt(v); }
    drawNum(L, W, M) {
      const x = this.ctx, q = this.q;
      if (!this.reveal_) { this.say2('Βάλτε τον αριθμό σας στο κινητό', M, 330, W, 1, 40, BULB, { w: 700, align: 'center', mid: true }); return; }
      this.say2(`${this.num(q.v)} ${q.unit}`.trim(), M, 262, W, 1, 62, BULB, { w: 400, fam: SHOW, align: 'center', mid: true });
      const l = this.parts.filter((p) => p.ans), vals = [q.v, ...l.map((p) => p.ans.v)];
      let lo = Math.min(...vals), hi = Math.max(...vals); if (hi === lo) { lo -= 1; hi += 1; }
      const at = (v) => L + 40 + ((v - lo) / (hi - lo)) * (W - 80), k = Math.min(1, (this.time - this.phaseT) * 1.3), e = 1 - Math.pow(1 - k, 3), y = 345;
      U.rr(x, L, y - 4, W, 8, 4); x.fillStyle = '#4a69a8'; x.fill();
      U.rr(x, at(q.v) - 5, y - 32, 10, 64, 5); x.fillStyle = BULB; x.fill();
      l.forEach((p) => {
        const X = L + (at(p.ans.v) - L) * e;
        x.beginPath(); x.arc(X, y, 21, 0, 7); x.fillStyle = ['#d8202b', '#1a67c4', '#8d2bb3', '#f2b81a'][p.seat]; x.fill(); x.lineWidth = 4; x.strokeStyle = '#fff'; x.stroke();
      });
      this.say2(q.note, M, 414, W, 1, 30, '#fff', { w: 600, align: 'center', mid: true });
    }
    // η λέξη χωρίς φωνήεντα· όσο περνάει η ώρα ο Μπαμπού βγάζει πίσω μερικά
    masked() {
      const back = this.phase === 'answer' ? Math.floor(this.vowels.length * 0.6 * U.clamp((this.time - this.phaseT) / this.limit, 0, 1)) : 0;
      const hide = new Set(this.vowels.slice(back));
      return [...caps(this.q.q)].map((ch, i) => (hide.has(i) ? '_' : ch)).join('');
    }
    // «Τρελάθηκε η οθόνη»: ό,τι γράφει ο τοίχος στραβώνει γύρω από το κέντρο του
    bend(M) {
      const x = this.ctx, t = this.time, cy = 246;
      x.beginPath(); x.rect(592, 44, 940, 402); x.clip(); x.translate(M, cy);
      if (this.trick === 'flip') x.rotate(Math.PI);
      else if (this.trick === 'mirror') x.scale(-1, 1);
      else if (this.trick === 'drunk') { x.rotate(Math.sin(t * 1.9) * 0.13); x.transform(1, Math.sin(t * 2.7) * 0.1, Math.sin(t * 2.3) * 0.5, 1, 0, 0); x.scale(0.8 + Math.sin(t * 3.1) * 0.12, 0.8 + Math.cos(t * 2.6) * 0.14); }
      x.translate(-M, -cy);
    }
    torch() {
      const x = this.ctx, t = this.time - this.phaseT, X = 1062 + Math.sin(t * 1.25) * 330, Y = 246 + Math.sin(t * 2.1 + 1) * 90;
      x.save(); x.beginPath(); x.rect(592, 44, 936, 402); x.moveTo(X + 130, Y); x.arc(X, Y, 130, 0, Math.PI * 2); x.clip('evenodd');
      x.fillStyle = '#01061c'; x.fillRect(592, 44, 936, 402); x.restore();
      x.beginPath(); x.arc(X, Y, 130, 0, 7); x.lineWidth = 6; x.strokeStyle = BULB; x.stroke();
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
    // τούρτα ή παντόφλα στον αέρα
    drawPie() {
      const q = this.pie, im = q && art[q.img]; if (!q || q.hit || !im) return;
      const x = this.ctx, k = Math.min(1, (this.time - q.t) / (q.img === 'pie' ? 0.65 : 0.5)), [bx, by] = SEATS[q.to.seat].face;
      const X = q.x + (bx - q.x) * k, Y = q.y + (by - q.y) * k - Math.sin(k * Math.PI) * (q.img === 'pie' ? 240 : 120), z = 170 + k * 40, h = (z * im.height) / im.width;
      x.save(); x.translate(X, Y); x.rotate(k * (q.img === 'pie' ? 7 : 14) * Math.sign(bx - q.x || 1)); x.drawImage(im, -z / 2, -h / 2, z, h); x.restore();
    }
    drawBird() {
      const b = this.bird; if (!b || !art.bird) return;
      const x = this.ctx, t = this.time - b.t, X = b.x + (t - 1.9) * 420, Y = 330 + Math.sin(t * 5) * 22, w = 300, h = (w * art.bird.height) / art.bird.width;
      if (X < SW + 200) { x.save(); x.translate(X, Y); x.rotate(Math.sin(t * 5 + 1) * 0.09); const f = 1 + Math.sin(t * 17) * 0.07; x.drawImage(art.bird, -w / 2, (-h / 2) * f, w, h * f); x.restore(); }
      if (b.drop && !b.hit) {
        const k = Math.min(1, (this.time - b.drop) / 0.45), y = 390 + (SEATS[b.to.seat].face[1] - 430) * k * k;
        x.beginPath(); x.ellipse(b.x, y, 13, 21, 0, 0, 7); x.fillStyle = '#f4f7ef'; x.fill(); x.lineWidth = 3; x.strokeStyle = '#8b8f86'; x.stroke();
      }
    }
    drawShouts() {
      const x = this.ctx;
      for (const o of this.shouts) {
        const cx = SEATS[o.p.seat].cx, k = this.time - o.t, z = U.easeOutBack(Math.min(1, k * 6)), f = this.fit(o.text, 250, 2, 30);
        x.font = this.f(f.s); const w = Math.max(...f.out.map((l) => x.measureText(l).width)) + 44, h = f.out.length * f.s * 1.15 + 30;
        x.save(); x.globalAlpha = Math.min(1, (1.7 - k) * 5); x.translate(cx, this.pops.some((q) => q.p === o.p) ? 428 : 478); x.scale(z, z); x.rotate(Math.sin(k * 14) * 0.03);
        U.rr(x, -w / 2, -h, w, h, 24); x.fillStyle = '#fff'; x.fill();
        x.beginPath(); x.moveTo(-16, -4); x.lineTo(2, 26); x.lineTo(20, -4); x.closePath(); x.fill();
        this.say2(o.text, 0, -h / 2 + 1, 250, 2, 30, '#1a1030', { align: 'center', mid: true, lh: 1.15 });
        x.restore();
      }
    }
    // ψεύτικη διαφήμιση σε όλη την οθόνη
    drawAd() {
      const a = this.ad; if (this.phase !== 'ad' || !a || this.time < a.at) return false;
      const x = this.ctx, im = art.ads[a.i], d = ADS[a.i], k = this.time - a.at;
      if (im) { const z = 1.02 + k * 0.006; x.drawImage(im, SW - SW * z, (SH - SH * z) / 2, SW * z, SH * z); } else { x.fillStyle = NIGHT; x.fillRect(0, 0, SW, SH); }
      this.say2('Διαφήμιση', 90, 78, 400, 1, 26, '#fff', { w: 700 });
      const s = U.easeOutBack(Math.min(1, k * 2.6)); x.save(); x.translate(90, 300); x.scale(s, s);
      this.say2(d.name, 0, 0, 700, 2, 84, BULB, { w: 400, fam: SHOW, mid: true, lh: 1.08 }); x.restore();
      if (k > 1.1) this.say2(d.text, 90, 420, 640, 3, 50, '#fff', { w: 800 });
      if (k > 3) this.say2(d.small, 90, 690, 560, 2, 32, '#fff', { w: 600 });
      return true;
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
      this.say2(s.text, 1063, 911, 1170, 1, 30, '#fff', { w: 700, align: 'center', mid: true, lh: 1.1, stroke: 9 });
    }
  }
  QuizGame.prototype.FUSE = [0.25, -0.32]; // άκρη του φιτιλιού ως ποσοστό του μεγέθους της βόμβας

  Mini.games.quiz = QuizGame;
})();
