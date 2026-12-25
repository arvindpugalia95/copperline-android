// Heavy pieces: broken concrete that flies, tumbles, bounces, comes to rest and hits whatever is in the way, and road slabs that a blow pushes up.
// One instanced mesh for all of them. The small crumbs and the dust come from wreck.js.
import * as T from 'three';import {haze} from './env.js';import {V,cl,rr,rng} from './util.js';
const N=130,G=12.5;
/** a broken block: a cube with pushed-in corners and flat, sharp faces */
export function blockGeo(seed=3,jag=.34,flat=1){const g=new T.BoxGeometry(1,1,1,2,2,2).toNonIndexed(),p=g.attributes.position,R=rng(seed),m=new Map();for(let i=0;i<p.count;i++){const k=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>v.toFixed(2)).join();let o=m.get(k);if(!o)m.set(k,o=[1-R()*jag,1-R()*jag,1-R()*jag]);p.setXYZ(i,p.getX(i)*o[0],p.getY(i)*o[1]*flat,p.getZ(i)*o[2])}g.computeVertexNormals();return g}
export function createDebris(scene,city,H){ // H: {hit(p,r,v,c) what a fast piece strikes, sfx, puff(p,s)}
  const mat=haze(new T.MeshStandardMaterial({color:'#ffffff',roughness:.96,metalness:0,flatShading:true}),s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vL;').replace('#include <begin_vertex>','#include <begin_vertex>\nvL=position*3.+instanceMatrix[3].xyz*.0;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vL;float hh(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}').replace('#include <map_fragment>','{float a=hh(floor(vL*4.)),b=hh(floor(vL*11.)+3.);diffuseColor.rgb*=.72+.34*a+.22*b;if(b>.93)diffuseColor.rgb*=.45;}')});mat.name='debris';
  const mesh=new T.InstancedMesh(blockGeo(),mat,N);mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.setColorAt(0,new T.Color(1,1,1));mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true;mesh.count=0;mesh.visible=false;scene.add(mesh);
  const L=[];for(let i=0;i<N;i++)L.push({on:false,p:V(),v:V(),s:V(1,1,1),q:new T.Quaternion(),ax:V(0,1,0),w:0,life:0,rest:false,fl:0,ft:0,c:new T.Color(),pin:0,up:0,by:0});let it=0,sT=0;
  const B=[],m=new T.Matrix4(),q=new T.Quaternion(),t=V(),UP=V(0,1,0),e=new T.Euler();
  const CONC=[.31,.275,.24],ROAD=[.125,.115,.11];
  function get(){for(let k=0;k<N;k++){it=(it+1)%N;if(!L[it].on||L[it].rest&&L[it].life<14)return L[it]}it=(it+1)%N;return L[it]}
  const floor=(x,z,y)=>{let f=0;city.near(x,z,.2,B);for(const b of B)if(x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1&&b.y1<=y+.6&&b.y1>f)f=b.y1;return f};
  function piece(x,y,z,vx,vy,vz,s,col=CONC){const o=get();o.on=true;o.rest=false;o.pin=0;o.p.set(x,y,z);o.v.set(vx,vy,vz);o.s.set(s*rr(.8,1.5),s*rr(.35,.8),s*rr(.7,1.2));o.ax.set(rr(-1,1),rr(-1,1),rr(-1,1)).normalize();o.q.setFromAxisAngle(o.ax,rr(0,6));o.w=rr(-7,7)/(.6+s);o.life=rr(22,34);o.fl=floor(x,z,y);o.ft=0;const k=rr(.75,1.15);o.c.setRGB(col[0]*k,col[1]*k,col[2]*k);o.by=0;return o}
  /** n pieces thrown out of a wall or the ground along the normal */
  function burst(p,n,k,size,pw,col){for(let i=0;i<k;i++)piece(p.x+n.x*.6+rr(-1,1)*size,p.y+n.y*.6+rr(-.6,1)*size,p.z+n.z*.6+rr(-1,1)*size,n.x*pw*rr(.4,1.1)+rr(-.35,.35)*pw,n.y*pw*rr(.5,1)+rr(.1,.55)*pw,n.z*pw*rr(.4,1.1)+rr(-.35,.35)*pw,size*rr(.35,.95),col)}
  /** a ring of road slabs, broken loose and tilted outwards round the point of the blow */
  function crater(p,r,y=0){const n=Math.min(13,Math.round(5+r*1.3)),a0=rr(0,6);for(let i=0;i<n;i++){const a=a0+i/n*6.283+rr(-.12,.12),d=r*rr(.62,.86),x=p.x+Math.cos(a)*d,z=p.z+Math.sin(a)*d;if(city.isWater&&city.isWater(x,z)||Math.abs(floor(x,z,y+.4)-y)>.3)continue;const o=get();o.on=true;o.rest=true;o.pin=1;o.up=0;o.by=y;o.p.set(x,y,z);o.v.set(0,0,0);const w=r*rr(.34,.5);o.s.set(w,rr(.22,.36),w*rr(.7,1.05));e.set(0,-a+rr(-.2,.2),rr(.28,.62),'YXZ');o.q.setFromEuler(e);o.life=rr(34,46);const k=rr(.8,1.2);o.c.setRGB(ROAD[0]*k,ROAD[1]*k,ROAD[2]*k)}}
  function update(dt){let n=0;sT-=dt;const M=mesh.instanceMatrix.array,C=mesh.instanceColor.array;for(const o of L){if(!o.on)continue;o.life-=dt;if(o.life<=0){o.on=false;continue}
      if(!o.rest){o.v.y-=G*dt;const sp=o.v.length();o.p.addScaledVector(o.v,dt);if((o.ft-=dt)<=0){o.ft=.09;const f=floor(o.p.x,o.p.z,o.p.y+Math.max(0,-o.v.y*.1));o.fl=f}
        if(sp>9)H.hit(o.p,o.s.x*.6+.35,o.v,o);
        q.setFromAxisAngle(o.ax,o.w*dt);o.q.premultiply(q);const h=o.s.y*.42;if(o.p.y-h<o.fl){const wet=o.fl===0&&city.isWater&&city.isWater(o.p.x,o.p.z);if(wet){H.puff(o.p,o.s.x,1);o.on=false;continue}const v=-o.v.y;o.p.y=o.fl+h;if(v>5){H.puff(o.p,o.s.x);if(sT<=0&&o.s.x>.45){sT=.07;H.sfx('debris',cl(v/26,.15,.8),o.p)}}
          if(v>2.2){o.v.y=v*rr(.16,.32);o.v.x*=.62;o.v.z*=.62;o.w=(o.w*.5+Math.hypot(o.v.x,o.v.z)*.5*Math.sign(o.w||1))/(.5+o.s.x);o.ax.set(o.v.z,.1,-o.v.x).normalize()}else{o.v.y=0;const f=Math.exp(-5*dt);o.v.x*=f;o.v.z*=f;t.copy(UP).applyQuaternion(o.q);q.setFromUnitVectors(t,t.y<0?m_.copy(UP).negate():UP);o.q.premultiply(q.slerp(I,Math.exp(-9*dt)));o.w*=Math.exp(-8*dt);if(Math.abs(o.v.x)+Math.abs(o.v.z)<.15&&Math.abs(t.y)>.995)o.rest=true}}}
      else if(o.pin&&o.up<1)o.up=Math.min(1,o.up+dt*9);
      const k=cl(o.life/2.2),sink=(1-k)*o.s.y*1.3;m.compose(t.set(o.p.x,o.pin?o.by-.35+(.35+o.s.x*.20)*(1-(1-o.up)**2)-sink*1.6:o.p.y-sink,o.p.z),o.q,o.s);m.toArray(M,n*16);C[n*3]=o.c.r;C[n*3+1]=o.c.g;C[n*3+2]=o.c.b;n++}
    mesh.count=n;mesh.visible=n>0;if(n){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true}}
  const I=new T.Quaternion(),m_=V();
  return{mesh,list:L,piece,burst,crater,update,clear(){for(const o of L)o.on=false;mesh.count=0;mesh.visible=false},prime(v){mesh.visible=v;mesh.count=v?1:0},CONC,ROAD}}
