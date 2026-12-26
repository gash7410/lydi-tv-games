// Εφέ: WebAudio. Μουσική: ηχογραφημένα ορχηστρικά κομμάτια από τον φάκελο music/ (δες CREDITS.md). Ποτέ συνθετική μουσική από κώδικα.
let ac, out, on = localStorage.getItem('kf-sound') !== '0';
export const isOn = () => on;
export function unlock() {
  if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = on ? .8 : 0; out.connect(ac.destination); }
  if (ac.state !== 'running') ac.resume(); sync();
}
export function toggle() { on = !on; localStorage.setItem('kf-sound', on ? '1' : '0'); if (out) out.gain.setTargetAtTime(on ? .8 : 0, ac.currentTime, .05); sync(); return on; }
document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); sync(); });
function tone(f, t, d, g, type = 'triangle', to = out, f2) { const o = ac.createOscillator(), a = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .006); a.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(a).connect(to); o.start(t); o.stop(t + d + .02); }
let nb; function noise(t, d, g, f, q = 1, type = 'bandpass', f2) { if (!nb) { nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const x = nb.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; } const s = ac.createBufferSource(), b = ac.createBiquadFilter(), a = ac.createGain(); s.buffer = nb; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(b).connect(a).connect(out); s.start(t, Math.random() * .5); s.stop(t + d + .02); }
const S = {
  pick: t => { tone(520, t, .12, .16); tone(780, t + .03, .1, .08); },
  bad: t => tone(150, t, .16, .16, 'square'),
  step: t => { noise(t, .09, .5, 500, 1, 'lowpass'); tone(120, t, .1, .3, 'sine', out, 70); },
  cloth: t => noise(t, .4, .5, 700, .7, 'bandpass', 3800),
  clash: t => { for (const f of [1870, 2630, 3410, 4720]) tone(f, t, .5, .09, 'square'); noise(t, .16, .7, 4200, .6); tone(95, t, .35, .7, 'sine', out, 42); },
  fall: t => { tone(180, t, .4, .35, 'sine', out, 48); noise(t + .08, .22, .5, 260, 1, 'lowpass'); },
  shoot: t => { noise(t, .28, .5, 3800, 2, 'bandpass', 700); tone(210, t, .15, .2, 'triangle', out, 90); },
  magic: t => { noise(t, .9, .35, 900, 1.2, 'bandpass', 6000); noise(t + .25, .7, .2, 5200, 3, 'bandpass', 1400); },
  boom: t => { noise(t, .7, 1, 900, .5, 'lowpass', 70); tone(80, t, .7, .8, 'sine', out, 28); },
  drum: t => { [0, .24, .48].forEach((d, i) => tone(110, t + d, .34, .5 + i * .12, 'sine', out, 50)); },
  lose: t => { noise(t, .9, .7, 330, .6, 'lowpass', 60); tone(80, t, .7, .6, 'sine', out, 30); },
};
export function play(n) { if (ac && on && ac.state === 'running') S[n]?.(ac.currentTime + .005); }
/* ---- μουσική: ένα κομμάτι ανά φάση, σβήνει το ένα και μπαίνει το άλλο ---- */
const VOL = { title: .5, battle: .32, late: .32, win: .5 }, T = {}; let want = 'title', mOn = localStorage.getItem('kf-music') !== '0';
export const musicOn = () => mOn;
export function toggleMusic() { mOn = !mOn; localStorage.setItem('kf-music', mOn ? '1' : '0'); sync(); return mOn; }
export function music(k) { if (k !== want && T[k]) T[k].a.currentTime = 0; want = k; sync(); }
function track(k) { if (T[k]) return; const a = new Audio(`music/${k}.ogg`), g = ac.createGain(); a.loop = true; a.preload = 'auto'; g.gain.value = 0; ac.createMediaElementSource(a).connect(g); g.connect(ac.destination); T[k] = { a, g, off: 0 }; }
function sync() {
  if (!ac) return; const k = on && mOn && !document.hidden ? want : null; if (k) track(k);
  for (const n in T) { const t = T[n], live = n === k, now = ac.currentTime; clearTimeout(t.off); t.g.gain.cancelScheduledValues(now); t.g.gain.setTargetAtTime(live ? VOL[n] : 0, now, .45); if (live) { if (t.a.paused) t.a.play().catch(() => {}); } else t.off = setTimeout(() => t.a.pause(), document.hidden ? 0 : 2200); }
}
export const playing = () => Object.fromEntries(Object.entries(T).map(([k, t]) => [k, { t: t.a.currentTime, d: t.a.duration, paused: t.a.paused, v: t.g.gain.value, err: t.a.error && t.a.error.code }]));
