// Ξερή: η σχεδίαση του τραπουλόχαρτου, κοινή για την τηλεόραση και το κινητό.
// Τα σύμβολα είναι σχήματα (όχι γράμματα της συσκευής), ώστε να βγαίνουν ίδια παντού.
// Κάθε φύλλο ζωγραφίζεται μία φορά σε κρυφό καμβά και μετά αντιγράφεται.
(function () {
  'use strict';
  const RED = '#c8152b', BLACK = '#17151f', GOLD = '#b88a35', PAPER = '#fdf8ea';
  const rankOf = (c) => c.slice(0, -1), suitOf = (c) => c.slice(-1);
  const isRed = (c) => 'HD'.includes(suitOf(c));
  const NAME = { S: 'Μπαστούνι', H: 'Κούπα', D: 'Καρό', C: 'Σπαθί' };
  const FACE = { A: 'Άσος', J: 'Βαλές', Q: 'Ντάμα', K: 'Ρήγας' };
  const label = (c) => `${FACE[rankOf(c)] || rankOf(c)} ${NAME[suitOf(c)]}`;

  const art = {}, cache = new Map(), waiting = [];
  let started = false;
  function load(cb) {
    if (cb) waiting.push(cb);
    if (started) return;
    started = true;
    let left = 13;
    const done = () => { if (--left === 0) { cache.clear(); waiting.forEach((f) => f()); } };
    const names = ['back'];
    for (const r of ['J', 'Q', 'K']) for (const s of ['S', 'H', 'D', 'C']) names.push(r + s);
    for (const n of names) {
      const im = new Image();
      im.onload = () => { art[n] = im; done(); }; im.onerror = done;
      im.src = `img/xeri/${n}.webp`;
    }
  }

  function rr(x, X, Y, w, h, r) {
    x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r);
    x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath();
  }

  // σύμβολο με κέντρο cx,cy και ύψος s
  function suit(x, s, cx, cy, h, fill, flip) {
    x.save(); x.translate(cx, cy); if (flip) x.rotate(Math.PI); x.scale(h / 100, h / 100);
    x.beginPath();
    const foot = () => { x.moveTo(-3, 8); x.bezierCurveTo(-3, 32, -10, 44, -24, 49); x.lineTo(24, 49); x.bezierCurveTo(10, 44, 3, 32, 3, 8); x.closePath(); };
    if (s === 'H') {
      x.moveTo(0, 48); x.bezierCurveTo(-12, 24, -46, 6, -46, -21); x.bezierCurveTo(-46, -39, -33, -48, -21, -48); x.bezierCurveTo(-10, -48, -3, -40, 0, -29);
      x.bezierCurveTo(3, -40, 10, -48, 21, -48); x.bezierCurveTo(33, -48, 46, -39, 46, -21); x.bezierCurveTo(46, 6, 12, 24, 0, 48);
    } else if (s === 'D') {
      x.moveTo(0, -50); x.quadraticCurveTo(15, -20, 38, 0); x.quadraticCurveTo(15, 20, 0, 50); x.quadraticCurveTo(-15, 20, -38, 0); x.quadraticCurveTo(-15, -20, 0, -50);
    } else if (s === 'S') {
      x.moveTo(0, -50); x.bezierCurveTo(12, -26, 45, -10, 45, 14); x.bezierCurveTo(45, 30, 33, 37, 22, 37); x.bezierCurveTo(12, 37, 4, 31, 0, 20);
      x.bezierCurveTo(-4, 31, -12, 37, -22, 37); x.bezierCurveTo(-33, 37, -45, 30, -45, 14); x.bezierCurveTo(-45, -10, -12, -26, 0, -50); foot();
    } else {
      for (const [a, b] of [[0, -27], [-23, 10], [23, 10]]) { x.moveTo(a + 22, b); x.arc(a, b, 22, 0, 7); }
      x.moveTo(-14, -12); x.lineTo(14, -12); x.lineTo(14, 18); x.lineTo(-14, 18); x.closePath(); foot();
    }
    x.fillStyle = fill; x.fill('nonzero');
    x.restore();
  }

  // θέσεις συμβόλων (x%, y%) όπως στα αληθινά φύλλα
  const L = 30, R = 70, T = 19, B = 81;
  const PIPS = {
    2: [[50, T], [50, B]], 3: [[50, T], [50, 50], [50, B]], 4: [[L, T], [R, T], [L, B], [R, B]], 5: [[L, T], [R, T], [50, 50], [L, B], [R, B]],
    6: [[L, T], [R, T], [L, 50], [R, 50], [L, B], [R, B]], 7: [[L, T], [R, T], [50, 34.5], [L, 50], [R, 50], [L, B], [R, B]],
    8: [[L, T], [R, T], [50, 34.5], [L, 50], [R, 50], [50, 65.5], [L, B], [R, B]],
    9: [[L, T], [R, T], [L, 39.7], [R, 39.7], [50, 50], [L, 60.3], [R, 60.3], [L, B], [R, B]],
    10: [[L, T], [R, T], [50, 29.3], [L, 39.7], [R, 39.7], [L, 60.3], [R, 60.3], [50, 70.7], [L, B], [R, B]],
  };

  function paint(x, c, w, h, face) {
    const rad = h * 0.055;
    rr(x, 0, 0, w, h, rad);
    const p = x.createLinearGradient(0, 0, w, h); p.addColorStop(0, '#fffdf6'); p.addColorStop(0.6, PAPER); p.addColorStop(1, '#efe5cc');
    x.fillStyle = p; x.fill();
    if (!face) {
      const m = h * 0.028;
      x.save(); rr(x, m, m, w - m * 2, h - m * 2, rad * 0.6); x.fillStyle = '#8d1426'; x.fill(); x.clip();
      if (art.back) x.drawImage(art.back, m, m, w - m * 2, h - m * 2);
      x.restore();
    } else {
      const r = rankOf(c), s = suitOf(c), col = isRed(c) ? RED : BLACK;
      // γωνίες
      for (const k of [0, 1]) {
        x.save(); if (k) { x.translate(w, h); x.rotate(Math.PI); }
        x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
        x.font = `800 ${h * 0.142}px "Noto Sans", sans-serif`;
        x.save(); x.translate(w * 0.118, h * 0.135); x.scale(r === '10' ? 0.68 : 0.92, 1); x.fillText(r, 0, 0); x.restore();
        suit(x, s, w * 0.118, h * 0.195, h * 0.082, col);
        x.restore();
      }
      const im = art[c];
      if ('JQK'.includes(r)) {
        // φιγούρα: δύο όψεις, η κάτω γυρισμένη ανάποδα όπως στα αληθινά
        const X = w * 0.215, Y = h * 0.075, W = w - X * 2, H = h - Y * 2;
        x.fillStyle = '#fbf0d2'; x.fillRect(X, Y, W, H);
        for (const k of [0, 1]) {
          x.save(); if (k) { x.translate(w, h); x.rotate(Math.PI); }
          x.beginPath(); x.rect(X, Y, W, H / 2 + (k ? 0 : 0.5)); x.clip();
          if (im) { const z = Math.max(W / im.width, H / 2 / im.height), iw = im.width * z; x.drawImage(im, X + (W - iw) / 2, Y, iw, im.height * z); }
          else { x.fillStyle = col; x.font = `800 ${h * 0.22}px "Noto Sans", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(r, w / 2, h * 0.28); }
          suit(x, s, X + w * 0.085, Y + h * 0.07, h * 0.085, col);
          x.restore();
        }
        x.fillStyle = GOLD; x.fillRect(X, h / 2 - h * 0.004, W, h * 0.008);
        x.lineWidth = Math.max(1, h * 0.007); x.strokeStyle = GOLD; x.strokeRect(X, Y, W, H);
        x.lineWidth = Math.max(0.6, h * 0.003); x.strokeStyle = col; x.strokeRect(X - h * 0.008, Y - h * 0.008, W + h * 0.016, H + h * 0.016);
      } else if (r === 'A') {
        suit(x, s, w / 2, h / 2, h * 0.36, col);
        suit(x, s, w / 2, h / 2 - h * 0.005, h * 0.27, 'rgba(255,255,255,.16)');
      } else {
        for (const [a, b] of PIPS[r] || []) suit(x, s, w * a / 100, h * b / 100, h * 0.148, col, b > 50);
      }
    }
    // απαλό γυάλισμα και λεπτή ακμή
    rr(x, 0, 0, w, h, rad);
    const g = x.createLinearGradient(0, 0, w, h * 0.7);
    g.addColorStop(0, 'rgba(255,255,255,.22)'); g.addColorStop(0.35, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(60,30,0,.07)');
    x.fillStyle = g; x.fill();
    rr(x, 0.5, 0.5, w - 1, h - 1, rad); x.lineWidth = Math.max(1, h * 0.005); x.strokeStyle = 'rgba(50,30,10,.35)'; x.stroke();
  }

  // έτοιμο φύλλο σε καμβά ύψους h εικονοστοιχείων (στρογγυλεμένο, ώστε να ξαναχρησιμοποιείται)
  function sprite(c, h, face = true) {
    h = Math.max(32, Math.ceil(h / 16) * 16);
    const key = `${face ? c : '#'}|${h}`;
    let cv = cache.get(key);
    if (cv) return cv;
    if (cache.size > 200) cache.clear();
    cv = document.createElement('canvas');
    cv.width = Math.round(h * 0.7); cv.height = h;
    paint(cv.getContext('2d'), c, cv.width, cv.height, face);
    cache.set(key, cv);
    return cv;
  }

  window.XeriCards = { load, sprite, suit, label, RED, BLACK };
})();
