# puffer, puffer-mad, ice, gift -> img/bubbles/*.webp και gift.json (πού είναι το κιβώτιο μέσα στην εικόνα). Εκτέλεση: python things.py [ονόματα]
import sys, json
import numpy as np
from PIL import Image
from key import key, to_img, bbox
from heroes import premul_resize, OUT


def puffer(n, S=420):                                       # τετράγωνο γύρω από το σώμα, ίδιο κάδρο και για τα δύο πρόσωπα
    a = key(Image.open(n + '.png')); x0, y0, x1, y1 = bbox(a[..., 3])
    r = int(max(x1 - x0, y1 - y0) / 2 * 1.02); cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
    p = np.pad(a, ((r, r), (r, r), (0, 0)))[cy:cy + 2 * r, cx:cx + 2 * r]
    to_img(premul_resize(p, S / (2 * r))).save(OUT + n + '.webp', quality=84, method=6)


def ice(S=320):                                             # μαύρο φόντο -> διαφάνεια από τη φωτεινότητα, κομμένο στην περιφέρεια
    a = np.asarray(Image.open('ice.png').convert('RGB')).astype(np.float32) / 255
    x0, y0, x1, y1 = bbox(a.max(2), .16); r = max(x1 - x0, y1 - y0) / 2; cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    im = Image.fromarray((a * 255).astype(np.uint8)).crop((int(cx - r), int(cy - r), int(cx + r), int(cy + r))).resize((S, S), Image.LANCZOS)
    a = np.asarray(im).astype(np.float32) / 255; al = np.clip((a.max(2) - .05) * 1.25, 0, 1)
    yy, xx = np.mgrid[0:S, 0:S]; d = np.hypot(xx - S / 2 + .5, yy - S / 2 + .5) / (S / 2)
    rgb = np.clip(a / np.maximum(a.max(2, keepdims=True), .06), 0, 1)
    al = np.maximum(al, .16) * np.clip((1 - d) * S / 4, 0, 1)
    to_img(np.dstack([rgb, al])).save(OUT + 'ice.webp', quality=72, alpha_quality=70, method=6)


def gift(H=420):
    a = key(Image.open('gift.png')); x0, y0, x1, y1 = bbox(a[..., 3]); a = a[y0:y1, x0:x1]; a = premul_resize(a, H / a.shape[0])
    al = a[..., 3] > .5; h, w = al.shape
    lo = int(h * .55); wid = np.array([al[y].sum() for y in range(h)]); solid = np.median(wid[int(h * .8):int(h * .95)])
    top = next(y for y in range(h - int(h * .1), lo // 2, -1) if wid[y] < solid * .8) + 1      # πάνω από εδώ είναι μόνο σκοινιά
    xs = np.where(al[(top + h) // 2])[0]; box = int(xs.max() - xs.min())
    to_img(a).save(OUT + 'gift.webp', quality=86, method=6)
    json.dump(dict(w=w, h=h, cx=int((xs.max() + xs.min()) / 2), cy=(top + h) // 2, box=box, top=top), open('gift.json', 'w')); print(open('gift.json').read())


for n in sys.argv[1:] or ['puffer', 'puffer-mad', 'ice', 'gift']:
    puffer(n) if n.startswith('puffer') else globals()[n]()
