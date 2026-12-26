// Το αμάξι και το panda: πόζες, κασκόλ, εφέ σωματιδίων
import * as THREE from '../vendor/three.min.js';
import { GLTFLoader, skClone } from '../vendor/three.min.js';
import { clamp, toWorld, sample } from './tracks.js';
import { tex } from './world.js';
const V=(x,y,z)=>new THREE.Vector3(x,y,z), Q=()=>new THREE.Quaternion, AX={X:V(1,0,0),Y:V(0,0,-1),Z:V(0,1,0)}; // άξονες Blender σε άξονες three
const rot=(list)=>{const q=Q();for(const [a,d] of list)q.premultiply(Q().setFromAxisAngle(AX[a],d*Math.PI/180));return q};
const lerp=(a,b,t)=>a+(b-a)*t;
let models=null;
export async function loadModels(){ if(models) return models; const L=new GLTFLoader(); const [p,b]=await Promise.all(['panda-v2-lite','buggy-v2-lite'].map(n=>L.loadAsync('models/'+n+'.glb'))); models={p:p.scene,b:b.scene}; for(const s of[p.scene,b.scene]) s.traverse(o=>{ if(o.isMesh){ o.castShadow=true; o.frustumCulled=false; for(const m of [].concat(o.material)){ if(m.map)m.map.anisotropy=4 } } }); return models }
export const PAINTS=[['Πορτοκαλί',0,1,1],['Κόκκινο φωτιά',-.016,1.12,.9],['Πράσινο μπαμπού',.21,.95,.85],['Μπλε',.53,1,.95],['Μωβ παρτί',.68,.8,.9],['Κίτρινο',.075,1.08,1.22]];
export function hue(m,[,h,s,v]){ m=m.clone(); m.onBeforeCompile=o=>{ o.fragmentShader=o.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
  { vec3 c=diffuseColor.rgb; float a=${(h*Math.PI*2).toFixed(4)}; float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),sa=(mx-mn)/(mx+.001);
    const vec3 k=vec3(.57735); vec3 r=c*cos(a)+cross(k,c)*sin(a)+k*dot(k,c)*(1.-cos(a)); float g=dot(r,vec3(.3,.59,.11)); r=max(vec3(0.),mix(vec3(g),r,${s.toFixed(2)})*${v.toFixed(2)}); diffuseColor.rgb=mix(c,r,smoothstep(.25,.55,sa)); }`) }; m.customProgramCacheKey=()=>'hue'+h+s+v; return m }

export class Car{
  constructor(scene,o={}){
    this.scene=scene; this.root=new THREE.Group; this.body=new THREE.Group; this.root.add(this.body); scene.add(this.root); this.sus=new THREE.Group; this.body.add(this.sus);
    const paint=PAINTS[o.paint||0], get=n=>{let r;models.b.traverse(x=>{if(!r&&x.name===n)r=x});return r}, inst=n=>{const c=get(n).clone(); c.position.set(0,0,0);c.rotation.set(0,0,0); c.traverse(x=>{if(x.isMesh&&/^Paint/.test(x.material.name)&&o.paint)x.material=hue(x.material,paint)}); return c};
    this.sus.add(inst('Chassis')); this.st=new THREE.Group; this.st.position.set(0,1.30,.40); this.st.rotation.x=58*Math.PI/180; this.stw=inst('Steer'); this.st.add(this.stw); this.sus.add(this.st);
    this.wheels=[[.99,1.10,.52,1],[-.99,1.10,.52,1],[1,-1.13,.60,1.12],[-1,-1.13,.60,1.12]].map(([x,z,y,s],i)=>{ const g=new THREE.Group,sp=new THREE.Group; g.position.set(x,y,z); const w=inst('Wheel'); w.scale.setScalar(s); if(x<0)w.rotation.y=Math.PI; sp.add(w); g.add(sp); this.body.add(g); return {g,sp,front:i<2,y,r:.54*s} });
    this.lights=[]; if(!o.noPanda) this.panda(o); this.ang=0; this.pitch=0; this.roll=0; this.sq=0; this.sqv=0; this.up=0; this.fx=0; this.yawV=0; this.t=0;
  }
  panda(o){
    const p=this.pd=skClone(models.p); p.scale.setScalar(.92); p.position.set(-.05,.74,-.05); this.sus.add(p); this.bones={}; p.updateMatrixWorld(true); const inv=p.getWorldQuaternion(Q()).invert();
    p.traverse(b=>{ if(b.isBone){ b.userData.rest=b.quaternion.clone(); b.userData.w=inv.clone().multiply(b.getWorldQuaternion(Q())); this.bones[b.name.replace(/[._ ]/g,'').toLowerCase()]=b } });
    const B=this.bones, f=(n,s)=>B[(n+s).toLowerCase()]||B[(n+s+'').toLowerCase()]; this.P=[]; const add=(b,drive,up)=>{ if(b) this.P.push({b,d:rot(drive),u:rot(up)}) };
    for(const [s,k] of [['R',1],['L',-1]]){ const g=n=>f(n,s)||f(s,n); add(g('leg'),[['X',-80]],[['X',-80]]); add(g('shin'),[['X',25]],[['X',25]]); add(g('arm'),[['Z',k*62],['X',-18]],[['Y',k*105]]); add(g('fore'),[['Z',k*28],['X',-10]],[['Y',k*15]]); this['ear'+s]=g('ear'); this['eye'+s]=g('eye'); this['arm'+s]=g('arm'); this['fore'+s]=g('fore') }
    this.head=B.head; this.head.scale.setScalar(1.3); this.spine=B.spine; for(const b of [this.head,this.spine,this.earR,this.earL]) if(b&&!this.P.find(q=>q.b===b)) this.P.push({b,d:Q(),u:b===this.head?rot([['X',-10]]):Q()});
    if(!o.noScarf) this.scarf=new Scarf(this.scene,o.scarf);
  }
  bone(b,q){ const w=b.userData.w; b.quaternion.copy(b.userData.rest).multiply(w.clone().invert().multiply(q).multiply(w)) }
  pose(t,up,look,extra={}){ // up 0..1 χέρια ψηλά
    const wob=Math.sin(t*17)*up; for(const p of this.P){ const q=p.d.clone().slerp(p.u,up); const b=p.b;
      if(b===this.head) q.premultiply(rot([['Z',look*-38],['X',Math.sin(t*9)*2.5+(extra.nod||0)],['Y',Math.sin(t*6.3)*5*(1+up)+(extra.tilt||0)]]));
      else if(b===this.spine) q.premultiply(rot([['Y',look*-7]])); else if(b===this.earR||b===this.earL) q.premultiply(rot([['Y',Math.sin(t*21+(b===this.earR?0:1.4))*9]]));
      else if(b===this.armR||b===this.armL) q.premultiply(rot([['X',(b===this.armR?1:-1)*look*14*(1-up)+wob*13*(b===this.armR?1:-1)]]));
      this.bone(b,q) } }
  setFrom(sim,dt,t){
    const p=toWorld(sim.tr,sim.s,sim.d,this._p||(this._p={})); this.t=t; const r=this.root; r.position.set(p.x,sim.y+.06,p.z);
    const heading=p.h-sim.a+(sim.spin>0?-(1-sim.spin/.95)*Math.PI*2:0); this.ang+=(sim.drift*.34-this.ang)*Math.min(1,dt*7);
    const pt=sim.air?-clamp(sim.vy*.028,-.32,.32):-Math.atan2(sim.vyg||0,Math.max(6,sim.v)); this.pitch+=(pt-this.pitch)*Math.min(1,dt*(sim.air?4:14));
    r.rotation.set(this.pitch,heading-this.ang,0,'YXZ');
    const lat=clamp(sim.steer*sim.v/34+sim.drift*.5,-1.3,1.3); this.roll+=((sim.air?sim.steer*.25:lat*.085)-this.roll)*Math.min(1,dt*8);
    this.sqv+=(-this.sq*260-this.sqv*15)*dt; this.sq+=this.sqv*dt; const bump=!sim.air&&sim.v>4?Math.sin(t*41)*.012+(sim.off?Math.sin(t*63)*.035:0):0;
    this.body.position.y=1*(sim.flip>0?0:0); this.sus.position.y=clamp(this.sq,-.22,.2)+bump; this.sus.rotation.set(sim.boost>0?-.05:0,0,this.roll);
    const fl=sim.flip>0?sim.flip*sim.flip*(3-2*sim.flip):0; this.body.rotation.x=-fl*Math.PI*2; if(fl){ const c=.9; this.body.position.set(0,c-c*Math.cos(this.body.rotation.x),-c*Math.sin(this.body.rotation.x)) } else this.body.position.set(0,0,0);
    if(sim.hot>0) this.body.position.y+=Math.abs(Math.sin(t*24))*.1*sim.hot;
    for(const w of this.wheels){ w.sp.rotation.x+=sim.v*dt/w.r; if(w.front) w.g.rotation.y=-sim.steer*.42+this.ang*.8; w.g.position.y=w.y-(sim.air?.13:0) }
    this.stw.rotation.set(0,0,0); this.st.rotation.set(58*Math.PI/180,0,0); this.stw.rotateY(-sim.steer*1.1);
    const want=sim.goal||sim.air&&sim.airT>.1||sim.state!=='race'?1:sim.hot>0?.9:0; this.up+=(want-this.up)*Math.min(1,dt*(want?9:7));
    this.pose(t,this.up,clamp(sim.steer+sim.drift*.4,-1,1),{tilt:sim.spin>0?Math.sin(t*30)*22:0,nod:sim.boost>0?-9:0});
    r.updateMatrixWorld(true); if(this.scarf) this.scarf.update(this.anchor(),dt,t,sim.v,heading);
  }
  anchor(){ const v=this._a||(this._a=V(0,0,0)); return this.head.getWorldPosition(v) }
  dispose(){ this.scene.remove(this.root); this.root.traverse(x=>{ if(x.isSkinnedMesh)x.skeleton.dispose() }); this.scarf&&this.scarf.dispose() }
}
const SC=[['#f08a24','#fff0d2'],['#d8343a','#fdf3e3'],['#2f7fd0','#eef6ff'],['#7a45b8','#ffe07a']]; export const SCARVES=SC;
class Scarf{
  constructor(scene,ci=0){ this.scene=scene; this.N=11; this.tails=[0,1].map(k=>{ const g=new THREE.BufferGeometry; g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(this.N*2*3),3)); const u=[],ix=[]; for(let i=0;i<this.N;i++){u.push(0,i/(this.N-1),1,i/(this.N-1)); if(i)ix.push(i*2-2,i*2-1,i*2+1,i*2-2,i*2+1,i*2)} g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2)); g.setIndex(ix);
      const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({map:this.tx||(this.tx=this.make(SC[ci]||SC[0])),side:THREE.DoubleSide,emissive:0x442a18})); m.frustumCulled=false; m.castShadow=true; scene.add(m); return {m,g,p:Array.from({length:this.N},()=>V(0,0,0)),o:Array.from({length:this.N},()=>V(0,0,0)),k,init:false} }) }
  make([a,b]){ const c=document.createElement('canvas'); c.width=64;c.height=512; const x=c.getContext('2d'); for(let i=0;i<8;i++){x.fillStyle=i&1?b:a;x.fillRect(0,i*64,64,64)} x.lineWidth=1.5; for(let y=0;y<512;y+=8)for(let q=0;q<64;q+=8){x.strokeStyle='rgba(90,40,10,.28)';x.beginPath();x.moveTo(q,y);x.lineTo(q+4,y+5);x.lineTo(q+8,y);x.stroke();x.strokeStyle='rgba(255,255,255,.22)';x.beginPath();x.moveTo(q,y+3);x.lineTo(q+4,y+8);x.lineTo(q+8,y+3);x.stroke()} const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t }
  update(a,dt,t,v,h){ dt=Math.min(dt,.033); const seg=.112,bx=-Math.sin(h),bz=-Math.cos(h),rx=-Math.cos(h),rz=Math.sin(h);
    for(const T of this.tails){ const sd=T.k?.12:-.08, ax=a.x+rx*sd+bx*.2,ay=a.y+.04,az=a.z+rz*sd+bz*.2; if(!T.init||T.p[0].distanceTo(V(ax,ay,az))>4){ T.p.forEach((p,i)=>{p.set(ax+bx*i*seg,ay-.02*i,az+bz*i*seg);T.o[i].copy(p)}); T.init=true }
      const w=6+v*.9; for(let i=1;i<this.N;i++){ const p=T.p[i],o=T.o[i],vx=(p.x-o.x)*.90,vy=(p.y-o.y)*.90,vz=(p.z-o.z)*.90; o.copy(p); const f=Math.sin(t*15-i*.85+T.k*1.7),g=Math.cos(t*12-i*.7+T.k); const s=(3+v*.75)*(i/this.N+.25); p.x+=vx+(bx*w+rx*f*s*1.1)*dt*dt*6; p.y+=vy+(-3.4+g*s*1.2+v*.175)*dt*dt*6; p.z+=vz+(bz*w+rz*f*s*1.1)*dt*dt*6 }
      T.p[0].set(ax,ay,az); T.o[0].copy(T.p[0]); for(let k=0;k<5;k++)for(let i=1;i<this.N;i++){ const A=T.p[i-1],B=T.p[i],d=A.distanceTo(B)||1e-4,q=(d-seg)/d; if(i===1)B.addScaledVector(B.clone().sub(A),-q); else { const e=B.clone().sub(A).multiplyScalar(q*.5); A.add(e);B.sub(e) } }
      const P=T.g.attributes.position; for(let i=0;i<this.N;i++){ const p=T.p[i],tw=Math.sin(t*9-i*.6+T.k*2)*.5,hw=.15; const ux=rx*Math.cos(tw)*hw*.6,uz=rz*Math.cos(tw)*hw*.6,uy=hw*(.8+.2*Math.sin(tw)); P.setXYZ(i*2,p.x-ux,p.y+uy,p.z-uz); P.setXYZ(i*2+1,p.x+ux,p.y-uy,p.z+uz) } P.needsUpdate=true; T.g.computeVertexNormals() } }
  dispose(){ for(const T of this.tails){this.scene.remove(T.m);T.g.dispose();T.m.material.map&&T.m.material.map.dispose();T.m.material.dispose()} }
}

// Σωματίδια: ένα InstancedMesh ανά εικόνα, πάντα γυρισμένα στην κάμερα
class Pool{ constructor(scene,name,n,blend){ this.n=n;this.i=0;this.a=[]; const g=new THREE.InstancedBufferGeometry; g.index=new THREE.PlaneGeometry(1,1).index; const pl=new THREE.PlaneGeometry(1,1); g.attributes.position=pl.attributes.position; g.attributes.uv=pl.attributes.uv; this.P=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4);this.C=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4);this.R=new THREE.InstancedBufferAttribute(new Float32Array(n),1); g.setAttribute('ip',this.P);g.setAttribute('ic',this.C);g.setAttribute('ir',this.R); g.instanceCount=0; this.g=g;
    this.m=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:blend?THREE.AdditiveBlending:THREE.NormalBlending,uniforms:{t:{value:typeof name==='string'?tex(name):name}},vertexShader:`attribute vec4 ip,ic;attribute float ir;varying vec2 u;varying vec4 c;void main(){u=uv;c=ic;vec4 m=viewMatrix*vec4(ip.xyz,1.);float a=cos(ir),b=sin(ir);m.xy+=vec2(position.x*a-position.y*b,position.x*b+position.y*a)*ip.w;gl_Position=projectionMatrix*m;}`,fragmentShader:`uniform sampler2D t;varying vec2 u;varying vec4 c;void main(){vec4 x=texture2D(t,u);gl_FragColor=vec4(x.rgb*c.rgb,x.a*c.a);if(gl_FragColor.a<.01)discard;
      #include <colorspace_fragment>
      }`})); this.m.frustumCulled=false; this.m.renderOrder=5; scene.add(this.m) }
  add(o){ this.a[this.i++%this.n]={t:0,r:Math.random()*6,vr:0,g:0,dr:1,c:[1,1,1],a:1,...o} }
  update(dt){ let k=0; for(const q of this.a){ if(!q||q.t>=q.life)continue; q.t+=dt; const u=Math.min(1,q.t/q.life); q.vy-=q.g*dt; const d=Math.exp(-q.dr*dt); q.vx*=d;q.vz*=d; q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt; q.r+=q.vr*dt; this.P.setXYZW(k,q.x,q.y,q.z,q.s0+(q.s1-q.s0)*Math.sqrt(u)); this.C.setXYZW(k,q.c[0],q.c[1],q.c[2],q.a*(1-u*u)); this.R.setX(k,q.r); k++ } this.g.instanceCount=k; this.P.needsUpdate=this.C.needsUpdate=this.R.needsUpdate=true }
  dispose(s){ s.remove(this.m); this.g.dispose(); this.m.material.dispose() } }
let dotT;const dot=()=>{if(dotT)return dotT;const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#fff');g.addColorStop(.35,'rgba(255,255,255,.9)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return dotT=new THREE.CanvasTexture(c)};
const DUST={beach:[1,.95,.82],village:[1,.95,.85],jungle:[.82,.6,.45],snow:[1.2,1.45,2.1],lava:[.62,.5,.5]};
export class FX{
  constructor(scene,world){ this.scene=scene;this.world=world; this.dust=new Pool(scene,'gull-dust',90);this.smoke=new Pool(scene,'gull-smoke',60);this.star=new Pool(scene,'gull-star',50);this.spark=new Pool(scene,dot(),140,true);this.drop=new Pool(scene,dot(),90); this.all=[this.dust,this.smoke,this.star,this.spark,this.drop];
    this.N=360; const g=this.sg=new THREE.BufferGeometry; g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(this.N*12),3)); g.setAttribute('a',new THREE.BufferAttribute(new Float32Array(this.N*4),1)); const ix=[]; for(let i=0;i<this.N;i++)ix.push(i*4,i*4+1,i*4+3,i*4,i*4+3,i*4+2); g.setIndex(ix); const col={beach:'.36,.24,.14',village:'.28,.22,.18',jungle:'.22,.10,.06',snow:'.38,.48,.66',lava:'.05,.03,.04'}[world];
    this.sm=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,vertexShader:'attribute float a;varying float v;void main(){v=a;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',fragmentShader:`varying float v;void main(){gl_FragColor=vec4(${col},v);}`})); this.sm.frustumCulled=false; this.sm.renderOrder=2; scene.add(this.sm); this.si=0; this.last=[null,null]; this.acc=0 }
  burst(pool,p,n,o){ for(let i=0;i<n;i++){ const a=Math.random()*6.28,v=(o.v||4)*(.4+Math.random()*.8); this[pool].add({...o,x:p.x+Math.cos(a)*(o.sp||.3),y:p.y+(o.y||.3)+Math.random()*(o.sy||.2),z:p.z+Math.sin(a)*(o.sp||.3),vx:Math.cos(a)*v+(o.bx||0),vy:(o.up||2)*(.4+Math.random()),vz:Math.sin(a)*v+(o.bz||0),vr:(Math.random()-.5)*(o.spin||2)}) } }
  run(car,sim,dt,t){
    const r=car.root,W=car.wheels.slice(2).map(w=>w.g.getWorldPosition(V(0,0,0))), h=r.rotation.y,bx=-Math.sin(h),bz=-Math.cos(h); W.forEach(p=>p.y-=.5); const v=sim.v, dc=DUST[this.world]; const slide=!sim.air&&(sim.drift||Math.abs(sim.slip)>.16||sim.off||sim.spin>0||this.brake)&&v>7;
    for(let i=0;i<2;i++){ const p=W[i]; if(slide&&sim.state==='race'){ const rx=-Math.cos(h)*.21,rz=Math.sin(h)*.21,c=[p.x-rx,p.y+.05,p.z-rz,p.x+rx,p.y+.05,p.z+rz],l=this.last[i]; if(l&&Math.hypot(l[0]-c[0],l[2]-c[2])>.35){ if(Math.hypot(l[0]-c[0],l[2]-c[2])<4){ const P=this.sg.attributes.position,A=this.sg.attributes.a,k=this.si++%this.N; for(let q=0;q<2;q++){P.setXYZ(k*4+q,l[q*3],l[q*3+1],l[q*3+2]);P.setXYZ(k*4+2+q,c[q*3],c[q*3+1],c[q*3+2])} for(let q=0;q<4;q++)A.setX(k*4+q,sim.off?.22:.38); P.needsUpdate=A.needsUpdate=true } this.last[i]=c } else if(!l) this.last[i]=c } else this.last[i]=null }
    this.acc+=dt; const rate=slide?.022:v>10&&!sim.air?.06:9; if(this.acc>rate){ this.acc=0; for(const p of W) if(Math.random()<.8) this.dust.add({x:p.x+bx*.4,y:p.y+.2,z:p.z+bz*.4,vx:bx*2+(Math.random()-.5)*3,vy:.8+Math.random()*1.4,vz:bz*2+(Math.random()-.5)*3,life:.55+Math.random()*.4,s0:.35,s1:slide?2.2:1.35,a:slide?.6:.34,c:dc,vr:1.5})
      if(sim.drift&&sim.charge>.55){ const c=sim.charge>2?[1,.35,1]:sim.charge>1.15?[1,.6,.12]:[.3,.8,1]; for(const p of W) for(let k=0;k<2;k++) this.spark.add({x:p.x,y:p.y+.1,z:p.z,vx:bx*5+(Math.random()-.5)*7,vy:2+Math.random()*4,vz:bz*5+(Math.random()-.5)*7,g:16,life:.32,s0:.42,s1:.08,c}) } }
    if(sim.boost>0&&sim.state==='race'){ const e=V(.42,1.22,-1.75).applyMatrix4(car.sus.matrixWorld); for(let k=0;k<2;k++) this.spark.add({x:e.x+(Math.random()-.5)*.25,y:e.y+Math.random()*.15,z:e.z,vx:bx*3+Math.sin(h)*v*.86,vy:.6,vz:bz*3+Math.cos(h)*v*.86,life:.2,s0:.95,s1:.15,c:k?[1,.75,.25]:[1,.35,.08],dr:0}) }
    else if(Math.random()<dt*7){ const e=V(.42,1.25,-1.75).applyMatrix4(car.sus.matrixWorld); this.smoke.add({x:e.x,y:e.y,z:e.z,vx:Math.sin(h)*v*.5,vy:1.1,vz:Math.cos(h)*v*.5,life:.7,s0:.2,s1:.95,a:.55,vr:1}) }
    if(sim.hot>0&&Math.random()<dt*30) this.smoke.add({x:r.position.x,y:r.position.y+.8,z:r.position.z,vx:0,vy:2.4,vz:0,life:.8,s0:.4,s1:1.5,a:.7,c:[.4,.36,.36],vr:1});
    for(const p of this.all) p.update(dt);
  }
  dispose(){ for(const p of this.all)p.dispose(this.scene); this.scene.remove(this.sm); this.sg.dispose() }
}
