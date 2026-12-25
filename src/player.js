// Calder's body: a real rope, real momentum. Fixed 120 Hz steps. Nothing here draws anything.
import * as T from 'three';
import {V,cl,lerp,damp,angd,smooth} from './util.js';
export const G=17,HIP=.95,HEAD=.87,RAD=.38,MAXL=78;
const UP=V(0,1,0),a=V(),b=V(),c=V(),d=V(),e=V(),f=V(),o1=V(),h1={},h2={},boxes=[];
export function createPlayer(city,ev){ // ev(name,data): 'fire','miss','attach','release','jump','land','step','zip','wall','trick','bump'
  const S=city.spawn;
  const P={pos:V(S.x,S.y+HIP,S.z),vel:V(),yaw:S.yaw,mode:'ground',speed:0,moveX:0,moveZ:0,run:0,wallN:V(0,0,1),wallRun:false,wallDir:V(0,1,0),anchor:V(),hand:1,swingT:0,dive:0,trick:null,atk:null,dodge:null,hurtT:9,landT:9,landV:0,jumpT:9,zipT:0,zipTo:V(),vault:null,hp:100,dead:false,time:0,
    // extra, used by the lead only
    shot:null,pivots:[],L:0,tension:0,preview:{ok:false,p:V()},zipMark:{ok:false,p:V(),nx:0,nz:0},floorY:0,assist:false,flow:true,pv:V(),onFlow:false,theta:0,turn:0,swingN:0,auto:0,stride:0,chain:0,safe:V(S.x,S.y+HIP,S.z),frozen:false,lastHand:1,wallCd:0,coyote:0};
  let wrapCd=0,zipFrom=V(),zipD=0,zipV=0,scanT=0,vA=V(),vB=V(),lock=0,launchBuf=0,hold=0,side=1;

  // ---- world queries
  function floor(x,z,y,r=.22){let m=0;const L=boxes;for(let i=0;i<L.length;i++){const q=L[i];if(x>q.x0-r&&x<q.x1+r&&z>q.z0-r&&z<q.z1+r&&q.y1<=y+.02&&q.y1>m)m=q.y1}return m}
  /** push the body out of boxes; returns the strongest contact normal in `e`, or null */
  function collide(step){let hit=null,big=0;const L=boxes,p=P.pos;for(let k=0;k<2;k++)for(let i=0;i<L.length;i++){const q=L[i];if(p.x<=q.x0-RAD||p.x>=q.x1+RAD||p.z<=q.z0-RAD||p.z>=q.z1+RAD)continue;const lo=p.y-HIP+step,hi=p.y+HEAD;if(hi<=q.y0||lo>=q.y1)continue;
      const l=p.x-(q.x0-RAD),r=(q.x1+RAD)-p.x,n=p.z-(q.z0-RAD),s=(q.z1+RAD)-p.z,u=q.y1-(p.y-HIP),dn=(p.y+HEAD)-q.y0;let m=Math.min(l,r,n,s),ax=0;
      if(u<m&&u<1&&P.vel.y<=0)ax=1;else if(dn<m&&q.y0>.5)ax=2;
      if(ax===1){p.y=q.y1+HIP;if(P.vel.y<0)P.vel.y=0;continue}if(ax===2){p.y=q.y0-HEAD-.001;if(P.vel.y>0)P.vel.y*=-.2;continue}
      o1.set(0,0,0);if(m===l){p.x-=l;o1.x=-1}else if(m===r){p.x+=r;o1.x=1}else if(m===n){p.z-=n;o1.z=-1}else{p.z+=s;o1.z=1}
      const vn=P.vel.dot(o1);if(-vn>=big){big=-vn;hit=e.copy(o1)}if(vn<0)P.vel.addScaledVector(o1,-vn)}
    P.hitV=big;return hit}
  const clear=(p,q,pad=.25)=>{a.copy(q).sub(p);const l=a.length();if(l<.5)return true;a.divideScalar(l);return!city.ray(p,a,l-pad,h1)};
  const release=(leap)=>{if(P.mode==='swing'){P.mode='air';P.jumpT=0;P.pivots.length=0;P.tension=0;P.chain++;ev('release',leap)}P.shot=null};

  // ---- where would the next cable stick? The rope needs a real wall.
  const heading=V();
  function findAnchor(I,cam,out){heading.set(Math.sin(cam.yaw),0,Math.cos(cam.yaw));const hs=Math.hypot(P.vel.x,P.vel.z);if(hs>5){b.set(P.vel.x/hs,0,P.vel.z/hs);heading.lerp(b,.35).normalize()}
    const from=c.copy(P.pos);from.y+=.9;const rx=-heading.z,rz=heading.x;let best=-1e9,ok=false;const want=Math.abs(I.mx)>.35?Math.sign(I.mx):0;
    const free=P.pos.y-P.floorY; // room below
    for(const s of [side,-side])for(let i=0;i<(P.flow?7:5);i++){const az=[.22,.5,.8,1.1,1.42,1.9,2.5][i];for(let j=0;j<4;j++){const el=(P.flow?[.22,.5,.8,1.12]:[.42,.68,.93,1.15])[j]+(cam.pitch>0?cam.pitch*.35:0);const ch=Math.cos(el);
        d.set((heading.x*Math.cos(az)+rx*s*Math.sin(az))*ch,Math.sin(el),(heading.z*Math.cos(az)+rz*s*Math.sin(az))*ch);
        if(!city.ray(from,d,P.flow?125:MAXL,h2)||!h2.box||h2.box.kind==='prop'||h2.ny>.5||h2.t<7||P.flow&&h2.y<from.y+5)continue;
        const L=h2.t,up=h2.y-from.y,fw=(h2.x-from.x)*heading.x+(h2.z-from.z)*heading.z,lat=Math.abs((h2.x-from.x)*rx+(h2.z-from.z)*rz),low=h2.y-L-HIP; // lowest point of the arc
        let sc=-Math.abs(fw-lerp(13,26,cl(hs/35)))*.055-lat*.045-Math.abs(L-lerp(20,36,cl(hs/35)))*.035+Math.min(up,30)*.03;
        sc-=Math.max(0,2.5-low)*.22;sc-=Math.max(0,-(d.x*P.vel.x+d.y*P.vel.y+d.z*P.vel.z))*.018;if(want)sc+=s===want?.9:-.9;else if(s===side)sc+=.25;
        if(sc>best){best=sc;ok=true;out.set(h2.x+h2.nx*.06,h2.y,h2.z+h2.nz*.06);out.side=s}}}
    return ok}
  // ---- ledges for the zip: look through the camera, take the roof edge nearest to the middle of the view
  function findZip(cam,out){let best=1e9,ok=false;const cy=cam.yaw,cp=cam.pitch;for(let i=0;i<13;i++){const r=i===0?0:i<7?.09:.2,t=i*1.047+(i>6?.5:0),y=cy+Math.cos(t)*r*1.3,p=cp+Math.sin(t)*r+.02;d.set(Math.sin(y)*Math.cos(p),Math.sin(p),Math.cos(y)*Math.cos(p));
      if(!city.ray(cam.pos,d,95,h2)||!h2.box||h2.box.kind==='prop')continue;const q=h2.box,ty=q.y1;if(ty<4)continue;
      let x=h2.x,z=h2.z,nx=h2.nx,nz=h2.nz;if(h2.ny>.5){const l=x-q.x0,rr=q.x1-x,n=z-q.z0,s=q.z1-z,wx=P.pos.x,wz=P.pos.z;nx=nz=0;const cx=cl(wx,q.x0,q.x1),cz=cl(wz,q.z0,q.z1);if(Math.abs(wx-cx)>Math.abs(wz-cz)){x=cx;nx=Math.sign(wx-cx)||1}else{z=cz;nz=Math.sign(wz-cz)||1}}
      x-=nx*.3;z-=nz*.3;x=cl(x,q.x0+.3,q.x1-.3);z=cl(z,q.z0+.3,q.z1-.3);a.set(x-cam.pos.x,ty+1-cam.pos.y,z-cam.pos.z);const L=a.length();a.divideScalar(L);const ang=Math.acos(cl(a.x*Math.sin(cy)*Math.cos(cp)+a.y*Math.sin(cp)+a.z*Math.cos(cy)*Math.cos(cp),-1,1));
      f.set(x,ty+HIP,z);const D=f.distanceTo(P.pos);if(D<5||D>85||ang>.42)continue;const sc=ang+(i?.04:0)+D*.0008;if(sc>=best)continue;
      // nothing may stand on the ledge, and the line must be clear
      city.near(x,z,1,vBox);let blocked=false;for(const k of vBox)if(k!==q&&x>k.x0-.3&&x<k.x1+.3&&z>k.z0-.3&&z<k.z1+.3&&k.y1>ty+.4&&k.y0<ty+1.7)blocked=true;if(blocked)continue;
      b.set(x+nx*.8,ty+.7,z+nz*.8);if(!clear(P.pos,b,.6))continue;best=sc;ok=true;out.p.set(x,ty+HIP,z);out.nx=nx;out.nz=nz}
    out.ok=ok}
  const vBox=[],nHit=V();

  function startWall(n,run){P.mode='wall';P.wallN.copy(n);P.trick=null;P.shot=null;P.pivots.length=0;P.wallRun=run;const v=P.vel;a.copy(v).addScaledVector(n,-v.dot(n));const s=a.length();if(s>3)P.wallDir.copy(a).divideScalar(s);else P.wallDir.set(0,1,0);if(run&&P.wallDir.y<.25&&s<14)P.wallDir.y=.6,P.wallDir.normalize();P.vel.copy(P.wallDir).multiplyScalar(run?cl(s,9,26):0);P.wallT=0;ev('wall',run)}
  function land(){const v=-P.vel.y;P.landV=v;P.landT=0;P.mode='ground';P.trick=null;P.dive=0;P.shot=null;P.pivots.length=0;P.vel.y=0;P.coyote=.12;if(v>27){P.vel.multiplyScalar(.25);lock=.55}else if(v>16)P.vel.multiplyScalar(.8);P.chain=0;ev('land',v)}
  function jump(vy,fx=0,fz=0){P.vel.y=Math.max(P.vel.y,0)+vy;P.vel.x+=fx;P.vel.z+=fz;P.mode='air';P.jumpT=0;P.vault=null;P.coyote=0;ev('jump',vy)}

  let cam0=null,I0=null;
  function step(dt,I,cam){cam0=cam;I0=I;P.chainT=(P.chainT||0)-dt;
    P.time+=dt;for(const k of ['hurtT','landT','jumpT'])P[k]+=dt;lock-=dt;P.wallCd-=dt;launchBuf-=dt;P.coyote-=dt;const p=P.pos,v=P.vel;
    const cy=cam.yaw,ml=Math.min(1,Math.hypot(I.mx,I.my)),wx=Math.sin(cy)*I.my-Math.cos(cy)*I.mx,wz=Math.cos(cy)*I.my+Math.sin(cy)*I.mx; // camera-relative wish
    P.moveX=wx;P.moveZ=wz;city.near(p.x,p.z,5,boxes);const fl=floor(p.x,p.z,p.y-HIP+.5);P.floorY=fl;
    if(P.trick&&(P.trick.t+=dt)>=P.trick.dur){if(!P.trick.auto)ev('trick',P.trick.id);P.trick=null}
    if(P.dodge&&(P.dodge.t+=dt)>=P.dodge.dur)P.dodge=null;
    const can=lock<=0&&!P.dead&&!P.frozen&&!P.atk;

    if(P.mode==='ground'){
      P.run=damp(P.run,I.swing||I.sprint?1:0,6,dt);
      if(P.vault){const u=P.vault;u.t+=dt;const k=cl(u.t/u.dur);p.lerpVectors(vA,vB,k);p.y+=Math.sin(k*Math.PI)*.35;if(k>=1){P.vault=null}else{v.copy(vB).sub(vA).divideScalar(u.dur);return}}
      let top=can?lerp(6.6,11.5,P.run)*ml:0;if(P.dodge){const k=1-P.dodge.t/P.dodge.dur;v.x=P.dodge.x*lerp(3,12,k);v.z=P.dodge.z*lerp(3,12,k)}
      else if(!P.atk||!can){const tx=wx*top/(ml||1)*(ml>0?1:0),tz=wz*top/(ml||1)*(ml>0?1:0),hs=Math.hypot(v.x,v.z),ac=ml>.05&&top>0?(hs>top+1?9:34):(hs>9?14:30);const dx=tx-v.x,dz=tz-v.z,m=Math.hypot(dx,dz),q=Math.min(m,ac*dt);if(m>1e-4){v.x+=dx/m*q;v.z+=dz/m*q}}
      const hs=Math.hypot(v.x,v.z);if(hs>.6&&!P.atk){P.yaw+=angd(P.yaw,Math.atan2(v.x,v.z))*Math.min(1,dt*13)}
      v.y=0;p.x+=v.x*dt;p.z+=v.z*dt;const pre=hs,n=collide(.5);
      // steps and kerbs are smooth
      const g=floor(p.x,p.z,p.y-HIP+.52);if(g>=p.y-HIP-.35){p.y=damp(p.y,g+HIP,22,dt);P.coyote=.12}else if(P.coyote<=0){P.mode='air';P.jumpT=.3}
      P.stride+=hs*dt;if(P.stride>lerp(1.1,2.3,cl(hs/11))&&hs>1){P.stride=0;ev('step',hs)}
      if(n&&can){const wish=-(wx*n.x+wz*n.z);if(wish>.5&&pre>2.5){a.copy(n);a.set(-n.x,0,-n.z);const top=obstacleTop(p,n);
          if(top>.5&&top<=1.75&&roomOn(p,n,p.y-HIP+top)){vA.copy(p);vB.copy(p).addScaledVector(a,RAD*2+.55);vB.y=p.y+top;P.vault={t:0,dur:lerp(.42,.3,P.run)};P.vel.copy(a).multiplyScalar(pre);ev('jump',3);return}
          if(top>1.75&&P.run>.35&&P.wallCd<=0){v.set(a.x*2,9+pre*.35,a.z*2);startWall(a.copy(n),true);return}}}
      if(can&&I.jumpP){const s=P.run;jump(lerp(7.6,9.6,s),wx*1.5*s,wz*1.5*s)}
      else if(can&&I.jump&&hold>=0){hold+=dt}
      if(fl<=.01&&p.y<HIP+.3||Math.abs(v.y)<.1&&P.mode==='ground')if(!(p.y<HIP+.3&&city.isWater&&city.isWater(p.x,p.z)))P.safe.copy(p);
    }
    else if(P.mode==='air'){
      const s=v.length(),dv=damp(P.dive,I.dive&&can?1:0,6,dt);P.dive=dv;const gv=P.flow?(v.y>0?(P.jumpT<.22&&I.jump?12:18):v.y>-6?21:27):G*(P.jumpT<.22&&I.jump&&v.y>0?.62:1);v.y-=gv*dt;
      const dr=lerp(.0021,.0009,dv)*s;v.multiplyScalar(1-Math.min(.5,dr*dt)); // air drag: about 80 m/s at most in a dive
      if(P.flow&&can&&Math.hypot(v.x,v.z)>9){const q=lead(),yw=Math.atan2(v.x,v.z);let t=ml>.25?cl(angd(yw,Math.atan2(wx,wz))*1.8,-1.35,1.35):0;t=q?t*.35+q*.8:t;P.turn=damp(P.turn,t,6,dt);rotY(v,P.turn*dt)}else P.turn=damp(P.turn,0,6,dt);
      const st=can?lerp(8.5,11,dv):0,along=(v.x*wx+v.z*wz);const lim=along>26?.25:1;v.x+=wx*st*dt*lim;v.z+=wz*st*dt*lim;if(dv>.3)v.addScaledVector(b.set(Math.sin(cy)*.6,-1,Math.cos(cy)*.6),dv*5*dt);
      const hs=Math.hypot(v.x,v.z);if(hs>2)P.yaw+=angd(P.yaw,Math.atan2(v.x,v.z))*Math.min(1,dt*7);else if(ml>.2)P.yaw+=angd(P.yaw,Math.atan2(wx,wz))*Math.min(1,dt*6);
      if(I.swing||P.jumpT<1.2)skim(dt,wx,wz);const n=sweep(dt);
      if(P.shot){const q=P.shot;q.t+=dt;if(!I.swing)P.shot=null;else if(q.t>=q.dur){attach(q.to,q.hand)}}
      else if(I.swing&&can&&P.jumpT>.12&&!P.trickHold){if(!P.fired&&!(P.flow&&P.chainT>0&&v.y>1)){P.fired=true;if(!fire(I,cam)&&P.flow){P.fired=false;P.chainT=.18;v.y=Math.max(v.y,-60)}}}
      if(!I.swing)P.fired=false;
      if(P.mode==='air'&&n&&P.wallCd<=0&&can){const imp=P.hitV,wish=-(wx*n.x+wz*n.z);const tall=obstacleTop(p,n)>1.2;if(tall&&(P.flow?imp>Math.hypot(v.x,v.z)*.8+3||wish>.7:wish>.2||I.swing||imp>7)){if(imp>24&&!I.swing){ev('bump',imp);P.hurtT=0;v.multiplyScalar(.35)}startWall(a.copy(n),!!I.swing)}else if(imp>10)ev('bump',imp)}
      if(P.mode==='air'){const g=floor(p.x,p.z,p.y-HIP+.55);if(v.y<=0&&p.y-HIP<=g+.02){p.y=g+HIP;land()}}
      if(P.mode==='air'&&P.coyote>0&&I.jumpP)jump(8);
      if(I.trick&&!P.trick&&can&&P.mode==='air'&&!P.shot&&p.y-HIP-fl>7){const id=Math.abs(I.mx)>.5?1:I.my<-.4?2:I.dive?3:0;P.trick={id,t:0,dur:[.72,.7,.85,.9][id]}}
    }
    else if(P.mode==='swing'&&P.onFlow){P.swingT+=dt;stepFlow(dt,I,cam,wx,wz,ml,can,fl)}
    else if(P.mode==='swing'){
      P.swingT+=dt;P.dive=damp(P.dive,0,5,dt);v.y-=G*dt;const s=v.length();v.multiplyScalar(1-Math.min(.5,.0011*s*dt));
      const A=P.anchor;a.copy(p);a.y+=.75;b.copy(a).sub(A);let L=b.length();b.divideScalar(L); // b: from the pivot to the hand
      // the body pumps the swing: only along the arc, like legs on a real swing
      d.set(wx,0,wz);d.addScaledVector(b,-d.dot(b));v.addScaledVector(d,(P.assist?8:5)*dt);
      if(I.reel&&P.L>5){const nl=Math.max(5,P.L-9*dt);// reeling in does work: angular momentum is kept, so the swing speeds up
        const vr=v.dot(b);d.copy(v).addScaledVector(b,-vr);const k=Math.min(1.02,P.L/nl);if(d.length()<46)v.addScaledVector(d,k-1);P.L=nl;P.reeling=1}else P.reeling=0;
      {// the gauntlet's motor takes up line so the feet clear the street
        const cl0=P.assist?3:1.2,low=A.y-P.L-HIP-.75-fl;if(low<cl0&&P.swingT<2.5)P.L=Math.max(6,P.L-Math.min(P.assist?16:13,(cl0-low)*5)*dt)}
      skim(dt,wx,wz);const n=sweep(dt);a.copy(p);a.y+=.75;b.copy(a).sub(A);L=b.length();b.divideScalar(L);
      if(L>P.L){p.addScaledVector(b,P.L-L);const vr=v.dot(b);if(vr>0)v.addScaledVector(b,-vr);P.tension=G*Math.max(0,-b.y)+s*s/P.L}else P.tension=0;
      wrap(a);
      const hs=Math.hypot(v.x,v.z);if(hs>2.5)P.yaw+=angd(P.yaw,Math.atan2(v.x,v.z))*Math.min(1,dt*6);
      const g=floor(p.x,p.z,p.y-HIP+.55);
      if(n&&P.wallCd<=0&&can){const imp=P.hitV;P.pivots.length=0;if(imp>20){ev('bump',imp);P.hurtT=0;v.multiplyScalar(.5)}startWall(a.copy(n),true)}
      else if(p.y-HIP<=g+.02){p.y=g+HIP;const q=Math.max(0,-v.y);release(false);v.y=-q;land();P.run=1}
      else if(!I.swing||!can)release(false);
      else if(I.jumpP){release(true);const h=Math.max(1,Math.hypot(v.x,v.z));v.y+=P.assist?7.5:5;v.x+=v.x/h*2;v.z+=v.z/h*2;P.fired=true}
    }
    else if(P.mode==='wall'&&P.vault){const u=P.vault;u.t+=dt;const k=cl(u.t/u.dur);p.lerpVectors(vA,vB,k);p.addScaledVector(P.wallN,Math.sin(k*Math.PI)*u.out);v.copy(vB).sub(vA).divideScalar(u.dur);if(k>=1){P.vault=null;v.set(-P.wallN.x*2,I.swing?9:2,-P.wallN.z*2);if(I.swing&&u.wall){P.wallDir.set(0,1,0);v.set(0,9,0)}else{P.mode='air';P.jumpT=0;P.wallCd=.12;P.fired=true}}}
    else if(P.mode==='wall'){
      P.wallT+=dt;const n=P.wallN,want=!!I.swing&&can;P.wallRun=want;const base=want?.85:.5;let stand=base;for(const q of boxes)if(q.kind==='ledge'&&q.y1>p.y-HIP-.3&&q.y0<p.y+HEAD+(v.y>0?1.5:.3)&&p.x>q.x0-.9&&p.x<q.x1+.9&&p.z>q.z0-.9&&p.z<q.z1+.9){const dep=n.x>0?q.x1-q.x0:n.x<0?q.x1-q.x0:q.z1-q.z0;if(dep<2.2)stand=Math.max(stand,dep+.5)}
      
      // right along the wall as seen by someone facing it, and up
      const rx=n.z,rz=-n.x,fac=Math.sin(cy)*-n.x+Math.cos(cy)*-n.z; // facing the wall?
      let sd=wx*-rx+wz*-rz;sd=-(sd);const lat=wx*rx+wz*rz,upw=fac>-.25?(-(wx*n.x+wz*n.z)>.15||fac>.25?Math.max(I.my*(fac>.25?1:.4),-(wx*n.x+wz*n.z)):I.my):I.my;
      if(want){a.set(rx*lat*1.1,Math.abs(upw)>.1?upw:(Math.abs(lat)>.3?.12:P.wallDir.y),rz*lat*1.1);if(a.lengthSq()>.02){a.normalize();P.wallDir.lerp(a,Math.min(1,dt*5)).normalize()}let s=v.length();s=damp(s,P.wallDir.y>0?lerp(12,9.5,P.wallDir.y):14,1.1,dt);v.copy(P.wallDir).multiplyScalar(s)}
      else{const m=Math.min(1,Math.hypot(lat,upw));a.set(rx*lat*3,upw*3.2,rz*lat*3);if(m<.12||!can)a.set(0,0,0);v.lerp(a,Math.min(1,dt*9));if(v.lengthSq()>.05)P.wallDir.copy(v).normalize()}
      p.addScaledVector(v,dt);P.stride+=v.length()*dt;if(P.stride>(want?1.6:.8)){P.stride=0;ev('step',want?9:2)}
      P.yaw+=angd(P.yaw,Math.atan2(-n.x,-n.z))*Math.min(1,dt*10);
      d.copy(n).negate();c.copy(p);c.y-=want?0:.2;
      if(city.ray(c,d,3.6,h1)&&Math.abs(h1.ny)<.5&&(h1.nx*n.x+h1.nz*n.z)>.9){const k=(h1.box&&h1.box.kind==='ledge'?.55:stand)-h1.t;p.addScaledVector(n,k*Math.min(1,dt*14));P.wallD=cl(h1.t,.35,1)}
      else{ // past an edge
        const top=floor(p.x-n.x*1.3,p.z-n.z*1.3,p.y+1.2,.05);city.near(p.x-n.x*1.3,p.z-n.z*1.3,2,boxes);const tp=floor(p.x-n.x*1.4,p.z-n.z*1.4,p.y+1.2,.05);
        if(v.y>0&&tp>p.y-HIP-2.2){if(want&&v.y>7){P.mode='air';P.jumpT=0;v.y=Math.min(v.y,13)*.8;v.x-=n.x*6;v.z-=n.z*6;P.wallCd=.35;P.fired=true;ev('jump',8)}else{vA.copy(p);vB.set(p.x-n.x*(stand+.75),tp+HIP,p.z-n.z*(stand+.75));P.mode='ground';P.vault={t:0,dur:.42};v.set(-n.x*3,0,-n.z*3)}}
        else{P.mode='air';P.jumpT=.2;P.wallCd=.3;P.fired=false}}
      if(P.mode==='wall'&&!P.vault){for(const q of boxes)if(!(q.kind==='ledge'&&Math.min(q.x1-q.x0,q.z1-q.z0)<2.2)&&q.y0<p.y+HEAD&&q.y0>p.y&&p.x>q.x0-.1&&p.x<q.x1+.1&&p.z>q.z0-.1&&p.z<q.z1+.1&&v.y>0){const ty=q.y1+HIP+.1,room=!boxes.some(o=>o!==q&&p.x>o.x0-.1&&p.x<o.x1+.1&&p.z>o.z0-.1&&p.z<o.z1+.1&&o.y0<ty+HEAD&&o.y1>ty-HIP+.1);const out=n.x>0?q.x1-p.x:n.x<0?p.x-q.x0:n.z>0?q.z1-p.z:p.z-q.z0;
          if(room&&ty-p.y<5.5&&out<4){vA.copy(p);vB.copy(p);vB.y=ty;a.copy(vB);d.copy(n).negate();const wall=city.ray(a,d,2.4,h1)&&h1.t<2.2;P.vault={t:0,dur:cl((ty-p.y)*.11,.25,.5),out:out+.55,wall};ev('jump',4);break}v.y=0;p.y=q.y0-HEAD}
        if(p.y-HIP<=fl+.02&&v.y<=0){p.y=fl+HIP;P.mode='ground';P.coyote=.1;P.wallCd=.3}
        else if(can&&I.jumpP){const up=want?8.5:7;v.multiplyScalar(want?.75:0);v.x+=n.x*9;v.z+=n.z*9;v.y=Math.max(v.y,0)*.5+up;v.x+=wx*3;v.z+=wz*3;P.mode='air';P.jumpT=0;P.wallCd=.3;P.yaw=Math.atan2(v.x,v.z);P.fired=true;ev('jump',up)}
        else if(can&&I.dodgeP){P.mode='air';v.addScaledVector(n,3);P.wallCd=.5;P.jumpT=.3}}
    }
    else if(P.mode==='zip'){
      zipV=Math.min(46,zipV+95*dt);zipD-=zipV*dt;const tot=P.zipLen;P.zipT=cl(1-zipD/tot);d.copy(P.zipTo).sub(zipFrom);p.copy(zipFrom).addScaledVector(d,P.zipT);const u=P.zipT;p.y+=Math.sin(u*Math.PI)*tot*.035;v.copy(d).normalize().multiplyScalar(zipV);P.yaw+=angd(P.yaw,Math.atan2(d.x,d.z))*Math.min(1,dt*12);
      if(I.jumpP)launchBuf=.4;
      if(zipD<=0){p.copy(P.zipTo);if(launchBuf>0)launch(cam);else{P.mode='perch';v.set(0,0,0);P.landT=0;P.landV=4;P.perchT=0;ev('land',5)}}
    }
    else if(P.mode==='perch'){P.perchT+=dt;v.set(0,0,0);if(ml>.2)P.yaw+=angd(P.yaw,Math.atan2(wx,wz))*Math.min(1,dt*8);
      if(can&&I.jumpP){if(P.perchT<.3)launch(cam);else{jump(9.5,wx*7,wz*7)}}else if(P.perchT>.35&&ml>.35){P.mode='ground';P.coyote=.12}}

    if(can&&I.zipP&&P.zipMark.ok&&P.mode!=='zip'){if(P.mode==='swing')release(false);P.mode='zip';P.onFlow=false;P.shot=null;P.trick=null;P.vault=null;zipFrom.copy(p);P.zipTo.copy(P.zipMark.p);zipD=P.zipLen=zipFrom.distanceTo(P.zipTo);zipV=Math.max(12,v.length()*.7);P.zipT=0;ev('zip')}
    if(can&&I.dodgeP&&P.mode==='ground'&&!P.dodge){let x=wx,z=wz;const m=Math.hypot(x,z);if(m<.2){x=-Math.sin(P.yaw);z=-Math.cos(P.yaw)}else{x/=m;z/=m}P.dodge={t:0,dur:.46,x,z};ev('dodge')}
    // the map ends at the water: a firm wind pushes you back
    const lim=city.size;for(const k of ['x','z']){if(Math.abs(p[k])>lim){const s=Math.sign(p[k]);v[k]-=s*(Math.abs(p[k])-lim)*6*dt;if(Math.abs(p[k])>lim+45){p[k]=s*(lim+45);v[k]=Math.min(0,v[k]*s)*s}}}
    P.speed=v.length();if(P.mode!=='swing')P.swingT=0;
    scanT-=dt;if(scanT<=0){scanT=.07;P.preview.ok=P.mode==='air'||P.mode==='perch'?findAnchor(I,cam,P.preview.p):false;if(P.mode!=='zip')findZip(cam,P.zipMark)}
    if(!Number.isFinite(p.x+p.y+p.z+v.x+v.y+v.z)||p.y<-20)reset();
  }
  // legs push off a wall that comes too close: takes away only the speed INTO the wall, never adds any
  function skim(dt,wx,wz){P.skim=0;const p=P.pos,v=P.vel;for(let i=0;i<boxes.length;i++){const q=boxes[i];if(q.y1<p.y-.4||q.y0>p.y+1)continue;const qx=cl(p.x,q.x0,q.x1),qz=cl(p.z,q.z0,q.z1),dx=p.x-qx,dz=p.z-qz,D=Math.hypot(dx,dz);if(D<.05||D>4.8)continue;const nx=dx/D,nz=dz/D,vn=v.x*nx+v.z*nz;if(vn>=0)continue;
      const hs=Math.hypot(v.x,v.z);if(-vn>hs*.8||-(wx*nx+wz*nz)>.75)continue;const need=Math.min(60,vn*vn/(2*Math.max(.15,D-.75)));if(need<3)continue;const q2=Math.min(-vn,need*dt);v.x+=nx*q2;v.z+=nz*q2;if(D<1.6)P.skim=1}}
  // how far above the feet does the obstacle in direction -n reach?
  function obstacleTop(p,n){const x=p.x-n.x*(RAD+.25),z=p.z-n.z*(RAD+.25);let t=0;for(const q of boxes)if(x>q.x0-.05&&x<q.x1+.05&&z>q.z0-.05&&z<q.z1+.05&&q.y0<p.y+HEAD&&q.y1>p.y-HIP)t=Math.max(t,q.y1-(p.y-HIP));return t}
  function roomOn(p,n,y){const x=p.x-n.x*1.2,z=p.z-n.z*1.2;for(const q of boxes)if(x>q.x0-.2&&x<q.x1+.2&&z>q.z0-.2&&z<q.z1+.2&&q.y0<y+1.7&&q.y1>y+.1)return false;return true}
  // move in small pieces so that nothing is skipped at 60 m/s
  function sweep(dt){const m=P.vel.length()*dt,k=Math.max(1,Math.ceil(m/.3));let n=null,bv=0;for(let i=0;i<k;i++){P.pos.addScaledVector(P.vel,dt/k);if(k>1&&i%4===3)city.near(P.pos.x,P.pos.z,5,boxes);const h=collide(.02);if(h&&P.hitV>=bv){bv=P.hitV;n=nHit.copy(h)}}P.hitV=bv;return n}
  function fire(I,cam){const t=P.preview.p;const ok=findAnchor(I,cam,t);const hand=ok?t.side:-P.lastHand;if(!ok){if(!P.flow||P.time-(P.missAt||-9)>1.2){P.missAt=P.time;ev('miss',hand)}P.missT=0;return false}P.lastHand=hand;side=-hand;P.hand=hand;P.missT=9;const dist=t.distanceTo(P.pos);P.shot={t:0,dur:P.flow?cl(dist/420,.05,.15):cl(dist/190,.06,.4),to:t.clone(),hand};P.anchor.copy(t);P.trick=null;ev('fire',hand);return true}
  function attach(to,hand){P.mode='swing';P.shot=null;P.trick=null;P.swingT=0;P.anchor.copy(to);P.pivots.length=0;P.hand=hand;P.theta=-1;P.onFlow=false;if(P.flow){P.jerk=0;startFlow(cam0,I0);ev('attach',8);return}a.copy(P.pos);a.y+=.75;P.L=a.distanceTo(to);b.copy(a).sub(to).divideScalar(P.L);const v=P.vel,vr=v.dot(b);
    if(vr>0){const s0=v.length();v.addScaledVector(b,-vr);const s1=v.length();if(s1>.5){const keep=P.assist?.9:.45;v.multiplyScalar(lerp(s1,s0,keep)/s1)}P.jerk=vr}else P.jerk=0;ev('attach',P.jerk)}
  // the cable bends round corners: a new pivot where a wall gets in the way, dropped again when the line is free
  
  // ===== Flowing swing. The cable is drawn to a real wall, but the arc hangs from a point above the street, so it carries you down the road.
  const H=V(),dn=V(0,-1,0),rotY=(q,a)=>{const c=Math.cos(a),n=Math.sin(a),x=q.x*c+q.z*n;q.z=-q.x*n+q.z*c;q.x=x};
  const under=(x,y,z)=>{o1.set(x,y,z);return city.ray(o1,dn,y+5,h2)?h2.y:0};
  const freeAt=(yaw,len)=>{o1.set(Math.sin(yaw),0,Math.cos(yaw));c.copy(P.pos);return city.ray(c,o1,len,h2)&&Math.abs(h2.ny)<.5?h2.t:len};
  /** turn rate that leads round the walls ahead; 0 when the way is free. Keeps to the side with more room. */
  function lead(){const v=P.vel,hs=Math.hypot(v.x,v.z);if(hs<9)return 0;const y=Math.atan2(v.x,v.z);
    // the city ends at the quay: bend back inland before the water
    const wx_=P.pos.x+v.x*1.6,wz_=P.pos.z+v.z*1.6;if(city.isWater&&city.isWater(wx_,wz_)){const q=angd(y,Math.atan2(-P.pos.x,-P.pos.z));return Math.sign(q||1)*Math.min(2.4,.7+Math.abs(q)*1.6)}
    const L=cl(hs*1.15,14,42),m=freeAt(y,L),l=freeAt(y+.3,L),q=freeAt(y-.3,L);
    if(m>=L&&Math.min(l,q)>=L*.5)return 0;let best=0,bs=m+1;for(const k of [.35,.7,1.1,1.5])for(const z of [1,-1]){const t=freeAt(y+k*z,L)-k*4+(Math.sign(P.turn)===z?3:0);if(t>bs+2){bs=t;best=k*z}}
    if(!best)return(l-q)*.02;const u=1-Math.min(m,Math.min(l,q)*1.6)/L;return Math.sign(best)*cl(.5+Math.abs(best),0,1.6)*(.5+2.1*u)}
  function startFlow(cam,I){const p=P.pos,v=P.vel;let hs=Math.hypot(v.x,v.z);if(hs>7)H.set(v.x/hs,0,v.z/hs);else H.set(Math.sin(cam.yaw),0,Math.cos(cam.yaw));
    const S0=v.length(),S1=Math.max(S0,23),k=cl((S1-20)/28),L=lerp(21,33,k);let F=0;for(const q of [0,11,22,32]){const g=under(p.x+H.x*q,p.y,p.z+H.z*q);if(g<p.y-2)F=Math.max(F,g)}
    const room=p.y-HIP-F-3.2,dd=cl(5.5+Math.max(0,-v.y)*.34+Math.max(0,room-26)*.3,.4,Math.max(.4,Math.min(room,room>45?26:19))),th=Math.max(.14,Math.acos(cl(1-dd/L,-1,1)));
    P.fl=L;P.onFlow=true;P.pv.copy(p).addScaledVector(H,L*Math.sin(th));P.pv.y+=.75+L*Math.cos(th);
    // all speed is turned into the arc, none is lost
    d.copy(H).multiplyScalar(Math.cos(th));d.y=-Math.sin(th);b.copy(v).divideScalar(S0||1).lerp(d,.55).normalize();v.copy(b).multiplyScalar(S1);P.flowV=S1;P.swingN++}
  function stepFlow(dt,I,cam,wx,wz,ml,can,fl){const p=P.pos,v=P.vel;P.dive=damp(P.dive,0,6,dt);
    // steer: the whole arc turns with you
    let hs=Math.hypot(v.x,v.z),yw=Math.atan2(v.x,v.z),t=0;if(ml>.25)t=cl(angd(yw,Math.atan2(wx,wz))*2.3,-1.75,1.75)*Math.min(1,ml);const g0=lead();t=g0?(Math.abs(g0)>.7&&Math.sign(t)!==Math.sign(g0)?0:t*.35)+g0:t;P.turn=damp(P.turn,t,7,dt);const da=P.turn*dt;if(hs>3){rotY(v,da);a.copy(P.pv).sub(p);rotY(a,da);P.pv.copy(p).add(a)}
    let S0=v.length();v.y-=(v.y<0?27:17)*dt;S0=Math.max(v.length(),1);const want=I.reel?46:33;S0+=S0<want?(v.y<4?15:5)*dt:-(S0-want)*.16*dt;v.setLength(S0);
    const low=P.pv.y-P.fl-HIP-.75-fl;if(low<2.6)P.pv.y+=Math.min(26,(2.6-low)*9)*dt; // the arc lifts over cars and roofs
    skim(dt,wx,wz);const n=sweep(dt);const s1=v.length();
    a.copy(p);a.y+=.75;b.copy(a).sub(P.pv);const L=b.length();b.divideScalar(L);if(L>P.fl){p.addScaledVector(b,Math.max(P.fl-L,-14*dt));const vr=v.dot(b);if(vr>0){v.addScaledVector(b,-vr);const q=v.length();if(q>.5&&!n)v.multiplyScalar(Math.min(1.25,s1/q))}}
    hs=Math.hypot(v.x,v.z);const fr=((p.x-P.pv.x)*v.x+(p.z-P.pv.z)*v.z)/(hs||1);P.theta=Math.atan2(fr,Math.max(.1,P.pv.y-p.y-.75));P.tension=G*Math.max(0,-b.y)+s1*s1/P.fl*.8;P.L=a.copy(p).setY(p.y+.75).distanceTo(P.anchor);
    if(hs>2)P.yaw+=angd(P.yaw,Math.atan2(v.x,v.z))*Math.min(1,dt*9);
    const g=floor(p.x,p.z,p.y-HIP+.55),head=n?-(v.x*n.x+v.z*n.z):0;
    if(n&&P.wallCd<=0&&can&&P.hitV>hs*.75+4){startWall(a.copy(n),true);P.onFlow=false}
    else if(p.y-HIP<=g+.02){p.y=g+HIP;const q=Math.max(0,-v.y);out(false);v.y=-Math.min(q,8);land();P.run=1}
    else if(!can)out(false);else if(I.jumpP)out(true);
    else if(!I.swing)out(false);else if(P.theta>.98||P.swingT>.55&&P.theta>.25&&v.y<2.5||P.swingT>4){out(false);P.fired=false;P.chainT=.34}}
  /** let go: a short pull on the cable throws you up and out */
  function out(leap){const v=P.vel,rise=cl(P.theta/.8),hs=Math.max(1,Math.hypot(v.x,v.z)),q=v.length();P.onFlow=false;release(leap);if(rise>0){v.y+=(leap?8.5:4.2)*rise;const f=(leap?4.5:2.2)*rise;v.x+=v.x/hs*f;v.z+=v.z/hs*f;const hi=cl((P.pos.y-P.floorY-34)/40),cap=(leap?21:13.5)*(1-hi*.5);if(v.y>cap){const ex=v.y-cap;v.y=cap;const h2_=Math.hypot(v.x,v.z),add=Math.min(ex*.35,Math.max(0,44-h2_));v.x+=v.x/h2_*add;v.z+=v.z/h2_*add}}P.fired=leap||P.fired;P.chainT=leap?.5:.12;
    // a free turn of the body on a good, high release
    if(rise>.7&&q>25&&v.y>9&&P.pos.y-P.floorY>13&&(leap||++P.auto%3===0))P.trick={id:leap?(Math.abs(P.turn)>.5?1:2):[0,1,2][P.auto/3%3|0],t:-.1,dur:.82,auto:true}}
  const cx=V(),cy_=V();
  function wrap(hand){const A=P.anchor;wrapCd-=1/120;if(P.pivots.length){const q=P.pivots[P.pivots.length-1];cx.copy(A).sub(q.p);cy_.copy(hand).sub(A);const m=cx.length()*cy_.length();cx.cross(cy_);q.age+=1/120;
      if(!q.has){if(cx.length()>m*.03){q.n.copy(cx).normalize();q.has=true}else if(q.age>.5)q.has=true}
      if(q.has&&cx.dot(q.n)<=0&&clear(hand,q.p,.4)){P.pivots.pop();P.L=Math.max(hand.distanceTo(q.p),P.L+A.distanceTo(q.p)-.05);A.copy(q.p);wrapCd=.1;return}}
    if(wrapCd>0)return;
    d.copy(A).sub(hand);const l=d.length();if(l<3)return;d.divideScalar(l);if(!city.ray(hand,d,l-.5,h1)||!h1.box||P.pivots.length>5)return;const q=h1.box;
    // corner of the blocking box nearest to the straight line
    let bx=0,bz=0,by=0,bd=1e9;for(const x of [q.x0-.08,q.x1+.08])for(const z of [q.z0-.08,q.z1+.08]){const t=cl(((x-hand.x)*d.x+(z-hand.z)*d.z)/Math.max(1e-6,d.x*d.x+d.z*d.z),0,l),px=hand.x+d.x*t,pz=hand.z+d.z*t,m=Math.hypot(px-x,pz-z);if(m<bd){bd=m;bx=x;bz=z;by=hand.y+d.y*t}}
    // or over the roof edge
    if(q.y1<Math.max(A.y,hand.y)+.5){const t=cl((q.y1+.08-hand.y)/(Math.abs(d.y)<1e-4?1e-4:d.y),0,l),px=hand.x+d.x*h1.t,pz=hand.z+d.z*h1.t,m=Math.abs(hand.y+d.y*h1.t-q.y1);if(m<bd){bd=m;bx=px+h1.nx*.08;bz=pz+h1.nz*.08;by=q.y1+.08}}
    f.set(bx,by,bz);const seg=f.distanceTo(A),rem=P.L-seg;if(rem<2.5||seg<1.2)return;P.pivots.push({p:A.clone(),n:V(),has:false,age:0});A.copy(f);P.L=Math.max(rem,hand.distanceTo(A));wrapCd=.1;ev('wrap')}
  function launch(cam){d.set(Math.sin(cam.yaw)*.6+(P.zipTo.x-zipFrom.x)/P.zipLen*.4,0,Math.cos(cam.yaw)*.6+(P.zipTo.z-zipFrom.z)/P.zipLen*.4).normalize();P.pos.y+=.3;P.vel.set(d.x*21,11.5,d.z*21);P.mode='air';P.jumpT=0;P.fired=true;launchBuf=0;ev('jump',13)}
  function reset(at){const q=at||P.safe;P.pos.copy(q);P.pos.y+=.05;P.vel.set(0,0,0);P.mode='ground';P.shot=P.trick=P.vault=P.dodge=P.atk=null;P.pivots.length=0;P.tension=0;P.dive=0;P.coyote=.2;P.wallCd=0;lock=0}
  let acc=0;const once=['jumpP','jumpR','zipP','attackP','heavyP','dodgeP'],J={};
  return{P,reset,release,step,findAnchor,hold(t){lock=Math.max(lock,t)},
    update(dt,I,cam){Object.assign(J,I);acc=Math.min(acc+dt,.1);let n=0;while(acc>=1/120){acc-=1/120;step(1/120,J,cam);if(!n++)for(const k of once)J[k]=false}
      if(n===0)for(const k of once)if(I[k])pend[k]=true;if(n)for(const k in pend)delete pend[k];return n}}
}
const pend={};
