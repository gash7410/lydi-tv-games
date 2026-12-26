// «Πάντα Γκάζι!» για δύο παίκτες: ίδια πίστα, δύο αμάξια, χωρισμένη οθόνη. Οι εντολές έρχονται από το js/game-pandagazi.js.
import * as THREE from '../vendor/three.min.js';
import { TRACKS, WORLDS, buildTrack, clamp, toWorld, sample } from './tracks.js';
import { Sim, Bot, DT } from './sim.js';
import { World, loadMeta, tex, loads, freeTex } from './world.js';
import { Car, FX, loadModels } from './car.js';
import * as A from './audio.js';

const $ = (s) => document.querySelector(s), pick = (a) => a[(Math.random() * a.length) | 0], cv = $('#cv');
const LEAD = 2.6;                      // πόσο συνεχίζει η εικόνα μετά τον τερματισμό
const LIMIT = 150;                     // ασφάλεια: μετά από τόσα δευτερόλεπτα νικά όποιος είναι μπροστά
const BAMBOO = 8, MAXT = 3;            // μπαμπού ανά τούρμπο, μέγιστα τούρμπο

// ---------- ποιότητα: πέφτει μόνη της όταν η τηλεόραση δεν προλαβαίνει
const LV = [{ w: 1920, sh: true }, { w: 1280, sh: true }, { w: 1024, sh: false }, { w: 800, sh: false }, { w: 640, sh: false }];
const slowDev = /Android/i.test(navigator.userAgent);
let lv = clamp(+(localStorage.pgLv ?? (slowDev ? 2 : 0)), 0, LV.length - 1), upOk = slowDev && !localStorage.pgCap;
let R = null;
const scene = new THREE.Scene();
function fit() {
  if (!R) return;
  const w = innerWidth || 1280, h = innerHeight || 720, W = Math.min(LV[lv].w, w * (devicePixelRatio || 1));
  R.setPixelRatio(1); R.setSize(Math.round(W), Math.round(W * h / w), false);
  document.body.classList.toggle('lite', lv >= 2);
}
addEventListener('resize', fit);
function setLv(n) { lv = clamp(n, 0, LV.length - 1); try { localStorage.pgLv = lv; } catch (e) {} fit(); }

// ---------- κατάσταση
let mode = 'boot', G = null, P = [], T = 0, last = 0, acc = 0, runId = 0, held = false, err = '';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// αναμονή που παγώνει μαζί με το παιχνίδι (παράθυρο «Έξοδος»)
const pause = async (ms, id) => { let l = performance.now(); while (ms > 0 && id === runId) { await wait(Math.min(40, ms)); const n = performance.now(); if (!held) ms -= Math.min(400, n - l); l = n; } };

const HALF = `<div class="lines"></div><div class="pop"></div><div class="chg"><i></i></div><div class="back"></div>
<div class="who"><div class="pos"></div><div><div class="nm"></div><div class="gap"></div></div></div>
<div class="tb"><div class="t"><i></i><i></i><i></i></div><div class="b">${'<i></i>'.repeat(BAMBOO)}</div></div><div class="end"></div>`;

function tag(name, hex) { // ταμπελάκι πάνω από τον αντίπαλο
  const c = document.createElement('canvas'); c.width = 384; c.height = 80; const x = c.getContext('2d');
  x.font = '900 40px "M PLUS Rounded 1c",sans-serif'; let n = name; while (x.measureText(n).width > 320 && n.length > 2) n = n.slice(0, -2) + '…';
  const w = x.measureText(n).width + 44; x.fillStyle = hex; x.strokeStyle = '#15100c'; x.lineWidth = 6; x.beginPath(); x.roundRect ? x.roundRect(192 - w / 2, 4, w, 54, 26) : x.rect(192 - w / 2, 4, w, 54); x.fill(); x.stroke();
  x.beginPath(); x.moveTo(178, 58); x.lineTo(206, 58); x.lineTo(192, 76); x.fill(); x.fillStyle = '#15100c'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, 192, 33);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(5.1, 1.06), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false })); m.renderOrder = 9; scene.add(m); return m;
}

function drop() {
  if (!G) return;
  for (const p of P) { p.car.dispose(); p.fx.dispose(); p.gull.removeFromParent(); p.tag.removeFromParent(); p.tag.material.map.dispose(); p.tag.material.dispose(); p.tag.geometry.dispose(); }
  G.world.dispose(); P = []; G = null;
}

