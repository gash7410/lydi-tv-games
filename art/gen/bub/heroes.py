# Πόζες + βίντεο τρεξίματος -> img/bubbles/hero-<χρώμα>.webp (μία σειρά καρέ) και js/bubbles-art.js (πού πατούν τα πόδια, πού είναι το βέλος)
# Σειρά καρέ: 0 στέκεται, 1 ζαλισμένος, 2 πανηγυρίζει, 3.. κύκλος τρεξίματος
import sys, json, glob, os, subprocess
import numpy as np
from PIL import Image
from key import key, to_img, bbox
K, BODY, N = 132, 1.95, 12                         # px ανά μονάδα κόσμου, ύψος σώματος σε μονάδες, καρέ τρεξίματος
OUT = '../../../img/bubbles/'
CFG = json.load(open('heroes.json'))               # μικρορυθμίσεις ανά χαρακτήρα (δες heroes.json)


def premul_resize(a, k):
    h, w = a.shape[:2]; W, H = max(1, round(w * k)), max(1, round(h * k))
    p = a.copy(); p[..., :3] *= p[..., 3:]
    ch = [np.asarray(Image.fromarray(p[..., i], 'F').resize((W, H), Image.LANCZOS)) for i in range(4)]
    o = np.clip(np.dstack(ch), 0, 1); o[..., :3] = np.where(o[..., 3:] > .004, o[..., :3] / np.maximum(o[..., 3:], .004), 0)
    return np.clip(o, 0, 1)


def arrow(al, frac=.5, near=None):
    """κορυφή βέλους (x, y) και πού αρχίζει η κάννη: ψάχνει στη στήλη του όπλου"""
    x0, y0, x1, y1 = bbox(al)
    if near is not None: al = al.copy(); al[:, :max(0, int(near) - 16)] = 0; al[:, int(near) + 16:] = 0; x0, x1, frac = 0, al.shape[1], 0
    half = al[:, int(x0 + (x1 - x0) * frac):]; off = int(x0 + (x1 - x0) * frac)
    ys, xs = np.where(half > .4); top = ys.min(); tx = int(np.median(xs[ys <= top + 6])) + off
    return tx, top


