// «Σπάσε φούσκες»: όλοι στην ίδια αρένα. Λωρίδα στο κινητό για κίνηση (ή μοχλός στα παλιά κινητά), ένα κουμπί για το όπλο.
// Κάθε φούσκα που χτυπιέται σπάει σε δύο μικρότερες· οι πιο μικρές σκάνε. Όσο μικρότερη, τόσο περισσότεροι πόντοι.
// 5 επίπεδα σε 3 μέρη, πλατφόρμες, δωράκια (διπλό βέλος, αλυσίδα, ασπίδα, πάγωμα), σερί ×2/×3 και γιγάντια φούσκα στο τέλος.
(function () {
  'use strict';
  const { Base, U } = Mini;
  const AW = 20, AH = 9;                        // διαστάσεις αρένας (μονάδες κόσμου, y προς τα πάνω)
  const G = 11;                                 // βαρύτητα
  const BOSS = 5;
  const RAD = [0, 0.38, 0.64, 1.0, 1.42, 1.95]; // ακτίνα ανά μέγεθος (5 = γιγάντια)
  const HOP = [0, 2.9, 4.1, 5.3, 6.4, 6.3];     // ύψος αναπήδησης (κέντρο) ανά μέγεθος
  const PTS = [0, 5, 3, 2, 1, 1];               // πόντοι ανά μέγεθος (5 = κάθε χτύπημα στη γιγάντια)
  const HUES = [null, '#ffc93a', '#2fd48c', '#ff9040', '#ff5a8c', '#9a6bff'];
  const VX = 2.3, SHOT_V = 17, SPEED = 7.6, PW = 0.64, PH = 1.5, GUN = 0.26;
  const STUN = 2.4, SAFE = 1.5, HIT_LOSS = 3, MASH = 0.17;
  const HOLD = 2.2, WEAPON_T = 16, FREEZE = 4, BOSS_END = 10;
  // sizes: φούσκες στην αρχή · plats: [x, y (κάτω πλευρά), πλάτος] · v: ταχύτητα φουσκών
  const LEVELS = [
    { place: 'island', name: 'Νησί', time: 40, v: 1, sizes: [3, 3], plats: [] },
    { place: 'island', name: 'Νησί', time: 45, v: 1, sizes: [4, 2], plats: [[7.5, 4.9, 5]] },
    { place: 'temple', name: 'Αρχαίος ναός', time: 45, v: 1.12, sizes: [3, 3, 2], plats: [[2.6, 4.9, 4], [13.4, 4.9, 4]] },
    { place: 'temple', name: 'Αρχαίος ναός', time: 50, v: 1.15, sizes: [4, 3], plats: [[0, 4.8, 3.4], [8, 5.6, 4], [16.6, 4.8, 3.4]] },
    { place: 'fair', name: 'Νυχτερινό πανηγύρι', time: 65, v: 1, sizes: [BOSS], plats: [] },
  ];
  const PLAT_H = 0.42;
  const GIFTS = {
    double: { name: 'Διπλό βέλος!', c: '#ff8f2b' },
    chain: { name: 'Αλυσίδα!', c: '#9fb4d8' },
    shield: { name: 'Ασπίδα!', c: '#35c8ff' },
    freeze: { name: 'Πάγωσαν όλες!', c: '#a8ecff' },
  };
  // χρώματα της αρένας ανά μέρος: πλάκα πάνω, πρόσοψη, γραμμή, δοκάρι
  const THEMES = {
    island: { top: '#fffaf0', face: '#e9dcc3', line: '#c4b18d', trim: '#1f6fd6', beam: '#f7f1e4', beam2: '#d8cab0' },
    temple: { top: '#ffeeda', face: '#dcbfa8', line: '#a98570', trim: '#a8433a', beam: '#f4dcc6', beam2: '#c39c86' },
    fair: { top: '#c98a52', face: '#8a5531', line: '#5b3419', trim: '#ffc93d', beam: '#a86a3c', beam2: '#6f4223' },
  };
  const PIC = {};
  const pic = (id) => {
    if (!PIC[id]) { PIC[id] = new Image(); PIC[id].src = `img/bubbles/${id}.webp`; }
    return PIC[id];
  };
  const seen = (img) => img.complete && img.naturalWidth > 0;
  // φωτορεαλιστικοί χαρακτήρες (art/gen/bub): ένας για κάθε χρώμα παίκτη, καρέ: 0 στέκεται, 1 ζαλισμένος, 2 πανηγυρίζει, 3.. τρέξιμο
  const ART = window.BUB_ART, HEROES = ['red', 'blue', 'purple', 'yellow'], FISH_T = 1.7;
  const PICS = ['film-1', 'film-2', 'film-3', 'film-4', 'film-5', 'gloss', 'ice', 'puffer', 'puffer-mad', 'gift', ...HEROES.map((h) => 'hero-' + h)];
  const heroOf = (p) => HEROES[Math.max(0, TVP.COLORS.findIndex((c) => c.hex === p.color.hex))];
  const R = (b) => (b.s === BOSS ? RAD[BOSS] - 0.5 * (1 - b.hp / b.max) : RAD[b.s]);
  const mulOf = (n) => (n >= 6 ? 3 : n >= 3 ? 2 : 1);

  class BubbleGame extends Base {
    constructor(c, h) { super(c, h); this.WIN = 0; }

    setup() {
      [...Object.keys(THEMES), ...PICS].forEach(pic);
      this.parts.forEach((p, i) => Object.assign(p, { pops: 0, hits: 0, best: 0, streak: 0, x: 0, face: 1, jx: 0, jy: 0, tx: null, strip: false, hero: heroOf(p), look: i % 4 }));
      this.level = 0;
      this.nextLevel();
    }

    nextLevel() {
      this.level++;
      const n = this.parts.length, L = (this.L = LEVELS[this.level - 1]);
      this.plats = L.plats.map(([x, y, w]) => ({ x, y, w, h: PLAT_H }));
      this.bubbles = []; this.drops = []; this.rings = []; this.floats = []; this.gifts = [];
      this.levelT = 0; this.freezeT = 0; this.shake = 0; this.fish = null; this.popN = 0; this.lastTick = 99;
      const sizes = [...L.sizes];
      if (n >= 3 && this.level < LEVELS.length) sizes.push(3);
      if (n >= 4 && this.level === 1) sizes.push(2);
      sizes.forEach((s, i) => {
        const k = s === BOSS ? 0.24 : (i + 1) / (sizes.length + 1), low = this.plats.length ? 0.3 : 1.9; // χωρίς πλατφόρμες ξεκινούν κάτω από τον τίτλο
        const b = this.bubble(AW * k, AH - RAD[s] - low - (i % 2) * 0.5, s, i % 2 ? -1 : 1, 0);
        if (s === BOSS) b.hp = b.max = 8 + 3 * n;
        this.bubbles.push(b);
      });
      this.parts.forEach((p, i) => Object.assign(p, {
        x: (AW * (i + 1)) / (n + 1), tx: null, jx: 0, shots: [], stunT: 0, safeT: 0, status: '', hi: false, botT: 0, walk: 0, wantT: 0,
        gun: 'arrow', gunT: 0, shield: false, kick: 0, ready: true,
      }));
      this.phase = 'count'; this.scene = null;
      this.banner(this.level === 1 ? 'Σπάσε όλες τις φούσκες!' : L.sizes[0] === BOSS ? 'Η γιγάντια φούσκα!' : `Επίπεδο ${this.level}: ${L.name}`, '#fff');
      this.countdown(() => { this.phase = 'go'; this.changed(); });
      this.changed();
    }

    bubble(x, y, s, dir, vy) { return { x, y, s, vx: dir * VX * this.L.v * (s === BOSS ? 0.85 : 1), vy, born: this.time, sq: 0, hurt: 0, a: U.rand(0, 6.28), spin: dir * U.rand(0.35, 0.6) }; }

    // ---------- χειρισμός ----------
    input(part, msg) {
      if (!part) return;
      if (msg.type === 'joy') {
        if (typeof msg.tx === 'number' && isFinite(msg.tx)) { // λωρίδα: πού θέλει να πάει (0..1)
          part.strip = true; part.jx = 0;
          part.tx = PW / 2 + U.clamp(msg.tx, 0, 1) * (AW - PW);
        } else { part.jx = U.clamp(+msg.x || 0, -1, 1); part.tx = null; }
      } else if (msg.type === 'dash') this.press(part);
    }

    press(p) {
      if (this.phase !== 'go') return;
      if (p.stunT > 0) { p.stunT = Math.max(0.01, p.stunT - MASH); return; } // πατάς γρήγορα → συνέρχεσαι νωρίτερα
      if (!this.fire(p)) p.wantT = 0.22; // λίγο νωρίς: το κρατάμε για μια στιγμή
    }

    top(x) { // μέχρι πού φτάνει το βέλος σε αυτή τη θέση
      return this.plats.reduce((t, q) => (x > q.x && x < q.x + q.w ? Math.min(t, q.y) : t), AH);
    }
    gunX(p) { return U.clamp(p.x + p.face * GUN, 0.1, AW - 0.1); }

    fire(p) {
      if (this.phase !== 'go' || p.stunT > 0 || p.shots.length >= (p.gun === 'double' ? 2 : 1)) return false;
      if (p.shots.some((q) => q.tip < 2.2)) return false;
      const x = this.gunX(p);
      p.shots.push({ x, tip: PH, top: this.top(x), kind: p.gun, held: 0 });
      p.kick = 1; p.wantT = 0;
      this.sfx('throw'); this.ready(p);
      return true;
    }

    // λέει στο κινητό αν το όπλο είναι έτοιμο (μόνο σε κινητά με τη λωρίδα)
    ready(p) {
      const r = p.shots.length < (p.gun === 'double' ? 2 : 1);
      if (r === p.ready) return;
      p.ready = r;
      if (p.strip) this.sendTo(p, { type: 'bub', ready: r });
    }

    bot(p, dt) {
      p.botT -= dt;
      if (p.botT > 0) return;
      p.botT = 0.1;
      if (p.stunT > 0) { if (Math.random() < 0.35) this.press(p); return; }
      if (!this.bubbles.length) { p.jx = 0; return; }
      // κοντινή απειλή; απομακρύνσου
      const danger = !this.freezeT && this.bubbles.find((b) => Math.abs(b.x - p.x) < R(b) + 1.2 && b.y - R(b) < 2.4 && b.vy < 0);
      if (danger) { p.jx = danger.x > p.x ? -1 : 1; if (p.x < 1 || p.x > AW - 1) p.jx = -p.jx; return; }
      const gift = this.gifts.find((g) => Math.abs(g.x - p.x) < 4);
      if (gift) { p.jx = U.clamp((gift.x - p.x) * 2, -0.9, 0.9); return; }
      // αλλιώς στήσου κάτω από την πιο κοντινή φούσκα που δεν την κρύβει πλατφόρμα
      const seen = this.bubbles.filter((b) => b.y - R(b) < this.top(b.x)), free = seen.filter((b) => !this.parts.some((q) => q !== p && Math.abs(q.x - b.x) < 1)), list = free.length ? free : seen.length ? seen : this.bubbles;
      const t = list.reduce((a, b) => (Math.abs(a.x - p.x) < Math.abs(b.x - p.x) ? a : b));
      const near = this.parts.find((q) => q !== p && Math.abs(q.x - p.x) < 0.8), side = near ? (p.x >= near.x ? 0.5 : -0.5) * Math.min(1, R(t)) : 0;
      const d = side + U.clamp(t.x + (this.freezeT ? 0 : t.vx * 0.35), 0.5, AW - 0.5) - this.gunX(p);
      p.jx = Math.abs(d) < 0.25 ? 0 : U.clamp(d * 1.5, -0.8, 0.8);
      if (Math.abs(d) < R(t) * 0.8 && this.time > (p.botFire || 0) && Math.random() < 0.4) { p.botFire = this.time + U.rand(0.8, 1.5); this.fire(p); }
    }

    // ---------- κανόνες ----------
    splash(b, n) { // η μεμβράνη τινάζεται σε λεπτά σταγονίδια
      const r = R(b), c = HUES[b.s];
      this.rings.push({ x: b.x, y: b.y, r, c, s: b.s, a: b.a || 0, t: 0 });
      for (let i = 0; i < n * 1.5 && this.drops.length < 170; i++) {
        const a = U.rand(0, 6.28), v = U.rand(1.2, 5.5), k = U.rand(0.8, 1.02);
        this.drops.push({ x: b.x + Math.cos(a) * r * k, y: b.y + Math.sin(a) * r * k, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 0.8, r: U.rand(0.012, 0.045), c: Math.random() < 0.55 ? '#ffffff' : c, t: 0, life: U.rand(0.35, 0.8) });
      }
    }

    gain(p, pts, x, y, flat) { // flat: χωρίς πολλαπλασιαστή (το τελειωτικό χτύπημα στη γιγάντια)
      p.streak++; p.best = Math.max(p.best, p.streak);
      const m = mulOf(p.streak), got = flat ? pts : pts * m;
      p.score += got;
      this.floats.push({ x, y, t: 0, text: `+${got}`, c: p.color.hex });
      if (m > mulOf(p.streak - 1)) { this.sfx('star'); this.floats.push({ x: p.x, y: PH + 1, t: -0.1, text: `Σερί ×${m}!`, c: '#ffe27a', big: 1 }); }
      return got;
    }
    lose(p) { if (p.streak >= 3) this.floats.push({ x: p.x, y: PH + 1.7, t: 0, text: 'Τέλος το σερί', c: '#fff', small: 1 }); if (p.streak) { p.streak = 0; this.changed(); } }

    pop(b, p) {
      if (b.s === BOSS) return this.hitBoss(b, p);
      this.bubbles.splice(this.bubbles.indexOf(b), 1);
      p.pops++; this.popN++;
      const got = this.gain(p, PTS[b.s], b.x, b.y);
      this.splash(b, 8 + b.s * 5);
      if (b.s > 1) {
        for (const sd of [-1, 1]) this.bubbles.push(this.bubble(b.x + sd * RAD[b.s - 1] * 0.6, Math.max(RAD[b.s - 1] + 0.05, b.y), b.s - 1, sd, 4.6));
        this.shake = Math.max(this.shake, b.s * 0.05);
      }
      this.sfx('bub' + Math.min(3, b.s));
      this.gift(b);
      this.fx(p, `+${got}`, [35]);
      this.changed();
    }

    hitBoss(b, p) {
      b.hp--; b.hurt = 1; b.sq = 1; this.shake = 0.18;
      const last = b.hp <= 0, got = this.gain(p, last ? BOSS_END : PTS[BOSS], b.x, b.y - R(b) * 0.4, last);
      this.splash(b, last ? 60 : 10);
      this.fx(p, last ? `Την έσκασες! +${got}` : `+${got}`, last ? [80, 40, 160] : [35], last);
      if (last) {
        p.pops++;
        this.bubbles.splice(this.bubbles.indexOf(b), 1);
        for (let i = 0; i < 4; i++) this.bubbles.push(this.bubble(b.x + (i - 1.5) * 0.7, Math.max(1, b.y), i % 3 ? 2 : 1, i < 2 ? -1 : 1, 4 + i * 0.5));
        this.fish = { x: b.x, y: b.y, t: 0, d: Math.sign(b.vx) || 1 };
        this.sfx('boom'); this.banner(`${p.name} έσκασε τη γιγάντια!`, p.color.hex);
      } else {
        this.sfx('bub3');
        b.vx = Math.sign(b.vx) * (Math.abs(b.vx) + 0.05);
        if (b.hp % 3 === 0 && this.bubbles.length < 12) for (const sd of [-1, 1]) this.bubbles.push(this.bubble(b.x + sd * R(b) * 0.7, Math.max(0.8, b.y), b.hp % 2 ? 1 : 2, sd, 4));
        if (b.hp % 5 === 0) this.gift(b, true);
      }
      this.changed();
    }

    gift(b, sure) {
      if (this.gifts.length >= 2 || (!sure && this.popN !== 3 && Math.random() > 0.17)) return;
      const kind = U.pick(['double', 'chain', 'shield', 'freeze', 'double', 'chain']);
      this.gifts.push({ kind, x: U.clamp(b.x, 0.7, AW - 0.7), y: b.y, t: 0, land: 0 });
    }

    take(g, p) {
      const k = GIFTS[g.kind];
      if (g.kind === 'shield') p.shield = true;
      else if (g.kind === 'freeze') this.freezeT = FREEZE;
      else { p.gun = g.kind; p.gunT = WEAPON_T; this.ready(p); }
      this.floats.push({ x: p.x, y: PH + 1, t: 0, text: k.name, c: k.c, big: 1 });
      this.sfx('pwr'); this.fx(p, k.name, [30, 30, 60]); this.changed();
    }

    hurt(p) {
      p.hits++; p.shots = []; this.ready(p);
      if (p.shield) {
        p.shield = false; p.safeT = SAFE;
        this.floats.push({ x: p.x, y: PH + 0.8, t: 0, text: 'Σε έσωσε η ασπίδα!', c: GIFTS.shield.c });
        this.sfx('bump'); this.fx(p, 'Σε έσωσε η ασπίδα!', [60]);
        p.hits--; return this.changed();
      }
      this.lose(p);
      p.stunT = STUN; p.wantT = 0;
      const loss = Math.min(HIT_LOSS, p.score); p.score -= loss;
      p.status = 'Ζαλίστηκε';
      if (loss) this.floats.push({ x: p.x, y: PH + 0.8, t: 0, text: `−${loss}`, c: '#ff6b78' });
      this.sfx('hurt'); this.shake = Math.max(this.shake, 0.12);
      this.fx(p, '', [180, 60, 180]);
      this.changed();
    }

    update(dt) {
      for (const f of this.floats) f.t += dt;
      this.floats = this.floats.filter((f) => f.t < 1.2);
      for (const q of this.rings) q.t += dt;
      this.rings = this.rings.filter((q) => q.t < 0.35);
      for (const q of this.drops) { q.t += dt; q.vy -= 14 * dt; q.x += q.vx * dt; q.y += q.vy * dt; }
      this.drops = this.drops.filter((q) => q.t < q.life && q.y > 0);
      this.shake = Math.max(0, this.shake - dt * 0.6);
      if (this.fish && (this.fish.t += dt) > FISH_T) this.fish = null;
      if (!(this.freezeT > 0)) for (const b of this.bubbles) b.a += b.spin * dt;
      for (const p of this.parts) { p.kick = Math.max(0, p.kick - dt * 6); if (this.phase !== 'go' && this.phase !== 'count') p.walk = 0; else this.walk(p, dt); }
      if (this.phase !== 'go') return;
      this.levelT += dt;
      const left = Math.ceil(this.L.time - this.levelT);
      if (left <= 5 && left > 0 && left < this.lastTick) { this.lastTick = left; this.sfx('tick'); }

      for (const p of this.parts) this.weapon(p, dt);
      if (this.freezeT > 0) this.freezeT = Math.max(0, this.freezeT - dt);
      else for (const b of this.bubbles) this.fly(b, dt);
      for (const b of this.bubbles) { b.sq = Math.max(0, b.sq - dt * 4); b.hurt = Math.max(0, b.hurt - dt * 5); }

      for (const p of this.parts) {
        for (const q of p.shots) {
          const hit = this.bubbles.find((b) => Math.abs(b.x - q.x) < R(b) && b.y - R(b) < q.tip);
          if (hit) { p.shots.splice(p.shots.indexOf(q), 1); this.ready(p); this.pop(hit, p); break; }
        }
        for (const g of this.gifts) if (p.stunT <= 0 && Math.abs(g.x - p.x) < 0.75 && g.y < PH + 0.2) { this.gifts.splice(this.gifts.indexOf(g), 1); this.take(g, p); break; }
        if (p.safeT > 0 || p.stunT > 0 || this.freezeT > 0) continue;
        const bad = this.bubbles.find((b) => Math.hypot(b.x - U.clamp(b.x, p.x - PW / 2, p.x + PW / 2), b.y - U.clamp(b.y, 0, PH)) < R(b) * 0.88);
        if (bad) this.hurt(p);
      }

      for (const g of this.gifts) { // πέφτουν με αλεξιπτωτάκι και μένουν λίγο στο έδαφος
        g.t += dt;
        if (g.y > 0.45) g.y = Math.max(0.45, g.y - 2.6 * dt); else g.land += dt;
      }
      this.gifts = this.gifts.filter((g) => g.land < 6);

      if (!this.bubbles.length) this.endLevel(true);
      else if (this.levelT >= this.L.time) this.endLevel(false);
    }

    walk(p, dt) {
      if (p.bot && this.phase === 'go') this.bot(p, dt);
      const x0 = p.x, max = SPEED * dt;
      if (!(p.stunT > 0)) p.x = U.clamp(p.x + (p.tx != null ? U.clamp(p.tx - p.x, -max, max) : p.jx * max), PW / 2, AW - PW / 2);
      const v = dt ? (p.x - x0) / max : 0;
      if (Math.abs(v) > 0.12) { p.face = Math.sign(v); p.walk += dt * Math.abs(v) * 13; } else p.walk = 0;
    }

    weapon(p, dt) {
      p.safeT = Math.max(0, p.safeT - dt);
      if (p.stunT > 0) { p.stunT -= dt; if (p.stunT <= 0) { p.stunT = 0; p.safeT = SAFE; p.status = ''; this.changed(); } }
      if (p.gunT > 0) { p.gunT -= dt; if (p.gunT <= 0) { p.gun = 'arrow'; this.ready(p); this.changed(); } }
      let missed = false;
      p.shots = p.shots.filter((q) => {
        if (q.tip < q.top) { q.tip = Math.min(q.top, q.tip + SHOT_V * dt); if (q.tip >= q.top && q.kind === 'chain') this.sfx('rim'); return true; }
        if (q.kind === 'chain' && (q.held += dt) < HOLD) return true; // η αλυσίδα μένει καρφωμένη
        missed = true; return false;
      });
      if (missed) { this.lose(p); this.ready(p); }
      if (p.wantT > 0) { p.wantT -= dt; this.fire(p); }
    }

    fly(b, dt) {
      const r = R(b), g = b.s === BOSS ? 8 : G;
      b.vy -= g * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < r) { b.x = r; b.vx = Math.abs(b.vx); }
      if (b.x > AW - r) { b.x = AW - r; b.vx = -Math.abs(b.vx); }
      if (b.y < r) {
        b.y = r; b.vy = Math.sqrt(2 * g * (HOP[b.s] - r)); b.sq = 1; this.sfx(b.s >= 4 ? 'bump' : 'bounce');
        if (b.s === BOSS) this.shake = Math.max(this.shake, 0.08);
      }
      if (b.y > AH - r) { b.y = AH - r; b.vy = -Math.abs(b.vy) * 0.5; }
      for (const q of this.plats) {
        const cx = U.clamp(b.x, q.x, q.x + q.w), cy = U.clamp(b.y, q.y, q.y + q.h), dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy);
        if (d >= r) continue;
        if (Math.abs(dy) >= Math.abs(dx) || !d) {
          if (dy > 0 || (!d && b.vy < 0)) { // πάνω στην πλατφόρμα: αναπηδά όσο χωρά ως το ταβάνι
            const y = q.y + q.h + Math.sqrt(Math.max(0, r * r - dx * dx));
            b.y = y; if (b.vy < 0) { b.vy = Math.sqrt(2 * g * U.clamp(HOP[b.s] - r, 0.6, Math.max(0.6, AH - r - y - 0.1))); b.sq = 1; }
          } else { b.y = q.y - Math.sqrt(Math.max(0, r * r - dx * dx)); b.vy = -Math.abs(b.vy) * 0.6; }
        } else { b.x = cx + (Math.sign(dx) * Math.sqrt(Math.max(0, r * r - dy * dy))); b.vx = Math.sign(dx) * Math.abs(b.vx); }
      }
    }

    endLevel(cleared) {
      this.phase = 'clear'; this.won = cleared;
      this.parts.forEach((p) => { p.shots = []; p.jx = 0; p.tx = null; p.stunT = 0; p.status = ''; });
      this.gifts = []; this.freezeT = 0;
      if (cleared) { this.sfx('finish'); this.banner(`Επίπεδο ${this.level} καθαρό!`, '#ffc93d'); }
      else { this.sfx('miss'); this.banner('Τέλος χρόνου!', '#ff8a8a'); this.bubbles.forEach((b) => this.splash({ ...b }, 8)); this.bubbles = []; }
      this.changed();
      if (this.level >= LEVELS.length) this.after(2.2, () => this.running && this.finish());
      else this.after(2.4, () => this.running && this.nextLevel());
    }

    finish() {
      this.phase = 'end';
      const rank = [...this.parts].sort((a, b) => b.score - a.score || b.pops - a.pops || a.hits - b.hits);
      const winner = rank[0];
      winner.hi = true;
      this.celebrate(winner.color.hex);
      this.sfx('win');
      this.changed();
      this.h.onOver && this.h.onOver({
        winner,
        stats: `${winner.score} πόντοι · ${winner.pops} φούσκες`,
        rank: rank.map((q) => ({ name: q.name, color: q.color, st: `${q.score} πόντοι · ${q.pops} φούσκες · σερί ${q.best}` })),
      });
    }

    // strip, move, w, mul, sh, mash, sp: τα διαβάζουν τα νέα κινητά· τα παλιά δείχνουν μοχλό και κουμπί όπως πριν
    ctrl(part) {
      const go = this.phase === 'go', stun = go && part.stunT > 0;
      const base = {
        mode: 'joy', btn: 'ΒΕΛΟΣ ⬆', cdMs: 300, strip: 1, move: go || this.phase === 'count', w: part.gun, sh: part.shield ? 1 : 0, mash: stun ? 1 : 0,
        streak: part.streak, mul: mulOf(part.streak), sp: [this.level, +((part.x - PW / 2) / (AW - PW)).toFixed(3)], scoreText: `Πόντοι: ${part.score}`,
      };
      if (stun) return { ...base, active: false, label: 'Ζαλίστηκες!', sub: 'Πάτα γρήγορα το κουμπί για να συνέλθεις' };
      if (go) return { ...base, active: true };
      return { ...base, active: false, label: this.phase === 'count' ? 'Ετοιμάσου!' : 'Μπράβο!', sub: 'Αριστερά κινείσαι, δεξιά ρίχνεις προς τα πάνω' };
    }

    // ---------- σχεδίαση ----------
    resize() { super.resize(); this.scene = null; }

    view() {
      const W = this.W, H = this.H, bot = H * 0.85;
      const s = Math.min(W / (AW + 0.9), (bot - H * 0.1) / AH);
      return { s, x0: (W - AW * s) / 2, y0: bot, w: AW * s, h: AH * s };
    }
    P(v, X, Y) { return { x: v.x0 + X * v.s, y: v.y0 - Y * v.s }; }

    layer(w, h, fn) { // βοηθητικός καμβάς στην ανάλυση της οθόνης
      const k = this.c.width / this.W, c = document.createElement('canvas');
      c.width = Math.ceil(w * k); c.height = Math.ceil(h * k);
      const x = c.getContext('2d'); x.scale(k, k); fn(x); return c;
    }

    // ό,τι δεν κινείται (τοπίο, δάπεδο, δοκάρια, πλατφόρμες) ζωγραφίζεται μία φορά ανά επίπεδο
    drawScene(v) {
      const img = pic(this.L.place), ok = img.complete && img.naturalWidth > 0;
      if (!this.scene || this.sceneOk !== ok) {
        this.sceneOk = ok;
        this.scene = this.layer(this.W, this.H, (x) => this.paintScene(x, v, ok ? img : null));
      }
      this.ctx.drawImage(this.scene, 0, 0, this.W, this.H);
    }

    paintScene(x, v, img) {
      const W = this.W, H = this.H, s = v.s, T = THEMES[this.L.place], lw = this.lw * 0.6, edge = U.shade(T.beam2, -0.45);
      if (img) {
        const k = Math.max(W / img.naturalWidth, H / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k;
        x.drawImage(img, (W - w) / 2, H - h, w, h);
      } else {
        const g = x.createLinearGradient(0, 0, 0, H), c = { island: ['#2f97ff', '#c9efff'], temple: ['#4a2a78', '#ffb287'], fair: ['#0a1238', '#2c3f86'] }[this.L.place];
        g.addColorStop(0, c[0]); g.addColorStop(1, c[1]); x.fillStyle = g; x.fillRect(0, 0, W, H);
      }
      const top = v.y0 - v.h, bw = s * 0.34;
      const beam = (X, Y, w, h, vert) => {
        const g = vert ? x.createLinearGradient(X, 0, X + w, 0) : x.createLinearGradient(0, Y, 0, Y + h);
        g.addColorStop(0, T.beam); g.addColorStop(1, T.beam2);
        x.fillStyle = g; x.strokeStyle = edge; x.lineWidth = lw; x.beginPath(); x.rect(X, Y, w, h); x.fill(); x.stroke();
      };
      beam(v.x0 - bw, top, bw, v.h, true); beam(v.x0 + v.w, top, bw, v.h, true);
      beam(v.x0 - bw * 1.5, top - bw, v.w + bw * 3, bw);
      x.fillStyle = T.trim; x.fillRect(v.x0 - bw * 1.5 + lw / 2, top - bw * 0.36, v.w + bw * 3 - lw, bw * 0.22);

      // δάπεδο: πλάκα και πρόσοψη
      const lip = s * 0.26, y = v.y0;
      const f = x.createLinearGradient(0, y, 0, H); f.addColorStop(0, T.face); f.addColorStop(1, U.shade(T.line, -0.25));
      x.fillStyle = f; x.fillRect(0, y, W, H - y);
      x.strokeStyle = U.rgba(T.line, 0.7); x.lineWidth = lw * 0.6;
      const row = (H - y - lip) / 3, step = s * 1.6;
      for (let r = 0; r < 3; r++) {
        const Y = y + lip + r * row; x.beginPath(); x.moveTo(0, Y + row); x.lineTo(W, Y + row); x.stroke();
        for (let X = (r % 2) * step * 0.5; X < W; X += step) { x.beginPath(); x.moveTo(X, Y); x.lineTo(X, Y + row); x.stroke(); }
      }
      x.fillStyle = T.top; x.fillRect(-lw, y, W + lw * 2, lip); x.strokeStyle = edge; x.lineWidth = lw; x.strokeRect(-lw, y, W + lw * 2, lip);
      x.fillStyle = 'rgba(28,26,43,.16)'; x.fillRect(0, y + lip + lw / 2, W, s * 0.12);

      for (const q of this.plats) {
        const a = this.P(v, q.x, q.y + q.h), w = q.w * s, h = q.h * s;
        x.fillStyle = 'rgba(28,26,43,.18)'; U.rr(x, a.x + s * 0.06, a.y + s * 0.12, w, h, s * 0.1); x.fill();
        const g = x.createLinearGradient(0, a.y, 0, a.y + h); g.addColorStop(0, T.beam); g.addColorStop(1, T.beam2);
        U.rr(x, a.x, a.y, w, h, s * 0.1); x.fillStyle = g; x.fill();
        x.fillStyle = T.trim; x.fillRect(a.x + lw, a.y + h * 0.62, w - lw * 2, h * 0.14);
        x.fillStyle = 'rgba(255,255,255,.55)'; x.fillRect(a.x + s * 0.12, a.y + h * 0.16, w - s * 0.24, h * 0.12);
        U.rr(x, a.x, a.y, w, h, s * 0.1); x.strokeStyle = edge; x.lineWidth = lw * 1.2; x.stroke();
      }
    }

    // σχεδιάζει μια στρωματική εικόνα κεντραρισμένη στο (0, 0)
    stamp(id, r, a) {
      const x = this.ctx, img = pic(id);
      if (!seen(img)) return false;
      if (a) { x.save(); x.rotate(a); x.drawImage(img, -r, -r, r * 2, r * 2); x.restore(); } else x.drawImage(img, -r, -r, r * 2, r * 2);
      return true;
    }

    // σαπουνόφουσκα: η μεμβράνη με τον ιριδισμό γυρίζει αργά, οι αντανακλάσεις μένουν στη θέση τους
    soap(s, r, a) {
      if (!this.stamp('film-' + s, r, a)) { const x = this.ctx; x.fillStyle = U.rgba(HUES[s], 0.45); x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill(); }
      this.stamp('gloss', r);
    }

    draw() {
      const x = this.ctx, v = this.view(), vh = this.vh;
      x.save();
      if (this.shake > 0) x.translate(Math.sin(this.time * 71) * this.shake * v.s * 0.35, Math.cos(this.time * 83) * this.shake * v.s * 0.35);
      this.drawScene(v);
      if (this.L.place === 'fair') this.drawBulbs(v);
      if (this.freezeT > 0) { x.fillStyle = `rgba(150,225,255,${0.2 * Math.min(1, this.freezeT * 2)})`; x.fillRect(v.x0, v.y0 - v.h, v.w, v.h); }
      for (const p of this.parts) for (const q of p.shots) this.drawShot(v, p, q);
      for (const p of this.parts) this.drawPlayer(v, p);
      this.drawNames(v);
      for (const g of this.gifts) this.drawGift(v, g);
      for (const b of this.bubbles) this.drawBubble(v, b);
      for (const q of this.rings) {
        const c = this.P(v, q.x, q.y), t = q.t / 0.35, k = 1 - q.t / 0.13;
        if (k > 0) { x.save(); x.translate(c.x, c.y); x.globalAlpha = k; this.stamp('film-' + q.s, q.r * v.s * (1.16 - k * 0.16), q.a); x.restore(); }
        x.strokeStyle = `rgba(255,255,255,${0.55 * (1 - t)})`; x.lineWidth = v.s * 0.035 * (1 - t) + 0.5;
        x.beginPath(); x.arc(c.x, c.y, q.r * v.s * (1 + t * 0.5), 0, 7); x.stroke();
      }
      x.lineCap = 'round';
      for (const q of this.drops) { // σταγονίδια με ουρά προς τα εκεί που έρχονται
        const c = this.P(v, q.x, q.y), k = 1 - q.t / q.life;
        x.globalAlpha = Math.min(1, k * 1.6) * 0.9; x.strokeStyle = q.c; x.lineWidth = Math.max(1, q.r * 2 * v.s);
        x.beginPath(); x.moveTo(c.x, c.y); x.lineTo(c.x - q.vx * v.s * 0.022, c.y + q.vy * v.s * 0.022); x.stroke();
      }
      x.globalAlpha = 1;
      if (this.fish) this.drawFish(v);
      for (const f of this.floats) {
        if (f.t < 0) continue;
        const c = this.P(v, U.clamp(f.x, 1.2, AW - 1.2), Math.min(AH - 0.4, f.y + f.t * 1.2)), z = vh * (f.big ? 4.2 : f.small ? 2.6 : 4) * Math.min(1, U.easeOutBack(f.t * 6));
        x.globalAlpha = Math.min(1, (1.2 - f.t) * 2.5);
        x.font = this.font(z); const hw = x.measureText(f.text).width / 2 + z * 0.3;
        this.text(f.text, U.clamp(c.x, hw, this.W - hw), c.y, z, f.c, { sw: z * 0.24 });
        x.globalAlpha = 1;
      }
      x.restore();
      this.drawTop(v);
      this.drawBoard();
      if (this.phase === 'count' || (this.phase === 'go' && this.time - this.countT < 3.7)) this.drawCount(this.countT, 'ΣΠΑΣ\' ΤΕΣ!');
    }

    drawBulbs(v) { // λαμπάκια στο δοκάρι του πανηγυριού
      const x = this.ctx, n = 21, y = v.y0 - v.h, cs = ['#ffd76a', '#ff7a9c', '#7fe3ff'];
      for (let i = 0; i < n; i++) {
        const X = v.x0 + (v.w * (i + 0.5)) / n, on = Math.sin(this.time * 3 + i * 2.1) > -0.4;
        if (on) { x.fillStyle = U.rgba(cs[i % 3], 0.28); x.beginPath(); x.arc(X, y + v.s * 0.14, v.s * 0.24, 0, 7); x.fill(); }
        x.fillStyle = on ? cs[i % 3] : U.shade(cs[i % 3], -0.55); x.beginPath(); x.arc(X, y + v.s * 0.14, v.s * 0.1, 0, 7); x.fill();
      }
    }

    drawBubble(v, b) {
      const x = this.ctx, s = v.s, r = R(b) * s, c = this.P(v, b.x, b.y), age = this.time - b.born, ice = this.freezeT > 0;
      const sh = this.P(v, b.x, 0), k = Math.max(0.25, 1 - b.y / AH);
      x.fillStyle = U.rgba(HUES[b.s], 0.3 * k); x.beginPath(); x.ellipse(sh.x, sh.y + s * 0.12, r * (0.5 + k * 0.5), s * 0.1, 0, 0, 7); x.fill(); // χρωματιστό φως στο έδαφος
      const pop = age < 0.18 ? 0.6 + (age / 0.18) * 0.4 : 1, big = 0.012 + b.s * 0.004;
      const wob = ice ? 0 : Math.sin(this.time * 5 + b.born * 9) * big, q = b.sq * b.sq * 0.14 + wob;
      x.save(); x.translate(c.x, c.y + r * Math.max(0, q)); x.scale((1 + q) * pop, (1 - q) * pop);
      if (b.s === BOSS) this.drawPuffer(b, r);
      this.soap(b.s, r, b.a);
      if (b.hurt > 0) { x.fillStyle = `rgba(255,255,255,${b.hurt * 0.45})`; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill(); }
      if (ice) { x.globalAlpha = Math.min(1, this.freezeT * 2.5); this.stamp('ice', r, b.born % 6); x.globalAlpha = 1; }
      x.restore();
      if (b.s === BOSS) { // πόσο αντέχει ακόμα
        const W = s * 3, X = c.x - W / 2, Y = Math.max(v.y0 - v.h + s * 0.2, c.y - r - s * 0.5), h = s * 0.2;
        U.rr(x, X, Y, W, h, h / 2); x.fillStyle = 'rgba(16,8,36,.75)'; x.fill();
        U.rr(x, X, Y, Math.max(h, (W * b.hp) / b.max), h, h / 2); x.fillStyle = '#ff4775'; x.fill();
      }
    }

    drawPuffer(b, r) { // μέσα στη γιγάντια κολυμπά ένα φουσκόψαρο που θυμώνει όσο χάνει
      const x = this.ctx, mad = 1 - b.hp / b.max, ice = this.freezeT > 0, z = r * (0.62 + mad * 0.12) * (1 + b.hurt * 0.12);
      const want = Math.sign(b.vx) || 1; b.turn = b.turn == null ? want : b.turn + U.clamp(want - b.turn, -0.12, 0.12);
      x.save();
      if (!ice) { x.translate(Math.sin(this.time * 1.7) * r * 0.05, Math.sin(this.time * 2.3) * r * 0.05); x.rotate(Math.sin(this.time * 1.9) * 0.07 + (b.hurt > 0 ? Math.sin(this.time * 60) * 0.06 : 0)); }
      x.scale(Math.abs(b.turn) < 0.12 ? 0.12 : b.turn, 1);
      if (mad > 0.45 || b.hurt > 0.2) this.stamp('puffer-mad', z) || this.stamp('puffer', z); else this.stamp('puffer', z);
      x.restore();
    }

    drawFish(v) { // ελευθερώθηκε: ξεφουσκώνει και φεύγει σαν μπαλόνι
      const x = this.ctx, f = this.fish, t = f.t / FISH_T, c = this.P(v, U.clamp(f.x + f.d * (t * 5 + Math.sin(f.t * 9) * 0.7), 0.6, AW - 0.6), f.y + t * t * 7 + Math.sin(f.t * 13) * 0.5);
      x.save(); x.beginPath(); x.rect(v.x0, v.y0 - v.h, v.w, v.h); x.clip();
      x.translate(c.x, c.y); x.rotate(f.d * f.t * 7); this.stamp('puffer', RAD[BOSS] * v.s * 0.72 * (1 - t * 0.75)); x.restore();
    }

    drawShot(v, p, q) { // καμάκι με σκοινί ή ατσάλινη αλυσίδα
      const x = this.ctx, s = v.s, dx = Math.abs(this.gunX(p) - q.x), M = ART.heroes[p.hero], muz = (M.tip[0][1] - M.al) / ART.k - 0.05;
      const a = this.P(v, q.x, Math.min(q.tip, U.clamp(muz - Math.max(0, dx - 0.15) * 4, 0, muz))), t = this.P(v, q.x, q.tip), steel = q.kind === 'chain'; // το σκοινί πέφτει ως κάτω όταν ο παίκτης φύγει
      const blink = steel && q.held > HOLD - 0.6 && Math.sin(this.time * 34) > 0, y1 = t.y + s * 0.4;
      x.lineCap = x.lineJoin = 'round';
      if (a.y > y1) {
        if (steel) {
          const n = Math.ceil((a.y - y1) / (s * 0.15));
          for (const [col, w] of [['#2b3040', s * 0.075], [blink ? '#ff6b78' : '#aeb9cc', s * 0.045], ['#f4f8ff', s * 0.014]]) {
            x.strokeStyle = col; x.lineWidth = w; x.beginPath();
            for (let i = 0; i < n; i++) { const Y = y1 + (i + 0.5) * s * 0.15, rx = i % 2 ? s * 0.012 : s * 0.055; x.moveTo(a.x + rx, Y); x.ellipse(a.x, Y, rx, s * 0.085, 0, 0, 6.3); }
            x.stroke();
          }
        } else {
          const live = q.tip < q.top ? 0.05 : 0.02, wave = () => { x.beginPath(); x.moveTo(a.x, a.y); for (let Y = a.y; Y > y1; Y -= s * 0.14) x.lineTo(a.x + Math.sin(Y / (s * 0.24) + this.time * 26) * s * live, Y); x.lineTo(t.x, y1); x.stroke(); };
          x.strokeStyle = '#5d4122'; x.lineWidth = s * 0.075; wave(); x.strokeStyle = '#d9b67c'; x.lineWidth = s * 0.05; wave();
          x.setLineDash([s * 0.02, s * 0.075]); x.lineCap = 'butt'; x.strokeStyle = 'rgba(93,65,34,.75)'; wave(); x.setLineDash([]); // στρίψιμο σκοινιού
        }
      }
      // ατσάλινη αιχμή με ταινία στο χρώμα του παίκτη
      const w = s * 0.15, h = s * 0.4, g = x.createLinearGradient(t.x - w, 0, t.x + w, 0);
      g.addColorStop(0, '#6f7a8d'); g.addColorStop(0.42, '#f3f6fb'); g.addColorStop(0.52, '#c3cbd8'); g.addColorStop(1, '#4b5365');
      x.fillStyle = g; x.fillRect(t.x - s * 0.028, t.y + h * 0.5, s * 0.056, h * 0.7);
      x.beginPath(); x.moveTo(t.x, t.y); x.quadraticCurveTo(t.x + w * 0.5, t.y + h * 0.45, t.x + w, t.y + h * 0.92); x.lineTo(t.x + s * 0.028, t.y + h * 0.62); x.lineTo(t.x - s * 0.028, t.y + h * 0.62); x.lineTo(t.x - w, t.y + h * 0.92); x.quadraticCurveTo(t.x - w * 0.5, t.y + h * 0.45, t.x, t.y); x.fill();
      x.fillStyle = p.color.hex; x.fillRect(t.x - s * 0.04, t.y + h * 0.95, s * 0.08, s * 0.11);
    }

    drawGift(v, g) { // ξύλινο κιβώτιο με αλεξίπτωτο· στο έδαφος μένει μόνο το κιβώτιο
      if (g.land > 4.2 && Math.sin(this.time * 22) > 0.2) return;
      const x = this.ctx, s = v.s, fall = g.y > 0.46, c = this.P(v, g.x + (fall ? Math.sin(g.t * 3) * 0.12 : 0), g.y), k = GIFTS[g.kind], r = s * 0.42, img = pic('gift'), G = ART.gift;
      x.save(); x.translate(c.x, c.y);
      if (!fall) { x.fillStyle = 'rgba(28,20,50,.35)'; x.beginPath(); x.ellipse(0, r * 1.08, r * 1.15, r * 0.2, 0, 0, 7); x.fill(); x.translate(0, -Math.abs(Math.sin(g.land * 4)) * s * 0.05); } else x.rotate(Math.sin(g.t * 3) * 0.06);
      if (seen(img)) { const z = (r * 2) / G.box, y = fall ? 0 : G.top; x.drawImage(img, 0, y, G.w, G.h - y, -G.cx * z, (y - G.cy) * z, G.w * z, (G.h - y) * z); }
      else { x.fillStyle = '#a9713d'; x.fillRect(-r, -r, r * 2, r * 2); }
      const d = x.createRadialGradient(-r * 0.2, -r * 0.25, r * 0.05, 0, 0, r * 0.72); d.addColorStop(0, U.shade(k.c, 0.35)); d.addColorStop(1, U.shade(k.c, -0.12));
      x.fillStyle = d; x.beginPath(); x.arc(0, 0, r * 0.7, 0, 7); x.fill(); x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = r * 0.07; x.stroke();
      BubbleGame.icon(x, g.kind, r * 0.44, this.lw * 0.6);
      x.restore();
    }

    static icon(x, kind, r, lw) {
      x.lineCap = x.lineJoin = 'round'; x.strokeStyle = U.INK; x.lineWidth = lw; x.fillStyle = '#fff';
      const arrow = (X) => { x.beginPath(); x.moveTo(X, -r); x.lineTo(X + r * 0.42, -r * 0.2); x.lineTo(X + r * 0.15, -r * 0.2); x.lineTo(X + r * 0.15, r); x.lineTo(X - r * 0.15, r); x.lineTo(X - r * 0.15, -r * 0.2); x.lineTo(X - r * 0.42, -r * 0.2); x.closePath(); x.fill(); x.stroke(); };
      if (kind === 'double') { arrow(-r * 0.48); arrow(r * 0.48); }
      else if (kind === 'shield') { x.beginPath(); x.moveTo(0, -r); x.lineTo(r * 0.85, -r * 0.6); x.quadraticCurveTo(r * 0.8, r * 0.6, 0, r); x.quadraticCurveTo(-r * 0.8, r * 0.6, -r * 0.85, -r * 0.6); x.closePath(); x.fill(); x.stroke(); }
      else if (kind === 'chain') for (const [col, w] of [[U.INK, lw * 3.4], ['#fff', lw * 1.6]]) { x.strokeStyle = col; x.lineWidth = w; for (const Y of [-r * 0.62, 0, r * 0.62]) { x.beginPath(); x.ellipse(0, Y, r * (Y ? 0.34 : 0.1), r * 0.42, 0, 0, 7); x.stroke(); } }
      else for (const [col, w] of [[U.INK, lw * 3], ['#fff', lw * 1.4]]) { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3 + Math.PI / 6; x.moveTo(Math.cos(a) * r, Math.sin(a) * r); x.lineTo(-Math.cos(a) * r, -Math.sin(a) * r); } x.stroke(); }
    }

    drawPlayer(v, p) {
      const x = this.ctx, s = v.s, c = p.color.hex, stun = p.stunT > 0, g = this.P(v, p.x, 0);
      // σημάδι εκεί που πάει
      if (p.tx != null && Math.abs(p.tx - p.x) > 0.35 && !stun) {
        const t = this.P(v, p.tx, 0); x.fillStyle = c; x.strokeStyle = 'rgba(20,12,36,.7)'; x.lineWidth = this.lw * 0.6;
        x.beginPath(); x.moveTo(t.x, t.y - s * 0.05); x.lineTo(t.x - s * 0.17, t.y - s * 0.36); x.lineTo(t.x + s * 0.17, t.y - s * 0.36); x.closePath(); x.fill(); x.stroke();
      }
      if (this.L.place === 'fair') { // νύχτα: απαλό φως πίσω του, να μη χάνονται τα σκούρα ρούχα
        const Y = g.y - s * 1.05, R0 = s * 1.7, q = x.createRadialGradient(g.x, Y, 0, g.x, Y, R0);
        q.addColorStop(0, 'rgba(255,226,178,.5)'); q.addColorStop(0.5, 'rgba(255,206,150,.24)'); q.addColorStop(1, 'rgba(255,190,130,0)');
        x.fillStyle = q; x.fillRect(g.x - R0, Y - R0, R0 * 2, g.y - Y + R0);
      }
      // σκιά και δαχτυλίδι στο χρώμα του παίκτη
      x.fillStyle = 'rgba(20,12,36,.4)'; x.beginPath(); x.ellipse(g.x, g.y + s * 0.07, s * 0.54, s * 0.1, 0, 0, 7); x.fill();
      x.strokeStyle = c; x.lineWidth = s * 0.04; x.beginPath(); x.ellipse(g.x, g.y + s * 0.08, s * 0.66, s * 0.135, 0, 0, 7); x.stroke();

      const img = pic('hero-' + p.hero), M = ART.heroes[p.hero], z = s / ART.k, n = ART.run;
      const joy = (this.phase === 'clear' && this.won) || (this.phase === 'end' && p.hi), run = p.walk > 0 && !stun && !joy;
      const f = stun ? 1 : joy ? 2 : run ? 3 + (Math.floor((p.walk / 6.283) * n * (2 / M.steps)) % n) : 0;
      x.save(); x.translate(g.x, g.y + s * 0.06);
      if (p.safeT > 0 && !stun) x.globalAlpha = Math.sin(this.time * 26) > 0 ? 0.45 : 0.9; // αναβοσβήνει όσο προστατεύεται
      if (joy) x.translate(0, -Math.abs(Math.sin(this.time * 6 + p.look * 1.3)) * s * 0.16);
      if (stun) x.rotate(Math.sin(this.time * 7) * 0.05);
      x.scale(p.face, 1 + (f ? 0 : Math.sin(this.time * 2.6 + p.look) * 0.006)); // ανάσα
      if (!stun && !joy) x.translate(0, p.kick * s * 0.05);
      if (seen(img)) {
        const tip = M.tip[f], armed = f !== 1 && f !== 2;
        if (armed && p.gun !== 'arrow') { // λάμψη στην κάννη όσο κρατά ειδικό όπλο
          const X = tip[0] * z, Y = -(tip[1] - M.al) * z, q = x.createRadialGradient(X, Y, 0, X, Y, s * 0.42), k = GIFTS[p.gun].c;
          q.addColorStop(0, U.rgba(k, p.gunT < 3 && Math.sin(this.time * 18) > 0 ? 0.25 : 0.85)); q.addColorStop(1, U.rgba(k, 0)); x.fillStyle = q; x.fillRect(X - s * 0.45, Y - s * 0.45, s * 0.9, s * 0.9);
        }
        x.save();
        if (armed && !p.ready) { // το βέλος έφυγε: κόβουμε την αιχμή πάνω από την κάννη
          x.beginPath(); x.rect(-M.ax * z, -M.ay * z, M.w * z, M.h * z); x.rect((tip[0] - M.aw) * z, -(tip[1] + 4) * z, M.aw * 2 * z, (M.al + 4) * z); x.clip('evenodd');
        }
        x.drawImage(img, f * M.w, 0, M.w, M.h, -M.ax * z, -M.ay * z, M.w * z, M.h * z);
        x.restore();
        if (armed && p.ready && p.gun === 'double') x.drawImage(img, f * M.w + M.ax + tip[0] - M.aw, M.ay - tip[1] - 2, M.aw * 2, M.al + 2, (tip[0] - M.aw - ART.k * 0.09) * z, -(tip[1] - 6) * z, M.aw * 2 * z, (M.al + 2) * z);
      } else { U.rr(x, -s * 0.25, -s * 1.5, s * 0.5, s * 1.5, s * 0.2); x.fillStyle = c; x.fill(); }
      x.restore();

      if (p.shield) { // φυσαλίδα ασπίδας
        const y = g.y - s * 0.98, r = s * 1.24, q = x.createRadialGradient(g.x, y, r * 0.55, g.x, y, r);
        q.addColorStop(0, 'rgba(90,210,255,.05)'); q.addColorStop(0.9, 'rgba(90,210,255,.4)'); q.addColorStop(1, 'rgba(225,250,255,.9)');
        x.fillStyle = q; x.beginPath(); x.arc(g.x, y, r, 0, 7); x.fill();
        x.save(); x.translate(g.x, y); this.stamp('gloss', r); x.restore();
      }
      if (stun) {
        for (let i = 0; i < 3; i++) {
          const a = this.time * 5 + (i * Math.PI * 2) / 3;
          x.fillStyle = '#ffe27a'; x.strokeStyle = 'rgba(120,70,0,.6)'; x.lineWidth = this.lw * 0.4;
          U.starPath(x, g.x + Math.cos(a) * s * 0.5, g.y - s * 2.12 + Math.sin(a) * s * 0.11, s * 0.12); x.fill(); x.stroke();
        }
      }
    }

    drawNames(v) { // κάτω από τα πόδια· όταν στέκονται κοντά, τα ονόματα ανοίγουν στο πλάι
      const x = this.ctx, z = this.vh * 2.2, y = v.y0 + this.vh * 2.7;
      x.font = this.font(z);
      const l = this.parts.map((p) => ({ p, w: x.measureText(p.name).width + z * 0.9, x: this.P(v, p.x, 0).x })).sort((a, b) => a.x - b.x || this.parts.indexOf(a.p) - this.parts.indexOf(b.p));
      for (let k = 0; k < 4; k++) for (let i = 1; i < l.length; i++) {
        const over = (l[i - 1].w + l[i].w) / 2 - (l[i].x - l[i - 1].x);
        if (over > 0) { l[i - 1].x -= over / 2; l[i].x += over / 2; }
      }
      for (const q of l) this.text(q.p.name, U.clamp(q.x, q.w / 2, this.W - q.w / 2), y, z, U.shade(q.p.color.hex, 0.55), { sw: z * 0.3 });
    }

    drawTop(v) { // επίπεδο και χρόνος
      const x = this.ctx, vh = this.vh, T = this.L.time, left = Math.max(0, T - this.levelT), fr = left / T, w = Math.min(vh * 62, this.W * 0.36), h = vh * 5, X = (this.W - w) / 2, Y = vh * 1.4;
      U.rr(x, X, Y, w, h, h / 2); x.fillStyle = 'rgba(16,8,36,.8)'; x.fill();
      this.text(`Επίπεδο ${this.level} από ${LEVELS.length}`, X + vh * 2.4, Y + h / 2, vh * 2.4, '#fff', { align: 'left', stroke: false });
      const bx = X + vh * 23, bw = w - vh * 32, bh = vh * 1.9, by = Y + (h - bh) / 2;
      U.rr(x, bx, by, bw, bh, bh / 2); x.fillStyle = 'rgba(255,255,255,.18)'; x.fill();
      if (fr > 0) { U.rr(x, bx, by, Math.max(bh, bw * fr), bh, bh / 2); x.fillStyle = this.freezeT > 0 ? '#a8ecff' : left < 10 ? '#ff5a6e' : '#ffc93d'; x.fill(); }
      this.text(`${Math.ceil(left)}″`, X + w - vh * 2.4, Y + h / 2, vh * 2.8, left < 10 ? '#ff9aa5' : '#fff', { align: 'right', stroke: false });
    }

    drawBoard() {
      const x = this.ctx, n = this.parts.length, vh = this.vh;
      const cw = Math.min(this.W * 0.225, vh * 39), ch = vh * 8.6, gap = vh * 1.6;
      let X = (this.W - (n * cw + (n - 1) * gap)) / 2;
      const Y = this.H - ch - vh * 1.4, best = Math.max(...this.parts.map((q) => q.score));
      for (const p of this.parts) {
        const c = p.color.hex, m = mulOf(p.streak), lead = p.hi || (best > 0 && p.score === best);
        U.rr(x, X, Y, cw, ch, vh * 2); x.fillStyle = 'rgba(16,8,36,.88)'; x.fill();
        x.lineWidth = vh * (lead ? 0.5 : 0.3); x.strokeStyle = lead ? c : 'rgba(255,255,255,.2)'; x.stroke();
        x.fillStyle = c; x.beginPath(); x.arc(X + vh * 3, Y + vh * 2.9, vh * 0.9, 0, 7); x.fill();
        const name = p.name + (p.bot && p.name !== 'Ρομπότ' ? ' (ρομπότ)' : '') + (p.p && !p.p.connected ? ' (εκτός)' : '');
        x.font = this.font(vh * 2.4); x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = '#fff';
        let nm = name; while (x.measureText(nm).width > cw * 0.6 && nm.length > 2) nm = nm.slice(0, -2) + '…';
        x.fillText(nm, X + vh * 4.7, Y + vh * 2.9);
        // δεύτερη γραμμή: σερί (γεμίζουν 3 τελείες ανά πολλαπλασιαστή) ή ζάλη, και δωράκια
        const y2 = Y + vh * 6.2;
        if (p.status) { x.font = this.font(vh * 2, 700); x.fillStyle = '#ffb3bb'; x.fillText(p.status, X + vh * 2.1, y2); }
        else {
          const k = p.streak >= 6 ? 3 : p.streak % 3;
          for (let i = 0; i < 3; i++) { x.fillStyle = i < k ? '#ffc93d' : 'rgba(255,255,255,.2)'; x.beginPath(); x.arc(X + vh * (2.9 + i * 2), y2, vh * 0.7, 0, 7); x.fill(); }
          x.font = this.font(vh * 2.3); x.fillStyle = m > 1 ? '#ffc93d' : 'rgba(255,255,255,.55)'; x.fillText(`×${m}`, X + vh * 8.6, y2);
          let ix = X + vh * 15; for (const k2 of [p.gun !== 'arrow' && p.gun, p.shield && 'shield']) if (k2) { x.save(); x.translate(ix, y2); BubbleGame.icon(x, k2, vh * 1.4, vh * 0.25); x.restore(); ix += vh * 4; }
        }
        x.font = this.font(vh * 5, 800, 'Comfortaa'); x.textAlign = 'right'; x.fillStyle = '#fff';
        x.fillText(String(p.score), X + cw - vh * 2, Y + ch / 2 + vh * 0.3);
        X += cw + gap;
      }
    }
  }

  Mini.games.bubbles = BubbleGame;
})();
