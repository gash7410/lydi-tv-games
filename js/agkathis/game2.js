(()=>{const H=941,$=i=>document.getElementById(i),cv=$('c'),x=cv.getContext('2d'),I={},TAU=6.2832,R=Math.random,cl=(v,a,b)=>Math.max(a,Math.min(b,v));
const SPR='swim0 swim1 throw hurt pig0 pig1 crow0 crow1 boss0 boss1 boss2 boss3 rat0 rat1 fish0 fish1 cage lamp olive thorn plank cushion rock_g rock_l marble_g marble_l cave_g cave_l'.split(' ');
const OLD='w0 w1 idle jump ball snake tort0 tort1'.split(' ');
const load=(n,src)=>I[n]?Promise.resolve():new Promise((ok,no)=>{const i=new Image;i.onload=()=>{I[n]=i;ok()};i.onerror=()=>no(n);i.src=src});
// ποσοστό ύψους πάνω από τη γραμμή που πατάμε (χόρτα κ.λπ.)
const OFF=window.OFF={rock_g:.095,rock_l:.14,marble_g:.01,marble_l:.01,cave_g:.01,cave_l:.01};
let save={u:0,s:[],o:0};try{Object.assign(save,JSON.parse(localStorage.agkathis||'{}'))}catch(e){}const store=()=>{try{localStorage.agkathis=JSON.stringify(save)}catch(e){}};
let state='load',lv=0,si=0,Z,P,B,E=[],shots=[],bad=[],parts=[],chunks=[],hp=3,ol=0,cp=null,t=0,shake=0,fade=0,air=1,clearT=0,paused=false,bossHp=12;
const K={L:0,R:0,J:0,D:0,X:0};let jbuf=0,xbuf=0;
/* ---------- ήχος ---------- */
let ac,mute=false,mg,seq=null;try{mute=localStorage.agkMute==='1'}catch(e){}
function audio(){try{if(!ac){ac=new(window.AudioContext||webkitAudioContext)();mg=ac.createGain();mg.gain.value=mute?0:1;mg.connect(ac.destination)}ac.resume()}catch(e){}}
function tone(f0,f1,d,ty='sine',v=.12,at=0){if(!ac||mute)return;const o=ac.createOscillator(),g=ac.createGain(),n=ac.currentTime+at;o.type=ty;o.frequency.setValueAtTime(f0,n);o.frequency.exponentialRampToValueAtTime(f1,n+d);g.gain.setValueAtTime(.0001,n);g.gain.linearRampToValueAtTime(v,n+.008);g.gain.exponentialRampToValueAtTime(.0005,n+d);o.connect(g).connect(mg);o.start(n);o.stop(n+d+.02)}
let nb;function noise(d,f,v){if(!ac||mute)return;if(!nb){nb=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);const q=nb.getChannelData(0);for(let i=0;i<q.length;i++)q[i]=R()*2-1}const s=ac.createBufferSource(),fl=ac.createBiquadFilter(),g=ac.createGain(),n=ac.currentTime;fl.type='lowpass';fl.frequency.value=f;g.gain.setValueAtTime(v,n);g.gain.exponentialRampToValueAtTime(.001,n+d);s.buffer=nb;s.connect(fl).connect(g).connect(mg);s.start(n,R()*.2,d)}
// πρωτότυπη μουσική: μικρές φράσεις σε δρόμο Χιτζάζ, διαφορετική ανά πίστα
const SC=[0,1,4,5,7,8,10,12,13,16];function music(l,boss){if(seq)clearInterval(seq);let s=l*97+13;const r=()=>(s=(s*16807)%2147483647)/2147483647,root=[146.8,164.8,155.6,130.8,146.8,138.6,164.8][l%7]*(boss?.75:1),bpm=boss?152:[104,112,120,84,100,92,126][l%7];
 const ph=[0,1].map(()=>{let p=4;return Array.from({length:16},(_,i)=>{p=cl(p+Math.round(r()*4-2),0,9);return i%4===0||r()<.62?p:-1})});ph[0][15]=-1;ph[1][14]=0;const bass=[0,0,5,0,1,1,0,0];let i=0,next=ac?ac.currentTime+.15:0;const st=60/bpm/2;
 seq=setInterval(()=>{if(!ac)return;if(paused||document.hidden){next=ac.currentTime+.1;return}while(next<ac.currentTime+.25){const at=Math.max(0,next-ac.currentTime),bar=i/16|0,q=ph[[0,0,1,0][bar%4]][i%16];if(q>=0){const f=root*2*2**(SC[q]/12);tone(f,f*.998,.42,'triangle',.05,at);tone(f*2.003,f*2,.16,'square',.008,at)}
  if(i%4===0){const f=root/2*2**(bass[(i/8|0)%8]/12);tone(f,f,.5,'triangle',.09,at)}if(boss&&i%2===0)tone(90,45,.12,'sine',.12,at);else if(i%8===6)tone(700,300,.05,'triangle',.02,at);next+=st;i++}},80)}
/* ---------- πίστες ---------- */
const tmp=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,w|0);c.height=Math.max(1,h|0);return c};
// Χτίζει πέτρα οποιουδήποτε πλάτους/ύψους από μία ζωγραφιά, χωρίς παραμόρφωση
function slab(im,w,h,face,off){const k=face/im.height,iw=im.width*k,c=tmp(w,h),z=c.getContext('2d');
 if(h>face*.7){const pc=tmp(im.width*.76*k,im.height*.26*k),pz=pc.getContext('2d');const sy=im.height*.36,sh=im.height*.26,dh=sh*k,sx=im.width*.12,sw=im.width*.76,dw=sw*k;for(const fl of[0]){pz.drawImage(im,sx,sy,sw,sh,0,0,dw,dh);pz.globalCompositeOperation='destination-in';const q=pz.createLinearGradient(0,0,0,dh);q.addColorStop(0,'rgba(0,0,0,0)');q.addColorStop(.3,'#000');q.addColorStop(.7,'#000');q.addColorStop(1,'rgba(0,0,0,0)');pz.fillStyle=q;pz.fillRect(0,0,dw,dh)}
  z.drawImage(im,sx,sy,sw,sh,0,face*.4,w,h-face*.4);let r=0;for(let y=face*.4;y<h;y+=dh*.68,r++)for(let X=-((r*173)%dw),q=0;X<w;X+=dw-2,q++){z.save();z.translate(X+((q+r)%2?dw:0),y+(r%2?dh:0));z.scale((q+r)%2?-1:1,r%2?-1:1);z.drawImage(pc,0,0,dw,dh);z.restore()}
  z.globalCompositeOperation='destination-out';for(const s of[0,1])for(let y=face*.4;y<h;y+=22){z.beginPath();z.ellipse(s?w:0,y,5+((y*7.3+w)%9),17,0,0,TAU);z.fill()}z.globalCompositeOperation='source-over'}
 const put=(sx,sw,dx,flip,fl)=>{const p=tmp(sw*k+1,face),q=p.getContext('2d');if(flip){q.translate(sw*k,0);q.scale(-1,1)}q.drawImage(im,sx,0,sw,im.height,0,0,sw*k,face);q.setTransform(1,0,0,1,0,0);if(fl){q.globalCompositeOperation='destination-in';const g=q.createLinearGradient(0,0,fl,0);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'#000');q.fillStyle=g;q.fillRect(0,0,p.width,face)}z.drawImage(p,dx,0)};
 const ov=Math.min(50,w*.2);if(w<=iw*1.02){const hw=w/2;put(0,Math.min(im.width,(hw+ov/2)/k),0,0,0);const sw=Math.min(im.width,(hw+ov/2)/k);put(im.width-sw,sw,w-sw*k,0,ov)}
 else{const a=im.width*.5;put(0,a,0,0,0);let X=a*k-ov,f=0;const m0=im.width*.12,mw=im.width*.76;while(X<w-a*k){put(m0,mw,X,f^=1,ov);X+=mw*k-ov}put(im.width-a,a,w-a*k,0,ov)}
 z.globalCompositeOperation='source-atop';const g=z.createLinearGradient(0,0,0,h);g.addColorStop(0,'rgba(20,10,5,0)');g.addColorStop(Math.min(.9,150/h),'rgba(20,10,8,.12)');g.addColorStop(1,'rgba(16,9,8,.72)');z.fillStyle=g;z.fillRect(0,0,w,h);if(Z.night&&Z.th!=='marble'){z.fillStyle='rgba(12,22,44,.3)';z.fillRect(0,0,w,h)}return c}
