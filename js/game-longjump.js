// «Άλμα εις μήκος»: όλοι τρέχουν ταυτόχρονα στον διάδρομό τους και πηδούν στη σανίδα.
// Αριστερό-δεξί πόδι εναλλάξ = ταχύτητα. ΑΛΜΑ: πατάς = το πόδι πατά στη σανίδα, κρατάς = ανεβαίνει η γωνία, αφήνεις = απογείωση.
// Στον αέρα ένα πάτημα πετά τα πόδια μπροστά. Μετράει από τη γραμμή ως το σημάδι στην άμμο. 3 προσπάθειες, κρατάς την καλύτερη.
(function () {
  'use strict';
  const { Base, U } = Mini, ART = window.LJ_ART;
  const RUN = 30;                 // μέτρα φόρας πριν τη γραμμή (0 = άκρη της σανίδας)
  const VMAX = 10.8, PUSH = 0.17, SAME = 0.05, DRAG = 0.45; // κάθε πάτημα πλησιάζει την τελική ταχύτητα, η φθορά την τρώει
  const MIN_GAP = 45;             // ms ανάμεσα σε δύο μετρημένα πατήματα
  const PIT0 = 0.6, PIT1 = 10.6;  // σκάμμα (μέτρα μετά τη γραμμή)
  const FOUL = 0.2, PASS = 0.9;   // ανοχή στη γραμμή · πέρασε χωρίς άλμα
  const NEAR = -9.5;              // από εδώ και μετά ανοίγει το ΑΛΜΑ
  const HOLD = 0.8;               // δευτ. που ανεβαίνει η γωνία από 10° σε 70°
  const FEET = 0.2, FEETW = 0.25, FEETM = 0.35; // πόδια μπροστά: ιδανικό δευτ. πριν την άμμο, περιθώριο, μπόνους σε μέτρα
  const CYCLE = 4.4;              // μέτρα ανά κύκλο τρεξίματος
  const TRIES = 3, LIMIT = 13;
  const TALL = 2.07;              // ύψος αθλητή σε μέτρα πίστας (λίγο μεγαλύτερος για την TV)
  const SQ = 0.45;                // πόσο πλαγιάζει το έδαφος

  const num = (d) => d.toFixed(2).replace('.', ',');
  const fmtm = (d) => num(d) + ' μ.';
  const short = (d) => (d == null ? '✗' : num(d));
  const angleAt = (sec) => 10 + 60 * U.clamp(sec / HOLD, 0, 1);
  const flightOf = (v, deg, wind) => v * 0.9 * (0.35 + 0.65 * Math.sin((deg * Math.PI) / 90)) * (1 + wind * 0.02);
  const windTxt = (w) => (w > 0 ? '+' : w < 0 ? '−' : '') + Math.abs(w).toFixed(1).replace('.', ',');
  const NAMES = { '#f0544f': 'red', '#3da9ff': 'blue', '#9b5de5': 'purple', '#ffc93d': 'yellow' };

  const img = {};
  const load = (n) => { if (!img[n]) { img[n] = new Image(); img[n].src = `img/lj/${n}.webp`; } return img[n]; };
  const ok = (i) => i && i.complete && i.naturalWidth > 0;

  class LongJumpGame extends Base {
    constructor(c, h) { super(c, h); this.WIN = 1; this.sand = []; this.flash = []; this.pat = {}; }

    setup() {
      ['stadium', 'track', 'sand'].forEach(load);
      this.parts.forEach((p) => {
        p.art = NAMES[p.color.hex] || 'red'; load('ath-' + p.art);
        Object.assign(p, { tries: [], best: null, status: '', hi: false, botRate: U.rand(6.5, 8) });
      });
      this.rec = null; try { this.rec = JSON.parse(localStorage.getItem('lj-rec')); } catch (e) {}
      if (!this.rec || !(this.rec.d > 0)) this.rec = null;
      this.round = 0; this.spanNow = 16.5; this.cam = -RUN - 5;
      this.newTry();
    }

    newTry() {
      this.round++;
      this.wind = Math.round(U.rand(-20, 20)) / 10;
      this.parts.forEach((p) => Object.assign(p, {
        st: 'run', pos: -RUN, v: 0, foot: -1, lastTap: 0, run: U.rand(0, CYCLE), near: false, plantT: 0, lag: 0, ang: 0, toff: 0, land: null, bonus: 0, feetAt: 0,
        flyT: 0, flyDur: 1, doneT: 0, foul: '', status: '', botNext: 0.2, botFoot: 0,
        botAt: Math.random() < 0.1 ? U.rand(0.22, 0.5) : U.rand(-0.55, 0.05), botAng: U.clamp(43 + U.rand(-9, 9), 25, 62), botFeet: U.rand(0.05, 0.42),
      }));
      this.phase = 'count'; this.goT = 0; this.sand = []; this.flash = [];
      this.banner(`Προσπάθεια ${this.round} από ${TRIES}`, '#fff');
      this.after(1.5, () => this.phase === 'count' && this.banner(this.round === 1 ? 'Πάτα τη λευκή σανίδα, όχι την πράσινη' : 'Κράτα το ΑΛΜΑ ως τις 45 μοίρες', '#ffc93d'));
      this.countT = this.time + 0.8;
      this.after(0.8, () => this.countdown(() => this.go()));
      this.changed();
    }

    go() {
      this.phase = 'go'; this.goT = this.time;
      this.banner('Τρέξε!', '#ffc93d');
      const r = this.round;
      this.after(LIMIT, () => { if (this.phase === 'go' && this.round === r) this.parts.filter((p) => p.st === 'run').forEach((p) => this.fault(p, 'Τελείωσε ο χρόνος')); });
      this.changed();
    }

    // ---------- κινήσεις ----------
    input(part, msg, now) {
      if (!part || this.phase !== 'go') return;
      const lag = part.p && part.p.rtt ? Math.min(0.15, part.p.rtt / 2000) : 0;
      if (part.st === 'run') {
        if (msg.type === 'tap') { if (now - part.lastTap >= MIN_GAP) { part.lastTap = now; this.stride(part, msg.f); } }
        else if (msg.type === 'jump' && msg.h !== 0) { this.plant(part, lag); if (msg.h !== 1) this.takeoff(part, U.rand(36, 44)); } // παλιό κινητό: χωρίς γωνία
      } else if (part.st === 'plant') {
        if (msg.type === 'jump' && msg.h === 0) this.takeoff(part, angleAt(msg.ms >= 0 ? msg.ms / 1000 : this.time - part.plantT));
      } else if (part.st === 'air' && (msg.type === 'extra' || (msg.type === 'jump' && msg.h !== 0))) this.feet(part, lag);
    }

    // f = 0 αριστερό, 1 δεξί. Το ίδιο πόδι δύο φορές σχεδόν δεν σπρώχνει. Χωρίς f (παλιό κινητό) μετρά κανονικά.
    stride(p, f) {
      const good = f == null || f !== p.foot;
      if (f != null) p.foot = f;
      p.v += (VMAX - p.v) * (good ? PUSH : SAME);
      if (this.time - (this.lastStep || 0) > 0.09) { this.lastStep = this.time; this.sfx('step'); }
    }

    // το πόδι πατά: εδώ κλειδώνει η θέση (εκεί που ήταν ο δρομέας όταν πατήθηκε το κουμπί)
    plant(p, lag = 0) {
      if (p.st !== 'run' || p.pos < NEAR) return;
      p.toff = p.pos = p.pos - p.v * lag;
      if (p.toff > FOUL) p.foul = 'Πάτησες τη γραμμή';
      p.st = 'plant'; p.plantT = this.time - lag;
      this.sfx('bump');
      this.changed();
    }

    takeoff(p, deg) {
      if (p.st !== 'plant') return;
      p.ang = deg; p.v0 = p.v;
      const fl = Math.max(0.8, flightOf(p.v, deg, this.wind));
      p.base = Math.min(PIT1 - 0.6, p.toff + fl); p.land = p.base;
      p.st = 'air'; p.flyT = this.time; p.flyDur = 0.75 + fl * 0.07; p.bonus = 0; p.feetAt = 0;
      p.peak = 0.35 + Math.sin((deg * Math.PI) / 180) * 1.1;
      this.sfx('dash');
      for (let k = 0; k < 5; k++) this.after(U.rand(0, 0.9), () => this.click());
      this.changed();
    }

    // τα πόδια μπροστά, λίγο πριν την άμμο
    feet(p, lag = 0) {
      const t = this.time - lag - p.flyT, rem = p.flyDur - t;
      if (p.feetAt || t < 0.3) return;
      p.feetAt = this.time;
      p.bonus = FEETM * Math.max(0, 1 - Math.abs(rem - FEET) / FEETW);
      p.land = p.base + p.bonus;
      const good = p.bonus > FEETM * 0.6;
      this.fx(p, good ? 'Τέλειο!' : p.bonus > 0.05 ? 'Καλό' : rem > FEET ? 'Νωρίς' : 'Αργά', good ? [30, 20, 60] : [15]);
      p.tag = good ? 'Τέλειο!' : p.bonus > 0.05 ? `+${Math.round(p.bonus * 100)} εκ.` : rem > FEET ? 'Νωρίς' : 'Αργά'; p.tagT = this.time;
      this.sfx(good ? 'pwr' : 'tick');
    }

    fault(p, why) {
      p.foul = why; p.st = 'done'; p.land = null; p.doneT = this.time;
      p.tries.push(null); p.status = 'Άκυρο';
      this.sfx('buzz');
      this.fx(p, 'Άκυρο: ' + why, [200]);
      this.checkAll();
    }

    landed(p) {
      p.st = 'done'; p.doneT = this.time; p.v = 0;
      const lane = this.parts.indexOf(p);
      if (p.land > PIT0) {
        for (let k = 0; k < 46; k++) this.sand.push({ m: p.land - U.rand(0, 0.9), lane, vx: U.rand(-1.6, 3.4), vy: U.rand(1.2, 5.2), y: 0, z: U.rand(-0.25, 0.25), r: U.rand(0.025, 0.07), life: U.rand(0.6, 1.1), t: U.pick(['#f1d7a0', '#d9b26c', '#c89a55']) });
        this.sfx('splash');
      } else if (!p.foul) p.foul = 'Δεν έφτασες στην άμμο';
      if (p.foul) {
        p.tries.push(null); p.status = 'Άκυρο';
        this.sfx('buzz');
        this.fx(p, 'Άκυρο: ' + p.foul, [200]);
        return this.checkAll();
      }
      const d = Math.floor(p.land * 100) / 100, rec = p.best == null || d > p.best;
      p.tries.push(d); if (rec) p.best = d;
      p.status = fmtm(d);
      if (!this.rec || d > this.rec.d) { // ρεκόρ σταδίου: μένει στη συσκευή
        const first = !this.rec;
        if (!p.bot) { this.rec = { n: p.name, d }; try { localStorage.setItem('lj-rec', JSON.stringify(this.rec)); } catch (e) {} if (!first) { p.newRec = this.round; this.after(0.9, () => { this.banner(`Ρεκόρ σταδίου! ${p.name} ${fmtm(d)}`, '#ffc93d'); this.celebrate(p.color.hex); this.sfx('win'); }); } }
      }
      this.fx(p, fmtm(d) + (rec && this.round > 1 ? ', το καλύτερό σου' : ''), [40, 30, 90], rec);
      this.sfx('point');
      for (let k = 0; k < 9; k++) this.after(U.rand(0, 0.7), () => this.click());
      this.checkAll();
    }

    checkAll() {
      this.lead(); this.changed();
      if (this.phase !== 'go' || !this.parts.every((p) => p.st === 'done')) return;
      this.phase = 'show'; this.showT = this.time;
      const k = this.round - 1, good = this.parts.filter((p) => p.tries[k] != null).sort((a, b) => b.tries[k] - a.tries[k]);
      this.top = good[0] || null;
      this.after(1.1, () => {
        if (!this.top) this.banner('Όλα άκυρα!', '#ff8a7a');
        else if (this.top.newRec !== this.round) this.banner(this.parts.length > 1 ? `Πρώτο άλμα: ${this.top.name}, ${fmtm(this.top.tries[k])}` : fmtm(this.top.tries[k]), this.top.color.hex);
      });
      this.changed();
      this.after(4.3, () => { if (this.running) this.round >= TRIES ? this.done() : this.newTry(); });
    }

    // πρώτα το καλύτερο άλμα, στην ισοπαλία το δεύτερο καλύτερο
    rankList() {
      const key = (p) => p.tries.map((d) => (d == null ? -1 : d)).sort((a, b) => b - a);
      return [...this.parts].sort((a, b) => {
        const ka = key(a), kb = key(b);
        for (let i = 0; i < Math.max(ka.length, kb.length); i++) if ((kb[i] ?? -1) !== (ka[i] ?? -1)) return (kb[i] ?? -1) - (ka[i] ?? -1);
        return 0;
      });
    }
    lead() { const r = this.rankList(); this.parts.forEach((p) => (p.hi = p === r[0] && p.best != null)); }

    done() {
      this.phase = 'end';
      const rank = this.rankList(), winner = rank[0];
      winner.score = 1;
      this.celebrate(winner.color.hex); this.sfx('win'); this.changed();
      this.h.onOver && this.h.onOver({
        winner,
        stats: winner.best != null ? `Καλύτερο άλμα: ${fmtm(winner.best)}` : 'Κανένα έγκυρο άλμα',
        rank: rank.map((q) => ({ name: q.name, color: q.color, st: `${q.best != null ? fmtm(q.best) : 'άκυρα'} (${q.tries.map(short).join(' / ')})` })),
      });
    }

    // ---------- κύκλος ----------
    update(dt) {
      for (const p of this.parts) {
        if (p.st === 'run' && this.phase === 'go') {
          if (p.bot) {
            p.botNext -= dt;
            if (p.botNext <= 0) { this.stride(p, (p.botFoot ^= 1)); p.botNext = 1 / (p.botRate * U.rand(0.85, 1.15)); }
          }
          p.v = Math.max(0, p.v - p.v * DRAG * dt);
          p.pos += p.v * dt; p.run += p.v * dt;
          if (!p.near && p.pos > NEAR) { p.near = true; this.changed(); }
          if (p.bot && p.pos >= p.botAt) this.plant(p);
          else if (p.pos > PASS) this.fault(p, 'Πέρασες τη σανίδα');
        } else if (p.st === 'plant') {
          const t = this.time - p.plantT;
          if (t >= HOLD + (p.bot ? 0 : 0.12)) this.takeoff(p, 70); // λίγο περιθώριο για το δίκτυο
          else if (p.bot && angleAt(t) >= p.botAng) this.takeoff(p, p.botAng);
        } else if (p.st === 'air') {
          const t = this.time - p.flyT;
          if (p.bot && !p.feetAt && p.flyDur - t <= p.botFeet) this.feet(p);
          if (t >= p.flyDur) this.landed(p);
        } else if (p.st === 'done' && p.land == null && p.v > 0.1) { p.pos += p.v * dt; p.run += p.v * dt; p.v *= Math.max(0, 1 - dt * 2.6); }
      }
      for (const s of this.sand) { s.m += s.vx * dt * 0.5; s.y += s.vy * dt; s.vy -= 11 * dt; s.life -= dt; if (s.y < 0) { s.y = 0; s.vx = 0; s.vy = 0; } }
      this.sand = this.sand.filter((s) => s.life > 0);
      if (this.phase !== 'count' && Math.random() < dt * 5) this.click();
      this.flash = this.flash.filter((f) => this.time - f.t < 0.3);
      this.camera(dt);
    }
    click() { this.flash.push({ x: Math.random(), y: Math.random(), t: this.time, r: U.rand(0.6, 1.3) }); } // φλας από τις κερκίδες

    camera(dt) {
      const live = this.parts.filter((p) => p.st !== 'done' || this.time - p.doneT < 0.9).map((p) => this.hip(p).m);
      let span = 16.5, want;
      if (this.phase === 'count') want = -RUN - 4.5;
      else if (this.phase === 'go' && live.length) {
        const a = Math.max(...live), b = Math.min(...live);
        span = U.clamp(a - b + 11, 16.5, 30);
        want = (a - b + 11 > 30 ? a - span * 0.72 : (a + b) / 2 - span * 0.46);
      } else { span = 16.5; want = -4.2; }
      const lim = PIT1 + 1.6 - span;
      this.spanNow += (span - this.spanNow) * Math.min(1, dt * 1.8);
      this.cam += (Math.min(want, lim) - this.cam) * Math.min(1, dt * (this.phase === 'count' ? 6 : 3.4));
    }

    // θέση της μέσης σε μέτρα (m) και ύψος από το έδαφος (y), με την πόζα
    hip(p) {
      const a = ART.a[p.art], k = TALL / ART.body, h0 = a.feet * k, sit = a.pose[4][1] * k;
      if (p.st === 'plant') { const t = U.clamp((this.time - p.plantT) / HOLD, 0, 1); return { m: p.toff + 0.35 * Math.min(1, t * 2), y: h0 - 0.1 * Math.sin(Math.min(1, t * 2) * Math.PI), pose: 1 }; }
      if (p.st === 'air') {
        const t = U.clamp((this.time - p.flyT) / p.flyDur, 0, 1), m0 = p.toff + 0.35, m1 = p.land - 0.75, out = p.feetAt ? this.time - p.feetAt > 0.05 : t > 0.86;
        return { m: m0 + (m1 - m0) * t, y: h0 + (sit + 0.16 - h0) * t * t + 4 * t * (1 - t) * p.peak, pose: out ? 3 : t < 0.2 ? 1 : 2, tilt: out ? 0 : (t - 0.3) * 0.35 };
      }
      if (p.st === 'done' && p.land != null) {
        const t = this.time - p.doneT;
        if (this.phase === 'show' && this.top === p && this.time - this.showT > 1.1) { const u = this.time - this.showT - 1.1; return { m: p.land + 0.5, y: a.pose[5][1] * k + Math.abs(Math.sin(u * 5)) * 0.22 * Math.max(0, 1 - u / 2.6), pose: 5 }; }
        return { m: p.land - 0.75 + 0.12 * Math.min(1, t * 5), y: sit, pose: 4 };
      }
      const moving = p.v > 0.6;
      return { m: p.pos, y: moving ? h0 + 0.03 * Math.sin(p.run * 5.7) : a.pose[0][1] * k, pose: moving ? -1 : 0 };
    }

    ctrl(part) {
      const b = { mode: 'run', kind: 'lj', runHint: 'πάτα γρήγορα', jumpHint: 'στη σανίδα', round: this.round, of: TRIES, hold: HOLD * 1000, tries: part.tries, best: part.best, wind: windTxt(this.wind), active: false, near: false };
      const pl = this.parts.length > 1 && part.best != null ? this.rankList().indexOf(part) + 1 : 0;
      b.place = pl;
      if (this.phase === 'go' && part.st === 'run') return { ...b, st: 'run', near: part.near, active: true, label: 'Τρέξε', sub: `Προσπάθεια ${this.round}/${TRIES}. Τρέξε γρήγορα και πάτα «ΑΛΜΑ» πάνω στη λευκή σανίδα` };
      if (this.phase === 'go' && part.st === 'plant') return { ...b, st: 'plant', label: 'Απογείωση', sub: 'Άφησε στις 45 μοίρες' };
      if (this.phase === 'go' && part.st === 'air') return { ...b, st: 'air', label: 'Πετάς!', sub: 'Πόδια μπροστά πριν την άμμο' };
      if (this.phase === 'count') return { ...b, st: 'count', label: `Προσπάθεια ${this.round} από ${TRIES}`, sub: 'Ετοιμάσου' };
      if (this.phase === 'end') return { ...b, st: 'end', label: 'Τέλος!', sub: 'Κοίτα την τηλεόραση' };
      const d = part.tries[this.round - 1];
      return { ...b, st: 'done', foul: d == null, label: d == null ? 'Άκυρο' : fmtm(d), sub: d == null ? part.foul : this.why(part) };
    }
    // τι να βελτιώσει: η πιο ακριβή από τις τρεις απώλειες
    why(p) {
      const loss = [
        [-Math.min(0, p.toff), `Πάτησες ${Math.round(-p.toff * 100)} εκ. πριν τη γραμμή`],
        [flightOf(p.v0 || 8, 45, 0) - flightOf(p.v0 || 8, p.ang, 0), p.ang < 45 ? `Γωνία ${Math.round(p.ang)}°, κράτα λίγο παραπάνω` : `Γωνία ${Math.round(p.ang)}°, άφησε λίγο νωρίτερα`],
        [FEETM - p.bonus, p.feetAt ? 'Πέτα τα πόδια πιο κοντά στην άμμο' : 'Πάτα ΠΟΔΙΑ ΜΠΡΟΣΤΑ όσο πετάς'],
      ].sort((a, b) => b[0] - a[0]);
      return loss[0][0] < 0.12 ? 'Σχεδόν τέλειο άλμα!' : loss[0][1];
    }

    // ---------- σχέδιο ----------
    geo() {
      const { W, H, vh } = this, n = this.parts.length;
      const top = H * 0.535, bot = H * 0.832, ppm = W / this.spanNow;
      const lh = Math.min((bot - top) / n, H * 0.11), y0 = top + ((bot - top) - lh * n) * 0.6;
      return { W, H, vh, n, top, bot, lh, y0, ppm, X: (m) => (m - this.cam) * ppm, lane: (i) => y0 + (i + 0.72) * lh, sc: (i) => (n < 2 ? 1 : 0.88 + (0.12 * i) / (n - 1)) };
    }

    // υφή εδάφους «κολλημένη» στα μέτρα της πίστας
    ground(G, name, m0, m1, y0, y1, fallback) {
      const x = this.ctx, a = Math.max(0, G.X(m0)), b = Math.min(G.W, G.X(m1));
      if (b <= a) return;
      x.fillStyle = fallback; x.fillRect(a, y0, b - a, y1 - y0);
      if (!ok(img[name])) return;
      const pt = this.pat[name] || (this.pat[name] = x.createPattern(img[name], 'repeat')), s = (G.ppm * 3) / img[name].naturalWidth;
      if (pt.setTransform) pt.setTransform(new DOMMatrix([s, 0, 0, s * SQ, G.X(0) % (G.ppm * 3), y0]));
      x.fillStyle = pt; x.fillRect(a, y0, b - a, y1 - y0);
    }

    draw() {
      const x = this.ctx, G = this.geo(), { W, H, vh } = G;
      this.stadium(G);
      // χορτάρι, στίβος, σκάμμα
      const yA = G.y0, yB = G.y0 + G.lh * G.n;
      const g = x.createLinearGradient(0, G.top, 0, H); g.addColorStop(0, '#2c7a3c'); g.addColorStop(1, '#17502a');
      x.fillStyle = g; x.fillRect(0, G.top, W, H - G.top);
      const gw = G.ppm * 4, g0 = (((-this.cam * G.ppm) % (gw * 2)) + gw * 2) % (gw * 2) - gw * 2;
      x.fillStyle = 'rgba(255,255,255,.05)'; for (let X = g0; X < W; X += gw * 2) x.fillRect(X, G.top, gw, H - G.top);
      this.ground(G, 'track', -RUN - 9, PIT0, yA, yB, '#b8402c');
      this.ground(G, 'sand', PIT0, PIT1, yA, yB, '#dcb877');
      // σκιά στο χείλος και λευκό κράσπεδο του σκάμματος
      const p0 = G.X(PIT0), p1 = G.X(PIT1);
      const sh = x.createLinearGradient(0, yA, 0, yA + G.lh * 0.5); sh.addColorStop(0, 'rgba(70,40,10,.5)'); sh.addColorStop(1, 'rgba(70,40,10,0)');
      x.fillStyle = sh; x.fillRect(p0, yA, p1 - p0, G.lh * 0.5);
      x.fillStyle = '#e9e6df'; x.fillRect(p0, yA - vh * 0.7, p1 - p0 + vh * 0.7, vh * 0.7); x.fillRect(p0, yB, p1 - p0 + vh * 0.7, vh * 0.9); x.fillRect(p1, yA, vh * 0.7, yB - yA); x.fillRect(p0 - vh * 0.35, yA, vh * 0.35, yB - yA);
      // λωρίδες
      const r0 = Math.max(0, G.X(-RUN - 9)), r1 = Math.min(W, G.X(PIT0));
      if (r1 > r0) for (let i = 0; i <= G.n; i++) { x.fillStyle = 'rgba(255,255,255,.88)'; x.fillRect(r0, yA + i * G.lh - vh * 0.16, r1 - r0, vh * 0.32); }
      for (let i = 1; i < G.n; i++) { x.fillStyle = 'rgba(120,75,25,.35)'; x.fillRect(p0, yA + i * G.lh, p1 - p0, vh * 0.25); }
      this.marks(G, yA, yB);
      this.parts.forEach((p, i) => this.lane(G, p, i));
      this.parts.forEach((p, i) => this.athlete(G, p, i));
      this.parts.forEach((p, i) => this.overlay(G, p, i));
      this.hud(G);
      if ((this.phase === 'count' && this.time >= this.countT) || (this.phase === 'go' && this.time - this.goT < 0.7)) this.drawCount(this.countT, 'ΤΡΕΞΕ!');
    }

    stadium(G) {
      const x = this.ctx, { W, H, vh } = G, im = img.stadium;
      x.fillStyle = '#0d2a5c'; x.fillRect(0, 0, W, G.top);
      const h = H * 0.6, w = h * 16 / 9, y = G.top - h, off = this.cam * G.ppm * 0.3 + w * 40;
      const k0 = Math.floor(off / w), sx = -(off - k0 * w);
      if (ok(im)) {
        x.drawImage(im, 0, 0, 60, 60, 0, 0, W, Math.max(1, y + 2));
        for (let k = k0, X = sx; X < W; k++, X += w) { // κάθε δεύτερο καθρέφτης, για να ενώνει
          if (k & 1) { x.save(); x.translate(X + w, y); x.scale(-1, 1); x.drawImage(im, 0, 0, w + 1, h); x.restore(); } else x.drawImage(im, X, y, w + 1, h);
        }
      }
      for (const f of this.flash) {
        const X = (((f.x * W * 1.4 - off) % (W * 1.2)) + W * 1.2) % (W * 1.2), Y = y + h * (0.29 + f.y * 0.58), a = 1 - (this.time - f.t) / 0.3, r = vh * 2.6 * f.r;
        const g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.25, `rgba(225,238,255,${a * 0.6})`); g.addColorStop(1, 'rgba(200,220,255,0)');
        x.fillStyle = g; x.fillRect(X - r, Y - r, r * 2, r * 2);
      }
      // ο μπλε τοίχος με τις επιγραφές
      const wy = G.top - vh * 5.4, st = vh * 78, b = -(((this.cam * G.ppm * 0.6) % st) + st) % st;
      x.fillStyle = '#0c2f73'; x.fillRect(0, wy, W, vh * 5.4); x.fillStyle = 'rgba(255,255,255,.85)'; x.fillRect(0, wy, W, vh * 0.25);
      x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, G.top - vh * 0.5, W, vh * 0.5);
      for (let X = b; X < W + st; X += st) {
        this.text('Lydi Show TV Games', X + vh * 18, wy + vh * 2.8, vh * 2.9, '#fff', { stroke: false, fam: 'Comfortaa', w: 700 });
        this.text('Άλμα εις μήκος', X + vh * 57, wy + vh * 2.8, vh * 2.9, '#ffc93d', { stroke: false, fam: 'Comfortaa', w: 700 });
      }
    }

    // σανίδα, μέτρα, γραμμές πρώτου και ρεκόρ
    marks(G, yA, yB) {
      const x = this.ctx, { vh } = G, hh = yB - yA, b0 = G.X(-0.28), b1 = G.X(0), b2 = G.X(FOUL);
      for (let m = -RUN; m < 0; m += 10) { const X = G.X(m); x.fillStyle = 'rgba(255,255,255,.6)'; x.fillRect(X - vh * 0.15, yA, vh * 0.3, hh); this.text(m === -RUN ? 'Αφετηρία' : `${-m} μ.`, X, yB + vh * 2.2, vh * 2.2, '#fff', { sw: vh * 0.45 }); }
      x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(b0 - vh * 0.3, yA, b2 - b0 + vh * 0.6, hh);
      x.fillStyle = '#fbfbf7'; x.fillRect(b0, yA, b1 - b0, hh);
      x.fillStyle = '#27c15a'; x.fillRect(b1, yA, b2 - b1, hh);
      const hot = this.phase === 'go' && this.parts.some((p) => p.st === 'run' && p.near);
      if (hot) { const a = 0.45 + 0.35 * Math.sin(this.time * 14); x.fillStyle = `rgba(255,255,255,${a})`; x.fillRect(b0 - vh * 0.6, yA - vh * 0.6, b1 - b0 + vh * 0.6, hh + vh * 1.2); }
      this.text('Σανίδα', b1, yB + vh * 2.2, vh * 2.2, '#fff', { sw: vh * 0.45 });
      for (let m = 1; m <= 10; m++) {
        const X = G.X(m); x.fillStyle = '#4a3a22'; x.fillRect(X - vh * 0.12, yB, vh * 0.24, vh * 0.9);
        if (m > 1) this.text(String(m), X, yB + vh * 2.2, vh * 2.2, '#fff', { sw: vh * 0.45 });
      }
      const line = (m, c, t) => { const X = G.X(m); x.save(); x.strokeStyle = c; x.lineWidth = vh * 0.35; x.setLineDash([vh * 1.3, vh * 0.8]); x.beginPath(); x.moveTo(X, yA - vh * 0.6); x.lineTo(X, yB + vh * 0.8); x.stroke(); x.restore(); this.text(t, X, yA - vh * 2, vh * 1.9, c, { sw: vh * 0.45 }); };
      const best = this.rankList()[0];
      if (this.rec && G.X(this.rec.d) < G.W + vh * 20) line(this.rec.d, '#ff7b6e', 'Ρεκόρ');
      if (best && best.best != null && (!this.rec || Math.abs(this.rec.d - best.best) > 0.7)) line(best.best, '#ffe27a', 'Πρώτος');
      else if (best && best.best != null && best.best < this.rec.d) { const X = G.X(best.best); x.fillStyle = '#ffe27a'; x.fillRect(X - vh * 0.15, yA, vh * 0.3, hh); }
    }

    // σημάδι στην άμμο και μετροταινία
    lane(G, p, i) {
      if (p.st !== 'done' || p.land == null || p.land < PIT0) return;
      const x = this.ctx, { vh } = G, y = G.lane(i), X = G.X(p.land), t = this.time - p.doneT;
      for (const [dx, w, h, c] of [[0.45, 0.62, 0.17, 'rgba(110,70,25,.55)'], [0.42, 0.5, 0.12, 'rgba(80,48,14,.45)']]) { x.fillStyle = c; x.beginPath(); x.ellipse(X - dx * G.ppm, y, w * G.ppm, h * G.ppm, 0, 0, 7); x.fill(); }
      x.strokeStyle = 'rgba(255,240,205,.7)'; x.lineWidth = vh * 0.3; x.beginPath(); x.ellipse(X - 0.45 * G.ppm, y, 0.66 * G.ppm, 0.19 * G.ppm, 0, 0.3, 2.9); x.stroke();
      if (p.foul || t < 0.25) return;
      const k = Math.min(1, (t - 0.25) / 0.8), e = 1 - (1 - k) * (1 - k), ty = y + G.lh * 0.2;
      x.strokeStyle = '#1c1a2b'; x.lineWidth = vh * 0.85; x.beginPath(); x.moveTo(G.X(0), ty); x.lineTo(G.X(p.land * e), ty); x.stroke();
      x.strokeStyle = p.color.hex; x.lineWidth = vh * 0.5; x.stroke();
      x.fillStyle = '#fff'; x.fillRect(G.X(p.land * e) - vh * 0.2, ty - vh * 0.9, vh * 0.4, vh * 1.8);
    }

    athlete(G, p, i) {
      const x = this.ctx, im = img['ath-' + p.art], a = ART.a[p.art], h = this.hip(p), ppm = G.ppm * G.sc(i), s = (TALL / ART.body) * ppm, X = G.X(h.m), y = G.lane(i);
      p.sx = X; p.sy = y - h.y * ppm;
      if (X < -a.w * s || X > G.W + a.w * s) return;
      const lift = h.pose === 4 ? 0 : Math.max(0, h.y - a.feet * (TALL / ART.body));
      x.fillStyle = `rgba(0,0,0,${0.38 / (1 + lift)})`; x.beginPath(); x.ellipse(X + (h.pose === 4 ? s * 20 : 0), y, s * (h.pose === 4 ? 105 : 62) / (1 + lift * 0.4), s * 11, 0, 0, 7); x.fill();
      const f = h.pose < 0 ? 6 + Math.floor(((p.run / CYCLE) % 1) * ART.run) : h.pose;
      if (ok(im)) {
        x.save(); x.translate(X, p.sy); if (h.tilt) x.rotate(h.tilt);
        x.drawImage(im, (f % 6) * a.w, ((f / 6) | 0) * a.h, a.w, a.h, -a.x * s, -a.y * s, a.w * s, a.h * s);
        x.restore();
      }
      for (const q of this.sand) if (q.lane === i) { x.globalAlpha = Math.min(1, q.life * 2.5); x.fillStyle = q.t; x.beginPath(); x.arc(G.X(q.m), y + q.z * ppm * SQ - q.y * ppm * 0.42, q.r * ppm, 0, 7); x.fill(); }
      x.globalAlpha = 1;
    }

    // ονόματα, γωνία, δακτύλιος για τα πόδια, απόσταση
    overlay(G, p, i) {
      const x = this.ctx, { vh, W } = G, c = p.color.hex, X = p.sx, top = p.sy - TALL * 0.5 * G.ppm * G.sc(i);
      if (X < 0) { this.text(`◀ ${p.name}`, vh * 1.5, G.lane(i) - vh * 2, vh * 2.3, c, { align: 'left', sw: vh * 0.5 }); return; }
      if (p.st === 'plant') {
        const t = this.time - p.plantT, d = angleAt(t), r = vh * 11, cx = X + vh * 5, cy = p.sy + vh * 4, rad = (q) => (-q * Math.PI) / 180;
        x.lineCap = 'butt';
        x.strokeStyle = 'rgba(10,8,25,.72)'; x.lineWidth = vh * 3.4; x.beginPath(); x.arc(cx, cy, r, rad(74), rad(6)); x.stroke();
        x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = vh * 1.7; x.beginPath(); x.arc(cx, cy, r, rad(70), rad(10)); x.stroke();
        x.strokeStyle = '#35d76b'; x.beginPath(); x.arc(cx, cy, r, rad(50), rad(40)); x.stroke();
        x.strokeStyle = U.INK; x.lineWidth = vh * 1.3; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(rad(d)) * r * 1.12, cy + Math.sin(rad(d)) * r * 1.12); x.stroke(); x.strokeStyle = c; x.lineWidth = vh * 0.75; x.stroke();
        this.text(`${Math.round(d)}°`, cx + r * 1.15 + vh * 1.5, cy - r * 0.35, vh * 3.4, d >= 40 && d <= 50 ? '#6df39a' : '#fff', { align: 'left' });
      }
      if (p.st === 'air') {
        const rem = p.flyDur - (this.time - p.flyT);
        if (!p.feetAt && rem < 0.95) {
          const r0 = vh * 4.2, r = r0 + Math.max(0, rem - FEET) * vh * 13, good = Math.abs(rem - FEET) < 0.1, cy = p.sy;
          x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = vh * 0.55; x.beginPath(); x.arc(X, cy, r0, 0, 7); x.stroke();
          x.strokeStyle = good ? '#35d76b' : c; x.lineWidth = vh * (good ? 1.3 : 0.8); x.beginPath(); x.arc(X, cy, r, 0, 7); x.stroke();
        }
      }
      if (p.tag && this.time - p.tagT < 1) { x.globalAlpha = Math.min(1, (1 - (this.time - p.tagT)) * 3); this.text(p.tag, X, top - vh * 3.4 - (this.time - p.tagT) * vh * 3, vh * 3, '#6df39a'); x.globalAlpha = 1; }
      if (p.st === 'done') {
        const t = this.time - p.doneT; if (this.phase === 'count') return;
        const Y = Math.max(G.lane(i) - vh * 1.4, 0), LX = p.land != null && p.land > PIT0 ? (this.phase === 'show' && this.top === p ? Math.max(G.X(p.land) + vh * 1.6, X + G.ppm * 0.55) : G.X(p.land) + vh * 1.6) : X + vh * 5;
        if (p.foul) this.text('Άκυρο', Math.min(W - vh * 14, LX), Y, vh * 3.4, '#ff8a7a', { align: 'left' });
        else if (t > 0.25) { const k = Math.min(1, (t - 0.25) / 0.8), e = 1 - (1 - k) * (1 - k), s = k === 1 ? 1 + 0.25 * Math.max(0, 1 - (t - 1.05) * 5) : 1; this.text(num(Math.floor(p.land * e * 100) / 100), LX, Y, vh * 4 * s, k === 1 ? '#fff' : '#ffe8a8', { align: 'left' }); }
        return;
      }
      if (p.st !== 'plant') this.text(p.name, X, top - vh * 1.4, vh * 2.4, c, { sw: vh * 0.55 });
    }

    hud(G) {
      const x = this.ctx, { W, H, vh } = G;
      // πάνω αριστερά: προσπάθεια και ρεκόρ · πάνω δεξιά: άνεμος
      const pill = (X, w, h) => { U.rr(x, X, vh * 9.6, w, h, vh * 1.6); x.fillStyle = 'rgba(8,16,44,.82)'; x.fill(); };
      pill(vh * 3, vh * 30, vh * 10);
      this.text(`Προσπάθεια ${Math.min(this.round, TRIES)} από ${TRIES}`, vh * 5, vh * 12.7, vh * 2.7, '#fff', { align: 'left', stroke: false });
      let r = this.rec ? `Ρεκόρ: ${num(this.rec.d)} ${this.rec.n}` : 'Χωρίς ρεκόρ ακόμα';
      x.font = this.font(vh * 2.2, 600); while (x.measureText(r).width > vh * 26 && r.length > 9) r = r.slice(0, -2) + '…';
      this.text(r, vh * 5, vh * 16.6, vh * 2.2, '#ffb3a8', { align: 'left', stroke: false, w: 600 });
      const wx = W - vh * 29; pill(wx, vh * 26, vh * 10);
      this.text('Άνεμος', wx + vh * 2, vh * 12.7, vh * 2.2, '#c9d6f5', { align: 'left', stroke: false, w: 600 });
      this.text(`${windTxt(this.wind)} μ/δ`, wx + vh * 2, vh * 16.4, vh * 2.7, this.wind >= 0 ? '#6df39a' : '#ff9d90', { align: 'left', stroke: false });
      const fx = wx + vh * 18.6, l = vh * (2.4 + Math.abs(this.wind) * 1.6), dir = this.wind < 0 ? -1 : 1, wob = (j) => Math.sin(this.time * 7 - j * 1.4) * vh * 0.35;
      x.strokeStyle = '#dfe7fa'; x.lineWidth = vh * 0.45; x.lineCap = 'round'; x.beginPath(); x.moveTo(fx, vh * 18); x.lineTo(fx, vh * 11.6); x.stroke(); // ανεμούριο
      x.fillStyle = '#ff7a3d'; x.beginPath(); x.moveTo(fx, vh * 11.6); x.quadraticCurveTo(fx + dir * l * 0.5, vh * 11.6 + wob(1), fx + dir * l, vh * 12.3 + wob(2)); x.lineTo(fx + dir * l, vh * 13.6 + wob(2)); x.quadraticCurveTo(fx + dir * l * 0.5, vh * 14.6 + wob(1), fx, vh * 14.8); x.fill();
      // κάρτες
      const n = this.parts.length, cw = Math.min((W - vh * 6) / n - vh * 2, vh * 42), ch = vh * 11, gap = vh * 2, Y = H - ch - vh * 1.4;
      let X = (W - (n * cw + (n - 1) * gap)) / 2;
      const order = this.rankList();
      for (const p of this.parts) {
        const c = p.color.hex;
        U.rr(x, X, Y, cw, ch, vh * 1.8); x.fillStyle = 'rgba(8,16,44,.9)'; x.fill();
        if (p.hi) { x.lineWidth = vh * 0.4; x.strokeStyle = c; x.stroke(); }
        const pl = n > 1 && p.best != null ? `${order.indexOf(p) + 1}. ` : '';
        x.font = this.font(vh * 2.7);
        let nm = pl + p.name + (p.p && !p.p.connected ? ' (εκτός)' : '');
        while (x.measureText(nm).width > cw * 0.58 && nm.length > 2) nm = nm.slice(0, -2) + '…';
        this.text(nm, X + vh * 2, Y + vh * 2.9, vh * 2.7, c, { align: 'left', stroke: false });
        this.text(p.best != null ? num(p.best) : '–', X + cw - vh * 2, Y + vh * 2.9, vh * 3.1, '#fff', { align: 'right', stroke: false });
        for (let k = 0; k < TRIES; k++) {
          const d = p.tries[k];
          this.text(d === undefined ? '–' : d == null ? 'Άκυρο' : num(d), X + vh * 2 + ((cw - vh * 4) * (k + 0.5)) / TRIES, Y + vh * 6.4, vh * 2.1, d === undefined ? 'rgba(255,255,255,.4)' : d == null ? '#ff9d90' : d === p.best ? '#ffe27a' : '#c9d6f5', { stroke: false, w: 700 });
        }
        // ταχύτητα
        const bw = cw - vh * 4, v = U.clamp((p.st === 'done' ? 0 : p.v) / 9, 0, 1);
        U.rr(x, X + vh * 2, Y + vh * 8.6, bw, vh * 1.1, vh * 0.55); x.fillStyle = 'rgba(255,255,255,.16)'; x.fill();
        if (v > 0.03) { U.rr(x, X + vh * 2, Y + vh * 8.6, Math.max(vh * 1.1, bw * v), vh * 1.1, vh * 0.55); x.fillStyle = v > 0.82 ? '#6df39a' : c; x.fill(); }
        X += cw + gap;
      }
    }
  }

  Mini.games.longjump = LongJumpGame;
})();
