# Κόβει τα αστέρια και τα σχήματα από τις πηγές και γράφει το img/star/.
import os, sys
sys.path.insert(0, 'art/gen/bub')
from key import key, to_img, bbox
from PIL import Image
S, D = 'art/gen/star/', 'img/star/'
os.makedirs(D, exist_ok=True)
def save(im, name, size):
    a = key(im); x0, y0, x1, y1 = bbox(a[..., 3]); i = to_img(a[y0:y1, x0:x1])
    n = int(max(i.size) * 1.04); c = Image.new('RGBA', (n, n)); c.paste(i, ((n - i.width) // 2, (n - i.height) // 2))
    c.resize((size, size), Image.LANCZOS).save(D + name + '.webp', quality=88, method=6)
save(Image.open(S + 'gold.png'), 'gold', 720)
for f, names in (('traps', 'silver red fish ice cookie cool'), ('shapes', 'moon planet sun coin heart rocket')):
    im = Image.open(S + f + '.png'); w, h = im.width / 3, im.height / 2
    for k, n in enumerate(names.split()):
        c, r = k % 3, k // 3
        save(im.crop((int(c * w), int(r * h), int((c + 1) * w), int((r + 1) * h))), n, 440)
st = Image.open(S + 'stage.png').convert('RGB'); print(st.size)
st.resize((1600, round(st.height * 1600 / st.width)), Image.LANCZOS).save(D + 'stage.webp', quality=86, method=6)
