// Καραόκε — βήμα 1: δοκιμή μικροφώνου.
// Κάθε κινητό ανοίγει το μικρόφωνό του και στέλνει τη φωνή ζωντανά στην τηλεόραση (WebRTC μέσω PeerJS).
// Η τηλεόραση παίζει τη φωνή με λίγη ηχώ «σκηνής», δείχνει στάθμη και εκτίμηση καθυστέρησης.
(function () {
  'use strict';
  const { Base, U } = Mini;

  class Karaoke extends Base {
    setup() {
      this.WIN = 0;
      this.phase = 'mic';
      this.blocked = false;
      this.parts.forEach((p) => { p.mic = { on: false, live: false, muted: false, vol: 6, fx: true, lvl: 0, plvl: 0, peak: 0, lat: null, t: 0 }; });
      this.unlock = () => this.resumeAll();
      addEventListener('keydown', this.unlock);
      addEventListener('pointerdown', this.unlock);
      this.banner('🎤 Δοκιμή μικροφώνου', '#ff5ac8');
      this.statT = setInterval(() => this.stats(), 2000);
    }

    end() {
      super.end();
      clearInterval(this.statT);
      removeEventListener('keydown', this.unlock);
      removeEventListener('pointerdown', this.unlock);
      (this.parts || []).forEach((p) => this.drop(p));
    }

    // ---------- ήχος ----------
    ac() {
      if (this.h.audio) return this.h.audio();
      return null;
    }

    master() {
      const a = this.ac();
      if (!a) return null;
      if (this.out && this.out.ctx === a) return this.out;
      const comp = a.createDynamicsCompressor();
      comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.2;
      comp.connect(a.destination);
      // ηχώ «σκηνής»: συνθετική απόκριση αίθουσας (θόρυβος που σβήνει)
      const len = Math.round(a.sampleRate * 1.8), ir = a.createBuffer(2, len, a.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
      }
      const rev = a.createConvolver(); rev.buffer = ir;
      const revOut = a.createGain(); revOut.gain.value = 0.55;
      rev.connect(revOut).connect(comp);
      this.out = { ctx: a, comp, rev };
      return this.out;
    }

    onCall(part, call) {
      if (!part) return call.close();
      this.drop(part);
      const m = part.mic;
      m.call = call;
      call.on('stream', (stream) => { if (m.call === call) this.attach(part, stream); });
      call.on('close', () => { if (m.call === call) { this.detach(part); m.call = null; this.changed(); } });
      call.on('error', () => { if (m.call === call) { this.detach(part); m.call = null; this.changed(); } });
      try { call.answer(); } catch (e) { return; }
      this.lowLatency(call);
    }

    lowLatency(call) {
      // ζητάμε από τον browser όσο γίνεται μικρότερη αναμονή (jitter buffer) στον ήχο που λαμβάνουμε
      const set = () => {
        const pc = call.peerConnection;
        if (!pc || !pc.getReceivers) return;
        pc.getReceivers().forEach((r) => {
          try { if ('jitterBufferTarget' in r) r.jitterBufferTarget = 0; } catch (e) {}
          try { if ('playoutDelayHint' in r) r.playoutDelayHint = 0; } catch (e) {}
        });
      };
      set(); setTimeout(set, 800); setTimeout(set, 3000);
    }

    attach(part, stream) {
      const m = part.mic;
      this.detach(part);
      m.stream = stream;
      // Το <audio> χρειάζεται πάντα: ο Chrome δεν «ανοίγει» τον απομακρυσμένο ήχο στο Web Audio χωρίς αυτό.
      const el = new Audio();
      el.autoplay = true; el.playsInline = true; el.srcObject = stream;
      m.el = el;
      const o = this.master();
      if (o && o.ctx.state === 'running') {
        try {
          const a = o.ctx, src = a.createMediaStreamSource(stream);
          const gain = a.createGain(), send = a.createGain(), an = a.createAnalyser();
          an.fftSize = 512; an.smoothingTimeConstant = 0.3;
          src.connect(an); src.connect(gain); gain.connect(o.comp); gain.connect(send); send.connect(o.rev);
          m.nodes = { src, gain, send, an, buf: new Float32Array(an.fftSize) };
          el.muted = true;
        } catch (e) { m.nodes = null; el.muted = false; }
      } else el.muted = false;
      this.applyMix(part);
      const p = el.play();
      if (p && p.catch) p.catch(() => { this.blocked = true; this.changed(); });
      m.live = true;
      this.sfx('join');
      this.changed();
    }

    detach(part) {
      const m = part.mic;
      if (m.nodes) { try { m.nodes.src.disconnect(); m.nodes.gain.disconnect(); m.nodes.send.disconnect(); } catch (e) {} m.nodes = null; }
      if (m.el) { try { m.el.pause(); m.el.srcObject = null; } catch (e) {} m.el = null; }
      m.stream = null; m.live = false; m.lvl = 0;
    }

    drop(part) {
      const m = part.mic;
      if (!m) return;
      const c = m.call; m.call = null;
      this.detach(part);
      if (c) try { c.close(); } catch (e) {}
    }

    applyMix(part) {
      const m = part.mic, g = m.muted ? 0 : (m.vol / 6) * 1.1;
      if (m.nodes) {
        m.nodes.gain.gain.value = g;
        m.nodes.send.gain.value = m.fx ? g * 0.45 : 0;
      } else if (m.el) m.el.volume = U.clamp(g / 1.9, 0, 1);
    }

    resumeAll() {
      const a = this.ac();
      if (a && a.state !== 'running') a.resume();
      let any = false;
      this.parts.forEach((p) => {
        const m = p.mic;
        if (!m || !m.stream) return;
        if (a && a.state === 'running' && !m.nodes) { this.attach(p, m.stream); any = true; return; }
        if (m.el) { const r = m.el.play(); if (r && r.then) r.then(() => { this.blocked = false; }).catch(() => {}); }
      });
      if (!any) this.blocked = false;
    }

    async stats() {
      for (const p of this.parts) {
        const m = p.mic, pc = m && m.call && m.call.peerConnection;
        if (!pc || !pc.getStats || !m.live) { if (m) m.lat = null; continue; }
        try {
          const rep = await pc.getStats();
          let rtt = null, jb = null;
          rep.forEach((s) => {
            if (s.type === 'candidate-pair' && s.state === 'succeeded' && s.nominated && s.currentRoundTripTime != null) rtt = s.currentRoundTripTime;
            if (s.type === 'inbound-rtp' && (s.kind === 'audio' || s.mediaType === 'audio') && s.jitterBufferEmittedCount) {
              jb = s.jitterBufferDelay / s.jitterBufferEmittedCount;
            }
          });
          // καθυστέρηση ≈ μισό RTT + αναμονή jitter buffer + ~60 ms λήψη/κωδικοποίηση/αναπαραγωγή
          if (rtt != null || jb != null) m.lat = Math.round(((rtt || 0) / 2 + (jb || 0.04)) * 1000 + 60);
        } catch (e) {}
      }
      this.changed();
    }

    // ---------- είσοδος από κινητό ----------
    input(part, d) {
      if (!part || !part.mic || d.type !== 'mic') return;
      const m = part.mic;
      if (d.a === 'lvl') { m.plvl = U.clamp(+d.v || 0, 0, 1); m.t = this.time; return; }
      if (d.a === 'on') { m.on = !!d.v; if (!m.on) this.drop(part); }
      if (d.a === 'mute') m.muted = !!d.v;
      if (d.a === 'vol') m.vol = U.clamp(Math.round(+d.v || 0), 0, 10);
      if (d.a === 'fx') m.fx = !!d.v;
      this.applyMix(part);
      this.changed();
    }

    ctrl(part) {
      const m = part.mic || {};
      return {
        mode: 'mic', live: !!m.live, muted: !!m.muted, vol: m.vol, fx: !!m.fx, lat: m.lat,
        label: m.live ? (m.muted ? 'Σίγαση' : 'Ακούγεσαι στην τηλεόραση!') : 'Δοκιμή μικροφώνου',
        sub: m.live ? 'Τραγούδα ή μίλα. Κράτα το κινητό μακριά από τα ηχεία για να μη σφυρίζει.' : 'Πάτα το μικρόφωνο για να ακουστείς στην τηλεόραση.',
      };
    }

    // ---------- κίνηση ----------
    update(dt) {
      for (const p of this.parts) {
        const m = p.mic;
        let v = 0;
        if (m.nodes) {
          const b = m.nodes.buf; m.nodes.an.getFloatTimeDomainData(b);
          let s = 0; for (let i = 0; i < b.length; i++) s += b[i] * b[i];
          v = U.clamp(Math.sqrt(s / b.length) * 4.5, 0, 1);
          if (m.muted) v = 0;
        } else if (m.live && this.time - m.t < 1) v = m.muted ? 0 : m.plvl;
        m.lvl += (v - m.lvl) * Math.min(1, dt * (v > m.lvl ? 30 : 8));
        m.peak = Math.max(m.lvl, m.peak - dt * 0.6);
      }
    }

    // ---------- σχεδίαση ----------
    draw() {
      const x = this.ctx, W = this.W, H = this.H, vh = this.vh, t = this.time;
      const loud = Math.max(0, ...this.parts.map((p) => p.mic.lvl));
      // φόντο: σκηνή
      const g = x.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#12052e'); g.addColorStop(0.6, '#2a0b4d'); g.addColorStop(1, '#090214');
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      // προβολείς
      x.save(); x.globalCompositeOperation = 'lighter';
      const live = this.parts.filter((p) => p.mic.live);
      const beams = live.length ? live : [{ color: { hex: '#ff5ac8' }, mic: { lvl: 0.15 } }, { color: { hex: '#3da9ff' }, mic: { lvl: 0.15 } }];
      beams.forEach((p, i) => {
        const n = beams.length, bx = W * ((i + 0.5) / n), sw = Math.sin(t * 0.6 + i * 1.7) * W * 0.12;
        const a = 0.1 + p.mic.lvl * 0.35;
        const gr = x.createLinearGradient(bx, 0, bx + sw, H * 0.85);
        gr.addColorStop(0, U.rgba(p.color.hex, a)); gr.addColorStop(1, U.rgba(p.color.hex, 0));
        x.fillStyle = gr; x.beginPath();
        x.moveTo(bx - W * 0.015, -10); x.lineTo(bx + W * 0.015, -10);
        x.lineTo(bx + sw + W * 0.16, H * 0.85); x.lineTo(bx + sw - W * 0.16, H * 0.85); x.closePath(); x.fill();
      });
      x.restore();
      // πάτωμα σκηνής
      const fy = H * 0.8;
      const fg = x.createRadialGradient(W / 2, fy, 0, W / 2, fy, W * 0.55);
      fg.addColorStop(0, `rgba(255,90,200,${0.22 + loud * 0.3})`); fg.addColorStop(1, 'rgba(255,90,200,0)');
      x.fillStyle = fg; x.beginPath(); x.ellipse(W / 2, fy, W * 0.55, H * 0.14, 0, 0, 7); x.fill();

      // τίτλος
      this.text('🎤 Καραόκε', W / 2, vh * 10, vh * 8, '#fff', { fam: 'Comfortaa', w: 700 });
      this.text('ΔΟΚΙΜΗ ΜΙΚΡΟΦΩΝΟΥ', W / 2, vh * 17.5, vh * 2.8, '#ff9be0', { stroke: false, w: 800 });

      // κάρτες μικροφώνων
      const n = this.parts.length, cw = Math.min(W * 0.21, vh * 38), ch = vh * 46, gap = vh * 3;
      let X = (W - (n * cw + (n - 1) * gap)) / 2;
      const Y = vh * 24;
      for (const p of this.parts) { this.card(p, X, Y, cw, ch); X += cw + gap; }

      // οδηγίες
      const tip = live.length
        ? 'Ένταση και ηχώ ρυθμίζονται από το κινητό · κράτα το κινητό μακριά από τα ηχεία για να μη σφυρίζει'
        : 'Στο κινητό πάτα το μεγάλο μικρόφωνο και δώσε άδεια στον browser';
      this.text(tip, W / 2, H - vh * 9, vh * 2.4, '#e9e4ff', { stroke: false, w: 600 });
      if (this.blocked) {
        const bw = vh * 70, bh = vh * 7, bx = (W - bw) / 2, by = H - vh * 22;
        U.rr(x, bx, by, bw, bh, vh * 2); x.fillStyle = '#ffc93d'; x.fill();
        this.text('Πάτα OK στο τηλεχειριστήριο για να ακουστεί ο ήχος', W / 2, by + bh / 2, vh * 2.6, U.INK, { stroke: false });
      }
    }

    card(p, X, Y, cw, ch) {
      const x = this.ctx, vh = this.vh, m = p.mic, c = p.color.hex;
      U.rr(x, X, Y, cw, ch, vh * 3);
      x.fillStyle = 'rgba(10,5,30,.78)'; x.fill();
      x.lineWidth = vh * 0.45; x.strokeStyle = m.live ? c : 'rgba(255,255,255,.16)'; x.stroke();
      // όνομα
      x.font = this.font(vh * 3.2); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = c;
      let nm = p.name; while (x.measureText(nm).width > cw - vh * 4 && nm.length > 2) nm = nm.slice(0, -2) + '…';
      x.fillText(nm, X + cw / 2, Y + vh * 5);
      // μικρόφωνο με παλμό
      const cx = X + cw / 2, cy = Y + vh * 18, r = vh * 7.5 * (1 + m.lvl * 0.25);
      if (m.live) {
        x.beginPath(); x.arc(cx, cy, r * (1.18 + m.lvl * 0.3), 0, 7); x.fillStyle = U.rgba(c, 0.12 + m.lvl * 0.3); x.fill();
      }
      x.beginPath(); x.arc(cx, cy, r, 0, 7);
      x.fillStyle = m.live ? c : 'rgba(255,255,255,.1)'; x.fill();
      x.lineWidth = vh * 0.5; x.strokeStyle = U.INK; x.stroke();
      this.micIcon(cx, cy, vh * 5.2, m.live ? '#fff' : 'rgba(255,255,255,.45)', m.muted);
      // στάθμη (VU)
      const bx = X + vh * 3, bw = cw - vh * 6, by = Y + vh * 31, bh = vh * 2.4, seg = 14;
      for (let i = 0; i < seg; i++) {
        const k = i / seg, on = m.lvl > k + 0.01;
        const col = k > 0.8 ? '#ff4d5e' : k > 0.6 ? '#ffc93d' : '#3ddc84';
        x.fillStyle = on ? col : 'rgba(255,255,255,.1)';
        U.rr(x, bx + (bw / seg) * i + 1, by, bw / seg - 3, bh, vh * 0.5); x.fill();
      }
      const pk = Math.min(seg - 1, Math.floor(m.peak * seg));
      if (m.peak > 0.03) { x.fillStyle = '#fff'; x.fillRect(bx + (bw / seg) * pk + 1, by - vh * 0.5, bw / seg - 3, vh * 0.4); }
      // κατάσταση
      let st, sc = '#cfc8ea';
      if (m.live && m.muted) { st = 'σίγαση'; sc = '#ffc93d'; } else if (m.live) { st = '● ΖΩΝΤΑΝΑ'; sc = '#ff6b7a'; } else if (m.on) st = 'συνδέεται…'; else st = 'κλειστό μικρόφωνο';
      x.font = this.font(vh * 2.5, 800); x.fillStyle = sc; x.fillText(st, X + cw / 2, Y + vh * 37.5);
      x.font = this.font(vh * 2, 600); x.fillStyle = '#9f96c8';
      const info = m.live ? `ένταση ${m.vol}/10 · ηχώ ${m.fx ? 'ναι' : 'όχι'}` + (m.lat ? ` · ≈${m.lat} ms` : '') : 'πάτα το μικρόφωνο στο κινητό';
      x.fillText(info, X + cw / 2, Y + vh * 42);
    }

    micIcon(cx, cy, s, col, muted) {
      const x = this.ctx;
      x.save(); x.translate(cx, cy); x.fillStyle = col; x.strokeStyle = col;
      x.lineWidth = s * 0.12; x.lineCap = 'round';
      U.rr(x, -s * 0.22, -s * 0.62, s * 0.44, s * 0.78, s * 0.22); x.fill();
      x.beginPath(); x.arc(0, -s * 0.05, s * 0.38, 0.15, Math.PI - 0.15); x.stroke();
      x.beginPath(); x.moveTo(0, s * 0.33); x.lineTo(0, s * 0.55); x.moveTo(-s * 0.2, s * 0.56); x.lineTo(s * 0.2, s * 0.56); x.stroke();
      if (muted) { x.strokeStyle = '#ff4d5e'; x.lineWidth = s * 0.14; x.beginPath(); x.moveTo(-s * 0.55, -s * 0.6); x.lineTo(s * 0.55, s * 0.6); x.stroke(); }
      x.restore();
    }
  }

  Mini.games.karaoke = Karaoke;
})();
