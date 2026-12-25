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
  const HUES = [null, '#ffd23e', '#27cf86', '#ff8f2b', '#ff4775', '#8d5bff'];
  const VX = 2.3, SHOT_V = 17, SPEED = 7.6, PW = 0.7, PH = 1.25, GUN = 0.3;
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
  const R = (b) => (b.s === BOSS ? RAD[BOSS] - 0.5 * (1 - b.hp / b.max) : RAD[b.s]);
  const mulOf = (n) => (n >= 6 ? 3 : n >= 3 ? 2 : 1);

  class BubbleGame extends Base {
    constructor(c, h) { super(c, h); this.WIN = 0; }

    setup() {
      Object.keys(THEMES).forEach(pic);
      this.parts.forEach((p, i) => Object.assign(p, { pops: 0, hits: 0, best: 0, streak: 0, x: 0, face: 1, jx: 0, jy: 0, tx: null, strip: false, look: i % 4 }));
      this.level = 0;
      this.nextLevel();
    }

    nextLevel() {
      this.level++;
      const n = this.parts.length, L = (this.L = LEVELS[this.level - 1]);
      this.plats = L.plats.map(([x, y, w]) => ({ x, y, w, h: PLAT_H }));
      this.bubbles = []; this.drops = []; this.rings = []; this.floats = []; this.gifts = [];
      this.levelT = 0; this.freezeT = 0; this.shake = 0; this.popN = 0; this.lastTick = 99;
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

    bubble(x, y, s, dir, vy) { return { x, y, s, vx: dir * VX * this.L.v * (s === BOSS ? 0.85 : 1), vy, born: this.time, sq: 0, hurt: 0 }; }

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
    splash(b, n) {
      const r = R(b), c = HUES[b.s];
      this.rings.push({ x: b.x, y: b.y, r, c, t: 0 });
      for (let i = 0; i < n && this.drops.length < 170; i++) {
        const a = U.rand(0, 6.28), v = U.rand(2, 6.5);
        this.drops.push({ x: b.x + Math.cos(a) * r * 0.8, y: b.y + Math.sin(a) * r * 0.8, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 1.5, r: U.rand(0.04, 0.11), c, t: 0, life: U.rand(0.45, 0.85) });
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
    lose(p) { if (p.streak >= 3) this.floats.push({ x: p.x, y: PH + 1.75, t: 0, text: 'Τέλος το σερί', c: '#fff', small: 1 }); if (p.streak) { p.streak = 0; this.changed(); } }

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
      this.phase = 'clear';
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
    resize() { super.resize(); this.scene = null; this.sprites = null; }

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
      const W = this.W, H = this.H, s = v.s, T = THEMES[this.L.place], lw = this.lw;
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
        x.fillStyle = g; x.strokeStyle = U.INK; x.lineWidth = lw; x.beginPath(); x.rect(X, Y, w, h); x.fill(); x.stroke();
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
      x.fillStyle = T.top; x.fillRect(-lw, y, W + lw * 2, lip); x.strokeStyle = U.INK; x.lineWidth = lw; x.strokeRect(-lw, y, W + lw * 2, lip);
      x.fillStyle = 'rgba(28,26,43,.16)'; x.fillRect(0, y + lip + lw / 2, W, s * 0.12);

      for (const q of this.plats) {
        const a = this.P(v, q.x, q.y + q.h), w = q.w * s, h = q.h * s;
        x.fillStyle = 'rgba(28,26,43,.18)'; U.rr(x, a.x + s * 0.06, a.y + s * 0.12, w, h, s * 0.1); x.fill();
        const g = x.createLinearGradient(0, a.y, 0, a.y + h); g.addColorStop(0, T.beam); g.addColorStop(1, T.beam2);
        U.rr(x, a.x, a.y, w, h, s * 0.1); x.fillStyle = g; x.fill();
        x.fillStyle = T.trim; x.fillRect(a.x + lw, a.y + h * 0.62, w - lw * 2, h * 0.14);
        x.fillStyle = 'rgba(255,255,255,.55)'; x.fillRect(a.x + s * 0.12, a.y + h * 0.16, w - s * 0.24, h * 0.12);
        U.rr(x, a.x, a.y, w, h, s * 0.1); x.strokeStyle = U.INK; x.lineWidth = lw * 1.2; x.stroke();
      }
    }

    // φούσκα: μία εικόνα ανά μέγεθος, μετά μόνο αντιγραφή και ζούλιγμα
    sprite(s, px) {
      this.sprites = this.sprites || {};
      const key = s + ':' + Math.round(px);
      return this.sprites[key] || (this.sprites[key] = this.layer(px * 2.2, px * 2.2, (x) => {
        const h = HUES[s], r = px, lw = Math.min(this.lw * 1.1, r * 0.14); x.translate(px * 1.1, px * 1.1);
        const body = x.createRadialGradient(-r * 0.2, -r * 0.25, r * 0.1, 0, 0, r);
        body.addColorStop(0, U.rgba(h, 0.34)); body.addColorStop(0.55, U.rgba(h, 0.5)); body.addColorStop(0.86, U.rgba(h, 0.88)); body.addColorStop(1, h);
        x.beginPath(); x.arc(0, 0, r - lw / 2, 0, 7); x.fillStyle = body; x.fill();
        x.save(); x.clip();
        // ιριδισμός σαν σαπουνόφουσκα: δύο λεπτά τόξα σε άλλες αποχρώσεις
        x.lineCap = 'round'; x.lineWidth = r * 0.13;
        x.strokeStyle = 'rgba(120,240,255,.6)'; x.beginPath(); x.arc(0, 0, r * 0.8, 0.25, 1.35); x.stroke();
        x.strokeStyle = 'rgba(255,170,240,.55)'; x.beginPath(); x.arc(0, 0, r * 0.8, 1.55, 2.5); x.stroke();
        const low = x.createRadialGradient(r * 0.25, r * 0.55, 0, r * 0.25, r * 0.55, r * 0.7);
        low.addColorStop(0, 'rgba(255,255,255,.42)'); low.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = low; x.fillRect(-r, -r, r * 2, r * 2);
        x.restore();
        x.strokeStyle = U.INK; x.lineWidth = lw; x.beginPath(); x.arc(0, 0, r - lw / 2, 0, 7); x.stroke();
        x.strokeStyle = 'rgba(255,255,255,.65)'; x.lineWidth = lw * 0.6; x.beginPath(); x.arc(0, 0, r - lw * 1.4, 3.4, 5.6); x.stroke();
        x.fillStyle = 'rgba(255,255,255,.95)'; x.save(); x.translate(-r * 0.4, -r * 0.44); x.rotate(-0.75);
        x.beginPath(); x.ellipse(0, 0, r * 0.26, r * 0.14, 0, 0, 7); x.fill(); x.restore();
        x.beginPath(); x.arc(-r * 0.66, -r * 0.12, r * 0.07, 0, 7); x.fill();
      }));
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
        const c = this.P(v, q.x, q.y), t = q.t / 0.35;
        x.strokeStyle = U.rgba(q.c, 1 - t); x.lineWidth = v.s * 0.16 * (1 - t) + 1;
        x.beginPath(); x.arc(c.x, c.y, q.r * v.s * (1 + t * 0.45), 0, 7); x.stroke();
      }
      for (const q of this.drops) {
        const c = this.P(v, q.x, q.y), r = q.r * v.s * (1 - (q.t / q.life) * 0.6);
        x.fillStyle = q.c; x.beginPath(); x.arc(c.x, c.y, r, 0, 7); x.fill();
        x.fillStyle = 'rgba(255,255,255,.8)'; x.beginPath(); x.arc(c.x - r * 0.3, c.y - r * 0.3, r * 0.35, 0, 7); x.fill();
      }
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
      const x = this.ctx, s = v.s, r = R(b) * s, c = this.P(v, b.x, b.y), age = this.time - b.born;
      const sh = this.P(v, b.x, 0), k = Math.max(0.25, 1 - b.y / AH);
      x.fillStyle = `rgba(28,20,50,${0.34 * k})`; x.beginPath(); x.ellipse(sh.x, sh.y + s * 0.12, r * k, s * 0.1, 0, 0, 7); x.fill();
      const pop = age < 0.18 ? 0.6 + (age / 0.18) * 0.4 : 1, wob = this.freezeT ? 0 : Math.sin(this.time * 5 + b.born * 9) * 0.018, q = b.sq * b.sq * 0.16 + wob;
      const w = r * 2.2 * pop, img = this.sprite(b.s, RAD[b.s] * s);
      x.save(); x.translate(c.x, c.y + r * q); x.scale(1 + q, 1 - q);
      x.drawImage(img, -w / 2, -w / 2, w, w);
      if (b.s === BOSS) this.drawFace(b, r);
      if (b.hurt > 0) { x.fillStyle = `rgba(255,255,255,${b.hurt * 0.6})`; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill(); }
      if (this.freezeT > 0) {
        x.fillStyle = 'rgba(200,244,255,.5)'; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill();
        x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = Math.max(1.5, r * 0.06); x.lineCap = 'round';
        for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3 + 0.3; x.beginPath(); x.moveTo(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5); x.lineTo(-Math.cos(a) * r * 0.5, -Math.sin(a) * r * 0.5); x.stroke(); }
      }
      x.restore();
      if (b.s === BOSS) { // πόσο αντέχει ακόμα
        const W = s * 3, X = c.x - W / 2, Y = Math.max(v.y0 - v.h + s * 0.2, c.y - r - s * 0.5), h = s * 0.24;
        U.rr(x, X, Y, W, h, h / 2); x.fillStyle = 'rgba(16,8,36,.8)'; x.fill();
        U.rr(x, X, Y, Math.max(h, (W * b.hp) / b.max), h, h / 2); x.fillStyle = '#ff4775'; x.fill();
        U.rr(x, X, Y, W, h, h / 2); x.strokeStyle = U.INK; x.lineWidth = this.lw; x.stroke();
      }
    }

    drawFace(b, r) { // η γιγάντια έχει πρόσωπο που θυμώνει όσο χάνει
      const x = this.ctx, mad = 1 - b.hp / b.max, lx = Math.sign(b.vx) * r * 0.05;
      x.lineCap = 'round'; x.strokeStyle = U.INK;
      for (const sd of [-1, 1]) {
        x.fillStyle = '#fff'; x.lineWidth = this.lw; x.beginPath(); x.ellipse(sd * r * 0.3, -r * 0.05, r * 0.17, r * (b.hurt > 0.3 ? 0.05 : 0.21), 0, 0, 7); x.fill(); x.stroke();
        if (b.hurt <= 0.3) { x.fillStyle = U.INK; x.beginPath(); x.arc(sd * r * 0.3 + lx, r * 0.01, r * 0.085, 0, 7); x.fill(); }
        x.lineWidth = r * 0.075; x.beginPath(); x.moveTo(sd * r * 0.13, -r * (0.3 - mad * 0.1)); x.lineTo(sd * r * 0.5, -r * (0.38 + mad * 0.06)); x.stroke();
      }
      x.fillStyle = '#5a1239'; x.lineWidth = this.lw; x.beginPath(); x.ellipse(lx, r * 0.42, r * 0.24, r * (0.1 + b.hurt * 0.14 + mad * 0.05), 0, 0, 7); x.fill(); x.stroke();
    }

    drawShot(v, p, q) {
      const x = this.ctx, s = v.s, a = this.P(v, q.x, 0.55), t = this.P(v, q.x, q.tip), steel = q.kind === 'chain', c = p.color.hex;
      const blink = steel && q.held > HOLD - 0.6 && Math.sin(this.time * 34) > 0;
      x.lineCap = x.lineJoin = 'round';
      if (steel) { // αλυσίδα από κρίκους
        const n = Math.max(1, Math.floor((a.y - t.y) / (s * 0.2)));
        for (const [col, w] of [[U.INK, s * 0.13], [blink ? '#ff6b78' : '#e8eefc', s * 0.06]]) {
          x.strokeStyle = col; x.lineWidth = w; x.beginPath();
          for (let i = 0; i < n; i++) { const Y = a.y - i * s * 0.2, rx = i % 2 ? s * 0.025 : s * 0.075; x.moveTo(q.x * s + v.x0 + rx, Y - s * 0.1); x.ellipse(a.x, Y - s * 0.1, rx, s * 0.1, 0, 0, 6.3); }
          x.stroke();
        }
      } else { // σκοινί που κυματίζει
        const wave = () => { x.beginPath(); x.moveTo(a.x, a.y); for (let Y = a.y; Y > t.y; Y -= s * 0.16) x.lineTo(a.x + Math.sin(Y / (s * 0.19) + this.time * 26) * s * 0.055, Y); x.lineTo(t.x, t.y + s * 0.1); x.stroke(); };
        x.strokeStyle = U.INK; x.lineWidth = s * 0.15; wave(); x.strokeStyle = '#fff4d6'; x.lineWidth = s * 0.075; wave();
      }
      x.fillStyle = steel ? '#cfd9ee' : c; x.strokeStyle = U.INK; x.lineWidth = this.lw;
      x.beginPath(); x.moveTo(t.x, t.y); x.lineTo(t.x - s * 0.2, t.y + s * 0.42); x.lineTo(t.x, t.y + s * 0.3); x.lineTo(t.x + s * 0.2, t.y + s * 0.42); x.closePath(); x.fill(); x.stroke();
    }

    drawGift(v, g) {
      if (g.land > 4.2 && Math.sin(this.time * 22) > 0.2) return;
      const x = this.ctx, s = v.s, fall = g.y > 0.46, c = this.P(v, g.x + (fall ? Math.sin(g.t * 3) * 0.12 : 0), g.y), k = GIFTS[g.kind], r = s * 0.42;
      x.save(); x.translate(c.x, c.y - (fall ? 0 : Math.abs(Math.sin(g.land * 4)) * s * 0.08)); x.lineWidth = this.lw; x.strokeStyle = U.INK; x.lineJoin = 'round';
      if (fall) { // αλεξίπτωτο
        x.beginPath(); x.moveTo(-r * 0.7, -r * 0.6); x.lineTo(-r * 1.1, -r * 1.7); x.moveTo(r * 0.7, -r * 0.6); x.lineTo(r * 1.1, -r * 1.7); x.stroke();
        x.beginPath(); x.arc(0, -r * 1.7, r * 1.15, Math.PI, 0); x.closePath(); x.fillStyle = '#fff'; x.fill();
        x.save(); x.clip(); x.fillStyle = k.c; x.fillRect(-r * 0.4, -r * 3, r * 0.8, r * 2); x.restore(); x.stroke();
      }
      U.rr(x, -r, -r, r * 2, r * 2, r * 0.4); x.fillStyle = '#fff'; x.fill(); x.stroke();
      U.rr(x, -r * 0.8, -r * 0.8, r * 1.6, r * 1.6, r * 0.3); x.fillStyle = k.c; x.fill();
      BubbleGame.icon(x, g.kind, r * 0.62, this.lw * 0.8);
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
        const t = this.P(v, p.tx, 0); x.fillStyle = c; x.strokeStyle = U.INK; x.lineWidth = this.lw;
        x.beginPath(); x.moveTo(t.x, t.y - s * 0.05); x.lineTo(t.x - s * 0.17, t.y - s * 0.36); x.lineTo(t.x + s * 0.17, t.y - s * 0.36); x.closePath(); x.fill(); x.stroke();
      }
      x.fillStyle = 'rgba(28,20,50,.32)'; x.beginPath(); x.ellipse(g.x, g.y + s * 0.08, s * 0.42, s * 0.1, 0, 0, 7); x.fill();
      if (p.safeT > 0 && !stun && Math.sin(this.time * 30) > 0.3) return; // αναβοσβήνει όσο προστατεύεται

      const run = p.walk > 0, w = p.walk, bob = run ? Math.abs(Math.sin(w)) * 0.06 : Math.sin(this.time * 3 + p.look) * 0.012;
      const dark = U.shade(c, -0.35), skin = '#ffd2a6';
      x.save(); x.translate(g.x, g.y); x.scale(s * p.face, s);
      x.lineCap = x.lineJoin = 'round'; x.strokeStyle = U.INK;
      const L = (this.lw * 1.05) / s, ink = () => { x.lineWidth = L; x.strokeStyle = U.INK; x.stroke(); };
      const limb = (pts, col, wd) => { for (const [cc, ww] of [[U.INK, wd + L * 2], [col, wd]]) { x.strokeStyle = cc; x.lineWidth = ww; x.beginPath(); pts.forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); x.stroke(); } };
      if (stun) { x.rotate(Math.sin(this.time * 9) * 0.09); x.translate(0, 0.1); }
      // πόδια
      for (const sd of [-1, 1]) {
        const a = run ? Math.sin(w + (sd > 0 ? Math.PI : 0)) : 0, fx = sd * 0.13 + a * 0.2, fy = -0.06 - (run ? Math.max(0, Math.cos(w + (sd > 0 ? Math.PI : 0))) * 0.12 : 0);
        limb([[sd * 0.12, -0.36], [fx, fy - 0.04]], '#2f3558', 0.15);
        x.beginPath(); x.ellipse(fx + 0.05, fy, 0.14, 0.075, 0, 0, 7); x.fillStyle = '#fff'; x.fill(); ink();
      }
      x.translate(0, -bob);
      // καρούλι με το σκοινί στην πλάτη
      x.beginPath(); x.arc(-0.3, -0.6, 0.17, 0, 7); x.fillStyle = '#8a5531'; x.fill(); ink();
      x.beginPath(); x.arc(-0.3, -0.6, 0.08, 0, 7); x.fillStyle = '#fff4d6'; x.fill(); ink();
      // σώμα
      U.rr(x, -0.27, -0.84, 0.54, 0.54, 0.2); x.fillStyle = c; x.fill();
      x.save(); x.clip(); x.fillStyle = 'rgba(255,255,255,.85)'; x.fillRect(-0.3, -0.68, 0.6, 0.07); x.fillRect(-0.3, -0.53, 0.6, 0.07); x.fillStyle = 'rgba(28,20,50,.16)'; x.fillRect(-0.3, -0.9, 0.17, 0.7); x.restore();
      U.rr(x, -0.27, -0.84, 0.54, 0.54, 0.2); ink();
      // κεφάλι
      const up = p.shots.length ? -0.035 : 0;
      x.save(); x.translate(0, -1.08); if (p.shots.length) x.rotate(-0.1);
      x.beginPath(); x.arc(0, 0, 0.34, 0, 7); x.fillStyle = skin; x.fill(); ink();
      x.fillStyle = 'rgba(255,110,110,.45)'; x.beginPath(); x.ellipse(0.25, 0.12, 0.065, 0.045, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(-0.1, 0.13, 0.065, 0.045, 0, 0, 7); x.fill();
      x.strokeStyle = x.fillStyle = U.INK;
      const blink = (this.time * 0.7 + p.look * 0.37) % 2.6 < 0.09;
      for (const ex of [-0.02, 0.2]) {
        if (stun) { x.lineWidth = 0.035; x.beginPath(); x.moveTo(ex - 0.05, -0.04); x.lineTo(ex + 0.05, 0.05); x.moveTo(ex + 0.05, -0.04); x.lineTo(ex - 0.05, 0.05); x.stroke(); }
        else { x.beginPath(); x.ellipse(ex, 0.01 + up, 0.042, blink ? 0.01 : 0.066, 0, 0, 7); x.fill(); if (!blink) { x.fillStyle = '#fff'; x.beginPath(); x.arc(ex + 0.012, -0.015 + up, 0.016, 0, 7); x.fill(); x.fillStyle = U.INK; } }
      }
      x.lineWidth = 0.032; x.beginPath();
      if (stun) { x.moveTo(0.02, 0.2); x.quadraticCurveTo(0.06, 0.15, 0.1, 0.2); x.quadraticCurveTo(0.14, 0.25, 0.18, 0.2); } else x.arc(0.09, 0.11, 0.08, 0.35, 2.6);
      x.stroke();
      this.hat(x, p.look, c, dark, ink);
      x.restore();
      // όπλο: κάννη όρθια, από εκεί βγαίνει το βέλος
      const kb = p.kick * 0.1, bx = GUN, two = p.gun === 'double', metal = p.gun === 'chain' ? '#c3cfe6' : '#f0b440';
      x.save(); x.translate(0, kb);
      if (p.ready && !stun) for (const o of two ? [-0.07, 0.07] : [0]) { x.beginPath(); x.moveTo(bx + o, -1.3); x.lineTo(bx + o - 0.08, -1.1); x.lineTo(bx + o + 0.08, -1.1); x.closePath(); x.fillStyle = p.gun === 'chain' ? '#eef3ff' : '#fff'; x.fill(); ink(); }
      for (const o of two ? [-0.07, 0.07] : [0]) { U.rr(x, bx + o - 0.07, -1.12, 0.14, 0.66, 0.05); x.fillStyle = metal; x.fill(); ink(); }
      U.rr(x, bx - 0.12, -0.66, 0.24, 0.14, 0.05); x.fillStyle = dark; x.fill(); ink();
      limb([[0.1, -0.68], [bx - 0.02, -0.52]], c, 0.12);
      x.beginPath(); x.arc(bx, -0.5, 0.075, 0, 7); x.fillStyle = skin; x.fill(); ink();
      x.restore();
      x.restore();

      if (p.shield) {
        const y = g.y - s * 0.78, r = s * 1.0;
        x.fillStyle = 'rgba(90,210,255,.2)'; x.beginPath(); x.arc(g.x, y, r, 0, 7); x.fill();
        x.strokeStyle = 'rgba(200,245,255,.95)'; x.lineWidth = this.lw * 1.2; x.stroke();
        x.strokeStyle = '#fff'; x.lineWidth = this.lw * 1.6; x.beginPath(); x.arc(g.x, y, r * 0.84, 3.6 + Math.sin(this.time * 2) * 0.2, 4.5); x.stroke();
      }
      if (stun) {
        for (let i = 0; i < 3; i++) {
          const a = this.time * 5 + (i * Math.PI * 2) / 3;
          x.fillStyle = '#ffe878'; x.strokeStyle = U.INK; x.lineWidth = this.lw * 0.7;
          U.starPath(x, g.x + Math.cos(a) * s * 0.5, g.y - s * 1.62 + Math.sin(a) * s * 0.13, s * 0.13); x.fill(); x.stroke();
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

    // κάθε παίκτης φορά κάτι άλλο, ώστε να ξεχωρίζει και χωρίς το χρώμα
    hat(x, i, c, dark, ink) {
      if (i === 0) { // ναυτικό καπέλο
        x.beginPath(); x.moveTo(-0.33, -0.16); x.quadraticCurveTo(-0.44, -0.46, 0, -0.45); x.quadraticCurveTo(0.44, -0.46, 0.33, -0.16); x.closePath(); x.fillStyle = '#fff'; x.fill(); ink();
        U.rr(x, -0.34, -0.24, 0.68, 0.12, 0.04); x.fillStyle = c; x.fill(); ink();
        U.rr(x, 0.06, -0.15, 0.36, 0.07, 0.035); x.fillStyle = U.INK; x.fill();
      } else if (i === 1) { // μάσκα και αναπνευστήρας
        x.beginPath(); x.arc(0, -0.02, 0.35, Math.PI * 1.02, Math.PI * 1.98); x.closePath(); x.fillStyle = '#5a3a28'; x.fill(); ink();
        U.rr(x, -0.14, -0.36, 0.44, 0.2, 0.08); x.fillStyle = '#bff0ff'; x.fill(); ink();
        x.strokeStyle = U.INK; x.lineWidth = 0.13; x.beginPath(); x.moveTo(-0.33, 0.08); x.lineTo(-0.36, -0.5); x.stroke();
        x.strokeStyle = c; x.lineWidth = 0.075; x.stroke();
      } else if (i === 2) { // ψάθινο
        x.beginPath(); x.ellipse(0, -0.16, 0.52, 0.12, 0, 0, 7); x.fillStyle = '#f0cf7e'; x.fill(); ink();
        x.beginPath(); x.moveTo(-0.27, -0.18); x.quadraticCurveTo(-0.25, -0.52, 0, -0.5); x.quadraticCurveTo(0.25, -0.52, 0.27, -0.18); x.closePath(); x.fillStyle = '#f7dc98'; x.fill(); ink();
        x.fillStyle = c; x.fillRect(-0.26, -0.29, 0.52, 0.1);
      } else { // μαντίλι
        x.beginPath(); x.moveTo(-0.3, -0.12); x.lineTo(-0.56, -0.02); x.lineTo(-0.46, -0.24); x.closePath(); x.fillStyle = dark; x.fill(); ink();
        x.beginPath(); x.arc(0, 0, 0.36, Math.PI * 1.08, Math.PI * 1.92); x.closePath(); x.fillStyle = c; x.fill(); ink();
        x.fillStyle = '#fff'; for (const [X, Y] of [[-0.15, -0.23], [0.03, -0.28], [0.18, -0.2]]) { x.beginPath(); x.arc(X, Y, 0.035, 0, 7); x.fill(); }
      }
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