function mkScene(){const d=LEVELS[lv].sc[si];Z={...d,sol:d.sol.map(s=>({...s})),led:d.led.map(s=>({...s})),mov:d.mov.filter(m=>m.w).map(m=>({...m}))};const th=Z.th;
 for(const s of Z.sol){const o=OFF[th+'_g'],f=s.w<330?210:240;s.off=f*o;s.im=slab(I[th+'_g'],s.w,Math.min(1040,s.h)+s.off,f,o)}
 for(const s of Z.led){s.off=92*OFF[th+'_l'];s.im=slab(I[th+'_l'],s.w,92,92)}
 E=d.things.map(e=>({...e,x0:e.x,y0:e.y,d:-1,a:0,on:1,s:0,T:R()*6}));for(const e of E)if(e.k==='crack'){e.sol={x:e.x,y:e.y-250,w:170,h:250,crack:e};Z.sol.push(e.sol)}
 if(!Z.boss)bossHp=12;if(Z.boss)B={x:1500,y:250,hp:bossHp,s:'in',T:0,f:-1,inv:0,n:0};else B=null;shots=[];bad=[];parts=[];chunks=[];cp=null;cam=null;spawn()}
function spawn(){const s=Z.sol.find(q=>q.g);P={x:cp?cp.x:150,y:cp?cp.y:s.y,vx:0,vy:0,f:1,g:false,coy:0,inv:1,roll:0,walk:0,spin:0,ang:0,thr:0,on:null,swim:0};P.safe=[P.x,P.y];air=1;fade=1;hud()}
async function go(l,s,intro){document.body.classList.add('playing');state='load';lv=l;si=s;const d=LEVELS[l];if(intro){hp=3;ol=0;card(`<p class="k">Πίστα ${l+1} από 7</p><h2>${d.name}<br><small>και ${d.place[0].toLowerCase()+d.place.slice(1)}</small></h2><p>${d.text}</p>`,'Φορτώνει…',null)}else{$('msg').hidden=true;document.body.classList.add('playing')}
 try{await Promise.all([load(d.sc[s].bg,`art2/${d.sc[s].bg}.webp`),...(s===0?[load(d.sc[1].bg,`art2/${d.sc[1].bg}.webp`)]:[])])}catch(n){return card('<h2>Δεν φόρτωσε η εικόνα</h2><p>Έλεγξε τη σύνδεση και δοκίμασε ξανά.</p>','Ξανά',()=>go(l,s,intro))}
 for(const q in I)if(/^bg/.test(q)&&!d.sc.some(e=>e.bg===q))delete I[q];mkScene();music(l,Z.boss);if(intro)card(null,'Ξεκίνα',()=>{state='play'});else state='play'}
/* ---------- οθόνες ---------- */
function card(h,b,fn,alt){state='card';if(h!=null)$('mt').innerHTML=h;$('mb').textContent=b;$('mb').disabled=!fn;$('mb').onclick=()=>{audio();$('msg').hidden=true;$('mb').blur();fn&&fn()};$('ma').hidden=!alt;if(alt){$('ma').textContent=alt[0];$('ma').onclick=()=>{audio();$('msg').hidden=true;alt[1]()}}$('msg').style.backgroundImage='';$('msg').className='';$('msg').hidden=false;document.body.classList.toggle('playing',true)}
const pic=n=>{$('msg').style.backgroundImage=`linear-gradient(rgba(20,10,6,.05) 30%,rgba(20,10,6,.88) 78%),url(art2/${n}.webp)`;$('msg').style.backgroundPosition={st1:'23% 50%',st2:'16% 50%',st3:'35% 50%'}[n];$('msg').className='pic'};
function title(){if(seq)clearInterval(seq);Z=null;hud();const done=save.s.filter(Boolean).length;card(`<h1>Αγκάθης</h1><p class="sub">Το φαναράκι και τα επτά χελωνάκια</p>${save.u?`<div id="map">${LEVELS.map((l,i)=>`<button data-l="${i}" ${i>save.u?'disabled':''}>${i+1}. ${l.name}${save.s[i]?' ✓':''}</button>`).join('')}</div>`:''}`,save.u&&done<7?'Συνέχεια':'Παίξε',()=>save.u&&done<7?go(Math.min(6,save.u),0,1):story(0),save.u?['Δες την ιστορία',()=>story(0)]:null);pic('st2');document.body.classList.remove('playing');
 document.querySelectorAll('#map button').forEach(b=>b.onclick=()=>{audio();go(+b.dataset.l,0,1)})}