const envs = {};
function envFrom(w) {
  if (!envs[w]) {
    const im = tex(w + '-sky', 'jpg').image; if (!im) return;
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
    x.drawImage(im, 0, 0, 256, 190); x.save(); x.translate(512, 0); x.scale(-1, 1); x.drawImage(im, 0, 0, 256, 190); x.restore();
    x.fillStyle = { beach: '#c9a877', village: '#a08a62', jungle: '#6a6a3c', snow: '#c8d2ee', lava: '#5a2418' }[w]; x.fillRect(0, 140, 512, 116);
    const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
    const g = new THREE.PMREMGenerator(R); envs[w] = g.fromEquirectangular(t).texture; g.dispose(); t.dispose();
  }
  scene.environment = envs[w]; scene.environmentIntensity = 0.75;
}

async function build(o) {
  drop();
  const tr = buildTrack(o.track), w = tr.world;
  freeTex((k) => !/^(beach|village|jungle|snow|lava)-/.test(k) || k.startsWith(w) || k.startsWith('beach-rocks') || k.startsWith('beach-amphora'));
  tex('m-rock', 'jpg', true); tex('m-wood', 'jpg', true); await Promise.all(loads);
  const world = new World(tr, scene, R); world.sun.castShadow = LV[lv].sh;
  P = o.drivers.map((d, i) => {
    const sim = new Sim(tr); sim.sea = world.L.sea; sim.d = i ? 2.2 : -2.2;
    const gull = world.bb('gull-carry', 2.6); scene.add(gull); gull.visible = false;
    const h = $('#h' + i); h.innerHTML = HALF; h.style.setProperty('--c', d.hex); h.style.setProperty('--o', o.drivers[1 - i].hex);
    const q = (s) => h.querySelector(s); q('.nm').textContent = d.name;
    return { i, d, sim, gull, car: new Car(scene, { paint: d.paint, scarf: d.scarf }), fx: new FX(scene, w), tag: tag(d.name, d.hex), blob: world.blob(3.4),
      cam: new THREE.PerspectiveCamera(66, 1, 0.3, 1500), c: { h: sample(tr, sim.s).h, y: 0, shake: 0 }, bot: new Bot(sim, d.bot ? 0.62 : 0.5),
      in: { x: 0, b: 0, t: -9 }, trick: false, fire: false, turbo: 1, bam: 0, draft: 0, draftCd: 0, safe: 0, over: '', overT: 0, stall: 0, hud: {},
      el: { pop: q('.pop'), chg: q('.chg'), chi: q('.chg i'), lines: q('.lines'), pos: q('.pos'), gap: q('.gap'), back: q('.back'), t: [...q('.t').children], b: [...q('.b').children], end: q('.end') } };
  });
  await Promise.all(loads); loads.length = 0; world.afterLoad(); envFrom(w);
  G = { tr, world, w, o, t: 0, winner: -1, base: null };
  minimap();
  for (const p of P) { p.car.setFrom(p.sim, 0.016, 0); camera(p, 1, true); }
  R.compile(scene, P[0].cam);
  $('#wins').innerHTML = o.drivers.map((d) => `<span style="--c:${d.hex}">${Array.from({ length: o.need }, (_, k) => `<i class="${k < d.wins ? 'on' : ''}"></i>`).join('')}</span>`).join('');
}

