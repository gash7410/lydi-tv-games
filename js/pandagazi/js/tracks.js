// Πίστες: περιγραφή με «εντολές» και μετατροπή σε δρόμο. Χωρίς DOM/three, τρέχει και στο Node για τις δοκιμές.
// Τμήματα: s80 = ευθεία 80 m · l60:40 = αριστερή στροφή 60° ακτίνας 40 · ^4 ανεβαίνει, v4 κατεβαίνει · w5 μισό πλάτος
// Στοιχεία (στο τελευταίο τμήμα, @0..1 = πού, +2/-3 = πλάι):
//  J ράμπα · K μεγάλη ράμπα · G14 σπασμένη γέφυρα με κενό 14 m · H σαμάρι · T τούρμπο
//  B μπαμπού ευθεία · S μπαμπού σλάλομ · C κιβώτια · N κώνος · D βαρέλι · Y λάστιχα · X βράχος
//  M λάσπη · I πάγος · W νερά · L λάβα · V φύλλα · Z ζώο που περνά · O μπάλα που κυλά · F φωτιά
export const WORLDS = [
  { id:'beach',   name:'Παραλία',         sub:'Ήλιος, άμμος, χταπόδια' },
  { id:'village', name:'Χωριό',           sub:'Πρόβατα χωρίς δίπλωμα' },
  { id:'jungle',  name:'Ζούγκλα Μπαμπού', sub:'Εδώ μένει η θεία' },
  { id:'snow',    name:'Χιονισμένο Βουνό',sub:'Κρατήσου. Δεν κρατιέται.' },
  { id:'lava',    name:'Ηφαίστειο',       sub:'Καυτό κάθισμα' },
];
export const TRACKS = [
  // ---------- ΠΑΡΑΛΙΑ
  { w:0, name:'Πρώτη Βουτιά', tip:'Πάτα γκάζι και στρίψε. Μάζεψε μπαμπού!',
    d:`s90 B@.7 r50:70 B@.5 s70^2 J@.6 l60:60 B@.5 s80v2 T@.3 B@.7 l35:80 N-3@.3 N3@.6 s70 S r70:55 B s90 J@.45 T@.9 l40:70 s70 B@.4` },
  { w:0, name:'Ομπρέλες και Χταπόδια', tip:'Κράτα το ΝΤΡΙΦΤ στη στροφή, άφησέ το για τούρμπο.',
    d:`s80 C-3@.7 l80:45 B@.5 s60 T@.5 r95:42 B@.5 s70^3 W0@.5 H@.8 l70:48 s90v3 J-3@.4 B+3@.4 Z@.85 r60:60 S l50:55 s80 K@.5 r70:45 B s60 O@.5 l30:80 s60 T@.2` },
  { w:0, name:'Η Προβλήτα', tip:'Η γέφυρα έσπασε. Πάρε φόρα, μη φρενάρεις!',
    d:`s90 T@.5 B@.75 l45:60 s110 G12@.55 r80:45 B s70^3 C0@.5 r40:70 D-2@.6 s60 J@.5 l100:42 B s90v3 G14@.55 l40:65 S r75:45 Z@.5 s80 T@.2 K@.6 l50:60 s60 B` },
  { w:0, name:'Ο Γύρος του Μύλου', tip:'Στον αέρα πάτα ΤΟΥΜΠΑ. Αν προλάβεις, παίρνεις τούρμπο.',
    d:`s80^2 H@.7 r110:40 B s60^3 K@.6 l70:45 N-2@.3 N2@.5 N-2@.7 s90v5 T@.2 J@.6 l90:40 B s70 O@.5 W-2@.8 r80:42 s100 T@.15 G16@.6 r60:55 S l120:38 B s70 C-3@.4 C3@.4 J0@.8 r50:60 s70 T@.3` },
  // ---------- ΧΩΡΙΟ
  { w:1, name:'Το Πρωινό του Γαϊδάρου', tip:'Τα ζώα έχουν προτεραιότητα. Πάντα.',
    d:`s80^2 B@.6 l60:50 Z@.6 s70^3 H@.6 r90:42 B s60 C0@.5 l50:55 s90v3 T@.2 J@.6 r40:70 Z@.5 s60v2 W2@.5 l100:40 B s80 K@.5 r75:45 S s70 D-2@.3 D3@.6 l40:70 s60 T@.3` },
  { w:1, name:'Καλντερίμι', tip:'Στενό και στριφτό. Ντριφτ, ντριφτ, ντριφτ!',
    d:`s70 w6 T@.6 r100:34 B s40^2 l110:34 B s50^2 J@.5 r80:36 N2@.4 s60 Z@.5 l90:36 B s70v4 H@.4 T@.8 r120:34 B s50 M-2@.5 l60:45 s80 K@.5 l70:38 S r90:36 s60 C-2@.5 r40:60 s60 T@.2` },
  { w:1, name:'Μπάλες από Σανό', tip:'Οι μπάλες κυλούν προς τα κάτω. Κι εσύ.',
    d:`s80^4 T@.6 l50:55 O@.5 s100v4 O@.4 J@.75 r90:42 B s70 O@.5 r50:55 M2@.4 s90^3 G13@.6 l110:40 B s60 O@.4 Z@.9 l40:60 s80v3 K@.45 O@.95 r100:40 S s60 T@.4 l60:50 C0@.5 s70 O@.4` },
  { w:1, name:'Η Μεγάλη Κατηφόρα', tip:'Όλο κατηφόρα. Τα φρένα είναι για άλλους.',
    d:`s70 T@.6 r45:70 s90v7 H@.5 l80:45 B s90v7 J@.5 T@.85 r100:42 Z@.5 s60v4 M-3@.4 l70:45 s120v8 T@.1 G17@.55 r60:55 S l95:40 O@.5 s90v7 K@.5 r110:40 B s60 D0@.4 D-3@.6 l60:50 T@.5 s100v5 T@.15 J@.6` },
  // ---------- ΖΟΥΓΚΛΑ
  { w:2, name:'Λάσπη μέχρι τα Αυτιά', tip:'Η λάσπη σε κολλάει. Πέρνα από δίπλα.',
    d:`s80 B@.5 r70:48 M-2@.5 s70^3 T@.3 J@.7 l90:42 B s60 M3@.3 M-3@.7 r50:55 Z@.6 s80v3 H@.4 X0@.85 l110:38 B s90 T@.2 G14@.6 r80:42 S s60 M0@.5 r40:60 D2@.5 s70 K@.5 l60:50 s60 T@.3` },
  { w:2, name:'Μαϊμούδες στο Τιμόνι', tip:'Μια μαϊμού, δύο μαϊμούδες, τρεις μαϊμούδες…',
    d:`s70 w6 Z@.7 l100:36 B s60^3 C-3@.5 C2@.5 r120:36 V0@.5 s80 T@.2 J@.6 Z@.95 l80:40 B s70 X-3@.3 X3@.6 l50:50 s90v3 G15@.6 r110:38 S s50 M2@.5 l90:38 Z@.5 s80^2 K@.5 r60:45 B s70 O@.4 l70:42 s60 T@.2` },
  { w:2, name:'Ο Ναός του Πάντα', tip:'Το άγαλμα σε κοιτάζει. Χαμογέλα.',
    d:`s80^5 T@.6 r90:40 B s60^4 H@.5 l60:50 X2@.5 s90v4 J@.35 J@.8 l100:38 V-2@.4 s70 G14@.55 r130:36 B s60 M-3@.3 M3@.7 l80:42 O@.5 s100v5 T@.1 K@.45 Z@.9 r70:45 S l60:45 D0@.4 s80 T@.2 G16@.6 l50:55 s60 B` },
  { w:2, name:'Μπαμπού Εξπρές', tip:'Γρήγορη πίστα. Κράτα το τούρμπο ζωντανό!',
    d:`s90 T@.2 T@.7 l40:80 B s100 J@.5 T@.85 r60:65 V2@.5 s90^4 K@.5 r50:65 T@.6 s110 G18@.55 l120:42 S s80v4 T@.2 H@.6 X-3@.85 l50:60 M3@.5 r110:42 B s90 O@.3 T@.5 J@.75 r40:70 Z@.6 s80 C0@.4 l80:45 T@.6 s120 T@.1 G19@.6 r40:70 s60` },
  // ---------- ΧΙΟΝΙ
  { w:3, name:'Πρώτο Γλίστρημα', tip:'Στον πάγο στρίψε νωρίς, πριν το χρειαστείς.',
    d:`s80 B@.6 l60:55 I0@.6 s70^3 J@.6 r90:45 B s70 I-2@.5 l50:60 N-3@.3 N3@.6 s90v3 T@.2 K@.6 r70:50 Z@.5 s60 I0@.5 l100:42 S s80 G13@.6 r50:60 X2@.6 s80 H@.4 T@.8 l40:70 s60` },
  { w:3, name:'Κατσίκα σε Χιονόμπαλα', tip:'Αν δεις κέρατα να κυλάνε, στρίψε.',
    d:`s90^3 O@.6 r80:44 B s60 O@.5 l110:40 I0@.4 s80v3 J@.4 O@.85 l40:60 s90 T@.1 G15@.55 r100:42 S s70^3 O@.5 X-3@.8 r50:55 s80v3 K@.45 O@.95 l120:40 B s60 I2@.4 C-3@.7 r80:42 O@.6 s90 T@.2 J@.6 l40:70 s60` },
  { w:3, name:'Σαλέ με Θέα', tip:'Τα σαμάρια σε πετάνε. Εκεί κάνεις τούμπα.',
    d:`s70 w6 H@.6 l90:38 B s60^4 H@.5 r110:36 I0@.5 s70^3 Z@.6 l70:42 s100v5 T@.15 H@.45 H@.8 r60:48 B s70 X0@.3 X-3@.7 r80:38 s90v2 G17@.6 l130:36 S s60 I-2@.3 I2@.7 l50:50 s90 K@.4 O@.85 r120:36 B s70 T@.2 J@.65` },
  { w:3, name:'Η Χιονοστιβάδα', tip:'Μη σταματάς. Κάτι κατεβαίνει.',
    d:`s80v4 T@.4 r60:55 O@.4 s110v8 O@.2 K@.5 O@.9 l100:42 B s80v6 I0@.3 J@.75 r90:42 O@.6 s100v7 T@.1 G18@.55 l70:48 S s70v3 X-3@.3 X2@.6 r120:38 I0@.5 s90v6 H@.3 T@.6 J@.85 l80:44 O@.5 s60 Z@.5 l50:55 B s110v7 T@.1 G17@.5 O@.95 r60:55 s80v3 T@.3` },
  // ---------- ΗΦΑΙΣΤΕΙΟ
  { w:4, name:"Ζεσταίνει ο Τόπος", tip:"Λάβα = καυτό κάθισμα. Μείνε στον δρόμο.",
    d:`s80 L-3@.7 r70:46 B s70^3 J@.5 L3@.9 l100:40 F-2@.5 s80 T@.2 G15@.6 r60:50 X3@.5 s70v3 F0@.5 l80:42 B s90 L-3@.25 L3@.5 K@.75 r110:40 S s60 D0@.5 l70:46 Z@.5 s80 T@.2 J@.65 r40:65 s60` },
  { w:4, name:'Ο Δράκος Φτερνίζεται', tip:'Η φωτιά έχει ρυθμό. Μέτρα και πέρνα.',
    d:`s80 w6 F0@.7 l90:38 B s70^4 F-3@.4 F3@.7 r120:36 L2@.4 s90v4 T@.1 G17@.55 r50:50 Z@.6 s60 F0@.5 l110:38 S s80 X-2@.3 J@.55 F0@.95 l60:45 L-3@.5 s70^2 O@.4 r130:36 B s90 T@.15 K@.45 F2@.85 l80:40 s80 F-2@.3 F2@.6 T@.85` },
  { w:4, name:'Ποτάμια Λάβας', tip:'Τέσσερις σπασμένες γέφυρες. Καμία ασφάλεια.',
    d:`s100 T@.2 G15@.6 l70:46 B s60^3 L0@.5 r90:40 F0@.5 s110 T@.15 G18@.6 r60:48 X-3@.5 s70v3 J@.5 O@.95 l120:38 B s60 L-3@.3 L3@.7 l40:55 s110 T@.15 G18@.6 r110:40 S s80 F-2@.3 F2@.55 H@.8 l80:42 Z@.5 r50:50 s120 T@.15 G20@.55 l60:50 s60 B` },
  { w:4, name:'Τελικός: Ο Λαγός!', tip:'Φτάσε πριν από τον λαγό. Αυτός δεν φρενάρει ποτέ.', boss:true,
    d:`s100 T@.4 J@.75 r80:44 B s80^4 F0@.5 l110:40 L2@.5 s100 T@.15 G17@.55 l50:55 O@.5 s90v4 H@.3 K@.7 r120:38 S s60 F-3@.3 F3@.6 r40:60 X0@.5 s110 T@.1 G19@.55 l90:42 B s80^3 L-3@.2 L3@.45 J@.7 l60:48 Z@.5 r130:36 F0@.5 s90v3 T@.15 K@.45 O@.9 l70:44 S s70 D-2@.3 D2@.6 r60:50 s130 T@.1 G20@.45 T@.85 l40:70 s70 T@.3` },
];