function story(i){const s=[['st1','Μια νύχτα με πανσέληνο, ο Κοράκαρος έκλεψε το χρυσό στεφάνι ελιάς από τον παλιό ναό. Και μαζί του, επτά χελωνάκια που ζούσαν ανάμεσα στις πέτρες.'],['st2','Ο Αγκάθης, ο σκαντζόχοιρος που φυλάει τα μονοπάτια, άναψε το φαναράκι του. «Θα τα φέρω όλα πίσω», είπε. Και ξεκίνησε.']][i];card(`<p>${s[1]}</p>`,'Συνέχεια',()=>i?go(0,0,1):story(1),['Παράλειψη',()=>go(0,0,1)]);pic(s[0])}
function win(){const d=LEVELS[lv];save.s[lv]=1;save.u=Math.max(save.u,Math.min(6,lv+1));save.o+=ol;store();tone(523,523,.2,'triangle',.12);tone(659,659,.2,'triangle',.12,.15);tone(784,784,.4,'triangle',.12,.3);
 if(lv===6){card(`<h2>Όλοι στο σπίτι</h2><p>Ο Κοράκαρος πέταξε μακριά και άφησε πίσω του το χρυσό στεφάνι. Τα επτά χελωνάκια γύρισαν στις πέτρες τους, και ο Αγκάθης έσβησε το φαναράκι του. Είχε ξημερώσει.</p><p class="k">Χρυσές ελιές: ${save.o}</p>`,'Τέλος',()=>(__tvgame.end||title)());pic('st3')}
 else card(`<p class="k">${save.s.filter(Boolean).length} από 7 χελωνάκια</p><h2>${'Μελίνα Ρίγανη Ελπίδα'.includes(d.saved)?'Η':'Το'} ${d.saved} είναι ελεύθερ${'Μελίνα Ρίγανη Ελπίδα'.includes(d.saved)?'η':'ο'}!</h2><p>Χρυσές ελιές: ${ol}</p><p>Επόμενη στάση: ${LEVELS[lv+1].name}</p>`,'Επόμενη πίστα',()=>go(lv+1,0,1),['Χάρτης',title])}
