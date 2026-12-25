// «Αγκάθης»: 2D πλατφόρμα για έναν παίκτη. Τρέχει σε δικό του iframe (js/agkathis/), ώστε κώδικας,
// ήχος και μνήμη να φεύγουν τελείως στην έξοδο. Οι εντολές του κινητού περνούν από το tv-bridge.js.
(function () {
  'use strict';
  class Agkathis extends Mini.Base {
    begin(parts) {
      this.end();
      this.parts = parts;
      parts.forEach((p) => { p.score = 0; p.status = ''; });
      this.WIN = 0; this.over = false; this.running = true; this.key = ''; this.who = null; this.inf = null;
      const f = (this.frame = document.createElement('iframe'));
      f.id = 'agkFrame'; f.tabIndex = -1; f.title = 'Αγκάθης'; f.setAttribute('allow', 'autoplay');
      f.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;border:0;pointer-events:none;background:#1d130e';
      f.src = 'js/agkathis/index.html';
      this.c.after(f); // κάτω από το HUD και τα παράθυρα της εφαρμογής
      this.timer = setInterval(() => this.poll(), 100);
    }
    end() {
      this.running = false; clearInterval(this.timer); this.c.hidden = true;
      if (this.frame) { this.frame.remove(); this.frame = null; }
    }
    get api() { try { return this.frame && this.frame.contentWindow.__tvgame; } catch (e) { return null; } }
    // παίζει ο πρώτος συνδεδεμένος παίκτης
    player() { return this.parts.find((p) => p.p && p.p.connected) || null; }
    poll() {
      const a = this.api;
      if (!a || !a.info || !this.running || this.over) return;
      a.end = () => this.finished();
      const w = this.player();
      if (w !== this.who) { if (this.who) { a.release(); a.pause(); } this.who = w; }
      const q = document.getElementById('quit');
      a.hold(!!q && !q.hidden);
      this.inf = a.info();
      const k = JSON.stringify(this.inf) + (w ? w.name : '');
      if (k !== this.key) { this.key = k; this.changed(); }
    }
    input(part, m) { const a = this.api; if (a && a.input && part && !this.over && part === this.player()) a.input(m); }
    finished() {
      if (this.over) return;
      this.over = true;
      const w = this.player() || this.parts[0];
      let o = 0; try { o = JSON.parse(localStorage.agkathis || '{}').o || 0; } catch (e) {}
      this.sfx('win');
      this.h.onOver && this.h.onOver({ winner: w, title: 'Όλοι στο σπίτι!', icon: '🏮', stats: `Και τα επτά χελωνάκια είναι ελεύθερα · ${o} χρυσές ελιές`, rank: [] });
    }
    ctrl(part) {
      const i = this.inf || { hp: 3, ol: 0, card: true, ready: false }, w = this.player();
      const base = { mode: 'plat', scoreText: `❤ ${i.hp} · ${i.ol} ${i.ol === 1 ? 'ελιά' : 'ελιές'}`, shoot: 'ΕΛΙΑ', jump: 'ΠΗΔΑ', extra: 'ΚΥΛΑ' };
      if (w && part !== w) return { ...base, active: false, label: `Παίζει: ${w.name}`, sub: 'Ο Αγκάθης είναι για έναν παίκτη' };
      if (!i.ready) return { ...base, active: false, label: 'Φορτώνει…', sub: '' };
      if (i.card) return { ...base, active: true, shootOff: true, extra: '', jump: 'ΟΚ', label: 'Κοίτα την τηλεόραση', sub: i.choices > 1 ? 'Μοχλός: διάλεξε · ΟΚ: συνέχισε' : 'Πάτα ΟΚ για συνέχεια' };
      return { ...base, active: true, label: '', sub: '' };
    }
  }
  Mini.games.agkathis = Agkathis;
})();