// ---------- κάμερα κάθε παίκτη
function camera(p, dt, snap) {
  const { sim, cam, c, car } = p, { world } = G, r = car.root.position, q = toWorld(sim.tr, sim.s, sim.d, p._q || (p._q = {}));
  let d = q.h - sim.av * 0.75 - sim.a * 0.15 - c.h; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
  c.h += snap ? d : d * Math.min(1, dt * 6.5);
  const win = p.over === 'win', u = Math.min(1, p.overT / 1.5), spin = win ? 2.55 * u * u * (3 - 2 * u) + Math.max(0, p.overT - 1.5) * 0.1 : 0, h = c.h + spin;
  const dist = (win ? 6.1 : 7.2) + (sim.boost > 0 ? 0.9 : 0) + (sim.air ? 0.6 : 0), fl = sim.state !== 'race', sl = clamp(q.slope, -0.2, 0.2);
  c.d = snap ? dist : c.d + (dist - c.d) * Math.min(1, dt * 4); c.y = snap ? r.y : c.y + (r.y - c.y) * Math.min(1, dt * (sim.air ? 6 : 13));
  const x = r.x - Math.sin(h) * c.d, z = r.z - Math.cos(h) * c.d; let y = Math.max(c.y + 3.5 - sl * c.d * 0.8, world.hAt(x, z) + 1.1);
  if (fl) { y = Math.max(r.y + 4.2, world.hAt(x, z) + 1.1); c.fy = c.fy === undefined ? cam.position.y : c.fy + (y - c.fy) * Math.min(1, dt * 7); y = Math.max(c.fy, r.y + 2.6); } else c.fy = undefined;
  c.shake = Math.max(0, c.shake - dt * 2.6); const k = c.shake * c.shake * 0.35 + (sim.boost > 0 ? 0.018 : 0), n = () => (Math.random() - 0.5) * k;
  cam.position.set(x + n(), y + n(), z + n());
  const L = win || fl ? 0 : 7; cam.lookAt(r.x + Math.sin(h) * L, (fl ? r.y : c.y) + 1.35 + sl * L * 0.8, r.z + Math.cos(h) * L); cam.rotateZ(-clamp(sim.steer * sim.v / 34, -1, 1) * 0.022);
  const f = 66 + clamp(sim.v, 0, 45) * 0.36 + (sim.boost > 0 ? 6 : 0); c.fov = snap ? f : c.fov + (f - c.fov) * Math.min(1, dt * 4); cam.fov = c.fov; cam.aspect = innerWidth / 2 / innerHeight; cam.updateProjectionMatrix();
}

// ---------- ενδείξεις
const mx = $('#mini').getContext('2d');
function minimap() {
  const { tr } = G, n = tr.n; let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
  for (let i = 0; i < n; i++) { a = Math.min(a, -tr.X[i]); b = Math.max(b, -tr.X[i]); c = Math.min(c, -tr.Z[i]); d = Math.max(d, -tr.Z[i]); }
  const k = Math.min(206 / (b - a), 146 / (d - c)), ox = 120 - (a + b) / 2 * k, oy = 90 - (c + d) / 2 * k, o = {};
  G.mp = (s) => { sample(tr, s, o); return [-o.x * k + ox, -o.z * k + oy]; };
  const cv2 = (G.base = document.createElement('canvas')); cv2.width = 240; cv2.height = 180; const x = cv2.getContext('2d');
  const path = () => { x.beginPath(); for (let i = 0; i < n; i += 2) x.lineTo(-tr.X[i] * k + ox, -tr.Z[i] * k + oy); }; x.lineCap = x.lineJoin = 'round';
  x.strokeStyle = '#10131a'; x.lineWidth = 15; path(); x.stroke(); x.strokeStyle = '#f3ead6'; x.lineWidth = 9; path(); x.stroke();
  x.fillStyle = '#e8483a'; for (const g of tr.gaps) { const [px, py] = G.mp((g.s0 + g.s1) / 2); x.beginPath(); x.arc(px, py, 6, 0, 7); x.fill(); }
  const [fx, fy] = G.mp(tr.finish); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { x.fillStyle = (i + j) & 1 ? '#fff' : '#111'; x.fillRect(fx - 10 + i * 5, fy - 8 + j * 5, 5, 5); }
}
const set = (p, k, v, f) => { if (p.hud[k] !== v) { p.hud[k] = v; f(v); } };
function hud() {
  mx.clearRect(0, 0, 240, 180); mx.drawImage(G.base, 0, 0);
  const lead = first(); for (const p of [P[1 - lead], P[lead]]) { const [x, y] = G.mp(p.sim.s); mx.beginPath(); mx.arc(x, y, 11, 0, 7); mx.fillStyle = p.d.hex; mx.strokeStyle = '#10131a'; mx.lineWidth = 4; mx.stroke(); mx.fill(); }
  for (const p of P) {
    const o = P[1 - p.i], s = p.sim, e = p.el, gap = Math.round(s.s - o.sim.s), me = p.i === lead;
    set(p, 'pos', me ? '1ος' : '2ος', (v) => { e.pos.textContent = v; e.pos.classList.toggle('p1', me); });
    set(p, 'gap', gap, () => { e.gap.textContent = gap > 1 ? `${gap} μ μπροστά` : gap < -1 ? `${-gap} μ πίσω` : 'δίπλα δίπλα'; });
    set(p, 'turbo', p.turbo, (v) => e.t.forEach((n, i) => n.classList.toggle('on', i >= MAXT - v)));
    set(p, 'bam', p.turbo >= MAXT ? BAMBOO : p.bam, (v) => e.b.forEach((n, i) => n.classList.toggle('on', i < v)));
    const dr = !!s.drift, df = !dr && p.draft > 0.12;
    set(p, 'chg', dr ? 'c' : df ? 'd' : '', (v) => { e.chg.style.opacity = v ? 1 : 0; });
    if (dr || df) { e.chi.style.transform = `scaleX(${clamp(dr ? s.charge / 2 : p.draft / 0.9, 0.02, 1).toFixed(2)})`; set(p, 'ck', dr ? (s.charge > 2 ? 3 : s.charge > 1.15 ? 2 : s.charge > 0.55 ? 1 : 0) : 'd', (v) => { e.chg.dataset.k = v; }); }
    set(p, 'ln', s.boost > 0 && s.state === 'race', (v) => { e.lines.style.opacity = v ? 0.85 : 0; });
    const bk = gap > 2 && gap < 26 && !p.over; set(p, 'bk', bk, (v) => { e.back.style.opacity = v ? 1 : 0; });
    if (bk) { set(p, 'bg', gap, () => { e.back.textContent = gap + ' μ'; }); e.back.style.transform = `translateX(${(clamp((o.sim.d - s.d) / 7, -1, 1) * 11).toFixed(1)}rem)`; }
  }
}
const first = () => (G.winner >= 0 ? G.winner : P[1].sim.s > P[0].sim.s ? 1 : 0);
function pop(p, t, c = '', vib) { const e = p.el.pop; e.textContent = t; e.className = 'pop'; void e.offsetWidth; e.className = 'pop go ' + c; api.onFx && api.onFx(p.i, t, vib || null); }

