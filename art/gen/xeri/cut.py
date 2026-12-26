# Κόβει τις εικόνες της Ξερής σε webp για το παιχνίδι
from PIL import Image
import numpy as np
S='/data/projects/tv-game/art/gen/xeri/'; O='/data/projects/tv-game/img/xeri/'
t=Image.open(S+'table.png').convert('RGB'); t.resize((1600,900),Image.LANCZOS).save(O+'table.webp',quality=80,method=6)
w,h=t.size; t.crop((int(w*.16),int(h*.12),int(w*.80),int(h*.88))).resize((960,540),Image.LANCZOS).save(O+'felt.webp',quality=72,method=6)
b=Image.open(S+'back.png').convert('RGB'); w,h=b.size
r=.7; nw=min(w,int(h*r)); nh=int(nw/r); print('back',w,h); b.crop(((w-nw)//2,(h-nh)//2,(w-nw)//2+nw,(h-nh)//2+nh)).resize((350,500),Image.LANCZOS).save(O+'back.webp',quality=82,method=6)
A=.57/.425
for n,k in (('kings','K'),('queens','Q'),('jacks','J')):
    im=Image.open(S+n+'.png').convert('RGB'); a=np.asarray(im).astype(int); W,H=im.size
    ink=(a.min(2)<200); cols=ink.sum(0)>3
    # τέσσερις φιγούρες: βρίσκω τα μεγαλύτερα κενά ανάμεσα
    xs=np.where(cols)[0]; gaps=[(xs[i+1]-xs[i],xs[i],xs[i+1]) for i in range(len(xs)-1) if xs[i+1]-xs[i]>2]
    gaps=sorted(sorted(gaps,reverse=True)[:3],key=lambda g:g[1]); ed=[xs[0]]+[v for g in gaps for v in g[1:]]+[xs[-1]]
    print(n,W,H,gaps)
    for i,s in enumerate('SHDC'):
        x0,x1=int(ed[2*i]),int(ed[2*i+1])+1
        rows=np.where(ink[:,x0:x1].sum(1)>2)[0]; y0=int(rows[0])
        w=x1-x0; hh=int(w/(.57*.7/.425)); m=int(w*.03)
        c=im.crop((x0,y0-m,x1,y0-m+hh)); c.resize((320,round(320*hh/w)),Image.LANCZOS).save(O+k+s+'.webp',quality=84,method=6)
