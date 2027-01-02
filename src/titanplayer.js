// Ashgar's body and powers. Hover is precise, boost is heavy. Writes the state S described in CONTRACT2.md.
import * as T from 'three';import {V,cl,lerp,damp,angd,smooth} from './util.js';
export const TH=1.08,TR=.62,THEAD=1.0;
export function createTitanPlayer(city,W){ // W: world hooks {smash,shock,punch,clap,beam,breath,grab,throw,sfx,rumble,shake,dust}
  const S={pos:V(),vel:V(),yaw:0,pitch:0,bank:0,mode:'ground',speed:0,moveX:0,moveZ:0,charge:0,takeT:9,landT:9,landV:0,act:null,beam:0,lvl:0,breath:0,aim:V(0,0,1),carry:false,hurtT:9,hp:100,dead:false,time:0,
    heat:0,hotLock:false,boostT:0,held:null,through:0,safe:V(),floorY:0,sonic:false,combo:0};
  const B=[],a=V(),b=V(),d=V(),n=V(),h={},up=V(0,1,0);let full=0,press=0,armed=false,hold=0,side=1,buf=null,lock=0,smashCd=0,cover=0;
  const floor=(x,z,y,r=.3)=>{let m=0;for(const q of B)if(x>q.x0-r&&x<q.x1+r&&z>q.z0-r&&z<q.z1+r&&q.y1<=y+.02&&q.y1>m)m=q.y1;return m};
  const water=(x,z)=>city.isWater&&city.isWater(x,z);
  /** pushes the body out of boxes. Returns the hardest contact {q,n,v} or null */
  const hit={q:null,n:V(),v:0};
  function collide(){hit.q=null;hit.v=0;const p=S.pos,v=S.vel;for(const q of B){if(p.x<=q.x0-TR||p.x>=q.x1+TR||p.z<=q.z0-TR||p.z>=q.z1+TR)continue;const lo=p.y-TH+.05,hi=p.y+THEAD;if(hi<=q.y0||lo>=q.y1)continue;
      const l=p.x-(q.x0-TR),r=(q.x1+TR)-p.x,f=p.z-(q.z0-TR),g=(q.z1+TR)-p.z,u=q.y1-(p.y-TH),dn=p.y+THEAD-q.y0,m=Math.min(l,r,f,g,u,q.y0>1?dn:1e9);n.set(0,0,0);if(m===u)n.y=1;else if(m===dn)n.y=-1;else if(m===l)n.x=-1;else if(m===r)n.x=1;else if(m===f)n.z=-1;else n.z=1;
      const vn=-v.dot(n);if(q.kind!=='building'&&q.kind!=='rock'&&S.mode==='boost'){if(!S.plowT||S.plowT<=0){S.plowT=.12;W.plow(p)}continue}if(q.kind==='building'&&S.mode==='boost'&&m!==u&&vn>=0){S.push=(S.push||0)+.022;if(S.push>.22&&smashCd<=0){S.push=0;hit.q=q;hit.n.copy(n);hit.v=46;S.shoved=true;return hit}}if(q.kind==='building'&&S.mode!=='ground'&&vn>30&&smashCd<=0){hit.q=q;hit.n.copy(n);hit.v=vn;return hit}
      p.addScaledVector(n,m);if(vn>0){if(vn>hit.v){hit.v=vn;hit.n.copy(n);hit.q=q}v.addScaledVector(n,vn)}}return hit.q?hit:null}
  function act(id,dur,hitT){S.act={id,t:0,dur,hitT,done:false}}
  function update(dt,I,cam){if(!(dt>0))return;S.time+=dt;if(S.hp>=100&&S.tear>0)S.tear=Math.max(0,S.tear-dt*.03);S.takeT+=dt;S.landT+=dt;S.hurtT+=dt;S.plowT=(S.plowT||0)-dt;S.push=Math.max(0,(S.push||0)-dt*.25);lock-=dt;smashCd-=dt;S.through=Math.max(0,S.through-dt);if(!S.through)S.inside=null;const p=S.pos,v=S.vel;
    const cy=cam.yaw,cp=cam.pitch;S.aim.copy(cam.aim);const heavy=cam.heavy?1:0,fly=cam.fly||cam.aim;const pad=I.source==='pad',ml=Math.min(1,Math.hypot(I.mx,I.my)),guard=!S.dead&&lock<=.2&&I.dive&&(pad||S.mode==='ground')&&!S.act&&!S.held&&!I.zip&&!I.swing;S.guard=damp(S.guard||0,guard?1:0,guard?22:12,dt);if(S.guard<.02)S.guard=0;full=ml>.93?full+dt:Math.max(0,full-dt*4);const rush=pad?smooth(.25,1.1,full):0,wx=Math.sin(cy)*I.my-Math.cos(cy)*I.mx,wz=Math.cos(cy)*I.my+Math.sin(cy)*I.mx;S.moveX=wx;S.moveZ=wz;
    city.near(p.x,p.z,4,B);S.flung=Math.max(0,(S.flung||0)-dt);S.chill=Math.max(0,(S.chill||0)-dt*.45);const slow=1-.55*Math.min(1,S.chill||0);const can=!S.dead&&lock<=0&&!S.flung,fl=floor(p.x,p.z,p.y-TH+.6);S.floorY=fl;
    // ---- movement
    if(S.mode==='ground'){
      const top=slow*(can&&!S.beam?(I.swing?15:lerp(7.5,15,rush))*ml*(1-.6*S.guard):can?3*ml:0),k=S.act&&!S.act.move?0:1,tx=ml>0?wx/ml*top*k:0,tz=ml>0?wz/ml*top*k:0;
      if(!S.lunge){v.x=damp(v.x,tx,9,dt);v.z=damp(v.z,tz,9,dt)}v.y=0;p.x+=v.x*dt;p.z+=v.z*dt;collide();const g=floor(p.x,p.z,p.y-TH+.6);if(g>=p.y-TH-.4)p.y=damp(p.y,g+TH,20,dt);else S.mode='hover';
      if(I.jumpP&&can){armed=true;hold=0}if(armed){hold+=dt;S.charge=cl(hold/.45);if(!I.jump||hold>.75){const f=S.charge;armed=false;S.charge=0;S.mode='hover';S.takeT=0;v.y=lerp(15,58,f*f);p.y+=.15;S.boostLock=.35+f*.5;W.takeoff(p,f)}}
      if(fl<=.01&&!water(p.x,p.z))S.safe.copy(p)}
    else if(S.mode==='slam'){v.y=damp(v.y,-96,7,dt);{const e=W.lockPos();if(e){const T0=Math.max(.08,(p.y-S.floorY-TH)/90);v.x=damp(v.x,cl((e.x-p.x)/T0,-60,60),12,dt);v.z=damp(v.z,cl((e.z-p.z)/T0,-60,60),12,dt)}else{v.x=damp(v.x,S.aim.x*16,3,dt);v.z=damp(v.z,S.aim.z*16,3,dt)}}move(dt)}
    else{ // in the air
      S.boostLock=Math.max(0,(S.boostLock||0)-dt);const boost=can&&I.swing;S.boostT=boost?S.boostT+dt:0;
      if(boost){S.mode='boost';a.copy(fly);const hi=(S.jet?1.3:1)*(1+5.5*smooth(260,1700,p.y)),top=hi*lerp(48,100,smooth(.4,heavy?3.6:2.6,S.boostT))*(S.carry?.7:1)*slow*(1-cl(v.y/Math.max(20,v.length()),-1,1)*(heavy?.22:.12));a.addScaledVector(b.set(-Math.cos(cy),0,Math.sin(cy)),I.mx*.55);if(I.jump)a.y+=.5;if(pad?I.sink:I.dive)a.y-=.5;a.normalize();const s=v.length();
        if(s>6){d.copy(v).divideScalar(s);const an=Math.acos(cl(d.dot(a),-1,1)),r=lerp(heavy?3.6:5.2,heavy?1.45:2.2,cl(s/90))*dt;if(an>1e-4){d.lerp(a,Math.min(1,r/an)).normalize()}}else d.copy(a);const ns=s<top?Math.min(top,s+hi*(s<48?(heavy?85:150):heavy?20:34)*dt):damp(s,top,1.2,dt);v.copy(d).multiplyScalar(ns);if(ns>82&&!S.sonic){S.sonic=true;W.sonic(p,d)}if(ns<60)S.sonic=false}
      else if(S.flung&&!S.dead){S.mode='hover';S.sonic=false;const q=Math.exp(-.55*dt);v.x*=q;v.z*=q;v.y=v.y*q-15*dt;if(S.speed>16)W.flying(dt)}
      else{S.mode='hover';S.sonic=false;const sp=slow*lerp(22,46,rush)*(1-.6*S.guard)*(1+2*smooth(400,2500,p.y)),cp_=Math.asin(cl(fly.y,-1,1)),pt=pad?Math.sign(cp_)*Math.max(0,Math.abs(cp_)-.2)*1.25:0,vy=(I.jump&&can?17:0)-((pad?I.sink:I.dive)&&can?20:0)+Math.sin(cl(pt,-1.4,1.4))*I.my*sp;   // on a controller he flies where he looks
      const k=(v.length()>40?2.6:4.6)*(heavy?.62:1);v.x=damp(v.x,can?wx*sp:0,k,dt);v.z=damp(v.z,can?wz*sp:0,k,dt);v.y=damp(v.y,can?vy:-30,S.boostLock>0?1.6:k,dt)}
      if(S.pull&&!S.dead)v.addScaledVector(S.pull,dt);move(dt);if(S.dead)v.y-=20*dt}
    // the city limits: a soft wall far out over the water, and a ceiling
    const lim=(city.ext||city.size)+160;for(const k of['x','z'])if(Math.abs(p[k])>lim){const s=Math.sign(p[k]);p[k]=s*lim;if(v[k]*s>0)v[k]*=-.3}if(p.y>7600){p.y=7600;v.y=Math.min(0,v.y)}
    S.speed=v.length();const hs=Math.hypot(v.x,v.z);
    // facing: where he flies, or where he aims when a power is on
    const aimYaw=S.beam>.1||S.breath>.1||S.act?Math.atan2(S.aim.x,S.aim.z):Math.atan2(fly.x,fly.z),want=S.beam>.1||S.breath>.1||S.act?aimYaw:S.mode==='boost'?Math.atan2(v.x,v.z):S.mode==='hover'?(ml>.2?lerpA(aimYaw,Math.atan2(wx,wz),.35):aimYaw):ml>.15?Math.atan2(wx,wz):S.yaw;const dy=angd(S.yaw,want);if(!S.lunge)S.yaw+=dy*Math.min(1,dt*(S.mode==='boost'?9:7));
    S.bank=damp(S.bank,S.mode==='boost'?cl(-dy*3.2+I.mx*.5,-1.1,1.1):cl(I.mx*.22,-.3,.3)*(S.mode==='hover'?1:0),5,dt);S.pitch=damp(S.pitch,S.mode==='boost'?Math.atan2(v.y,Math.max(1,hs)):0,7,dt);
    powers(dt,I,can,wx,wz);
    if(water(p.x,p.z)&&p.y<TH+.2){p.y=TH+.2;v.y=Math.max(v.y,3);if(S.mode==='ground')S.mode='hover'}
    if(S.hp>0&&S.hurtT>5)S.hp=Math.min(100,S.hp+dt*9);if(!Number.isFinite(p.x+p.y+p.z+v.x+v.y+v.z))reset(S.safe)}
  const lerpA=(x,y,k)=>x+angd(x,y)*k;
  function move(dt){const p=S.pos,v=S.vel,m=v.length()*dt,high=p.y>300&&(p.y<5900||p.y>7000),k=high?1:Math.max(1,Math.ceil(m/.45));for(let i=0;i<k;i++){p.addScaledVector(v,dt/k);if(S.through>0){ // inside a building he has just broken into
        let inB=null;for(const q of B)if(q.kind==='building'&&p.x>q.x0&&p.x<q.x1&&p.z>q.z0&&p.z<q.z1&&p.y<q.y1&&p.y>q.y0)inB=q;if(i%6===5)city.near(p.x,p.z,4,B);if(!inB&&S.inside&&S.entered){W.smash(p,d.copy(v).normalize(),S.speedIn*.8,true);S.inside=null;S.entered=false;S.through=0;smashCd=.12}else if(inB){S.entered=true;S.inside=inB;S.through=Math.max(S.through,.1)}}
      else{if(k>1&&i%6===5)city.near(p.x,p.z,4,B);const c=collide();if(c&&c.v>30&&c.q.kind==='building'){if(S.shoved){S.shoved=false;v.copy(S.aim).multiplyScalar(46);if(v.dot(c.n)>-20)v.addScaledVector(c.n,-20-v.dot(c.n))}const sp=v.length();S.speedIn=sp;d.copy(v).divideScalar(sp);if(c.n.y>.5&&S.mode==='slam'){land(c.q.y1);return}
            const lot=W.smash(a.copy(p).addScaledVector(c.n,-TR),c.n,sp,false);if(c.n.y>.5){v.y=12;p.y=c.q.y1+TH+.3;return}v.multiplyScalar(.86);S.through=.35;S.entered=false;S.inside=c.q;smashCd=.1}
          else if(c&&c.v>14)W.bump(p,c.v)}
      const g=floor(p.x,p.z,p.y-TH+.7);if(p.y-TH<=g){if(S.mode==='slam'||(S.mode==='boost'&&v.y<-26)){land(g);return}p.y=g+TH;if(v.y<0){const f=-v.y;v.y=0;if(S.mode==='hover'&&!(water(p.x,p.z)&&g===0)){S.mode='ground';S.landT=0;S.landV=f;W.land(p,f)}else if(S.mode==='boost')W.scrape(p)}}}}
  function land(g){const p=S.pos;p.y=g+TH;const f=Math.max(40,-S.vel.y);S.mode='ground';S.landT=0;S.landV=f;S.vel.set(0,0,0);lock=.38;S.act=null;W.shock(p,f)}
  function powers(dt,I,can,wx,wz){if(W.own&&W.own(dt,I,can))return;
    const beam=can&&I.zip&&!S.hotLock&&!S.breathHold;S.beam=damp(S.beam,beam?1:0,beam?26:18,dt);if(!beam&&S.beam<.02)S.beam=0;S.lvl=cl((S.lvl||0)+(beam?dt/3:-dt*1.6));S.heat=cl(S.heat+(beam?dt/7.5:-dt/2.6));if(S.heat>=1){S.hotLock=true;W.hot()}if(S.hotLock&&S.heat<.3)S.hotLock=false;if(beam)W.beam(dt);
    const br=can&&I.trick&&!beam;S.breath=damp(S.breath,br?1:0,9,dt);if(!br&&S.breath<.03)S.breath=0;if(br)W.breath(dt);
    if(can&&(I.attackP||I.heavyP||I.reelP))buf={k:I.attackP?'p':I.heavyP?'h':'g',t:.25};if(buf&&(buf.t-=dt)<=0)buf=null;
    const A=S.act;if(A){A.t+=dt;if(A.id==='tear'&&!S.lunge){S.vel.set(0,0,0)}if(S.lunge){const L=S.lunge;L.t+=dt;const k=cl(L.t/L.dur);if(A.id==='tear'&&k<1&&S.mode==='ground'&&L.e.pos.y>S.pos.y+1.5)S.mode='hover';if(L.e){d.copy(L.e.pos);d.y=Math.max(d.y+(L.e.r||1),S.floorY+TH);d.addScaledVector(L.dir,-L.gap)}else d.copy(L.to);S.pos.lerpVectors(L.from,d,k*k*(3-2*k));S.vel.set(0,0,0);if(k>=1){S.vel.copy(L.dir).multiplyScalar(6);S.lunge=null}}
      if(!A.done&&A.t>=A.hitT){A.done=true;S.lunge=null;if(A.id==='clap')W.clap();else if(A.id==='tear')W.tear();else if(A.id==='lift'){S.held=W.grab();S.carry=!!S.held;if(!S.held)A.dur=A.t+.12}else if(A.id==='throw'){W.throw(S.held);S.held=null;S.carry=false}else W.punch(A.id)}
      if(A.t>=A.dur||A.done&&buf&&buf.k==='p'&&A.t>A.hitT+.12&&A.id!=='clap')S.act=null}
    if(!S.act&&buf&&can){const k=buf.k;buf=null;if(k==='g'||k==='p'&&S.held){if(S.held)act('throw',.5,.2);else{const f=W.pickup?W.pickup():null;if(f&&f.no){}else if(f){act('tear',1.35,.95);d.copy(f.pos).sub(S.pos);const L=d.length()||1;S.lunge={t:0,dur:.26,from:S.pos.clone(),dir:d.divideScalar(L).clone(),e:f,gap:f.gap}}else act('lift',.55,.24)}}else if(k==='h'){if(S.mode==='ground')act('clap',.85,.36);else if(S.pos.y-TH-S.floorY>3){S.mode='slam';S.vel.y=Math.min(S.vel.y,-30);if(S.held){W.throw(S.held);S.held=null;S.carry=false}W.slam()}else act('clap',.85,.36)}
      else{side=-side;S.combo=S.combo%4+1;act(S.combo===4?'upper':side>0?'punchR':'punchL',S.combo===4?.55:.4,S.combo===4?.22:.15);const e=W.target();if(e){d.copy(e.pos).sub(S.pos);const L=d.length();if(L>2.6){d.divideScalar(L);S.lunge={t:0,dur:S.act.hitT,from:S.pos.clone(),dir:d.clone(),e,gap:e.gap||1.6}}}}}}
  function hurt(dmg,dx,dz){if(S.dead||S.hurtT<.12)return false;if(S.guard>.5){W.block(dmg,dx,dz);dmg*=.1;S.hp=Math.max(1,S.hp-dmg);return false}S.hp-=dmg*(S.mode==='boost'?.45:1);S.tear=Math.min(1,(S.tear||0)+dmg*.0065);if(dmg>8){S.hurtT=0;S.vel.x+=dx*dmg*.5;S.vel.z+=dz*dmg*.5}else S.hurtT=Math.min(S.hurtT,.6);if(S.hp<=0){S.hp=0;S.dead=true;S.beam=S.breath=0;if(S.held){W.throw(S.held);S.held=null;S.carry=false}}return true}
  /** a blow that throws him: he flies, breaks walls on his way and catches himself after t seconds */
  function knock(x,y,z,t=.7){if(S.dead||S.guard>.5)return false;if(S.mode==='ground'){S.pos.y+=.25;y=Math.max(y,5)}S.mode='hover';S.vel.set(x,y,z);S.flung=t;S.act=null;S.lunge=null;S.hurtT=0;armed=false;S.charge=0;buf=null;return true}
  function reset(q,yaw){S.lvl=0;S.tear=0;S.pos.copy(q);S.safe.copy(q);if(yaw!==undefined)S.yaw=yaw;S.vel.set(0,0,0);Object.assign(S,{mode:'ground',hp:100,dead:false,act:null,beam:0,breath:0,heat:0,hotLock:false,carry:false,held:null,guard:0,flung:0,chill:0,pull:null,charge:0,pitch:0,bank:0,through:0,inside:null,lunge:null,hurtT:9,landT:9,takeT:9,boostLock:0,combo:0});armed=false;buf=null;lock=0;smashCd=0}
  return{S,update,hurt,knock,reset}}