// ---------- γεγονότα οδήγησης: ήχος, σωματίδια, λόγια
const BALL = { beach: 'ΓΚΟΛ!', village: 'ΣΑΝΟΣ!', jungle: 'ΚΟΤΡΩΝΑ!', snow: 'ΚΑΤΣΙΚΑ!', lava: 'ΚΑΥΤΗ ΠΑΤΑΤΑ!' };
function events(p) {
  const { sim, fx, c, car } = p, W = G.w, r = car.root.position, S = A.sfx; A.side(p.i);
  for (const e of sim.ev) switch (e.t) {
    case 'item': {
      S.item(); const q = toWorld(G.tr, e.o.s, e.o.d, {}); fx.burst('spark', { x: q.x, y: q.y + e.o.y, z: q.z }, 6, { v: 4, up: 3, g: 9, life: 0.4, s0: 0.4, s1: 0.05, c: [0.5, 1, 0.3] });
      if (p.turbo < MAXT && ++p.bam >= BAMBOO) { p.bam = 0; p.turbo++; S.flipok(); pop(p, '+1 ΤΟΥΡΜΠΟ', 'gr', 40); } break;
    }
    case 'boost': S.boost(); c.shake = Math.max(c.shake, 0.5); if (e.why === 'drift') pop(p, 'ΝΤΡΙΦΤ!', '', 40); else if (e.why === 'flip') pop(p, pick(['ΤΟΥΜΠΑ!', 'ΤΙ ΗΤΑΝ ΑΥΤΟ!', 'ΤΡΕΛΟ ΠΑΝΤΑ!']), 'gr', [30, 40, 60]); else if (e.why === 'draft') pop(p, 'ΡΕΥΜΑ!', 'gr', 40); else if (e.why === 'use') pop(p, 'ΤΟΥΡΜΠΟ!', '', 70); else if (e.why === 'start') pop(p, 'ΤΕΛΕΙΑ ΕΚΚΙΝΗΣΗ!', 'gr', [40, 40, 80]); break;
    case 'jump': S.jump(); break; case 'flip': S.flip(); break;
    case 'flipok': S.flipok(); fx.burst('star', r, 8, { v: 6, up: 4, y: 1, life: 0.7, s0: 0.5, s1: 0.15, g: 6 }); break;
    case 'land': S.land(e.k); car.sqv -= Math.min(7, e.k * 0.55); c.shake = Math.max(c.shake, Math.min(1, e.k * 0.07)); fx.burst('dust', r, 9, { v: 5, up: 1.4, sp: 1, life: 0.7, s0: 0.5, s1: 2, a: 0.55, c: [1, 0.95, 0.88] }); break;
    case 'tier': S.tier(e.k); api.onFx && api.onFx(p.i, '', 18); break;
    case 'wall': S.hit(); c.shake = 0.8; fx.burst('spark', r, 8, { v: 5, up: 3, g: 12, life: 0.35, s0: 0.3, s1: 0.05, c: [1, 0.8, 0.4] }); break;
    case 'hit': { const t = e.o.t; (S[{ crate: 'crate', cone: 'cone', tires: 'tires' }[t]] || S.hit)(); c.shake = t === 'cone' ? 0.3 : 0.9; car.sqv -= 2; fx.burst(t === 'rock' || t === 'barrel' ? 'star' : 'dust', r, 7, { v: 6, up: 4, y: 0.8, life: 0.6, s0: 0.4, s1: t === 'rock' ? 0.2 : 1.3, g: 6 }); if (t === 'rock') pop(p, 'ΑΟΥΤΣ!', 'rd', 120); break; }
    case 'animal': S.animal(); c.shake = 0.8; fx.burst('star', r, 8, { v: 6, up: 5, y: 1.2, life: 0.7, s0: 0.45, s1: 0.15, g: 7 }); pop(p, pick(['ΣΥΓΓΝΩΜΗ!', 'ΕΠΑΑΑ!', 'ΠΡΟΣΕΧΕ, ΚΑΛΕ!', 'ΤΟ ΕΙΔΕΣ ΑΥΤΟ;']), '', 90); break;
    case 'spin': S.spin(); c.shake = 1; fx.burst('star', r, 10, { v: 6, up: 5, y: 1.2, life: 0.8, s0: 0.5, s1: 0.15, g: 7 }); pop(p, e.why === 'fire' ? 'ΚΑΗΚΑ!' : e.why === 'ram' ? 'ΣΕ ΤΡΑΚΑΡΕ!' : BALL[W], 'rd', [80, 50, 160]); break;
    case 'badland': S.crate(); c.shake = 1; pop(p, 'ΟΟΟΧΙ!', 'rd', 160); break;
    case 'lava': S.sizzle(); c.shake = 0.9; pop(p, 'ΚΑΙΕΙ! ΚΑΙΕΙ!', 'rd', 120); fx.burst('spark', r, 16, { v: 5, up: 6, g: 12, life: 0.6, s0: 0.6, s1: 0.1, c: [1, 0.5, 0.1] }); break;
    case 'zone': if (e.z === 'water') { S.splash(); fx.burst('drop', r, 20, { v: 6, up: 6, g: 15, life: 0.6, s0: 0.35, s1: 0.15, c: [0.7, 0.92, 1], a: 0.9 }); } else if (e.z === 'mud') { S.mud(); fx.burst('drop', r, 18, { v: 5, up: 5, g: 15, life: 0.6, s0: 0.4, s1: 0.2, c: [0.25, 0.13, 0.06] }); } else if (e.z === 'leaves') fx.burst('drop', r, 12, { v: 5, up: 4, g: 6, life: 0.8, s0: 0.35, s1: 0.3, c: [0.45, 0.7, 0.15] }); break;
    case 'fall': S.fall(); pop(p, 'ΑΑΑΑΑ!', 'rd', 200); break;
    case 'dunk': { const l = W === 'lava'; S[l ? 'sizzle' : 'splash'](); c.shake = 0.8; pop(p, l ? 'ΤΣΣΣΣ!' : 'ΠΛΑΤΣ!', 'rd'); fx.burst('drop', { x: r.x, y: r.y + 0.6, z: r.z }, 36, { v: 7, up: 9, g: 15, life: 0.9, s0: 0.6, s1: 0.2, c: l ? [1, 0.45, 0.08] : [0.8, 0.95, 1], a: 0.95 }); break; }
    case 'carry': S.gull(); break; case 'drop': S.land(4); car.sqv -= 3; break;
    case 'goal': goal(p); break;
  }
  sim.ev.length = 0; A.side(-1);
}

