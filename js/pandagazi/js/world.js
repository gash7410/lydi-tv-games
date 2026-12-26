// Χτίζει τον κόσμο μιας πίστας σε three.js από τα δεδομένα του tracks.js
import * as THREE from '../vendor/three.min.js';
import { sample, rampH, toWorld, rng, clamp, ss, STEP } from './tracks.js';
import { ballPos, animalPos, fireOn } from './sim.js';

export const LOOK = {
  beach:{ fogN:140,fogF:520, sun:0xfff0d0,sunI:2.5,hemi:[0xcfeaff,0xd9b98a,2.0], kerb:['#f4efe2','#2f74c9'], sea:-1.4, seaC:0x1fb6c4, hill:5, rock:0xffffff,
    ball:'haz-beach', animals:['beach-octopus','beach-octopus','beach-octopus'], rocks:'beach-rocks', arrow:0x2f74c9,
    near:[['beach-umbrella',3.6,3],['beach-bougain',2.9,3],['beach-amphora',2.1,2],['beach-octopus',2.4,1],['beach-rocks',2.2,2]],
    mid:[['beach-palm',8.5,5],['beach-house',7.5,3],['beach-olive',6,3],['beach-tower',6.4,1],['beach-church',8.6,1],['beach-boat',4,1]],
    far:[['beach-mill',12,2],['beach-house',8.5,3],['beach-church',10,1],['beach-palm',9.5,4],['beach-olive',7,3]] },
  village:{ fogN:110,fogF:430, sun:0xffdca0,sunI:2.6,hemi:[0xe8e4ff,0x9c8a5a,1.9], kerb:['#efe6d2','#b5553a'], hill:15,
    ball:'haz-hay', animals:['village-goat','village-sheep','village-donkey'], rocks:'beach-rocks',
    near:[['village-well',3.2,1],['village-cart',3,2],['village-laundry',3,2],['village-goat',2.2,1],['village-sheep',2.1,2],['beach-amphora',1.9,1]],
    mid:[['village-house',8.5,3],['village-cypress',9.5,4],['village-oak',7.5,3],['village-orange',5.5,3],['village-tavern',6,2]],
    far:[['village-clock',14,1],['village-house',9.5,4],['village-cypress',11,4],['village-oak',9,4]] },
  jungle:{ fogN:70,fogF:330, sun:0xfff3c8,sunI:2.1,hemi:[0xd8f3d8,0x5a6a35,2.1], kerb:['#e9d9a8','#4c8a3a'], hill:18,
    ball:'haz-boulder', animals:['jungle-frog','jungle-redpanda','jungle-frog'], rocks:'jungle-rocks',
    near:[['jungle-lantern',3.6,2],['jungle-mushroom',2.8,2],['jungle-frog',2,1],['jungle-rocks',2.4,3],['jungle-redpanda',2.4,1]],
    mid:[['jungle-bamboo',9,6],['jungle-banana',5.5,4],['jungle-statue',6,1],['jungle-hut',6.5,2],['jungle-tree',10,3]],
    far:[['jungle-pagoda',16,1],['jungle-bamboo',11,6],['jungle-tree',13,5]] },
  snow:{ fogN:90,fogF:380, sun:0xffd9c8,sunI:2.0,hemi:[0xe6dcff,0xaab8dd,2.2], kerb:['#f6f8ff','#d8433b'], hill:20,
    ball:'snow-goatball', animals:['snow-penguin','snow-snowman','snow-yeti'], rocks:'snow-rocks',
    near:[['snow-snowman',2.6,2],['snow-logs',2.2,2],['snow-ice',2.8,2],['snow-penguin',2,1],['snow-rocks',2.4,2]],
    mid:[['snow-pine',8.5,5],['snow-fir',6.5,5],['snow-chalet',8,3],['snow-yeti',4,1],['snow-lift',7,1]],
    far:[['snow-tower',14,1],['snow-pine',11,6],['snow-fir',8,4],['snow-chalet',9.5,2]] },
  lava:{ fogN:80,fogF:340, sun:0xffb070,sunI:2.3,hemi:[0xffc9a8,0x5a2c28,1.9], kerb:['#e8c890','#3a3034'], hill:22,
    ball:'haz-lava', animals:['lava-dragon','lava-crab','lava-blob'], rocks:'lava-rocks',
    near:[['lava-brazier',2.8,3],['lava-crystal',2.6,2],['lava-crab',2,1],['lava-rocks',2.3,3],['lava-blob',2,1]],
    mid:[['lava-basalt',7,4],['lava-deadtree',7,4],['lava-rock',6,4],['lava-dino',5.5,2],['lava-gate',7.5,1]],
    far:[['lava-volcano',18,2],['lava-basalt',11,4],['lava-rock',10,5],['lava-gate',12,1]] },
};

const tl=new THREE.TextureLoader(), cache=new Map();
export const loads=[]; export let META={};
export async function loadMeta(){ META=await (await fetch('assets/sprites.json')).json() }
export function tex(n,ext='webp',rep=false){ const k=n+'.'+ext+rep; if(cache.has(k)) return cache.get(k);
  let t; const p=new Promise(r=>{ t=tl.load('assets/'+n+'.'+ext,r,undefined,()=>{console.warn('λείπει εικόνα',n);r()}) }); loads.push(p);
  t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=8; if(rep){t.wrapS=t.wrapT=THREE.RepeatWrapping} cache.set(k,t); return t }
