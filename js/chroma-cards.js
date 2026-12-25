// Χρωμοφύλλα: η σχεδίαση των φύλλων, κοινή για την τηλεόραση και το κινητό.
// Κάθε χρώμα έχει δική του εικονογράφηση (παπαρούνες, ήλιοι, φύλλα, θάλασσα), ώστε τα χρώματα
// να ξεχωρίζουν και από το σχέδιο. Κάθε φύλλο ζωγραφίζεται μία φορά σε κρυφό καμβά και μετά αντιγράφεται.
(function () {
  'use strict';
  const HEX = { R: '#ec3b43', Y: '#ffc21a', G: '#22b35e', B: '#2d7ff0' };
  // σκούρος τόνος κάθε χρώματος: περίγραμμα των αριθμών
  const DARK = { R: '#5c0713', Y: '#6b3600', G: '#043d20', B: '#06265e', W: '#120d2b' };
  const COLS = ['R', 'Y', 'G', 'B'];
  const DIGITS = '"Chroma Digits", "Noto Sans", sans-serif';
  const base = (c) => String(c).split('.')[0];
  const colOf = (c) => { const b = base(c); return HEX[b[0]] ? b[0] : null; };
  const valOf = (c) => { const b = base(c); return HEX[b[0]] ? b.slice(1) : b; };

  const art = {}, cache = new Map(), waiting = [];
  let started = false;
  function refresh() { cache.clear(); waiting.forEach((f) => f()); }
  // φορτώνει τις εικόνες μία φορά· ώσπου να έρθουν, τα φύλλα βγαίνουν με σκέτο χρώμα
  function load(cb) {
    if (cb) waiting.push(cb);
    if (started) return;
    started = true;
    for (const k of ['R', 'Y', 'G', 'B', 'W', 'back']) {
      const im = new Image();
      im.onload = () => { art[k] = im; refresh(); };
      im.src = `img/chroma/card-${k}.webp`;
    }
    if (window.FontFace) {
      new FontFace('Chroma Digits', 'url(img/chroma/digits.woff2)').load()
        .then((f) => { document.fonts.add(f); refresh(); }).catch(() => {});
    }
  }

  function rr(x, X, Y, w, h, r) {
    x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r);
    x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath();
  }

  // τετράφυλλο: το σήμα του παιχνιδιού και το σύμβολο «διαλέγεις χρώμα»
  function clover(x, cx, cy, r, chosen) {
    x.save(); x.translate(cx, cy);
    COLS.forEach((k, i) => {
      x.save(); x.rotate(i * Math.PI / 2 - Math.PI / 4);
      const big = chosen === k ? 1.14 : 1;
      x.scale(big, big);
      x.beginPath(); x.moveTo(0, -r * 0.06);
      x.bezierCurveTo(-r * 0.62, -r * 0.3, -r * 0.5, -r * 0.92, 0, -r);
      x.bezierCurveTo(r * 0.5, -r * 0.92, r * 0.62, -r * 0.3, 0, -r * 0.06); x.closePath();
      x.lineJoin = 'round'; x.lineWidth = r * 0.17; x.strokeStyle = DARK.W; x.stroke();
      const g = x.createLinearGradient(-r * 0.4, -r, r * 0.4, 0);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.32, HEX[k]); g.addColorStop(1, HEX[k]);
      x.fillStyle = g; x.fill();
      if (chosen && chosen !== k) { x.fillStyle = 'rgba(18,13,43,.62)'; x.fill(); }
      x.lineWidth = r * 0.05; x.lineCap = 'round'; x.strokeStyle = 'rgba(18,13,43,.35)';
      x.beginPath(); x.moveTo(0, -r * 0.2); x.lineTo(0, -r * 0.72); x.stroke();
      x.restore();
    });
    x.restore();
  }

  // σύμβολο φύλλου: αριθμός, ⊘, ⇄, +2, +4 ή τετράφυλλο. s = ύψος συμβόλου
  function sym(x, v, cx, cy, s, fill, ink, chosen) {
    if (v === 'W') return clover(x, cx, cy, s * 0.5, chosen);
    x.save(); x.translate(cx, cy); x.lineCap = 'round'; x.lineJoin = 'round';
    if (v === 'S') {
      const p = () => { x.beginPath(); x.arc(0, 0, s * 0.36, 0, 7); x.moveTo(-s * 0.25, s * 0.25); x.lineTo(s * 0.25, -s * 0.25); x.stroke(); };
      x.strokeStyle = ink; x.lineWidth = s * 0.27; p();
      x.strokeStyle = fill; x.lineWidth = s * 0.14; p();
    } else if (v === 'V') {
      // δύο βέλη που πάνε αντίθετα
      const arrow = (grow) => {
        for (const k of [1, -1]) {
          x.save(); x.scale(k, k); x.translate(0, -s * 0.2);
          x.beginPath(); x.moveTo(-s * 0.34, -s * 0.075); x.lineTo(s * 0.08, -s * 0.075); x.lineTo(s * 0.08, -s * 0.22); x.lineTo(s * 0.4, 0);
          x.lineTo(s * 0.08, s * 0.22); x.lineTo(s * 0.08, s * 0.075); x.lineTo(-s * 0.34, s * 0.075); x.closePath();
          if (grow) { x.lineWidth = s * 0.14; x.strokeStyle = ink; x.stroke(); } else { x.fillStyle = fill; x.fill(); }
          x.restore();
        }
      };
      arrow(true); arrow(false);
    } else {
      const t = v === 'D' ? '+2' : v === 'F' ? '+4' : v;
      x.font = `700 ${s * (t.length > 1 ? 0.92 : 1.12)}px ${DIGITS}`;
      x.textAlign = 'center'; x.textBaseline = 'alphabetic';
      const m = x.measureText(t);
      const dy = ((m.actualBoundingBoxAscent || s * 0.7) - (m.actualBoundingBoxDescent || 0)) / 2;
      x.lineWidth = s * 0.17; x.strokeStyle = ink; x.strokeText(t, 0, dy);
      x.fillStyle = fill; x.fillText(t, 0, dy);
      if (v === '6' || v === '9') {
        // γραμμή κάτω από το 6 και το 9, για να μη μπερδεύονται ανάποδα
        const y = dy + s * 0.17;
        x.lineWidth = s * 0.2; x.strokeStyle = ink; x.beginPath(); x.moveTo(-s * 0.17, y); x.lineTo(s * 0.17, y); x.stroke();
        x.lineWidth = s * 0.08; x.strokeStyle = fill; x.stroke();
      }
    }
    x.restore();
  }

  function paint(x, c, w, h, face, chosen) {
    const col = face ? colOf(c) : null, v = face ? valOf(c) : null;
    const key = face ? col || 'W' : 'back', im = art[key];
    const rim = h * 0.028, rad = h * 0.085;
    // χαρτόνι: ανοιχτό περιθώριο με λεπτή ακμή
    rr(x, 0, 0, w, h, rad); x.fillStyle = '#fffdf6'; x.fill();
    x.save();
    rr(x, rim, rim, w - rim * 2, h - rim * 2, rad - rim * 0.7); x.clip();
    x.fillStyle = face ? HEX[col] || '#1b1736' : '#3a2470'; x.fillRect(0, 0, w, h);
    if (im) {
      const k = Math.max(w / im.width, h / im.height), iw = im.width * k, ih = im.height * k;
      x.drawImage(im, (w - iw) / 2, (h - ih) / 2, iw, ih);
    }
    if (face) {
      // φωτεινό κέντρο ώστε ο αριθμός να διαβάζεται από μακριά
      const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.56);
      const mid = col ? HEX[col] : '#1b1736';
      g.addColorStop(0, mid); g.addColorStop(0.45, mid + 'cc'); g.addColorStop(1, mid + '00');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
    }
    // γυάλισμα στην πάνω γωνία
    const s = x.createLinearGradient(0, 0, w * 0.8, h * 0.6);
    s.addColorStop(0, 'rgba(255,255,255,.26)'); s.addColorStop(0.42, 'rgba(255,255,255,.05)'); s.addColorStop(0.43, 'rgba(255,255,255,0)');
    x.fillStyle = s; x.fillRect(0, 0, w, h);
    x.restore();
    rr(x, 0.5, 0.5, w - 1, h - 1, rad); x.lineWidth = Math.max(1, h * 0.005); x.strokeStyle = 'rgba(30,16,50,.28)'; x.stroke();
    if (!face) return;
    const ink = DARK[col || 'W'];
    if (v === 'W') clover(x, w / 2, h / 2, w * 0.36, chosen);
    else if (v === 'F') { clover(x, w / 2, h * 0.5, w * 0.38, chosen); sym(x, 'F', w / 2, h / 2, h * 0.3, '#fff', ink); }
    else sym(x, v, w / 2, h / 2, h * (/\d/.test(v) ? 0.46 : v === 'D' ? 0.42 : 0.44), '#fff', ink);
    for (const k of [0, 1]) {
      x.save(); if (k) { x.translate(w, h); x.rotate(Math.PI); }
      sym(x, v, w * 0.185, h * 0.135, h * (v === 'W' ? 0.13 : 0.165), '#fff', ink);
      x.restore();
    }
  }

  // έτοιμο φύλλο σε καμβά ύψους h εικονοστοιχείων (στρογγυλεμένο, ώστε να ξαναχρησιμοποιείται)
  function sprite(c, h, face = true, chosen = null) {
    h = Math.max(32, Math.ceil(h / 16) * 16);
    const key = `${face ? base(c) : '#'}|${chosen || ''}|${h}`;
    let cv = cache.get(key);
    if (cv) return cv;
    if (cache.size > 260) cache.clear();
    cv = document.createElement('canvas');
    cv.width = Math.round(h * 0.7); cv.height = h;
    paint(cv.getContext('2d'), c, cv.width, cv.height, face, chosen);
    cache.set(key, cv);
    return cv;
  }

  window.ChromaCards = { HEX, DARK, COLS, load, sprite, sym, clover };
})();
