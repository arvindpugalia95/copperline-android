// Civilian traffic of Port Emberly: saloons, lantern taxis, delivery vans and harbour buses on the real streets. All designs are our own.
// Near cars are one instanced call per shape; one shared far shape also casts every shadow.
import * as T from 'three';
import {haze} from './env.js';
import {cl,lerp,rr,damp,angd,smooth} from './util.js';
import {createHalves,Rig,Mt,TW,PAR,machineMaterial,eul,mul,floorIn} from './army.js';
const PI=Math.PI,abs=Math.abs,sin=Math.sin,cos=Math.cos,min=Math.min,max=Math.max,sqrt=Math.sqrt,hyp=(a,b,c=0)=>Math.sqrt(a*a+b*b+c*c);
const N=32,NH=8,NT=N+NH,F0=8;                                            // rows; parts 8.. are the far shapes
const BODY=[.30,.22,0,5],TRIM=[.42,.8,0,0],DULL=[.85,.05,0,-1],GLASS=[.10,.85,0,-1],LAMP=[.5,0,1.5,0],STOP=[.5,0,1.5,7],TL=[.5,0,2.4,8],TR=[.5,0,2.4,9],CREAMP=[.36,.12,0,-1];
const DARK='#17161a',STEEL='#85807a',GL='#3a4a52',CREAM='#e4d8bc',WARM='#fff0cc',RED='#ff2c16',AMB='#ff9a2c';
const TYPES={car:{L:2.2,W:.93,H:1.45,wb:2.7,wr:.33,zf:1.38,zr:-1.32,xw:.83,hp:60,m:1},taxi:{L:2.2,W:.93,H:1.45,wb:2.7,wr:.33,zf:1.38,zr:-1.32,xw:.83,hp:60,m:1},van:{L:2.45,W:.98,H:2.1,wb:3.05,wr:.36,zf:1.55,zr:-1.5,xw:.86,hp:80,m:1.6},bus:{L:4.7,W:1.24,H:3,wb:5.4,wr:.47,zf:3.0,zr:-2.5,xw:1.06,hp:150,m:3.4}};

function wheels(R,t,first){const k=TYPES[t];let w=first;for(const z of[k.zf,k.zr])for(const q of[-1,1]){R.pivot(w,q*k.xw,k.wr,z);const M=Mt(q*k.xw,k.wr,z,0,0,PI/2),r=k.wr;R.lathe([[r*.55,-.10],[r*.94,-.10],[r,-.06],[r,.06],[r*.94,.10],[r*.55,.10]],12,M,w,DARK,DULL);const e=M.clone().multiply(Mt(0,q*-.075,0,q<0?0:PI,0,0));R.lathe([[r*.64,.0],[r*.56,.03],[r*.30,.015],[0,.045]],10,e,w,STEEL,TRIM);w++}}
/** saloon: long bonnet, sloping tail. Part 5 is the taxi's roof lantern. */
function carGeo(){const R=new Rig();for(let i=0;i<9;i++)R.pivot(i,0,0,0);const W=.90,s=(z,w,y0,yb,yt,c=.05)=>({z,p:[[0,y0],[w*.86,y0],[w*.98,y0+.10],[w,yb*.84+.05],[w*.985,yb],[w*.95,yb+(yt-yb)*.6],[w*.78,yt],[w*.42,yt+c*.7],[0,yt+c]]});
  R.skin([s(-2.19,.68,.42,.60,.72,.02),s(-2.12,.78,.34,.62,.80),s(-1.9,.86,.28,.64,.87),s(-1.3,W,.25,.66,.90),s(-.4,W,.24,.66,.90,.03),s(.95,W,.24,.65,.90,.06),s(1.5,.87,.25,.64,.87,.075),s(1.95,.81,.29,.61,.79,.065),s(2.13,.72,.36,.58,.72,.04),s(2.2,.60,.42,.56,.66,.02)],null,0,'#ffffff',BODY);
  const c=(z,wb,wt,y,k)=>({z,p:[[0,.88],[wb,.88],[lerp(wb,wt,.5)+.012,lerp(.88,y,.5)],[wt+.02,y-.07],[wt*.86,y-.012],[wt*.4,y+k],[0,y+k*1.2]]});
  R.skin([c(-1.80,.70,.58,.90,0),c(-1.08,.78,.60,1.35,.03),c(-.62,.80,.635,1.42,.035),c(-.40,.805,.64,1.43,.035),c(-.30,.805,.642,1.432,.035),c(.05,.81,.645,1.435,.03),c(.34,.80,.62,1.40,.03),c(.96,.75,.58,.92,0)],null,0,'#ffffff',BODY,(x,y,z,nx,ny)=>y>.91&&y<1.37&&ny<.88&&!(abs(z+.35)<.06&&abs(nx)>.5)&&!(z<-1.08&&abs(nx)>.45)?[GL,GLASS]:0);
  for(const q of[1,-1]){const V=[],d=.012*q,a=[q*.752+d,.93,.86],b=[q*.752+d,.93,.98],e=[q*.635+d,1.36,.40],f=[q*.635+d,1.36,.30];q>0?V.push(...a,...f,...b,...b,...f,...e):V.push(...a,...b,...f,...b,...e,...f);const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(V,3));R.add(g,null,0,'#ffffff',BODY)}
  for(const q of[1,-1]){R.ball(.10,8,Mt(q*.55,.63,2.13,0,0,0,1.15,.9,.5),0,WARM,LAMP);R.box(.16,.06,.05,.015,Mt(q*.60,.47,2.13),0,AMB,q>0?TL:TR);R.box(.26,.11,.05,.02,Mt(q*.55,.70,-2.16),0,RED,STOP);R.box(.12,.07,.05,.015,Mt(q*.62,.58,-2.15),0,AMB,q>0?TL:TR);
    R.box(.14,.09,.09,.03,Mt(q*.93,.98,.70),0,'#ffffff',BODY);R.box(.016,.03,.17,.006,Mt(q*.912,.76,.05),0,STEEL,TRIM);R.box(.016,.03,.17,.006,Mt(q*.905,.76,-.85),0,STEEL,TRIM);R.box(.016,.02,2.0,.006,Mt(q*.905,.42,.02),0,STEEL,TRIM);
    for(const z of[1.38,-1.32]){R.cyl(.395,.395,.05,12,Mt(q*.885,.34,z,0,0,PI/2),0,'#0b0b0d',DULL);R.add(new T.TorusGeometry(.40,.035,4,9,PI),Mt(q*.885,.33,z,0,PI/2),0,'#ffffff',BODY)}}
  R.box(1.45,.10,.09,.035,Mt(0,.36,2.18),0,STEEL,TRIM);R.box(1.5,.10,.09,.035,Mt(0,.40,-2.2),0,STEEL,TRIM);R.box(.70,.15,.04,.015,Mt(0,.55,2.19),0,'#0e0e10',DULL);for(let i=0;i<3;i++)R.box(.70,.014,.05,.004,Mt(0,.51+i*.045,2.2),0,STEEL,TRIM);R.box(.46,.12,.03,.01,Mt(0,.55,-2.2),0,CREAM,DULL);R.box(1.4,.10,3.6,.04,Mt(0,.25,0),0,'#101012',DULL);
  wheels(R,'car',1);
  // taxi: round lantern in a small cage, cream band on the doors
  R.lathe([[.0,-.02],[.15,-.02],[.16,.02],[.13,.03]],12,Mt(0,1.49,-.05),5,DARK,DULL);R.lathe([[.11,.03],[.135,.10],[.11,.19],[.05,.225],[0,.23]],12,Mt(0,1.49,-.05),5,AMB,[.5,0,2.3,0]);for(let i=0;i<4;i++){const a=i*PI/2+.4;R.rod([sin(a)*.145,1.50,cos(a)*.145-.05],[sin(a)*.05,1.735,cos(a)*.05-.05],.009,4,5,DARK,DULL)}
  for(const q of[1,-1])R.box(.012,.12,1.9,.004,Mt(q*.913,.60,-.02),5,CREAM,CREAMP);return R.build(NT,.55)}
