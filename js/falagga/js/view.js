// Σκηνή: ζωγραφισμένη πίστα με ακριβή προοπτική, φιγούρες, φωτισμένα τετράγωνα, εφέ.
// Κόσμος = εικονοστοιχεία της πίστας. Τα πιόνια ζουν σε συντεταγμένες πλέγματος (στήλη, ύψος, σειρά) και προβάλλονται με το H.
import * as THREE from 'three';
import { COLS, ROWS, RIVER, TYPES, ORDER, idx, rc } from './rules.js';
const $ = q => document.querySelector(q), CW = 418, CH = 470, FOOT = 30, W = 1672, HH = 941, AHEAD = .25;
// Πλέγμα μετρημένο πάνω στη ζωγραφιά: ύψος κάθε γραμμής και άκρα του ταμπλό σε αυτό το ύψος.
const ROWY = [147, 193, 241, 299, 361, 509, 595, 706, 802, 906], EDGE = [[147, 352, 1318], [361, 282, 1398], [509, 212, 1470], [906, 95, 1605]];
const edge = v => { const i = v < 361 ? 0 : v < 509 ? 1 : 2, [a, l, r] = EDGE[i], [b, L, R] = EDGE[i + 1], t = (v - a) / (b - a); return [l + (L - l) * t, r + (R - r) * t]; };
const P = (x, z) => { const i = Math.max(0, Math.min(8, Math.floor(z))), v = ROWY[i] + (ROWY[i + 1] - ROWY[i]) * (z - i), [l, r] = edge(v); return [l + (r - l) * x / COLS, v]; };
const I = (u, v) => { let i = 0; while (i < 8 && v >= ROWY[i + 1]) i++; const [l, r] = edge(v); return [(u - l) / (r - l) * COLS, i + (v - ROWY[i]) / (ROWY[i + 1] - ROWY[i])]; };
// Γέφυρες: πού πατά η φιγούρα και οι 4 γωνίες του καταστρώματος (πάνω αρ., πάνω δεξ., κάτω δεξ., κάτω αρ.).
const BR = { 1: { at: [420, 428], q: [[413, 364], [480, 362], [441, 456], [384, 456]] }, 4: { at: [836, 462], q: [[806, 363], [862, 363], [865, 506], [804, 506]] }, 8: { at: [1337, 430], q: [[1284, 374], [1340, 372], [1379, 463], [1326, 466]] } };
const quad = (q, x, y) => [0, 1].map(k => (q[0][k] * (1 - x) + q[1][k] * x) * (1 - y) + (q[3][k] * (1 - x) + q[2][k] * x) * y);
// Ύψος φιγούρας σε πλάτη τετραγώνου, μετρημένο στην εικόνα του Γκα.
const TALL = { general: 1.42, rider: 1.24, elite: 1.2, archer: 1.2, oracle: 1.16, runner: 1.12, hoplite: 1.16, engineer: 1.06, flag: 1.1, trap: .62 };
const unit = t => t === 'cloak' ? .93 / 414 : TALL[t] / (468 - (t === 'trap' ? 229 : 32));
const pfx = f => f ? 'a' : 's';
export const art = (f, t) => t === 'trap' ? 'assets/trap.webp' : `assets/${pfx(f)}-${t}.webp`;
export const wpos = i => { const [r, c] = rc(i); return new THREE.Vector3(c + .5, 0, r + .5); };
let ren, scene, cam, ground, SY = 1, Z = 1, vx = 0, vy = 0, shake = 0, fades = [];
const cellW = z => (P(5, z)[0] - P(4, z)[0]) * (z > 7.5 ? .92 + .08 * Math.min(1, z - 7.5 - AHEAD) : .92 + .08 * Math.min(1, (7.5 - z + AHEAD) / 3)), cellH = z => { const i = Math.max(0, Math.min(8, Math.floor(z))); return ROWY[i + 1] - ROWY[i]; };
// Σημείο που πατά μια φιγούρα: λίγο μπροστά από το κέντρο του τετραγώνου· πάνω σε γέφυρα, στο κατάστρωμα.
const foot = (x, z) => { const [u, v] = P(x, z + AHEAD), b = BR[Math.floor(x)], k = b ? Math.max(0, 1 - Math.abs(z - 4.5)) : 0; return k ? [u + (b.at[0] - u) * k, v + (b.at[1] - v) * k] : [u, v]; };
// θέση πλέγματος -> σκηνή
function put(o, p, k = 1) { const [u, v] = foot(p.x, p.z), s = cellW(p.z + AHEAD); o.position.set(u, -v * SY + p.y * s, 0); o.scale.setScalar(s * k); if (o.userData.fl) o.userData.fl.scale.y = cellH(p.z) * SY / s; }
// κομμάτι εδάφους πάνω στην προοπτική της πίστας
function patch(c, r, w, h, m, order, pad = 0) { const g = new THREE.PlaneGeometry(1, 1, w * 4, h * 4), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const X = pad + (a.getX(i) + .5) * (w - 2 * pad), Y = pad + (.5 - a.getY(i)) * (h - 2 * pad), [u, v] = r === RIVER && BR[c] ? quad(BR[c].q, X, Y) : P(c + X, r + Y); a.setXYZ(i, u, -v, 0); } g.computeBoundingSphere(); const q = new THREE.Mesh(g, m); q.renderOrder = order; return q; }
const tex = {}, views = new Map(), tiles = [], tw = new Set(), sparks = []; let marks, last, water, emb;
const load = n => new Promise((ok, no) => new THREE.TextureLoader().load(`assets/${n}.webp`, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; tex[n] = t; ok(); }, 0, () => no(new Error('Λείπει ' + n))));
const cv = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const mat = (map, o = {}) => new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, ...o });
const SIDES = f => ORDER.filter(t => TYPES[t].p).flatMap(t => [`${pfx(f)}-${t}-b`, `${pfx(f)}-${t}-f`]).concat(`${pfx(f)}-flag`);
export async function init() {
  await Promise.all(['plate', 'cloak0', 'cloak1', 'trap', 'river', 'ob-olive', 'ob-ruins', ...SIDES(0), ...SIDES(1)].map(load));
  await document.fonts.load("800 40px Alegreya", '8');
  ren = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: true }); ren.setPixelRatio(Math.min(devicePixelRatio, 1920 / innerWidth, 2));
  scene = new THREE.Scene(); cam = new THREE.OrthographicCamera(0, 1, 0, -1, -10, 10); ground = new THREE.Group(); scene.add(ground);
  tex.blob = cv(128, 128, g => { const q = g.createRadialGradient(64, 64, 6, 64, 64, 62); q.addColorStop(0, '#000c'); q.addColorStop(.5, '#0007'); q.addColorStop(1, '#0000'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); });
  // Η πίστα συνεχίζει καθρεφτισμένη δεξιά κι αριστερά για πολύ φαρδιές οθόνες.
  tex.plate.wrapS = THREE.MirroredRepeatWrapping; const pg = new THREE.PlaneGeometry(W * 3, HH), uv = pg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 3 - 1);
  const pl = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ map: tex.plate, depthTest: false })); pl.position.set(W / 2, -HH / 2, 0); pl.renderOrder = -9; ground.add(pl); scene.background = new THREE.Color(0x1b1410);
  const fd = cv(4, 64, g => { const q = g.createLinearGradient(0, 0, 0, 64); q.addColorStop(0, '#1b1410'); q.addColorStop(1, '#1b141000'); g.fillStyle = q; g.fillRect(0, 0, 4, 64); }); fades = [[1, 70, -35], [-1, 16, 8 - HH]].map(([s, h, y]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(W * 3, h), mat(fd, { side: THREE.DoubleSide })); m.scale.y = s; m.position.set(W / 2, y, 0); m.renderOrder = -8; ground.add(m); return m; });
  // Λάμψεις που κυλούν μόνο μέσα στο ζωγραφισμένο νερό (μάσκα river).
  water = new THREE.Mesh(new THREE.PlaneGeometry(W, HH), new THREE.ShaderMaterial({ transparent: true, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, m: { value: tex.river } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 u;uniform float t;uniform sampler2D m;void main(){float k=texture2D(m,u).r;if(k<.05)discard;vec2 p=vec2(u.x*11.,u.y*6.4);p.x-=t*.22;float a=sin(p.x*9.+sin(p.y*11.+t*1.3)*1.6)+sin(p.x*5.3-p.y*17.+t*.9)+sin(p.y*23.+p.x*3.-t*.7);gl_FragColor=vec4(.85,1.,.92,smoothstep(1.6,2.7,a)*k*.5);}` })); water.position.set(W / 2, -HH / 2, 0); water.renderOrder = -2; ground.add(water);
  const cell = (rgb, k) => cv(128, 128, g => { g.fillStyle = `rgba(${rgb},.38)`; g.strokeStyle = `rgba(${rgb},1)`; g.lineWidth = 7; g.shadowColor = `rgb(${rgb})`; g.shadowBlur = 12; g.fillRect(9, 9, 110, 110); g.strokeRect(12, 12, 104, 104); if (k) { g.beginPath(); g.arc(64, 64, 15, 0, 7); g.fillStyle = `rgba(${rgb},.9)`; g.fill(); } });
  tex.move = cell('110,215,255', 1); tex.attack = cell('255,72,48'); tex.act = cell('255,214,92'); tex.sel = cell('255,255,255');
  tex.can = cv(128, 128, g => { g.strokeStyle = '#fff2c4'; g.lineWidth = 5; g.shadowColor = '#ffd36e'; g.shadowBlur = 14; g.beginPath(); g.arc(64, 64, 46, 0, 7); g.stroke(); });
  tex.dot = cv(32, 32, g => { const q = g.createRadialGradient(16, 16, 0, 16, 16, 15); q.addColorStop(0, '#fff'); q.addColorStop(.3, '#ffcf70'); q.addColorStop(1, '#ff7a2000'); g.fillStyle = q; g.fillRect(0, 0, 32, 32); });
  tex.eye = cv(64, 64, g => { g.fillStyle = '#2a190b'; g.strokeStyle = '#ffd98a'; g.lineWidth = 4; g.beginPath(); g.arc(32, 32, 28, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.ellipse(32, 32, 18, 10, 0, 0, 7); g.stroke(); g.beginPath(); g.arc(32, 32, 6, 0, 7); g.fillStyle = '#ffd98a'; g.fill(); });
  {
    for (let n = 1; n <= 8; n++) tex['n' + n] = cv(96, 96, g => { g.fillStyle = '#18161a'; g.strokeStyle = '#d6aa54'; g.lineWidth = 7; g.beginPath(); g.arc(48, 48, 42, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#fff4d8'; g.font = "800 60px Alegreya"; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(n, 48, 67); }); }
  marks = new THREE.Group(); last = new THREE.Group(); ground.add(last, marks);
  // Η ελιά και τα ερείπια της πέρα όχθης, ξανά πάνω από όποιον στέκεται πίσω τους.
  for (const [n, x, y, w, h, back] of [['ob-olive', 530, 200, 170, 162, [2]], ['ob-ruins', 1070, 252, 205, 152, [6, 7]]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat(tex[n])); m.position.set(x + w / 2, -y - h / 2, 0); m.renderOrder = 27; m.userData.back = back; ground.add(m); props.push(m); }
  const n = 46, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pos[i * 3] = Math.random() * W; pos[i * 3 + 1] = -Math.random() * HH; }
  emb = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), new THREE.PointsMaterial({ map: tex.dot, size: 7, sizeAttenuation: false, transparent: true, opacity: .6, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false })); emb.frustumCulled = false; emb.renderOrder = 90; ground.add(emb);
  addEventListener('resize', fit); fit(); let t0 = performance.now(); ren.setAnimationLoop(t => { const dt = Math.min(50, t - t0); t0 = t; try { frame(t / 1000, dt); } catch (e) { console.error(e); } });
}
const props = [];
function stand(map) { const g = new THREE.Group(), fl = new THREE.Group(), s = new THREE.Mesh(new THREE.PlaneGeometry(.86, .74), mat(tex.blob)); s.position.x = .05; fl.add(s); const m = new THREE.Mesh(new THREE.PlaneGeometry(CW, CH), mat(map)), bb = new THREE.Group(); bb.add(m); g.add(fl, bb); g.userData = { s, m, bb, fl, p: new THREE.Vector3() }; return g; }
const size = (m, t) => { const q = unit(t); m.scale.setScalar(q); m.position.y = (CH / 2 - FOOT) * q; };
function order(g, z) { g.traverse(o => { if (o.isMesh) o.renderOrder = (o.userData.top ? 70 : 10) + z * (o.userData.top ? 1 : 6); }); g.userData.s.renderOrder = 1; if (g.userData.can) g.userData.can.renderOrder = 3; }
// Χωράει πάντα όλο το ταμπλό. Σε όρθια οθόνη το έδαφος ψηλώνει, ώστε τα τετράγωνα να πατιούνται με το δάχτυλο.
function fit() {
  const w = innerWidth, h = innerHeight, x0 = 80, x1 = 1620, y0 = 24; ren.setSize(w, h, false);
  SY = Math.min(1.6, Math.max(1, h * .62 / (w / (x1 - x0) * HH))); Z = Math.min(w / (x1 - x0), h / ((HH - y0) * SY)); if (w > h) Z = Math.max(Z, Math.min(h / HH, w / 1504)); ground.scale.y = SY;
  const vh = h / Z, free = vh - (HH - y0) * SY; vx = (x0 + x1) / 2 - w / Z / 2; vy = y0 * SY - free * (h > w ? .5 : 1); if (h <= w && vh <= HH) vy = Math.min(vy, HH - vh); if (h <= w) vy = Math.max(vy, HH * SY - vh);
  cam.left = 0; cam.right = w / Z; cam.top = 0; cam.bottom = -vh; cam.updateProjectionMatrix(); for (const m of fades) m.visible = h > w;
}
function frame(t, dt) {
  for (const x of [...tw]) { x.t += dt; const k = Math.min(1, x.t / x.d); x.f(k); if (k === 1) { tw.delete(x); x.ok(); } }
  shake *= .9; cam.position.set(vx + (Math.random() - .5) * shake * 150, -vy + (Math.random() - .5) * shake * 150, 0);
  water.material.uniforms.t.value = t; const p = emb.geometry.attributes.position; for (let i = 0; i < p.count; i++) { p.array[i * 3 + 1] += dt * .02 * (1 + i % 3); p.array[i * 3] += Math.sin(t + i) * .15; if (p.array[i * 3 + 1] > 0) p.array[i * 3 + 1] = -HH; } p.needsUpdate = true;
  const pulse = .72 + .28 * Math.sin(t * 5); marks.children.forEach(m => m.material.opacity = m.userData.k ? 1 : pulse);
  for (const v of views.values()) { const u = v.userData; put(v, u.p); u.num.scale.setScalar(Math.min(2.3, Math.max(1, 17 / (.224 * v.scale.x * Z)))); u.can.material.opacity = u.canOn ? .55 + .4 * Math.sin(t * 3) : 0; u.lift += ((u.sel ? .16 + .04 * Math.sin(t * 5) : 0) - u.lift) * .2; u.bb.position.y = u.lift; }
  for (const m of props) { let hid = 0; for (const v of views.values()) { const q = v.userData.p; if (q.z > 1.6 && q.z < 3 && m.userData.back.includes(Math.floor(q.x))) hid = 1; } m.material.opacity += ((hid ? .45 : 1) - m.material.opacity) * .15; }
  for (let i = sparks.length; i--;) { const s = sparks[i]; s.life -= dt / 1000; s.v.y -= dt * .006; s.p.addScaledVector(s.v, dt / 1000); put(s.o, s.p, s.k); s.o.material.opacity = Math.max(0, s.life * 1.6); if (s.life <= 0) { scene.remove(s.o); s.o.material.dispose(); sparks.splice(i, 1); } }
  ren.render(scene, cam);
}
export const tween = (d, f) => new Promise(ok => tw.add({ t: 0, d, f, ok }));
const ease = k => k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;

export function build(s, fac) {
  for (const v of views.values()) scene.remove(v); views.clear(); clear(); setLast();
  for (const p of s.pieces) if (!p.dead) {
    const f = fac[p.side], g = stand(tex.cloak0), u = g.userData; u.can = new THREE.Mesh(new THREE.PlaneGeometry(.98, .98), mat(tex.can, { opacity: 0 }));
    u.num = new THREE.Mesh(new THREE.PlaneGeometry(.224, .224), mat(tex.dot)); u.num.position.set(0, 0, .01); u.num.userData.top = 1; u.eye = new THREE.Mesh(new THREE.PlaneGeometry(.2, .2), mat(tex.eye)); u.eye.position.set(.27, .02, .01); u.eye.userData.top = 1;
    u.bb.add(u.num, u.eye); u.fl.add(u.can); u.f = f; u.lift = 0; u.p.copy(wpos(p.pos)); order(g, rc(p.pos)[0]); scene.add(g); views.set(p.id, g); look1(p);
  }
}
export function look1(p) { const g = views.get(p.id); if (!g) return; const u = g.userData, open = p.side === 0 || p.seen, n = TYPES[p.type].p; u.m.material.map = tex[open ? (p.type === 'trap' ? 'trap' : p.type === 'flag' ? `${pfx(u.f)}-flag` : `${pfx(u.f)}-${p.type}-${p.side ? 'f' : 'b'}`) : 'cloak' + u.f]; size(u.m, open ? p.type : 'cloak'); u.num.visible = open && n > 0; if (n) u.num.material.map = tex['n' + n]; u.eye.visible = p.side === 0 && p.seen; }
export async function go(p, to, fast) { const g = views.get(p.id), q = g.userData.p, a = q.clone(), b = wpos(to), d = a.distanceTo(b); order(g, 8.5); await tween(fast ? 200 : 220 + d * 110, k => { const e = ease(k); q.lerpVectors(a, b, e); q.y = Math.sin(e * Math.PI) * (.25 + d * .06); }); q.copy(b); order(g, rc(to)[0]); burst(to, 5, 1); }
export async function lunge(p, to) { const g = views.get(p.id), q = g.userData.p, a = q.clone(), b = wpos(to); order(g, 8.5); await tween(260, k => q.lerpVectors(a, b, ease(k) * (1 - .55 / a.distanceTo(b)))); }
export function gone(p) { const g = views.get(p.id); if (!g) return; views.delete(p.id); burst(null, 16, 2.4, g.userData.p); tween(420, k => { g.userData.bb.scale.setScalar(1 - k * .5); g.traverse(o => { if (o.isMesh) o.material.opacity = 1 - k; }); }).then(() => scene.remove(g)); }
const spark = (o, k) => { const m = new THREE.Mesh(dotG, new THREE.MeshBasicMaterial({ map: tex.dot, transparent: true, blending: THREE.AdditiveBlending, depthTest: false })); m.renderOrder = o; return m; }, dotG = new THREE.PlaneGeometry(1, 1);
export function burst(pos, n, v, at = wpos(pos)) { for (let i = 0; i < n; i++) { const o = spark(82), p = at.clone(), a = Math.random() * 6.3; p.y += .15; scene.add(o); sparks.push({ o, p, k: .07 + Math.random() * .14, life: .3 + Math.random() * .5, v: new THREE.Vector3(Math.cos(a) * v * Math.random(), Math.random() * v * 1.3, Math.sin(a) * v * Math.random() * .6) }); put(o, p, .1); } }
export async function arrow(from, to) { const a = wpos(from), b = wpos(to), p = a.clone(); a.y = b.y = .5; const o = spark(85); scene.add(o); await tween(330, k => { p.lerpVectors(a, b, k); p.y += Math.sin(k * Math.PI) * .7; put(o, p, .4); if (Math.random() < .7) burst(null, 1, .3, p); }); scene.remove(o); burst(to, 14, 2); }
export async function glow(to) { for (let i = 0; i < 5; i++) { burst(to, 7, 1.7); await tween(80, () => 0); } }
export const quake = k => shake = k;
export function clear() { marks?.clear(); for (const v of views.values()) v.userData.sel = v.userData.canOn = false; }
export function select(id, list) { clear(); const g = views.get(id); g.userData.sel = true; const add = (i, m, k) => { const [r, c] = rc(i), q = patch(c, r, 1, 1, mat(tex[m]), 0); q.userData.k = k; marks.add(q); }; add(idx(Math.floor(g.userData.p.z), Math.floor(g.userData.p.x)), 'sel', 1); for (const m of list) add(m.to, m.kind === 'move' ? 'move' : m.kind === 'attack' ? 'attack' : 'act'); }
export function hint(ids) { for (const i of ids) { const v = views.get(i); if (v) v.userData.canOn = true; } }
export function setLast(a, b) { last?.clear(); if (a === undefined) return; for (const i of [a, b]) { const [r, c] = rc(i); last.add(patch(c, r, 1, 1, new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: .34, depthTest: false }), 0, .03)); } }
// Τι άγγιξε ο παίκτης: τετράγωνο στο έδαφος και πιόνι κάτω από το δάχτυλο.
export function pick(x, y) {
  const X = x / Z + vx, Y = y / Z + vy, [cx, cy] = I(X, Y / SY); let c = Math.floor(cx), r = Y / SY < ROWY[0] - 12 ? -1 : Math.floor(cy);
  if (r === RIVER) { const f = cy - r, b = Object.keys(BR).find(k => { const q = BR[k].q; return X > quad(q, 0, f)[0] - 28 && X < quad(q, 1, f)[0] + 28; }); if (b) c = +b; else r = f < .4 ? 3 : f > .6 ? 5 : r; }
  const cell = c >= 0 && r >= 0 && c < COLS && r < ROWS ? idx(r, c) : -1, hits = []; let own = -1; for (const [id, g] of views) if (Math.floor(g.userData.p.x) === c && Math.floor(g.userData.p.z) === r) own = id;
  for (const [id, g] of views) { const s = g.scale.x, dx = (X - g.position.x) / s, dy = (-Y - g.position.y) / s; if (Math.abs(dx) < .33 && dy > -.15 && dy < 1) hits.push({ id, z: g.userData.p.z - (own >= 0 && id !== own && dy > .7 * cellH(g.userData.p.z) * SY / s ? 20 : 0) }); /* κεφάλι πάνω από κατειλημμένο τετράγωνο: μετρά το τετράγωνο */ }
  hits.sort((a, b) => b.z - a.z); return { cell, ids: hits.map(h => h.id) };
}
export const screen = i => { const p = wpos(i), [u, v] = BR[p.x - .5] && p.z === 4.5 ? BR[p.x - .5].at : P(p.x, p.z); return [(u - vx) * Z, (v * SY - vy) * Z]; };
