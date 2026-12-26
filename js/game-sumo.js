// «Σπρωξίματα»: τέσσερις χοντρούλικοι παλαιστές σε πήλινη πίστα πάνω στο νερό.
// Κρατάς «ΩΘΗΣΗ» για να μαζέψεις δύναμη, αφήνεις για να ορμήσεις. Η πίστα σπάει κομμάτι κομμάτι,
// πέφτουν δωράκια, έρχεται κύμα που τη γέρνει. Όποιος πέσει κολυμπά γύρω και πετά νερό στους άλλους.
(function () {
  'use strict';
  const { Base, U } = Mini;
  const PR = 1.2, R0 = 10, TILT = 0.6, TH = 0.8, SWIM_R = 11.6;
  const RINGS = [0, 3.2, 5.6, 7.8, R0], SEGS = [1, 6, 10, 14];       // πυρήνας + 3 δαχτυλίδια κομματιών
  const BREAK_AT = 9, BREAK_GAP = [0, 1.1, 0.9, 0.8], CRACK = 1.6;    // πότε αρχίζει να σπάει, κάθε πόσο, προειδοποίηση
  const ACC = 26, DAMP = 2.1;
  const FULL = 0.9, HOLD_MAX = 1.7, D_MIN = 10, D_MAX = 21, OLD_K = 0.4; // φόρτιση· OLD_K: παλιό κινητό χωρίς κράτημα
  const CD = 1, SPRAY_CD = 2.2, CREDIT = 3.5;
  const WAVE_AT = 7, WAVE_GAP = 11, WAVE_WARN = 1.3, WAVE_T = 2.4, WAVE_F = 6;
  const ITEMS = {
    rice: { t: 'Γίγαντας!', c: '#ffffff', T: 7 },
    chili: { t: 'Καυτερή πιπεριά!', c: '#ff8a4a', T: 6 },
    ring: { t: 'Σωσίβιο!', c: '#ff9aa0' },
    banana: { t: 'Γλίστρησε!', c: '#ffe27a' },
  };
  const HEROES = ['red', 'blue', 'purple', 'yellow'];
  const POSE = { fall: 5, win: 6, dizzy: 7 }, CELL = 320;             // 0-4: από μπροστά ως πίσω (δεξιά πλευρά)
  const art = {}; let loading = false;
  function load() {
    if (loading) return; loading = true;
    for (const n of ['bg', 'disc', ...Object.keys(ITEMS), ...HEROES]) {
      const im = new Image(); im.onload = () => { art[n] = im; }; im.src = `img/sumo/${n}.webp`;
    }
  }
  const heroOf = (p) => HEROES[Math.max(0, TVP.COLORS.findIndex((c) => c.hex === p.color.hex))];
  const len = Math.hypot;

  class SumoGame extends Base {
    constructor(c, h) { super(c, h); this.WIN = 3; }

    setup() {
      load();
      this.round = 0;
      this.parts.forEach((p) => Object.assign(p, { kos: 0, hero: heroOf(p), jx: 0, jy: 0 }));
      this.newRound();
    }

    newRound() {
      this.round++;
      const n = this.parts.length;
      this.roundT = 0; this.fallen = []; this.items = []; this.shots = []; this.bits = []; this.floats = []; this.waves = []; this.bursts = [];
      this.shake = 0; this.freeze = 0; this.slow = 0; this.tilt = 0; this.itemT = U.rand(3.5, 5); this.wave = null; this.waveT = this.round > 1 ? WAVE_AT : 1e9;
      this.tiles = [];
      SEGS.forEach((k, ring) => {
        for (let i = 0; i < k; i++) this.tiles.push({ ring, i, a0: ((i + ring * 0.5) * Math.PI * 2) / k, a1: ((i + 1 + ring * 0.5) * Math.PI * 2) / k, st: 'ok', t: 0 });
      });
      // σειρά που σπάνε: πρώτα όλο το έξω δαχτυλίδι, μετά το επόμενο
      this.queue = []; let t = BREAK_AT;
      for (let ring = 3; ring > 0; ring--) for (const q of this.tiles.filter((x) => x.ring === ring).sort(() => Math.random() - 0.5)) { this.queue.push({ q, t }); t += BREAK_GAP[ring]; }
      this.queue.push({ q: this.tiles[0], t: t + 8 }); // στο τέλος σπάει και η μέση: κανένας γύρος δεν κρατά για πάντα
      this.stale = true;
      this.parts.forEach((p, i) => {
        const a = n === 2 ? Math.PI * i : -Math.PI / 2 + (i * Math.PI * 2) / n + Math.PI / 4;
        Object.assign(p, {
          x: Math.cos(a) * 5.4, y: Math.sin(a) * 5.4, vx: 0, vy: 0, face: a + Math.PI, alive: true, fallT: 0, cd: 0, dashT: 0, dashK: 0,
          ch: false, chT: 0, want: false, big: 0, sz: 1, hot: 0, ring: false, slip: 0, hop: null, by: null, byT: -9, walk: 0, sq: 0, trail: [],
          status: '', hi: false, botT: 0, botHold: 0, dizzy: 0, rnd: Math.random() * 6,
        });
      });
      this.phase = 'count';
      this.banner(this.round === 1 ? 'Μείνε πάνω στην πίστα!' : this.round === 2 ? 'Γύρος 2: έρχονται κύματα!' : `Γύρος ${this.round}`, '#fff');
      this.countdown(() => { this.phase = 'go'; this.changed(); });
      this.changed();
    }

    // ---------- χειρισμός ----------
    input(part, msg) {
      if (!part) return;
      if (msg.type === 'joy') {
        let jx = +msg.x || 0, jy = +msg.y || 0;
        const l = len(jx, jy); if (l > 1) { jx /= l; jy /= l; }
        part.jx = jx; part.jy = jy;
      } else if (msg.type === 'dash') {
        if (!part.alive) { if (msg.h !== 0) this.spray(part); } else if (msg.h === 1) this.hold(part, true); else if (msg.h === 0) this.hold(part, false); else this.dash(part, OLD_K);
      }
    }

    hold(p, on) {
      if (this.phase !== 'go' || !p.alive) return;
      if (on) { p.want = true; return; }
      p.want = false;
      if (p.ch) this.dash(p, Math.min(1, p.chT / FULL));
    }

    dash(p, k) {
      p.ch = false; p.chT = 0;
      if (this.phase !== 'go' || !p.alive || p.cd > 0 || p.hop || p.slip > 0) return;
      let dx = p.jx, dy = p.jy, l = len(dx, dy);
      if (l < 0.2) { dx = Math.cos(p.face); dy = Math.sin(p.face); l = 1; }
      const v = D_MIN + (D_MAX - D_MIN) * k;
      p.face = Math.atan2(dy, dx);
      p.vx += (dx / l) * v; p.vy += (dy / l) * v;
      p.cd = p.hot > 0 ? 0.35 : CD; p.dashT = 0.3 + 0.12 * k; p.dashK = k; p.sq = -0.5;
      this.dust(p.x, p.y, 5 + (k * 7) | 0);
      this.sfx('dash');
    }

    spray(p) { // από το νερό: ριπή προς τον πιο κοντινό που στέκεται ακόμα
      if (this.phase !== 'go' || p.cd > 0 || p.fallT < 1.1) return;
      const t = this.near(p); if (!t) return;
      const d = len(t.x - p.x, t.y - p.y) || 1;
      p.cd = SPRAY_CD; p.sq = 0.6;
      this.shots.push({ x: p.x, y: p.y, vx: ((t.x - p.x) / d) * 14, vy: ((t.y - p.y) / d) * 14, t: 0, T: (d + 1.5) / 14, p });
      this.sfx('spray');
    }

    near(p) { const f = this.parts.filter((q) => q !== p && q.alive && !q.hop); return f.length ? f.reduce((a, b) => (len(a.x - p.x, a.y - p.y) < len(b.x - p.x, b.y - p.y) ? a : b)) : null; }

    // ---------- πίστα ----------
    tileAt(x, y) {
      const r = len(x, y); if (r > R0) return null;
      let g = 0; while (r > RINGS[g + 1]) g++;
      if (!g) return this.tiles[0];
      const k = SEGS[g], a = ((Math.atan2(y, x) / (Math.PI * 2)) * k - g * 0.5 + k * 2) % k;
      return this.tiles[SEGS.slice(0, g).reduce((s, n) => s + n, 0) + Math.min(k - 1, Math.floor(a))];
    }
    solid(x, y) { const q = this.tileAt(x, y); return !!q && (q.st === 'ok' || q.st === 'crack'); }
    stands(x, y) { const e = 0.3; return this.solid(x, y) || this.solid(x + e, y) || this.solid(x - e, y) || this.solid(x, y + e) || this.solid(x, y - e); }

    collapse(dt) {
      while (this.queue.length && this.queue[0].t <= this.roundT) {
        const { q } = this.queue.shift(); q.st = 'crack'; q.t = 0; this.sfx('crack');
        if (q.ring === 3 && this.queue.length === SEGS[1] + SEGS[2] + SEGS[3]) this.banner('Η πίστα σπάει!', '#ffc93d'); if (!q.ring) this.banner('Σπάει και η μέση!', '#ff8a4a');
      }
      for (const q of this.tiles) if (q.st === 'crack' && q.t > CRACK) {
        q.st = 'fall'; q.t = 0; this.stale = true;
        const a = (q.a0 + q.a1) / 2, r = (RINGS[q.ring] + RINGS[q.ring + 1]) / 2;
        this.after(0.32, () => { this.splash(Math.cos(a) * r, Math.sin(a) * r, 0.8); });
        this.sfx('thud');
      }
    }

    // ---------- υπολογιστής ----------
    bot(p, dt) {
      if (p.ch && (p.botHold -= dt) <= 0) return this.hold(p, false);
      p.botT -= dt;
      if (p.botT > 0) return;
      p.botT = 0.12;
      const r = len(p.x, p.y) || 1, t = this.near(p), here = this.tileAt(p.x, p.y);
      if (!p.alive) { p.jx = p.jy = 0; if (t) { p.jx = t.x; p.jy = t.y; const l = len(p.jx, p.jy) || 1; p.jx /= l; p.jy /= l; } if (Math.random() < 0.05) this.spray(p); return; }
      if (!t) { p.jx = p.jy = 0; return; }
      let dx = t.x - p.x, dy = t.y - p.y;
      const d = len(dx, dy) || 1; dx /= d; dy /= d;
      const it = this.items.find((i) => i.kind !== 'banana' && i.z < 5 && len(i.x - p.x, i.y - p.y) < Math.min(6, d + 1));
      if (it) { const l = len(it.x - p.x, it.y - p.y) || 1; dx = (it.x - p.x) / l; dy = (it.y - p.y) / l; }
      const px = p.x + p.vx * 0.3, py = p.y + p.vy * 0.3, risky = (here && here.st === 'crack') || !this.stands(px, py) || !this.stands(p.x + (p.x / r) * 1.4, p.y + (p.y / r) * 1.4);
      if (risky) { dx = dx * 0.4 - (p.x / r) * 1.6; dy = dy * 0.4 - (p.y / r) * 1.6; }
      for (const b of this.items) if (b.kind === 'banana') { const l = len(b.x - p.x, b.y - p.y); if (l < 2.4 && l > 0) { dx -= ((b.x - p.x) / l) * 0.9; dy -= ((b.y - p.y) / l) * 0.9; } }
      dx += U.rand(-0.3, 0.3); dy += U.rand(-0.3, 0.3);
      const l = len(dx, dy) || 1;
      p.jx = (dx / l) * 0.85; p.jy = (dy / l) * 0.85;
      if (!p.ch && !it && !risky && d < 5.5 && p.cd <= 0 && Math.random() < 0.3) { p.botHold = U.rand(0.12, 0.8); this.hold(p, true); }
    }

    // ---------- εξέλιξη ----------
    update(dt) {
      this.effects(dt);
      if (this.freeze > 0) { this.freeze -= dt; return; }
      if (this.slow > 0) { this.slow -= dt; dt *= 0.35; }
      const go = this.phase === 'go', live = go || this.phase === 'end';
      if (go) { this.roundT += dt; this.collapse(dt); this.drops(dt); this.sea(dt); } else this.tilt *= Math.exp(-3 * dt);
      for (const q of this.tiles) if (q.st !== 'ok') { q.t += dt; if (q.st === 'fall' && q.t > 1.3) q.st = 'gone'; }
      for (const p of this.parts) this.move(p, dt, go, live);
      if (live) this.collide();
      this.spraying(dt);
      if (!go) return;
      for (const p of this.parts) if (p.alive && !p.hop && !this.stands(p.x, p.y)) this.fall(p);
      const alive = this.parts.filter((p) => p.alive);
      if ((alive.length <= 1 && this.parts.length > 1) || !alive.length) this.endRound(alive[0] || this.fallen[this.fallen.length - 1]);
    }

    move(p, dt, go, live) {
      p.sq += (0 - p.sq) * Math.min(1, dt * 9); p.cd = Math.max(0, p.cd - dt); p.dizzy = Math.max(0, p.dizzy - dt);
      if (p.bot && go) this.bot(p, dt);
      if (!p.alive) return this.swim(p, dt, go);
      p.sz += ((p.big > 0 ? 1.4 : 1) - p.sz) * Math.min(1, dt * 7);
      if (!live) return;
      if (p.hop) { // το σωσίβιο τον πετά πίσω στην πίστα
        const h = p.hop, k = Math.min(1, (h.t += dt) / 0.9); p.x = h.x * (1 - k); p.y = h.y * (1 - k); p.vx = p.vy = 0;
        if (k >= 1) { p.hop = null; p.sq = 1; this.dust(p.x, p.y, 12); this.sfx('thud'); }
        return;
      }
      if (go) {
        for (const k of ['big', 'hot']) if (p[k] > 0 && (p[k] -= dt) <= 0) { p[k] = 0; this.changed(); }
        if (p.want && !p.ch && p.cd <= 0 && !(p.slip > 0)) { p.ch = true; p.chT = 0; this.sfx('charge'); }
        if (p.ch) { p.chT += dt; if (p.chT > HOLD_MAX) { p.want = false; this.dash(p, 1); } }
      }
      const slip = p.slip > 0, f = go && !slip ? (p.ch ? 0.35 : p.hot > 0 ? 1.25 : 1) : 0;
      if (slip) { p.slip -= dt; p.face += dt * 13; if (p.slip <= 0) p.dizzy = 0.5; }
      p.vx += (p.jx * ACC * f + this.tilt * WAVE_F) * dt; p.vy += p.jy * ACC * f * dt;
      const d = Math.exp(-(slip ? 0.7 : p.ch ? 4 : DAMP) * dt); p.vx *= d; p.vy *= d;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.dashT = Math.max(0, p.dashT - dt);
      if (!slip && go && len(p.jx, p.jy) > 0.2) { let q = Math.atan2(p.jy, p.jx) - p.face; q = Math.atan2(Math.sin(q), Math.cos(q)); p.face += q * Math.min(1, dt * 16); }
      p.walk += len(p.vx, p.vy) * dt * 1.5;
      if (p.dashT > 0) p.trail.push({ x: p.x, y: p.y, t: 0 });
      if (p.hot > 0 && Math.random() < dt * 22) this.bits.push({ x: p.x + U.rand(-0.5, 0.5), y: p.y, z: U.rand(0.3, 1.8), vx: 0, vy: 0, vz: 2.2, r: U.rand(0.1, 0.2), c: U.pick(['#ffb03a', '#ff6a2a', '#ffe07a']), t: 0, T: 0.5, g: 0 });
    }

    swim(p, dt, go) {
      p.fallT += dt;
      if (p.fallT < 0.5) { p.x += p.vx * dt * 0.5; p.y += p.vy * dt * 0.5; return; }
      const r = len(p.x, p.y) || 1; let a = Math.atan2(p.y, p.x);
      if (go && len(p.jx, p.jy) > 0.25) { let d = Math.atan2(p.jy, p.jx) - a; d = Math.atan2(Math.sin(d), Math.cos(d)); a += U.clamp(d, -1, 1) * Math.min(1, dt * 1.9); if (Math.abs(d) > 0.1) p.walk += dt * 5; }
      for (const o of this.parts) if (o !== p && !o.alive && o.fallT > 0.5) { // να μην κολυμπούν ο ένας πάνω στον άλλο
        let d = a - Math.atan2(o.y, o.x); d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < 0.24) a += ((d || this.parts.indexOf(p) - this.parts.indexOf(o)) > 0 ? 1 : -1) * dt * 0.9;
      }
      const q = r + (SWIM_R - r) * Math.min(1, dt * 3);
      p.x = Math.cos(a) * q; p.y = Math.sin(a) * q; p.face = a + Math.PI;
    }

    rad(p) { return p.sz * PR; }
    mass(p) { return (p.big > 0 ? 2 : 1) * (p.dashT > 0 ? 1.2 + 0.6 * p.dashK : p.ch ? 1.35 : 1); }

    collide() {
      const A = this.parts.filter((p) => p.alive && !p.hop);
      for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) {
        const a = A[i], b = A[j], R = this.rad(a) + this.rad(b);
        let dx = b.x - a.x, dy = b.y - a.y; const dist = len(dx, dy);
        if (dist >= R || dist === 0) continue;
        dx /= dist; dy /= dist;
        const ov = R - dist;
        a.x -= (dx * ov) / 2; a.y -= (dy * ov) / 2; b.x += (dx * ov) / 2; b.y += (dy * ov) / 2;
        const va = a.vx * dx + a.vy * dy, vb = -(b.vx * dx + b.vy * dy), vn = va + vb;
        if (vn <= 0) continue;
        const ma = this.mass(a), mb = this.mass(b), J = (1.3 * vn) / (1 / ma + 1 / mb);
        a.vx -= (J / ma) * dx; a.vy -= (J / ma) * dy; b.vx += (J / mb) * dx; b.vy += (J / mb) * dy;
        if (vn < 2.5) continue;
        // ποιος έσπρωξε ποιον
        const hit = (p, by, ux, uy) => {
          p.by = by; p.byT = this.time;
          if (by.dashT > 0 && !(p.dashT > 0) && Math.cos(p.face) * ux + Math.sin(p.face) * uy > 0.55) { p.vx *= 1.25; p.vy *= 1.25; this.say(p.x, p.y, 'Πισώπλατα!', '#ffd76a'); }
          if (p.ch && vn > 6) { p.ch = false; p.want = false; }
          if (p.p) this.sendTo(p, { type: 'fx', text: '', vib: [Math.min(120, 20 + vn * 5) | 0] });
        };
        if (va > vb * 0.6) hit(b, a, dx, dy);
        if (vb > va * 0.6) hit(a, b, -dx, -dy);
        const k = Math.min(1, vn / 24), X = (a.x + b.x) / 2, Y = (a.y + b.y) / 2;
        a.sq = b.sq = 0.4 + k; if (vn > 12) { (va > vb ? b : a).dizzy = 0.6; this.freeze = 0.05 + 0.05 * k; }
        this.shake = Math.max(this.shake, k * 0.9);
        this.bursts.push({ x: X, y: Y, t: 0, k });
        this.dust(X, Y, 4 + (k * 12) | 0);
        this.sfx(vn > 10 ? 'thud' : 'bump');
      }
    }

    fall(p) {
      const by = p.by && this.time - p.byT < CREDIT && p.by !== p ? p.by : null;
      this.splash(p.x, p.y, 1.4); this.sfx('splash');
      p.ch = p.want = false; p.chT = 0; p.slip = 0;
      if (p.ring) {
        p.ring = false; p.hop = { x: p.x, y: p.y, t: 0 }; p.by = null;
        this.say(p.x, p.y, 'Το σωσίβιο έσωσε!', '#ffd0d3'); this.sfx('slip');
        this.fx(p, 'Σε έσωσε το σωσίβιο!', [60, 40, 60]); return this.changed();
      }
      p.alive = false; p.fallT = 0; p.big = p.hot = 0; p.sz = 1; p.cd = 1.2; this.fallen.push(p); p.status = 'Στο νερό';
      this.shake = Math.max(this.shake, 0.5);
      const left = this.parts.filter((q) => q.alive).length;
      if (left <= 1) this.slow = 1.1;
      if (by) { by.kos++; this.say(p.x, p.y, `${by.name}: τι σπρωξιά!`, by.color.hex); this.fx(by, `${p.name}: στο νερό!`, [50, 40, 90], left > 1); }
      this.fx(p, 'Έπεσες στο νερό!', [250]);
      this.changed();
    }

    endRound(w) {
      this.phase = 'end'; this.endT = this.time;
      this.queue = []; this.items = []; this.tiles.forEach((q) => { if (q.st === 'crack' || !q.ring) q.st = 'ok'; }); // η μέση μένει, για να πανηγυρίσει ο νικητής
      this.stale = true;
      w.hi = true; w.status = 'Νικά τον γύρο'; w.vx *= 0.3; w.vy *= 0.3; w.ch = false; w.slip = 0; w.dizzy = 0; w.face = Math.PI / 2;
      if (w.alive && !this.stands(w.x + w.vx * 0.5, w.y + w.vy * 0.5)) w.vx = w.vy = 0;
      this.parts.forEach((p) => { p.jx = p.jy = 0; p.want = false; });
      this.floats = [];
      this.banner(`Γύρος για: ${w.name}!`, w.color.hex);
      this.sfx('point');
      this.fx(w, 'Κέρδισες τον γύρο!', [60, 40, 140], true);
      this.award(w, 3.2);
    }

    // ---------- δωράκια, κύμα, νερό ----------
    drops(dt) {
      if ((this.itemT -= dt) <= 0 && this.items.length < 3) {
        this.itemT = U.rand(4.5, 7);
        const ok = this.tiles.filter((q) => q.st === 'ok' && q.ring < 3); if (!ok.length) return;
        const q = U.pick(ok), a = U.rand(q.a0, q.a1), r = U.rand(RINGS[q.ring] + 0.5, RINGS[q.ring + 1] - 0.5);
        this.items.push({ kind: U.pick(['rice', 'chili', 'ring', 'banana', 'rice', 'chili']), x: Math.cos(a) * r, y: Math.sin(a) * r, z: 15, t: 0 });
      }
      this.items = this.items.filter((i) => {
        if (i.z > 0) { i.z = Math.max(0, i.z - 13 * dt); if (!i.z) { i.t = 0; this.dust(i.x, i.y, 6); this.sfx('bounce'); } }
        i.t += dt;
        if (!this.solid(i.x, i.y)) { this.splash(i.x, i.y, 0.5); return false; }
        if (i.z < 1) for (const p of this.parts) if (p.alive && !p.hop && len(p.x - i.x, p.y - i.y) < this.rad(p) + 0.45) { this.take(p, i); return false; }
        return i.z > 0 || i.t < 9;
      });
    }

    take(p, i) {
      const k = ITEMS[i.kind];
      if (i.kind === 'banana') { p.slip = 1; p.ch = p.want = false; const v = len(p.vx, p.vy); if (v < 9 && v > 0.1) { p.vx *= 9 / v; p.vy *= 9 / v; } this.sfx('slip'); } else {
        if (i.kind === 'rice') p.big = k.T; else if (i.kind === 'chili') { p.hot = k.T; p.cd = 0; } else p.ring = true;
        this.sfx('pwr');
      }
      this.say(p.x, p.y, k.t, k.c); this.fx(p, i.kind === 'banana' ? 'Μπανανόφλουδα!' : k.t, [30, 30, 60]); this.changed();
    }

    sea(dt) {
      if (!this.wave && this.roundT > this.waveT) { this.wave = { d: Math.random() < 0.5 ? -1 : 1, t: 0 }; this.waveT = this.roundT + WAVE_GAP; this.sfx('wave'); this.say(0, -3, 'Κύμα!', '#bff2ff', 1.7); }
      const w = this.wave; if (w && (w.t += dt) > WAVE_WARN + WAVE_T) this.wave = null;
      const to = this.wave && w.t > WAVE_WARN ? w.d * Math.sin(((w.t - WAVE_WARN) / WAVE_T) * Math.PI) * 1.4 : 0;
      this.tilt += (to - this.tilt) * Math.min(1, dt * 6);
    }

    spraying(dt) {
      this.shots = this.shots.filter((s) => {
        s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt;
        this.bits.push({ x: s.x, y: s.y, z: this.shotZ(s), vx: s.vx * 0.2 + U.rand(-1, 1), vy: s.vy * 0.2 + U.rand(-1, 1), vz: 0, r: U.rand(0.07, 0.16), c: '#d8f6ff', t: 0, T: 0.4, g: 12 });
        for (const p of this.parts) if (p.alive && !p.hop && len(p.x - s.x, p.y - s.y) < this.rad(p) + 0.45) {
          const m = p.big > 0 ? 2 : 1; p.vx += (s.vx / 14) * 8.5 / m; p.vy += (s.vy / 14) * 8.5 / m; p.by = s.p; p.byT = this.time; p.sq = 0.7;
          this.splash(p.x, p.y, 0.6, 1); this.sfx('splat'); this.fx(p, 'Σε έβρεξαν!', [40]); return false;
        }
        return s.t < s.T;
      });
    }
    shotZ(s) { const k = s.t / s.T; return 0.6 + 4 * k * (1 - k) * 1.6; }

    dust(x, y, n) { for (let i = 0; i < n; i++) { const a = U.rand(0, 6.28), v = U.rand(1, 5); this.bits.push({ x, y, z: 0.1, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: U.rand(0.5, 2.5), r: U.rand(0.12, 0.34), c: U.pick(['#e9cf9c', '#d6b27a', '#f6e6c2']), t: 0, T: U.rand(0.3, 0.7), g: 4, soft: 1 }); } }
    splash(x, y, k, dry) {
      if (!dry) this.waves.push({ x, y, t: 0, k });
      for (let i = 0; i < 26 * k; i++) { const a = U.rand(0, 6.28), v = U.rand(0.5, 4) * k; this.bits.push({ x, y, z: dry ? 1.2 : -TH, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: U.rand(3, 10) * Math.sqrt(k), r: U.rand(0.06, 0.2), c: U.pick(['#ffffff', '#d3f5ff', '#8fdcf5']), t: 0, T: U.rand(0.6, 1.1), g: 17 }); }
      if (this.bits.length > 260) this.bits.splice(0, this.bits.length - 260);
    }
    say(x, y, text, c, k) { this.floats.push({ x, y, text, c, k: k || 1, t: 0 }); }

    effects(dt) {
      this.shake = Math.max(0, this.shake - dt * 2.4);
      for (const b of this.bits) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vz -= b.g * dt; b.z += b.vz * dt; if (b.soft && b.z < 0) b.z = 0; }
      this.bits = this.bits.filter((b) => b.t < b.T);
      for (const [k, T] of [['waves', 1.5], ['floats', 1.4], ['bursts', 0.4]]) { for (const s of this[k]) s.t += dt; this[k] = this[k].filter((s) => s.t < T); }
      for (const p of this.parts) { for (const s of p.trail) s.t += dt; p.trail = p.trail.filter((s) => s.t < 0.16); }
    }

    ctrl(p) {
      const b = { mode: 'joy', scoreText: `Γύροι ${p.score} από ${this.WIN}`, btn: 'ΩΘΗΣΗ', hold: FULL * 1000, cdMs: CD * 1000 };
      if (this.phase === 'go' && p.alive) return { ...b, active: true, cdMs: (p.hot > 0 ? 0.35 : CD) * 1000, hint: [p.big > 0 && 'Γίγαντας', p.hot > 0 && 'Καυτερή: ορμάς συνέχεια', p.ring && 'Έχεις σωσίβιο'].filter(Boolean).join(' · ') || 'Κράτα «ΩΘΗΣΗ» για δύναμη, άφησε για να ορμήσεις' };
      if (this.phase === 'go') return { ...b, active: true, hold: 0, btn: 'ΝΕΡΟ', water: true, cdMs: SPRAY_CD * 1000, hint: 'Κολύμπα γύρω και πέτα νερό στους άλλους' };
      return { ...b, active: false, label: this.phase === 'count' ? 'Ετοιμάσου!' : 'Τέλος γύρου', sub: 'Κράτα «ΩΘΗΣΗ» για δύναμη, άφησε για να ορμήσεις' };
    }

    finish(w) {
      this.celebrate(w.color.hex); this.sfx('win');
      const rank = [...this.parts].sort((a, b) => b.score - a.score || b.kos - a.kos), top = [...this.parts].sort((a, b) => b.kos - a.kos)[0];
      this.h.onOver && this.h.onOver({
        winner: w, stats: top.kos ? `Πιο δυνατό σπρώξιμο: ${top.name}, ${top.kos} στο νερό` : `Κέρδισε ${this.WIN} γύρους`,
        rank: rank.map((q) => ({ name: q.name, color: q.color, st: `${q.score} ${q.score === 1 ? 'γύρος' : 'γύροι'} · έριξε ${q.kos}` })),
      });
    }

    // ---------- σχεδίαση ----------
    view() {
      const s = Math.min((this.W * 0.42) / R0, (this.H * 0.302) / (R0 * TILT));
      return { s, cx: this.W / 2, cy: this.H * 0.482 + Math.sin(this.time * 1.3) * s * 0.06 };
    }
    P(v, X, Y, Z = 0) { return { x: v.cx + X * v.s, y: v.cy + Y * v.s * TILT - Z * v.s }; }

    path(x, q, s, grow = 0) { // περίγραμμα κομματιού γύρω από το (0,0)
      const r0 = RINGS[q.ring], r1 = RINGS[q.ring + 1] + (q.ring < 3 ? grow : 0);
      if (!q.ring) { x.moveTo(r1 * s, 0); x.ellipse(0, 0, r1 * s, r1 * s * TILT, 0, 0, Math.PI * 2); x.closePath(); return; }
      const e = grow / r1;
      x.moveTo(Math.cos(q.a0 - e) * r1 * s, Math.sin(q.a0 - e) * r1 * s * TILT);
      x.ellipse(0, 0, r1 * s, r1 * s * TILT, 0, q.a0 - e, q.a1 + e);
      x.ellipse(0, 0, r0 * s, r0 * s * TILT, 0, q.a1 + e, q.a0 - e, true); x.closePath();
    }

    sides(x, list, s) { // πλευρά: άχυρο πάνω, πηλός, σκούρο κάτω
      const n = Math.max(6, Math.round((TH * s) / 2)), y = (TH * s) / n;
      for (let i = n; i > 0; i--) {
        const k = i / n; x.save(); x.translate(0, i * y); x.beginPath(); list.forEach((q) => this.path(x, q, s, 0.02));
        x.fillStyle = k < 0.22 ? (i % 2 ? '#c99b4e' : '#e2ba6c') : U.shade('#a8703a', -0.55 * k); x.fill(); x.restore();
      }
    }
    top(x, list, s) {
      const R = R0 * s * 1.012; // λίγο μεγαλύτερη, να μη φαίνεται η άκρη της εικόνας
      x.save(); x.beginPath(); list.forEach((q) => this.path(x, q, s, 0.02)); x.clip();
      if (art.disc) x.drawImage(art.disc, -R, -R * TILT, R * 2, R * 2 * TILT); else { x.fillStyle = '#e4bb78'; x.fillRect(-R, -R, R * 2, R * 2); }
      x.restore();
    }

    platform(v) { // όλη η πίστα σε έναν κρυφό καμβά· ξαναζωγραφίζεται μόνο όταν πέφτει κομμάτι
      const s = v.s, key = `${s.toFixed(2)}|${!!art.disc}`;
      if (!this.stale && this.plat && this.platKey === key) return this.plat;
      const pad = s * 0.5, w = Math.ceil((R0 * s + pad) * 2), h = Math.ceil(R0 * s * TILT * 2 + TH * s + pad * 2);
      const c = this.plat || document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d'), list = this.tiles.filter((q) => q.st === 'ok' || q.st === 'crack');
      c.ox = w / 2; c.oy = R0 * s * TILT + pad;
      x.save(); x.translate(c.ox, c.oy);
      this.sides(x, list, s);
      x.globalCompositeOperation = 'source-atop'; const g = x.createLinearGradient(-R0 * s, 0, R0 * s, 0);
      g.addColorStop(0, 'rgba(255,220,160,.28)'); g.addColorStop(0.35, 'rgba(255,220,160,.1)'); g.addColorStop(1, 'rgba(30,8,30,.4)'); x.fillStyle = g; x.fillRect(-w, -h, w * 2, h * 2);
      x.globalCompositeOperation = 'source-over';
      this.top(x, list, s);
      x.lineWidth = Math.max(1, s * 0.035); x.strokeStyle = 'rgba(96,52,18,.34)'; x.beginPath(); list.forEach((q) => q.ring && this.path(x, q, s)); x.stroke();
      x.restore();
      this.stale = false; this.platKey = key; return (this.plat = c);
    }

    fallingTile(v, q) {
      const x = this.ctx, a = (q.a0 + q.a1) / 2, k = q.t, X = Math.cos(a) * k * 0.7 * v.s, Y = (Math.sin(a) * k * 0.5 + 7 * k * k) * v.s;
      if (k > 0.75) return;
      x.save(); x.globalAlpha = Math.min(1, (0.75 - k) * 5); x.translate(v.cx + X, v.cy + Y); this.sides(x, [q], v.s); this.top(x, [q], v.s); x.restore();
    }

    crackTile(v, q) {
      const x = this.ctx, k = Math.min(1, q.t / CRACK), j = v.s * 0.05 * k, blink = 0.5 + 0.5 * Math.sin(q.t * (8 + 14 * k));
      x.save(); x.translate(v.cx + U.rand(-j, j), v.cy + U.rand(-j, j)); this.top(x, [q], v.s);
      x.beginPath(); this.path(x, q, v.s); x.fillStyle = `rgba(44,14,4,${0.28 + 0.3 * k})`; x.fill(); x.fillStyle = `rgba(255,190,40,${0.5 * blink * (0.4 + 0.6 * k)})`; x.fill();
      x.save(); x.clip(); x.strokeStyle = 'rgba(40,14,2,.95)'; x.lineWidth = v.s * 0.13; x.lineJoin = 'round'; x.beginPath();
      const r0 = RINGS[q.ring], r1 = RINGS[q.ring + 1], n = 5;
      for (let c = 0; c < 3; c++) for (let i = 0; i <= n; i++) { // σταθερές ρωγμές ανά κομμάτι
        const h = Math.sin(q.i * 7.3 + c * 3.1 + i * 12.9 + q.ring) * 0.13, a = q.a0 + (q.a1 - q.a0) * (0.22 + c * 0.28 + h), r = r0 + ((r1 - r0) * i * Math.min(1, k * 1.6 + 0.2)) / n;
        x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r * v.s, Math.sin(a) * r * v.s * TILT);
      }
      x.stroke(); x.restore(); x.lineWidth = v.s * 0.1; x.strokeStyle = `rgba(255,236,170,${0.35 + 0.65 * blink})`; x.beginPath(); this.path(x, q, v.s); x.stroke(); x.restore();
    }

    draw() {
      const x = this.ctx, W = this.W, H = this.H, vh = this.vh, v = this.view();
      this.water(v);
      x.save();
      if (this.shake > 0) x.translate(U.rand(-1, 1) * this.shake * vh, U.rand(-1, 1) * this.shake * vh);
      x.translate(v.cx, v.cy); x.rotate(this.tilt * 0.035); x.translate(-v.cx, -v.cy);
      // ό,τι είναι πίσω από την πίστα, η πίστα, μετά όσα είναι πάνω και μπροστά
      const wet = this.parts.filter((p) => !p.alive), back = (o) => o.y < 0;
      for (const w of this.waves) this.ripple(v, w);
      for (const q of this.tiles) if (q.st === 'fall' && Math.sin((q.a0 + q.a1) / 2) < 0) this.fallingTile(v, q);
      wet.filter(back).sort((a, b) => a.y - b.y).forEach((p) => this.wrestler(v, p));
      const c = this.platform(v); x.drawImage(c, v.cx - c.ox, v.cy - c.oy);
      for (const q of this.tiles) if (q.st === 'crack') this.crackTile(v, q); else if (q.st === 'fall' && Math.sin((q.a0 + q.a1) / 2) >= 0) this.fallingTile(v, q);
      const dry = this.parts.filter((p) => p.alive);
      for (const p of dry) this.mark(v, p);
      [...dry, ...this.items.map((i) => Object.assign(i, { item: true }))].sort((a, b) => a.y - b.y).forEach((o) => (o.item ? this.item(v, o) : this.wrestler(v, o)));
      wet.filter((p) => !back(p)).sort((a, b) => a.y - b.y).forEach((p) => this.wrestler(v, p));
      this.particles(v);
      for (const p of this.parts) this.tag(v, p);
      for (const f of this.floats) {
        const k = f.t / 1.4, q = this.P(v, f.x, f.y, 3.2 + k * 1.6), z = vh * 3.6 * f.k * U.easeOutBack(Math.min(1, f.t * 5));
        x.font = this.font(z); const hw = x.measureText(f.text).width / 2 + vh * 2;
        x.globalAlpha = Math.min(1, (1 - k) * 3); this.text(f.text, U.clamp(q.x, hw, W - hw), Math.max(vh * 27, q.y), z, f.c);
      }
      x.globalAlpha = 1; x.restore();
      if (this.phase === 'count' || (this.phase === 'go' && this.time - this.countT < 3.7)) this.drawCount(this.countT, 'ΣΠΡΩΞΕ!');
      this.cards();
    }

    water(v) {
      const x = this.ctx, W = this.W, H = this.H, im = art.bg;
      if (im) { const z = Math.max(W / im.width, H / im.height) * 1.02, w = im.width * z, h = im.height * z; x.drawImage(im, (W - w) / 2, 0, w, h); } else { x.fillStyle = '#23a9c4'; x.fillRect(0, 0, W, H); }
      const sky = x.createLinearGradient(0, 0, 0, this.vh * 11); sky.addColorStop(0, 'rgba(6,22,40,.72)'); sky.addColorStop(1, 'rgba(6,22,40,0)'); x.fillStyle = sky; x.fillRect(0, 0, W, this.vh * 11); // να διαβάζονται ο τίτλος και το δωμάτιο
      // σκιά και κυματάκια γύρω από την πίστα
      const y = v.cy + TH * v.s;
      x.fillStyle = 'rgba(0,50,80,.3)'; x.save(); x.translate(v.cx + v.s * 0.5, y + v.s * 0.5); x.beginPath(); this.tiles.forEach((q) => (q.st === 'ok' || q.st === 'crack') && this.path(x, q, v.s, 0.02)); x.fill(); x.restore();
      for (let k = 0; k < 3; k++) { const f = (this.time * 0.22 + k / 3) % 1, r = (R0 + 0.1 + f * 2.6) * v.s; x.strokeStyle = `rgba(255,255,255,${0.42 * (1 - f) * Math.min(1, f * 8)})`; x.lineWidth = v.s * 0.1 * (1.3 - f); x.beginPath(); x.ellipse(v.cx, y, r, r * TILT, 0, 0, 7); x.stroke(); }
      const w = this.wave; if (!w) return;
      // το κύμα περνά από τη μια πλευρά στην άλλη
      const k = w.t / (WAVE_WARN + WAVE_T * 0.7), X = W / 2 + w.d * (k * 2 - 1) * W * 0.75, b = v.s * 2.6;
      if (k > 1) return;
      x.save(); x.translate(X, 0); x.scale(w.d, 1);
      const g = x.createLinearGradient(-b * 1.6, 0, b * 0.6, 0); g.addColorStop(0, 'rgba(10,120,160,0)'); g.addColorStop(0.65, 'rgba(12,110,150,.6)'); g.addColorStop(1, 'rgba(120,220,240,.8)');
      x.fillStyle = g; x.beginPath(); const top = H * 0.2; x.moveTo(-b * 1.6, top);
      const n = 48, edge = (i) => [b * (0.3 + 0.16 * Math.sin(i * 0.42 + this.time * 5) + 0.07 * Math.sin(i * 1.1 - this.time * 3)), top + ((H - top) * i) / n];
      for (let i = 0; i <= n; i++) x.lineTo(...edge(i)); x.lineTo(-b * 1.6, H); x.closePath(); x.fill();
      x.lineJoin = 'round'; for (const [o, l, c] of [[-0.24, 0.3, 'rgba(255,255,255,.45)'], [0, 0.34, 'rgba(255,255,255,.95)']]) { x.beginPath(); for (let i = 0; i <= n; i++) { const [ex, ey] = edge(i); x[i ? 'lineTo' : 'moveTo'](ex + o * b, ey); } x.lineWidth = v.s * l; x.strokeStyle = c; x.stroke(); }
      x.restore();
    }

    ripple(v, w) {
      const x = this.ctx, q = this.P(v, w.x, w.y, -TH), t = w.t / 1.5;
      for (const k of [1, 1.7]) { const r = v.s * w.k * (0.6 + t * 2.2 * k); x.strokeStyle = `rgba(255,255,255,${0.85 * (1 - t)})`; x.lineWidth = v.s * 0.14 * (1 - t) + 1; x.beginPath(); x.ellipse(q.x, q.y, r, r * TILT, 0, 0, 7); x.stroke(); }
    }

    mark(v, p) { // σκιά και δαχτυλίδι στα πόδια: χρώμα παίκτη, δύναμη όσο κρατά το κουμπί
      const x = this.ctx, q = this.P(v, p.x, p.y), r = v.s * p.sz * PR, c = p.color.hex, air = p.hop ? 0.5 : 1;
      x.fillStyle = `rgba(60,26,4,${0.36 * air})`; x.beginPath(); x.ellipse(q.x + r * 0.12, q.y + r * 0.05, r * 0.98 * air, r * TILT * 0.95 * air, 0, 0, 7); x.fill();
      if (p.hop) return;
      x.lineWidth = v.s * 0.13; x.strokeStyle = U.rgba(c, 0.95); x.beginPath(); x.ellipse(q.x, q.y, r, r * TILT, 0, 0, 7); x.stroke();
      // βέλος: πού κοιτά
      const a = p.face, tip = (d, o) => [q.x + Math.cos(a + o) * r * d, q.y + Math.sin(a + o) * r * d * TILT], k = p.ch ? Math.min(1, p.chT / FULL) : 0, L = 1.5 + k;
      x.fillStyle = k >= 1 ? '#fff' : c; x.strokeStyle = U.INK; x.lineWidth = this.lw * 0.8; x.beginPath(); x.moveTo(...tip(L, 0)); x.lineTo(...tip(1.1, 0.36)); x.lineTo(...tip(1.1, -0.36)); x.closePath(); x.fill(); x.stroke();
      if (k > 0) {
        x.lineCap = 'round'; x.lineWidth = v.s * 0.34; x.strokeStyle = 'rgba(30,12,4,.55)'; x.beginPath(); x.ellipse(q.x, q.y, r * 1.2, r * 1.2 * TILT, 0, 0, 7); x.stroke();
        x.lineWidth = v.s * 0.24; x.strokeStyle = k >= 1 ? (Math.sin(this.time * 30) > 0 ? '#fff' : '#ff5a2a') : k > 0.55 ? '#ff9a2a' : '#ffe07a';
        x.beginPath(); x.ellipse(q.x, q.y, r * 1.2, r * 1.2 * TILT, 0, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); x.stroke(); x.lineCap = 'butt';
      }
    }

    sprite(p, pose, X, Y, h, flip, rot, sx, sy) {
      const x = this.ctx, im = art[p.hero];
      x.save(); x.translate(X, Y); x.rotate(rot); x.scale((flip ? -1 : 1) * sx, sy);
      if (im) x.drawImage(im, (pose % 4) * CELL, (pose >> 2) * CELL, CELL, CELL, -h / 2, -h * 0.95, h, h);
      else { x.fillStyle = p.color.hex; x.strokeStyle = U.INK; x.lineWidth = this.lw; x.beginPath(); x.arc(0, -h * 0.35, h * 0.33, 0, 7); x.fill(); x.stroke(); }
      x.restore();
    }

    pose(p) { // από ποια πλευρά φαίνεται, ανάλογα με το πού κοιτά
      const e = Math.atan2(Math.sin(p.face), Math.abs(Math.cos(p.face)) + 1e-6);
      return [U.clamp(Math.round((Math.PI / 2 - e) / (Math.PI / 4)), 0, 4), Math.cos(p.face) < 0];
    }

    wrestler(v, p) {
      const x = this.ctx, h = v.s * 4.1 * p.sz;
      let [n, flip] = this.pose(p), q, rot = 0, sx = 1 + p.sq * 0.16, sy = 1 - p.sq * 0.16;
      if (!p.alive) {
        const sink = p.fallT < 0.5 ? p.fallT / 0.5 : 1, swim = p.fallT > 1;
        if (p.fallT > 0.3 && p.fallT < 0.7) return; // βυθίστηκε για μια στιγμή
        q = this.P(v, p.x, p.y, -TH); const up = swim ? Math.min(1, (p.fallT - 1) * 3) : p.fallT < 0.5 ? 1 : 0, bob = Math.sin(this.time * 3 + p.rnd) * 0.07;
        if (swim) n = p.cd > SPRAY_CD - 0.4 ? 6 : n; else n = POSE.fall;
        const dy = swim ? h * (0.42 + (1 - up) * 0.5 - bob * 0.3) : h * (sink * 1.3 - 0.3);
        x.fillStyle = 'rgba(0,60,90,.35)'; x.beginPath(); x.ellipse(q.x, q.y, h * 0.32, h * 0.13, 0, 0, 7); x.fill();
        x.save(); x.beginPath(); x.rect(q.x - h, q.y - h * 2, h * 2, h * 2 + h * 0.02); x.clip();
        this.sprite(p, n, q.x, q.y + dy, h, flip && n < 5, swim ? Math.sin(p.walk * 2) * 0.06 : p.fallT * 3, sx, sy); x.restore();
        x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = v.s * 0.1; x.beginPath(); x.ellipse(q.x, q.y, h * (0.31 + bob * 0.2), h * 0.1, 0, 0, Math.PI); x.stroke();
        return;
      }
      const sp = len(p.vx, p.vy), w = Math.min(1, sp / 7), dir = Math.cos(p.face);
      let z = Math.abs(Math.sin(p.walk)) * 0.2 * w * (p.dashT > 0 ? 0.3 : 1);
      rot = Math.sin(p.walk) * 0.1 * w;
      if (p.hop) { const k = p.hop.t / 0.9; z = 16 * k * (1 - k); rot = k * Math.PI * 4; n = POSE.fall; flip = false; }
      else if (this.phase === 'end' && p.hi) { n = POSE.win; flip = false; z = Math.abs(Math.sin((this.time - this.endT) * 7)) * 0.7; rot = Math.sin((this.time - this.endT) * 3.5) * 0.08; }
      else if (p.dizzy > 0) { n = POSE.dizzy; flip = false; rot = Math.sin(this.time * 18) * 0.08; }
      else if (p.ch) { const k = Math.min(1, p.chT / FULL); rot = -dir * 0.16 * k; sy *= 1 - 0.1 * k; sx *= 1 + 0.1 * k; if (k >= 1) rot += U.rand(-0.03, 0.03); }
      else if (p.dashT > 0) rot = dir * 0.22;
      else if (this.phase === 'count') z = Math.max(0, Math.sin(this.time * 4 + p.rnd)) * 0.12;
      for (const t of p.trail) { q = this.P(v, t.x, t.y); x.globalAlpha = 0.28 * (1 - t.t / 0.16); this.sprite(p, n, q.x, q.y + h * 0.06, h, flip, rot, sx, sy); }
      x.globalAlpha = 1; q = this.P(v, p.x, p.y, z);
      this.sprite(p, n, q.x, q.y + h * 0.06, h, flip, rot, sx, sy);
      if (p.ring && art.ring) { const a = this.time * 2.4, o = v.s * 1.1; x.drawImage(art.ring, q.x + Math.cos(a) * v.s * 1.3 - o / 2, q.y - h * 0.4 + Math.sin(a) * v.s * 0.5 - o / 2, o, o); }
    }

    tag(v, p) {
      const x = this.ctx, vh = this.vh, hop = p.hop ? 16 * (p.hop.t / 0.9) * (1 - p.hop.t / 0.9) : 0;
      if (!p.alive && p.fallT < 1) return;
      const q = this.P(v, p.x, p.y, p.alive ? 3.75 * p.sz + hop : 1.9);
      x.globalAlpha = p.alive ? 1 : 0.85; this.text(p.name, q.x, Math.max(vh * 2, q.y), vh * 2.5, U.shade(p.color.hex, 0.25), { sw: vh * 0.6 }); x.globalAlpha = 1;
    }

    item(v, i) {
      const x = this.ctx, q = this.P(v, i.x, i.y), s = v.s * 1.75, im = art[i.kind], k = Math.max(0.35, 1 - i.z / 18);
      x.fillStyle = `rgba(60,26,4,${0.4 * k})`; x.beginPath(); x.ellipse(q.x, q.y, s * 0.42 * k, s * 0.42 * TILT * k, 0, 0, 7); x.fill();
      if (i.z > 0) { x.strokeStyle = 'rgba(255,255,255,.8)'; x.lineWidth = v.s * 0.08; const r = v.s * (0.7 + i.z * 0.09); x.beginPath(); x.ellipse(q.x, q.y, r, r * TILT, 0, 0, 7); x.stroke(); }
      if (!i.z && i.t > 7 && Math.sin(this.time * 18) > 0.3) return;
      const flat = i.kind === 'banana', z = i.z + (flat || i.z ? 0 : 0.2 + Math.abs(Math.sin(this.time * 3 + i.x)) * 0.22), y = q.y - z * v.s;
      if (im) x.drawImage(im, q.x - s / 2, y - s * (flat ? 0.62 : 0.85), s, s);
    }

    particles(v) {
      const x = this.ctx;
      for (const b of this.bits) { const q = this.P(v, b.x, b.y, b.z), k = 1 - b.t / b.T, r = Math.max(0.5, b.r * v.s * (b.soft ? 1.6 - 0.6 * k : 1)); x.globalAlpha = b.soft ? k * 0.7 : Math.min(1, k * 2); x.fillStyle = b.c; x.beginPath(); x.arc(q.x, q.y, r, 0, 7); x.fill(); }
      for (const s of this.shots) { const q = this.P(v, s.x, s.y, this.shotZ(s)), r = v.s * 0.48; x.globalAlpha = 0.95; const g = x.createRadialGradient(q.x - r * 0.3, q.y - r * 0.4, r * 0.1, q.x, q.y, r); g.addColorStop(0, '#fff'); g.addColorStop(0.5, '#9fe6fa'); g.addColorStop(1, '#2a9cc8'); x.fillStyle = g; x.beginPath(); x.arc(q.x, q.y, r, 0, 7); x.fill(); }
      for (const s of this.bursts) {
        const q = this.P(v, s.x, s.y, 1.2), t = s.t / 0.4, r = v.s * (0.8 + 2.2 * s.k) * (0.4 + t * 0.8); x.globalAlpha = 1 - t;
        x.fillStyle = '#fff6cf'; U.starPath(x, q.x, q.y, r * 0.62, 0.42, s.x + t); x.fill();
        x.strokeStyle = '#ffd35a'; x.lineWidth = v.s * 0.16 * (1 - t) + 1; x.beginPath(); for (let i = 0; i < 10; i++) { const a = i * 0.628 + s.y; x.moveTo(q.x + Math.cos(a) * r * 0.8, q.y + Math.sin(a) * r * 0.8); x.lineTo(q.x + Math.cos(a) * r * 1.25, q.y + Math.sin(a) * r * 1.25); } x.stroke();
      }
      x.globalAlpha = 1;
    }

    cards() {
      const x = this.ctx, vh = this.vh, n = this.parts.length, gap = vh * 2, cw = Math.min((this.W - vh * 6 - gap * (n - 1)) / n, vh * 42), ch = vh * 10.4, Y = this.H - ch - vh * 2;
      let X = (this.W - n * cw - (n - 1) * gap) / 2;
      for (const p of this.parts) {
        const c = p.color.hex, im = art[p.hero];
        U.rr(x, X, Y, cw, ch, vh * 2); x.fillStyle = 'rgba(8,34,52,.86)'; x.fill(); x.lineWidth = vh * 0.35; x.strokeStyle = p.hi ? '#ffd35a' : 'rgba(255,255,255,.2)'; x.stroke();
        if (im) { x.save(); U.rr(x, X, Y - vh * 2, cw, ch + vh * 2, vh * 2); x.clip(); const s = vh * 14, k = p.hi ? POSE.win : !p.alive ? POSE.dizzy : 0; if (!p.alive) x.globalAlpha = 0.75; x.drawImage(im, (k % 4) * CELL, (k >> 2) * CELL, CELL, CELL, X - vh * 1.4, Y - vh * 1.6, s, s); x.restore(); }
        const L = X + vh * 12;
        x.font = this.font(vh * 2.7); let nm = p.name + (this.gone(p) ? ' (εκτός)' : ''); while (x.measureText(nm).width > cw - vh * 13.5 && nm.length > 2) nm = nm.slice(0, -2) + '…';
        this.text(nm, L, Y + vh * 2.8, vh * 2.7, U.shade(c, 0.2), { align: 'left', stroke: false });
        for (let i = 0; i < this.WIN; i++) { x.beginPath(); x.arc(L + vh * 1.2 + i * vh * 3.1, Y + vh * 5.7, vh * 1.1, 0, 7); x.fillStyle = i < p.score ? '#ffd35a' : 'rgba(255,255,255,.18)'; x.fill(); }
        this.text(p.status || `Έριξε ${p.kos}`, L, Y + vh * 8.5, vh * 2.1, '#cfe9f5', { align: 'left', stroke: false, w: 600 });
        X += cw + gap;
      }
    }
  }

  Mini.games.sumo = SumoGame;
})();