/** delivery van: blunt nose, high box, cream lower band */
function vanGeo(){const R=new Rig();for(let i=0;i<9;i++)R.pivot(i,0,0,0);const s=(z,w,y0,yt,wt,cr=.05)=>({z,p:[[0,y0],[w*.86,y0],[w,y0+.10],[w,.62],[w,.98],[lerp(w,wt,.55),lerp(.98,yt,.55)],[wt,yt-.10],[wt*.88,yt-.01],[wt*.45,yt+cr],[0,yt+cr]]});
  R.skin([s(-2.38,.86,.40,1.90,.78,.03),s(-2.30,.92,.30,2.0,.83),s(-1.4,.95,.27,2.05,.85),s(-.1,.95,.26,2.06,.85),s(.55,.95,.26,2.05,.84),s(.68,.95,.26,2.04,.84),s(1.20,.94,.26,1.93,.80),s(1.80,.92,.27,1.20,.78,.04),s(2.20,.87,.31,1.02,.74,.03),s(2.36,.78,.40,.90,.66,.02)],null,0,'#ffffff',BODY,(x,y,z,nx,ny,nz)=>z>1.2&&z<1.8&&y>1.08&&ny<.9||z>.68&&z<1.2&&y>1.02&&y<1.86&&abs(nx)>.5?[GL,GLASS]:y<.62&&abs(nx)>.6?[CREAM,CREAMP]:0);
  for(const q of[1,-1]){R.box(.24,.17,.08,.04,Mt(q*.60,.78,2.34),0,WARM,LAMP);R.box(.10,.12,.06,.02,Mt(q*.77,.78,2.28),0,AMB,q>0?TL:TR);R.box(.10,.34,.05,.02,Mt(q*.80,1.0,-2.36),0,RED,STOP);R.box(.10,.12,.05,.02,Mt(q*.80,.74,-2.36),0,AMB,q>0?TL:TR);R.box(.12,.22,.10,.03,Mt(q*1.03,1.28,1.18),0,DARK,DULL);R.box(.02,.03,1.5,.008,Mt(q*.955,1.12,-.95),0,STEEL,TRIM);for(const z of[1.55,-1.5])R.cyl(.43,.43,.05,12,Mt(q*.935,.37,z,0,0,PI/2),0,'#0b0b0d',DULL)}
  R.box(1.6,.13,.10,.04,Mt(0,.40,2.36),0,DARK,DULL);R.box(1.6,.13,.10,.04,Mt(0,.42,-2.40),0,DARK,DULL);R.box(.80,.16,.04,.015,Mt(0,.62,2.37),0,'#0e0e10',DULL);R.box(.02,1.35,.02,.006,Mt(0,1.18,-2.40),0,DARK,DULL);for(const x of[-.42,.42])R.box(.5,.42,.02,.01,Mt(x,1.55,-2.385),0,GL,GLASS);R.box(.46,.12,.03,.01,Mt(0,.62,-2.41),0,CREAM,DULL);R.box(1.5,.1,4,.04,Mt(0,.27,0),0,'#101012',DULL);for(const x of[-.5,.5])R.box(.05,.05,2.2,.02,Mt(x,2.15,-.8),0,DARK,DULL);
  wheels(R,'van',1);return R.build(NT,.5)}
/** harbour bus: round-ended, two-colour, tall windows, a lamp-lit route board without words */
function busGeo(){const R=new Rig();for(let i=0;i<9;i++)R.pivot(i,0,0,0);const s=(z,w,yt,y0=.38)=>({z,p:[[0,y0],[w*.9,y0],[w,y0+.12],[w,.95],[w,1.22],[w*.985,2.18],[w*.95,yt-.22],[w*.72,yt-.04],[0,yt]]}),st=[s(-4.68,.84,2.62,.5),s(-4.58,1.02,2.78),s(-4.2,1.18,2.90)],P=[-3.95,-2.75,-2.6,-1.4,-1.25,-.05,.10,1.30,1.45,2.65,2.80,3.55];for(const z of P)st.push(s(z,1.22,2.95));st.push(s(3.70,1.21,2.94),s(4.30,1.16,2.88),s(4.58,1.0,2.74),s(4.70,.80,2.50,.5));
  const pil=z=>{for(let i=1;i<P.length;i+=2)if(z>P[i]&&z<(P[i+1]??3.7))return true;return z<P[0]&&z>-4.2};
  R.skin(st,null,0,'#ffffff',BODY,(x,y,z,nx,ny,nz)=>y>1.22&&y<2.2&&ny<.6&&!pil(z)&&(abs(nx)>.6||z>3.6||z<-4.1)?[GL,GLASS]:y>2.2?[CREAM,CREAMP]:y>.96&&y<1.21?[CREAM,CREAMP]:0);
  for(const q of[1,-1]){R.ball(.14,9,Mt(q*.72,.86,4.62,0,0,0,1,1,.5),0,WARM,LAMP);R.box(.12,.10,.06,.02,Mt(q*.94,.86,4.52),0,AMB,q>0?TL:TR);R.box(.12,.30,.06,.02,Mt(q*.86,1.0,-4.60),0,RED,STOP);R.box(.12,.10,.06,.02,Mt(q*.86,.76,-4.60),0,AMB,q>0?TL:TR);R.box(.08,.34,.16,.03,Mt(q*1.36,1.9,4.05),0,DARK,DULL);R.rod([q*1.18,2.2,4.1],[q*1.36,2.1,4.05],.02,4,0,DARK,DULL);for(const z of[3.0,-2.5])R.cyl(.58,.58,.05,14,Mt(q*1.20,.50,z,0,0,PI/2),0,'#0b0b0d',DULL)}
  for(const z of[1.95,-3.35])R.box(.03,1.75,1.05,.02,Mt(-1.225,1.38,z),0,DARK,DULL),R.box(.035,1.45,.42,.02,Mt(-1.232,1.45,z-.25),0,GL,GLASS),R.box(.035,1.45,.42,.02,Mt(-1.232,1.45,z+.25),0,GL,GLASS);
  R.box(1.3,.24,.05,.02,Mt(0,2.42,4.58,-.25),0,'#ffcf80',[.5,0,1.1,0]);R.box(2.1,.16,.12,.05,Mt(0,.48,4.68),0,STEEL,TRIM);R.box(2.1,.16,.12,.05,Mt(0,.50,-4.68),0,STEEL,TRIM);R.box(1.2,.42,.05,.02,Mt(0,.95,-4.68),0,DARK,DULL);R.box(1.5,.22,2.2,.08,Mt(0,3.02,-1.4),0,CREAM,CREAMP);R.box(2.1,.1,8.6,.04,Mt(0,.40,0),0,'#101012',DULL);
  wheels(R,'bus',1);return R.build(NT,.4)}