function hud(){document.querySelectorAll('#lives svg').forEach((e,i)=>e.classList.toggle('off',i>=hp));$('lives').setAttribute('aria-label','Ζωές: '+hp);$('n').textContent=ol;$('air').hidden=!(Z&&Z.water!=null);$('bb').hidden=!(B&&Z);if(B)$('bb').firstElementChild.style.width=Math.max(0,B.hp/12*100)+'%'}
function pause(v){if(v&&state==='play'){paused=true;card('<h2>Παύση</h2>','Συνέχεια',()=>{paused=false;state='play'},['Χάρτης',()=>{paused=false;title()}])}}
/* ---------- παιχνίδι ---------- */
const puff=(X,Y,n,c='214,190,155',sp=60,sz=8)=>{for(let i=0;i<n;i++)parts.push({x:X+(R()-.5)*24,y:Y,vx:(R()-.5)*sp*2,vy:-R()*sp,l:1,sz:sz*(.5+R()),c})};
function hurt(n=1,dir){if(P.inv>0||state!=='play')return;hp-=n;P.inv=1.7;P.roll=0;shake=.25;tone(300,90,.35,'triangle',.2);hud();P.vx=(dir||-P.f)*330;P.vy=-340;P.g=false;if(hp<=0)dead()}
function dead(){state='dead';clearT=1.1;P.vy=-500}
function fell(){hp--;hud();shake=.25;tone(300,60,.5,'triangle',.2);if(hp<=0)return dead();const s=P.safe;P.x=s[0];P.y=s[1];P.vx=P.vy=0;P.inv=2;fade=.8}
function kill(e){e.on=2;e.vy=-420;e.vx=(e.x>P.x?1:-1)*180;ol+=2;hud();tone(420,120,.22,'square',.05);puff(e.x,e.y-30,8,'255,225,170',90,6)}
let rollHint=null;const COARSE=matchMedia('(pointer:coarse)').matches,rollBtn=document.querySelector('#pad [data-k=D]');
function drawHint(){rollBtn.classList.toggle('tip',!!rollHint);if(!rollHint)return;const s=rollHint,T='Πάτα «ΚΥΛΑ»';rollHint=null;x.save();x.font='700 32px "Noto Serif",Georgia,serif';x.textAlign='center';x.lineJoin='round';x.lineWidth=8;x.strokeStyle='rgba(20,10,6,.85)';x.fillStyle='#ffe9b8';const Y=s.y-34+Math.sin(t*4)*4;x.strokeText(T,s.x+85,Y);x.fillText(T,s.x+85,Y);x.restore()}
function smash(e){e.on=0;Z.sol=Z.sol.filter(s=>s!==e.sol);noise(.7,800,.6);shake=.4;for(let i=0;i<5;i++)for(let j=0;j<6;j++){const q=[];for(let k=0;k<7;k++){const a=k/7*TAU,r=17+R()*10;q.push([Math.cos(a)*r,Math.sin(a)*r])}chunks.push({sx:630+i*38,sy:372+j*40,x:e.x+17+i*34,y:e.y-230+j*42,vx:P.f*(80+R()*330),vy:-420*R(),a:0,va:(R()-.5)*9,q,l:1.4,fy:e.y})}for(let i=0;i<4;i++)puff(e.x+i*40,e.y-40,7,'214,190,155',130,26)}
function collideX(ox){const hw=34,ht=70;for(const s of Z.sol){if(P.y>s.y+10&&P.y-ht<s.y+s.h&&P.x+hw>s.x&&P.x-hw<s.x+s.w){if(s.crack&&P.roll>0&&P.f*(s.x+s.w/2-P.x)>0){smash(s.crack);continue}P.x=ox<s.x+s.w/2?s.x-hw:s.x+s.w+hw;P.vx=0}}}
function step(d){t+=d;fade=Math.max(0,fade-d*1.6);shake=Math.max(0,shake-d);
 for(const p of parts){p.l-=d*1.5;p.x+=p.vx*d;p.y+=p.vy*d}if(parts.length)parts=parts.filter(p=>p.l>0);
 for(const c of chunks){c.l-=d;c.vy+=1500*d;c.x+=c.vx*d;c.y+=c.vy*d;c.a+=c.va*d;if(c.y>c.fy-10){c.y=c.fy-10;c.vy*=-.25;c.vx*=.7;c.va*=.6}}if(chunks.length)chunks=chunks.filter(c=>c.l>0);
 if(state==='dead'){clearT-=d;P.vy+=1500*d;P.y+=P.vy*d;if(clearT<=0){hp=3;const c=cp;if(Z.boss){if(B)bossHp=Math.max(2,Math.min(12,B.hp+1));go(lv,si)}else{const k=cp;mkScene();cp=k;spawn();state='play'}}return}
 if(state==='clear'){clearT-=d;P.vx*=.9;if(R()<d*20)puff(P.x+(R()-.5)*300,P.y-150*R(),1,'255,215,120',60,5);for(const e of E)if(e.k==='cage')e.a+=d;if(clearT<=0)win();return}
 if(state!=='play')return;
 P.inv-=d;P.thr-=d;P.coy-=d;jbuf-=d;xbuf-=d;const dir=K.R-K.L,W=Z.water,wet=W!=null&&P.y-35>W;if(dir&&P.roll<=0)P.f=dir;
 for(const m of Z.mov){const nx=m.bx+Math.sin(t*m.sp+m.ph)*m.ax,ny=m.by+Math.sin(t*m.sp+m.ph)*m.ay;m.dx=nx-m.x;m.dy=ny-m.y;m.x=nx;m.y=ny}
 if(P.on&&P.g){P.x+=P.on.dx||0;P.y+=P.on.dy||0}
 if(P.roll>0){P.roll-=d;if(P.g)P.vx+=(P.f*620-P.vx)*d*8}else P.vx+=(dir*(wet?250:330)-P.vx)*Math.min(1,d*(wet?4:P.g?12:6));
 if(jbuf>0){if(wet){jbuf=0;P.g=false;P.vy=P.y-70<W+15?-720:-330;tone(180,320,.14,'sine',.08);puff(P.x,P.y-30,3,'200,240,245',40,5)}else if(P.coy>0){P.vy=-900;P.g=false;P.coy=0;jbuf=0;puff(P.x,P.y,4);tone(260,520,.15,'sine',.1)}}
 if(!wet&&!K.J&&P.vy<-380&&!P.bnc)P.vy+=2800*d;if(P.vy>=0)P.bnc=0;
 if(xbuf>0&&P.thr<=0&&P.roll<=0){xbuf=0;P.thr=.32;shots.push({x:P.x+P.f*50,y:P.y-48,vx:P.f*760+P.vx*.3,vy:wet?0:-130,l:1.1,wet});tone(600,300,.09,'triangle',.08)}
 const ox=P.x,oy=P.y;P.x=cl(P.x+P.vx*d,40,Z.len-40);collideX(ox);
 const wasG=P.g;P.vy+=(wet?480:2200)*d;if(wet)P.vy=cl(P.vy*(1-d*.8),-740,170);P.vy=Math.min(P.vy,1100);P.y+=P.vy*d;P.g=false;const pon=P.on;P.on=null;
 if(P.vy>=0){let best=null;const f=(s,tol)=>{if(P.x+24>s.x&&P.x-24<s.x+s.w&&oy<=s.y+tol&&P.y>=s.y-1&&(!best||s.y<best.y))best=s};for(const s of Z.sol)f(s,12);for(const s of Z.led)f(s,8);for(const s of Z.mov)f(s,14+Math.abs(s.dy)*2);
  if(best){if(P.vy>560)puff(P.x,best.y,5);P.y=best.y;P.vy=0;P.g=true;P.on=best;P.coy=.1;if(best.g&&P.x>best.x+60&&P.x<best.x+best.w-60&&!E.some(e=>e.on===1&&e.k==='thorn'&&Math.abs(e.x-P.x)<150))P.safe=[P.x,P.y]}}
 else for(const s of Z.sol)if(P.x+28>s.x&&P.x-28<s.x+s.w&&oy-70>=s.y+s.h-8&&P.y-70<s.y+s.h){P.y=s.y+s.h+70;P.vy=0}
 if(wet&&W>0&&P.y-70<W&&P.vy<0&&P.vy>-340)P.vy*=.9;if(P.y>1040)return fell();
 if(P.g&&P.roll<=0)P.walk+=Math.abs(P.vx)*d;P.spin+=P.vx*d/40;P.swim=wet;if(P.roll>0&&P.g&&R()<d*30)puff(P.x,P.y,1,'214,190,155',40,10);
 if(W!=null){const b=E.some(e=>e.k==='bub'&&Math.abs(e.x-P.x)<70);if(!wet||P.y-75<W+12)air=Math.min(1,air+d*1.5);else if(b)air=Math.min(1,air+d*.9);else air-=d/22;if(air<=0){air=.4;P.inv=0;hurt()}$('air').firstElementChild.style.width=air*100+'%'}
 for(const s of shots){s.l-=d;if(!s.wet)s.vy+=620*d;s.x+=s.vx*d;s.y+=s.vy*d;if(Z.sol.some(q=>s.x>q.x&&s.x<q.x+q.w&&s.y>q.y&&s.y<q.y+q.h)){s.l=0;puff(s.x,s.y,3,'190,190,90',50,4)}}
 for(const e of E){if(!e.on)continue;if(e.on===2){e.vy+=1800*d;e.x+=e.vx*d;e.y+=e.vy*d;e.a+=7*d;if(e.y>1150)e.on=0;continue}
  const dx=P.x-e.x,dy=P.y-e.y,ad=Math.abs(dx);if(ad>1500)continue;e.T+=d;let hit=0,rx=62,top=60;
  switch(e.k){case'rat':case'snake':{const v=e.k==='rat'?135:40,rg=e.k==='rat'?200:110;e.x+=e.d*v*d;if(e.x<Math.max(e.lo,e.x0-rg))e.d=1;if(e.x>Math.min(e.hi,e.x0+rg))e.d=-1;for(const q of E)if(q.on===1&&(q.k==='thorn'||q.k==='crack')){const c=q.k==='crack'?q.x+85:q.x;if(Math.abs(c-e.x)<140)e.d=e.x<c?-1:1}hit=ad<62&&dy>-52&&dy<64;top=30;break}
  case'pig':if(!e.s&&dx>-950)e.s=1;if(e.s){e.x-=165*d;e.y=e.y0+Math.sin(e.T*2.4)*60;if(dx>1200)e.on=0}hit=ad<66&&Math.abs(dy-35)<62;top=10;break;
  case'crow':if(e.s===0){e.y=e.y0+Math.sin(e.T*2)*18;e.x+=(e.x0-e.x)*d;if(e.T>1.5&&ad<430&&dy>0){e.s=1;e.tx=dx/.75;e.ty=(dy-45)/.75;e.T=0;tone(500,250,.25,'sawtooth',.035)}}else if(e.s===1){e.x+=e.tx*d;e.y+=e.ty*d;e.d=e.tx<0?-1:1;if(e.T>.78){e.s=2;e.T=0}}else{e.y+=(e.y0-e.y)*d*2.2;e.x+=e.d*150*d;if(e.T>1.7){e.s=0;e.T=0}}hit=ad<68&&Math.abs(dy-35)<58;top=10;break;
  case'fish':e.x+=e.d*120*d;e.y=e.y0+Math.sin(e.T*1.7)*30;if(e.x<e.x0-180||Z.sol.some(q=>e.d<0&&e.x-60>q.x&&e.x-60<q.x+q.w&&e.y>q.y&&e.y-30<q.y+q.h))e.d=1;else if(e.x>e.x0+180||Z.sol.some(q=>e.d>0&&e.x+60>q.x&&e.x+60<q.x+q.w&&e.y>q.y&&e.y-30<q.y+q.h))e.d=-1;hit=ad<78&&Math.abs(dy-30)<56;top=-1e9;break;
  case'thorn':if(ad<82&&dy>-30&&dy<8)hurt(1,dx<0?-1:1);continue;
  case'olive':if(ad<58&&Math.abs(dy-38)<66){e.on=0;ol++;if(ol%50===0&&hp<3)hp++;hud();tone(880,1320,.12,'sine',.07);puff(e.x,e.y,4,'255,215,110',60,4)}continue;
  case'leaf':if(ad<60&&Math.abs(dy-30)<70&&hp<3){e.on=0;hp++;hud();tone(520,1040,.3,'sine',.1)}continue;
  case'lamp':if(!e.s&&ad<70&&dy>-200){e.s=1;cp={x:e.x,y:e.y};tone(660,990,.35,'triangle',.1);puff(e.x,e.y-150,12,'255,210,110',70,5)}continue;
  case'cushion':if(ad<70&&P.vy>150&&Math.abs(dy+45)<28){P.vy=-1220;P.bnc=1;P.g=false;P.coy=0;e.s=.25;tone(180,560,.25,'sine',.14)}e.s=Math.max(0,e.s-d);continue;
  case'exit':if(ad<60&&dy>-200){state='load';tone(500,900,.3,'triangle',.1);go(lv,1);return}continue;
  case'cage':if(ad<95&&Math.abs(dy)<150&&!e.s){e.s=1;state='clear';clearT=2;noise(.25,2500,.25);puff(e.x,e.y-50,24,'255,215,120',130,5);tone(520,1040,.3,'sine',.12)}continue;
  default:continue}
  for(const s of shots)if(s.l>0&&Math.abs(s.x-e.x)<58&&Math.abs(s.y-e.y+28)<46){s.l=0;kill(e);hit=0;break}
  if(hit&&e.on===1){if(P.roll>0)kill(e);else if(e.k!=='snake'&&!wet&&P.vy>180&&dy<top-(e.k==='rat'?46:0)&&oy<e.y-8){kill(e);P.vy=-620;P.bnc=1}else hurt(1,dx<0?-1:1)}}
 for(const b of bad){b.vy+=500*d;b.x+=b.vx*d;b.y+=b.vy*d;b.a+=6*d;if(b.y>740){b.l=0;puff(b.x,735,4,'90,80,90',50,6)}if(Math.abs(b.x-P.x)<44&&Math.abs(b.y-P.y+35)<44){b.l=0;hurt(1,b.x>P.x?-1:1)}}bad=bad.filter(b=>b.l>0);
 if(B)boss(d);shots=shots.filter(s=>s.l>0)}
