// Κάδρο για το εξώφυλλο «Σπάσε φούσκες»: μεγάλοι χαρακτήρες (πηγές art/gen/bub) και η γιγάντια φούσκα. Μετά: node 2-make-covers.cjs bubbles
const { chromium } = require('/app/node_modules/playwright');
const { execFileSync } = require('child_process');
const py = process.env.PY || '/tmp/v/bin/python', dir = '/data/projects/tv-game/art/gen/bub';
execFileSync(py, ['-c', "import sys; sys.path.insert(0,'.')\nfrom key import *\nfor n in ('red','blue','purple','yellow'): to_img(key(Image.open(n+'.png'))).save('/tmp/cov/'+n+'.png')"], { cwd: dir });
(async () => {
  const b = await chromium.launch({ executablePath: '/ms-playwright/chromium-1254/chrome-linux64/chrome' });
  const pg = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await pg.route('**/cov/*', (r) => r.fulfill({ path: '/tmp/cov/' + r.request().url().split('/').pop() }));
  await pg.goto('http://127.0.0.1:8811/privacy.html').catch(() => {});
  const h = (n, x, y, w, f) => `<img src="/cov/${n}.png" style="left:${x}px;top:${y}px;width:${w}px;transform:scaleX(${f});filter:brightness(1.12) drop-shadow(0 0 26px rgba(255,214,150,.75))">`;
  const s = (n, x, y, r, a) => `<img src="/img/bubbles/film-${n}.webp" style="left:${x - r}px;top:${y - r}px;width:${2 * r}px;transform:rotate(${a}deg)"><img src="/img/bubbles/gloss.webp" style="left:${x - r}px;top:${y - r}px;width:${2 * r}px">`;
  await pg.setContent(`<base href="http://127.0.0.1:8811/"><style>*{margin:0}body{width:1280px;height:720px;overflow:hidden;position:relative;background:url(/img/bubbles/fair.webp) 50% 75%/120% auto}img{position:absolute}</style>
    <img src="/img/bubbles/puffer-mad.webp" style="left:490px;top:70px;width:300px">${s(5, 640, 215, 205, 20)}${s(3, 395, 110, 72, 70)}${s(2, 885, 95, 58, 0)}${s(4, 1190, 90, 84, 130)}${s(1, 60, 80, 40, 0)}
    ${h('red', 20, 40, 470, 1)}${h('yellow', 800, 45, 470, -1)}${h('blue', 235, 170, 430, 1)}${h('purple', 620, 175, 430, -1)}`, { waitUntil: 'networkidle' });
  await pg.screenshot({ path: '/tmp/cov/raw-bubbles.png' }); await b.close();
})();
