import numpy as np, os, glob, subprocess
from PIL import Image
from scipy import ndimage as nd
from key import key, to_img, bbox
N = 12
def premul_resize(a, k):
    h, w = a.shape[:2]; W, H = max(1, round(w * k)), max(1, round(h * k))
    p = a.copy(); p[..., :3] *= p[..., 3:]
    ch = [np.asarray(Image.fromarray(p[..., i], 'F').resize((W, H), Image.LANCZOS)) for i in range(4)]
    o = np.clip(np.dstack(ch), 0, 1); o[..., :3] = np.where(o[..., 3:] > .004, o[..., :3] / np.maximum(o[..., 3:], .004), 0)
    return np.clip(o, 0, 1)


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


