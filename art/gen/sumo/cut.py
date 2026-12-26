# Κόβει παλαιστές, πίστα, δωράκια και λιμανάκι και γράφει το img/sumo/. Τρέχει από τη ρίζα του project.
import os, sys
sys.path.insert(0, 'art/gen/bub')
import numpy as np
from collections import deque
from key import key, to_img, bbox
from PIL import Image, ImageDraw
S, D, C = 'art/gen/sumo/', 'img/sumo/', 320
os.makedirs(D, exist_ok=True)

def blobs(al, q=4):  # ξεχωριστές φιγούρες πάνω στο φόντο
    m = al[::q, ::q] > 40; lab = np.zeros(m.shape, int); out = []
    for y, x in zip(*np.nonzero(m)):
        if lab[y, x]: continue
        n = len(out) + 1; lab[y, x] = n; dq = deque([(y, x)]); c = 0
        while dq:
            a, b = dq.popleft(); c += 1
            for i, j in ((a+1, b), (a-1, b), (a, b+1), (a, b-1)):
                if 0 <= i < m.shape[0] and 0 <= j < m.shape[1] and m[i, j] and not lab[i, j]: lab[i, j] = n; dq.append((i, j))
        out.append((c, n))
    big = [n for c, n in sorted(out, reverse=True)[:8] if c > 400]
    return lab, big, q

for hero in ('red', 'blue', 'purple', 'yellow'):
    if not os.path.exists(S + hero + '.png'): continue
    a = key(Image.open(S + hero + '.png')); al = a[..., 3]; al = al if al.max() > 1.5 else al * 255
    lab, big, q = blobs(al); assert len(big) == 8, (hero, len(big))
    H, W = al.shape; cells = {}
    for n in big:
        ys, xs = np.nonzero(lab == n); r, c = int(ys.mean() * q > H / 2), min(3, int(xs.mean() * q / (W / 4)))
        y0, y1, x0, x1 = max(0, ys.min()*q-6), ys.max()*q+10, max(0, xs.min()*q-6), xs.max()*q+10
        mask = np.kron(np.isin(lab, [k for k in big if k != n]), np.ones((q, q)))[:H, :W] > 0
        b = a.copy(); b[..., 3] = np.where(mask, 0, b[..., 3]); cells[r * 4 + c] = to_img(b[y0:y1, x0:x1])
    assert len(cells) == 8, (hero, sorted(cells))
    k = min(C * 0.94 / max(i.height for i in cells.values()), C * 0.99 / max(i.width for i in cells.values()))
    sheet = Image.new('RGBA', (C * 4, C * 2))
    for n, i in cells.items():
        i = i.resize((round(i.width * k), round(i.height * k)), Image.LANCZOS)
        sheet.paste(i, (n % 4 * C + (C - i.width) // 2, n // 4 * C + round(C * 0.97) - i.height))
    sheet.save(D + hero + '.webp', quality=88, method=6); print(hero, round(k, 3))

d = key(Image.open(S + 'disc.png')); x0, y0, x1, y1 = bbox(d[..., 3])
im = Image.open(S + 'disc.png').convert('RGB').crop((x0 + 5, y0 + 5, x1 - 5, y1 - 5)).resize((1200, 1200), Image.LANCZOS)
im.save(D + 'disc.webp', quality=86, method=6); print('disc', x0, y0, x1, y1)
bg = Image.open(S + 'bg.png').convert('RGB'); bg.resize((1600, round(bg.height * 1600 / bg.width)), Image.LANCZOS).save(D + 'bg.webp', quality=84, method=6)
if os.path.exists(S + 'items.png'):
    r, g, b = Image.open(S + 'items.png').convert('RGB').split(); im = Image.merge('RGB', (r, b, g)); w, h = im.width // 2, im.height // 2
    for n, name in enumerate(('rice', 'chili', 'ring', 'banana')):
        a = key(im.crop((n % 2 * w, n // 2 * h, (n % 2 + 1) * w, (n // 2 + 1) * h))); x0, y0, x1, y1 = bbox(a[..., 3])
        r, g, b, al = to_img(a[y0:y1, x0:x1]).split(); i = Image.merge('RGBA', (r, b, g, al)); m = max(i.size)
        c = Image.new('RGBA', (m, m)); c.paste(i, ((m - i.width) // 2, m - i.height)); c.resize((220, 220), Image.LANCZOS).save(D + name + '.webp', quality=88, method=6)
