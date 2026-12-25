// «Μπαλάκι στα ποτηράκια» — φυσική + σχεδίαση σε Canvas 2D με προοπτική
(function () {
  'use strict';
  const G = 9.8;
  const CUP_R = 0.4, CUP_RB = 0.28, CUP_H = 0.52, BALL_R = 0.11;
  const PITCH = 0.84, ROW_DZ = 0.73, APEX_Z = 3.6;
  const TABLE_HW = 1.75, TABLE_NEAR = -1.2, TABLE_FAR = APEX_Z + 3 * ROW_DZ + CUP_R + 0.35;
  const WALL_Z = TABLE_FAR + 2.0, FLOOR = -1.0;
  const START = { x: 0, y: BALL_R + 0.15, z: 0 };
  const CAM = { y: 5.0, z: -2.6, pitch: (40 * Math.PI) / 180 };
  const CP = Math.cos(CAM.pitch), SP = Math.sin(CAM.pitch);
  const VY0 = 5.2;
  const D_MIN = 1.8, D_RANGE = 5.5;
  const T_FLY = (VY0 + Math.sqrt(VY0 * VY0 + 2 * G * (START.y - CUP_H))) / G; // ως το ύψος του χείλους
  const FELT = '#0b8a57', GOLD = '#ffc21f', DRINK = '#ff9a1f';
  const BLOW = 0.4; // πόσο μετακινεί το μπαλάκι ένα «ΦΥΣΑ!» που πατήθηκε στην ώρα του
  // το τραπέζι και ο χώρος είναι ζωγραφισμένα για την ίδια ακριβώς κάμερα (καρέ 16:9)
  const scene = new Image(); scene.src = 'img/cups/table.webp';

  function rackLayout(n) {
    const rows = n === 6 ? 3 : n === 3 ? 2 : 4;
    const out = [];
    for (let r = 0; r < rows; r++)
      for (let i = 0; i <= r; i++)
        out.push({ x: (i - r / 2) * PITCH, z: APEX_Z + r * ROW_DZ, alive: true });
    return out;
  }

  function rgb(hex) {
    const n = parseInt(hex.replace('#', ''), 16);
    return [n >> 16, (n >> 8) & 255, n & 255];
  }
  function shade(hex, a) {
    let [r, g, b] = rgb(hex);
    if (a < 0) { r *= 1 + a; g *= 1 + a; b *= 1 + a; }
    else { r += (255 - r) * a; g += (255 - g) * a; b += (255 - b) * a; }
    return `rgb(${r | 0},${g | 0},${b | 0})`;
  }
  function rgba(hex, al) { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${al})`; }
  // πιο βαθύ πλαστικό, για να μη βγαίνει ροζ κάτω από τα φωτάκια
  function shade2(hex) { const c = rgb(hex), m = Math.max(...c); return '#' + c.map((v) => Math.round(v === m ? v * 0.94 : v * 0.62).toString(16).padStart(2, '0')).join(''); }
  const FX_T = 1.05;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);

  class CupsGame {
    constructor(canvas, hooks) {
      this.c = canvas;
      this.ctx = canvas.getContext('2d');
      this.h = hooks || {};
      this.state = 'idle';
      this.cups = rackLayout(10);
      this.color = '#ff4d5e';
      this.ball = { x: START.x, y: START.y, z: START.z, vx: 0, vy: 0, vz: 0 };
      this.trail = [];
      this.aim = { ax: 0, p: 0, active: false };
      this.shown = { ax: 0, p: 0 };
      this.fx = [];
      this.parts = [];
      this.wind = [];
      this.rings = [];
      this.zoom = 0;
      this.sprites = new Map();
      this.confetti = [];
      this.time = 0;
      this.demo = false;
      this.demoWait = 0;
      this.tid = 0; // αναγνωριστικό ρίψης: ακυρώνει παλιά timeouts
      this.resize();
      addEventListener('resize', () => this.resize());
      this.last = performance.now();
      const loop = (t) => {
        const dt = Math.min(0.05, (t - this.last) / 1000);
        this.last = t;
        if (!this.paused) { this.update(dt); this.draw(); } // σε παύση όσο τρέχει άλλο παιχνίδι
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      this.W = innerWidth; this.H = innerHeight;
      this.c.width = Math.round(this.W * dpr);
      this.c.height = Math.round(this.H * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.f = Math.min(this.H * 1.2, this.W * 0.8);
      this.cx = this.W / 2;
      this.cy = this.H * 0.45;
      this.lw = Math.max(2, this.H * 0.0042);
      this.dpr = dpr;
      if (this.sprites) this.sprites.clear();
      this.bgKey = '';
    }

    // ---------- δημόσιο API ----------
    static rack(n) { return rackLayout(n); }
    // πώς γίνονται ax, p θέση στο τραπέζι: x = ax·kx, z = z0 + p·dz · και η κάμερα, για να τα ζωγραφίζει ίδια το κινητό
    static get MAP() { return { kx: 1.6, z0: D_MIN, dz: D_RANGE, cam: [CAM.y, CAM.z, CAM.pitch], f: 1.2, cy: 0.45, cup: [CUP_R, CUP_H, BALL_R], t: T_FLY }; }

    setDemo(on) {
      this.demo = on;
      this.tid++;
      if (on) {
        this.cups = rackLayout(10);
        CupsGame.moveGold(this.cups);
        this.color = TVP.COLORS[0].hex;
        this.state = 'aiming';
        this.resetBall();
        this.demoWait = 1.2;
      }
    }

    setTurn(player) {
      this.demo = false;
      this.tid++;
      this.cups = player.cups;
      this.color = player.color.hex;
      this.state = 'aiming';
      this.resetBall();
      this.aim = { ax: 0, p: 0, active: false };
    }

    // το χρυσό ποτηράκι αλλάζει θέση σε κάθε σειρά του παίκτη, μέχρι να το πετύχει
    static moveGold(cups) {
      const old = cups.find((c) => c.gold && c.alive);
      cups.forEach((c) => (c.gold = false));
      const free = cups.filter((c) => c.alive && c !== old);
      if (free.length < 2) return;
      free[(Math.random() * free.length) | 0].gold = true;
    }

    freeze() { this.tid++; this.state = 'idle'; this.aim.active = false; }

    setAim(ax, p) {
      if (this.state !== 'aiming') return;
      const on = this.aim.active;
      this.aim = { ax: clamp(+ax || 0, -1, 1), p: clamp(+p || 0, 0, 1), active: +p > 0.02 };
      if (!on) this.shown = { ax: this.aim.ax, p: this.aim.p };
    }

    // αρχική ταχύτητα: στο ύψος του χείλους το μπαλάκι βρίσκεται στο x = ax·1.6, z = D_MIN + p·D_RANGE
    launch(ax, p) { return { vx: (ax * 1.6) / T_FLY, vy: VY0, vz: (D_MIN + p * D_RANGE) / T_FLY }; }

    throw(ax, p) {
      if (this.state !== 'aiming') return false;
      ax = clamp(+ax || 0, -1, 1); p = clamp(+p || 0, 0, 1);
      Object.assign(this.ball, { x: START.x, y: START.y, z: START.z }, this.launch(ax, p));
      this.state = 'flying';
      this.flightT = 0; this.lowT = 0;
      this.trail = [];
      this.land = null; this.rim = false; this.blown = null;
      this.aim.active = false;
      this.sfx('throw');
      return true;
    }

    // «ΦΥΣΑ!»: ένας αντίπαλος σπρώχνει το μπαλάκι στον αέρα (dir -1 αριστερά, 1 δεξιά), μία φορά ανά ρίψη
    // επιστρέφει 'ok' | 'early' | 'late' | 'taken'
    blow(dir, by) {
      if (this.state === 'aiming') return 'early';
      if (this.state !== 'flying' || this.land) return 'late';
      if (this.blown) return 'taken';
      const b = this.ball, left = (b.vy + Math.sqrt(Math.max(0, b.vy * b.vy + 2 * G * (b.y - CUP_H)))) / G;
      b.vx += dir * Math.min(1.9, BLOW / Math.max(0.05, left));
      this.blown = by || {};
      for (let i = 0; i < 16; i++) this.wind.push({ d: dir, y: rand(-0.35, 0.45), z: b.z + rand(-0.5, 0.7), x: -dir * rand(1.2, 2.6), l: rand(0.5, 1.1), t: -rand(0, 0.12) });
      this.sfx('blow');
      return 'ok';
    }

    // τι πήγε στραβά, για να το δει ο παίκτης στο κινητό: how + απόσταση από το πιο κοντινό ποτηράκι
    missInfo() {
      const l = this.land || this.ball;
      let best = null, bd = Infinity;
      for (const c of this.cups) if (c.alive) { const d = Math.hypot(c.x - l.x, c.z - l.z); if (d < bd) { bd = d; best = c; } }
      if (!best) return { how: 'out' };
      const dx = best.x - l.x, dz = best.z - l.z;
      return { how: this.blown ? 'blown' : this.rim ? 'rim' : Math.abs(dz) > Math.abs(dx) ? (dz > 0 ? 'more' : 'less') : dx > 0 ? 'right' : 'left', far: bd > 0.85 };
    }

    celebrate(hex) {
      for (let i = 0; i < 160; i++) {
        this.confetti.push({
          x: rand(0, this.W), y: rand(-this.H * 0.6, -10),
          vx: rand(-40, 40), vy: rand(120, 260), r: rand(0, 6.28), vr: rand(-6, 6),
          w: rand(6, 12), h: rand(10, 18),
          c: Math.random() < 0.5 ? hex : TVP.COLORS[(Math.random() * 4) | 0].hex, life: 6,
        });
      }
    }

    // ---------- προσομοίωση ----------
    sfx(n) { this.h.sfx && this.h.sfx(n); }

    resetBall() {
      Object.assign(this.ball, { x: START.x, y: START.y, z: START.z, vx: 0, vy: 0, vz: 0 });
      this.trail = [];
    }

    update(dt) {
      this.time += dt;
      // αργή κίνηση όταν το μπαλάκι πέφτει κοντά σε ποτηράκι
      const near = this.nearCup();
      if (near) this.zoomAt = near;
      this.zoom += ((near || this.state === 'sinking' ? 1 : 0) - this.zoom) * Math.min(1, dt * (near ? 9 : 5));
      const real = dt;
      if (near) dt *= 0.32;
      const k = Math.min(1, dt * 18);
      this.shown.ax += (this.aim.ax - this.shown.ax) * k; this.shown.p += (this.aim.p - this.shown.p) * k;
      if (this.state === 'flying') {
        const n = Math.ceil(dt / (1 / 300));
        const h = dt / n;
        for (let i = 0; i < n && this.state === 'flying'; i++) this.step(h);
        this.flightT += dt;
        if (this.state === 'flying') {
          this.trail.push({ x: this.ball.x, y: this.ball.y, z: this.ball.z });
          if (this.trail.length > 18) this.trail.shift();
          // κάτω από το χείλος δεν μπαίνει πια πουθενά: δεν περιμένουμε να σταματήσει να κυλά
          this.lowT = this.ball.y < CUP_H ? this.lowT + dt : 0;
          if (this.flightT > 6 || (this.land && this.lowT > 0.7)) this.endThrow(false);
        }
      }
      if (this.demo && this.state === 'aiming') {
        this.demoWait -= dt;
        if (this.demoWait <= 0) {
          const alive = this.cups.filter((c) => c.alive);
          const c = alive[(Math.random() * alive.length) | 0];
          const good = Math.random() < 0.55;
          const nx = good ? rand(-0.02, 0.02) : rand(-0.3, 0.3);
          const nz = good ? rand(-0.012, 0.012) : rand(-0.07, 0.07);
          this.throw(c.x / 1.6 + nx, (c.z - D_MIN) / D_RANGE + nz);
        }
      }
      dt = real;
      for (const f of this.fx) f.t += dt;
      this.fx = this.fx.filter((f) => f.t < FX_T);
      for (const w of this.wind) w.t += dt;
      this.wind = this.wind.filter((w) => w.t < 0.55);
      for (const r of this.rings) r.t += dt;
      this.rings = this.rings.filter((r) => r.t < 0.45);
      for (const c of this.cups) if (c.wob > 0) c.wob -= dt;
      for (const p of this.parts) {
        p.vy -= G * 0.8 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.life -= dt;
      }
      this.parts = this.parts.filter((p) => p.life > 0 && p.y > 0);
      for (const q of this.confetti) {
        q.x += q.vx * dt + Math.sin(this.time * 3 + q.r) * 0.6; q.y += q.vy * dt; q.r += q.vr * dt; q.life -= dt;
      }
      this.confetti = this.confetti.filter((q) => q.life > 0 && q.y < this.H + 30);
    }

    nearCup() {
      const b = this.ball;
      if (this.state !== 'flying' || this.land || b.vy >= 0 || b.y < CUP_H || b.y > CUP_H + 0.8) return null;
      const t = (b.vy + Math.sqrt(b.vy * b.vy + 2 * G * (b.y - CUP_H))) / G, x = b.x + b.vx * t, z = b.z + b.vz * t;
      return this.cups.find((c) => c.alive && Math.hypot(c.x - x, c.z - z) < CUP_R + 0.2) || null;
    }

    step(h) {
      const b = this.ball, py = b.y;
      b.vy -= G * h;
      b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h;

      if (!this.land && py >= CUP_H && b.y < CUP_H) this.land = { x: b.x, z: b.z };

      for (const c of this.cups) {
        if (!c.alive) continue;
        const dx = b.x - c.x, dz = b.z - c.z;
        const dist = Math.hypot(dx, dz) || 1e-6, nx = dx / dist, nz = dz / dist;
        if (py >= CUP_H && b.y < CUP_H) {
          if (dist < CUP_R - BALL_R * 0.55) { this.sink(c); return; }
          if (dist < CUP_R + BALL_R) {
            // χτύπημα στο χείλος: αναπηδά, μέσα ή έξω ανάλογα με την πλευρά
            b.y = CUP_H + 0.001;
            b.vy = Math.abs(b.vy) * 0.42;
            const dir = dist < CUP_R ? -1 : 1;
            b.vx = b.vx * 0.5 + nx * dir * 0.9;
            b.vz = b.vz * 0.5 + nz * dir * 0.9;
            this.rim = true; c.wob = 0.5;
            this.sfx('rim');
          }
        } else if (b.y < CUP_H && dist < CUP_R + BALL_R) {
          const vn = b.vx * nx + b.vz * nz;
          if (vn < 0) { b.vx -= 1.7 * vn * nx; b.vz -= 1.7 * vn * nz; if (vn < -0.5) this.sfx('tick'); }
          b.x = c.x + nx * (CUP_R + BALL_R);
          b.z = c.z + nz * (CUP_R + BALL_R);
        }
      }

      const onTable = Math.abs(b.x) <= TABLE_HW && b.z >= TABLE_NEAR && b.z <= TABLE_FAR;
      if (onTable && b.y < BALL_R && py >= BALL_R - 0.02 && b.vy < 0) {
        b.y = BALL_R;
        if (-b.vy > 0.8) { this.sfx('bounce'); this.rings.push({ x: b.x, z: b.z, t: 0 }); }
        b.vy = -b.vy * 0.55;
        if (b.vy < 0.35) b.vy = 0;
        b.vx *= 0.92; b.vz *= 0.92;
      }
      if (onTable && b.y <= BALL_R + 0.002 && b.vy <= 0 && py >= BALL_R - 0.02) {
        b.y = BALL_R; b.vy = 0;
        const fr = Math.max(0, 1 - 1.3 * h);
        b.vx *= fr; b.vz *= fr;
        if (Math.hypot(b.vx, b.vz) < 0.15) return this.endThrow(false);
      }
      if (b.z > WALL_Z - BALL_R && b.vz > 0) { b.z = WALL_Z - BALL_R; b.vz = -b.vz * 0.4; this.sfx('tick'); }
      if (!onTable && b.y < FLOOR + BALL_R) { b.y = FLOOR + BALL_R; this.endThrow(false); }
      if (b.y < -2.5) this.endThrow(false);
    }

    sink(c) {
      c.alive = false;
      this.state = 'sinking';
      this.zoomAt = c;
      this.pop(c, 0);
      // χρυσό: φεύγει μαζί και το πιο κοντινό
      let extra = null;
      if (c.gold) {
        let bd = Infinity;
        for (const o of this.cups) if (o.alive) { const d = Math.hypot(o.x - c.x, o.z - c.z) + Math.random() * 0.01; if (d < bd) { bd = d; extra = o; } }
        if (extra) { extra.alive = false; this.pop(extra, 0.45); }
      }
      this.sfx('sink');
      if (c.gold) this.sfx('pwr');
      this.h.onSink && !this.demo && this.h.onSink({ gold: !!c.gold, extra: !!extra });
      const id = this.tid;
      setTimeout(() => id === this.tid && this.finish(true), extra ? 1650 : 1300);
    }

    // το ποτηράκι πιτσιλάει, κουνιέται και φεύγει προς τα πάνω
    pop(c, delay) {
      this.fx.push({ x: c.x, z: c.z, t: -delay, color: this.color, gold: c.gold });
      const id = this.tid;
      setTimeout(() => {
        if (id !== this.tid) return;
        for (let i = 0; i < 44; i++) {
          const a = rand(0, Math.PI * 2), sp = rand(0.3, 1.5);
          this.parts.push({
            x: c.x + Math.cos(a) * 0.15, y: CUP_H, z: c.z + Math.sin(a) * 0.15, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: rand(1.6, 4.6),
            r: rand(0.018, 0.05), life: rand(0.6, 1.3), c: c.gold && i % 2 ? '#fff0a8' : i % 5 ? DRINK : '#fff3df',
          });
        }
        if (delay) this.sfx('sink');
      }, delay * 1000);
    }

    endThrow(made) {
      if (this.state !== 'flying') return;
      this.state = 'done';
      this.sfx('miss');
      if (!this.demo && this.h.onMiss) this.h.onMiss(this.missInfo());
      const id = this.tid;
      setTimeout(() => id === this.tid && this.finish(made), 700);
    }

    finish(made) {
      if (this.demo) {
        if (!this.cups.some((c) => c.alive)) this.cups = rackLayout(10);
        CupsGame.moveGold(this.cups);
        this.color = TVP.COLORS[(TVP.COLORS.findIndex((c) => c.hex === this.color) + 1) % 4].hex;
        this.state = 'aiming';
        this.resetBall();
        this.demoWait = 1.4;
        return;
      }
      this.h.onThrowDone && this.h.onThrowDone(made);
    }

    // ---------- σχεδίαση (καρτούν, κάμερα από ψηλά) ----------
    proj(X, Y, Z) {
      const dy = Y - CAM.y, dz = Z - CAM.z;
      const d = Math.max(0.3, dz * CP - dy * SP), u = dy * CP + dz * SP;
      const s = this.f / d;
      return { x: this.cx + X * s, y: this.cy - u * s, s, d };
    }
    // προβολή οριζόντιου κύκλου ως έλλειψη
    ell(X, Y, Z, r) {
      const l = this.proj(X - r, Y, Z), rt = this.proj(X + r, Y, Z);
      const f = this.proj(X, Y, Z - r), b = this.proj(X, Y, Z + r);
      return { x: (l.x + rt.x) / 2, y: (f.y + b.y) / 2, rx: (rt.x - l.x) / 2, ry: Math.abs(f.y - b.y) / 2 };
    }
    quad(pts) {
      const x = this.ctx; x.beginPath();
      pts.forEach((p, i) => { const q = this.proj(p[0], p[1], p[2]); i ? x.lineTo(q.x, q.y) : x.moveTo(q.x, q.y); });
      x.closePath();
    }

    draw() {
      const x = this.ctx, W = this.W, H = this.H;
      x.save();
      if (this.zoom > 0.01 && this.zoomAt) {
        const q = this.proj(this.zoomAt.x, CUP_H, this.zoomAt.z), k = 1 + 0.14 * this.zoom * this.zoom * (3 - 2 * this.zoom);
        x.translate(q.x, q.y); x.scale(k, k); x.translate(-q.x, -q.y);
      }
      this.drawBack();
      this.drawLeds();

      for (const c of this.cups) if (c.alive) {
        const e = this.ell(c.x - 0.1, 0, c.z - 0.06, CUP_RB * 1.25);
        x.fillStyle = 'rgba(20,8,2,.42)';
        x.beginPath(); x.ellipse(e.x, e.y, e.rx, e.ry, 0, 0, 7); x.fill();
        if (c.gold) this.drawHalo(c);
      }
      for (const r of this.rings) {
        const e = this.ell(r.x, 0.01, r.z, 0.12 + r.t * 0.7);
        x.strokeStyle = `rgba(255,240,215,${0.6 * (1 - r.t / 0.45)})`; x.lineWidth = this.lw;
        x.beginPath(); x.ellipse(e.x, e.y, e.rx, e.ry, 0, 0, 7); x.stroke();
      }
      this.drawBallShadow();
      if (this.state === 'aiming') this.drawStartZone();

      const items = [];
      for (const c of this.cups) if (c.alive) items.push({ d: this.proj(c.x, CUP_H, c.z).d, f: () => this.drawCup(c) });
      for (const f of this.fx) items.push({ d: this.proj(f.x, CUP_H, f.z).d, f: () => this.drawPop(f) });
      if (this.state === 'aiming' || this.state === 'flying' || this.state === 'done') {
        const b = this.ball;
        items.push({ d: this.proj(b.x, b.y, b.z).d - 0.05, f: () => this.drawBall() });
      }
      items.sort((a, b) => b.d - a.d);
      for (const it of items) it.f();
      if (this.aim.active && this.state === 'aiming') this.drawPath();

      for (const p of this.parts) {
        const q = this.proj(p.x, p.y, p.z);
        x.globalAlpha = clamp(p.life * 2, 0, 1);
        x.fillStyle = p.c;
        x.beginPath(); x.arc(q.x, q.y, Math.max(1.5, p.r * q.s), 0, 7); x.fill();
      }
      x.globalAlpha = 1;
      this.drawWind();
      x.restore();

      for (const q of this.confetti) {
        x.save(); x.translate(q.x, q.y); x.rotate(q.r); x.fillStyle = q.c;
        x.fillRect(-q.w / 2, -q.h / 2, q.w, q.h * Math.abs(Math.cos(q.r * 1.3))); x.restore();
      }
    }

    // ζωγραφισμένος χώρος + τραπέζι, σε έτοιμο καμβά ώστε κάθε καρέ να είναι μία αντιγραφή
    drawBack() {
      const ok = scene.complete && scene.naturalWidth;
      const key = (ok ? 'i' : 'd') + this.color;
      if (this.bgKey !== key) {
        this.bgKey = key;
        if (!this.bg) this.bg = document.createElement('canvas');
        this.bg.width = this.c.width; this.bg.height = this.c.height;
        const main = this.ctx, x = this.ctx = this.bg.getContext('2d');
        x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        const W = this.W, H = this.H;
        if (ok) {
          const h = this.f / 1.2, w = (h * 16) / 9, k = Math.max(W / w, H / h);
          if (k > 1.001) x.drawImage(scene, (W - w * k) / 2, (H - h * k) / 2, w * k, h * k); // οθόνες που δεν είναι 16:9
          x.drawImage(scene, this.cx - w / 2, this.cy - h * 0.45, w, h);
        } else { this.drawRoom(); this.drawTable(); }
        // ο χώρος παίρνει λίγο από το χρώμα του παίκτη που ρίχνει
        x.globalCompositeOperation = 'soft-light';
        const g = x.createRadialGradient(W / 2, 0, 0, W / 2, 0, H * 1.1);
        g.addColorStop(0, rgba(this.color, 0.75)); g.addColorStop(1, rgba(this.color, 0));
        x.fillStyle = g; x.fillRect(0, 0, W, H);
        x.globalCompositeOperation = 'source-over';
        this.ctx = main;
      }
      this.ctx.drawImage(this.bg, 0, 0, this.W, this.H);
    }

    // φωτεινή λωρίδα γύρω από το τραπέζι στο χρώμα του παίκτη
    drawLeds() {
      const x = this.ctx, hw = TABLE_HW - 0.04, pts = [[-hw, TABLE_NEAR], [-hw, TABLE_FAR - 0.04], [hw, TABLE_FAR - 0.04], [hw, TABLE_NEAR]].map((p) => this.proj(p[0], 0.01, p[1]));
      const path = () => { x.beginPath(); pts.forEach((q, i) => (i ? x.lineTo(q.x, q.y) : x.moveTo(q.x, q.y))); };
      x.lineJoin = 'round';
      const pulse = 0.8 + 0.2 * Math.sin(this.time * 2.4);
      for (const [w, a] of [[9, 0.14], [5, 0.24], [2, 0.95]]) { path(); x.lineWidth = this.lw * w; x.strokeStyle = rgba(this.color, a * pulse); x.stroke(); }
      path(); x.lineWidth = this.lw * 0.6; x.strokeStyle = 'rgba(255,255,255,.75)'; x.stroke();
    }

    drawHalo(c) {
      const x = this.ctx, e = this.ell(c.x, 0.01, c.z, CUP_R * (1.35 + 0.1 * Math.sin(this.time * 4)));
      const g = x.createRadialGradient(0, 0, 0.45, 0, 0, 1);
      g.addColorStop(0, 'rgba(255,214,80,.85)'); g.addColorStop(1, 'rgba(255,190,40,0)');
      x.save(); x.translate(e.x, e.y); x.scale(e.rx * 1.25, e.ry * 1.25);
      x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1, 0, 7); x.fill(); x.restore();
    }

    drawWind() {
      const x = this.ctx;
      x.lineCap = 'round';
      for (const w of this.wind) {
        if (w.t < 0) continue;
        const k = w.t / 0.55, x0 = w.x + w.d * k * 3.2, a = Math.sin(Math.PI * k);
        const p = this.proj(x0, 0.95 + w.y, w.z), q = this.proj(x0 + w.d * w.l, 0.95 + w.y, w.z), m = this.proj(x0 + w.d * w.l * 0.5, 1.03 + w.y, w.z);
        x.strokeStyle = `rgba(235,248,255,${0.75 * a})`; x.lineWidth = this.lw * 1.5;
        x.beginPath(); x.moveTo(p.x, p.y); x.quadraticCurveTo(m.x, m.y, q.x, q.y); x.stroke();
      }
    }

    drawRoom() {
      const x = this.ctx, W = this.W, H = this.H;
      // τοίχος με φαρδιές ρίγες στο χρώμα του παίκτη
      const base = this.color;
      x.fillStyle = shade(base, -0.08); x.fillRect(0, 0, W, H);
      const wy0 = this.proj(0, FLOOR, WALL_Z).y;
      for (let i = -14; i < 14; i++) {
        if (i % 2) continue;
        this.quad([[i * 1.3, FLOOR, WALL_Z], [(i + 1) * 1.3, FLOOR, WALL_Z], [(i + 1) * 1.9, 12, WALL_Z], [i * 1.9, 12, WALL_Z]]);
        x.fillStyle = shade(base, -0.18); x.fill();
      }
      // σοβατεπί
      x.fillStyle = shade(base, -0.45);
      const bt = this.proj(0, FLOOR + 0.22, WALL_Z).y;
      x.fillRect(0, bt, W, wy0 - bt + 1);
      // πάτωμα (ξύλο)
      x.fillStyle = '#d6a571'; x.fillRect(0, wy0, W, H - wy0);
      x.strokeStyle = 'rgba(120,70,30,.18)'; x.lineWidth = Math.max(1, this.lw * 0.5);
      for (let px = -16; px <= 16; px += 0.7) {
        const a = this.proj(px, FLOOR, WALL_Z), b = this.proj(px, FLOOR, -4);
        x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke();
      }
      x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = this.lw;
      x.beginPath(); x.moveTo(0, wy0); x.lineTo(W, wy0); x.stroke();
    }

    drawTable() {
      const x = this.ctx, B = 0.1;
      // σκιά τραπεζιού στο πάτωμα
      this.quad([[-TABLE_HW - 0.35, FLOOR, TABLE_NEAR], [TABLE_HW + 0.1, FLOOR, TABLE_NEAR], [TABLE_HW + 0.1, FLOOR, TABLE_FAR + 0.25], [-TABLE_HW - 0.35, FLOOR, TABLE_FAR + 0.25]]);
      x.fillStyle = 'rgba(70,35,10,.3)'; x.fill();
      const T = 0;
      // πίσω πόδια
      for (const lx of [-TABLE_HW + 0.2, TABLE_HW - 0.35]) {
        this.quad([[lx, FLOOR, TABLE_FAR - 0.3], [lx + 0.15, FLOOR, TABLE_FAR - 0.3], [lx + 0.15, 0, TABLE_FAR - 0.3], [lx, 0, TABLE_FAR - 0.3]]);
        x.fillStyle = '#8a8d99'; x.fill();
      }
      this.quad([[-TABLE_HW, T, TABLE_NEAR], [TABLE_HW, T, TABLE_NEAR], [TABLE_HW, T, TABLE_FAR], [-TABLE_HW, T, TABLE_FAR]]);
      x.fillStyle = '#f4f5f8'; x.fill();
      x.lineWidth = this.lw; x.strokeStyle = 'rgba(0,0,0,.12)'; x.stroke();
      this.quad([[-TABLE_HW + B, T, TABLE_NEAR], [TABLE_HW - B, T, TABLE_NEAR], [TABLE_HW - B, T, TABLE_FAR - B], [-TABLE_HW + B, T, TABLE_FAR - B]]);
      x.fillStyle = FELT; x.fill();
      // κεντρική γραμμή
      this.quad([[-0.045, T, TABLE_NEAR], [0.045, T, TABLE_NEAR], [0.045, T, TABLE_FAR - B], [-0.045, T, TABLE_FAR - B]]);
      x.fillStyle = '#ffffff'; x.fill();
    }

    drawStartZone() {
      const x = this.ctx, p = this.aim.active ? this.shown.p : 0;
      const e = this.ell(0, 0.01, 0, 0.36);
      x.lineWidth = this.lw * 2; x.strokeStyle = 'rgba(255,255,255,.35)';
      x.beginPath(); x.ellipse(e.x, e.y, e.rx, e.ry, 0, 0, 7); x.stroke();
      // ο δακτύλιος γεμίζει με τη δύναμη
      if (p > 0) {
        x.lineWidth = this.lw * 3.4; x.lineCap = 'round'; x.strokeStyle = p > 0.82 ? '#ff5a4d' : p > 0.25 ? '#ffffff' : '#ffd86b';
        x.beginPath(); x.ellipse(e.x, e.y, e.rx, e.ry, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p); x.stroke();
      } else {
        const k = (this.time * 0.8) % 1, q = this.ell(0, 0.01, 0, 0.36 + k * 0.22);
        x.lineWidth = this.lw; x.strokeStyle = `rgba(255,255,255,${0.5 * (1 - k)})`;
        x.beginPath(); x.ellipse(q.x, q.y, q.rx, q.ry, 0, 0, 7); x.stroke();
      }
    }

    // μόνο η αρχή της τροχιάς: δείχνει κατεύθυνση και δύναμη, όχι το ποτηράκι όπου θα πέσει
    drawPath() {
      const x = this.ctx, v = this.launch(this.shown.ax, this.shown.p), N = 9;
      for (let i = 1; i <= N; i++) {
        const t = (i / N) * T_FLY * 0.5, q = this.proj(START.x + v.vx * t, START.y + v.vy * t - (G * t * t) / 2, START.z + v.vz * t);
        const a = 1 - (i / (N + 1)) * 0.85, r = this.lw * (2.5 - i * 0.14);
        x.fillStyle = `rgba(30,12,4,${a * 0.5})`; x.beginPath(); x.arc(q.x, q.y + this.lw * 0.5, r + this.lw * 0.6, 0, 7); x.fill();
        x.fillStyle = `rgba(255,255,255,${a})`; x.beginPath(); x.arc(q.x, q.y, r, 0, 7); x.fill();
      }
    }

    drawBallShadow() {
      const x = this.ctx, b = this.ball;
      if (!(this.state === 'aiming' || this.state === 'flying' || this.state === 'done')) return;
      const over = Math.abs(b.x) <= TABLE_HW && b.z <= TABLE_FAR && b.z >= TABLE_NEAR && b.y >= 0;
      const gy = over ? 0 : FLOOR, h = b.y - gy;
      const k = clamp(1 - h * 0.35, 0.25, 1);
      const e = this.ell(b.x - 0.04, gy, b.z - 0.05, BALL_R * (1.1 + h * 0.15));
      x.fillStyle = `rgba(20,8,2,${0.5 * k})`;
      x.beginPath(); x.ellipse(e.x, e.y, e.rx, e.ry, 0, 0, 7); x.fill();
    }

    drawBall() {
      const x = this.ctx, b = this.ball, n = this.trail.length;
      this.trail.forEach((t, i) => {
        const q = this.proj(t.x, t.y, t.z), k = i / n;
        x.fillStyle = this.blown ? `rgba(190,232,255,${k * 0.4})` : `rgba(255,244,220,${k * 0.38})`;
        x.beginPath(); x.arc(q.x, q.y, BALL_R * q.s * (0.25 + 0.65 * k), 0, 7); x.fill();
      });
      const bob = this.state === 'aiming' && !this.aim.active ? Math.abs(Math.sin(this.time * 3)) * 0.12 : 0;
      const p = this.proj(b.x, b.y + bob, b.z), r = Math.max(4, BALL_R * p.s);
      const g = x.createRadialGradient(p.x - r * 0.35, p.y - r * 0.4, r * 0.1, p.x, p.y, r);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, '#fdf6ec'); g.addColorStop(0.85, '#d9c9bb'); g.addColorStop(1, '#a58f86');
      x.fillStyle = g; x.beginPath(); x.arc(p.x, p.y, r, 0, 7); x.fill();
    }

    // κάθε ποτηράκι ζωγραφίζεται μία φορά ανά θέση και χρώμα και μετά αντιγράφεται
    cupSprite(cx, cz, color, gold) {
      const key = `${cx.toFixed(2)},${cz.toFixed(2)},${gold ? 'gold' : color}`;
      let s = this.sprites.get(key);
      if (s) return s;
      const lw = this.lw, top = this.ell(cx, CUP_H, cz, CUP_R), bot = this.ell(cx, 0, cz, CUP_RB), m = lw * 2;
      const X = top.x - top.rx - m, Y = top.y - top.ry - m, w = top.rx * 2 + m * 2, h = bot.y + bot.ry - Y + m;
      const c = document.createElement('canvas'); c.width = Math.ceil(w * this.dpr); c.height = Math.ceil(h * this.dpr);
      const x = c.getContext('2d'); x.setTransform(this.dpr, 0, 0, this.dpr, -X * this.dpr, -Y * this.dpr);
      const col = gold ? GOLD : shade2(color), el = (e, k, dy = 0) => { x.beginPath(); x.ellipse(e.x, e.y + dy, Math.max(0.5, e.rx * k), Math.max(0.5, e.ry * k), 0, 0, 7); };
      const mix = (t) => ({ x: top.x + (bot.x - top.x) * t, y: top.y + (bot.y - top.y) * t, rx: top.rx + (bot.rx - top.rx) * t, ry: top.ry + (bot.ry - top.ry) * t });
      // σώμα: κυλινδρικός φωτισμός
      x.beginPath(); x.moveTo(top.x - top.rx, top.y); x.lineTo(bot.x - bot.rx, bot.y);
      x.ellipse(bot.x, bot.y, bot.rx, bot.ry, 0, Math.PI, 0, true); x.lineTo(top.x + top.rx, top.y); x.closePath();
      let g = x.createLinearGradient(top.x - top.rx, 0, top.x + top.rx, 0);
      // το χρυσό σκουραίνει προς το πορτοκαλί (με μαύρο θα έβγαινε λαδί)
      (gold ? ['#c46a0c', '#f7ae1c', '#fff0a6', '#ffc62b', '#ee9a14', '#9c4a04'] : [-0.4, -0.08, 0.5, -0.02, -0.24, -0.62].map((k) => shade(col, k)))
        .forEach((c, i) => g.addColorStop([0, 0.17, 0.26, 0.34, 0.68, 1][i], c));
      x.fillStyle = g; x.fill();
      x.save(); x.clip();
      // ραβδώσεις
      for (const t of [0.34, 0.44, 0.8]) {
        const e = mix(t);
        x.lineWidth = lw * 0.9; x.strokeStyle = gold ? '#a85408' : shade(col, -0.4); x.globalAlpha = 0.55; x.beginPath(); x.ellipse(e.x, e.y, e.rx, e.ry, 0, 0, Math.PI); x.stroke();
        x.strokeStyle = shade(col, 0.4); x.globalAlpha = 0.3; x.beginPath(); x.ellipse(e.x, e.y + lw, e.rx, e.ry, 0, 0, Math.PI); x.stroke();
      }
      x.globalAlpha = 1;
      g = x.createLinearGradient(0, bot.y - (bot.y - top.y) * 0.4, 0, bot.y + bot.ry); g.addColorStop(0, 'rgba(20,4,10,0)'); g.addColorStop(1, 'rgba(20,4,10,.4)');
      x.fillStyle = g; x.fillRect(X, Y, w, h);
      x.restore();
      // χείλος, εσωτερικό τοίχωμα, αναψυκτικό
      el(top, 1.02, lw * 0.9); x.fillStyle = gold ? '#8f4504' : shade(col, -0.5); x.fill();
      el(top, 1.02); g = x.createLinearGradient(top.x - top.rx, 0, top.x + top.rx, 0);
      g.addColorStop(0, gold ? '#ffe9a0' : '#ffffff'); g.addColorStop(0.6, gold ? '#fff6d8' : '#f4eef0'); g.addColorStop(1, gold ? '#e0a424' : '#c4b8c2');
      x.fillStyle = g; x.fill();
      x.save(); el(top, 0.9); x.clip();
      g = x.createLinearGradient(0, top.y - top.ry, 0, top.y + top.ry); g.addColorStop(0, '#a39aa6'); g.addColorStop(1, '#f7f2f0');
      x.fillStyle = g; x.fillRect(X, Y, w, h);
      const dr = { x: top.x, y: top.y + top.ry * 0.34, rx: top.rx * 0.86, ry: top.ry * 0.84 };
      g = x.createLinearGradient(dr.x - dr.rx, dr.y - dr.ry, dr.x + dr.rx * 0.6, dr.y + dr.ry);
      g.addColorStop(0, '#d9650a'); g.addColorStop(0.55, DRINK); g.addColorStop(1, '#ffc65a');
      el(dr, 1); x.fillStyle = g; x.fill();
      x.lineWidth = lw * 0.8; x.strokeStyle = 'rgba(255,240,205,.85)'; x.stroke();
      x.fillStyle = 'rgba(255,250,235,.8)';
      [[-0.5, -0.35, 0.05], [-0.36, -0.5, 0.035], [0.42, 0.2, 0.05], [0.55, 0.02, 0.03], [-0.1, 0.3, 0.035], [0.12, -0.42, 0.04]].forEach(([a, b, r]) => { x.beginPath(); x.arc(dr.x + a * dr.rx, dr.y + b * dr.ry, r * dr.rx, 0, 7); x.fill(); });
      x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.ellipse(dr.x - dr.rx * 0.3, dr.y + dr.ry * 0.05, dr.rx * 0.3, dr.ry * 0.13, -0.15, 0, 7); x.fill();
      x.restore();
      s = { c, X, Y, w, h, bx: bot.x, by: bot.y };
      this.sprites.set(key, s);
      return s;
    }

    drawCup(c) {
      const x = this.ctx, s = this.cupSprite(c.x, c.z, this.color, c.gold);
      if (c.wob > 0) {
        x.save(); x.translate(s.bx, s.by); x.rotate(Math.sin(c.wob * 38) * 0.09 * (c.wob / 0.5)); x.drawImage(s.c, s.X - s.bx, s.Y - s.by, s.w, s.h); x.restore();
      } else x.drawImage(s.c, s.X, s.Y, s.w, s.h);
      if (c.gold) { this.drawGlint(c); this.drawStar(c); }
    }

    // αστέρι που αιωρείται πάνω από το χρυσό: ξεχωρίζει και όταν ο παίκτης είναι ο κίτρινος
    drawStar(c) {
      const x = this.ctx, p = this.proj(c.x, CUP_H + 0.34 + Math.sin(this.time * 3) * 0.05, c.z), r = p.s * 0.2;
      x.save(); x.translate(p.x, p.y); x.rotate(Math.sin(this.time * 1.7) * 0.18); x.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.48 : r; x.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
      x.closePath(); x.lineJoin = 'round'; x.lineWidth = r * 0.36; x.strokeStyle = '#5a2c00'; x.stroke(); x.fillStyle = GOLD; x.fill();
      x.restore();
    }

    drawGlint(c) {
      const x = this.ctx, t = (this.time * 0.7) % 1, k = Math.sin(Math.PI * Math.min(1, t * 2.2));
      if (k <= 0.02) return;
      const p = this.proj(c.x - CUP_R * 0.7, CUP_H, c.z - CUP_R * 0.6), r = CUP_R * p.s * 0.42 * k;
      x.save(); x.translate(p.x, p.y); x.rotate(t * 0.8); x.fillStyle = '#fffbe6'; x.beginPath();
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, q = i % 2 ? r * 0.2 : r; x.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
      x.closePath(); x.fill(); x.restore();
    }

    drawPop(f) {
      const x = this.ctx, s = this.cupSprite(f.x, f.z, f.color, f.gold);
      if (f.t < 0) { x.drawImage(s.c, s.X, s.Y, s.w, s.h); return; }
      const t = f.t, up = clamp((t - 0.35) / 0.6, 0, 1), sq = t < 0.35 ? Math.sin(t * 28) * 0.12 * (1 - t / 0.35) : 0;
      x.save(); x.globalAlpha = 1 - up * up;
      x.translate(s.bx, s.by - up * up * this.H * 0.2); x.rotate(up * 0.5); x.scale((1 + sq) * (1 - up * 0.35), (1 - sq) * (1 - up * 0.35));
      x.drawImage(s.c, s.X - s.bx, s.Y - s.by, s.w, s.h); x.restore();
      const r = Math.min(1, t / 0.6), e = this.ell(f.x, CUP_H, f.z, CUP_R * (1 + r * 1.6));
      if (r < 1) {
        x.strokeStyle = f.gold ? `rgba(255,224,110,${1 - r})` : `rgba(255,255,255,${1 - r})`; x.lineWidth = this.lw * (3.4 * (1 - r) + 0.5);
        x.beginPath(); x.ellipse(e.x, e.y, e.rx, e.ry, 0, 0, 7); x.stroke();
      }
    }
  }

  window.CupsGame = CupsGame;
})();
