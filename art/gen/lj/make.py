# Πόζες + βίντεο τρεξίματος -> img/lj/ath-<χρώμα>.webp (6×3 καρέ: 6 πόζες, 12 τρέξιμο) και js/lj-art.js (πού είναι η μέση κάθε καρέ)
import sys, json, glob, os, subprocess
sys.path.insert(0, '../bub')
import numpy as np
from PIL import Image
import heroes_lite as H
from key import key, to_img, bbox
BODY, N = 250, 12                      # ύψος όρθιου αθλητή σε px, καρέ τρεξίματος
OUT = '../../../img/lj/'; os.makedirs(OUT, exist_ok=True)
# μέση σε εικόνα 900×600: έτοιμος, απογείωση, πτήση, πόδια μπροστά, κάθεται, πανηγυρίζει
HIP = dict(red=[(145,165),(425,145),(762,165),(95,462),(425,508),(740,455)], blue=[(142,142),(452,132),(788,148),(75,470),(412,515),(745,440)],
  purple=[(150,145),(445,145),(762,180),(88,470),(430,530),(740,445)], yellow=[(145,148),(452,145),(775,155),(85,470),(420,512),(752,440)])
meta = {}
for c in ['red', 'blue', 'purple', 'yellow']:
    im = Image.open(f'{c}-sheet.png').convert('RGB'); W, Hh = im.size; q = W / 900; cells = []
    a = key(im)
    win = a[Hh // 2:, 2 * W // 3:]; b = bbox(win[..., 3]); 
    st = a[:Hh // 2, :W // 3]; b = bbox(st[..., 3]); k = BODY / ((b[3] - b[1]) * 1.04)    # σκυμμένος λίγο: όρθιος είναι ~4% ψηλότερος
    for i in range(6):
        x0, y0 = (i % 3) * W // 3, (i // 3) * Hh // 2
        f = a[y0:y0 + Hh // 2, x0:x0 + W // 3].copy(); hx, hy = HIP[c][i][0] * q - x0, HIP[c][i][1] * q - y0
        # μένει μόνο το μεγάλο κομμάτι
        lab, n = H.nd.label(f[..., 3] > .3); sz = H.nd.sum(f[..., 3] > .3, lab, range(1, n + 1)); f[..., 3] *= H.nd.binary_dilation(lab == 1 + int(np.argmax(sz)), iterations=3)
        cells.append((H.premul_resize(f, k), hx * k, hy * k))
    cyc = H.cycle(c, {}); b = bbox(np.max([f[..., 3] for f in cyc], 0)); kr = BODY * 1.02 / (b[3] - b[1])
    m = np.mean([f[..., 3] for f in cyc], 0); yh = int(b[1] + (b[3] - b[1]) * .46); xs = m[yh - 12:yh + 12].mean(0); hx = float((xs * np.arange(len(xs))).sum() / xs.sum())
    for f in cyc: cells.append((H.premul_resize(f, kr), hx * kr, yh * kr))
    feet = (b[3] - yh) * kr
    bb = [bbox(f[..., 3]) for f, _, _ in cells]
    L = int(max(ax - t[0] for (f, ax, ay), t in zip(cells, bb))) + 4; R = int(max(t[2] - ax for (f, ax, ay), t in zip(cells, bb))) + 4
    T = int(max(ay - t[1] for (f, ax, ay), t in zip(cells, bb))) + 4; B = int(max(t[3] - ay for (f, ax, ay), t in zip(cells, bb))) + 4
    cw, ch = L + R, T + B; sheet = np.zeros((ch * 3, cw * 6, 4), np.float32); info = []
    for i, ((f, ax, ay), t) in enumerate(zip(cells, bb)):
        ox, oy = (i % 6) * cw + round(L - ax), (i // 6) * ch + round(T - ay); p = f[t[1]:t[3], t[0]:t[2]]
        sheet[oy + t[1]:oy + t[3], ox + t[0]:ox + t[2]] = p; info.append([round(t[2] - ax), round(t[3] - ay), round(ax - t[0])])
    to_img(sheet).save(OUT + f'ath-{c}.webp', quality=84, method=6)
    meta[c] = dict(w=cw, h=ch, x=L, y=T, feet=round(feet), pose=info[:6]); print(c, sheet.shape, meta[c])
open('../../../js/lj-art.js', 'w').write('// Βγαίνει από το art/gen/lj/make.py. x,y = η μέση του αθλητή μέσα στο καρέ, feet = από τη μέση ως το έδαφος, pose = [δεξιά άκρη, κάτω άκρη, αριστερή άκρη] από τη μέση.\n'
  f'window.LJ_ART = {{ body: {BODY}, run: {N}, a: ' + json.dumps(meta, separators=(',', ':')) + ' };\n')
s = Image.open('stadium.jpg').convert('RGB'); s.resize((1536, round(s.height * 1536 / s.width)), Image.LANCZOS).save(OUT + 'stadium.webp', quality=74, method=6)
Image.open('track.jpg').convert('RGB').resize((512, 512), Image.LANCZOS).save(OUT + 'track.webp', quality=70, method=6)
Image.open('sand.jpg').convert('RGB').resize((512, 512), Image.LANCZOS).save(OUT + 'sand.webp', quality=74, method=6)
