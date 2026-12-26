// Προσομοίωση: σταθερό βήμα 1/120, χωρίς γραφικά. Συντεταγμένες πίστας: s κατά μήκος, d πλάι (δεξιά +), y ύψος.
import { sample, rampH, inGap, inRavine, clamp } from './tracks.js';
export const DT=1/120, G=20;
const wrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a};
const TIERS=[.55,1.15,2.0], BOOST=[.7,1.2,1.9];

export function ballPos(m,sim){ if(m.t0===undefined) return null; const t=sim.t-m.t0; return { s:m.s-t*2.2, d:m.side*(sim.tr.W+6)-m.side*t*6.2, roll:t*5 } }
export function animalPos(m,t){ const u=t*m.sp+m.ph; return { d:Math.sin(u)*m.amp, dir:Math.cos(u)>0?1:-1 } }
export function fireOn(f,t){ const u=(t+f.ph)%2.6; return u<1.1?Math.sin(u/1.1*Math.PI):0 }

export class Sim {
  constructor(tr,up={}){
    this.tr=tr; this.up={engine:0,grip:0,turbo:0,...up}; this.ev=[]; this.t=0; this.pen=0; this.s=tr.start-8; this.d=0; this.a=0; this.av=0; this.v=0;
    const p=sample(tr,this.s); this.y=p.y; this.vy=0; this.air=false; this.airT=0; this.boost=0; this.drift=0; this.charge=0; this.spin=0; this.hot=0;
    this.flip=0; this.flips=0; this.pitch=0; this.steer=0; this.state='race'; this.got=0; this.goal=false; this.resT=0; this.tm=0; this.zone=null; this.off=false;
    this.items=tr.items.map(o=>({...o})); this.obs=tr.obs.map(o=>({...o})); this.movers=tr.movers.map(o=>({...o})); this.p={}; this.lastBoost=-9; this.maxS=0;
    this.stats={flips:0,drifts:0,hits:0,falls:0,air:0};
  }
  get time(){ return this.t+this.pen }
  emit(t,o){ this.ev.push({t,...o}) }
  ground(s,d){ if(inGap(this.tr,s)) return -1e9; const p=sample(this.tr,s,this._g||(this._g={})); const e=Math.max(0,Math.abs(d)-this.tr.W); return p.y+rampH(this.tr,s,d)-Math.min(.12,e*.2) }
  give(t,why){ this.boost=Math.max(this.boost,t*(1+this.up.turbo*.15)); this.emit('boost',{why,k:t}) }
  // inp: steer -1..1 (δεξιά +), gas, brake, drift, trick (πάτημα)
  step(inp){
    const tr=this.tr,dt=DT; this.t+=dt;
    if(this.state==='fall'||this.state==='carry') return this.rescue(dt);
    if(this.goal){ inp={steer:clamp(-this.d*.1-this.a*2,-1,1),gas:false,brake:this.v>6,drift:false}; this.t-=dt }
    this.steer+=clamp((inp.steer||0)-this.steer,-dt*7,dt*7);
    const p=sample(tr,this.s,this.p), W=tr.W, st=this.steer; let grip=6.5+this.up.grip*1.1, vmax=30+this.up.engine*1.1, acc=15+this.up.engine*1.2;
    this.off=Math.abs(this.d)>W+.3; this.zone=null;
    if(!this.air) for(const z of tr.zones) if(Math.abs(z.s-this.s)<z.r&&Math.abs(z.d-this.d)<z.r+.5){
      this.zone=z.t; if(z.t==='boost'){ if(this.t-this.lastBoost>.6){ this.lastBoost=this.t; this.give(1.1,'pad') } } }
    if(this.zone!==this.pz){ if(this.zone&&this.zone!=='boost') this.emit('zone',{z:this.zone}); this.pz=this.zone }
    if(this.zone==='mud'){ vmax*=.45 } else if(this.zone==='water'){ vmax*=.72 } else if(this.zone==='ice'){ grip=.9 } else if(this.zone==='leaves'){ grip=1.7 }
    else if(this.zone==='lava'&&this.hot<=0){ this.hot=1.6; this.vy=7; this.air=true; this.airT=0; this.y+=.05; this.v*=.62; this.boost=0; this.stats.hits++; this.emit('lava') }
    if(tr.world==='snow') grip*=.72;
    if(this.off) vmax*=.55+this.up.grip*.04;
    if(this.hot>0) this.hot-=dt;
    if(this.boost>0){ this.boost-=dt; vmax=Math.max(vmax,24)+13; acc=46 }
    // ταχύτητα
    if(this.spin>0){ this.spin-=dt; this.v+=(8-this.v)*2.6*dt }
    else if(!this.air){
      if(inp.brake) this.v-=(this.v>0?34:9)*dt; else if(inp.gas||this.boost>0){ if(this.v<vmax) this.v+=acc*(1-Math.max(0,this.v)/vmax*.72)*dt } else this.v-=5*dt;
      if(this.v>vmax) this.v-=Math.min(this.v-vmax,(this.off||this.zone==='mud'?34:9)*dt);
      this.v=clamp(this.v,-6,60); if(!inp.brake&&!inp.gas&&Math.abs(this.v)<.1) this.v=0;
    }
    // στροφή
    const sp=clamp(this.v/12,-1,1), rate=(2.0-clamp(this.v/45,0,1)*.75)*sp;
    let yaw=st*rate; if(this.air) yaw*=.35; if(this.spin>0) yaw*=.2;
    if(!this.air){
      if(!this.drift&&inp.drift&&Math.abs(inp.steer)>.25&&this.v>13&&this.spin<=0&&!this.goal){ this.drift=Math.sign(inp.steer); this.charge=0; this.emit('drift') }
      if(this.drift){
        if(!inp.drift||this.v<9||this.spin>0){ let k=-1; TIERS.forEach((x,i)=>{if(this.charge>=x)k=i}); if(k>=0&&this.spin<=0){ this.give(BOOST[k],'drift'); this.stats.drifts++ } this.drift=0; this.charge=0 }
        else { yaw=this.drift*rate*(.92+.55*st*this.drift); grip=Math.min(grip,3.4); const o=this.charge; this.charge+=dt*(.75+.5*Math.max(0,st*this.drift)); TIERS.forEach((x,i)=>{if(o<x&&this.charge>=x)this.emit('tier',{k:i})}) }
      }
    }
    const ds=this.v*Math.cos(this.av)/Math.max(.35,1-this.d*p.k)*dt;
    this.a=wrap(this.a+yaw*dt-p.k*ds); this.av=wrap(this.av-p.k*ds); this.av+=wrap(this.a-this.av)*Math.min(1,(this.air?.8:grip)*dt);
    const slip=Math.abs(wrap(this.a-this.av)); if(!this.air&&!this.drift) this.v-=this.v*Math.min(slip,.8)*.45*dt;
    this.slip=wrap(this.a-this.av);
    const os=this.s, og=this.ground(this.s,this.d); this.s=clamp(this.s+ds,2,tr.total-4); this.d+=this.v*Math.sin(this.av)*dt;
    // όρια δρόμου
    const rav=inRavine(tr,this.s), lim=rav?W-.9:W+4.2;
    if(Math.abs(this.d)>lim){ const sg=Math.sign(this.d), hit=Math.abs(this.v*Math.sin(this.av)); this.d=sg*lim; if(Math.sign(this.av)===sg){ this.av*=-.35; this.a=this.a*.3-sg*.06; if(hit>5){ this.v*=.72; this.stats.hits++; this.emit('wall',{k:hit}); if(this.drift){this.drift=0;this.charge=0} } } }
    // ύψος
    let g=this.ground(this.s,this.d);
    if(!this.air){
      const vyg=g<-1e8?this.vyg||0:(g-og)/dt;
      if(g<-1e8||g<this.y+(this.vyg||0)*dt-.5*G*dt*dt-.012&&(this.vyg||0)>-20&&this.v>6){ this.air=true; this.airT=0; this.vy=clamp(this.vyg||0,-4,15); this.y+=this.vy*dt; this.flip=0; this.flips=0; if(this.vy>2.5) this.emit('jump'); if(this.drift){ if(this.charge>=TIERS[0]) this.give(BOOST[0],'drift'); this.drift=0;this.charge=0 } }
      else { this.y=g; this.vyg=clamp(vyg,-14,14) }
    } else {
      this.airT+=dt; this.vy-=G*dt; this.y+=this.vy*dt;
      if(inp.trick&&this.flip<=0&&this.airT>.04&&this.y-Math.max(g,-50)>.25){ this.flip=.001; this.emit('flip') }
      if(this.flip>0){ this.flip+=dt/.56; if(this.flip>=1){ this.flip=0; this.flips++; this.emit('flipok') } }
      if(g>-1e8&&this.y<=g){
        const gapHit=this.y<g-1.1;
        if(gapHit){ this.v*=.2; this.state='fall'; this.tm=0; this.emit('fall') }
        else { const vy=this.vy; this.air=false; this.y=g; const ng=this.ground(this.s+Math.max(.2,ds),this.d); this.vyg=ng<-1e8?0:clamp((ng-g)/dt/Math.max(.2,ds)*ds,-14,14); this.stats.air=Math.max(this.stats.air,this.airT);
          if(this.flip>.1&&this.flip<.8){ this.spin=.9; this.flip=0; this.boost=0; this.stats.hits++; this.emit('badland') }
          else { if(this.flip>=.8) this.flips++; this.flip=0; if(this.flips){ this.stats.flips+=this.flips; this.give(.8+.5*this.flips,'flip') } if(this.airT>.18) this.emit('land',{k:-vy}) }
          this.flips=0 } }
      else if(this.y<p.y-3.5&&inGap(tr,this.s)){ this.state='fall'; this.tm=0; this.emit('fall') }
    }
    if(this.state==='race') this.touch(os);
    if(!this.goal&&this.s>=tr.finish){ this.goal=true; this.emit('goal') }
  }
  spinOut(why){ if(this.spin>0) return; this.spin=.95; this.boost=0; this.drift=0; this.charge=0; this.stats.hits++; this.emit('spin',{why}) }
  touch(){
    const s=this.s,d=this.d,y=this.y, g=()=>this.ground(s,d);
    for(const o of this.items) if(!o.got&&Math.abs(o.s-s)<1.9&&Math.abs(o.d-d)<2.0&&Math.abs(o.y+0*y-(y-this.p.y)-.6)<2.1){ o.got=this.t; this.got++; this.emit('item',{o}) }
    const h=y-this.p.y;
    for(const o of this.obs) if(!o.hit&&Math.abs(o.s-s)<1.9&&Math.abs(o.d-d)<(o.t==='crate'?1.9:o.t==='rock'?2.1:1.6)&&h<1.5){
      const sd=Math.sign(d-o.d)||1; o.hit=this.t; o.hv=this.v; this.emit('hit',{o}); const b=this.boost>0;
      if(o.t==='cone') this.v*=.94; else if(o.t==='crate'){ this.v*=b?.95:.8 } else if(o.t==='barrel'){ this.v*=b?.85:.62; this.stats.hits++ }
      else if(o.t==='tires'){ this.v*=.5; this.a+=sd*.2; this.stats.hits++ } else { this.v*=.35; this.av=sd*.5; this.a=sd*.2; this.boost=0; this.stats.hits++; o.t2=1 } }
    for(const o of this.obs) if(o.t==='rock'&&o.hit&&this.t-o.hit>1.5) o.hit=0;
    for(const m of this.movers){
      if(m.t==='ball'){ if(m.t0===undefined&&m.s-s<62&&m.s>s){ m.t0=this.t; this.emit('ball',{m}) }
        const b=ballPos(m,this); if(b&&!m.hit&&Math.abs(b.s-s)<2.4&&Math.abs(b.d-d)<2.5&&h<2.4){ m.hit=this.t; this.spinOut('ball') } }
      else if(!m.hit&&Math.abs(m.s-s)<2&&h<1.7){ const q=animalPos(m,this.t); if(Math.abs(q.d-d)<2){ m.hit=this.t; m.hd=q.d; this.v*=.6; this.stats.hits++; this.emit('animal',{m}) } }
    }
    for(const f of this.tr.fires) if(Math.abs(f.s-s)<2&&Math.abs(f.d-d)<2.3&&h<3&&fireOn(f,this.t)>.45&&this.hot<=0){ this.hot=1.6; this.spinOut('fire') }
  }
  rescue(dt){
    this.tm+=dt;
    const g=this.rg||(this.rg=inRavine(this.tr,this.s,4)||{r0:this.s-9,r1:this.s});
    if(this.state==='fall'){
      if(!this.wet) this.wetY=Math.max(sample(this.tr,(g.r0+g.r1)/2,{}).y-10.5,this.sea??-1e9)-.35;
      this.vy-=G*1.5*dt; this.y+=this.vy*dt; this.s=Math.min(this.s+this.v*.4*dt,Math.max(this.s,g.r1-9)); if(this.y<=this.wetY){ this.y=this.wetY; if(!this.wet){ this.wet=true; this.v=0; this.emit('dunk') } this.vy=0 }
      if(this.tm>.95){ this.state='carry'; this.tm=0; this.pen+=3; this.stats.falls++; this.from={s:this.s,d:this.d,y:this.y}; this.to=g.r1+3; this.emit('carry') } return }
    // ο γλάρος σηκώνει πρώτα ψηλά και μετά πάει μπροστά, για να μην περνάει μέσα από γέφυρα ή βράχο
    const u=clamp(this.tm/1.6,0,1),S=x=>x*x*(3-2*x),e=S(clamp((u-.3)/.7,0,1)),h=S(clamp(u/.5,0,1)),q=sample(this.tr,this.to,{}),top=q.y+3.2; this.s=this.from.s+(this.to-this.from.s)*e; this.d=this.from.d*(1-e); this.a=this.av=0; this.y=this.from.y+(top-this.from.y)*h-3.2*S(clamp((u-.72)/.28,0,1)); this.v=0;
    if(u>=1){ this.state='race'; this.rg=null; this.wet=false; this.air=false; this.y=this.ground(this.s,this.d); this.vyg=0; this.vy=0; this.v=14; this.boost=0; this.spin=0; this.flip=0; this.emit('drop') }
  }
}