function boss(d){B.T+=d;B.inv-=d;const G=730,rage=B.hp<=6,dx=P.x-B.x;const to=(X,Y,k)=>{B.x+=(X-B.x)*d*k;B.y+=(Y-B.y)*d*k};
 if(B.s==='in'){to(1350,300,1.6);if(B.T>1.6){B.s='fly';B.T=0;tone(320,140,.7,'sawtooth',.07)}}
 else if(B.s==='fly'){B.f=dx<0?-1:1;to(P.x-B.f*-Math.sin(B.T*1.3)*330,270+Math.sin(B.T*4)*30,1.5);B.n+=d;if(B.n>(rage?.75:1.15)){B.n=0;for(let i=0;i<(rage?2:1);i++)bad.push({x:B.x,y:B.y,vx:cl(dx*.6,-280,280)+(i?160*B.f:0),vy:40,a:0,l:1})}if(B.T>(rage?3.2:4.2)){B.s='aim';B.T=0;tone(700,300,.5,'sawtooth',.07)}}
 else if(B.s==='aim'){B.f=dx<0?-1:1;to(P.x-B.f*420,330,3);if(B.T>.75){B.s='dive';B.T=0;const T=rage?.62:.75;B.vx=(P.x-B.x)/T;B.vy=(G-90-B.y)/T}}
 else if(B.s==='dive'){B.x+=B.vx*d;B.y+=B.vy*d;if(B.y>=G-95){B.y=G-95;B.s='land';B.T=0;shake=.35;noise(.4,500,.5);puff(B.x,G,14,'214,190,155',150,18)}}
 else if(B.s==='land'){if(B.T>(rage?1.8:2.3)){B.s='fly';B.T=0;B.n=0}}
 else if(B.s==='out'){B.x+=420*d;B.y-=260*d;if(B.T>1.6){B=null;hud();E.push({k:'cage',x:950,y:G,x0:950,y0:G,on:1,s:0,a:0,T:0,lo:0,hi:0,drop:1});tone(520,1040,.4)}return}
 B.x=cl(B.x,120,1780);const near=Math.abs(P.x-B.x)<125&&Math.abs(P.y-35-B.y)<105;const h=n=>{B.hp-=n;B.inv=.45;hud();tone(240,110,.2,'square',.09);puff(B.x,B.y,8,'50,45,60',120,7);if(B.hp<=0){bossHp=12;B.s='out';B.T=0;B.f=1;bad=[];shake=.5;tone(500,80,1,'sawtooth',.1)}};
 for(const s of shots)if(s.l>0&&Math.abs(s.x-B.x)<120&&Math.abs(s.y-B.y)<95){s.l=0;if(B.inv<=0)h(1);if(B.s==='out')return}
 if(near&&B.s!=='in'){if(P.roll>0&&B.s==='land'){if(B.inv<=0){h(2);P.roll=0;P.vx=-P.f*420;P.vy=-420;P.inv=Math.max(P.inv,.7)}}else hurt(1,P.x<B.x?-1:1)}}
