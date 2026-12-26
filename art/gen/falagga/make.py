# Φτιάχνει για το κινητό: κάτοψη της ζωγραφισμένης πίστας (board.webp) και ένα φύλλο με όλα τα πιόνια (pieces.webp).
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates
R='/data/projects/tv-game/'; A=R+'js/falagga/assets/'
ROWY=[147,193,241,299,361,509,595,706,802,906]; EDGE=[[147,352,1318],[361,282,1398],[509,212,1470],[906,95,1605]]
BR={1:[[413,364],[480,362],[441,456],[384,456]],4:[[806,363],[862,363],[865,506],[804,506]],8:[[1284,374],[1340,372],[1379,463],[1326,466]]}
def edge(v):
    i=0 if v<361 else 1 if v<509 else 2; a,l,r=EDGE[i]; b,L,Q=EDGE[i+1]; t=(v-a)/(b-a); return l+(L-l)*t, r+(Q-r)*t
cw,ch=100,116; W,H=cw*9,ch*9
im=np.asarray(Image.open(A+'plate.webp').convert('RGB')).astype(float)
U=np.zeros((H,W)); V=np.zeros((H,W))
for y in range(H):
    z=(y+.5)/ch; i=min(8,int(z)); v=ROWY[i]+(ROWY[i+1]-ROWY[i])*(z-i); l,r=edge(v)
    U[y]=l+(r-l)*(np.arange(W)+.5)/W; V[y]=v
for c,q in BR.items():
    q=np.array(q,float)
    for y in range(ch):
        for x in range(cw):
            # η γέφυρα πιάνει το μεσαίο 72% του τετραγώνου
            s=((x+.5)/cw-.14)/.72; t=(y+.5)/ch
            if 0<=s<=1:
                p=(q[0]*(1-s)+q[1]*s)*(1-t)+(q[3]*(1-s)+q[2]*s)*t; U[4*ch+y,c*cw+x]=p[0]; V[4*ch+y,c*cw+x]=p[1]
o=np.stack([map_coordinates(im[...,k],[V,U],order=1) for k in range(3)],-1)
Image.fromarray(o.clip(0,255).astype('uint8')).save(R+'img/falagga/board.webp',quality=80)
T=['general','elite','rider','hoplite','engineer','archer','runner','oracle','trap','flag','cloak']; s=150
sh=Image.new('RGBA',(s*11,s*2))
for f in (0,1):
    for i,t in enumerate(T):
        n='trap' if t=='trap' else f'cloak{f}' if t=='cloak' else f"{'as'[1-f]}-{t}"+('' if t=='flag' else '-f')
        g=Image.open(A+n+'.webp').convert('RGBA'); g=g.crop(g.getbbox()); k=min((s-6)/g.width,(s-6)/g.height); g=g.resize((round(g.width*k),round(g.height*k)),Image.LANCZOS)
        sh.alpha_composite(g,(i*s+(s-g.width)//2,f*s+s-3-g.height))
sh.save(R+'img/falagga/pieces.webp',quality=82)