// ---------- κόντρα
function duel() {
  const a = P[0], b = P[1], A1 = a.sim, B1 = b.sim, ds = A1.s - B1.s;
  if (A1.state === 'race' && B1.state === 'race' && Math.abs(ds) < 3.1 && Math.abs(A1.d - B1.d) < 2 && Math.abs(A1.y - B1.y) < 1.4) {
    const q = Math.sign(A1.d - B1.d) || 1, push = 0.03; A1.d += q * push; B1.d -= q * push;
    const back = ds < 0 ? a : b, front = ds < 0 ? b : a, bs = back.sim, fs = front.sim;
    if (Math.abs(ds) > 1.2) {
      if (bs.boost > 0 && fs.boost <= 0 && fs.spin <= 0 && G.t > front.safe && !front.over) { // τρακάρισμα με τούρμπο: σβούρα
        front.safe = G.t + 3.5; fs.spinOut('ram'); A.side(back.i); A.sfx.crate(); pop(back, pick(['ΜΠΑΜ!', 'ΦΥΓΕ ΑΠΟ ΤΗ ΜΕΣΗ!', 'ΠΕΡΝΑΩ!']), 'gr', [60, 30, 60]);
      } else if (bs.v > fs.v) { const v = (bs.v + fs.v) / 2; bs.v += (v - bs.v) * 0.1; fs.v += (v - fs.v) * 0.1; }
    }
    if (G.t > (G.bump || 0) && Math.abs(A1.v) > 12) { G.bump = G.t + 0.55; A.side(-1); A.sfx.hit(); const m = a.car.root.position, n = b.car.root.position; a.fx.burst('spark', { x: (m.x + n.x) / 2, y: m.y + 0.6, z: (m.z + n.z) / 2 }, 10, { v: 6, up: 4, g: 12, life: 0.35, s0: 0.35, s1: 0.05, c: [1, 0.8, 0.4] }); a.c.shake = b.c.shake = 0.6; api.onFx && (api.onFx(0, '', 35), api.onFx(1, '', 35)); }
  }
  for (const p of P) {
    const o = P[1 - p.i], s = p.sim, g = o.sim.s - s.s;
    // ρεύμα αέρα πίσω από τον αντίπαλο
    const on = g > 4 && g < 19 && Math.abs(o.sim.d - s.d) < 2.3 && s.v > 20 && s.boost <= 0 && s.state === 'race' && o.sim.state === 'race' && !s.off && G.t > p.draftCd;
    p.draft = on ? p.draft + DT : Math.max(0, p.draft - DT * 1.5); if (p.draft > 0.9) { p.draft = 0; p.draftCd = G.t + 2.5; s.give(0.75, 'draft'); }
    // όποιος μένει πολύ πίσω παίρνει λίγη τελική, για να έχει ενδιαφέρον ως το τέλος
    s.up.engine = clamp((g - 14) / 60, 0, 1) * 2.4;
  }
}
function inputs(p, firstStep) {
  const { sim: s } = p, live = !p.d.bot && !p.d.gone;
  let I;
  if (live) { const old = T - p.in.t > 1.6; I = { steer: old ? 0 : p.in.x, brake: !old && !!(p.in.b & 2), drift: !old && !!(p.in.b & 1), trick: firstStep && p.trick }; I.gas = !I.brake; if (firstStep) p.trick = false; }
  else { I = p.bot.input(); if (p.turbo && !p.over && s.boost <= 0 && !s.air && s.state === 'race' && Math.abs(sample(s.tr, s.s + 25, p._b || (p._b = {})).k) < 0.008 && s.t > (p.nextUse || 5)) { p.nextUse = s.t + 5 + Math.random() * 5; p.fire = true; } }
  if (p.fire) { p.fire = false; if (p.turbo && s.state === 'race' && !s.goal && s.spin <= 0 && s.boost < 0.5) { p.turbo--; s.give(1.35, 'use'); } }
  if (p.stall > 0) { p.stall -= DT; I.gas = false; }
  return I;
}
function goal(p) {
  if (G.winner >= 0) { if (!p.over) { p.over = 'late'; } return; }
  G.winner = p.i; const o = P[1 - p.i]; G.gap = Math.max(1, Math.round(p.sim.s - o.sim.s)); p.over = 'win'; p.overT = 0; o.over = o.over || 'lose';
  for (const q of P) { const e = q.el.end; e.textContent = q === p ? 'ΝΙΚΗ!' : 'ΠΑΡΑ ΛΙΓΟ!'; if (q !== p && G.gap > 45) e.textContent = 'ΤΟΝ ΕΧΑΣΕΣ!'; e.style.color = q === p ? '#ffd23c' : '#fff'; e.style.fontSize = q === p ? '' : '4.4rem'; e.className = 'end go'; }
  A.engine(false); A.music('win', false); p.fx.burst('star', p.car.root.position, 20, { v: 8, up: 9, y: 1.5, life: 1.3, s0: 0.6, s1: 0.2, g: 7 });
  api.onFx && (api.onFx(p.i, 'ΝΙΚΗ!', [80, 60, 80, 60, 200]), api.onFx(o.i, 'Τερμάτισε πρώτος ο άλλος', 120));
  finish(runId);
}
async function finish(id) {
  await pause(LEAD * 1000, id); if (id !== runId) return;
  const w = P[G.winner], c = $('#card'), o = G.o; w.d.wins++; measure(true);
  c.style.setProperty('--c', w.d.hex); c.innerHTML = '<h2></h2><p></p><div class="sc"></div>'; c.querySelector('h2').textContent = `Πρώτος: ${w.d.name}`;
  c.querySelector('p').textContent = `Πίστα «${TRACKS[o.track].name}», ${G.gap} μέτρα μπροστά`;
  c.querySelector('.sc').innerHTML = P.map((p) => `<span></span><b style="color:${p.d.hex}">${p.d.wins}</b>`).join(''); c.querySelectorAll('.sc span').forEach((e, i) => { e.textContent = P[i].d.name; });
  P.forEach((p) => { p.el.end.className = 'end'; }); c.hidden = false; mode = 'card'; api.onResult && api.onResult(w.i, G.gap);
  await pause(3200, id); if (id !== runId) return; api.onNext && api.onNext();
}