/* ---------- ζωγραφική ---------- */
const glow=(X,Y,r,a,c='255,190,90')=>{const g=x.createRadialGradient(X,Y,0,X,Y,r);g.addColorStop(0,`rgba(${c},${a})`);g.addColorStop(1,`rgba(${c},0)`);x.fillStyle=g;x.fillRect(X-r,Y-r,2*r,2*r)};
const add=f=>{x.globalCompositeOperation='lighter';f();x.globalCompositeOperation='source-over'};
const shadow=(X,Y,r)=>{x.save();x.translate(X,Y+3);x.scale(1,.12);const g=x.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,'rgba(20,10,6,.6)');g.addColorStop(1,'rgba(20,10,6,0)');x.fillStyle=g;x.fillRect(-r,-r,2*r,2*r);x.restore()};
// w=πλάτος στον κόσμο, ay: 1=πατάει κάτω, .5=κέντρο
const spr=(n,X,Y,w,f=1,a=0,ay=1,sy=1)=>{const im=I[n],s=w/im.width;x.save();x.translate(X,Y);x.rotate(a);x.scale(f*s,s*sy);x.drawImage(im,-im.width/2,-im.height*ay);x.restore()};
let cam=null;const LEAF=new Path2D('M4 36C3 15 14 4 37 3 37 25 26 36 8 32Z');
function draw(d){const D=Math.min(devicePixelRatio||1,__tvgame.res/innerHeight),vw=innerWidth,vh=innerHeight;if(cv.width!==(vw*D|0)||cv.height!==(vh*D|0)){cv.width=vw*D;cv.height=vh*D}x.setTransform(1,0,0,1,0,0);x.fillStyle='#140c09';x.fillRect(0,0,cv.width,cv.height);if(!Z||!P)return;
 const sc=Math.min(Math.max(vh/H,.6),vw/720),vis=vw/sc,sh=Math.min(vh/sc,H),tx=cl(P.x+P.f*vis*.1-vis/2,0,Math.max(0,Z.len-vis)),ty=cl(P.y-sh*.62,0,H-sh);if(!cam)cam=[tx,ty];cam[0]+=(tx-cam[0])*Math.min(1,d*5);cam[1]+=(ty-cam[1])*Math.min(1,d*5);const q=shake*16,cx=cam[0]+(R()-.5)*q,cy=cam[1]+(R()-.5)*q;
 x.save();x.beginPath();x.rect(0,0,cv.width,sh*sc*D+1);x.clip();x.setTransform(D*sc,0,0,D*sc,0,0);x.imageSmoothingQuality='high';
 const bg=I[Z.bg];if(bg){const bh=Math.max(H*1.12,(vis+260)*bg.height/bg.width),bw=bh*bg.width/bg.height,m=Math.max(1,Z.len-vis);x.drawImage(bg,-(bw-vis)*cl(cx/m,0,1),Z.water>0?Z.water-cy-.339*bh:-(bh-H)*.45-cy*.4,bw,bh)}
 x.fillStyle=Z.night?'rgba(10,13,24,.22)':'rgba(24,18,16,.18)';x.fillRect(0,0,vis,sh);let g=x.createLinearGradient(0,H*.45-cy,0,H-cy);g.addColorStop(0,'rgba(16,10,10,0)');g.addColorStop(1,'rgba(16,10,10,.62)');x.fillStyle=g;x.fillRect(0,0,vis,sh);
 x.translate(-cx,-cy);const V=(X,w)=>X+w>cx-60&&X<cx+vis+60;
 add(()=>{for(let i=0;i<24;i++){const u=cx+((i*197.3+t*(8+i%5*3)-cx*.6)%vis+vis)%vis,v=(i*131.7%760)+50+Math.sin(t*.6+i)*22;x.fillStyle=`rgba(${Z.water!=null?'170,240,240':'255,220,150'},${.2+.18*Math.sin(t*1.3+i*2)})`;x.beginPath();x.arc(u,v,1.4+i%3*.6,0,TAU);x.fill()}});
 for(const s of Z.sol){if(!V(s.x,s.w))continue;if(s.crack){x.save();x.beginPath();const X=s.x-6,Y=s.y;x.moveTo(X+14,Y+3);x.lineTo(X+80,Y-4);x.lineTo(X+168,Y+5);x.lineTo(X+182,Y+22);x.lineTo(X+177,Y+130);x.lineTo(X+183,Y+236);x.lineTo(X+172,Y+254);x.lineTo(X+8,Y+254);x.lineTo(X,Y+232);x.lineTo(X+6,Y+110);x.lineTo(X+1,Y+18);x.closePath();x.clip();x.drawImage(I.plate,628,360,196,250,X-3,Y-5,190,262);x.restore();if(state==='play'&&Math.abs(s.x+85-P.x)<620)rollHint=s}
  else if(s.roof){x.save();x.translate(s.x,s.y+s.h+s.off);x.scale(1,-1);x.drawImage(s.im,0,0);x.restore()}else x.drawImage(s.im,s.x,s.y-s.off)}
 for(const s of Z.led)if(V(s.x,s.w))x.drawImage(s.im,s.x,s.y-s.off);
 for(const m of Z.mov)if(V(m.x,m.w)){const im=I.plank,h=m.w*im.height/im.width;x.drawImage(im,m.x-6,m.y-h*.14,m.w+12,h)}
 for(const e of E){if(!e.on||!V(e.x-120,240))continue;const f=e.d<0?1:-1,fl=Math.sin(e.T*13)>0,a=e.on===2?e.a:0;if(/rat|snake|pig|crow|fish/.test(e.k))add(()=>glow(e.x,e.y-(e.k==='rat'||e.k==='snake'?28:0),105,.2,Z.night?'150,170,230':'255,225,180'));switch(e.k){
  case'rat':shadow(e.x,e.y,60);spr(Math.sin(e.T*15)>0?'rat0':'rat1',e.x,e.y+4,155,f,a);break;
  case'snake':{shadow(e.x,e.y,65);const im=I.snake,k=.46;x.save();x.translate(e.x,e.y+5);x.rotate(a);x.scale(f*k,k*(1+.02*Math.sin(t*3)));x.drawImage(im,-im.width/2,-187);x.restore();break}
  case'pig':spr(fl?'pig0':'pig1',e.x,e.y,120,1,a,.5);break;
  case'crow':spr(e.s===1?'crow0':fl?'crow0':'crow1',e.x,e.y,165,f,a+(e.s===1?-f*.3:0),.5);break;
  case'fish':spr(Math.sin(e.T*8)>0?'fish0':'fish1',e.x,e.y,150,f,a,.5);break;
  case'thorn':spr('thorn',e.x,e.y+12,190);break;
  case'olive':{const Y=e.y+Math.sin(t*3+e.x)*5;add(()=>glow(e.x,Y,42,.3,'255,205,90'));spr('olive',e.x,Y,42,1,0,.5);break}
  case'leaf':x.save();x.translate(e.x-24,e.y-24+Math.sin(t*3)*5);x.scale(1.25,1.25);x.fillStyle='#8bc34f';x.strokeStyle='#e4f3b8';x.lineWidth=2;x.shadowColor='#d8ff9a';x.shadowBlur=18;x.fill(LEAF);x.stroke(LEAF);x.restore();break;
  case'lamp':{const im=I.lamp,w=175*im.width/im.height;spr('lamp',e.x,e.y+4,w);if(e.s)add(()=>{glow(e.x,e.y-140,130,.5);glow(e.x,e.y-140,40,.7,'255,230,160')});break}
  case'exit':{const im=I.lamp,w=200*im.width/im.height;add(()=>glow(e.x+30,e.y-100,170+8*Math.sin(t*3),.4));spr('lamp',e.x,e.y+4,w);add(()=>glow(e.x,e.y-160,120,.6));x.fillStyle='#ffe9b8';x.strokeStyle='rgba(30,14,6,.8)';x.lineWidth=5;x.beginPath();const X=e.x+48+Math.sin(t*4)*8,Y=e.y-85;x.moveTo(X,Y-9);x.lineTo(X+36,Y-9);x.lineTo(X+36,Y-24);x.lineTo(X+68,Y);x.lineTo(X+36,Y+24);x.lineTo(X+36,Y+9);x.lineTo(X,Y+9);x.closePath();x.stroke();x.fill();break}
  case'cushion':spr('cushion',e.x,e.y+6,145,1,0,1,e.s>0?.65:1);break;
  case'bub':x.strokeStyle='rgba(210,250,250,.75)';x.lineWidth=2;for(let i=0;i<14;i++){const u=(t*.22+i/14)%1;x.beginPath();x.arc(e.x+Math.sin(i*4+t*2)*26,e.y-u*(e.y-60),4+i%4*3,0,TAU);x.stroke()}break;
  case'cage':add(()=>glow(e.x,e.y-65,150,.35+.08*Math.sin(t*3),'255,205,100'));if(e.s){const k=e.a;spr('tort1',e.x,e.y+2-Math.abs(Math.sin(k*8))*26,130,f)}else{shadow(e.x,e.y,85);spr('cage',e.x,e.y+4,135)}}}
 if(B){const f=B.f<0?1:-1,n=B.s==='land'?'boss0':B.s==='dive'?'boss3':Math.sin(B.T*9)>0?'boss1':'boss2';if(B.s==='land')shadow(B.x,730,150);if(B.inv<=0||Math.sin(t*50)>0)spr(n,B.x,B.s==='land'?738:B.y,B.s==='land'?300:360,f,0,B.s==='land'?1:.5)}
 for(const b of bad){x.save();x.translate(b.x,b.y);x.rotate(b.a);x.fillStyle='#19171f';x.strokeStyle='#8d86a0';x.lineWidth=2;x.beginPath();x.ellipse(0,0,30,9,0,0,TAU);x.fill();x.stroke();x.beginPath();x.moveTo(-40,0);x.lineTo(28,0);x.stroke();x.restore()}
 for(const s of shots)spr('olive',s.x,s.y,30,1,t*14,.5);
 for(const c of chunks){x.save();x.globalAlpha=Math.min(1,c.l*2);x.translate(c.x,c.y);x.rotate(c.a);x.beginPath();c.q.forEach((p,i)=>x[i?'lineTo':'moveTo'](p[0],p[1]));x.closePath();x.clip();x.drawImage(I.plate,c.sx-28,c.sy-28,56,56,-28,-28,56,56);x.restore()}
 hero();drawHint();for(const p of parts){x.fillStyle=`rgba(${p.c},${Math.max(0,p.l)*(p.sz>12?.35:.65)})`;x.beginPath();x.arc(p.x,p.y,p.sz*(1.6-p.l*.6),0,TAU);x.fill()}
 if(Z.water!=null){const w=Math.max(Z.water,cy-5);x.fillStyle='rgba(20,120,130,.2)';x.fillRect(cx,w,vis,H-w+60);if(Z.water>0){x.strokeStyle='rgba(215,255,250,.75)';x.lineWidth=3;x.beginPath();for(let i=0;i<=vis+20;i+=20)x[i?'lineTo':'moveTo'](cx+i,Z.water+Math.sin((cx+i)*.02+t*2)*5);x.stroke()}}
 if(fade>0){x.setTransform(1,0,0,1,0,0);x.fillStyle=`rgba(16,9,6,${Math.min(1,fade)})`;x.fillRect(0,0,cv.width,cv.height)}x.restore()}
