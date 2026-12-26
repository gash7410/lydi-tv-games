// «Πάντα Γκάζι!»: κόντρα δύο παικτών σε χωρισμένη οθόνη. Ο αγώνας τρέχει σε δικό του iframe (js/pandagazi/).
// Εδώ μένουν οι παίκτες, οι νίκες, ποιος τρέχει με ποιον και σε ποια πίστα.
(function () {
  'use strict';
  const PAINT = { '#f0544f': 1, '#3da9ff': 3, '#9b5de5': 4, '#ffc93d': 5 }, SCARF = { '#f0544f': 1, '#3da9ff': 2, '#9b5de5': 3, '#ffc93d': 0 };
  const TIPS = ['Κόλλα πίσω του: το ρεύμα σου δίνει ώθηση.', 'Τράκαρέ τον με ΤΟΥΡΜΠΟ και θα γίνει σβούρα.', 'Κράτα ΝΤΡΙΦΤ στη στροφή και άφησέ το για ώθηση.', 'Στον αέρα πάτα ΤΟΥΜΠΑ: αν προσγειωθείς όρθιος, κερδίζεις τούρμπο.', '8 μπαμπού γεμίζουν ένα ΤΟΥΡΜΠΟ.', 'Πάτα ΤΟΥΡΜΠΟ ακριβώς στο ΓΚΑΖΙ για τέλεια εκκίνηση.'];
  class PandaGazi extends Mini.Base {
    begin(parts) {
      this.end();
      this.parts = parts;
      parts.forEach((p) => { p.score = 0; p.status = ''; });
      this.WIN = 2; this.over = false; this.running = true; this.key = ''; this.inf = null; this.sent = false; this.n = 0;
      this.duo = [parts[0], parts[1]]; this.queue = parts.slice(2);
      this.worlds = Mini.U.shuffle ? Mini.U.shuffle([0, 1, 2, 3, 4]) : [0, 1, 2, 3, 4].sort(() => Math.random() - 0.5);
      const f = (this.frame = document.createElement('iframe'));
      f.id = 'pgFrame'; f.tabIndex = -1; f.title = 'Πάντα Γκάζι!'; f.setAttribute('allow', 'autoplay');
      f.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;border:0;pointer-events:none;background:#12151c';
      f.src = 'js/pandagazi/index.html';
      this.c.after(f);
      this.timer = setInterval(() => this.poll(), 80);
    }
    end() {
      this.running = false; clearInterval(this.timer); this.c.hidden = true;
      if (this.frame) { this.frame.remove(); this.frame = null; }
    }
    get api() { try { return this.frame && this.frame.contentWindow.__tvgame; } catch (e) { return null; } }
    // κάθε αγώνας σε άλλον κόσμο και λίγο πιο δύσκολη πίστα· θυμάται ποιες παίχτηκαν τελευταία
    track() {
      let old = []; try { old = JSON.parse(localStorage.pgTracks || '[]'); } catch (e) {}
      const w = this.worlds[this.n % 5], lv = Math.min(2, this.n), a = [lv, lv + 1].map((k) => w * 4 + k), t = a.filter((k) => !old.includes(k));
      const k = (t.length ? t : a)[(Math.random() * (t.length || 2)) | 0];
      try { localStorage.pgTracks = JSON.stringify([k, ...old.filter((x) => x !== k)].slice(0, 8)); } catch (e) {}
      return k;
    }
    start(a) {
      this.sent = true;
      const drivers = this.duo.map((q) => ({ name: q.name, hex: q.color.hex, paint: PAINT[q.color.hex] || 0, scarf: SCARF[q.color.hex] || 0, bot: !!q.bot, gone: this.gone(q), wins: q.score }));
      a.onFx = (i, text, vib) => { const q = this.duo[i]; if (q && !q.bot) this.fx(q, text, vib || 0); };
      a.onResult = (i) => {
        const w = this.duo[i], l = this.duo[1 - i]; w.score++; this.n++; this.last = w;
        if (w.score >= this.WIN) this.done = w;
        else if (this.queue.length) { this.duo[1 - i] = this.queue.shift(); this.queue.push(l); }
        this.changed();
      };
      a.onNext = () => { if (this.over || !this.running) return; if (this.done) return this.finished(this.done); this.start(a); };
      a.race({ track: this.track(), drivers, need: this.WIN, tip: TIPS[(Math.random() * TIPS.length) | 0] }).catch((e) => console.error(e));
    }
    poll() {
      const a = this.api;
      if (!a || !this.running || this.over) return;
      const q = document.getElementById('quit');
      a.hold(!!q && !q.hidden);
      if (a.ready && !this.sent) this.start(a);
      if (a.mode !== 'card') this.duo.forEach((p, i) => a.gone(i, this.gone(p)));
      this.inf = a.info();
      const k = JSON.stringify(this.inf);
      if (k !== this.key) { this.key = k; this.changed(); }
    }
    input(part, m) {
      const a = this.api, i = this.duo.indexOf(part);
      if (!a || !a.ready || this.over || i < 0 || a.mode === 'card' || a.mode === 'load') return;
      a.input(i, m);
    }
    finished(w) {
      if (this.over) return;
      this.over = true; this.done = null;
      const rank = [...this.parts].sort((a, b) => b.score - a.score);
      this.sfx('win');
      this.h.onOver && this.h.onOver({ winner: w, title: 'Νικητής της κόντρας', icon: '🏁', stats: `${w.score} νίκες σε ${this.n} αγώνες`, rank: rank.map((q) => ({ name: q.name, color: q.color, st: q.score === 1 ? '1 νίκη' : `${q.score} νίκες` })) });
    }
    ctrl(part) {
      const i = this.duo.indexOf(part), f = this.inf, b = { mode: 'drive', scoreText: `Νίκες: ${part.score}/${this.WIN}`, turbo: 0, active: false, label: '', sub: '' };
      if (i < 0) return { ...b, label: `Τρέχουν: ${this.duo[0].name} και ${this.duo[1].name}`, sub: this.queue[0] === part ? 'Εσύ παίζεις με τον νικητή' : 'Περίμενε τη σειρά σου' };
      if (f && f.err) return { ...b, label: 'Δεν ξεκίνησε', sub: 'Δες την τηλεόραση' };
      if (!f || f.mode === 'boot' || f.mode === 'load' || !f.d[i]) return { ...b, label: 'Ετοιμάζεται η πίστα…', sub: 'Βάλε το δάχτυλο στο τιμόνι. Το γκάζι πατιέται μόνο του.' };
      if (f.mode === 'card') return { ...b, label: this.last === part ? 'Κέρδισες!' : 'Τερμάτισε πρώτος ο άλλος', sub: '' };
      const d = f.d[i];
      return { ...b, active: true, st: f.mode, turbo: d.t, air: d.air, pos: d.pos, label: f.mode === 'count' ? 'ΤΟΥΡΜΠΟ ακριβώς στο ΓΚΑΖΙ!' : d.over ? (d.over === 'win' ? 'ΝΙΚΗ!' : '') : `${d.pos}ος` };
    }
  }
  Mini.games.pandagazi = PandaGazi;
})();