/** far shapes of all three in one mesh: parts 8, 9, 10. Unused ones collapse to nothing. */
function farGeo(){const R=new Rig();for(let i=0;i<F0+3;i++)R.pivot(i,0,0,0);
  const W=(p,z,w,r)=>{for(const k of z)for(const q of[1,-1])R.cyl(r,r,.2,6,Mt(q*w,r,k,0,0,PI/2),p,DARK,DULL)};
  const s=(z,w,y0,yb,yt)=>({z,p:[[0,y0],[w,y0],[w,yb],[w*.82,yt],[0,yt+.03]]});R.skin([s(-2.18,.74,.36,.62,.78),s(-1.6,.9,.26,.66,.90),s(1.0,.9,.26,.66,.92),s(2.18,.70,.34,.58,.70)],null,F0,'#ffffff',BODY);const c=(z,wb,wt,y)=>({z,p:[[0,.88],[wb,.88],[wt,y],[0,y+.03]]});R.skin([c(-1.8,.70,.56,.9),c(-1.0,.79,.62,1.38),c(.3,.80,.62,1.42),c(.96,.75,.56,.92)],null,F0,'#ffffff',BODY,(x,y,z,nx,ny)=>ny<.86?[GL,GLASS]:0);
  const v=(z,w,wt,y)=>({z,p:[[0,.3],[w,.3],[w,1.0],[wt,y-.05],[0,y]]});R.skin([v(-2.38,.9,.80,1.98),v(.68,.95,.84,2.1),v(1.2,.94,.80,1.95),v(1.8,.92,.78,1.22),v(2.36,.80,.68,.92)],null,F0+1,'#ffffff',BODY,(x,y,z,nx,ny)=>z>.68&&z<1.8&&y>1.05&&ny<.9?[GL,GLASS]:0);
  const b=(z,w,y)=>({z,p:[[0,.4],[w,.4],[w,1.22],[w,2.2],[w*.8,y],[0,y]]});R.skin([b(-4.65,.95,2.75),b(-4.2,1.2,2.95),b(4.2,1.18,2.92),b(4.68,.92,2.65)],null,F0+2,'#ffffff',BODY,(x,y,z,nx,ny)=>y>1.22&&y<2.2&&ny<.6?[GL,GLASS]:y>2.2?[CREAM,CREAMP]:0);
  W(F0,[1.38,-1.32],.84,.33);W(F0+1,[1.55,-1.5],.88,.36);W(F0+2,[3,-2.5],1.12,.47);
  for(const[p,y,zf,zr,x]of[[F0,.64,2.17,-2.17,.55],[F0+1,.80,2.37,-2.39,.62],[F0+2,.88,4.66,-4.64,.74]])for(const q of[1,-1]){R.add(new T.PlaneGeometry(.3,.15),Mt(q*x,y,zf+.03),p,WARM,LAMP);R.add(new T.PlaneGeometry(.3,.15),Mt(q*x,y+.08,zr-.03,0,PI),p,RED,STOP)}
  return R.build(NT,.6)}

const PAINT=['#7c2f22','#38505c','#c9bda4','#2c2e33','#5f6b4e','#a8703a','#8a8f92','#4a3350','#b8a27a','#23413c','#93584a','#d8d2c4'],VANP=['#c8bca2','#5a7078','#8a4a30','#54604c','#b0a898'],BUSP=['#2f5d62','#8a3a2a','#3f4f7a'],TAXI='#5a2c4a';
const Vt=new T.Vector3(),Vn=new T.Vector3(),Va=new T.Vector3(),Vb=new T.Vector3(),Qx=new T.Quaternion(),Qy=new T.Quaternion(),Mx=new T.Matrix4(),Sx=new T.Vector3(),EU=new T.Euler(),UPV=new T.Vector3(0,1,0),VC=new T.Color(),noop=()=>{};

