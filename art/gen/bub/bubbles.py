# film.png -> img/bubbles/film-1..5.webp (στρώση που γυρίζει, μία απόχρωση ανά μέγεθος) + gloss.webp (σταθερές αντανακλάσεις)
import numpy as np
from PIL import Image
from scipy import ndimage as nd
S = 640
im = Image.open('film.png').convert('RGB'); a = np.asarray(im).astype(np.float32) / 255
ys, xs = np.where(a.max(2) > .25); x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
im = im.crop((x0, y0, x1 + 1, y1 + 1)).resize((S, S), 3); a = np.asarray(im).astype(np.float32) / 255
yy, xx = np.mgrid[0:S, 0:S]; u = (xx + .5) / S * 2 - 1; v = (yy + .5) / S * 2 - 1; rr = np.hypot(u, v)
def poly(cx, cy, w, h, ang, soft):                      # μαλακή μάσκα γύρω από κάθε παράθυρο
    c, s = np.cos(ang), np.sin(ang); p = (u - cx) * c + (v - cy) * s; q = -(u - cx) * s + (v - cy) * c
    d = np.maximum(abs(p) / w, abs(q) / h); return np.clip((1 + soft - d) / soft, 0, 1)
win = np.maximum(poly(-.51, -.5, .36, .235, -.72, .12), poly(.58, .62, .17, .115, -.62, .2))
other = np.rot90(a, 1); film = a * (1 - win[..., None]) + other * win[..., None]
w2 = np.rot90(win, 1) * win; film = film * (1 - w2[..., None]) + np.rot90(a, 2) * w2[..., None]
lum = a.max(2); sat = lum - a.min(2)
g_al = np.clip(lum * 1.25 - .12, 0, 1) * win * np.clip(1.25 - sat * 1.6, 0, 1)
edge = np.clip((1 - rr) * S / 2, 0, 1)
gloss = np.dstack([np.clip(a / np.maximum(lum, .05)[..., None], 0, 1) * .35 + .65, g_al])
# λεπτή φωτεινή ακμή πάνω αριστερά και απαλή λάμψη κάτω δεξιά
ring = np.exp(-((rr - .965) / .012) ** 2); th = np.arctan2(v, u)
hi = ring * (np.clip(np.cos(th + 2.25), 0, 1) ** 1.5 * .95 + np.clip(np.cos(th - .8), 0, 1) ** 3 * .7)
al = np.maximum(gloss[..., 3], hi) * edge
spot = np.exp(-(((u + .30) / .05) ** 2 + ((v + .74) / .03) ** 2)); al = np.maximum(al, spot * .9)
Image.fromarray((np.dstack([np.where(hi[..., None] > g_al[..., None], 1, gloss[..., :3]), al]) * 255).astype(np.uint8), 'RGBA').resize((420, 420), 3).save('../../../img/bubbles/gloss.webp', quality=88)
H = [None, '#ffc21a', '#12c978', '#ff7a1a', '#ff2f6e', '#7d46ff']; SZ = [0, 128, 180, 260, 340, 460]
for i in range(1, 6):
    h = np.array([int(H[i][k:k + 2], 16) for k in (1, 3, 5)], np.float32) / 255
    L = film.max(2); mono = L[..., None] * (h * .8 + .2 * L[..., None])
    c = film * .5 + mono * .62                            # μισό ουράνιο τόξο, μισό το χρώμα του μεγέθους
    fa = np.clip(c.max(2) * 1.12, 0, 1); fc = c / np.maximum(c.max(2), .02)[..., None]
    fres = [0, .34, .24, .18, .16, .16][i] + .6 * np.clip(rr, 0, 1) ** 3.2          # απόχρωση: λίγη στο κέντρο, πολλή στην άκρη
    dark = np.exp(-((rr - .985) / .014) ** 2) * .55       # λεπτό σκούρο τελείωμα για να ξεχωρίζει στον ουρανό
    base = h * (1 - .45 * dark[..., None]); ba = np.clip(fres + dark * .4, 0, 1)
    A = fa + ba * (1 - fa); C = (fc * fa[..., None] + base * (ba * (1 - fa))[..., None]) / np.maximum(A, .01)[..., None]
    o = Image.fromarray((np.clip(np.dstack([C, A * edge]), 0, 1) * 255).astype(np.uint8), 'RGBA')
    o.resize((SZ[i], SZ[i]), 3).save(f'../../../img/bubbles/film-{i}.webp', quality=86)