export function freeTex(keep){ for(const [k,t] of cache) if(!keep(k)){ t.dispose(); cache.delete(k) } }
const aspect=n=>{const m=META[n];return m?m[0]/m[1]:1};

const quad=new THREE.PlaneGeometry(1,1); quad.translate(0,.5,0);
export function bbMaterial(name,o={}){
  const m=new THREE.MeshBasicMaterial({map:tex(name),alphaTest:.42,side:THREE.DoubleSide,...o}); m.alphaToCoverage=!o.transparent;
  m.onBeforeCompile=s=>{ s.vertexShader=s.vertexShader.replace('#include <project_vertex>',`
    vec4 ip=modelMatrix*(instanceMatrix*vec4(0.,0.,0.,1.)); float sx=instanceMatrix[0][0], sy=instanceMatrix[1][1];
    vec2 dr=normalize(cameraPosition.xz-ip.xz); vec3 wp=ip.xyz+vec3(dr.y,0.,-dr.x)*position.x*sx+vec3(0.,1.,0.)*position.y*sy;
    vec4 mvPosition=viewMatrix*vec4(wp,1.); gl_Position=projectionMatrix*mvPosition;`) };
  m.customProgramCacheKey=()=>'bb'; return m }

function noise2(R){ const P=new Float32Array(4096); for(let i=0;i<4096;i++)P[i]=R(); const g=(x,y)=>P[((x&63)<<6)|(y&63)];
  return (x,y)=>{const i=Math.floor(x),j=Math.floor(y),f=x-i,h=y-j,u=f*f*(3-2*f),v=h*h*(3-2*h);return (g(i,j)*(1-u)+g(i+1,j)*u)*(1-v)+(g(i,j+1)*(1-u)+g(i+1,j+1)*u)*v} }
function canvasTex(w,h,f,rep=true){ const c=document.createElement('canvas'); c.width=w;c.height=h; f(c.getContext('2d'),w,h); const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; if(rep)t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=8; return t }
class Geo{ constructor(){this.p=[];this.u=[];this.i=[]} v(x,y,z,u,v){this.p.push(x,y,z);this.u.push(u,v);return this.p.length/3-1} q(a,b,c,d){this.i.push(a,b,c,a,c,d)}
  build(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.u,2));g.setIndex(this.i);g.computeVertexNormals();return g} }

