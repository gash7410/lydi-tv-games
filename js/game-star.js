// «Αστεράκι»: πάτα μόνο στο ΧΡΥΣΟ αστέρι. Πέντε είδη γύρων, παγίδες που του μοιάζουν,
// χρυσός γύρος με διπλούς πόντους και στοίχημα ×2 από το κινητό.
// Ο χρόνος μετριέται στην τηλεόραση και αφαιρείται η καθυστέρηση του δικτύου (rtt/2).
(function () {
  'use strict';
  const { Base, U } = Mini;
  const GOLD = '#ffc93d';
  const TRAPS = ['silver', 'red', 'fish', 'ice', 'cookie', 'cool'];   // αστέρια που ΔΕΝ είναι το χρυσό
  const SHAPES = ['moon', 'planet', 'sun', 'coin', 'heart', 'rocket'];
  const KINDS = {
    one: { t: 'Ένα τη φορά', d: 'Κοίτα το βάθρο. Μη σε ξεγελάσουν τα άλλα αστέρια.' },
    three: { t: 'Τρεις θέσεις', d: 'Το χρυσό μπορεί να βγει αριστερά, στη μέση ή δεξιά.' },
    rain: { t: 'Βροχή', d: 'Πέφτουν όλα μαζί. Βρες το χρυσό.' },
    dark: { t: 'Στο σκοτάδι', d: 'Βλέπεις μόνο σκιές. Περίμενε να ανάψει το φως.' },
    spin: { t: 'Ρουλέτα', d: 'Γυρνάει γρήγορα. Πάτα μόνο αν σταματήσει στο χρυσό.' },
  };
  const EARLY = 70, WINDOW = 0.9, READY = 3.0, BETS = 3;

  const art = {}; let loading = false;
  function load() {
    if (loading) return; loading = true;
    for (const n of ['stage', 'gold', ...TRAPS, ...SHAPES]) {
      const im = new Image();
      im.onload = () => { art[n] = im; }; im.src = `img/star/${n}.webp`;
    }
  }
  const shades = {};
  function shade(n) { // σκιά του ίδιου σχήματος, για τον γύρο «στο σκοτάδι»
    if (shades[n]) return shades[n];
    const im = art[n]; if (!im) return null;
    const c = document.createElement('canvas'); c.width = c.height = 440;
    const x = c.getContext('2d'); x.drawImage(im, 0, 0, 440, 440);
    x.globalCompositeOperation = 'source-in';
    const g = x.createLinearGradient(0, 0, 440, 440); g.addColorStop(0, '#33477f'); g.addColorStop(1, '#0c1230');
    x.fillStyle = g; x.fillRect(0, 0, 440, 440);
    return (shades[n] = c);
  }
  const pt = (n) => `${n > 0 ? '+' : '−'}${Math.abs(n)}`;

  class StarGame extends Base {
    constructor(c, h) { super(c, h); this.WIN = 20; }

    setup() {
      load();
      this.round = 0; this.bag = []; this.last2 = '';
      this.parts.forEach((p) => { p.best = null; p.sum = 0; p.bets = BETS; p.bet = false; p.res = null; p.show = 0; });
      this.newRound();
    }

    kind() {
      if (this.round === 1) return 'one';
      if (this.round === 2) return 'three';
      if (!this.bag.length) {
        this.bag = ['one', 'three', 'rain', 'dark', 'spin'].sort(() => Math.random() - 0.5);
        if (this.bag[0] === this.last2) this.bag.push(this.bag.shift());
      }
      return this.bag.shift();
    }

    newRound() {
      this.round++;
      this.mode = this.kind(); this.last2 = this.mode;
      this.golden = this.round % 4 === 0;
      this.parts.forEach((p) => { p.out = false; p.ms = null; p.hi = false; p.status = ''; p.res = null; p.bet = false; });
      this.phase = 'ready'; this.phT = this.time; this.star = null; this.decided = false; this.firstAt = 0;
      this.sparks = []; this.msg = '';
      this.items = this.script(this.mode); this.lastKey = '';
      this.sfx(this.golden ? 'pwr' : 'blip');
      const r = this.round;
      this.parts.filter((b) => b.bot && b.bets && Math.random() < (this.golden ? 0.4 : 0.12)).forEach((b) => this.after(U.rand(0.8, 2), () => { if (this.round === r) this.setBet(b, true); }));
      this.after(READY, () => { if (this.round === r) { this.phase = 'play'; this.t0 = this.time; this.changed(); } });
      this.changed();
    }

    // το «σενάριο» του γύρου: τι βγαίνει, πού και πότε. Το χρυσό είναι πάντα το τελευταίο.
    script(mode) {
      const trapP = Math.min(0.75, 0.25 + this.round * 0.07), fast = Math.max(0.72, 1 - this.round * 0.025);
      const fake = () => (Math.random() < trapP ? U.pick(TRAPS) : U.pick(SHAPES));
      const out = []; let t = U.rand(0.5, 1.3);
      const n = this.round === 1 ? 2 : U.pick([1, 2, 3, 4, 5]);
      if (mode === 'one') {
        for (let i = 0; i < n; i++) { const d = U.rand(0.6, 0.9) * fast; out.push({ at: t, dur: d, n: fake(), s: 0 }); t += d + U.rand(0.2, 1.1); }
        out.push({ at: t, dur: 99, n: 'gold', s: 0 });
      } else if (mode === 'three') {
        const free = [0, 0, 0];
        for (let i = 0; i < n + 3; i++) {
          const ok = [0, 1, 2].filter((k) => free[k] <= t), k = ok.length ? U.pick(ok) : 1, at = Math.max(t, free[k]), d = U.rand(0.8, 1.4) * fast;
          out.push({ at, dur: d, n: fake(), s: k - 1 }); free[k] = at + d + 0.15; t = at + U.rand(0.25, 0.75);
        }
        const k = U.pick([0, 1, 2]);
        out.push({ at: Math.max(t, free[k]) + U.rand(0, 0.7), dur: 99, n: 'gold', s: k - 1 });
      } else if (mode === 'rain') {
        const T = U.rand(2.2, 5); let px = -1;
        const spot = () => { let q; do q = U.rand(0.12, 0.88); while (Math.abs(q - px) < 0.16); px = q; return q; };
        for (let q = 0.2; q < T + 1.2; q += U.rand(0.2, 0.38)) out.push({ at: q, dur: 9, n: fake(), x: spot(), v: U.rand(0.34, 0.52), r: U.rand(-1, 1), z: U.rand(0.8, 1.1) });
        out.push({ at: T, dur: 99, n: 'gold', x: spot(), v: 0.4, r: U.rand(-0.5, 0.5), z: 1.15 });
      } else if (mode === 'dark') {
        for (let i = 0; i < Math.min(n, 4); i++) { const lit = U.rand(0.5, 1.2), d = lit + 0.6 * fast; out.push({ at: t, dur: d, lit, n: Math.random() < 0.8 ? U.pick(TRAPS) : U.pick(SHAPES), s: 0 }); t += d + U.rand(0.25, 0.7); }
        out.push({ at: t, dur: 99, lit: U.rand(0.5, 1.6), n: 'gold', s: 0 });
      } else {
        const stops = U.pick([0, 1, 1, 2, 2, 3]);
        for (let k = 0; k <= stops; k++) {
          const end = t + U.rand(0.8, 1.9); let prev = '';
          for (let d = 0.1; t < end; t += d) { let q; do q = U.pick([...TRAPS, ...SHAPES]); while (q === prev); prev = q; out.push({ at: t, dur: d, n: q, s: 0, spin: true }); }
          if (k < stops) { const d = U.rand(0.55, 0.85); out.push({ at: t, dur: d, n: U.pick(TRAPS), s: 0, stop: true }); t += d; }
        }
        out.push({ at: t, dur: 99, n: 'gold', s: 0, stop: true });
      }
      return out;
    }

    setBet(p, on) {
      if (this.phase !== 'ready' || (on && p.bets < 1) || p.bet === on) return;
      p.bet = on; this.sfx('tick'); this.changed();
    }

    // ποια στιγμή «μετράει» ένα αντικείμενο: όταν φαίνεται καθαρά τι είναι
    hot(i) { return i.at + (i.lit || 0) + (i.v ? 0.24 / i.v : 0); }

    update(dt) {
      this.parts.forEach((p) => { p.show += (p.score - p.show) * Math.min(1, dt * 6); });
      for (const s of this.sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += this.vh * 60 * dt; s.life -= dt; }
      this.sparks = this.sparks.filter((s) => s.life > 0);
      if (this.phase !== 'play') return;
      const rt = this.time - this.t0;
      for (const i of this.items) {
        if (!i.on && rt >= i.at) { i.on = true; if (!i.v && i.n !== 'gold') this.sfx(i.spin ? 'tick' : 'blip'); }
        if (!i.seen && rt >= this.hot(i)) {
          i.seen = true;
          if (i.n === 'gold') this.showStar(i);
          else if (TRAPS.includes(i.n) && !i.spin) this.parts.filter((b) => b.bot && !b.out).forEach((b) => { if (Math.random() < (i.v ? 0.012 : 0.05)) this.after(U.rand(0.25, 0.45), () => this.tap(b, performance.now())); });
        }
      }
    }

    showStar(i) {
      this.star = i; this.starAt = performance.now(); this.starT = this.time;
      this.sfx('star');
      const p = this.itemPos(i); this.burst(p.x, p.y, 34);
      const r = this.round;
      this.parts.filter((b) => b.bot && !b.out).forEach((b) => this.after(U.rand(0.3, 0.62), () => { if (this.round === r) this.tap(b, performance.now()); }));
      this.after(2.6, () => { if (this.round === r && this.phase === 'play') this.decide(); });
    }

    burst(x, y, n) {
      const v = this.vh;
      for (let k = 0; k < n; k++) { const a = U.rand(0, 6.28), s = U.rand(20, 75) * v; this.sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - v * 12, r: U.rand(0.35, 1) * v, life: U.rand(0.5, 1.1), c: U.pick(['#fff3c4', GOLD, '#ffe07a', '#ffffff']) }); }
    }

    input(part, msg, now) {
      if (!part || this.over) return;
      if (msg.type === 'extra') { if (msg.on) this.setBet(part, !part.bet); } else if (msg.type === 'tap') this.tap(part, now);
    }

    tap(part, now) {
      if (part.out || part.ms != null || this.over || this.phase !== 'play') return;
      const adj = now - (part.p && part.p.rtt ? part.p.rtt / 2 : 0), ms = Math.round(adj - this.starAt);
      if (!this.star || ms < EARLY) {
        const loss = Math.min(part.score, part.bet ? 2 : 1);
        part.out = true; part.score -= loss; part.res = { early: true, pts: -loss };
        this.sfx('buzz');
        this.fx(part, loss ? `Νωρίς! ${pt(-loss)}` : 'Νωρίς!', [220]);
        this.changed();
        if (this.live().length === 0) this.decide();
        return;
      }
      part.ms = ms; part.sum += ms;
      if (part.best == null || ms < part.best) part.best = ms;
      this.sfx('tick');
      const r = this.round, go = () => { if (this.round === r) this.decide(); };
      if (!this.firstAt) { this.firstAt = now; this.after(WINDOW, go); }
      // όταν πατήσουν όλοι δεν περιμένουμε, αφήνουμε μόνο λίγο για αργή σύνδεση
      if (!this.live().some((p) => p.ms == null)) this.after(0.25, go);
      this.changed();
    }

    live() { return this.parts.filter((p) => !p.out && !this.gone(p)); }

    decide() {
      if (this.decided || this.phase !== 'play') return;
      this.decided = true; this.phase = 'result'; this.phT = this.time;
      const order = this.parts.filter((p) => p.ms != null).sort((a, b) => a.ms - b.ms);
      const table = this.parts.length > 2 ? [3, 2, 1, 0] : [3, 1];
      order.forEach((p, i) => {
        const pts = table[i] * (this.golden ? 2 : 1) * (p.bet ? 2 : 1);
        p.score += pts; p.res = { place: i + 1, ms: p.ms, pts }; p.hi = i === 0;
        this.fx(p, i === 0 ? `Πρώτος! ${pt(pts)}` : `${i + 1}ος${pts ? ` ${pt(pts)}` : ''}`, i === 0 ? [60, 40, 120] : [30], i === 0);
      });
      this.parts.forEach((p) => { if (!p.res) p.res = { pts: 0 }; if (p.bet) p.bets--; });
      this.order = order;
      if (order.length) this.sfx('point');
      else this.msg = this.star ? 'Κανείς δεν πάτησε' : 'Πάτησαν όλοι νωρίς';
      const top = [...this.parts].sort((a, b) => b.score - a.score || a.sum - b.sum || (a.best || 9999) - (b.best || 9999))[0];
      this.changed();
      if (top.score >= this.WIN) { this.over = true; this.after(2.8, () => this.finish(top)); } else this.after(order.length ? 3.1 : 2, () => this.running && this.newRound());
    }

    finish(w) {
      this.celebrate(w.color.hex); this.sfx('win');
      const rank = [...this.parts].sort((a, b) => (b === w) - (a === w) || b.score - a.score);
      const f = this.parts.filter((p) => p.best != null).sort((a, b) => a.best - b.best)[0];
      this.h.onOver && this.h.onOver({
        winner: w, stats: f ? `Πιο γρήγορη αντίδραση: ${f.name}, ${f.best} ms` : '',
        rank: rank.map((q) => ({ name: q.name, color: q.color, st: `${q.score} ${q.score === 1 ? 'πόντος' : 'πόντοι'}${q.best != null ? ` · ${q.best} ms` : ''}` })),
      });
    }

    // Το κινητό δεν μαθαίνει ποτέ πότε βγήκε το χρυσό, μόνο αν παίζεται ο γύρος.
    ctrl(p) {
      const b = { mode: 'tap', kind: 'star', active: false, pts: p.score, goal: this.WIN, best: p.best, gold: this.golden, bet: { left: p.bets, on: p.bet, can: this.phase === 'ready' }, res: p.res };
      if (this.phase === 'ready') return { ...b, st: 'ready', label: 'Ετοιμάσου', sub: this.golden ? 'Χρυσός γύρος: διπλοί πόντοι' : KINDS[this.mode].t };
      if (p.res && p.res.early) return { ...b, st: 'early', label: 'Νωρίς!', sub: 'Βγήκες από αυτόν τον γύρο' };
      if (this.phase === 'result') return { ...b, st: 'res', label: p.res && p.res.place ? `${p.res.place}ος` : 'Δεν πάτησες', sub: p.res && p.res.ms ? `Αντίδραση ${p.res.ms} ms` : 'Πάμε στον επόμενο γύρο' };
      if (p.ms != null) return { ...b, st: 'sent', label: `${p.ms} ms`, sub: 'Περιμένουμε τους άλλους' };
      return { ...b, st: 'go', active: true, label: 'ΠΑΤΑ!', sub: 'Μόνο όταν βγει το χρυσό αστέρι' };
    }

    // ---------- σχεδίαση ----------
    itemPos(i) {
      const W = this.W, H = this.H, rt = this.time - this.t0;
      if (i.v) return { x: W * i.x, y: H * (-0.13 + (rt - i.at) * i.v), s: H * 0.24 * i.z };
      if (this.mode === 'three') return { x: W / 2 + i.s * Math.min(W * 0.2, H * 0.36), y: H * (0.41 + Math.abs(i.s) * 0.02), s: H * 0.33 };
      return { x: W / 2, y: H * 0.41, s: H * 0.47 };
    }

    backdrop() {
      const x = this.ctx, W = this.W, H = this.H, im = art.stage;
      x.fillStyle = '#070b22'; x.fillRect(0, 0, W, H);
      if (im) {
        const z = Math.max(W / im.width, H / im.height), w = im.width * z, h = im.height * z, y = -H * 0.135;
        x.drawImage(im, 0, im.height * 0.96, im.width, im.height * 0.04, (W - w) / 2, y + h - 1, w, H - y - h + 2);
        x.drawImage(im, (W - w) / 2, y, w, h);
      }
      const g = x.createLinearGradient(0, H * 0.72, 0, H); g.addColorStop(0, 'rgba(5,7,24,0)'); g.addColorStop(1, 'rgba(5,7,24,.9)');
      x.fillStyle = g; x.fillRect(0, H * 0.72, W, H * 0.28);
      if (this.golden) { const q = x.createRadialGradient(W / 2, H * 0.6, 0, W / 2, H * 0.6, W * 0.6); q.addColorStop(0, 'rgba(255,196,50,.3)'); q.addColorStop(1, 'rgba(255,170,30,0)'); x.fillStyle = q; x.fillRect(0, 0, W, H); }
      if (this.mode === 'dark' && this.phase !== 'ready' && !this.star) { x.fillStyle = 'rgba(2,3,14,.6)'; x.fillRect(0, 0, W, H); }
      // αστεράκια που τρεμοπαίζουν στον ουρανό
      for (let i = 0; i < 26; i++) { const a = 0.25 + 0.5 * Math.abs(Math.sin(this.time * (0.6 + (i % 5) * 0.23) + i * 2.1)); x.fillStyle = `rgba(220,230,255,${a.toFixed(2)})`; x.beginPath(); x.arc(W * ((i * 0.381 + 0.07) % 1), H * ((i * 0.217 + 0.04) % 0.44), this.vh * (0.12 + (i % 3) * 0.07), 0, 7); x.fill(); }
    }

    rays(X, Y, R, a) {
      const x = this.ctx; x.save(); x.translate(X, Y); x.rotate(this.time * 0.35); x.globalAlpha = a; x.globalCompositeOperation = 'lighter';
      const g = x.createRadialGradient(0, 0, 0, 0, 0, R); g.addColorStop(0, 'rgba(255,214,90,.55)'); g.addColorStop(1, 'rgba(255,190,40,0)');
      x.fillStyle = g; x.beginPath(); x.arc(0, 0, R, 0, 7); x.fill();
      for (let i = 0; i < 10; i++) { x.rotate(Math.PI / 5); x.beginPath(); x.moveTo(0, 0); x.lineTo(R, -R * 0.11); x.lineTo(R, R * 0.11); x.closePath(); x.fill(); }
      x.restore();
    }

    drawItem(i, P) {
      const x = this.ctx, age = this.time - this.t0 - i.at, gold = i.n === 'gold', dark = i.lit && age < i.lit;
      const pic = dark ? shade(i.n) : art[i.n]; if (!pic) return;
      let s = P.s, rot = 0;
      if (!i.v && !i.spin) s *= i.stop ? 1 + 0.18 * Math.max(0, 1 - age / 0.18) : U.easeOutBack(Math.min(1, age / 0.2));
      if (!i.v && i.dur < 90 && !i.spin) s *= Math.min(1, Math.max(0, (i.dur - age) / 0.09));
      if (i.v) rot = i.r * age * 1.1;
      else if (!i.spin) { rot = Math.sin(this.time * 2.2) * 0.04; P.y += Math.sin(this.time * 2.6) * this.vh * 0.7; }
      if (gold && this.star) { const k = this.time - this.starT; s *= 1 + Math.sin(k * 11) * 0.045 * Math.exp(-k * 1.2); this.rays(P.x, P.y, P.s * 1.35, Math.min(1, k * 6)); }
      if (s < 2) return;
      if (!i.v) { // σκιά πάνω στο βάθρο
        x.fillStyle = 'rgba(0,0,10,.4)'; x.beginPath(); x.ellipse(P.x, this.H * 0.672, s * 0.3, s * 0.045, 0, 0, 7); x.fill();
      }
      x.save(); x.translate(P.x, P.y); x.rotate(rot); if (i.spin) x.globalAlpha = 0.9;
      x.drawImage(pic, -s / 2, -s / 2, s, s); x.restore();
    }

    draw() {
      const x = this.ctx, W = this.W, H = this.H, vh = this.vh, res = this.phase === 'result', k = this.time - this.phT;
      this.backdrop();
      if (this.phase === 'ready') this.drawIntro(k);
      else {
        const rt = this.time - this.t0;
        for (const i of this.items) {
          if (i.n === 'gold' || !i.on || rt > i.at + i.dur || (res && (!i.v || k > 0.4))) continue;
          const P = this.itemPos(i); if (P.y > H * 1.15) continue;
          x.globalAlpha = res ? 1 - k / 0.4 : 1; this.drawItem(i, P); x.globalAlpha = 1;
        }
        const g = this.star || this.items.find((i) => i.n === 'gold' && i.on);
        if (g) {
          let P = this.itemPos(g);
          if (res && this.order.length) { if (!g.p) g.p = P; const q = U.easeOutBack ? Math.min(1, k / 0.35) : 1, e = 1 - (1 - q) ** 3; P = { x: g.p.x + (W * 0.3 - g.p.x) * e, y: g.p.y + (H * 0.41 - g.p.y) * e, s: g.p.s + (H * 0.42 - g.p.s) * e }; } else if (g.v) P.y = Math.min(P.y, H * 0.42);
          const v = g.v; if (res) g.v = 0; this.drawItem(g, P); g.v = v;
          if (this.star && !res) { const q = (this.time - this.starT) / 0.5; if (q < 1) { x.strokeStyle = `rgba(255,236,170,${1 - q})`; x.lineWidth = vh * 1.6 * (1 - q); x.beginPath(); x.arc(P.x, P.y, P.s * (0.4 + q), 0, 7); x.stroke(); } }
        } else if (!res && this.mode !== 'rain' && !this.items.some((i) => i.on && rt < i.at + i.dur)) this.waiting();
        if (res) this.drawResult(k);
      }
      for (const s of this.sparks) { x.globalAlpha = Math.min(1, s.life * 2); x.fillStyle = s.c; U.starPath(x, s.x, s.y, s.r); x.fill(); }
      x.globalAlpha = 1;
      this.drawHead(); this.drawCards();
    }

    waiting() { // δαχτυλίδι φωτός όσο το βάθρο είναι άδειο
      const x = this.ctx, a = 0.25 + 0.2 * Math.sin(this.time * 4); x.strokeStyle = `rgba(255,214,110,${a})`; x.lineWidth = this.vh * 0.4;
      for (const s of this.mode === 'three' ? [-1, 0, 1] : [0]) { x.beginPath(); x.ellipse(this.W / 2 + s * Math.min(this.W * 0.2, this.H * 0.36), this.H * 0.672, this.vh * 11, this.vh * 1.7, 0, 0, 7); x.stroke(); }
    }

    drawHead() {
      if (this.phase === 'ready') return;
      const x = this.ctx, vh = this.vh, s = `Γύρος ${this.round}: ${KINDS[this.mode].t}${this.golden ? ', διπλοί πόντοι' : ''}`;
      x.font = this.font(vh * 2.6, 700); const w = x.measureText(s).width + vh * 5;
      U.rr(x, (this.W - w) / 2, vh * 2.6, w, vh * 5.2, vh * 2.6); x.fillStyle = this.golden ? 'rgba(120,78,0,.85)' : 'rgba(8,12,38,.72)'; x.fill();
      this.text(s, this.W / 2, vh * 5.3, vh * 2.6, this.golden ? '#ffe48a' : '#e8ecff', { stroke: false, w: 700 });
    }

    drawIntro(k) {
      const x = this.ctx, W = this.W, H = this.H, vh = this.vh, a = Math.min(1, k * 4) * Math.min(1, Math.max(0, (READY - k) * 5)), M = KINDS[this.mode];
      x.save(); x.globalAlpha = a;
      this.text(this.golden ? 'Χρυσός γύρος: διπλοί πόντοι' : `Γύρος ${this.round}`, W / 2, H * 0.17, vh * 4, this.golden ? GOLD : '#b9c4f5', { stroke: false, w: 700 });
      this.text(M.t, W / 2, H * 0.29, vh * 11 * (0.9 + 0.1 * U.easeOutBack(Math.min(1, k * 3))), this.golden ? '#ffe48a' : '#fff', { fam: 'Comfortaa', w: 700, ink: '#0a1030' });
      this.text(M.d, W / 2, H * 0.4, vh * 3.6, '#fff', { w: 600, ink: 'rgba(5,8,30,.8)' });
      // το χρυσό στη μέση, γύρω του οι παγίδες
      const y = H * 0.565, g = art.gold;
      if (g) { this.rays(W / 2, y, vh * 20, 0.7); x.drawImage(g, W / 2 - vh * 10, y - vh * 10, vh * 20, vh * 20); }
      TRAPS.forEach((n, i) => { const im = art[n], s = i < 3 ? i - 3.6 : i - 1.4; if (im) { x.globalAlpha = a * 0.75; x.drawImage(im, W / 2 + s * vh * 11.5 - vh * 4.5, y - vh * 2.5, vh * 9, vh * 9); } });
      x.globalAlpha = a;
      this.text('Μόνο αυτό!', W / 2, y + vh * 13, vh * 3.4, GOLD, { w: 800, ink: '#0a1030' });
      x.restore();
    }

    drawResult(k) {
      const x = this.ctx, W = this.W, H = this.H, vh = this.vh;
      if (!this.order.length) { this.text(this.msg, W / 2, H * 0.4, vh * 7 * U.easeOutBack(Math.min(1, k * 4)), '#fff', { fam: 'Comfortaa', w: 700, ink: '#0a1030' }); return; }
      const w = Math.min(W * 0.44, vh * 78), X = W * 0.47, rh = vh * 11, Y = H * 0.41 - (this.order.length * rh) / 2;
      this.order.forEach((p, i) => {
        const q = Math.min(1, Math.max(0, (k - 0.1 - i * 0.12) * 4)); if (!q) return;
        const y = Y + i * rh, dx = (1 - q) ** 2 * vh * 20, c = p.color.hex, mid = y + rh * 0.45;
        x.save(); x.globalAlpha = q; x.translate(dx, 0);
        U.rr(x, X, y, w, rh * 0.88, vh * 1.8); x.fillStyle = i ? 'rgba(10,14,44,.84)' : 'rgba(58,40,6,.92)'; x.fill();
        if (!i) { x.lineWidth = vh * 0.4; x.strokeStyle = GOLD; x.stroke(); }
        this.text(String(i + 1), X + vh * 4.4, mid, vh * 6, i ? '#aab4e6' : GOLD, { fam: 'Comfortaa', w: 700, stroke: false });
        x.font = this.font(vh * 3.8); let nm = p.name; while (x.measureText(nm).width > w - vh * 44 && nm.length > 2) nm = nm.slice(0, -2) + '…';
        this.text(nm, X + vh * 9, mid, vh * 3.8, c, { align: 'left', stroke: false });
        this.text(`${p.ms} ms`, X + w - vh * 17, mid, vh * 3.4, '#fff', { align: 'right', stroke: false, w: 600 });
        this.text(p.res.pts ? pt(p.res.pts) : '0', X + w - vh * 3, mid, vh * 5.4, p.res.pts ? '#ffe48a' : '#8f99c9', { align: 'right', stroke: false, fam: 'Comfortaa', w: 700 });
        if (p.bet) { U.rr(x, X + w - vh * 16, mid - vh * 1.9, vh * 4.4, vh * 3.8, vh); x.fillStyle = '#ff5b7f'; x.fill(); this.text('×2', X + w - vh * 13.8, mid + vh * 0.1, vh * 2.5, '#2a0512', { stroke: false }); }
        x.restore();
      });
    }

    drawCards() {
      const x = this.ctx, vh = this.vh, n = this.parts.length, gap = vh * 2, cw = Math.min((this.W - vh * 8 - gap * (n - 1)) / n, vh * 46), ch = vh * 14.5, Y = this.H - ch - vh * 4;
      let X = (this.W - n * cw - (n - 1) * gap) / 2;
      for (const p of this.parts) {
        const c = p.color.hex, r = p.res;
        U.rr(x, X, Y, cw, ch, vh * 2); x.fillStyle = p.out ? 'rgba(48,12,26,.88)' : 'rgba(9,13,42,.86)'; x.fill();
        x.lineWidth = vh * 0.35; x.strokeStyle = p.hi ? GOLD : p.out ? '#ff5b6e' : 'rgba(150,170,255,.25)'; x.stroke();
        x.font = this.font(vh * 2.9); let nm = p.name + (this.gone(p) ? ' (εκτός)' : ''); while (x.measureText(nm).width > cw - vh * 16 && nm.length > 2) nm = nm.slice(0, -2) + '…';
        this.text(nm, X + vh * 2.2, Y + vh * 3.6, vh * 2.9, c, { align: 'left', stroke: false });
        this.text(String(Math.round(p.show)), X + cw - vh * 2.2, Y + vh * 4.4, vh * 6, '#fff', { align: 'right', stroke: false, fam: 'Comfortaa', w: 700 });
        // πρόοδος ως τους πόντους της νίκης
        const bx = X + vh * 2.2, bw = cw - vh * 4.4, by = Y + vh * 8.3, f = Math.min(1, Math.max(0, p.show / this.WIN));
        U.rr(x, bx, by, bw, vh * 1.3, vh * 0.65); x.fillStyle = 'rgba(255,255,255,.14)'; x.fill();
        if (f > 0.02) { U.rr(x, bx, by, Math.max(vh * 1.3, bw * f), vh * 1.3, vh * 0.65); x.fillStyle = c; x.fill(); }
        const st = p.out ? `Νωρίς!${r && r.pts ? ` ${pt(r.pts)}` : ''}` : p.ms != null ? (this.phase === 'result' && r.pts ? `${pt(r.pts)}` : 'Πάτησε') : p.best != null ? `Ρεκόρ ${p.best} ms` : `Στόχος ${this.WIN}`;
        this.text(st, bx, Y + vh * 12, vh * 2.3, p.out ? '#ff9aa6' : p.ms != null ? '#ffe48a' : '#b9c4f5', { align: 'left', stroke: false, w: 700 });
        if (p.bet) { U.rr(x, X + cw - vh * 7.6, Y + vh * 10.2, vh * 5.6, vh * 3.5, vh * 1.2); x.fillStyle = '#ff5b7f'; x.fill(); this.text('×2', X + cw - vh * 4.8, Y + vh * 12.05, vh * 2.5, '#2a0512', { stroke: false }); }
        X += cw + gap;
      }
    }
  }

  Mini.games.star = StarGame;
})();