def cycle(c, cf):
    d = f'/tmp/f/{c}'; os.makedirs(d, exist_ok=True)
    for f in glob.glob(d + '/*'): os.remove(f)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'run-{c}.mp4', d + '/%03d.png'], check=True)
    fr = [key(Image.open(f)) for f in sorted(glob.glob(d + '/*.png'))[cf.get('skip', 24):]]
    # υπογραφή καρέ: μικρή εικόνα από τη μέση και κάτω
    x0, y0, x1, y1 = bbox(np.max([f[..., 3] for f in fr], 0)); mid = (y0 + y1) // 2
    sig = np.array([np.asarray(Image.fromarray(((f[mid:y1, x0:x1, :3].mean(2) * .6 + .4) * f[mid:y1, x0:x1, 3] * 255).astype(np.uint8)).resize((60, 60))).astype(np.float32) for f in fr])
    best = None
    lo, hi = cf.get('per', [10, 30])
    for p in range(lo, hi + 1):
        for s in range(0, len(fr) - p - 2):
            e = sum(np.abs(sig[s + j] - sig[s + p + j]).mean() for j in range(3)) / 3
            amp = np.abs(sig[s] - sig[s + p // 2]).mean()     # μισός κύκλος πρέπει να διαφέρει (άλλο πόδι μπροστά)
            sc = e - .12 * amp + p * .02
            if best is None or sc < best[0]: best = (sc, s, p, e, amp)
    _, s, p, e, amp = best
    if 'use' in cf: s, p = cf['use']
    print(c, 'κύκλος: αρχή', s, 'περίοδος', p, 'σφάλμα %.1f' % e, 'πλάτος %.1f' % amp)
    idx = [s + round(j * p / N) for j in range(N)]
    return [fr[i] for i in idx]


def build(c):
    cf = CFG.get(c, {})
    idle = key(Image.open(f'{c}.png')); x0, y0, x1, y1 = bbox(idle[..., 3])
    left = idle[:, :int(x0 + (x1 - x0) * cf.get('headx', .55)), 3]; head = np.where(left.max(1) > .4)[0].min()
    k = BODY * K / (y1 - head)                              # από την κορυφή του κεφαλιού ως τα παπούτσια
    fr = [premul_resize(idle, k)]
    for q in ('stun', 'win'):
        fr.append(premul_resize(key(Image.open(f'{c}-{q}.png')), k * cf.get(q, 1)))
    cyc = cycle(c, cf); b = bbox(np.max([f[..., 3] for f in cyc], 0))
    kr = cf.get('run', 1) * BODY * K / (b[3] - b[1]) * 1.09
    run = [premul_resize(f, kr) for f in cyc]
    feet = max(bbox(f[..., 3])[3] for f in run)
    cells, tips = [], []
    tx, ty = arrow(fr[0][..., 3]); GX = .26 * K                # η κάννη πέφτει .26 μονάδες μπροστά από το κέντρο
    rtx = np.median([arrow(f[..., 3])[0] for f in run])
    for i, f in enumerate(fr + run):
        bb = bbox(f[..., 3])
        if i == 0: ax, ay = tx - GX, bb[3]
        elif i < 3: ax, ay = (bb[0] + bb[2]) / 2 + cf.get('dx', [0, 0])[i - 1], bb[3]
        else: ax, ay = rtx - GX, feet
        cells.append((f, ax, ay, bb))
    L = int(max(ax - bb[0] for _, ax, _, bb in cells)) + 4; R = int(max(bb[2] - ax for _, ax, _, bb in cells)) + 4
    T = int(max(ay - bb[1] for _, _, ay, bb in cells)) + 4; cw, chh = L + R, T + 6
    sheet = np.zeros((chh, cw * len(cells), 4), np.float32)
    for i, (f, ax, ay, bb) in enumerate(cells):
        ox, oy = round(L - ax), round(T - ay)
        sx0, sy0, sx1, sy1 = bb; sx0 = max(0, sx0 - 2); sy0 = max(0, sy0 - 2); sx1 += 2; sy1 = min(f.shape[0], sy1 + 2)
        p = f[sy0:sy1, sx0:sx1]; sheet[oy + sy0:oy + sy0 + p.shape[0], i * cw + ox + sx0:i * cw + ox + sx0 + p.shape[1]] = p
        if i in (1, 2): tips.append(0); continue
        t = arrow(f[..., 3], near=rtx if i > 2 else None); tips.append([round(t[0] + ox - L), round(T - (t[1] + oy))])  # από το σημείο που πατά: δεξιά, πάνω
    to_img(sheet).save(OUT + f'hero-{c}.webp', quality=84, method=6)
    return dict(w=cw, h=chh, ax=L, ay=T, tip=tips, al=round(cf.get('al', .29) * K), aw=round(.06 * K), steps=cf.get('steps', 2))


if __name__ == '__main__':
    names = sys.argv[1:] or ['red', 'blue', 'purple', 'yellow']
    old = {}
    try: old = json.loads(open('heroes-meta.json').read())
    except Exception: pass
    for c in names: old[c] = build(c)
    json.dump(old, open('heroes-meta.json', 'w'))
    open('../../../js/bubbles-art.js', 'w').write('// Βγαίνει από το art/gen/bub/heroes.py: διαστάσεις καρέ, πού πατά ο χαρακτήρας (ax, ay) και πού είναι η μύτη του βέλους ανά καρέ.\n'
        f'window.BUB_ART = {{ k: {K}, run: {N}, gift: ' + open('gift.json').read() + ', heroes: ' + json.dumps(old, separators=(',', ':')) + ' };\n')
