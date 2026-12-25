# Κοινά εργαλεία: αφαίρεση πράσινου φόντου και επιλογή κύκλου τρεξίματος από βίντεο.
import numpy as np
from PIL import Image
from scipy import ndimage as nd


def key(img, lo=0.10, hi=0.42):
    """RGB -> RGBA float (0..1), χωρίς πράσινο φόντο και χωρίς πράσινη ανταύγεια."""
    a = np.asarray(img.convert('RGB')).astype(np.float32) / 255
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    d = g - np.maximum(r, b)
    ref = max(0.25, float(np.percentile(d, 97)))      # πόσο πράσινο είναι στ' αλήθεια το φόντο
    al = 1 - np.clip((d / ref - lo) / (hi - lo), 0, 1)
    al = nd.minimum_filter(al, 3) * 0.6 + al * 0.4     # μαζεύει λίγο την άκρη
    g2 = np.minimum(g, np.maximum(r, b))
    # κρατάμε μόνο το μεγάλο κομμάτι (φεύγουν σκουπίδια του φόντου)
    lab, n = nd.label(al > 0.35)
    if n > 1:
        sz = nd.sum(al > 0.35, lab, range(1, n + 1))
        keep = np.isin(lab, [i + 1 for i, s in enumerate(sz) if s > 0.02 * max(sz)])
        al = al * nd.binary_dilation(keep, iterations=3)
    return np.dstack([r, g2, b, al])


def to_img(a):
    return Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA')


def bbox(al, t=0.3):
    ys, xs = np.where(al > t)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