function hero(){if(P.inv>0&&state==='play'&&Math.sin(t*38)<-.3)return;const Y=P.y+4,m=Math.abs(P.vx)>30,k=.6;if(P.g)shadow(P.x,P.y,P.roll>0?55:85);
 if(P.roll>0){x.save();x.translate(P.x,Y-42);x.rotate(P.spin);x.drawImage(I.ball,-50,-50,100,100);x.restore();return}
 let a=P.g?0:cl(P.vy/2600,-.3,.3)*P.f;if(state==='dead'||P.inv>1.35&&P.inv<1.7&&!P.g)spr('hurt',P.x,Y,142,P.f);
 else if(P.swim&&!P.g){a=cl(P.vy/900,-.4,.3)*P.f;spr(Math.sin(t*(m?9:4))>0?'swim0':'swim1',P.x,Y-42,170,P.f,a,.5)}
 else if(P.thr>.08)spr('throw',P.x,Y,166,P.f);
 else{const c=['w0','idle','w1','idle'][Math.floor(P.walk/27)%4],im=I[!P.g?'jump':m?c:'idle'],b=P.g&&m?Math.abs(Math.sin(P.walk/27*1.57))*2.5:Math.sin(t*2)*.5;x.save();x.translate(P.x,Y-b);x.rotate(a);x.scale(P.f*k,k);x.drawImage(im,-im.width/2,-205);x.restore()}
 add(()=>glow(P.x-P.f*72,Y-66,Z.night||Z.th==='cave'?210:55,(Z.night?.34:.3)+.04*Math.sin(t*11)))}