export class World{
  constructor(tr,scene,renderer){
    this.tr=tr; const L=this.L=LOOK[tr.world], R=this.R=rng(7+tr.index*31), G=this.g=new THREE.Group(); scene.add(G); this.scene=scene; this.ups=[]; this.disp=[];
    this.wood=new THREE.MeshLambertMaterial({map:tex('m-wood','jpg',true),side:THREE.DoubleSide});
    this.sky(renderer); this.lights(); this.terrain(); this.road(); this.ramps(); this.fences(); this.zones(); this.decor(); this.props(); this.arches();
  }
  sky(){
    const {L,g:G,scene}=this, t=tex(this.tr.world+'-sky','jpg'); t.wrapS=THREE.MirroredRepeatWrapping; t.repeat.set(4,1);
    const r=900,h=r*Math.PI/2*940/1672, hz={beach:.243,village:.30,jungle:.27,snow:.27,lava:.27}[this.tr.world]; const c=new THREE.CylinderGeometry(r,r,h,48,1,true); c.translate(0,h*(.5-hz),0);
    const m=new THREE.Mesh(c,new THREE.MeshBasicMaterial({map:t,side:THREE.BackSide,fog:false,depthWrite:false})); m.renderOrder=-10; m.frustumCulled=false; G.add(m); this.skyM=m;
    scene.fog=new THREE.Fog(0xbfe4f2,L.fogN,L.fogF);
    const setC=()=>{ const i=t.image; if(!i) return; const c=document.createElement('canvas'); c.width=32;c.height=94; const x=c.getContext('2d',{willReadFrequently:true}); x.drawImage(i,0,0,32,94);
      const av=(y,n)=>{const d=x.getImageData(0,y,32,n).data;let a=[0,0,0];for(let k=0;k<d.length;k+=4){a[0]+=d[k];a[1]+=d[k+1];a[2]+=d[k+2]}const q=d.length/4;return new THREE.Color().setRGB(a[0]/q/255,a[1]/q/255,a[2]/q/255,THREE.SRGBColorSpace)};
      scene.fog.color.copy(av(Math.round(94*(1-hz))-3,this.tr.world==='beach'?3:7)); scene.background=av(0,3); if(this.under) this.under.material.color.copy(scene.fog.color) };
    this.afterLoad=setC;
  }
  lights(){
    const L=this.L; this.g.add(new THREE.HemisphereLight(L.hemi[0],L.hemi[1],L.hemi[2])); const s=this.sun=new THREE.DirectionalLight(L.sun,L.sunI); s.castShadow=true; s.shadow.mapSize.set(1024,1024); const c=s.shadow.camera; c.left=c.bottom=-5;c.right=c.top=5;c.near=5;c.far=60; s.shadow.bias=-.0015; s.shadow.normalBias=.03; this.g.add(s,s.target);
  }
  // απόσταση από τον δρόμο + ύψος δρόμου εκεί
  near(x,z){ const {X,Z,Y,n}=this.tr; let b=1e12,bi=0,sw=0,sy=0; for(let i=0;i<n;i+=3){const a=X[i]-x,c=Z[i]-z,d=a*a+c*c; if(d<b){b=d;bi=i} const w=1/((d+40)*(d+40)*(d+40)); sw+=w; sy+=w*Y[i]}
    const i0=Math.max(0,bi-3),i1=Math.min(n-1,bi+3); let best=1e12,s=0,y=0; for(let i=i0;i<i1;i++){const ax=X[i],az=Z[i],bx=X[i+1]-ax,bz=Z[i+1]-az,t=clamp(((x-ax)*bx+(z-az)*bz)/(bx*bx+bz*bz),0,1),ex=ax+bx*t-x,ez=az+bz*t-z,d=ex*ex+ez*ez; if(d<best){best=d;s=(i+t)*STEP;y=Y[i]+(Y[i+1]-Y[i])*t;this._i=i}}
    const i=this._i, side=(x-X[i])*-Math.cos(this.tr.H[i])+(z-Z[i])*Math.sin(this.tr.H[i])>0?1:-1; return {dist:Math.sqrt(best),s,y,ys:sy/sw,side} }
  terrain(){
    const {tr,L,g:G}=this,N=this.N||(this.N=noise2(rng(tr.index*13+5))),C=5,M=150,W=tr.W; let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; for(let i=0;i<tr.n;i++){x0=Math.min(x0,tr.X[i]);x1=Math.max(x1,tr.X[i]);z0=Math.min(z0,tr.Z[i]);z1=Math.max(z1,tr.Z[i])}
    x0-=M;z0-=M; const nx=Math.ceil((x1+M-x0)/C)+1,nz=Math.ceil((z1+M-z0)/C)+1; this.T={x0,z0,nx,nz,C}; const Hh=this.Hh=new Float32Array(nx*nz),D=this.D=new Float32Array(nx*nz),S=new Float32Array(nx*nz);
    const seaSide=this.R()<.5?-1:1; this.seaSide=seaSide; const pos=new Float32Array(nx*nz*3),uv=new Float32Array(nx*nz*2),rk=new Float32Array(nx*nz);
    for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){ const x=x0+i*C,z=z0+j*C,q=this.near(x,z),o=j*nx+i,e=q.dist-(W+6);
      let y=q.y-.16; if(e>0){ const t=ss(0,45,e),nn=N(x*.013,z*.013)*.7+N(x*.04+9,z*.04)*.3; let far=q.ys+(nn-.32)*L.hill*2*ss(0,70,e)+ss(40,130,e)*L.hill*.7; if(L.sea!==undefined){ const inSea=q.side===seaSide?1:0; const sea=-4.5; far=inSea?q.ys+(sea-q.ys)*ss(4,24,e+nn*10-4):far } y=y+(far-y)*(L.sea!==undefined&&q.side===seaSide?ss(2,20,e):t) }
      for(const g of tr.gaps) if(q.s>g.r0&&q.s<g.r1&&q.dist<95){ const c=ss(1,9,Math.min(q.s-g.r0,g.r1-q.s))*(1-ss(60,95,q.dist)); y-=c*(13+N(x*.1,z*.1)*4)+0; rk[o]=Math.max(rk[o],c) }
      Hh[o]=y; D[o]=q.dist; S[o]=q.s; pos[o*3]=x;pos[o*3+1]=y;pos[o*3+2]=z; uv[o*2]=x/13;uv[o*2+1]=z/13 }
    const idx=[]; for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){const a=j*nx+i,b=a+1,c=a+nx,d=c+1; if(Math.min(D[a],D[b],D[c],D[d])<M+5) idx.push(a,c,b,b,c,d)}
    const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.BufferAttribute(pos,3)); geo.setAttribute('uv',new THREE.BufferAttribute(uv,2)); geo.setAttribute('rk',new THREE.BufferAttribute(rk,1)); geo.setIndex(idx); geo.computeVertexNormals();
    const rock=tex('m-rock','jpg',true), m=new THREE.MeshLambertMaterial({map:tex(tr.world+'-ground','jpg',true)}); const tint={beach:[.8,.72,.6],village:[.66,.6,.5],jungle:[.42,.5,.3],snow:[.62,.68,.86],lava:[.3,.2,.19]}[tr.world];
    m.onBeforeCompile=s=>{ s.uniforms.rockT={value:rock}; s.vertexShader='attribute float rk; varying float vRk; varying vec3 vWp;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vRk=max(rk,smoothstep(.80,.6,normal.y)); vWp=position;');
      s.fragmentShader='uniform sampler2D rockT; varying float vRk; varying vec3 vWp;\n'+s.fragmentShader.replace('#include <map_fragment>',`vec4 g1=texture2D(map,vMapUv), g2=texture2D(map,vMapUv*.23+.37); vec3 gc=mix(g1.rgb,g2.rgb,.42)*(.86+.28*g2.g);
        vec3 rc=mix(texture2D(rockT,vWp.xy*.09).rgb,texture2D(rockT,vWp.zy*.09+.3).rgb,.5)*vec3(${tint.map(v=>(v*1.25).toFixed(2))}); rc=mix(rc,vec3(dot(rc,vec3(.3,.59,.11)))*vec3(${tr.world==='snow'?'1.0,1.02,1.15':'1.,1.,1.'}),${{snow:'.9',lava:'.65',jungle:'.35'}[tr.world]||'0.'}); diffuseColor.rgb*=mix(gc,rc,smoothstep(.15,.7,vRk));`) };
    const me=new THREE.Mesh(geo,m); me.receiveShadow=true; G.add(me);
    const lava=tr.world==='lava';
    const un=this.under=new THREE.Mesh(new THREE.PlaneGeometry(4000,4000),new THREE.MeshBasicMaterial({color:0x88aabb})); un.rotation.x=-Math.PI/2; un.position.y=Math.min(...tr.Y)-24; G.add(un);
    const wt=this.waterTex=tex(lava?'lava-pool':'m-water','jpg',true);
    const mk=(w,d,col,op=1)=>new THREE.Mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshBasicMaterial({color:col,map:wt,transparent:op<1,opacity:op}));
    if(L.sea!==undefined){ const s=mk(3000,3000,new THREE.Color(1,1,1.2),.9); s.rotation.x=-Math.PI/2; s.position.set((x0+x1)/2,L.sea,(z0+z1)/2); const u=s.geometry.attributes.uv; for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*110,u.getY(i)*110); G.add(s) ; un.position.y=-7; un.material=new THREE.MeshBasicMaterial({color:0x1c9fc0}); this.under=null }
    for(const g of tr.gaps){ const p=toWorld(tr,(g.r0+g.r1)/2,0,{}); const s=mk(180,(g.r1-g.r0)*1.0,new THREE.Color(...({jungle:[1.6,.62,.5],snow:[3,.8,1.5],village:[1,.7,.95],beach:[1,1,1.2]}[tr.world]||[1,1,1]))); s.geometry.rotateX(-Math.PI/2); s.rotation.y=p.h; s.position.set(p.x,p.y-10.5,p.z); const u=s.geometry.attributes.uv; for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*12,u.getY(i)*3.4); G.add(s) }
    this.ups.push((dt,t)=>{ this.waterTex.offset.set(t*.012,Math.sin(t*.4)*.03+t*.01) });
  }
  hAt(x,z){ const {x0,z0,nx,nz,C}=this.T,fx=clamp((x-x0)/C,0,nx-1.01),fz=clamp((z-z0)/C,0,nz-1.01),i=fx|0,j=fz|0,u=fx-i,v=fz-j,H=this.Hh,a=j*nx+i; const h00=H[a],h10=H[a+1],h01=H[a+nx],h11=H[a+nx+1]; return u+v<1?h00+(h10-h00)*u+(h01-h00)*v:h11+(h01-h11)*(1-u)+(h10-h11)*(1-v) }
  strip(geo,s0,s1,d0,d1,cols,yf,uw=10,vl=10,st=2){ const {tr}=this,n=Math.max(1,Math.ceil((s1-s0)/st)); let prev=null; for(let i=0;i<=n;i++){ const s=s0+(s1-s0)*i/n,row=[]; for(let c=0;c<=cols;c++){const d=d0+(d1-d0)*c/cols,p=toWorld(tr,s,d,{}); row.push(geo.v(p.x,p.y+yf(s,d),p.z,d/uw,s/vl))} if(prev)for(let c=0;c<cols;c++)geo.q(prev[c],prev[c+1],row[c+1],row[c]); prev=row } }
  road(){
    const {tr,L,g:G}=this,W=tr.W; const cuts=[0,...tr.gaps.flatMap(g=>[g.r0+3,g.r1-3]),tr.total-1], a=new Geo; const eps=(s,d)=>.03+.07*Math.cos(d/W*1.45);
    for(let i=0;i<cuts.length;i+=2) this.strip(a,cuts[i],cuts[i+1],-W,W,6,eps);
    const rm=new THREE.MeshLambertMaterial({map:tex(tr.world+'-road','jpg',true)});
    rm.onBeforeCompile=s=>{ s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      float rd=abs(vMapUv.x)*10./${W.toFixed(1)}; vec4 r2=texture2D(map,vMapUv*.31+.2); diffuseColor.rgb=mix(diffuseColor.rgb,r2.rgb,.35);
      float tr1=smoothstep(.16,.0,abs(rd-.28)); diffuseColor.rgb*=1.-.17*tr1; diffuseColor.rgb*=1.-.30*smoothstep(.80,1.,rd);`) };
    const m=new THREE.Mesh(a.build(),rm); m.receiveShadow=true; G.add(m);
    // κράσπεδα
    const kt=canvasTex(128,64,(c,w,h)=>{ const im=tex('m-rock','jpg',true).image; c.fillStyle=L.kerb[0];c.fillRect(0,0,64,h);c.fillStyle=L.kerb[1];c.fillRect(64,0,64,h); if(im&&im.complete&&im.width){c.globalCompositeOperation='overlay';c.globalAlpha=.8;c.drawImage(im,0,0,256,256,0,0,w,h);c.globalAlpha=1;c.globalCompositeOperation='source-over'} c.fillStyle='rgba(50,30,20,.55)';c.fillRect(0,0,3,h);c.fillRect(63,0,3,h) });
    const k=new Geo; const kerb=(s0,s1,sg)=>{ const n=Math.ceil((s1-s0)/2),prof=[[W-.05,.02],[W+.02,.25],[W+.5,.27],[W+.62,-.4]]; let pr=null; for(let i=0;i<=n;i++){const s=s0+(s1-s0)*i/n,row=prof.map(([d,y],c)=>{const p=toWorld(tr,s,d*sg,{});return k.v(p.x,p.y+y,p.z,s/4,c/3)}); if(pr)for(let c=0;c<3;c++) sg>0?k.q(pr[c],pr[c+1],row[c+1],row[c]):k.q(row[c],row[c+1],pr[c+1],pr[c]); pr=row} };
    for(let i=0;i<cuts.length;i+=2) for(const sg of[-1,1]) kerb(cuts[i],cuts[i+1],sg);
    const km=new THREE.Mesh(k.build(),new THREE.MeshLambertMaterial({map:kt,side:THREE.DoubleSide})); km.receiveShadow=true; G.add(km);
    // γέφυρες
    const b=new Geo, rail=new Geo, posts=[];
    for(const g of tr.gaps) for(const [s0,s1] of [[g.r0,g.s0],[g.s1,g.r1]]){ const yf=(s,d)=>.09+rampH(tr,Math.min(s,s1-.001),d); this.strip(b,s0,s1,-W-.3,W+.3,4,yf,7,7,1);
      this.strip(b,s0,s1,-W-.3,W+.3,1,(s,d)=>yf(s,d)-.5,7,7,2);
      for(const sg of[-1,1]) this.wall(b,s0,s1,sg*(W+.3),(s,d)=>yf(s,d)-.5,(s,d)=>yf(s,d));
      for(const sg of[-1,1]){ this.beam(rail,s0,s1,sg*(W+.1),(s,d)=>yf(s,0)+.95,.09); this.beam(rail,s0,s1,sg*(W+.1),(s,d)=>yf(s,0)+.5,.07); for(let s=s0+.3;s<=s1;s+=3){ posts.push([s,sg*(W+.1),yf(s,0)-.6,1.75,.13]) } }
      for(let s=s0+5;s<=s1;s+=7) for(const d of[-W+.8,W-.8]) posts.push([s,d,-15,15.2+rampH(tr,s,0),.32]);
      // σπασμένη άκρη
      const e=s0===g.r0?s1:s0,dir=s0===g.r0?1:-1; for(let q=0;q<11;q++){ const d=-W+.4+q*(2*W-.8)/10,len=.5+this.R()*1.7; const w=(2*W)/11*.42,y=yf(e,0),A=(ds,dd,dy)=>{const p=toWorld(tr,e+ds*dir,d+dd,{});return b.v(p.x,p.y+y+dy,p.z,dd/3,ds/3)}; const dr=-(.1+this.R()*.5); b.q(A(-.4,-w,0),A(-.4,w,0),A(len,w*.6,dr),A(len,-w*.8,dr)) } }
    for(const [x,mt] of [[b,this.wood],[rail,this.wood]]){ const o=new THREE.Mesh(x.build(),mt); o.receiveShadow=true; G.add(o) }
    this.posts(posts);
  }
  wall(geo,s0,s1,d,y0,y1){ const n=Math.ceil((s1-s0)/2); let pr=null; for(let i=0;i<=n;i++){const s=s0+(s1-s0)*i/n,p=toWorld(this.tr,s,d,{}),r=[geo.v(p.x,p.y+y0(s,d),p.z,s/7,0),geo.v(p.x,p.y+y1(s,d),p.z,s/7,.12)]; if(pr)geo.q(pr[0],pr[1],r[1],r[0]); pr=r} }
  beam(geo,s0,s1,d,yf,w){ const n=Math.max(1,Math.ceil((s1-s0)/2)); let pr=null; for(let i=0;i<=n;i++){const s=s0+(s1-s0)*i/n,r=[[-w,-w],[w,-w],[w,w],[-w,w]].map(([a,b],c)=>{const p=toWorld(this.tr,s,d+a,{});return geo.v(p.x,p.y+yf(s,d)+b,p.z,c*.16,s/5)}); if(pr)for(let c=0;c<4;c++)geo.q(pr[c],pr[(c+1)%4],r[(c+1)%4],r[c]); pr=r} }
  posts(list){ if(!list.length) return; const c=new THREE.CylinderGeometry(1,1.12,1,7); c.translate(0,.5,0); const u=c.attributes.uv; for(let i=0;i<u.count;i++)u.setXY(i,u.getY(i)*.9,u.getX(i)*.5); const m=new THREE.InstancedMesh(c,this.wood,list.length),M=new THREE.Matrix4; list.forEach(([s,d,y,h,r],i)=>{const p=toWorld(this.tr,s,d,{});M.makeScale(r,h,r);M.setPosition(p.x,p.y+y,p.z);m.setMatrixAt(i,M)}); m.frustumCulled=false; this.g.add(m) }
  ramps(){
    const {tr,g:G}=this,a=new Geo,ch=new Geo,ps=[]; const chT=canvasTex(128,256,(c,w,h)=>{c.clearRect(0,0,w,h);c.strokeStyle='#fffaf0';c.lineWidth=20;c.lineJoin='miter';for(let i=0;i<3;i++){const y=70+i*70;c.beginPath();c.moveTo(18,y+22);c.lineTo(64,y-26);c.lineTo(110,y+22);c.stroke()}},false);
    const chev=(s0,s1,d,w,yf)=>{ let pr=null; for(let i=0;i<=8;i++){const s=s0+(s1-s0)*i/8,r=[-w,w].map((x,c)=>{const p=toWorld(tr,s,d+x,{});return ch.v(p.x,p.y+yf(s),p.z,c,i/8)}); if(pr)ch.q(pr[0],pr[1],r[1],r[0]); pr=r} };
    for(const r of tr.ramps){ const f=s=>r.h*Math.pow(clamp((s-r.s0)/(r.s1-r.s0),0,1),r.p); if(!r.bridge){ const d0=r.d-r.hw,d1=r.d+r.hw; this.strip(a,r.s0,r.s1,d0,d1,4,s=>f(s)+.1,7,7,1); for(const d of[d0,d1]) this.wall(a,r.s0,r.s1,d,()=>-.1,s=>f(s)+.1); 
        const p=[d0,d1].map(d=>toWorld(tr,r.s1,d,{})),q=[a.v(p[0].x,p[0].y,p[0].z,0,0),a.v(p[1].x,p[1].y,p[1].z,r.hw/3,0),a.v(p[1].x,p[1].y+r.h+.1,p[1].z,r.hw/3,r.h/7),a.v(p[0].x,p[0].y+r.h+.1,p[0].z,0,r.h/7)]; a.q(...q);
        for(const d of[d0,d1]) for(const s of [r.s1,r.s0+(r.s1-r.s0)*.6]) ps.push([s-.1,d,-.2,f(s)+.75,.14]) }
      chev(r.s0+(r.s1-r.s0)*.15,r.s1-.5,r.d,1.5,s=>f(s)+.15) }
    const m=new THREE.Mesh(a.build(),this.wood); m.receiveShadow=true; if(a.i.length)G.add(m); if(ch.i.length)G.add(new THREE.Mesh(ch.build(),new THREE.MeshBasicMaterial({map:chT,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,side:THREE.DoubleSide,opacity:.92}))); this.posts(ps);
  }
  fences(){
    const {tr,g:G,R}=this,W=tr.W,e=W+4.9,rail=new Geo,posts=[]; const ok=s=>s>6&&s<tr.total-6&&!tr.gaps.some(g=>s>g.r0-4&&s<g.r1+4);
    for(const sg of[-1,1]){ let s=6; while(s<tr.total-8){ const k=tr.K[Math.round(s/STEP)],outer=-Math.sign(k)*(Math.abs(k)>.006?1:0)===sg; const L=outer?14:10; if(ok(s)&&ok(s+L)&&(outer||R()<.42)){ this.beam(rail,s,s+L,sg*e,()=>.98,.08);this.beam(rail,s,s+L,sg*e,()=>.52,.07); for(let q=s;q<=s+L;q+=3.4)posts.push([q,sg*e,-.6,1.9,.13]) } s+=L } }
    for(const g of tr.gaps) for(const sg of[-1,1]) for(const [a,b] of [[g.r0-12,g.r0],[g.r1+12,g.r1]]){ const n=5; for(let i=0;i<=n;i++){const u=i/n,s=a+(b-a)*u,d=sg*(e+(W+.1-e)*u); posts.push([s,d,-.5,1.75,.13])} }
    const m=new THREE.Mesh(rail.build(),this.wood); if(rail.i.length)G.add(m); this.posts(posts);
    // πινακίδες στις στροφές
    const sm=new THREE.MeshBasicMaterial({map:tex('common-sign'),alphaTest:.45,side:THREE.DoubleSide}); const asp=aspect('common-sign');
    for(let i=20;i<tr.n-20;i+=9){ const k=tr.K[i],s=i*STEP; if(Math.abs(k)<.012||!ok(s)) continue; const sg=-Math.sign(k),p=toWorld(tr,s,sg*(W+5.6),{}); const q=new THREE.Mesh(quad,sm); q.scale.set((k>0?1:-1)*1.9*asp,1.9,1); q.position.set(p.x,this.hAt(p.x,p.z)-.05,p.z); q.rotation.y=p.h+Math.PI-k*14; G.add(q) }
  }
  conform(s,d,r,rot,lift=.12){ const {tr}=this,g=new Geo,n=6,row=[]; for(let j=0;j<=n;j++){row[j]=[];for(let i=0;i<=n;i++){const u=i/n*2-1,v=j/n*2-1,c=Math.cos(rot),q=Math.sin(rot),dd=(u*c-v*q)*r,sd=(u*q+v*c)*r,p=toWorld(tr,s+sd,d+dd,{}); row[j][i]=g.v(p.x,p.y+rampH(tr,s+sd,d+dd)+lift,p.z,(u+1)/2,(v+1)/2)}} for(let j=0;j<n;j++)for(let i=0;i<n;i++)g.q(row[j][i],row[j][i+1],row[j+1][i+1],row[j+1][i]); return g.build() }
  decal(name,s,d,r,rot,o={}){ const m=new THREE.Mesh(this.conform(s,d,r,rot),new THREE.MeshBasicMaterial({map:tex(name),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,side:THREE.DoubleSide,...o})); m.renderOrder=1; this.g.add(m); return m }
  zones(){ for(const z of this.tr.zones){ const m=this.decal('decal-'+z.t,z.s,z.d,z.r*1.25,z.t==='boost'?0:z.rot||0); if(z.t==='boost') this.ups.push((dt,t)=>{const k=.88+.24*Math.sin(t*7);m.material.color.setRGB(k,k,k)}) }
    for(const f of this.tr.fires) this.decal('decal-lava',f.s,f.d,1.9,f.ph) }
  decor(){
    const {tr,L,R,g:G}=this,W=tr.W,lists={},blobs=[]; const put=(set,x,z,y,near)=>{ const tot=set.reduce((a,b)=>a+b[2],0); let r=R()*tot,c=set[0]; for(const q of set){r-=q[2];if(r<=0){c=q;break}} const h=c[1]*(.85+R()*.35),w=h*aspect(c[0]); const q=this.near(x,z); if(q.dist<W+5.6+w*.42) return; (lists[c[0]]||(lists[c[0]]=[])).push([x,y-h*.025-.05,z,w*(R()<.5&&!/clock/.test(c[0])?-1:1),h]); blobs.push([x,y,z,w*.62]) };
    const ring=(set,step,d0,d1,prob)=>{ for(let s=2;s<tr.total;s+=step) for(const sg of[-1,1]){ if(R()>prob) continue; const p=toWorld(tr,s+R()*step,0,{}),dd=W+d0+R()*(d1-d0); const x=p.x-Math.cos(p.h)*dd*sg,z=p.z+Math.sin(p.h)*dd*sg,y=this.hAt(x,z); if(L.sea!==undefined&&y<L.sea+.75) continue; if(tr.gaps.some(g=>s>g.r0-4&&s<g.r1+4)&&dd<75) continue; put(set,x,z,y) } };
    ring(L.near,9,7,12,.62); ring(L.mid,8,13,30,.8); ring(L.far,9,34,95,.95); ring(L.mid.slice(0,2).concat(L.far.slice(-2)),10,60,140,.8);
    const M=new THREE.Matrix4,c=new THREE.Color; for(const [n,a] of Object.entries(lists)){ const m=new THREE.InstancedMesh(quad,bbMaterial(n),a.length); a.forEach(([x,y,z,w,h],i)=>{M.makeScale(w,h,1);M.setPosition(x,y,z);m.setMatrixAt(i,M);const v=.9+R()*.14;m.setColorAt(i,c.setRGB(v,v,v))}); m.frustumCulled=false; G.add(m) }
    const bt=canvasTex(64,64,(c)=>{const g=c.createRadialGradient(32,32,2,32,32,31);g.addColorStop(0,'rgba(20,10,30,.55)');g.addColorStop(.6,'rgba(20,10,30,.33)');g.addColorStop(1,'rgba(20,10,30,0)');c.fillStyle=g;c.fillRect(0,0,64,64)},false); this.blobT=bt;
    const pg=new THREE.PlaneGeometry(1,1);pg.rotateX(-Math.PI/2); const bm=new THREE.InstancedMesh(pg,new THREE.MeshBasicMaterial({map:bt,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}),blobs.length); const e=1.2,nv=new THREE.Vector3,up=new THREE.Vector3(0,1,0),qq=new THREE.Quaternion; blobs.forEach(([x,y,z,w],i)=>{nv.set(this.hAt(x-e,z)-this.hAt(x+e,z),2*e,this.hAt(x,z-e)-this.hAt(x,z+e)).normalize();qq.setFromUnitVectors(up,nv);M.compose(new THREE.Vector3(x,y+.1,z),qq,new THREE.Vector3(w*1.5,1,w*.9));bm.setMatrixAt(i,M)}); bm.frustumCulled=false; bm.renderOrder=1; G.add(bm);
  }
  bb(name,h,o){ const m=new THREE.Mesh(quad,new THREE.MeshBasicMaterial({map:tex(name),alphaTest:.42,side:THREE.DoubleSide,...o})); m.material.alphaToCoverage=!(o&&o.transparent); m.userData={h,w:h*aspect(name)}; m.scale.set(m.userData.w,h,1); this.g.add(m); return m }
  blob(w){ const pg=new THREE.PlaneGeometry(1,1);pg.rotateX(-Math.PI/2); const m=new THREE.Mesh(pg,new THREE.MeshBasicMaterial({map:this.blobT,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4})); m.scale.set(w,1,w*.8); m.renderOrder=2; this.g.add(m); return m }
  props(){
    const {tr,L}=this; this.im=tr.items.map(o=>{const p=toWorld(tr,o.s,o.d,{}),m=this.bb('common-bamboo',1.35);m.position.set(p.x,p.y+o.y,p.z);m.userData.y=p.y+o.y;m.userData.p=o.s;return m});
    const HH={crate:1.7,cone:1.3,barrel:1.6,tires:1.7,rock:2.6};
    this.om=tr.obs.map(o=>{const p=toWorld(tr,o.s,o.d,{}),m=this.bb(o.t==='rock'?L.rocks:'common-'+o.t,HH[o.t]);m.position.set(p.x,p.y-.02,p.z);m.userData.b=this.blob(m.userData.w*1.3);m.userData.b.position.set(p.x,p.y+.13,p.z);return m});
    this.mm=tr.movers.map(o=>{const n=o.t==='ball'?L.ball:L.animals[o.i]; const m=this.bb(n,o.t==='ball'?3.3:n==='beach-octopus'?2.3:n==='snow-yeti'?3:2.4); m.userData.b=this.blob(2.8); if(o.t==='ball') m.visible=m.userData.b.visible=false; return m});
    this.fm=tr.fires.map(o=>{const p=toWorld(tr,o.s,o.d,{}),m=this.bb('haz-fire',4.4);m.position.set(p.x,p.y,p.z);return m});
  }
  arches(){ const {tr,g:G}=this; for(const [n,s] of [['arch1',tr.start],['arch2',tr.finish]]){ const nm=n+'-arch',p=toWorld(tr,s,0,{}),w=2*tr.W+5.4,m=new THREE.Mesh(quad,new THREE.MeshBasicMaterial({map:tex(nm),alphaTest:.45,side:THREE.DoubleSide})); m.scale.set(w,w/aspect(nm),1); m.position.set(p.x,p.y-.15,p.z); m.rotation.y=p.h+Math.PI; G.add(m) }
    const ck=canvasTex(128,32,(c,w,h)=>{for(let i=0;i<16;i++)for(let j=0;j<4;j++){c.fillStyle=(i+j)&1?'#f7f2e6':'#23252c';c.fillRect(i*8,j*8,8,8)}},false); for(const s of[tr.start,tr.finish]){ const g=new Geo; this.strip(g,s-1,s+1,-tr.W+.1,tr.W-.1,6,(a,d)=>.14,1,1,1); const u=g.u; for(let i=0;i<u.length;i+=2){u[i]=(u[i]+tr.W)/(2*tr.W);u[i+1]=(u[i+1]-s+1)/2} G.add(new THREE.Mesh(g.build(),new THREE.MeshBasicMaterial({map:ck,transparent:true,opacity:.85,polygonOffset:true,polygonOffsetFactor:-3}))) } }
  update(dt,t,sim,cam){
    const {tr}=this; for(const f of this.ups) f(dt,t); this.skyM.position.copy(cam.position); const face=(m,roll=0)=>{m.rotation.set(0,Math.atan2(cam.position.x-m.position.x,cam.position.z-m.position.z),roll,'YXZ')};
    const o={}, S=sim.s;
    sim.items.forEach((q,i)=>{const m=this.im[i],u=m.userData; if(q.got){ const k=(sim.t-q.got)*3.4; if(k>1){m.visible=false;return} m.scale.setScalar(1.35*(1+k)*(1-k)+.01); m.position.y=u.y+k*2.6; face(m,k*3); return } m.visible=Math.abs(q.s-S)<170; if(!m.visible)return; face(m,Math.sin(t*2.4+u.p)*.22); m.position.y=u.y-.55+Math.sin(t*3+u.p*.3)*.14 });
    sim.obs.forEach((q,i)=>{const m=this.om[i],b=m.userData.b; const near=Math.abs(q.s-S)<220; m.visible=near; if(q.hit&&q.t!=='rock'){ const k=sim.t-q.hit; if(k<1.6){ toWorld(tr,q.s+Math.min(q.hv,34)*k*1.15,q.d+(i%2?1:-1)*k*5,o); m.position.set(o.x,o.y+Math.max(0,9*k-11*k*k),o.z); face(m,k*(i%2?9:-9)) } else m.visible=false; b.visible=false; return } const sh=q.hit?Math.sin((sim.t-q.hit)*40)*.08*Math.max(0,1-(sim.t-q.hit)*2):0; if(near)face(m,sh) });
    sim.movers.forEach((q,i)=>{const m=this.mm[i],u=m.userData;
      if(q.t==='ball'){ const b=ballPos(q,sim); if(!b||Math.abs(b.d)>tr.W+26){m.visible=u.b.visible=false;return} toWorld(tr,b.s,b.d,o); const y=Math.max(o.y,Math.abs(b.d)>tr.W+4?this.hAt(o.x,o.z):o.y),hop=Math.abs(Math.sin(b.roll*.5))*.35; m.visible=u.b.visible=true; u.b.position.set(o.x,y+.14,o.z); m.position.set(o.x,y+hop+1.65,o.z); face(m,b.roll*q.side*(1)); m.geometry=this.cq||(this.cq=new THREE.PlaneGeometry(1,1)); return }
      const near=Math.abs(q.s-S)<200; m.visible=u.b.visible=near; if(!near)return; if(q.hit){ const k=sim.t-q.hit; if(k>2.4){m.visible=u.b.visible=false;return} toWorld(tr,q.s+k*16,q.hd+(q.hd>=0?1:-1)*k*6,o); m.position.set(o.x,o.y+Math.max(0,13*k-9*k*k),o.z); u.b.position.set(o.x,o.y+.14,o.z); face(m,k<1.44?k*8.7:0); return }
      const a=animalPos(q,sim.t); toWorld(tr,q.s,a.d,o); const w=sim.t*11+i; m.position.set(o.x,o.y+Math.abs(Math.sin(w))*.32,o.z); u.b.position.set(o.x,o.y+.14,o.z); m.scale.x=u.w*(a.dir>0?1:-1); face(m,Math.sin(w)*.13) });
    tr.fires.forEach((q,i)=>{const m=this.fm[i],k=fireOn(q,sim.t); m.visible=k>.03; if(!m.visible)return; m.scale.set(m.userData.w*(.6+.5*k)*(1+Math.sin(t*31)*.05),m.userData.h*k*(1+Math.sin(t*23)*.06),1); face(m)});
  }
  shadowAt(p){ this.sun.position.set(p.x+9,p.y+22,p.z-6); this.sun.target.position.copy(p) }
  dispose(){ const own=new Set(cache.values()); this.scene.remove(this.g); this.g.traverse(o=>{ if(o.geometry&&o.geometry!==quad)o.geometry.dispose(); if(o.material)for(const m of [].concat(o.material)){ const t=m.map; if(t&&!own.has(t))t.dispose(); m.dispose() } if(o.isLight&&o.dispose)o.dispose(); if(o.isInstancedMesh)o.dispose() }) }
}