// Αυτόματος οδηγός: skill 0..1. Χρησιμοποιείται στις δοκιμές και στην επίδειξη του τίτλου.
export class Bot {
  constructor(sim,skill=.6){ this.sim=sim; this.k=skill; this.aim=0; this.dr=false }
  input(){
    const S=this.sim,tr=S.tr,k=this.k,look=9+S.v*.55, p=sample(tr,S.s+look,{}), W=tr.W; let aim=clamp(p.k*70,-1,1)*(W-3)*k, best=null;
    for(const r of tr.ramps) if(r.s1>S.s&&r.s0-S.s<45&&r.hw<4) aim=r.d;
    if(k>.5) for(const z of tr.zones) if(z.t==='boost'&&z.s>S.s&&z.s-S.s<32) aim=z.d;
    const block=[]; for(const z of tr.zones) if(z.t!=='boost'&&(z.t!=='leaves')&&z.s>S.s-2&&z.s-S.s<34) block.push([z.d,z.r+1.3]);
    for(const o of S.obs) if(!o.hit&&o.s>S.s-1&&o.s-S.s<36&&(o.t!=='cone')) block.push([o.d,2.6]);
    for(const m of S.movers) if(!m.hit&&m.s>S.s-6&&m.s-S.s<40){ const tt=Math.max(0,(m.s-S.s)/Math.max(10,S.v)); if(m.t==='animal') block.push([animalPos(m,S.t+tt).d,2.9]); else if(m.t0!==undefined){ const b=ballPos(m,{t:S.t+tt,tr}); block.push([b.d,3.4]) } }
    let slow=false; for(const f of tr.fires) if(f.s>S.s&&f.s-S.s<38){ block.push([f.d,3]) }
    if(block.length){ const cand=[]; for(let x=-(W-1.2);x<=W-1.2;x+=.5) cand.push(x); let bc=1e9,bx=aim; for(const x of cand){ let c=Math.abs(x-aim)*.5+Math.abs(x-S.d)*.35; for(const [d,r] of block){ const o=r-Math.abs(x-d); if(o>0) c+=20+o*8 } if(c<bc){bc=c;bx=x} } aim=bx }
    if(inRavine(tr,S.s+15)) aim=clamp(aim,-2,2);
    const want=clamp((aim-S.d)/look*1.7,-.6,.6), kap=sample(tr,S.s+S.v*.12,{}).k;
    let st=clamp((want-S.a)*2.6+kap*S.v*.72,-1,1);
    const curve=Math.abs(kap)>.015; this.dr=k>.75&&!S.air&&S.v>18&&(S.drift?curve:Math.abs(kap)>.019&&Math.sign(st)===Math.sign(kap)&&Math.abs(st)>.3); if(S.drift&&S.charge>1.2) this.dr=false;
    const sharp=Math.abs(sample(tr,S.s+S.v*.5,{}).k)*S.v; const brake=sharp>1.35&&S.v>24&&!S.air;
    const trick=k>.85&&S.air&&S.airT>.05&&S.airT<.12&&S.vy>4.5;
    return { steer:k<.5?Math.round(st*3)/3:st, gas:!brake, brake, drift:this.dr, trick };
  }
}
export const TARGETS=null;