// ---------- ροή αγώνα
async function race(o) {
  const id = ++runId; mode = 'load'; A.engine(false); $('#card').hidden = true;
  const t = TRACKS[o.track], w = WORLDS[t.w];
  $('#ldi').src = `assets/card-${w.id}.jpg`; $('#ldt').textContent = t.name; $('#ldh').textContent = o.tip || t.tip; const vs = $('#vs'); vs.innerHTML = o.drivers.map((d) => `<b style="--c:${d.hex}"></b>`).join('<span>εναντίον</span>'); vs.querySelectorAll('b').forEach((e, i) => { e.textContent = o.drivers[i].name; });
  $('#load').hidden = false; $('#race').hidden = true; A.music(w.id);
  const t0 = performance.now(); await wait(80);
  await build(o); if (id !== runId) return;
  await pause(Math.max(0, (api.fast ? 0 : 3000) - (performance.now() - t0)), id); if (id !== runId) return;
  $('#load').hidden = true; $('#race').hidden = false; acc = 0; mode = 'count'; measure(true);
  const c = $('#count');
  for (const n of ['3', '2', '1', 'ΓΚΑΖΙ!']) {
    const go = n.length > 1; c.textContent = n; c.className = ''; void c.offsetWidth; c.className = 'go'; A.sfx.beep(go); G.cue = go ? 0 : +n; G.cueT = performance.now();
    if (go) break; await pause(api.fast ? 60 : 760, id); if (id !== runId) return;
  }
  mode = 'race'; A.engine(true);
  for (const p of P) { if (p.rocket) p.sim.give(0.95, 'start'); else if (p.early) { p.stall = 0.7; pop(p, 'ΒΙΑΣΤΗΚΕΣ!', 'rd', 120); } else if (p.d.bot && Math.random() < 0.4) p.sim.give(0.95, 'start'); }
}

