// «Κρυφή Φάλαγγα»: παιχνίδι στρατηγικής με κρυμμένους στρατούς, ένας παίκτης εναντίον υπολογιστή.
// Η παρτίδα τρέχει σε δικό της iframe (js/falagga/). Το κινητό δείχνει την πίστα και στέλνει ποιο τετράγωνο αγγίχτηκε.
(function () {
  'use strict';
  class Falagga extends Mini.Base {
    begin(parts) {
      this.end();
      this.parts = parts;
      parts.forEach((p) => { p.score = 0; p.status = ''; });
      this.WIN = 0; this.over = false; this.running = true; this.key = ''; this.inf = null;
      const f = (this.frame = document.createElement('iframe'));
      f.id = 'kfFrame'; f.tabIndex = -1; f.title = 'Κρυφή Φάλαγγα'; f.setAttribute('allow', 'autoplay');
      f.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;border:0;pointer-events:none;background:#1b1410';
      f.src = 'js/falagga/index.html';
      this.c.after(f);
      this.timer = setInterval(() => this.poll(), 80);
    }
    end() {
      this.running = false; clearInterval(this.timer); this.c.hidden = true;
      if (this.frame) { this.frame.remove(); this.frame = null; }
    }
    get api() { try { return this.frame && this.frame.contentWindow.__tvgame; } catch (e) { return null; } }
    player() { return this.parts.find((p) => p.p && p.p.connected) || null; }
    poll() {
      const a = this.api;
      if (!a || !a.info || !this.running || this.over) return;
      a.onEnd = (r) => this.finished(r);
      a.onFx = (t, v) => { const w = this.player(); if (w) this.fx(w, t, v || 0); };
      const w = this.player();
      this.inf = a.info();
      const k = JSON.stringify(this.inf) + (w ? w.name : '');
      if (k !== this.key) { this.key = k; this.changed(); }
    }
    input(part, m) {
      const a = this.api;
      if (!a || !a.ready || !part || this.over || part !== this.player() || m.type !== 'card') return;
      if (m.act === 'cell') a.tap(m.v); else a.cmd(String(m.act), m.v);
      this.poll();
    }
    finished(r) {
      if (this.over || !this.running) return;
      this.over = true;
      const me = this.player() || this.parts[0], draw = r.w < 0;
      const w = r.w === 1 ? { name: r.foe[0].toUpperCase() + r.foe.slice(1), color: { hex: r.foeHex } } : draw ? { name: 'Ισοπαλία', color: { hex: '#ffe6ae' } } : me;
      if (r.w === 0) this.sfx('win');
      this.h.onOver && this.h.onOver({ winner: w, title: r.w === 1 ? 'Νίκησε ο υπολογιστής' : draw ? 'Τέλος μάχης' : `Νίκησε η ${r.me}`, icon: r.w === 0 ? '🏆' : '🛡', stats: r.why, rank: [] });
    }
    ctrl(part) {
      const w = this.player(), i = this.inf || { ph: 'load' };
      if (w && part !== w) return { mode: 'board', ph: 'watch', label: `Παίζει: ${w.name}`, sub: 'Η Κρυφή Φάλαγγα είναι για έναν παίκτη' };
      return { mode: 'board', ...i };
    }
  }
  Mini.games.falagga = Falagga;
})();