export function createTraffic(scene,city,hooks={}){
  const H={sfx:noop,eject:noop,down:noop,spark:noop,boom:noop,...hooks},data=new Float32Array(TW*NT*4),tB=new T.DataTexture(data,TW,NT,T.RGBAFormat,T.FloatType);tB.needsUpdate=true;
  const {rm,rd}=machineMaterial({value:tB},city.sunPatch),mk=(g,cast)=>{const o=new T.Mesh(g,rm);o.customDepthMaterial=rd;o.castShadow=cast;o.receiveShadow=true;o.frustumCulled=false;o.visible=false;scene.add(o);return o};
  const near={car:mk(carGeo(),false),van:mk(vanGeo(),false),bus:mk(busGeo(),false)},far=mk(farGeo(),true);let nFar=0,nCast=0;far.onBeforeShadow=()=>{far.geometry.instanceCount=nCast};far.onAfterShadow=()=>{far.geometry.instanceCount=nFar};
  const bm=new T.MeshBasicMaterial({color:'#0d0a10',transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});bm.name='tblob';haze(bm,s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>','#include <begin_vertex>\nvQ=position.xz*2.;');s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vQ;').replace('#include <opaque_fragment>','{vec2 a=abs(vQ);float q=max(0.,1.-pow(a.x*a.x*a.x+a.y*a.y*a.y,.3333));diffuseColor.a=q*q*(3.-2.*q)*.78;}\n#include <opaque_fragment>')});
  const blob=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-PI/2),bm,N);blob.frustumCulled=false;blob.renderOrder=1;blob.count=0;blob.visible=false;scene.add(blob);

  const halves=createHalves(data,N,NH,city,{...H,dust:hooks.dust||noop,smoke:hooks.smoke});
  // ---- street net of the island he is on
  const SX=[],SZ=[];let dist=0;const net=l=>{SX.length=SZ.length=0;for(const s of l||[])if(s.w>7)(s.axis==='z'?SX:SZ).push(s);SX.sort((a,b)=>a.c-b.c);SZ.sort((a,b)=>a.c-b.c)};net(city.streets);
  const ST=ax=>ax?SZ:SX,laneOf=(s,t)=>t==='bus'?cl(s.w*.17,1.55,2.4):cl(s.w*.185,1.75,3.0);     // ax 0: street runs along z, 1: along x
  const list=[],pool=[];let time=0,first=true,gate=0,hornT=2;const danger={x:0,z:0,r:0,t:0},tmp=[],RH={};
  for(let i=0;i<N;i++)pool.push({row:i,used:false,type:'car',g:'car',pos:new T.Vector3(),vel:new T.Vector3(),yaw:0,r:1.6,alive:false,gap:2.6,hp:0,state:'off',ax:0,si:0,dir:1,t:0,lane:2,lat:0,latT:0,v:0,vmax:12,acc:0,steer:0,wheel:0,roll:0,pitch:0,rollV:0,pitchV:0,dive:0,brake:0,sig:0,turn:null,tu:0,next:0,stop:0,wait:0,obs:1e9,obT:0,scare:0,honk:0,ice:0,iceT:0,frozen:false,flash:0,paint:new T.Color(),
    p0x:0,p0z:0,p1x:0,p1z:0,p2x:0,p2z:0,nax:0,nsi:0,ndir:1,q:new T.Quaternion(),w:new T.Vector3(),R:new Float64Array(9),bx:[],age:0,sink:0,land:false,rest:false,burn:0,heat:0,left:false,uT:0,smk:0,mood:0});
  const take=()=>{for(const e of pool)if(!e.used)return e;return null},release=e=>{e.used=false;e.alive=false;e.state='off';const i=list.indexOf(e);if(i>=0)list.splice(i,1)};
  const px=e=>e.ax?e.t:ST(0)[e.si].c-e.dir*(e.lane+e.lat),pz=e=>e.ax?ST(1)[e.si].c+e.dir*(e.lane+e.lat):e.t;   // keep right: right of +z is -x, right of +x is +z
  const heading=(ax,dir)=>ax?dir*PI/2:dir>0?0:PI;
  const green=(i,j,ax)=>{const p=(time+i*3.7+j*5.3)%19;return ax?p>9.5&&p<17.3:p<7.8};
  // crossings of the present street, in driving direction
  function nextCross(e){const O=ST(1-e.ax);let b=-1,bd=1e9;for(let k=0;k<O.length;k++){const d=(O[k].c-e.t)*e.dir;if(d>1&&d<bd){bd=d;b=k}}e.next=b;return bd}
  const inStreet=(ax,si,t)=>{const s=ST(ax)[si];return t>=s.a-4&&t<=s.b+4};
  function clearSpot(x,z,r){city.near(x,z,r,tmp);for(let i=0;i<tmp.length;i++)if(tmp[i].y0<2&&tmp[i].y1>.5)return false;return !(city.isWater&&city.isWater(x,z))}
  function seen(S,cam,x,z){Va.set(cam.x,cam.y,cam.z);Vb.set(x-Va.x,1-Va.y,z-Va.z);const d=Vb.length();Vb.divideScalar(d||1);if(Vb.dot(S.aim)<.25)return false;return !city.ray(Va,Vb,d-3,RH)}
  function spawn(S,cam){if(!SX.length||!SZ.length)return false;const e=take();if(!e)return false;let nb=0;for(const q of list)if(q.type==='bus')nb++;const u=Math.random(),type=u<.09&&nb<2?'bus':u<.27?'van':u<.45?'taxi':'car';
    for(let k=0;k<12;k++){const ax=Math.random()<SX.length/(SX.length+SZ.length)?0:1,A=ST(ax),si=Math.random()*A.length|0,s=A[si],a=ax?S.pos.z:S.pos.x,b=ax?S.pos.x:S.pos.z,o=abs(s.c-a);if(o>165||type==='bus'&&s.w<11)continue;const lo=first?14:60,hi=168,l0=sqrt(max(0,lo*lo-o*o)),l1=sqrt(hi*hi-o*o),t=b+rr(l0,l1)*(Math.random()<.5?1:-1);if(t<s.a+8||t>s.b-8)continue;
      let bad=false;for(const c of ST(1-ax))if(abs(c.c-t)<(type==='bus'?16:12))bad=true;if(bad)continue;e.ax=ax;e.si=si;e.dir=Math.random()<.5?1:-1;e.t=t;e.lat=0;e.latT=0;e.type=type;e.g=type==='taxi'?'car':type;e.lane=laneOf(s,type);const x=px(e),z=pz(e);for(const q of list)if(hyp(q.pos.x-x,q.pos.z-z)<(type==='bus'||q.type==='bus'?15:9))bad=true;if(bad||!clearSpot(x,z,.85))continue;
      if(!first&&hyp(cam.x-x,cam.y,cam.z-z)<240&&seen(S,cam,x,z))continue;
      const K=TYPES[type];e.used=true;e.alive=true;e.state='drive';e.hp=K.hp;e.r=type==='bus'?3:1.7;e.gap=type==='bus'?3.4:2.6;e.v=rr(7,11);e.vmax=type==='bus'?rr(8.5,10):rr(10.5,14.5);e.yaw=heading(ax,e.dir);e.pos.set(x,-.05,z);e.vel.set(sin(e.yaw)*e.v,0,cos(e.yaw)*e.v);e.turn=null;e.sig=0;e.stop=0;e.wait=0;e.obs=1e9;e.obT=0;e.scare=0;e.honk=rr(1,4);e.ice=0;e.frozen=false;e.flash=0;e.age=0;e.sink=0;e.burn=0;e.heat=0;e.left=false;e.uT=0;e.roll=e.pitch=e.rollV=e.pitchV=0;e.steer=0;e.brake=0;e.mood=Math.random();e.land=e.rest=false;
      VC.set(type==='taxi'?TAXI:type==='van'?VANP[Math.random()*VANP.length|0]:type==='bus'?BUSP[Math.random()*BUSP.length|0]:PAINT[Math.random()*PAINT.length|0]);e.paint.copy(VC);const o2=e.row*TW*4;data.fill(0,o2,o2+TW*4);for(let i=0;i<9;i++){const j=o2+(PAR+i)*4;data[j]=e.paint.r;data[j+1]=e.paint.g;data[j+2]=e.paint.b;data[j+3]=1}data[o2+(PAR+10)*4+2]=1;chooseTurn(e);list.push(e);return true}return false}
  /** what to do at the next crossing: 0 straight on, 1 right, -1 left */
  function chooseTurn(e){nextCross(e);if(e.next<0){e.stop=2;return}const O=ST(1-e.ax),c=O[e.next].c,end=!inStreet(e.ax,e.si,c+e.dir*30),me=ST(e.ax)[e.si].c;let k=0;const can=q=>{const nd=turnDir(e,q);return inStreet(1-e.ax,e.next,me+nd*30)&&!(e.type==='bus'&&(O[e.next].w<11||q>0&&O[e.next].w<14))&&!O[e.next].deck},u=Math.random();
    if(e.scare>0&&danger.t>0){ // away from the danger
      const ds=dangerScore(e,0,c,me),dr=can(1)?dangerScore(e,1,c,me):-1e9,dl=can(-1)?dangerScore(e,-1,c,me):-1e9;k=!end&&ds>=dr&&ds>=dl?0:dr>=dl?1:-1;if(end&&k===0)k=can(1)?1:-1}
    else if(end)k=can(1)?1:-1;else if(u<.2&&can(1))k=1;else if(u<.36&&can(-1))k=-1;if(k&&!can(k))k=end&&can(-k)?-k:0;e.go=k;e.dead=end&&k===0}
  const turnDir=(e,q)=>e.ax?(q>0?e.dir:-e.dir):(q>0?-e.dir:e.dir);                                              // right turn: from +z to -x, from +x to +z
  function dangerScore(e,k,c,me){const d=k?turnDir(e,k):e.dir,x=e.ax?(k?c:c+d*30):(k?me+d*30:me),z=e.ax?(k?me+d*30:me):(k?c:c+d*30);return hyp(x-danger.x,z-danger.z)}
  function beginTurn(e){const O=ST(1-e.ax)[e.next],nd=turnDir(e,e.go),ln=laneOf(O,e.type),me=ST(e.ax)[e.si].c;e.p0x=e.pos.x;e.p0z=e.pos.z;const nax=1-e.ax,exit=(e.type==='bus'?9.5:e.go>0?5.2:6)+ST(e.ax)[e.si].w*.28;let cx,cz;if(nax){cx=px(e);cz=O.c+nd*ln;e.p2x=me+nd*exit;e.p2z=cz}else{cz=pz(e);cx=O.c-nd*ln;e.p2z=me+nd*exit;e.p2x=cx}e.p1x=cx;e.p1z=cz;e.nax=nax;e.nsi=e.next;e.ndir=nd;e.nlane=ln;e.tu=0;e.turn=1}
  function uTurn(e){ // round in the road, or a slow three-point swing when it is tight
    const s=ST(e.ax)[e.si],r=e.lane;e.p0x=e.pos.x;e.p0z=e.pos.z;const f=e.dir*(5+r*1.2);if(e.ax){e.p1x=e.t+f*1.6;e.p1z=s.c;e.p2x=e.t+e.dir*.5;e.p2z=s.c-e.dir*r}else{e.p1z=e.t+f*1.6;e.p1x=s.c;e.p2z=e.t+e.dir*.5;e.p2x=s.c+e.dir*r}
    e.nax=e.ax;e.nsi=e.si;e.ndir=-e.dir;e.nlane=e.lane;e.tu=0;e.turn=2;e.lat=e.latT=0;e.uT=8}

  // ---- what is in front
  const TA=new Float64Array(5);
  function inWay(e,K,fx,fz){TA[4]=1e9;const dx=TA[0]-e.pos.x,dz=TA[1]-e.pos.z,a=dx*fx+dz*fz;if(a<=0||a>46)return;if(abs(dx*-fz+dz*fx)>K.W+TA[3]+.18+(e.turn?.35:0))return;TA[4]=a-K.L-TA[2]}
  function ahead(e){const K=TYPES[e.type],fx=sin(e.yaw),fz=cos(e.yaw);let best=1e9;e.lead=null;
    for(let i=0;i<list.length;i++){const q=list[i];if(q===e||e.wait>7&&q.row>e.row&&q.v<.5&&(q.turn||e.turn))continue;const k=TYPES[q.type],al=abs(cos(q.yaw-e.yaw)),g=(TA[0]=q.pos.x,TA[1]=q.pos.z,TA[2]=lerp(k.W,k.L,al),TA[3]=lerp(k.L*.9,k.W,al),inWay(e,K,fx,fz),TA[4]);if(g<best){best=g;e.lead=q}}
    const A=T_.others;if(A)for(let i=0;i<A.length;i++){const q=A[i];if(q.type!=='car'&&q.type!=='tank'&&q.type!=='robot')continue;const g=(TA[0]=q.pos.x,TA[1]=q.pos.z,TA[2]=q.type==='tank'?3.2:q.type==='robot'?3:2.2,TA[3]=q.type==='car'?1:2,inWay(e,K,fx,fz),TA[4]);if(g<best){best=g;e.lead=null;if(q.type!=='car'&&g<26)e.scare=max(e.scare,2)}}
    if(e.v>.4||e.wait<2){const C=T_.people;if(C)for(let i=0;i<C.length;i++){const p=C[i];if(p.on===false)continue;const dx=p.pos.x-e.pos.x;if(dx>30||dx<-30)continue;const g=(TA[0]=p.pos.x,TA[1]=p.pos.z,TA[2]=.4,TA[3]=.05,inWay(e,K,fx,fz),TA[4]);if(g<best&&g>-2){best=g;e.lead=null;e.byMan=true}}}
    const S=T_.S;if(S&&S.pos.y<2.6){const g=(TA[0]=S.pos.x,TA[1]=S.pos.z,TA[2]=.8,TA[3]=.4,inWay(e,K,fx,fz),TA[4]);if(g<best){best=g;e.lead=null;e.byHero=true}}
    const B=city.wreck&&city.wreck.bodies;if(B)for(let i=0;i<B.length;i++){const q=B[i];if(q.pos.y>3||q.held)continue;const g=(TA[0]=q.pos.x,TA[1]=q.pos.z,TA[2]=1.4,TA[3]=1.2,inWay(e,K,fx,fz),TA[4]);if(g<best){best=g;e.lead=null;if(g<14)e.scare=max(e.scare,1.5)}}
    // standing things: rubble, wrecks that have come to rest
    e.obT-=1;if(e.obT<=0){e.obT=5;e.obs=1e9;const L=6+e.v*1.5;for(let d=K.L+1;d<L+K.L;d+=3){const x=e.pos.x+fx*d,z=e.pos.z+fz*d;city.near(x,z,1.6,tmp);for(let i=0;i<tmp.length;i++){const b=tmp[i];if(b.y0>1.6||b.y1<.35)continue;const cx=cl(x,b.x0,b.x1),cz=cl(z,b.z0,b.z1),a=(cx-e.pos.x)*fx+(cz-e.pos.z)*fz,o=abs((cx-e.pos.x)*-fz+(cz-e.pos.z)*fx);if(a>0&&o<K.W+.02&&a-K.L<e.obs)e.obs=a-K.L}if(e.obs<1e8)break}e.obA=e.obs}else e.obs-=e.v*e.dtL;
    return best}

  // ---- driving
  function drive(e,dt,S){const K=TYPES[e.type],s=ST(e.ax)[e.si];e.dtL=dt;e.byHero=e.byMan=false;if(e.scare>0)e.scare-=dt;if(e.uT>0)e.uT-=dt;const wild=e.scare>0;let want=wild?min(23,e.vmax*1.75):e.vmax,gap=ahead(e),lim=1e9;
    if(!e.turn){const O=ST(1-e.ax),d=e.next>=0?(O[e.next].c-e.t)*e.dir:1e9,half=e.next>=0?O[e.next].w*.5:0,line=d-half-3.4-K.L; // distance to the stop line
      e.sig=e.go&&d<34?e.go:0;if(e.next>=0){if(d<26)want=min(want,e.go?(wild?9:6.2):wild?want:e.vmax*.82);if(!wild&&line>-.5&&line<34){const i=e.ax?e.next:e.si,j=e.ax?e.si:e.next;if(!green(i,j,e.ax)&&(line>e.v*e.v/11||e.v<1))lim=min(lim,line)}
        if(!wild&&line>-1&&line<16&&e.wait<9){const need=half*2+K.L*2+5;for(let i=0;i<list.length;i++){const q=list[i];if(q===e||q.v>3||!q.alive&&q.state!=='fly')continue;const a=(q.pos.x-e.pos.x)*sin(e.yaw)+(q.pos.z-e.pos.z)*cos(e.yaw),b=abs((q.pos.x-e.pos.x)*-cos(e.yaw)+(q.pos.z-e.pos.z)*sin(e.yaw)),qh=hyp(q.pos.x-px(e),q.pos.z-pz(e));if(a>line+K.L&&a<line+K.L+need&&b<(a<line+K.L+half*2?half+1:2)&&qh<40)lim=min(lim,max(0,line))}}
        // left turns wait for the oncoming lane
        if(e.go<0&&line<3&&line>-3&&!wild&&e.wait<5)for(let i=0;i<list.length;i++){const q=list[i];if(q!==e&&!q.turn&&q.ax===e.ax&&q.si===e.si&&q.dir!==e.dir&&q.v>3){const g=(q.t-e.t)*e.dir;if(g>0&&g<26)lim=min(lim,max(0,line+2))}}
        const at=e.go>0?half*.42+(e.type==='bus'?6:3.4):half*.35+(e.type==='bus'?6:3.6);if(e.go&&d<at+laneOf(O[e.next],e.type)*(e.go>0?1:0)){if(e.dead){}else beginTurn(e)}else if(!e.go&&d<1.5)e.next=-2}
      if(e.next===-2||e.next<0&&e.stop!==2)chooseTurn(e);if(e.dead||e.stop===2){lim=min(lim,max(0,(e.dir>0?s.b-e.t:e.t-s.a)-4));if(e.v<1&&e.uT<=0){uTurn(e);e.stop=0;e.dead=false}}}
    else want=min(want,e.turn===2?4.2:wild?9:e.type==='bus'?4.6:6);
    // danger ahead: stand on the brakes, then turn round or run on foot
    if(wild&&danger.t>0&&!e.turn){const dx=danger.x-e.pos.x,dz=danger.z-e.pos.z,a=dx*sin(e.yaw)+dz*cos(e.yaw),b=abs(dx*-cos(e.yaw)+dz*sin(e.yaw));if(a>0&&a<48&&b<16){lim=min(lim,max(0,a-14));if(e.v<2.5&&e.uT<=0){if(e.mood<.45&&a<34&&!e.left){eject(e);return}if(e.type!=='bus')uTurn(e)}}}
    lim=min(lim,gap-1.4,e.obs-1.6);const v0=e.v;let a;if(lim<1e8){const sv=sqrt(max(0,lim)*2*(wild?7:4.2)),tv=min(want,sv);a=cl((tv-e.v)*3,wild?-11:-7.5,wild?5:2.6)}else a=cl((want-e.v)*1.4,-6,wild?5:2.4);
    const hard=lim<e.v*e.v/22;if(hard)a=-12;if(e.type==='bus')a=cl(a,-7,1.3);a*=1-e.ice*.6;e.v=max(0,e.v+a*dt);e.acc=damp(e.acc,(e.v-v0)/(dt||1),10,dt);e.brake=damp(e.brake,a<-.6||e.v<.2?1:0,14,dt);
    if(hard&&v0>8&&e.honk<8){H.sfx('skid',.55,e.pos);e.honk=9}
    // hit something for real
    if(e.v>5&&(gap<.05&&!e.byMan&&!e.byHero||e.obs<.1)&&e.obs<1e8|gap<.05){if(wild&&e.v>7){crash(e,S);return}e.v=0}
    if(e.v<.3){e.wait+=dt;if(e.wait>rrw(e)&&(gap<4||e.obs<4)){e.honk-=dt*4;if(e.obs<4&&e.obA<1e8&&e.uT<=0&&!e.turn&&e.wait>5){if(e.type==='bus'||e.mood>.8&&!e.left){if(e.wait>14)eject(e)}else uTurn(e);e.wait=0}}}else e.wait=max(0,e.wait-dt*3);
    hornT-=dt/N;e.honk-=dt;if(e.honk<=0){if(hornT<=0&&hyp(e.pos.x-S.pos.x,e.pos.y-S.pos.y,e.pos.z-S.pos.z)<85&&(e.byHero||e.wait>2.5&&(gap<5||e.obs<5)||wild&&Math.random()<.5)){H.sfx('horn',wild?.5:.35,e.pos);hornT=wild?rr(.7,1.6):rr(2.5,6)}e.honk=e.byHero?rr(.6,1.6):wild?rr(1.5,4):rr(3,8)}
    // sway to the right for danger, small weave when frightened
    e.latT=wild&&!e.turn?sin(time*2.2+e.row)*.55:sin(time*.5+e.row*2)*.06;if(T_.police&&!wild)e.latT+=0;e.lat=damp(e.lat,e.latT,2,dt);
    let nx,nz,yw;if(e.turn){const u=e.tu,x0=2*(1-u)*(e.p1x-e.p0x)+2*u*(e.p2x-e.p1x),z0=2*(1-u)*(e.p1z-e.p0z)+2*u*(e.p2z-e.p1z),l=max(1.2,hyp(x0,z0));e.tu=min(1,u+e.v*dt/l);const w=e.tu,m=1-w;nx=m*m*e.p0x+2*m*w*e.p1x+w*w*e.p2x;nz=m*m*e.p0z+2*m*w*e.p1z+w*w*e.p2z;const tx=2*m*(e.p1x-e.p0x)+2*w*(e.p2x-e.p1x),tz=2*m*(e.p1z-e.p0z)+2*w*(e.p2z-e.p1z);yw=Math.atan2(tx,tz);if(e.turn===2){const Y=heading(e.ax,e.dir),k=smooth(0,1,w);yw=Y-PI*k}
        if(e.tu>=1){e.ax=e.nax;e.si=e.nsi;e.dir=e.ndir;e.lane=e.nlane;e.t=e.ax?nx:nz;e.lat=e.ax?(nz-ST(1)[e.si].c)*e.dir-e.lane:(ST(0)[e.si].c-nx)*e.dir-e.lane;e.turn=null;e.sig=0;chooseTurn(e)}}
    else{e.t+=e.dir*e.v*dt;nx=px(e);nz=pz(e);yw=heading(e.ax,e.dir)+cl(-(e.latT-e.lat)*.5,-.2,.2)*cl(e.v/4)}
    const dy=angd(e.yaw,yw),turnR=cl(dy,-2.6*dt-abs(dy)*8*dt,2.6*dt+abs(dy)*8*dt);e.yaw+=turnR;const yr=turnR/(dt||1);e.steer=damp(e.steer,cl(yr*K.wb/max(2.5,e.v),-.55,.55),10,dt);const mx=.35+e.v*dt*1.6,ddx=nx-e.pos.x,ddz=nz-e.pos.z,dd=hyp(ddx,ddz),kk=dd>mx?mx/dd:1;e.pos.x+=ddx*kk;e.pos.z+=ddz*kk;e.pos.y=-.05;e.vel.set(sin(e.yaw)*e.v,0,cos(e.yaw)*e.v);e.wheel+=e.v*dt/K.wr;
    // springs: nose down under braking, lean out of the bend
    const pt=cl(-e.acc*(e.type==='bus'?.0045:.0075),-.05,.085),rt=cl(yr*e.v*(e.type==='bus'?.013:.010),-.11,.11);const h=min(dt,.02),m=dt>.02?3:1,hs=m>1?dt/3:h;for(let i=0;i<m;i++){e.pitchV+=((pt-e.pitch)*120-e.pitchV*9)*hs;e.pitch+=e.pitchV*hs;e.rollV+=((rt-e.roll)*90-e.rollV*8)*hs;e.roll+=e.rollV*hs}e.dive=damp(e.dive,abs(e.pitch)*.2,8,dt)}
  const rrw=e=>2+e.mood*4;
  /** the driver jumps out; the car stays where it is with its lamps on */
  function eject(e){if(e.left)return;e.left=true;e.state='left';e.age=0;const n=e.type==='bus'?3:e.mood<.2?2:1;for(let i=0;i<n;i++){const s=i%2?1:-1,z=e.type==='bus'?2-i*2.6:.3;H.eject(e.pos.x+cos(e.yaw)*s*(TYPES[e.type].W+.55)+sin(e.yaw)*z,0,e.pos.z-sin(e.yaw)*s*(TYPES[e.type].W+.55)+cos(e.yaw)*z)}}
  function crash(e,S){H.sfx('crash',cl(e.v/14,.4,1),e.pos);Vt.set(e.pos.x+sin(e.yaw)*2,.7,e.pos.z+cos(e.yaw)*2);H.spark(Vt,UPV);const v=e.v,q=e.lead;if(q&&q.used&&q.alive&&q.state!=='fly'&&hyp(q.pos.x-e.pos.x,q.pos.z-e.pos.z)<9)throwCar(q,sin(e.yaw)*v*.55,1.2,cos(e.yaw)*v*.55,rr(-1.2,1.2));if(!e.left&&Math.random()<.7){H.eject(e.pos.x+cos(e.yaw)*1.8,0,e.pos.z-sin(e.yaw)*1.8);e.left=true}throwCar(e,-sin(e.yaw)*v*.12+cos(e.yaw)*rr(-1.5,1.5),1.6,-cos(e.yaw)*v*.12-sin(e.yaw)*rr(-1.5,1.5),rr(-1.6,1.6))}

  // ---- thrown. Saloons are handed to the city's own bodies; vans and buses tumble here
  function throwCar(e,vx,vy,vz,spin=0,burnt=false){if(!e.alive)return;e.alive=false;H.down(e);const W=city.wreck;if(e.g==='car'&&W&&W.spawnCar){const b=W.spawnCar(e.pos.x,e.pos.y,e.pos.z,e.yaw,e.paint);if(b&&b.vel){b.vel.set(vx,vy,vz);const l=hyp(vx,vz),k=l*.16+abs(spin);if(b.w)b.w.set(vz*.16+rr(-.4,.4)*k,spin+rr(-.3,.3)*k,-vx*.16+rr(-.4,.4)*k);if(burnt&&'burnt'in b){b.burnt=true;b.hp=0;b.burning=7;const r=b.rec;if(r&&r.set){r.burnt=true;const t=r.set.tint,i=r.i*3;for(let j=0;j<3;j++)t[i+j]=-max(.05,abs(t[i+j]));r.set.dirty=true}}}release(e);return}
    const m=1/sqrt(TYPES[e.type].m);e.state='fly';e.age=0;e.vel.set(vx*m,vy*m,vz*m);e.w.set(vz*.10*m+rr(-.4,.4),spin*m,-vx*.10*m+rr(-.4,.4));Qx.setFromAxisAngle(UPV,e.yaw);Qy.setFromEuler(EU.set(e.pitch,0,e.roll));e.q.copy(Qx).multiply(Qy);e.pos.y=max(e.pos.y,.02);e.land=e.rest=false;if(burnt){e.burn=1;e.heat=1}}
  function spinQ(q,w,dt){const h=dt*.5,x=w.x*h,y=w.y*h,z=w.z*h,a=q.x,b=q.y,c=q.z,d=q.w;q.x+=x*d+y*c-z*b;q.y+=y*d+z*a-x*c;q.z+=z*d+x*b-y*a;q.w-=x*a+y*b+z*c;q.normalize()}
  function tumble(e,dt){const K=TYPES[e.type];e.age+=dt;if(e.burn>0){e.heat=max(0,1-e.age/9);}if(!e.rest){const n=dt>.02?3:1,h=dt/n;for(let k=0;k<n;k++){e.vel.y-=16*h;e.pos.addScaledVector(e.vel,h);spinQ(e.q,e.w,h);
        // eight corners against the ground and boxes
        city.near(e.pos.x,e.pos.z,K.L+1,e.bx);let dep=0,cn=0,sx=0,sz=0,hard=0;for(let i=0;i<8;i++){Vn.set(i&1?K.W:-K.W,i&2?K.H:0,i&4?K.L:-K.L).applyQuaternion(e.q);const x=e.pos.x+Vn.x,y=e.pos.y+Vn.y,z=e.pos.z+Vn.z,g=floorIn(e.bx,x,z,max(y,e.pos.y)+.2);
          if(y<g){dep=max(dep,g-y);cn++;Vb.crossVectors(e.w,Vn).add(e.vel);if(Vb.y<0){const im=-Vb.y*(1.15)/(1+(Vn.x*Vn.x+Vn.z*Vn.z)/(K.L*K.L*.55))*.5;hard=max(hard,-Vb.y);e.vel.y+=im;e.w.x+=-Vn.z*im/(K.L*K.L*.55);e.w.z+=Vn.x*im/(K.L*K.L*.55)}e.vel.x-=Vb.x*.10;e.vel.z-=Vb.z*.10}
          else for(let j=0;j<e.bx.length;j++){const b=e.bx[j];if(y<b.y0||y>b.y1||x<b.x0||x>b.x1||z<b.z0||z>b.z1)continue;const l=x-b.x0,r=b.x1-x,n2=z-b.z0,s=b.z1-z,m=min(l,r,n2,s);if(m>2.5)continue;if(m===l)sx=min(sx,-l);else if(m===r)sx=max(sx,r);else if(m===n2)sz=min(sz,-n2);else sz=max(sz,s)}}
        e.pos.y+=dep*.8;if(sx){e.pos.x+=sx;hard=max(hard,abs(e.vel.x));if(sx*e.vel.x<0)e.vel.x*=-.25}if(sz){e.pos.z+=sz;hard=max(hard,abs(e.vel.z));if(sz*e.vel.z<0)e.vel.z*=-.25}if(cn){e.w.multiplyScalar(1-2.2*h);if(hard>4){H.sfx(hard>9?'crash':'carHit',cl(hard/14,.3,1),e.pos);Vt.copy(e.pos).y+=.4;H.spark(Vt,UPV)}}
        if(hard>13&&!e.burn&&e.age>.1){burnUp(e);break}if(cn>2&&e.vel.lengthSq()<.6&&e.w.lengthSq()<.5){e.calm=(e.calm||0)+h;if(e.calm>.5)e.rest=true}else e.calm=0}if(e.age>9)e.rest=true}
    else if(e.age>22){e.sink+=dt*.4;if(e.sink>K.H){release(e);return}}}
  function burnUp(e){e.burn=1;e.heat=1;e.age=0;Vt.copy(e.pos).y+=.8;H.boom(Vt.clone(),e.type==='bus'?8:6,e.type)}

  // ---- reactions
  function blow(e,vx,vy,vz,up){e.flash=1;if(e.state==='fly'){const m=1/sqrt(TYPES[e.type].m);e.rest=false;e.vel.x+=vx*m;e.vel.y+=vy*m;e.vel.z+=vz*m;e.w.x+=rr(-1,1);e.w.z+=rr(-1,1);if(!e.burn)e.age=min(e.age,2);return}if(!e.left&&Math.random()<.35&&up<9){H.eject(e.pos.x+cos(e.yaw)*2,0,e.pos.z-sin(e.yaw)*2);e.left=true}throwCar(e,vx,vy,vz,rr(-1.5,1.5))}
  function hitSphere(x,y,z,r,power,dx=0,dy=0,dz=0,ram=0){let n=0;const dl=hyp(dx,dy,dz);for(let i=list.length-1;i>=0;i--){const e=list[i],K=TYPES[e.type],a=cl((x-e.pos.x)*sin(e.yaw)+(z-e.pos.z)*cos(e.yaw),-K.L,K.L),cx=e.pos.x+sin(e.yaw)*a,cz=e.pos.z+cos(e.yaw)*a,cy=e.pos.y+K.H*.5,d=hyp(cx-x,(cy-y)*.9,cz-z);if(d>r+K.W)continue;n++;if(ram>62&&!(e.state==='fly'&&e.burn)){const l=hyp(dx,dz)||1;tear(e,-dz/l,.1,dx/l,7,dx*ram*.3,3,dz*ram*.3);continue}let ux=e.pos.x-x,uz=e.pos.z-z;const l=hyp(ux,uz)||1,f=power*(1-.6*cl((d-K.W)/r));ux/=l;uz/=l;const k=dl>.1?.35:.8;blow(e,(ux*k+dx)*f,(.42+max(dy,0)*.8)*f,(uz*k+dz)*f,f)}return n}
  const HR={t:0,e:null};
  function hitRay(o,d,len,dmg,cut=0,all=false){let b=null,bt=len;const hits=[];for(let i=0;i<list.length;i++){const e=list[i];if(e.state==='fly'&&e.burn)continue;const K=TYPES[e.type];
      // slab test in the car's own frame
      const s=sin(e.yaw),c=cos(e.yaw),x=o.x-e.pos.x,y=o.y-e.pos.y,z=o.z-e.pos.z,ox=x*c-z*s,oz=x*s+z*c,vx=d.x*c-d.z*s,vz=d.x*s+d.z*c;let t0=0,t1=bt;const ax=(p,v,h0,h1)=>{if(abs(v)<1e-6){if(p<h0||p>h1)t1=-1;return}let a=(h0-p)/v,q=(h1-p)/v;if(a>q){const m=a;a=q;q=m}if(a>t0)t0=a;if(q<t1)t1=q};ax(ox,vx,-K.W,K.W);ax(y,d.y,0,K.H);ax(oz,vz,-K.L,K.L);if(t0<=t1&&t1>=0&&t0<bt){if(all)hits.push(e);else{bt=t0;b=e}}}
    const slash=e=>{const l=hyp(d.x,d.z)||1,a=rr(-.6,.6);tear(e,-d.z/l*cos(a),sin(a),d.x/l*cos(a),4,0,1.5,0)};if(all){for(const e of hits){e.hp-=dmg;e.flash=.5;e.burnK=cl(1-e.hp/TYPES[e.type].hp);if(e.hp<=0)slash(e)}return null}
    if(!b)return null;HR.t=bt;HR.e=b;if(dmg>0){b.hp-=dmg;b.flash=.5;b.scare=4;b.burnK=cl(1-b.hp/TYPES[b.type].hp);if(b.hp<=0&&cut)slash(b);else if(b.hp<=0&&!b.burn){if(b.state==='fly')burnUp(b);else{const e=b,big=e.type==='bus'?8:6;Vt.copy(e.pos).y+=.8;const p=Vt.clone();if(!e.left){H.eject(e.pos.x+cos(e.yaw)*2.2,0,e.pos.z-sin(e.yaw)*2.2);e.left=true}throwCar(e,rr(-2,2),rr(5,7),rr(-2,2),rr(-1,1),true);H.boom(p,big,e.type)}}}return HR}
  function tear(e,nx,ny,nz,sep,vx=0,vy=0,vz=0){if(!e.used||e.sink>0)return false;put(e,true);const K=TYPES[e.type],pt=new T.Vector3(e.pos.x,e.pos.y+K.H*.5,e.pos.z);halves.split(e.row,e.g,pt,nx,ny,nz,sep,vx,vy,vz,e.type==='bus'?3:1.5,K.H*.42);if(e.alive){if(!e.left&&Math.random()<.6)H.eject(e.pos.x+cos(e.yaw)*2,0,e.pos.z-sin(e.yaw)*2);H.down(e)}H.torn&&H.torn(pt,e.type,nx,ny,nz);release(e);return true}
  function chill(o,d,range,c,dt){let n=0;for(const e of list){if(!e.alive)continue;const x=e.pos.x-o.x,y=e.pos.y+.7-o.y,z=e.pos.z-o.z,l=hyp(x,y,z);if(l>range+2||(x*d.x+y*d.y+z*d.z)/(l||1)<c-1/(l+1))continue;e.iceT=1;e.ice=min(1,e.ice+dt*.9);n++;if(e.ice>=1&&!e.frozen){e.frozen=true;e.iceT=8;H.sfx('freeze',.8,e.pos)}}return n}
  function nearest(p,dir,range=60){let b=null,bs=1e9;const L=dir?hyp(dir.x,dir.y,dir.z):0;for(const e of list){if(!e.alive)continue;const x=e.pos.x-p.x,y=e.pos.y+.8-p.y,z=e.pos.z-p.z,d=hyp(x,y,z)||.01;if(d-e.r>range)continue;let s=d/range;if(L>.1){const c=(x*dir.x+y*dir.y+z*dir.z)/(d*L);if(c<.35&&d>e.r+2)continue;s=(1-c)*2.6+s*.7}if(s<bs){bs=s;b=e}}return b}
  function panic(p,r){danger.x=p.x;danger.z=p.z;danger.r=r;danger.t=5;for(const e of list){if(!e.alive)continue;const d=hyp(e.pos.x-p.x,e.pos.z-p.z);if(d<r){if(e.scare<=0){e.honk=rr(0,1.2);if(!e.turn&&e.state==='drive')e.wake=1}e.scare=max(e.scare,rr(4,8))}}}
  function clear(){halves.clear();while(list.length)release(list[0]);for(const k in near)near[k].visible=false;far.visible=blob.visible=false;blob.count=0;danger.t=0;first=true;nFar=nCast=0}

  // ---- drawing
  const LR=new Float64Array(9),WR=new Float64Array(9),QM=(m,q)=>{const x=q.x,y=q.y,z=q.z,w=q.w;m[0]=1-2*(y*y+z*z);m[1]=2*(x*y+z*w);m[2]=2*(x*z-y*w);m[3]=2*(x*y-z*w);m[4]=1-2*(x*x+z*z);m[5]=2*(y*z+x*w);m[6]=2*(x*z+y*w);m[7]=2*(y*z-x*w);m[8]=1-2*(x*x+y*y)};
  const ZERO=[0,0,0];function part(e,b,R,p,q){const o0=(e.row*TW+b*3)*4,B=e.R;for(let r=0;r<3;r++){const o=o0+r*4,w=(r===0?e.pos.x:r===1?e.pos.y-e.sink+e.dive:e.pos.z)+B[r]*p[0]+B[r+3]*p[1]+B[r+6]*p[2];data[o]=R[r];data[o+1]=R[r+3];data[o+2]=R[r+6];data[o+3]=w-(R[r]*q[0]+R[r+3]*q[1]+R[r+6]*q[2])}}
  const nil=(e,b)=>{const o=(e.row*TW+b*3)*4;for(let i=0;i<12;i++)data[o+i]=0};
  function put(e,isNear){const K=TYPES[e.type];if(e.state==='fly')QM(e.R,e.q);else eul(e.R,e.yaw,e.pitch,e.roll);
    const gi=e.g==='car'?0:e.g==='van'?1:2;for(let i=0;i<3;i++)i===gi?part(e,F0+i,e.R,ZERO,ZERO):nil(e,F0+i);
    if(isNear){part(e,0,e.R,ZERO,ZERO);const pv=near[e.g].geometry.pv;for(let i=0;i<4;i++){if(e.state==='fly')eul(LR,i<2?.3:0,e.wheel,0);else eul(LR,i<2?e.steer:0,e.wheel,0);mul(WR,e.R,LR);part(e,1+i,WR,pv[1+i],pv[1+i])}if(e.g==='car')e.type==='taxi'?part(e,5,e.R,ZERO,ZERO):nil(e,5)}
    const f=(e.row*TW+PAR+9)*4;data[f]=e.burn||0;data[f+1]=e.flash;data[f+2]=0;data[f+3]=e.ice;data[f+4]=e.brake;data[f+5]=e.sig<0?1:e.sig>0?-1:e.left?(1):0;data[f+6]=e.burn?0:1;data[f+7]=max(e.heat,(e.burnK||0)*.7)}
  function draw(cam){for(const k in near)near[k].geometry.instanceCount=0;const fr=far.geometry.attributes.row.array;let b=0,nn=0;nFar=0;
    for(let i=0;i<list.length;i++){const e=list[i];e.cd=hyp(e.pos.x-cam.x,e.pos.y-cam.y,e.pos.z-cam.z);e.nr=e.cd<(e.g==='bus'?70:52);if(!e.nr)fr[nFar++]=e.row}nCast=nFar;for(let i=0;i<list.length;i++){const e=list[i];if(e.nr){const g=near[e.g].geometry;g.attributes.row.array[g.instanceCount++]=e.row;fr[nCast++]=e.row}put(e,e.nr);
      if(e.state!=='fly'||e.rest){const K=TYPES[e.type];Qx.setFromAxisAngle(UPV,e.yaw);if(e.state==='fly'){Vn.set(0,0,1).applyQuaternion(e.q);Qx.setFromAxisAngle(UPV,Math.atan2(Vn.x,Vn.z))}Mx.compose(Vt.set(e.pos.x,.035,e.pos.z),Qx,Sx.set((K.W*2+.75)*(1-cl(e.sink)),1,(K.L*2+.9)*(1-cl(e.sink))));blob.setMatrixAt(b++,Mx)}}
    for(const h of halves.list)if(h.on){const g=near[h.key].geometry;g.attributes.row.array[g.instanceCount++]=h.row}
    for(const k in near){const g=near[k].geometry;near[k].visible=g.instanceCount>0;g.attributes.row.needsUpdate=true}far.geometry.instanceCount=nFar;far.visible=nCast>0;far.geometry.attributes.row.needsUpdate=true;blob.count=b;blob.visible=b>0;blob.instanceMatrix.needsUpdate=true;tB.needsUpdate=true}

  function update(dt,S,cam){dt=min(dt,.05);if(!(dt>0))return;time+=dt;danger.t-=dt;T_.S=S;cam=cam||S.pos;gate-=dt;halves.step(dt);if(city.here){const k=city.here(S.pos.x,S.pos.z);if(k!==dist){dist=k;for(let i=list.length;i--;)release(list[i]);net(city.districts[k].streets);first=true}}
    if(first){for(let i=0;i<60&&list.length<N-1;i++)spawn(S,cam);first=false}else if(gate<=0&&list.length<N-1&&S.pos.y<230){gate=.3;spawn(S,cam)}
    for(let i=list.length-1;i>=0;i--){const e=list[i];if(!e)continue;e.flash=max(0,e.flash-dt*7);const d=hyp(e.pos.x-S.pos.x,e.pos.z-S.pos.z);if(d>205||d>165&&e.state!=='drive'){release(e);continue}
      if(e.ice>0){if(e.frozen){e.iceT-=dt;if(e.iceT<0){e.frozen=false;e.ice=.7;e.iceT=0}}else{e.iceT-=dt;if(e.iceT<0)e.ice=max(0,e.ice-dt*.35)}}
      if(e.state==='fly'){tumble(e,dt);continue}if(e.frozen){e.v=0;continue}
      if(e.state==='left'){e.v=max(0,e.v-9*dt);e.brake=.4;e.age+=dt;e.pitch=damp(e.pitch,0,5,dt);e.roll=damp(e.roll,0,5,dt);if(e.age>26&&d>45&&!seen(S,cam,e.pos.x,e.pos.z)){release(e)}continue}
      drive(e,dt*(1-e.ice*.5),S)}
    draw(cam)}
  const T_={tear,halves,list,update,hitSphere,hitRay,chill,nearest,panic,clear,meshes:{...near,far,blob},others:null,people:null,S:null,_danger:danger,_throw:throwCar,_eject:eject,_data:data};return T_}