// ---------- βρόχος
let fr = 0, fT = 0, sum = 0, cnt = 0;
function measure(reset, dt) {
  if (reset) { if (upOk && cnt > 1200 && sum / cnt < 1 / 57 && mode === 'race' && lv > 1) { setLv(lv - 1); } fr = fT = sum = cnt = 0; return; }
  fr++; fT += dt; sum += dt; cnt++;
  if (fT > 2.5) { const f = fr / fT; if (f < 38 && lv < LV.length - 1 && !api.nolv) { try { localStorage.pgCap = 1; } catch (e) {} upOk = false; setLv(lv + 1); } fr = fT = 0; }
}
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; if (held || api.manual) return;
  if (mode === 'race' && raw < 0.5) measure(false, raw); try { tick(Math.min(0.05, raw)); } catch (e) { console.error(e); }
}
function tick(dt, quiet) {
  if (!G || mode === 'load' || mode === 'card') return; T += dt;
  if (mode === 'race') {
    acc += G.winner >= 0 ? dt * 0.6 : dt; let f = true;
    while (acc >= DT) { acc -= DT; G.t += DT; for (const p of P) { const I = inputs(p, f); p.fx.brake = I.brake; p.sim.step(I); } f = false; duel(); }
    for (const p of P) { if (p.over) p.overT += dt; events(p); }
    if (G.winner < 0 && G.t > LIMIT) goal(P[first()]);
    if (G.winner < 0) for (const p of P) A.engineSet(p.i, p.sim.v, true, p.sim.air, !!p.sim.drift || Math.abs(p.sim.slip) > 0.2, p.sim.off);
  }
  draw(dt, quiet);
}
function draw(dt, quiet) {
  const { world } = G, sh = LV[lv].sh;
  for (const p of P) {
    const s = p.sim; p.car.setFrom(s, dt, T + p.i * 1.7); p.fx.run(p.car, s, dt, T); camera(p, dt);
    const r = p.car.root.position, g = s.ground(s.s, s.d); p.blob.visible = (!sh || s.air) && g > -1e8 && s.state === 'race'; if (p.blob.visible) { p.blob.position.set(r.x, g + 0.13, r.z); p.blob.scale.setScalar(clamp(3.4 - (r.y - g) * 0.25, 1, 3.4)); }
  }
  hud(); if (quiet) return;
  const W = cv.width, H = cv.height, h = W >> 1; R.setScissorTest(true);
  for (const p of P) {
    const o = P[1 - p.i], c = p.cam; world.shadowAt(p.car.root.position); world.update(p.i ? 0 : dt, T, p.sim, c);
    for (const q of P) {
      const r = q.car.root.position, yaw = Math.atan2(c.position.x - r.x, c.position.z - r.z);
      q.gull.visible = q.sim.state === 'carry'; if (q.gull.visible) { q.gull.position.set(r.x, r.y + 2.5 + Math.sin(T * 18) * 0.15, r.z); q.gull.scale.set(4.4 * (1 + Math.sin(T * 22) * 0.16), 2.73 * (1 - Math.sin(T * 22) * 0.12), 1); q.gull.rotation.set(0, yaw, 0); }
    }
    p.tag.visible = false; const r = o.car.root.position, dist = c.position.distanceTo(r); o.tag.visible = dist > 5 && dist < 160;
    if (o.tag.visible) { const k = clamp(dist / 13, 0.8, 6); o.tag.scale.setScalar(k); o.tag.position.set(r.x, r.y + 3 + k * 0.5, r.z); o.tag.quaternion.copy(c.quaternion); }
    R.setViewport(p.i * h, 0, h, H); R.setScissor(p.i * h, 0, h, H); R.render(scene, c);
  }
}