/* ---------- χειρισμός ---------- */
const press=(k,v)=>{if(v&&!K[k]&&state==='play'){if(k==='J')jbuf=.13;if(k==='X')xbuf=.15;if(k==='D'&&P.roll<=0&&P.g&&!P.swim){P.roll=.62;tone(140,240,.2,'triangle')}}K[k]=v?1:0};
const map={ArrowLeft:'L',KeyA:'L',ArrowRight:'R',KeyD:'R',Space:'J',ArrowUp:'J',KeyW:'J',ArrowDown:'D',KeyS:'D',KeyX:'X',KeyF:'X',ControlLeft:'X',Enter:'X'};
addEventListener('keydown',e=>{if(state!=='play')return;if(e.code==='Escape'||e.code==='KeyP')return pause(1);const k=map[e.code];if(k){e.preventDefault();press(k,1);if(!e.repeat)setTimeout(()=>$('keys').classList.add('off'),7000)}});addEventListener('keyup',e=>{const k=map[e.code];if(k)press(k,0)});
document.querySelectorAll('#pad button').forEach(b=>{const k=b.dataset.k,u=()=>{b.classList.remove('on');press(k,0)};b.onpointerdown=e=>{e.preventDefault();try{b.setPointerCapture(e.pointerId)}catch(_){}b.classList.add('on');press(k,1)};b.onpointerup=b.onpointercancel=b.onlostpointercapture=u});
addEventListener('blur',()=>{for(const k in K)K[k]=0});document.addEventListener('visibilitychange',()=>document.hidden&&pause(1));addEventListener('contextmenu',e=>e.preventDefault());
$('ps').onclick=()=>{$('ps').blur();pause(1)};const mu=()=>{$('mu').textContent=mute?'Ήχος: όχι':'Ήχος: ναι'};mu();$('mu').onclick=()=>{mute=!mute;try{localStorage.agkMute=mute?'1':'0'}catch(e){}audio();if(mg)mg.gain.value=mute?0:1;mu();$('mu').blur()};
let last=0,acc=0;function loop(n){const d=Math.min(.1,(n-last)/1000||0);last=n;acc+=d;while(acc>1/120){if(!window.__hold)step(1/120);acc-=1/120}draw(d);requestAnimationFrame(loop)}
Promise.all([...SPR.map(n=>load(n,`art2/${n}.webp`)),...OLD.map(n=>load(n,`art/${n}.webp`)),load('plate','art/plate.webp')]).then(()=>{title();requestAnimationFrame(loop)}).catch(n=>{$('mt').textContent='Δεν φόρτωσε: '+n+'. Κάνε ανανέωση.'});
window.__g={K,press,step,draw,go,title,win,get Z(){return Z},get P(){return P},get E(){return E},get B(){return B},get bad(){return bad},get s(){return{state,lv,si,hp,ol,air,x:P&&P.x|0,y:P&&P.y|0}},play(){state='play';$('msg').hidden=true},set hp(v){hp=v}}})();
