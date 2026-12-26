// Συνθέτει τις εικόνες-βάση (1280×720) των εξωφύλλων star, xeri, longjump, falagga, pandagazi, sumo → /tmp/cov/raw-<id>.png
const { chromium } = require('/app/node_modules/playwright');
const fs = require('fs'), R = '/data/projects/tv-game/';
const u = (f) => `data:image/${/jpg$/.test(f) ? 'jpeg' : 'webp'};base64,${fs.readFileSync(R + f).toString('base64')}`;
const im = (f, x, y, w, r = 0, e = '') => `<img src="${u(f)}" style="left:${x}px;top:${y}px;width:${w}px;transform:rotate(${r}deg);${e}">`;
// χαρτί από τη ζωγραφική του παιχνιδιού
const card = (c, x, y, w, r) => `<img data-card="${c}" style="left:${x}px;top:${y}px;width:${w}px;transform:rotate(${r}deg)">`;
const bg = (f, pos = '50% 50%', sz = 'cover') => `<div style="position:absolute;inset:0;background:url(${u(f)}) ${pos}/${sz}"></div>`;
const SC = {
  star: bg('img/star/stage.webp', '50% 0%', '1400px') + im('img/star/moon.webp', 150, 70, 170, -12, 'opacity:.95') + im('img/star/planet.webp', 960, 60, 190, 10) + im('img/star/silver.webp', 250, 250, 150, -14) + im('img/star/rocket.webp', 920, 260, 150, 14) + im('img/star/gold.webp', 430, 20, 420, 6, 'filter:drop-shadow(0 0 60px #ffc93d)'),
  xeri: bg('img/xeri/table.webp') + card('back', 330, 90, 215, -26) + card('KS', 425, 62, 215, -14) + card('QH', 530, 48, 215, -2) + card('JC', 640, 58, 215, 11) + card('JD', 742, 92, 215, 24),
  longjump: bg('art/gen/covers/longjump.jpg'), pandagazi: bg('art/gen/covers/pandagazi.jpg'), sumo: bg('art/gen/covers/sumo.jpg'), falagga: bg('js/falagga/assets/title.webp', '50% 0%'),
};
(async () => {
  const b = await chromium.launch({ executablePath: '/ms-playwright/chromium-1254/chrome-linux64/chrome' }), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  fs.mkdirSync('/tmp/cov', { recursive: true });
  for (const k of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(SC)) {
    await p.setContent(`<style>*{margin:0}body{background:#0d0726;overflow:hidden}img{position:absolute;filter:drop-shadow(0 14px 16px rgba(0,0,0,.55))}</style>${SC[k]}`);
    if (/data-card/.test(SC[k])) { // θέλει τον τοπικό server στο 8811 για τις φιγούρες
      const q = await b.newPage(); await q.goto('http://127.0.0.1:8811/index.html'); await q.waitForTimeout(800);
      const a = await q.evaluate(() => new Promise((ok) => { XeriCards.load(() => setTimeout(() => ok(Object.fromEntries(['back', 'KS', 'QH', 'JC', 'JD'].map((c) => [c, XeriCards.sprite(c, 480, c !== 'back').toDataURL()]))), 1200)); }));
      await q.close(); await p.evaluate((a) => document.querySelectorAll('[data-card]').forEach((e) => (e.src = a[e.dataset.card])), a);
    }
    await p.waitForTimeout(400); await p.screenshot({ path: `/tmp/cov/raw-${k}.png` });
  }
  await b.close();
})();