export function rng(a){ return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return((t^t>>>14)>>>0)/4294967296 } }
const clamp=(v,a,b)=>v<a?a:v>b?b:v, ss=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
export const STEP=2;

export function buildTrack(index){
  const T=TRACKS[index], R=rng(1000+index*77), world=WORLDS[T.w].id;
  const segs=[], feats=[]; let s=30, W=7;                       // 30 m πριν από την αφετηρία
  segs.push({s0:0,len:30,k:0,dy:0});
  for(const tok of T.d.trim().split(/\s+/)){
    let m;
    if(m=tok.match(/^w([\d.]+)$/)){ W=+m[1]; continue }
    if(m=tok.match(/^([slr])([\d.]+)(?::([\d.]+))?(?:([\^v])([\d.]+))?$/)){
      let len,k=0; if(m[1]==="s") len=+m[2]*1.2; else { const r=+m[3]; len=+m[2]*Math.PI/180*r; k=(m[1]==='r'?1:-1)/r }
      segs.push({s0:s,len,k,dy:m[4]?(m[4]==='^'?1:-1)*m[5]:0}); s+=len; continue }
    if(m=tok.match(/^([A-Z])([+-]?[\d.]+)?(?:@([\d.]+))?$/)){
      const g=segs[segs.length-1]; feats.push({t:m[1],v:m[2]===undefined?null:+m[2],s:g.s0+g.len*(m[3]===undefined?.5:+m[3])}); continue }
    throw new Error('άγνωστο στοιχείο '+tok+' στην πίστα '+index);
  }
  const finish=s; segs.push({s0:s,len:70,k:0,dy:0}); s+=70;
  const n=Math.floor(s/STEP)+1, total=(n-1)*STEP;
  const K0=new Float32Array(n),Y0=new Float32Array(n);
  { let j=0,y=0,acc=0; for(let i=0;i<n;i++){ const p=i*STEP; while(j<segs.length-1&&p>=segs[j].s0+segs[j].len){acc+=segs[j].dy;j++}
      const g=segs[j]; K0[i]=g.k; Y0[i]=acc+g.dy*(p-g.s0)/g.len } }
  const smooth=(A,r)=>{const o=new Float32Array(n);for(let i=0;i<n;i++){let c=0,w=0;for(let j=-r;j<=r;j++){const q=clamp(i+j,0,n-1),ww=r+1-Math.abs(j);c+=A[q]*ww;w+=ww}o[i]=c/w}return o};
  const kk=smooth(K0,6); let yy=smooth(Y0,9);
  // σαμάρια: φυσικό κομμάτι του δρόμου
  for(const f of feats) if(f.t==='H') for(let i=0;i<n;i++){const u=(i*STEP-f.s)/15; if(Math.abs(u)<1) yy[i]+=1.9*(.5+.5*Math.cos(u*Math.PI))}
  const X=new Float32Array(n),Z=new Float32Array(n),H=new Float32Array(n);
  let x=0,z=0,h=0; for(let i=0;i<n;i++){ X[i]=x;Z[i]=z;H[i]=h; const hm=h-kk[i]*STEP/2; x+=Math.sin(hm)*STEP; z+=Math.cos(hm)*STEP; h-=kk[i]*STEP }
  const ramps=[],gaps=[],zones=[],items=[],obs=[],movers=[],fires=[];
  const lane=()=>(R()<.5?-1:1)*(1.5+R()*(W-4));
  const curveIn=p=>{const c=kk[clamp(Math.round(p/STEP),0,n-1)];return Math.abs(c)<.004?0:Math.sign(c)*Math.min(3.2,W-3)};
  for(const f of feats){ const v=f.v;
    if(f.t==='J'){ const d=v??0; ramps.push({s0:f.s-10,s1:f.s,d,hw:v===null?W*.62:2.7,h:1.7,p:1.5}); arc(f.s,d,6.2,1.7) }
    else if(f.t==='K'){ ramps.push({s0:f.s-15,s1:f.s,d:0,hw:W*.8,h:3.1,p:1.6}); arc(f.s,0,8.5,3.1) }
    else if(f.t==='G'){ const g=v; ramps.push({s0:f.s-g/2-13,s1:f.s-g/2,d:0,hw:W+1,h:1.9,p:1.6,bridge:1}); gaps.push({s0:f.s-g/2,s1:f.s+g/2,r0:f.s-g/2-20,r1:f.s+g/2+16}); arc(f.s-g/2,0,7,1.9) }
    else if(f.t==='T') zones.push({t:'boost',s:f.s,d:v??curveIn(f.s),r:2.1});
    else if('MIWLV'.includes(f.t)){ const t={M:'mud',I:'ice',W:'water',L:'lava',V:'leaves'}[f.t]; zones.push({t,s:f.s,d:v??lane(),r:t==='ice'?5:t==='lava'?2.6:3.3,rot:R()*6}) }
    else if(f.t==='B'){ const d=v??curveIn(f.s); for(let i=-2;i<=2;i++) items.push({s:f.s+i*5,d,y:.9}) }
    else if(f.t==='S') for(let i=-4;i<=4;i++) items.push({s:f.s+i*5.5,d:Math.sin(i*.85)*(W-3),y:.9});
    else if('CNDYX'.includes(f.t)) obs.push({t:{C:'crate',N:'cone',D:'barrel',Y:'tires',X:'rock'}[f.t],s:f.s,d:v??lane()});
    else if(f.t==='Z') movers.push({t:'animal',s:f.s,ph:R()*6,amp:W-1.5,sp:.9+R()*.4,i:Math.floor(R()*3)});
    else if(f.t==='O') movers.push({t:'ball',s:f.s,side:R()<.5?-1:1,r:1.5});
    else if(f.t==='F') fires.push({s:f.s,d:v??0,ph:R()*2.6,r:1.8});
  }
  function arc(s0,d,vy,h){ for(let i=0;i<5;i++){ const t=.12+i*.13; items.push({s:s0+28*t,d,y:h+.9+vy*t-10*t*t,air:1}) } }
  // τίποτα πάνω σε κενό ή κολλημένο σε ράμπα
  const bad=(o,m)=>gaps.some(g=>o.s>g.r0-m&&o.s<g.r1+m)||ramps.some(r=>o.s>r.s0-m&&o.s<r.s1+m);
  const keep=(A,m)=>A.filter(o=>o.s<finish-6&&!bad(o,m));
  const tr={index,def:T,world,W,n,total,start:30,finish,X,Z,H,Y:yy,K:kk,ramps,gaps,zones:zones.filter(o=>!gaps.some(g=>o.s>g.r0&&o.s<g.r1)),
    items:items.filter(o=>o.air||!gaps.some(g=>o.s>g.r0&&o.s<g.r1)),obs:keep(obs,3),movers:keep(movers,2),fires:keep(fires,1)};
  // μπαμπού πάνω σε ράμπα: ακολουθούν το ύψος
  for(const o of tr.items) if(!o.air) o.y+=rampH(tr,o.s,o.d);
  return tr;
}
export function sample(tr,s,o={}){
  const u=clamp(s/STEP,0,tr.n-1.001),i=u|0,f=u-i,L=A=>A[i]+(A[i+1]-A[i])*f;
  o.x=L(tr.X);o.z=L(tr.Z);o.h=L(tr.H);o.y=L(tr.Y);o.k=L(tr.K);o.slope=(tr.Y[i+1]-tr.Y[i])/STEP; return o;
}
export function rampH(tr,s,d){ let h=0; for(const r of tr.ramps) if(s>=r.s0&&s<=r.s1&&Math.abs(d-r.d)<=r.hw) h=Math.max(h,r.h*Math.pow((s-r.s0)/(r.s1-r.s0),r.p)); return h }
export function inGap(tr,s){ for(const g of tr.gaps) if(s>g.s0&&s<g.s1) return g; return null }
export function inRavine(tr,s,m=0){ for(const g of tr.gaps) if(s>g.r0-m&&s<g.r1+m) return g; return null }
export function toWorld(tr,s,d,o={}){ sample(tr,s,o); o.x-=Math.cos(o.h)*d; o.z+=Math.sin(o.h)*d; return o }
export { clamp, ss };
