// «Μπασκέτα»: όλοι σουτάρουν ταυτόχρονα στο ίδιο καλάθι από το κινητό
// (σύρσιμο προς τα πάνω: το μήκος είναι η δύναμη, η κλίση η στόχευση).
// Καλάθι = 2 πόντοι, καθαρό καλάθι (χωρίς στεφάνι) = 3. Στα μισά του χρόνου το καλάθι αρχίζει να κινείται.
// Όσο ο παίκτης τραβάει τη μπάλα, η τροχιά της φαίνεται ζωντανά στην τηλεόραση (πράσινη = σωστή δύναμη).
// Χρυσή μπάλα: εμφανίζεται ξαφνικά, όποιος την πατήσει πρώτος στο κινητό παίρνει διπλούς πόντους στο επόμενο καλάθι του.
// Νικά όποιος έχει τους περισσότερους πόντους όταν λήξει ο χρόνος.
(function () {
  'use strict';
  const { Base, U } = Mini;
  const TIME = 60;          // δευτ. παιχνιδιού
  const MOVE_AT = 30;       // μετά από τόσα δευτ. το καλάθι κινείται
  const FLY = 0.95;         // δευτ. πτήσης της μπάλας
  const GAP = 450;          // ms ανάμεσα σε δύο σουτ του ίδιου παίκτη
  const P_IDEAL = 0.68;     // ιδανική δύναμη (0..1)
  const P_TOL = 0.13;       // ανοχή δύναμης για «στεφάνι»
  const SWEET = 0.45;       // μέσα σε αυτό το μέρος της ανοχής το σουτ είναι «καθαρό»
  const T0 = 0.1;           // σημείο της τροχιάς όπου περιμένει η μπάλα πριν φύγει
  const ASSIST = 0.06;      // μέχρι τόσο (μέρος του πλάτους) μακριά από το καλάθι η στόχευση βοηθιέται λίγο
  const GOLD_SEC = 5;       // πόσο μένει η χρυσή μπάλα
  const ORANGE = '#f07a1f', GOLD = '#ffc93d';
  const RIM = 7.2;          // ακτίνα στεφανιού στην οθόνη (vh)
  const RIM_HIT = 5.6;      // ακτίνα που μετράει για το αποτέλεσμα (η μπάλα έχει κι αυτή πλάτος)

  // ---------- εικόνα γηπέδου ----------
  const FLOOR = 0.587, CROWD = [0.3, 0.492];  // ύψη μέσα στην εικόνα: αρχή παρκέ, κερκίδα (πάνω, κάτω)
  const arena = new Image();
  let arenaOk = false;
  const loadArena = (cb) => {
    if (arenaOk || arena.src) return;
    arena.onload = () => { arenaOk = true; cb(); };
    arena.src = 'img/hoops/arena.webp';
  };
  const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };

  // μπάλα: η υφή με τις ραφές γυρίζει, το φως μένει στη θέση του
  const BALL = 192;
  let ballSkin = null, goldSkin = null, ballLight = null;
  function skin(color) {
    const R = BALL / 2, c = sheet(BALL, BALL), x = c.getContext('2d');
    x.translate(R, R); x.beginPath(); x.arc(0, 0, R - 1, 0, 7); x.clip();
    x.fillStyle = color; x.fillRect(-R, -R, BALL, BALL);
    for (let j = 0, y = -R; y < R; y += 5, j++) for (let X = -R + (j % 2) * 2.5; X < R; X += 5) {
      x.fillStyle = 'rgba(120,42,4,.2)'; x.fillRect(X, y, 2, 2);
      x.fillStyle = 'rgba(255,214,160,.22)'; x.fillRect(X - 1, y - 1, 1.5, 1.5);
    }
    x.strokeStyle = '#33160a'; x.lineWidth = R * 0.075; x.lineCap = 'round';
    x.beginPath(); x.moveTo(-R, 0); x.quadraticCurveTo(0, R * 0.14, R, 0); x.stroke();
    x.beginPath(); x.moveTo(0, -R); x.quadraticCurveTo(R * 0.14, 0, 0, R); x.stroke();
    x.beginPath(); x.arc(-R * 1.18, 0, R * 0.8, -1.2, 1.2); x.stroke();
    x.beginPath(); x.arc(R * 1.18, 0, R * 0.8, Math.PI - 1.2, Math.PI + 1.2); x.stroke();
    return c;
  }
  function makeBall() {
    const R = BALL / 2;
    ballSkin = skin('#ee7a24'); goldSkin = skin('#ffcf2e');
    ballLight = sheet(BALL, BALL);
    const x = ballLight.getContext('2d'); x.translate(R, R);
    let g = x.createRadialGradient(-R * 0.3, -R * 0.4, R * 0.15, 0, 0, R);
    g.addColorStop(0, 'rgba(255,236,190,.5)'); g.addColorStop(0.35, 'rgba(255,200,130,.1)'); g.addColorStop(0.62, 'rgba(110,30,0,.12)'); g.addColorStop(1, 'rgba(52,12,0,.78)');
    x.fillStyle = g; x.beginPath(); x.arc(0, 0, R - 0.5, 0, 7); x.fill();
    g = x.createRadialGradient(-R * 0.36, -R * 0.46, 0, -R * 0.36, -R * 0.46, R * 0.3);
    g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.beginPath(); x.arc(0, 0, R - 1, 0, 7); x.fill();
    x.strokeStyle = 'rgba(40,12,2,.85)'; x.lineWidth = R * 0.05; x.beginPath(); x.arc(0, 0, R * 0.97, 0, 7); x.stroke();
  }
  // μαλακή λάμψη ανά χρώμα (μία φορά το καθένα)
  const glows = {};
  function glow(hex) {
    if (glows[hex]) return glows[hex];
    const c = sheet(64, 64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, U.rgba(hex, 0.9)); g.addColorStop(0.4, U.rgba(hex, 0.38)); g.addColorStop(1, U.rgba(hex, 0));
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return (glows[hex] = c);
  }
  // ψηφία φωτεινού πίνακα (επτά τμήματα: a b c d e f g)
  const SEG = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];

  class HoopsGame extends Base {
    constructor(c, h) { super(c, h); this.WIN = 0; }

    setup() {
      if (!ballSkin) makeBall();
      loadArena(() => { this.bg = null; });
      this.sparks = []; this.flashes = []; this.flashC = null; this.ring = null;
      this.shots = []; this.balls = []; this.pops = []; this.net = 0; this.flash = 0;
      this.hx = 0.5; this.lastSec = TIME; this.hoopSent = 0;
      this.gold = null; this.goldId = 0; this.goldAt = [U.rand(12, 17), U.rand(32, 39), U.rand(46, 51)];
      this.parts.forEach((p) => Object.assign(p, { lastT: 0, score: 0, made: 0, shots: 0, swish: 0, streak: 0, status: '', hi: false, botNext: U.rand(1, 1.8), firstT: 0, aim: null, plan: null, gold: false }));
      this.phase = 'count';
      this.banner('Σουτάρετε!', ORANGE);
      this.countdown(() => { this.phase = 'go'; this.goT = this.time; this.changed(); });
      this.changed();
    }

    // ---------- γεωμετρία ----------
    R() { return this.vh * RIM; }                            // ακτίνα στεφανιού (οριζόντια)
    netH() { return this.R() * 1.4; }
    rimY() { return this.H * 0.4; }
    hoopX() { return this.W / 2 + (this.hx - 0.5) * this.W; }
    left() { return this.phase === 'count' ? TIME : Math.max(0, TIME - (this.time - this.goT)); }
    launchX(part) { const i = this.parts.indexOf(part), n = this.parts.length; return this.W * (i + 0.5) / n; }

    // πού βρίσκεται το καλάθι τη στιγμή el (δευτ. από την αρχή)
    hoopAt(el) {
      if (el <= MOVE_AT) return 0.5;
      return 0.5 + Math.sin((el - MOVE_AT) * 0.85) * 0.2 * Math.min(1, (el - MOVE_AT) / 6);  // ομαλή αρχή
    }

    // ---------- είσοδος ----------
    input(part, msg, now) {
      if (this.phase !== 'go' || !part) return;
      if (msg.type === 'tap') { if (msg.a === 'gold') this.grabGold(part); return; }
      if (msg.type !== 'aim' && msg.type !== 'toss') return;
      const pw = U.clamp(+msg.p || 0, 0, 1), ax = U.clamp(+msg.ax || 0, -1, 1);
      // o: πόσο δεξιά ή αριστερά από τη μέση της οθόνης σημαδεύει (παλιό χειριστήριο: μόνο η κλίση ax)
      const o = typeof msg.o === 'number' && isFinite(msg.o) ? U.clamp(msg.o, -0.36, 0.36) : ax * 0.18 + ax * ax * ax * 0.1;
      if (msg.type === 'aim') { part.aim = pw > 0.04 ? { o, p: pw, t: this.time, t0: part.aim ? part.aim.t0 : this.time } : null; return; }
      if (now - part.lastT < GAP) return;
      part.lastT = now;
      this.shoot(part, o, pw);
    }

    // από τη στόχευση στην τροχιά (η ίδια για τη ζωντανή προεπισκόπηση και το σουτ)
    route(part, o, pw, raw) {
      const R = this.R();
      if (!raw) {
        const h = this.hoopAt(this.time - this.goT + FLY * (1 - T0)) - 0.5, d = o - h;
        o = h + d - Math.sign(d) * Math.min(Math.abs(d), ASSIST) * 0.45;
      }
      const tx = this.W * (0.5 + o), dp = pw - P_IDEAL;
      // τελικό ύψος: αδύναμο σουτ πέφτει μπροστά από το στεφάνι, δυνατό χτυπά στο ταμπλό
      let ty = this.rimY();
      if (dp < -P_TOL) ty += Math.min(this.vh * 22, (-dp - P_TOL) * this.vh * 90 + this.vh * 3);
      else if (dp > P_TOL) ty -= Math.min(this.vh * 20, (dp - P_TOL) * this.vh * 70 + R * 0.9);
      return { x0: this.launchX(part), y0: this.H + this.vh * 5, tx, ty, dp };
    }

    shoot(part, o, pw, raw) {
      this.shots.push({ part, ...this.route(part, o, pw, raw), t: T0, rot: part.rot || 0, spin: U.rand(-6, 6) });
      part.aim = null; part.rot = U.rand(0, 6);
      part.shots++;
      this.sfx('throw');
    }

    // ---------- χρυσή μπάλα ----------
    goldTick(el) {
      if (this.goldAt.length && el > this.goldAt[0]) {
        this.goldAt.shift();
        const side = Math.random() < 0.5 ? -1 : 1, id = ++this.goldId;
        this.gold = { id, t0: this.time, side, by: null };
        this.banner('ΧΡΥΣΗ ΜΠΑΛΑ!', GOLD); this.sfx('pwr');
        this.parts.forEach((p) => {
          if (p.bot) { if (Math.random() < 0.75) this.after(U.rand(1.8, 4.6), () => this.gold && this.gold.id === id && this.grabGold(p)); }
          else this.sendTo(p, { type: 'fx', text: '', vib: [40, 40, 40, 40, 40] });
        });
        this.changed();
      }
      const g = this.gold;
      if (g && !g.by && this.time - g.t0 > GOLD_SEC) { this.gold = null; this.changed(); }
      if (g && g.by && this.time - g.tt > 0.7) this.gold = null;
    }
    grabGold(p) {
      const g = this.gold;
      if (!g || g.by || this.phase !== 'go') return;
      g.by = p; g.tt = this.time; p.gold = true;
      this.sfx('star');
      const q = this.goldPos(g); this.burst(q[0], q[1], GOLD, 26);
      this.fx(p, 'Δική σου! ×2 στο επόμενο καλάθι', [40, 30, 120], true);
      this.parts.forEach((r) => r !== p && this.fx(r, `Την πρόλαβε: ${p.name}`, [30]));
      this.changed();
    }
    goldPos(g) { return [this.W * (0.5 + g.side * 0.29), this.H * 0.36]; }

    // η μπάλα έφτασε στο ύψος του στεφανιού: βγαίνει το αποτέλεσμα
    arrive(s) {
      const R = this.R(), hx = this.hoopX(), ry = this.rimY(), p = s.part;
      const ex = Math.abs(s.tx - hx) / (this.vh * RIM_HIT), ep = Math.abs(s.dp) / P_TOL;
      const br = R * 0.46; // ακτίνα μπάλας στο ύψος του καλαθιού
      const ball = { x: s.tx, y: s.ty, r: br, rot: s.rot, spin: s.spin, vx: 0, vy: 0, life: 1.6, behind: false, c: p.color.hex };
      let pts = 0, how = '';
      if (ex < SWEET && ep < SWEET) { pts = 3; how = 'swish'; }
      else if (ex < 1.0 && ep < 1.0) {
        this.sfx('rim');
        if (Math.random() < 0.95 - Math.max(ex, ep) * 0.6) { pts = 2; how = 'rim'; }
        else how = 'out';
      } else if (s.dp > P_TOL && s.dp < P_TOL * 2.2 && ex < 0.75) {
        this.sfx('bump');
        if (Math.random() < 0.55) { pts = 2; how = 'bank'; } else how = 'boardout';
      } else how = s.dp > P_TOL ? 'board' : s.dp < -P_TOL ? 'short' : 'wide';

      if (pts) {
        // μέσα: πέφτει από το δίχτυ
        Object.assign(ball, { x: hx + (s.tx - hx) * 0.3, y: ry, vx: (hx - s.tx) * 0.6, vy: this.vh * 24, behind: true, net: true });
        this.net = 1; this.flash = 1.6; this.flashC = p.color.hex;
        this.burst(hx, ry + this.netH(), p.color.hex, pts === 3 ? 34 : 16);
        if (pts === 3) this.ring = { t: 0, c: p.color.hex };
        this.sfx(pts === 3 ? 'sink' : 'point');
        const x2 = p.gold, got = x2 ? pts * 2 : pts;
        p.gold = false;
        p.score += got; p.made++; p.streak++;
        if (pts === 3) p.swish++;
        if (x2) { this.sfx('star'); this.burst(hx, ry, GOLD, 30); }
        if (!p.firstT) p.firstT = this.time;
        const fire = p.streak >= 3 ? ` · 🔥 ${p.streak} στη σειρά` : '';
        const label = `${how === 'swish' ? '🏀 ΚΑΘΑΡΟ!' : how === 'bank' ? '🏀 Ταμπλό και μέσα!' : '🏀 Καλάθι!'} +${got}${x2 ? ' (×2)' : ''}${fire}`;
        p.status = `+${got}${x2 ? ' χρυσό' : how === 'swish' ? ' καθαρό' : ''}`;
        this.fx(p, label, pts === 3 || x2 ? [40, 30, 120] : [60], true);
        this.pops.push({ x: hx, y: ry - R * 2.35 - this.vh * 3.6, c: p.color.hex, t: 0, txt: `+${got}${x2 ? ' ΧΡΥΣΟ!' : how === 'swish' ? ' ΚΑΘΑΡΟ!' : ''}` });
        this.lead();
        this.changed();
      } else {
        p.streak = 0;
        const side = s.tx >= hx ? 1 : -1;
        if (how === 'out') Object.assign(ball, { vx: side * this.vh * U.rand(14, 28), vy: -this.vh * U.rand(18, 30) });
        else if (how === 'board' || how === 'boardout') { this.sfx('bump'); Object.assign(ball, { vx: side * this.vh * U.rand(4, 12), vy: this.vh * 6, behind: true }); }
        else Object.assign(ball, { vx: side * this.vh * U.rand(2, 6), vy: this.vh * 10 });
        p.status = { out: 'στεφάνι, έξω', board: 'πολύ δυνατά', boardout: 'ταμπλό, έξω', short: 'πολύ σιγά', wide: 'άστοχο' }[how];
        if (how === 'short' || how === 'wide') this.sfx('miss');
        this.changed();
      }
      this.sendTo(p, { type: 'shot', how, pts, x: U.clamp((s.tx - hx) / R, -3, 3) });
      ball.gold = s.gold;
      // σκάει κάτω από το καλάθι ή πιο κοντά μας
      ball.floor = this.H * (ball.behind ? 0.7 : 0.75);
      this.balls.push(ball);
    }

    burst(X, Y, hex, n) {
      for (let i = 0; i < n; i++) {
        const a = U.rand(0, Math.PI * 2), v = this.vh * U.rand(12, 46);
        this.sparks.push({ x: X, y: Y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - this.vh * 14, r: this.vh * U.rand(0.45, 1.05), c: i % 3 ? hex : '#ffe9a8', life: U.rand(0.5, 1), star: i % 3 === 0 });
      }
    }

    lead() {
      const top = Math.max(...this.parts.map((q) => q.score));
      this.parts.forEach((q) => (q.hi = top > 0 && q.score === top));
    }

    ctrl(part) {
      const active = this.phase === 'go';
      const sec = Math.ceil(this.left());
      return {
        mode: 'throw', skin: 'hoops', active,
        label: active ? 'Σούταρε!' : this.phase === 'count' ? 'Ετοιμάσου…' : 'Τέλος χρόνου!',
        hint: 'Τράβα τη μπάλα προς το καλάθι<br><small>άφησέ την όταν η μπάρα γίνει πράσινη</small>',
        scoreText: `Πόντοι: ${part.score} · ⏱ ${sec}″`,
        zone: [P_IDEAL - P_TOL, P_IDEAL + P_TOL], sweet: [P_IDEAL - P_TOL * SWEET, P_IDEAL + P_TOL * SWEET],
        hx: +this.hx.toFixed(3), hot: part.streak >= 3, goldMine: part.gold,
        gold: active && this.gold && !this.gold.by ? { id: this.gold.id, side: this.gold.side } : null,
        sub: '',
      };
    }

    // ---------- κίνηση ----------
    update(dt) {
      if (this.phase === 'go') {
        const el = this.time - this.goT;
        this.hx = this.hoopAt(el);
        // το καλάθι του κινητού κινείται μαζί με της τηλεόρασης
        if (el > MOVE_AT && this.time - this.hoopSent > 0.1) {
          this.hoopSent = this.time;
          // l: μέρος του προβαδίσματος, ώστε όποιος σημαδεύει το καλάθι εκεί που το βλέπει να έχει ελπίδες
          const l = (this.hoopAt(el + FLY * (1 - T0)) - this.hx) * 0.9;
          this.parts.forEach((p) => p.p && this.sendTo(p, { type: 'hoop', x: +this.hx.toFixed(3), l: +l.toFixed(3) }));
        }
        this.goldTick(el);
        const sec = Math.ceil(this.left());
        if (sec !== this.lastSec) {
          this.lastSec = sec;
          if (sec === MOVE_AT && TIME - MOVE_AT > 0) this.banner('Το καλάθι κινείται!', '#3da9ff');
          if (sec <= 5 && sec > 0) this.sfx('count');
          this.changed();
        }
        if (this.left() <= 0) {
          this.phase = 'buzzer';
          this.gold = null; this.parts.forEach((p) => (p.aim = p.plan = null));
          this.sfx('buzz');
          this.banner('ΤΕΛΟΣ ΧΡΟΝΟΥ!', '#ff4d5e');
          this.changed();
        }
      }
      // όσες μπάλες είναι ήδη στον αέρα μετράνε (buzzer beater)
      if (this.phase === 'buzzer' && !this.shots.length && !this.endSet) {
        this.endSet = true;
        this.after(1.6, () => this.finish());
      }

      for (const p of this.parts) if (p.aim && !p.bot && this.time - p.aim.t > 1) p.aim = null;
      for (const s of this.shots) { s.t += dt / FLY; s.rot += s.spin * dt; s.gold = s.part.gold; }
      const arrived = this.shots.filter((s) => s.t >= 1);
      this.shots = this.shots.filter((s) => s.t < 1);
      arrived.forEach((s) => this.arrive(s));

      const g = this.vh * 160;
      for (const b of this.balls) {
        b.vy += g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.spin * dt; b.life -= dt;
        if (b.net && b.y > this.rimY() + this.netH()) b.net = false;
        if (b.y > b.floor && b.vy > 0) { b.y = b.floor; b.vy *= -0.55; b.vx *= 0.7; if (Math.abs(b.vy) > this.vh * 20) this.sfx('bounce'); }
      }
      this.balls = this.balls.filter((b) => b.life > 0);
      for (const q of this.pops) q.t += dt;
      this.pops = this.pops.filter((q) => q.t < 1.2);
      for (const q of this.sparks) { q.vy += this.vh * 70 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; }
      this.sparks = this.sparks.filter((q) => q.life > 0);
      if (this.ring && (this.ring.t += dt * 1.8) > 1) this.ring = null;
      // φλας από κινητά στην κερκίδα· πολλά μαζί μετά από καλάθι
      if (Math.random() < dt * (this.flash > 0 ? 26 : 1.6)) this.flashes.push({ x: Math.random(), y: Math.random(), t: 0, r: U.rand(1.6, 3.4) });
      for (const q of this.flashes) q.t += dt * 4;
      this.flashes = this.flashes.filter((q) => q.t < 1);
      this.net = Math.max(0, this.net - dt * 1.5);
      this.flash = Math.max(0, this.flash - dt);

      // ρομπότ
      for (const p of this.parts) {
        if (!p.bot || this.phase !== 'go') continue;
        p.botNext -= dt;
        // σημαδεύει λίγο πριν σουτάρει· στο κινούμενο καλάθι υπολογίζει περίπου πού θα είναι
        if (!p.plan && p.botNext < 0.5) {
          const el = this.time - this.goT, now = this.hoopAt(el + 0.5), then = this.hoopAt(el + 0.5 + FLY * (1 - T0));
          p.plan = { o: now + (then - now) * U.rand(0.6, 1.15) - 0.5 + U.rand(-1, 1) * 0.02, p: P_IDEAL + U.rand(-1, 1) * 0.16, t0: this.time };
        }
        if (p.plan) p.aim = { o: p.plan.o, p: p.plan.p * Math.min(1, (0.5 - p.botNext) / 0.38), t: this.time, t0: p.plan.t0, raw: true };
        if (p.botNext > 0) continue;
        p.botNext = U.rand(1.3, 2.3);
        const q = p.plan; p.plan = null;
        this.shoot(p, q.o, q.p, true);
      }
    }

    finish() {
      this.phase = 'end';
      const rank = [...this.parts].sort((a, b) => b.score - a.score || a.shots - b.shots || (a.firstT || 1e9) - (b.firstT || 1e9));
      const winner = rank[0];
      this.celebrate(winner.color.hex);
      this.sfx('win');
      this.h.onOver && this.h.onOver({
        winner,
        stats: `${winner.score} πόντοι σε ${TIME}″ · ${winner.made} καλάθια (${winner.swish} καθαρά)`,
        rank: rank.map((q) => ({ name: q.name, color: q.color, st: `${q.score} πόντοι · ${q.made}/${q.shots} καλάθια` })),
      });
    }

    begin(parts) { this.endSet = false; super.begin(parts); }

    // ---------- σχέδιο ----------
    resize() { super.resize(); this.bg = this.rig = this.led = null; }
    px() { return this.c.width / this.W; }   // πραγματικά εικονοστοιχεία ανά μονάδα

    draw() {
      const x = this.ctx, vh = this.vh;
      if (!this.bg) this.makeArena();
      if (!this.rig) this.makeRig();
      x.drawImage(this.bg, 0, 0, this.W, this.H);
      this.drawCrowd();
      const hx = this.hoopX(), ry = this.rimY(), R = this.R();

      // σκιές στο παρκέ
      this.shadow(hx, this.floorY() + vh * 4.2, vh * 15, 0.42);
      for (const b of this.balls) this.shadow(b.x, b.floor + b.r, b.r * 1.15, 0.4 * U.clamp(b.life / 0.4, 0, 1) * U.clamp(1 - (b.floor - b.y) / (vh * 45), 0.2, 1));
      for (const s of this.shots) this.shadow(this.at(s, s.t)[0], this.H * (1.02 - 0.3 * s.t), vh * (6 - 3 * s.t), 0.28);

      this.drawBoard(hx, ry, R);
      this.drawNet(hx, ry, R, true);
      // μπάλες μέσα στο δίχτυ ή στο ταμπλό: πίσω από το μπροστινό στεφάνι
      for (const b of this.balls) if (b.behind) this.drawBall(b.x, b.y, b.r, b.rot, U.clamp(b.life / 0.4, 0, 1), b.gold);
      this.drawNet(hx, ry, R, false);
      this.drawRimFront(hx, ry, R);
      for (const b of this.balls) if (!b.behind) this.drawBall(b.x, b.y, b.r, b.rot, U.clamp(b.life / 0.4, 0, 1), b.gold);
      this.drawEffects(hx, ry, R);
      for (const p of this.parts) if (p.aim) this.drawAim(p);

      // μπάλες στον αέρα (μεγάλες κοντά στον θεατή, μικραίνουν προς το καλάθι)
      for (const s of this.shots) this.drawTrail(s);
      for (const s of this.shots) { const [X, Y, r] = this.at(s, s.t); this.drawBall(X, Y, r, s.rot, 1, s.gold); }
      if (this.gold) this.drawGold(this.gold);

      for (const q of this.pops) {
        const k = q.t / 1.2;
        x.globalAlpha = 1 - Math.max(0, k - 0.6) / 0.4;
        this.text(q.txt, q.x, q.y - k * vh * 2.5, vh * (q.txt.length > 3 ? 6 : 8) * U.easeOutBack(Math.min(1, q.t * 4)), '#fff', { fam: 'Comfortaa', w: 700, ink: U.shade(q.c, -0.55), sw: vh * 1.5 });
        x.globalAlpha = 1;
      }

      this.drawTimer();
      this.drawCards();
      if (this.phase === 'count') this.drawCount(this.countT, 'ΣΟΥΤ!');
    }

    // θέση και μέγεθος της μπάλας ενός σουτ τη στιγμή t (0..1)
    at(s, t) {
      const e = 1 - Math.pow(1 - t, 1.6), r0 = this.vh * 7.4, r1 = this.R() * 0.46;
      return [s.x0 + (s.tx - s.x0) * e, s.y0 + (s.ty - s.y0) * t - this.H * 2 * t * (1 - t), r0 + (r1 - r0) * e];
    }

    // μπάλα που περιμένει στα χέρια του παίκτη και κουκκίδες στην τροχιά της
    drawAim(p) {
      const x = this.ctx, a = p.aim, s = this.route(p, a.o, a.p, a.raw), k = Math.min(1, (this.time - a.t0) / 0.18);
      const ep = Math.abs(s.dp) / P_TOL, c = ep < SWEET ? '#5dff9b' : ep < 1 ? '#ffe06a' : s.dp > 0 ? '#ff8d7a' : '#ffffff', good = ep < SWEET;
      const N = 10, step = (0.8 - T0) / N, run = (this.time * 0.9) % 1;
      for (let i = 1; i <= N; i++) {
        const t = T0 + step * (i + run - 0.5), [X, Y, r] = this.at(s, t), q = r * (good ? 0.21 : 0.16);
        x.globalAlpha = k * Math.min(1, (0.84 - t) * 7) * (p.bot ? 0.4 : 0.95);
        x.fillStyle = 'rgba(10,8,30,.55)'; x.beginPath(); x.arc(X, Y, q * 1.4, 0, 7); x.fill();
        x.fillStyle = c; x.beginPath(); x.arc(X, Y, q, 0, 7); x.fill();
      }
      const [X, Y, r] = this.at(s, T0), R = r * (0.6 + 0.4 * U.easeOutBack(k));
      x.globalAlpha = k * 0.9; x.drawImage(glow(p.color.hex), X - R * 1.7, Y - R * 1.7, R * 3.4, R * 3.4);
      if (!p.rot) p.rot = U.rand(0.1, 6);
      this.drawBall(X, Y, R, p.rot, k, p.gold);
      x.strokeStyle = good ? c : p.color.hex; x.lineWidth = this.vh * 0.6; x.beginPath(); x.arc(X, Y, R * 1.08, 0, 7); x.stroke();
    }

    drawGold(g) {
      const x = this.ctx, vh = this.vh, age = this.time - g.t0, [gx, gy] = this.goldPos(g);
      let X = gx, Y = gy + Math.sin(this.time * 3) * vh * 1.2, r = vh * 8.5 * U.easeOutBack(Math.min(1, age * 3));
      if (g.by) { // πετάει στον παίκτη που την πρόλαβε
        const k = Math.min(1, (this.time - g.tt) / 0.7), e = k * k;
        X += (this.launchX(g.by) - X) * e; Y += (this.H * 0.86 - Y) * e; r *= 1 - 0.7 * e;
      }
      x.save(); x.globalCompositeOperation = 'lighter'; x.globalAlpha = 0.8;
      const q = r * (2.3 + 0.2 * Math.sin(this.time * 7)); x.drawImage(glow(GOLD), X - q, Y - q, q * 2, q * 2);
      x.restore();
      this.drawBall(X, Y, r, this.time * 1.5, 1, true);
      if (g.by) return;
      const left = U.clamp(1 - age / GOLD_SEC, 0, 1);
      x.lineCap = 'round'; x.strokeStyle = 'rgba(10,8,30,.6)'; x.lineWidth = vh * 1.5; x.beginPath(); x.arc(X, Y, r * 1.22, 0, 7); x.stroke();
      x.strokeStyle = '#fff3c4'; x.lineWidth = vh * 0.9; x.beginPath(); x.arc(X, Y, r * 1.22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left); x.stroke();
      this.text('×2', X, Y + vh * 0.3, r * 0.85, '#fff', { fam: 'Comfortaa', w: 700, ink: '#5a2c00', sw: vh * 1.2 });
      this.text('Πάτα την στο κινητό!', gx, gy + vh * 15, vh * 3.6, '#fff', { ink: '#3a1c00', sw: vh * 1 });
    }

    // ---------- γήπεδο (μία φορά, σε κρυφό καμβά) ----------
    // πού πέφτει ένα ύψος της εικόνας (0..1) στην οθόνη: η εικόνα γεμίζει την οθόνη και μένει κεντραρισμένη
    fit() {
      const ar = 16 / 9, w = Math.max(this.W, this.H * ar), h = w / ar;
      return { w, h, x: (this.W - w) / 2, y: (this.H - h) / 2 };
    }
    floorY() { const f = this.fit(); return f.y + f.h * FLOOR; }

    makeArena() {
      const k = this.px(), W = this.W, H = this.H, vh = this.vh, f = this.fit(), fy = this.floorY();
      this.bg = sheet(this.c.width, this.c.height);
      const x = this.bg.getContext('2d'); x.scale(k, k);
      if (arenaOk) x.drawImage(arena, f.x, f.y, f.w, f.h);
      else {
        // ώσπου να φορτώσει η εικόνα (ή αν δεν φορτώσει ποτέ)
        let g = x.createLinearGradient(0, 0, 0, fy); g.addColorStop(0, '#0b1226'); g.addColorStop(1, '#22305e');
        x.fillStyle = g; x.fillRect(0, 0, W, fy);
        g = x.createLinearGradient(0, fy, 0, H); g.addColorStop(0, '#b9692a'); g.addColorStop(1, '#eda24c');
        x.fillStyle = g; x.fillRect(0, fy, W, H - fy);
      }
      // γραμμές γηπέδου με σωστή προοπτική: μονάδα = μισό πλάτος ρακέτας, βάθος Z από την κάμερα
      const hz = fy - H * 0.17, yb = fy + vh * 2, c = 0.8715 * H, zb = c / (yb - hz), un = W * 0.078 / (yb - hz);
      const P = (X, Z) => { const d = c / Math.max(0.35, Z); return [W / 2 + X * un * d, hz + d]; };
      const line = (pts, close) => { x.beginPath(); pts.forEach(([X, Z], i) => { const q = P(X, Z); i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]); }); if (close) x.closePath(); };
      const arc = (cz, r, a0, a1, n = 48) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [Math.cos(a) * r, cz - Math.sin(a) * r]; });
      const zf = zb - 2.37;
      x.save(); x.beginPath(); x.rect(0, fy, W, H - fy); x.clip();
      line([[-1, zb], [1, zb], [1, zf], [-1, zf]], true); x.fillStyle = 'rgba(28,72,158,.74)'; x.fill();
      x.strokeStyle = 'rgba(255,250,238,.86)'; x.lineJoin = 'round';
      x.lineWidth = vh * 0.5; line([[-9, zb], [9, zb]]); x.stroke();
      x.lineWidth = vh * 0.65; line([[-1, zb], [1, zb], [1, zf], [-1, zf]], true); x.stroke();
      x.lineWidth = vh * 0.7; line(arc(zf, 0.73, 0, Math.PI)); x.stroke();
      line([[-2.7, zb], ...arc(zb - 0.64, 2.75, Math.PI, 0).map(([X, Z]) => [U.clamp(X, -2.7, 2.7), Z]), [2.7, zb]]); x.stroke();
      x.restore();
      // σκούρες άκρες, ώστε το βλέμμα να μένει στο καλάθι
      const v = x.createRadialGradient(W / 2, H * 0.42, H * 0.35, W / 2, H * 0.5, W * 0.68);
      v.addColorStop(0, 'rgba(8,10,28,0)'); v.addColorStop(1, 'rgba(8,10,28,.62)');
      x.fillStyle = v; x.fillRect(0, 0, W, H);
    }

    // ο κόσμος σηκώνεται όταν μπαίνει καλάθι: η λωρίδα της κερκίδας ανεβαίνει λίγο, αριστερά και δεξιά εναλλάξ
    drawCrowd() {
      const x = this.ctx, f = this.fit(), y0 = f.y + f.h * CROWD[0], y1 = f.y + f.h * CROWD[1], k = this.px(), vh = this.vh;
      if (this.flash > 0 && arenaOk && !(this.W < f.w - 2)) {
        const amp = vh * 1.1 * Math.min(1, this.flash), soft = vh * 7;
        for (const side of [0, 1]) {
          const d = Math.abs(Math.sin(this.time * 9 + side * 1.4)) * amp, X = side * this.W * 0.53, w = this.W * 0.47;
          x.drawImage(this.bg, X * k, (y0 - soft) * k, w * k, soft * k, X, y0 - soft, w, soft - d);
          x.drawImage(this.bg, X * k, y0 * k, w * k, (y1 - y0) * k, X, y0 - d, w, y1 - y0);
        }
      }
      x.save(); x.globalCompositeOperation = 'lighter';
      for (const q of this.flashes) {
        const X = q.x * this.W, Y = y0 - vh * 5 + q.y * (y1 - y0), r = vh * q.r * Math.sin(q.t * Math.PI) * 1.6;
        if (Math.abs(X - this.W / 2) < vh * 6) continue;
        x.drawImage(glow('#ffffff'), X - r, Y - r, r * 2, r * 2);
      }
      x.restore();
    }

    shadow(X, Y, r, a) {
      const x = this.ctx;
      x.globalAlpha = a; x.drawImage(glow('#1a0800'), X - r * 1.35, Y - r * 0.4, r * 2.7, r * 0.8); x.globalAlpha = 1;
    }

    // ---------- μπασκέτα ----------
    geo(R) { return { bw: R * 4.5, bh: R * 2.95, top: -R * 2.4 }; }  // ταμπλό σε σχέση με το στεφάνι

    // στύλος, βάση και γυάλινο ταμπλό σε έναν καμβά (κινείται ολόκληρος μαζί με το καλάθι)
    makeRig() {
      const R = this.R(), vh = this.vh, k = this.px(), { bw, bh, top } = this.geo(R);
      const pad = vh * 2, w = bw + pad * 2, yF = this.floorY() + vh * 4.5 - this.rimY(), h = yF - top + pad * 2;
      const c = sheet(w * k, h * k), x = c.getContext('2d');
      x.scale(k, k); x.translate(w / 2, pad - top);   // (0,0) = κέντρο στεφανιού
      const by = top, bot = by + bh, ink = '#141a30';
      const metal = (X, wd, a, b) => { const g = x.createLinearGradient(X, 0, X + wd, 0); g.addColorStop(0, a); g.addColorStop(0.35, b); g.addColorStop(1, a); return g; };
      // βάση με ρόδες
      x.fillStyle = ink; for (const s of [-1, 1]) { x.beginPath(); x.arc(s * vh * 7, yF - vh * 0.6, vh * 1.1, 0, 7); x.fill(); }
      x.beginPath(); x.moveTo(-vh * 6.4, yF - vh * 5); x.lineTo(vh * 6.4, yF - vh * 5); x.lineTo(vh * 9, yF - vh * 1); x.lineTo(-vh * 9, yF - vh * 1); x.closePath();
      let g = x.createLinearGradient(0, yF - vh * 5, 0, yF); g.addColorStop(0, '#3c63b8'); g.addColorStop(0.35, '#27468c'); g.addColorStop(1, '#152750');
      x.fillStyle = g; x.fill(); x.lineJoin = 'round'; x.lineWidth = vh * 0.35; x.strokeStyle = ink; x.stroke();
      // στύλος: μέταλλο πάνω, μαξιλάρι κάτω
      x.fillStyle = metal(-vh * 1.3, vh * 2.6, '#4b5570', '#b9c3da'); x.fillRect(-vh * 1.3, by + R * 0.5, vh * 2.6, yF - vh * 5 - by - R * 0.5);
      U.rr(x, -vh * 2.5, yF - vh * 15.5, vh * 5, vh * 11.5, vh * 1); x.fillStyle = metal(-vh * 2.5, vh * 5, '#b5400e', '#ff9440'); x.fill(); x.stroke();
      // βραχίονες πίσω από το τζάμι
      x.strokeStyle = '#66718f'; x.lineWidth = vh * 1.1; x.lineCap = 'round';
      for (const s of [-1, 1]) { x.beginPath(); x.moveTo(0, by + bh * 0.55); x.lineTo(s * bw * 0.34, by + bh * 0.2); x.moveTo(0, by + bh * 0.6); x.lineTo(s * bw * 0.34, by + bh * 0.84); x.stroke(); }
      // τζάμι
      U.rr(x, -bw / 2, by, bw, bh, vh * 1.1);
      g = x.createLinearGradient(0, by, 0, bot); g.addColorStop(0, 'rgba(214,234,255,.5)'); g.addColorStop(1, 'rgba(150,190,240,.3)');
      x.fillStyle = g; x.fill();
      x.save(); x.clip();
      x.fillStyle = 'rgba(255,255,255,.2)';
      for (const [a, b] of [[-0.42, 0.16], [-0.18, 0.05], [0.22, 0.1]]) { x.beginPath(); x.moveTo(bw * a + bh * 0.4, by); x.lineTo(bw * (a + b) + bh * 0.4, by); x.lineTo(bw * (a + b) - bh * 0.4, bot); x.lineTo(bw * a - bh * 0.4, bot); x.closePath(); x.fill(); }
      x.restore();
      // λευκές γραμμές, πλαίσιο, μαξιλάρι στην κάτω ακμή
      x.lineCap = 'butt'; x.lineJoin = 'miter';
      x.strokeStyle = '#fff'; x.lineWidth = vh * 0.75; x.strokeRect(-R * 0.98, -R * 1.5, R * 1.96, R * 1.32);
      U.rr(x, -bw / 2, by, bw, bh, vh * 1.1); x.lineWidth = vh * 1.5; x.strokeStyle = ink; x.stroke();
      x.lineWidth = vh * 0.85; x.strokeStyle = '#f4f7ff'; x.stroke();
      U.rr(x, -bw / 2 - vh * 0.6, bot - vh * 1.2, bw + vh * 1.2, vh * 2.4, vh * 1.1);
      g = x.createLinearGradient(0, bot - vh * 1.2, 0, bot + vh * 1.2); g.addColorStop(0, '#ff9a48'); g.addColorStop(1, '#c24a10');
      x.fillStyle = g; x.fill(); x.lineWidth = vh * 0.35; x.strokeStyle = ink; x.stroke();
      this.rig = c; this.rigBox = { x: -w / 2, y: top - pad, w, h };
    }

    drawBoard(hx, ry, R) {
      const x = this.ctx, vh = this.vh, q = this.rigBox, { bw, bh, top } = this.geo(R);
      x.drawImage(this.rig, hx + q.x, ry + q.y, q.w, q.h);
      // το ταμπλό ανάβει στο χρώμα του παίκτη που σκόραρε, και κόκκινο στη λήξη
      const red = this.phase === 'buzzer' || this.phase === 'end', a = red ? 0.65 + 0.35 * Math.sin(this.time * 14) : Math.min(1, this.flash);
      if (a > 0 && (red || this.flashC)) {
        const c = red ? '#ff3b46' : this.flashC;
        x.globalAlpha = a;
        U.rr(x, hx - bw / 2, ry + top, bw, bh, vh * 1.1); x.fillStyle = U.rgba(c, 0.26); x.fill();
        x.strokeStyle = U.rgba(c, 0.35); x.lineWidth = vh * 2.6; x.stroke();
        x.strokeStyle = c; x.lineWidth = vh * 1; x.stroke();
        x.globalAlpha = 1;
      }
      // βάση στεφανιού και πίσω μισό
      U.rr(x, hx - R * 0.3, ry - R * 0.3, R * 0.6, R * 0.32, vh * 0.4); x.fillStyle = '#b8420f'; x.fill();
      x.strokeStyle = '#5c1c05'; x.lineWidth = vh * 1.25; x.beginPath(); x.ellipse(hx, ry, R, R * 0.28, 0, Math.PI, Math.PI * 2); x.stroke();
      x.strokeStyle = '#c24d14'; x.lineWidth = vh * 0.75; x.stroke();
    }

    // δίχτυ από κόμπους: φουσκώνει γύρω από τη μπάλα και τινάζεται μόλις περάσει
    drawNet(hx, ry, R, back) {
      const x = this.ctx, vh = this.vh, N = 12, M = 5, nh = this.netH();
      const inside = this.balls.filter((b) => b.net);
      const kick = inside.length ? 0 : this.net, wob = Math.sin(this.time * 22) * kick;
      const node = (i, k) => {
        const t = k / M, a = (i + (k % 2) * 0.5) / N * Math.PI * 2;
        const y = ry + nh * t * (1 - kick * 0.3 * t * Math.abs(Math.cos(this.time * 11)));
        let r = R * (1 - 0.5 * Math.pow(t, 0.75));
        for (const b of inside) { const d = (y - b.y) / (b.r * 1.5); r = Math.max(r, b.r * 1.12 * Math.exp(-d * d)); }
        return [hx + Math.cos(a) * r + wob * t * vh * 1.5, y + Math.sin(a) * r * 0.27];
      };
      const front = (i, k) => Math.sin((i + (k % 2) * 0.5) / N * Math.PI * 2) >= -0.01;
      x.beginPath();
      for (let k = 0; k < M; k++) for (let i = 0; i < N; i++) {
        const odd = k % 2, to = odd ? [i, i + 1] : [i - 1, i];
        for (const j of to) {
          const f = front(i, k) && front(j, k + 1);
          if (f === back) continue;
          const p = node(i, k), q = node(j, k + 1);
          x.moveTo(p[0], p[1]); x.lineTo(q[0], q[1]);
        }
      }
      x.lineCap = 'round';
      if (!back) { x.strokeStyle = 'rgba(30,26,50,.45)'; x.lineWidth = vh * 0.62; x.stroke(); }
      x.strokeStyle = back ? 'rgba(198,204,226,.6)' : '#fffdf6'; x.lineWidth = vh * (back ? 0.26 : 0.36); x.stroke();
    }

    drawRimFront(hx, ry, R) {
      const x = this.ctx, vh = this.vh;
      const arc = (dy = 0, a = 0) => { x.beginPath(); x.ellipse(hx, ry + dy, R, R * 0.28, 0, a, Math.PI - a); x.stroke(); };
      x.lineCap = 'round';
      x.strokeStyle = '#5c1c05'; x.lineWidth = vh * 1.6; arc();
      x.strokeStyle = '#f2691c'; x.lineWidth = vh * 1.1; arc();
      x.strokeStyle = '#ffc07a'; x.lineWidth = vh * 0.32; arc(-vh * 0.24, 0.35);
    }

    drawEffects(hx, ry, R) {
      const x = this.ctx, vh = this.vh;
      if (this.ring) {
        const t = this.ring.t; x.globalAlpha = 1 - t; x.strokeStyle = this.ring.c; x.lineWidth = vh * 1.6 * (1 - t);
        x.beginPath(); x.ellipse(hx, ry, R * (1 + t * 2.4), R * (0.28 + t * 0.75), 0, 0, 7); x.stroke(); x.globalAlpha = 1;
      }
      for (const q of this.sparks) {
        x.globalAlpha = Math.min(1, q.life * 2.5); x.fillStyle = q.c;
        if (q.star) { U.starPath(x, q.x, q.y, q.r * 1.7, 0.45, q.life * 6); x.fill(); } else { x.beginPath(); x.arc(q.x, q.y, q.r, 0, 7); x.fill(); }
      }
      x.globalAlpha = 1;
    }

    // ουρά στο χρώμα του παίκτη· με 3 συνεχόμενα και πάνω γίνεται φλόγα
    drawTrail(s) {
      const x = this.ctx, hot = s.part.streak >= 3, g = glow(s.part.color.hex), fl = glow('#ff7a18');
      x.save(); x.globalCompositeOperation = 'lighter';
      for (let i = 11; i >= 0; i--) {
        const t = s.t - i * 0.02; if (t < T0) continue;
        const [X, Y, r0] = this.at(s, t), r = r0 * (1.7 - i * 0.095);
        x.globalAlpha = 0.5 * (1 - i / 12);
        x.drawImage(g, X - r, Y - r, r * 2, r * 2);
        if (hot) { const q = r * (0.9 + 0.25 * Math.sin(this.time * 30 + i * 2)); x.drawImage(fl, X - q, Y - q - i * this.vh * 0.25, q * 2, q * 2); }
      }
      x.restore();
    }

    drawBall(X, Y, r, rot, a, gold) {
      const x = this.ctx;
      x.globalAlpha = a;
      x.save(); x.translate(X, Y); x.rotate(rot); x.drawImage(gold ? goldSkin : ballSkin, -r, -r, r * 2, r * 2); x.restore();
      x.drawImage(ballLight, X - r, Y - r, r * 2, r * 2);
      x.globalAlpha = 1;
    }

    // ---------- πίνακας χρόνου που κρέμεται από την οροφή ----------
    digit(x, ch, X, Y, w, h, on, off) {
      const t = h * 0.13, m = h / 2, g = t * 0.18, has = SEG[+ch] || '';
      const hor = (yy) => { x.moveTo(X + g + t / 2, yy); x.lineTo(X + t + g, yy - t / 2); x.lineTo(X + w - t - g, yy - t / 2); x.lineTo(X + w - g - t / 2, yy); x.lineTo(X + w - t - g, yy + t / 2); x.lineTo(X + t + g, yy + t / 2); x.closePath(); };
      const ver = (xx, y0) => { x.moveTo(xx, y0 + g); x.lineTo(xx + t / 2, y0 + t / 2 + g); x.lineTo(xx + t / 2, y0 + m - t / 2 - g); x.lineTo(xx, y0 + m - g); x.lineTo(xx - t / 2, y0 + m - t / 2 - g); x.lineTo(xx - t / 2, y0 + t / 2 + g); x.closePath(); };
      const seg = { a: () => hor(Y), g: () => hor(Y + m), d: () => hor(Y + h), f: () => ver(X + t / 2, Y), b: () => ver(X + w - t / 2, Y), e: () => ver(X + t / 2, Y + m), c: () => ver(X + w - t / 2, Y + m) };
      for (const lit of [0, 1]) { x.beginPath(); for (const k in seg) if (has.includes(k) === !!lit) seg[k](); x.fillStyle = lit ? on : off; x.fill(); }
    }

    drawTimer() {
      const x = this.ctx, vh = this.vh, W = this.W, sec = Math.ceil(this.left()), hot = sec <= 10 && this.phase !== 'count';
      const w = vh * 25, h = vh * 11, X = W / 2 - w / 2, Y = vh * 1.6;
      if (!this.led) {
        const k = this.px(), c = sheet((w + vh * 2) * k, (Y + h + vh) * k), q = c.getContext('2d');
        q.scale(k, k); q.translate(vh, 0);
        q.strokeStyle = '#0a0f1f'; q.lineWidth = vh * 0.5; for (const f of [0.2, 0.8]) { q.beginPath(); q.moveTo(w * f, 0); q.lineTo(w * f, Y); q.stroke(); }
        U.rr(q, 0, Y, w, h, vh * 1.6);
        let g = q.createLinearGradient(0, Y, 0, Y + h); g.addColorStop(0, '#3a4a7c'); g.addColorStop(1, '#141c38');
        q.fillStyle = g; q.fill(); q.lineWidth = vh * 0.35; q.strokeStyle = '#0a0f1f'; q.stroke();
        U.rr(q, vh * 1.1, Y + vh * 1.1, w - vh * 2.2, h - vh * 2.2, vh * 0.8); q.fillStyle = '#07090f'; q.fill();
        this.led = c;
      }
      x.drawImage(this.led, X - vh, 0, w + vh * 2, Y + h + vh);
      const blink = hot && this.phase === 'go' && (this.time * 2) % 1 > 0.8;
      const on = hot ? (blink ? '#ff9a9f' : '#ff3b46') : '#ffb52e', off = 'rgba(255,255,255,.05)', dh = vh * 6, dw = vh * 3.7, y = Y + (h - dh) / 2;
      x.globalAlpha = 0.35; x.drawImage(glow(on), W / 2 - w * 0.5, Y - vh, w, h + vh * 2); x.globalAlpha = 1;
      const x0 = W / 2 - vh * 7.4;
      this.digit(x, '0', x0, y, dw, dh, on, off);
      x.fillStyle = on; for (const f of [0.28, 0.72]) x.fillRect(x0 + vh * 5.1, y + dh * f - vh * 0.45, vh * 0.9, vh * 0.9);
      const t = String(sec).padStart(2, '0');
      this.digit(x, t[0], x0 + vh * 7, y, dw, dh, on, off); this.digit(x, t[1], x0 + vh * 11.7, y, dw, dh, on, off);
    }

    drawCards() {
      const x = this.ctx, n = this.parts.length, vh = this.vh;
      const cw = Math.min(this.W * 0.22, vh * 42), ch = vh * 11.5, gap = vh * 2;
      let X = (this.W - (n * cw + (n - 1) * gap)) / 2;
      const Y = this.H - ch - vh * 2.5;
      for (const p of this.parts) {
        const c = p.color.hex;
        U.rr(x, X, Y, cw, ch, vh * 1.6); x.fillStyle = 'rgba(9,15,34,.92)'; x.fill();
        // το χρώμα του παίκτη πιάνει τη μεριά του σκορ
        x.save(); x.clip(); x.fillStyle = c; x.beginPath(); x.moveTo(X + cw - vh * 13.5, Y); x.lineTo(X + cw, Y); x.lineTo(X + cw, Y + ch); x.lineTo(X + cw - vh * 16.5, Y + ch); x.closePath(); x.fill();
        x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(X, Y + ch - vh * 1, cw, vh * 1); x.restore();
        if (p.hi) { U.rr(x, X, Y, cw, ch, vh * 1.6); x.lineWidth = vh * 0.55; x.strokeStyle = '#fff'; x.stroke(); }
        const name = p.name + (p.bot ? ' 🤖' : '') + (p.p && !p.p.connected ? ' (εκτός)' : '');
        x.font = this.font(vh * 2.9); x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = '#fff';
        let nm = name; while (x.measureText(nm).width > cw - vh * 20 && nm.length > 2) nm = nm.slice(0, -2) + '…';
        x.fillText(nm, X + vh * 2, Y + vh * 3.9);
        const st = p.gold ? '×2 στο επόμενο!' : p.streak >= 3 ? `${p.streak} στη σειρά!` : p.status;
        if (st) { x.font = this.font(vh * 2.2, p.gold ? 800 : 600); x.fillStyle = p.gold ? GOLD : p.streak >= 3 ? '#ffb52e' : '#c9d4f2'; x.fillText(st, X + vh * 2, Y + vh * 8); }
        this.text(String(p.score), X + cw - vh * 7, Y + ch / 2 + vh * 0.3, vh * 7, '#fff', { fam: 'Comfortaa', w: 700, ink: U.shade(c, -0.6), sw: vh * 1 });
        X += cw + gap;
      }
    }
  }

  Mini.games.hoops = HoopsGame;
})();