// ---------- εντολές από την τηλεόραση
const api = {
  ready: false, race, get mode() { return mode; }, get err() { return err; },
  input(i, m) {
    A.unlock(); const p = P[i]; if (!p) return;
    if (m.type === 'joy') { p.in.x = clamp(+m.x || 0, -1, 1); p.in.b = m.b | 0; p.in.t = T; return; }
    if (m.type === 'jump') { p.trick = true; return; }
    if (m.type === 'dash') {
      if (mode === 'count') { const at = G.cue === 1 && performance.now() - G.cueT > 500; if (at) p.rocket = !p.early; else if (G.cue === 1 || G.cue === 2) p.early = true; } // στο «1», λίγο πριν από το ΓΚΑΖΙ
      else if (mode === 'race') { if (G.t < 0.4 && !p.rocket && !p.early) { p.rocket = true; p.sim.give(0.95, 'start'); } else if (G.t > 0.4) p.fire = true; }
    }
  },
  gone(i, g) { const p = P[i]; if (p) p.d.gone = g; },
  info() { return { mode, err, d: P.map((p) => ({ t: p.turbo, air: p.sim.air && p.sim.airT > 0.04, pos: G && first() === p.i ? 1 : 2, over: p.over })) }; },
  hold(on) { if (on === held) return; held = on; A.hush(on); },
};
window.__tvgame = api;
window.__pg = { get P() { return P; }, get G() { return G; }, get lv() { return lv; }, setLv, tick, adv(sec, stop) { api.manual = true; for (let t = 0; t < sec; t += 1 / 30) { if (stop && stop(P, G)) break; tick(1 / 30, true); } tick(1 / 60); }, R: () => R };

(async () => {
  try { R = new THREE.WebGLRenderer({ canvas: cv, antialias: !slowDev, powerPreference: 'high-performance' }); } catch (e) { err = 'gl'; $('#ldh').textContent = 'Αυτή η τηλεόραση δεν υποστηρίζει τα τρισδιάστατα γραφικά του παιχνιδιού.'; $('.bar').hidden = true; return; }
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.toneMapping = THREE.NoToneMapping; fit();
  try { await loadMeta(); await Promise.all([loadModels(), document.fonts && document.fonts.load('900 20px "M PLUS Rounded 1c"', 'ΠΑΝΤΑ')]); } catch (e) { err = 'load'; $('#ldh').textContent = 'Κάτι δεν φόρτωσε. Πάτα Έξοδος και ξαναδοκίμασε.'; throw e; }
  last = performance.now(); requestAnimationFrame(frame); api.ready = true;
})();
