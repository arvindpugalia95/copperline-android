// Port Emberly comes apart: craters, scorch marks, falling buildings, rubble, dust and thrown vehicles.
// A falling building is a copy of its own walls cut into cells (one mesh for all of them); the original is switched off by its lot number.
// Loose props are the city's normal instances: a physics body only rewrites that instance's matrix, so it costs no extra draw call.
import * as T from 'three';
import {haze,U,HAZE_GLSL} from './env.js';
import {V,rng,cl,lerp,smooth} from './util.js';

export const LOT_GLSL='uniform float uWk;uniform sampler2D tLot;bool lotDead(float id){return texelFetch(tLot,ivec2(int(id+.5),0),0).r>.5;}';
const SLOTS=6,CELLS=32,NS=SLOTS*CELLS,SV=7200,G=9.81,MAXB=26,NDEC=260,NCR=100,NDUST=420,NFLY=300,NSTAT=900,NBAR=320,NHEAP=80;
const SEC_HEAD='uniform sampler2D tSec;',SEC_VERT=`attribute float aS;varying vec3 vR;flat varying vec3 sLo,sHi;
vec3 qr(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}`+SEC_HEAD;
const SEC_MOVE=(n)=>`{int si=int(aS+.5);vec4 a0=texelFetch(tSec,ivec2(si,0),0),q=texelFetch(tSec,ivec2(si,1),0),pv=texelFetch(tSec,ivec2(si,2),0);sLo=texelFetch(tSec,ivec2(si,3),0).xyz;sHi=texelFetch(tSec,ivec2(si,4),0).xyz;vR=position;
transformed=a0.w>.5?qr(q,position-pv.xyz)+pv.xyz+a0.xyz:vec3(0.,-90.,0.);${n?'vWN=qr(q,normal);':''}}`;
const SEC_CUT=`float brk=0.;{vec3 a=vR-sLo,b=sHi-vR;float d=min(min(min(a.x,b.x),min(a.y,b.y)),min(a.z,b.z));
float j=.85*(.72*h1(floor(vR.xz*.9+vR.y*.31)+floor(vR.y*1.25)*7.1)+.28*h1(floor(vR.xz*3.3)+floor(vR.y*3.7)*3.));if(d<j)discard;brk=1.-smoothstep(j+.05,j+.3,d);}`;
const H1='float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}';
const PIECE={vert:SEC_VERT,move:SEC_MOVE(true),head:'varying vec3 vR;flat varying vec3 sLo,sHi;',cut:SEC_CUT,frag:`
if(brk>0.){alb=mix(alb,vec3(.27,.235,.205)*(.55+.7*h1(floor(vR.xz*8.+vR.y*9.))),brk*.9);emi*=1.-brk;}emi*=.6;
if(!gl_FrontFacing){float fy=fract(vR.y/3.4),sl=step(.9,fy);vec2 pc=floor(vec2(vR.x+vR.z,vR.y)/3.4);alb=mix(mix(vec3(.085,.065,.055),vec3(.15,.12,.09),h1(pc)),vec3(.25,.215,.185),max(sl,brk));emi=vec3(0.);cSky*=.5;cSun*=.35;cSpec=0.;a.a=1.;}`};

// props that keep their shape and tumble: centre height, half size, impact speed that breaks them (0 = never)
const BODY={car:{c:.72,h:[.93,.66,2.2],m:1},van:{c:1,h:[.98,.98,2.4],m:1.6},cont:{c:1.3,h:[1.2,1.3,3.03],m:3},crate:{c:.45,h:[.5,.45,.5],m:.4,brk:12},tank:{c:2.9,h:[1.4,2.8,1.4],m:2,brk:7},ac:{c:.7,h:[.8,.62,.56],m:.4,brk:16},tree:{c:2.6,h:[.5,2.6,.5],m:.8},lamp:{c:2.9,h:[.2,2.9,.35],m:.4},bench:{c:.45,h:[.9,.44,.3],m:.2}};
const BITS={vent:[.3,3,[.42,.4,.37]],ant:[.25,4,[.12,.11,.1]],sky:[.4,6,[.2,.22,.23]],boll:[.3,2,[.06,.05,.05]],escape:[.4,5,[.1,.08,.07]],boat:[1,14,[.4,.33,.26]],tank:[.7,12,[.2,.12,.075]],crate:[.35,6,[.3,.2,.12]],ac:[.35,5,[.45,.42,.38]]};

function puffTexture(){const S=128,n=2*S,d=new Uint8Array(n*n*4),R=rng(77);for(let k=0;k<4;k++){const b=[];for(let i=0;i<30;i++){const a=R()*6.283,r=Math.sqrt(R())*36;b.push([64+Math.cos(a)*r,64+Math.sin(a)*r,9+R()*17,.4+R()*.6])}const f=new Float32Array(S*S);
    for(const[x,y,r,w]of b)for(let j=Math.max(0,y-r|0);j<Math.min(S,y+r+1);j++)for(let i=Math.max(0,x-r|0);i<Math.min(S,x+r+1);i++){const q=1-((i-x)**2+(j-y)**2)/(r*r);if(q>0)f[j*S+i]+=q*Math.sqrt(q)*w*.8}
    for(let j=0;j<S;j++)for(let i=0;i<S;i++){const e=cl((62-Math.hypot(i-63.5,j-63.5))/22),v=(1-Math.exp(-f[j*S+i]*1.25))*e*255,o=((j+(k>>1)*S)*n+i+(k&1)*S)*4;d[o]=v;d[o+1]=cl(f[j*S+i]*.33)*e*255;d[o+3]=255}}
  const t=new T.DataTexture(d,n,n);t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t}
/** Two cells side by side: hole in a wall, broken road. R tone, G hole, B soot and cracks, A cover. */
function craterTexture(){const S=256,d=new Uint8Array(S*2*S*4),R=rng(41);for(let k=0;k<2;k++){const nA=k?30:22,ang=[];for(let i=0;i<nA;i++)ang.push(.62+R()*.38);const cr=[];for(let i=0;i<(k?13:9);i++)cr.push([R()*6.283,.5+R()*.45,(R()-.5)*1.1,R()*9]);const blk=new Float32Array(32*32).map(()=>R());
    for(let y=0;y<S;y++)for(let x=0;x<S;x++){const u=(x+.5)/S*2-1,v=(y+.5)/S*2-1,r=Math.hypot(u,v),a=(Math.atan2(v,u)/6.2832+1)%1*nA,i=a|0,f=a-i,e=lerp(ang[i],ang[(i+1)%nA],f),j=blk[(y>>3)*32+(x>>3)],j2=blk[((y>>2)&31)*32+((x>>2)&31)];
      const hole=(k?.0:.66)*e+(j-.5)*.09+(j2-.5)*.02,rim=(k?.52:.82)*e+(j-.5)*.11+(j2-.5)*.025;let tone=.45+.4*j2,h=0,s=0,A=0;if(r<hole){h=1;A=1}else if(r<rim){A=1;const q=(r-hole)/(rim-hole);tone=(k?.30:.5)+.4*j*(1-.5*q)+.22*j2;if(!k&&q<.18)tone*=.6}
      if(k&&r<.5){tone*=.35+.9*r;}
      let c=0;for(const q of cr){let t=Math.atan2(v,u)-q[0]-q[2]*r*.4-.09*Math.sin(r*22+q[3]);t=Math.atan2(Math.sin(t),Math.cos(t));const w=.016*(1-r/q[1])*1.3;if(Math.abs(t)*r<w&&r<q[1]+.05)c=1}if(!h&&c&&r>rim*.85){A=Math.max(A,.85);tone=.05}
      const so=cl(1-(r-rim*.8)/.42)*.62*cl((1-r)*5);if(A<so){A=so;s=1}
      const o=(y*S*2+x+k*S)*4;d[o]=cl(tone)*255;d[o+1]=h*255;d[o+2]=s*255;d[o+3]=cl(A)*255}
    // bent bars across the broken edge
    if(!k)for(let b=0;b<15;b++){const a=R()*6.283,l0=.68,l1=.24+R()*.26,bd=(R()-.5)*.7;for(let q=0;q<70;q++){const t=q/69,r=lerp(l0,l1,t),aa=a+bd*t*t,X=(r*Math.cos(aa)+1)*S/2|0,Y=(r*Math.sin(aa)+1)*S/2|0;for(let m=0;m<2;m++){const o=(Y*S*2+X+m)*4;d[o]=55+35*m;d[o+1]=0;d[o+2]=128;d[o+3]=255}}}}
  const t=new T.DataTexture(d,S*2,S);t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t}
/** Broken slab: irregular six-sided plate with a snapped edge, unit size, flat shaded. */
function slabGeo(){const R=rng(9),p=[],n=6,top=[],bot=[];for(let i=0;i<n;i++){const a=i/n*6.283+(R()-.5)*.5,r=.42+R()*.24;top.push([Math.cos(a)*r,.5-R()*.16,Math.sin(a)*r]);bot.push([Math.cos(a)*r*(.82+R()*.3),-.5+R()*.2,Math.sin(a)*r*(.82+R()*.3)])}const T3=(a,b,c)=>p.push(...a,...b,...c);for(let i=1;i<n-1;i++){T3(top[0],top[i+1],top[i]);T3(bot[0],bot[i],bot[i+1])}for(let i=0;i<n;i++){const j=(i+1)%n;T3(top[i],top[j],bot[j]);T3(top[i],bot[j],bot[i])}return geo(p)}
const geo=p=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();return g};
/** Heap of small rubble: height field over the unit square, sharp steps on a broken cone. */
function moundGeo(){const R=rng(15),N=16,h=[];for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){const u=i/N*2-1,v=j/N*2-1,e=Math.max(Math.abs(u),Math.abs(v))*.55+Math.hypot(u,v)*.45;const b=Math.pow(cl(1-e),.62);h.push([u*.5+(R()-.5)*.05,e>=.99?-.06:b*(.38+.72*R()*(.6+.4*R()))-.03,v*.5+(R()-.5)*.05])}
  const p=[];for(let j=0;j<N;j++)for(let i=0;i<N;i++){const a=h[j*(N+1)+i],b=h[j*(N+1)+i+1],c=h[(j+1)*(N+1)+i+1],d=h[(j+1)*(N+1)+i];if((i+j)&1)p.push(...a,...d,...c,...a,...c,...b);else p.push(...a,...d,...b,...b,...d,...c)}return geo(p)}
/** A little bundle of bent bars. */
function barGeo(){const R=rng(5),p=[];for(let b=0;b<3;b++){let x=(R()-.5)*.3,z=(R()-.5)*.3,y=-.2,dx=(R()-.5)*.5,dz=(R()-.5)*.5,q=null;for(let s=0;s<5;s++){const w=.017,c=[[x-w,y,z-w],[x+w,y,z-w],[x,y,z+w*1.4]];if(q)for(let i=0;i<3;i++){const j=(i+1)%3;p.push(...q[i],...c[i],...c[j],...q[i],...c[j],...q[j])}q=c;x+=dx*.25;z+=dz*.25;y+=.27*(1-.12*s);dx+=(R()-.5)*1.3;dz+=(R()-.5)*1.3}}return geo(p)}

export function createWreck(c){
  const{root,lots,boxes,cells,CELL,GN,gi,near,ray,isWater,sets,wk,cityMap,tN,shadeLights,camP}=c,R=rng(c.seed+99),rnd=(a,b)=>a+R()*(b-a);
  let hooks={},on=false,time=0,dq=1,flag=wk.tLot.value.image.data;
  const byKind={};for(const s of sets){byKind[s.kind]=s;s.mats0=s.mats.slice();s.tint0=s.tint.slice()}
  const m1=new T.Matrix4(),m2=new T.Matrix4(),m3=new T.Matrix4(),q1=new T.Quaternion(),q2=new T.Quaternion(),v1=V(),v2=V(),v3=V(),v4=V(),ONE=V(1,1,1),tmp=[],tmp2=[],own=o=>{o.frustumCulled=false;o.matrixAutoUpdate=false;o.visible=false;root.add(o);return o},dyn=(n,k)=>new T.InstancedBufferAttribute(new Float32Array(n*k),k).setUsage(T.DynamicDrawUsage);
  // where the loose props are
  const rc=Array.from({length:GN*GN},()=>[]),recs=[];for(const s of sets)for(const r of s.list)if(!r.spare){r.x=r[0];r.y=r[1];r.z=r[2];recs.push(r)}
  const cellOf=(x,z)=>gi(z)*GN+gi(x),recAdd=r=>{r.cell=cellOf(r.x,r.z);rc[r.cell].push(r)},recDel=r=>{const a=rc[r.cell],i=a?a.indexOf(r):-1;if(i>=0){a[i]=a[a.length-1];a.pop()}r.cell=-1};for(const r of recs)recAdd(r);
  let snap=null;
  function wake(){if(on)return;on=true;wk.uWk.value=1;if(!snap)snap={boxes:boxes.slice(),cells:cells.map(a=>a.slice()),rc:rc.map(a=>a.slice()),lotBoxes:lots.map(l=>l.boxes.slice()),recBox:recs.map(r=>r.box)};for(const o of vis)o.visible=true}
  function delBox(b){if(!b||b.off)return;b.off=true;for(let j=gi(b.z0-.001);j<=gi(b.z1+.001);j++)for(let i=gi(b.x0-.001);i<=gi(b.x1+.001);i++){const a=cells[j*GN+i],k=a.indexOf(b);if(k>=0){a[k]=a[a.length-1];a.pop()}}const k=boxes.indexOf(b);if(k>=0){boxes[k]=boxes[boxes.length-1];boxes.pop()}}
  const hide=r=>{r.gone=true;if(r.cell>=0)recDel(r);if(r.box){delBox(r.box);r.box=null}const m=r.set.mats,o=r.i*16;m[o+13]=-9999;r.set.dirty=true};

  // ---------------------------------------------------------------- materials and pools
  const secT=new T.DataTexture(new Float32Array(NS*5*4),NS,5,T.RGBAFormat,T.FloatType);secT.needsUpdate=true;const sec=secT.image.data,uSec={value:secT};
  const pMat=c.pieceMaterial(PIECE);{const f=pMat.onBeforeCompile;pMat.onBeforeCompile=(s,r)=>{f(s,r);s.uniforms.tSec=uSec;const m='#include <clipping_planes_fragment>';if(s.fragmentShader.includes(m))s.fragmentShader=s.fragmentShader.replace(m,m+'\n{float nd=1./gl_FragCoord.w,di=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));if(nd<3.+4.*di)discard;}');else console.info('no near fade')}}
  const pDepth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});pDepth.onBeforeCompile=s=>{s.uniforms.tSec=uSec;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+SEC_VERT).replace('#include <begin_vertex>','#include <begin_vertex>\n'+SEC_MOVE(false));s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+H1+PIECE.head).replace('#include <map_fragment>',SEC_CUT)};pDepth.customProgramCacheKey=()=>'cityPieceDepth';
  const NV=SLOTS*SV,pg=new T.BufferGeometry(),pa={p:new Float32Array(NV*3),n:new Int8Array(NV*4),u:new Float32Array(NV*2),a:new Uint8Array(NV*4),b:new Uint8Array(NV*4),d:new Uint8Array(NV*4),s:new Float32Array(NV)},PA=[['position','p',3,false],['normal','n',4,true],['aUv','u',2,false],['aA','a',4,true],['aB','b',4,true],['aD','d',4,true],['aS','s',1,false]];
  for(const[nm,k,z,no]of PA)pg.setAttribute(nm,new T.BufferAttribute(pa[k],z,no).setUsage(T.DynamicDrawUsage));{const ix=new Uint16Array(NV/4*6);for(let i=0,k=0;i<NV;i+=4){ix[k++]=i;ix[k++]=i+1;ix[k++]=i+2;ix[k++]=i;ix[k++]=i+2;ix[k++]=i+3}pg.setIndex(new T.BufferAttribute(ix,1))}
  const pieces=own(new T.Mesh(pg,pMat));pieces.castShadow=pieces.receiveShadow=true;pieces.customDepthMaterial=pDepth;pieces.name='pieces';pg.setDrawRange(0,0);
  const partyMesh=own(new T.Mesh(c.party.build(),c.fmat));partyMesh.receiveShadow=true;partyMesh.name='party';

  // rubble, flying bits, heaps, bars: one material
  const rMat=haze(Object.assign(new T.MeshStandardMaterial({roughness:.95,metalness:0}),{name:'cityRubble'}),s=>{s.uniforms.tN={value:tN};s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 iTint;varying vec3 vWN,vL,vTi;').replace('#include <begin_vertex>','#include <begin_vertex>\nvTi=iTint;vL=position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));{vec3 sc=vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz));vWN=normalize(mat3(instanceMatrix)*(normal/max(sc,vec3(1e-6))));}');
    shadeLights(s,cityMap);s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWN,vL,vTi;uniform sampler2D tN;'+H1).replace('#include <map_fragment>',`vec3 wn=normalize(vWN);vec2 pp=abs(wn.y)>.6?vL.xz:abs(wn.x)>.6?vL.zy:vL.xy;float fw=length(fwidth(pp)),dt=1.-smoothstep(.02,.16,fw);vec4 n1=texture2D(tN,pp*.11),n2=texture2D(tN,pp*.47);
vec4 cm=cityS(vHazeP);cSun=citySun(cm,vHazeP+vec3(0.,3.,0.));cSky=citySky(cm,vHazeP)*(.45+.55*smoothstep(-.7,.6,wn.y))*(.5+.5*smoothstep(-.1,1.1,vHazeP.y));cBounce=.55*cSky;
vec3 alb=vTi*(.55+.9*n1.x*n2.x*1.6);vec2 bk=pp*1.15+vec2(n1.w,n1.z)*1.3;float gr=.25+.5*n2.x+.25*h1(floor(pp*3.1+n1.zw*1.6+n2.zw*.9)),g2=h1(floor(bk)),ed=min(min(fract(bk.x),1.-fract(bk.x)),min(fract(bk.y),1.-fract(bk.y)));alb*=mix(1.,(.38+1.1*gr)*(.5+.85*g2)*(.55+.45*smoothstep(.0,.13,ed)),dt);alb=mix(alb,vec3(.43,.34,.255)*(.6+.7*gr),smoothstep(.2,.85,wn.y)*.8*(.45+.8*n1.y)*step(.12,vTi.x+vTi.y));diffuseColor.rgb=alb;`)
    .replace('#include <normal_fragment_maps>','{vec3 w2=normalize(wn+(vec3(h1(floor(bk)+3.),.5,h1(floor(bk)+8.))-.5)*1.1*dt+(vec3(n2.z,.5,n2.w)-.5)*.6*dt);normal=normalize((viewMatrix*vec4(w2,0.)).xyz);}')});
  const inst=(g,n,sh,nm)=>{const m=own(new T.InstancedMesh(g,rMat,n));m.instanceMatrix.setUsage(T.DynamicDrawUsage);g.setAttribute('iTint',dyn(n,3));m.count=0;m.castShadow=sh;m.receiveShadow=true;m.name=nm;return m};
  const slabs=inst(slabGeo(),NSTAT+NFLY,true,'slabs'),mounds=inst(moundGeo(),NHEAP,false,'mounds'),bars=inst(barGeo(),NBAR,false,'bars');
  const span=(a,o,n)=>{a.clearUpdateRanges();if(n>0)a.addUpdateRange(o,n);a.needsUpdate=true};

  // craters and scorch marks
  const dg=new T.InstancedBufferGeometry();dg.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));dg.setAttribute('normal',new T.Float32BufferAttribute([0,0,1,0,0,1,0,0,1,0,0,1],3));dg.setIndex([0,1,2,0,2,3]);const dA={iO:dyn(NDEC,4),iN:dyn(NDEC,4),iC:dyn(NDEC,4),iX:dyn(NDEC,4)};for(const k in dA)dg.setAttribute(k,dA[k]);dg.instanceCount=NDEC;
  const uWT={value:0},dMat=haze(Object.assign(new T.MeshStandardMaterial({transparent:true,depthWrite:false,roughness:.95}),{name:'cityDecal'}),s=>{Object.assign(s.uniforms,{tC:{value:craterTexture()},uWT});
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 iO,iN,iC,iX;varying vec2 vQ;varying vec3 vWN;varying vec4 vX;varying float vR0,vTy;').replace('#include <begin_vertex>',`vec3 transformed;{vec3 n=normalize(iN.xyz+vec3(1e-5,0.,0.));vec3 t=abs(n.y)>.9?vec3(1.,0.,0.):normalize(vec3(n.z,0.,-n.x)),b=cross(n,t);vec2 p=clamp(position.xy*iO.w,iC.xy,iC.zw);vQ=p/max(iO.w,.01);transformed=iO.xyz+t*p.x+b*p.y;
vec3 tc=transformed-cameraPosition;float L=length(tc);transformed=cameraPosition+tc*(1.-min(.3,(iN.w<1.5?.42:.12)/L));if(iX.w<.5)transformed=vec3(0.,-90.,0.);vWN=n;vX=iX;vR0=iO.w;vTy=iN.w;}`);
    shadeLights(s,cityMap);s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vQ;varying vec3 vWN;varying vec4 vX;varying float vR0,vTy;uniform sampler2D tC;uniform float uWT;'+H1).replace('#include <map_fragment>',`
vec3 wN=normalize(vWN),wT=abs(wN.y)>.9?vec3(1.,0.,0.):normalize(vec3(wN.z,0.,-wN.x)),wB=cross(wN,wT),emi=vec3(0.),alb;float al;vec4 cm=cityS(vHazeP+wN*vec3(1.6,0.,1.6));cSun=citySun(cm,vHazeP);cSky=citySky(cm,vHazeP);float age=uWT-vX.x;
if(vTy>.5&&vTy<1.5){float d=length(vQ+.12*(vec2(h1(floor(vQ*5.)+vX.y),h1(floor(vQ*5.)+vX.y+9.))-.5));al=(1.-smoothstep(.35,1.,d))*.9*(1.-smoothstep(16.,26.,age));alb=vec3(.012,.010,.009);float hot=exp(-age*1.7)*smoothstep(.62,.05,d);emi=vec3(5.,1.25,.18)*hot+vec3(3.,2.2,1.2)*hot*hot;al=max(al,min(1.,hot*2.));}
else{float ro=vX.y*6.283,c0=cos(ro),s0=sin(ro);vec2 q=vTy>1.5?mat2(c0,s0,-s0,c0)*vQ:vQ*(vX.y>.5?vec2(-1.,1.):vec2(1.));vec4 t=texture2D(tC,vec2((clamp(q.x,-.99,.99)*.5+.5)*.5+(vTy>1.5?.5:0.),clamp(q.y,-.99,.99)*.5+.5));al=t.a;if(max(abs(q.x),abs(q.y))>.985)al=0.;
 vec3 base=vTy>1.5?vec3(.16,.135,.115):vec3(.42,.35,.29);alb=base*t.r;alb=mix(alb,vec3(.02,.017,.015),step(.75,t.b));alb=mix(alb,vec3(.13,.055,.03),step(.4,t.b)*step(t.b,.6));cBounce=.2*cSky;
 if(t.g>.4){ // gutted rooms: floors seen through the hole
  vec3 v=normalize(vHazeP-cameraPosition);vec3 vt=vec3(dot(v,wT),dot(v,wB),max(.08,-dot(v,wN)));float y=vHazeP.y-vX.z;float px=dot(vHazeP,wT)+31.;vec3 rm;float side=abs(wN.y)>.9?0.:1.;
  float fl=3.4,yf=fract(y/fl)*fl,ty=(vt.y>0.?fl-yf:-yf)/(vt.y+1e-4),tz=2.6/vt.z,rw=4.2,xf=fract(px/rw)*rw,tx=(vt.x>0.?rw-xf:-xf)/(vt.x+1e-4),tt=side>.5?min(min(ty,tx),tz):tz;float hx=px+vt.x*tt,hy=y+vt.y*tt,hz=vt.z*tt,fall=1.-.62*hz/2.6;vec2 rid=floor(vec2(px/rw,y/fl));
  bool back=tt>tz-.01,flr=side>.5&&!back&&tt>ty-.01;rm=back?mix(vec3(.10,.075,.06),vec3(.17,.12,.085),h1(rid)):flr?(vt.y>0.?vec3(.13,.11,.10):vec3(.19,.15,.12)):vec3(.12,.095,.08);rm*=back?.72+.4*step(.45,h1(floor(vec2(hx*1.1,hy*.9)))):.7+.45*h1(floor(vec2(flr?hx:hy,hz)*2.5));
  float slab=side*(1.-smoothstep(.16,.2,min(yf,fl-yf)));alb=mix(rm*fall,vec3(.26,.22,.19),slab*.85);cSun*=slab*.6;cSky*=mix(.6,.85,slab);emi=vec3(1.,.34,.08)*exp(-age*1.6)*(1.-slab)*(.35*fall);cBounce=.05;}
 al*=1.-.0*age;}
diffuseColor=vec4(alb,al);`).replace('#include <normal_fragment_maps>','normal=normalize((viewMatrix*vec4(wN,0.)).xyz);').replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=emi;')});
  dMat.polygonOffset=true;dMat.polygonOffsetFactor=-2;dMat.polygonOffsetUnits=-2;const decals=own(new T.Mesh(dg,dMat));decals.receiveShadow=true;decals.renderOrder=2;decals.name='decals';
  const dec=[];for(let i=0;i<NDEC;i++)dec.push({i,on:false,lot:null,x:0,y:0,z:0,r:0,nx:0,ny:0,nz:0,t:0,cell:-1});let ci=0,bi=0,dDirty=false;

  // dust, smoke and flame
  const ug=new T.InstancedBufferGeometry();ug.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));ug.setIndex([0,1,2,0,2,3]);const uP=dyn(NDUST,4),uC=dyn(NDUST,4);ug.setAttribute('iP',uP);ug.setAttribute('iC',uC);ug.instanceCount=0;
  const uMat=new T.ShaderMaterial({name:'cityDust',transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,uniforms:{sunDir:U.sunDir,hazeFar:U.hazeFar,hazeSun:U.hazeSun,hazeAway:U.hazeAway,hazeD:U.hazeD,cityMap,tP:{value:puffTexture()}},
    vertexShader:`attribute vec4 iP,iC;varying vec2 vU,vSd;varying vec3 vW;varying vec4 vC;varying float vSz;uniform vec3 sunDir;void main(){vSz=iP.w;float s=sin(iC.x),c=cos(iC.x);vec2 p=mat2(c,s,-s,c)*position.xy;vec4 m=viewMatrix*vec4(iP.xyz,1.);float dist=length(m.xyz);vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
vW=iP.xyz+(r*p.x+u*p.y)*iP.w;float k=mod(floor(iC.x*10.),4.);vU=(position.xy*.5+.5)*.5+vec2(mod(k,2.),floor(k*.5))*.5;vec2 sd=(viewMatrix*vec4(sunDir,0.)).xy;vSd=vec2(sd.x*c+sd.y*s,-sd.x*s+sd.y*c)*.045;vC=iC;vC.z*=smoothstep(iP.w*.35,iP.w*1.3+1.,dist);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);if(vC.z<.004)gl_Position=vec4(2.,2.,2.,1.);}`,
    fragmentShader:`#include <common>\n`+HAZE_GLSL+c.shadeGlsl+`uniform sampler2D tP;varying vec2 vU,vSd;varying vec3 vW;varying vec4 vC;varying float vSz;void main(){vec4 t=texture2D(tP,vU);float d=t.r,thin=1.-vC.w;float a=smoothstep(vC.w*.55,vC.w*.55+.5,d)*vC.z*smoothstep(2.5,13.,1./gl_FragCoord.w)*smoothstep(-.1,clamp(vSz*.75,.5,4.),vW.y+d*.25);if(a<.004)discard;float sh=clamp(.55+(t.g-texture2D(tP,vU+vSd).g)*2.6,0.,1.);vec3 col;
if(vC.y>1.5){vec3 f=mix(vec3(3.6,1.5,.32),vec3(1.5,.22,.03),smoothstep(.1,.8,vC.w+.35*(1.-d)));gl_FragColor=vec4(f*a,a*.35);}else{vec4 cm=cityS(vW);float sun=mix(.16,1.,smoothstep(cm.r-14.,cm.r+6.,vW.y)),sky=.45+.55*citySky(cm,vW);vec3 v=normalize(vW-cameraPosition);float bk=pow(max(0.,dot(v,sunDir)),4.);vec3 al=vC.y>.5?vec3(.055,.048,.046):vec3(.50,.41,.335);
col=al*(vec3(1.62,.86,.42)*sun*(.18+1.05*sh+bk*(1.2-d))+vec3(.40,.40,.52)*sky*(.45+.5*sh)+vec3(.10,.055,.03));gl_FragColor=vec4(applyHaze(col,vW,cameraPosition)*a,a);}
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});const dust=own(new T.Mesh(ug,uMat));dust.renderOrder=5;dust.name='dust';
  const du=[];for(let i=0;i<NDUST;i++)du.push({l:0,m:1,x:0,y:0,z:0,vx:0,vy:0,vz:0,s0:1,s1:2,ro:0,rv:0,ty:0,a:1,dr:1,up:0,d:0});let ui=0,dn=0;const ord=du.slice();
  function puff(x,y,z,vx,vy,vz,l,s0,s1,a=.8,ty=0,dr=1.1,up=0){const o=du[ui=(ui+1)%NDUST];o.x=x;o.y=y;o.z=z;o.vx=vx;o.vy=vy;o.vz=vz;o.l=o.m=l;o.s0=s0;o.s1=s1;o.a=a;o.ty=ty;o.dr=dr;o.up=up;o.ro=R()*6.283;o.rv=rnd(-.25,.25);return o}
  // flying bits
  const fl=[];for(let i=0;i<NFLY;i++)fl.push({l:0,x:0,y:0,z:0,vx:0,vy:0,vz:0,s:V(),ax:V(0,1,0),a:0,w:0,c:[.3,.25,.2],n:0});let fi=0,flyN=0;
  function bit(x,y,z,vx,vy,vz,s,col,flat=.4){const o=fl[fi=(fi+1)%NFLY];o.l=rnd(3.5,6);o.x=x;o.y=y;o.z=z;o.vx=vx;o.vy=vy;o.vz=vz;o.s.set(s*rnd(.8,1.5),s*rnd(.6,1.2)*flat,s*rnd(.7,1.2));o.ax.set(R()-.5,R()-.5,R()-.5).normalize();o.a=R()*6;o.w=rnd(-9,9);const k=rnd(.75,1.15);o.c[0]=col[0]*k;o.c[1]=col[1]*k;o.c[2]=col[2]*k;o.n=0}
  const vis=[pieces,partyMesh,slabs,mounds,bars,decals,dust],lin=a=>a.map(v=>(v/255)**2),CONC=[.27,.235,.2];
  for(const l of lots){l.wl=lin(l.wall||[150,130,110]);l.sl=lin(l.stone||[150,130,110])}

  // ---------------------------------------------------------------- damage to walls
  const DO=dA.iO.array,DN=dA.iN.array,DC=dA.iC.array,DX=dA.iX.array;
  function decal(o,x,y,z,nx,ny,nz,r,ty,lot,box){o.on=true;o.lot=lot;o.x=x;o.y=y;o.z=z;o.nx=nx;o.ny=ny;o.nz=nz;o.r=r;o.t=time;o.cell=-1;const i=o.i*4;let tx,tz,bx=0,by=0,bz=0;if(Math.abs(ny)>.9){tx=1;tz=0;bz=-Math.sign(ny)}else{tx=nz;tz=-nx;by=1}
    let a=-r,b=-r,e=r,f=r;if(box){const lo=(d,p,l,h)=>d>0?l-p:p-h,hi=(d,p,l,h)=>d>0?h-p:p-l;if(tx){a=Math.max(a,lo(tx,x,box.x0,box.x1));e=Math.min(e,hi(tx,x,box.x0,box.x1))}else{a=Math.max(a,lo(tz,z,box.z0,box.z1));e=Math.min(e,hi(tz,z,box.z0,box.z1))}if(by){b=Math.max(b,box.y0-y);f=Math.min(f,box.y1-y)}else{b=Math.max(b,lo(bz,z,box.z0,box.z1));f=Math.min(f,hi(bz,z,box.z0,box.z1))}}
    DO[i]=x;DO[i+1]=y;DO[i+2]=z;DO[i+3]=r;DN[i]=nx;DN[i+1]=ny;DN[i+2]=nz;DN[i+3]=ty;DC[i]=a;DC[i+1]=b;DC[i+2]=e;DC[i+3]=f;DX[i]=time;DX[i+1]=R();DX[i+2]=1.2;DX[i+3]=1;dDirty=true;return o}
  // the wall or roof at a point: nearest live building box, then the face the normal asks for
  const F={lot:null,box:null,x:0,y:0,z:0,nx:0,ny:0,nz:0};
  function face(x,y,z,nx,ny,nz){near(x,z,1.4,tmp);let bb=null,bd=1.3;for(const b of tmp){if(!b.lot||b.lot.dead||b.rec)continue;const d=Math.hypot(Math.max(b.x0-x,0,x-b.x1),Math.max(b.y0-y,0,y-b.y1),Math.max(b.z0-z,0,z-b.z1))+(b.kind==='ledge'?.25:0);if(d<bd){bd=d;bb=b}}F.box=bb;F.lot=bb&&bb.lot;F.x=x;F.y=y;F.z=z;F.nx=F.ny=F.nz=0;
    if(Math.abs(ny)>Math.max(Math.abs(nx),Math.abs(nz))){F.ny=ny<0?-1:1;F.y=bb?(ny<0?bb.y0:bb.y1):0}else if(Math.abs(nx)>=Math.abs(nz)){F.nx=nx<0?-1:1;if(bb)F.x=nx<0?bb.x0:bb.x1}else{F.nz=nz<0?-1:1;if(bb)F.z=nz<0?bb.z0:bb.z1}return F}
  function hit(x,y,z,nx,ny,nz,r=1.5,dmg=40){wake();r=cl(r,.4,5);const f=face(x,y,z,nx,ny,nz),l=f.lot;if(!l&&(y>1.2||isWater(x,z)))return null;x=f.x;y=f.y;z=f.z;nx=f.nx;ny=f.ny;nz=f.nz;const g=!l;
    let o=null;for(const d of dec)if(d.i<NCR&&d.on&&d.lot===l&&Math.abs(d.x-x)+Math.abs(d.y-y)+Math.abs(d.z-z)<r*.5&&d.r>=r*.8){o=d;break}
    if(!o)decal(dec[ci=(ci+1)%NCR],x,y,z,nx,ny,nz,r*(g?1.7:1.32),g?2:0,l,f.box);
    const col=g?[.12,.1,.09]:l.wl,n=Math.round((5+r*4)*dq);for(let i=0;i<n;i++){const a=R()*6.283,q=Math.sqrt(R())*r*.7,u=Math.cos(a)*q,w=Math.sin(a)*q,sp=rnd(3,8)+r*1.5,tx=ny?1:nz,tz=ny?0:-nx,by=ny?0:1,bz=ny?1:0;bit(x+tx*u+nx*.3,y+by*w+ny*.3,z+tz*u+bz*w+nz*.3,nx*sp+tx*u*2.2+rnd(-2,2),ny*sp+by*w*1.6+rnd(1,5),nz*sp+tz*u*2.2+bz*w*2.2+rnd(-2,2),rnd(.12,.34)*(1+r*.28),R()<.55?col:CONC,rnd(.3,.8))}
    for(let i=0;i<Math.round((2+r*1.6)*dq);i++){const s=rnd(1.5,5);puff(x+rnd(-r,r)*.4+nx*.5,y+rnd(-r,r)*.4+ny*.5,z+rnd(-r,r)*.4+nz*.5,nx*s+rnd(-1.5,1.5),ny*s+rnd(-.5,1.5),nz*s+rnd(-1.5,1.5),rnd(1.2,2.6),r*.5,r*rnd(1.4,2.2),.55,0,2.2,-.25)}
    if(l)hurt(l,dmg,-nx,-nz);return l}
  function hurt(l,d,dx,dz){if(l.dead)return;l.hp-=d;if(l.hp<=0){l.hp=0;collapse(l,dx,dz)}}
  let lastBurn=null;
  function burn(x,y,z,nx,ny,nz,r=.4){wake();const f=face(x,y,z,nx,ny,nz);if(!f.lot&&(y>1.2||isWater(x,z)))return null;x=f.x;y=f.y;z=f.z;const near1=d=>d&&d.on&&d.i>=NCR&&d.lot===f.lot&&Math.abs(d.x-x)+Math.abs(d.y-y)+Math.abs(d.z-z)<d.r*.42;let o=near1(lastBurn)?lastBurn:null;if(!o)for(let i=NCR;i<NDEC;i++)if(near1(dec[i])){o=dec[i];break}
    if(o){if(time-o.t>.12){o.t=time;DX[o.i*4]=time;dDirty=true}}else{o=dec[NCR+(bi=(bi+1)%(NDEC-NCR))];decal(o,x,y,z,f.nx,f.ny,f.nz,r*rnd(1.5,2.1),1,f.lot,f.box);if(R()<.3*dq)puff(x+f.nx*.3,y+.2,z+f.nz*.3,f.nx,1.2,f.nz,rnd(.8,1.5),.25,rnd(.8,1.3),.4,1,1,.6)}lastBurn=o;return f.lot}

  // ---------------------------------------------------------------- falling buildings
  const slots=[];for(let i=0;i<SLOTS;i++){const a=[];for(let k=0;k<CELLS;k++)a.push({i:i*CELLS+k,on:false,c:V(),h:V(),o:V(),v:V(),rv:V(),w:V(),q:new T.Quaternion(),t0:0,hit:false,k:0});slots.push({i,lot:null,t:0,cells:a,n:0,g:G,dx:0,dz:0,ph:0,T:3,vn:0,pt:0,gone:0,heap:null})}
  const cx=[],cy=[],cz=[],W3=new Float32Array(8);
  /** Copies the building's quads into the slot, each cut to the cells it runs through. */
  function carve(S,l,nx,ny,nz,m){let vo=S.i*SV;const v0=vo,vEnd=vo+SV,P=pa.p,N=pa.n,Uu=pa.u,A=pa.a,B=pa.b,D=pa.d,Q=pa.s,cut=[cx,cy,cz],cnt=[nx,ny,nz],s0=W3,rg=[0,0,0,0,0,0];
    const sub=(g,q,k,f0,f1,t0,t1)=>{if(vo+4>vEnd)return;for(let e=0;e<4;e++){const s=e===1||e===2?f1:f0,t=e>1?t1:t0,a=(1-s)*(1-t),b=s*(1-t),c1=s*t,d=(1-s)*t,o=vo+e;for(let j=0;j<3;j++)P[o*3+j]=g.p[q*3+j]*a+g.p[q*3+3+j]*b+g.p[q*3+6+j]*c1+g.p[q*3+9+j]*d;for(let j=0;j<2;j++)Uu[o*2+j]=g.u[q*2+j]*a+g.u[q*2+2+j]*b+g.u[q*2+4+j]*c1+g.u[q*2+6+j]*d;for(let j=0;j<4;j++){N[o*4+j]=g.nr[q*4+j];A[o*4+j]=g.a[q*4+j];B[o*4+j]=g.b[q*4+j];D[o*4+j]=g.d[(q+e)*4+j]}Q[o]=k}vo+=4};
    for(let pass=0;pass<2;pass++)for(const[g,n0,n1]of l.ranges)for(let q=n0;q<n1;q+=4){if((g.f[q>>2]?1:0)!==pass)continue;const p=g.p,i=q*3;let sx=0,tx=0;for(let j=1;j<3;j++){if(Math.abs(p[i+3+j]-p[i+j])>Math.abs(p[i+3+sx]-p[i+sx]))sx=j;if(Math.abs(p[i+9+j]-p[i+j])>Math.abs(p[i+9+tx]-p[i+tx]))tx=j}
      for(let j=0;j<3;j++){let lo=1e9,hi=-1e9;for(let e=0;e<4;e++){const v=p[i+e*3+j];if(v<lo)lo=v;if(v>hi)hi=v}const c1=cut[j],n=cnt[j],w=hi-lo>1.2?m:0;let a=0,b=n-1;if(w){while(a<n-1&&c1[a+1]+w<lo)a++;while(b>0&&c1[b]-w>hi)b--}else{const mid=(lo+hi)/2;while(a<n-1&&c1[a+1]<mid)a++;b=a}rg[j*2]=a;rg[j*2+1]=b}
      const sa=p[i+sx],sd=p[i+3+sx]-sa,ta=p[i+tx],td=p[i+9+tx]-ta;
      for(let y=rg[2];y<=rg[3];y++)for(let z=rg[4];z<=rg[5];z++)for(let x=rg[0];x<=rg[1];x++){s0[0]=x;s0[1]=y;s0[2]=z;let f0=0,f1=1,t0=0,t1=1;const cs=s0[sx],ct=s0[tx];if(rg[sx*2]!==rg[sx*2+1]&&sx!==tx){let a=cs>0?(cut[sx][cs]-m-sa)/sd:sd>0?0:1,b=cs<cnt[sx]-1?(cut[sx][cs+1]+m-sa)/sd:sd>0?1:0;if(a>b){const w=a;a=b;b=w}f0=cl(a);f1=cl(b)}if(rg[tx*2]!==rg[tx*2+1]){let a=ct>0?(cut[tx][ct]-m-ta)/td:td>0?0:1,b=ct<cnt[tx]-1?(cut[tx][ct+1]+m-ta)/td:td>0?1:0;if(a>b){const w=a;a=b;b=w}t0=cl(a);t1=cl(b)}if(f1-f0>1e-4&&t1-t0>1e-4)sub(g,q,S.i*CELLS+y*nx*nz+z*nx+x,f0,f1,t0,t1)}}
    // floors where the building snaps
    const f4=(x0,x1,z0,z1,y,k)=>{if(vo+4>vEnd||x1-x0<.5||z1-z0<.5)return;const p=[x0,y,z1,x1,y,z1,x1,y,z0,x0,y,z0];for(let e=0;e<4;e++){const o=vo+e;for(let j=0;j<3;j++)P[o*3+j]=p[e*3+j];N[o*4]=0;N[o*4+1]=127;N[o*4+2]=0;N[o*4+3]=0;Uu[o*2]=p[e*3]/4;Uu[o*2+1]=-p[e*3+2]/4;A[o*4]=132;A[o*4+1]=122;A[o*4+2]=112;A[o*4+3]=9;B[o*4]=B[o*4+1]=B[o*4+2]=100;B[o*4+3]=0;D[o*4]=c.ids.PLAIN;D[o*4+1]=190;Q[o]=k}vo+=4};
    for(let y=0;y<ny;y++)for(const[lv,off]of[[cy[y],.95],[cy[y+1],-.95],[(cy[y]+cy[y+1])/2,0]]){if(lv<1||lv>l.h-1)continue;for(const t of l.tiers)if(t.y0<=lv&&t.y1>lv)for(let z=0;z<nz;z++)for(let x=0;x<nx;x++)f4(Math.max(t.x0+.1,x?cx[x]-m:-1e9),Math.min(t.x1-.1,x<nx-1?cx[x+1]+m:1e9),Math.max(t.z0+.1,z?cz[z]-m:-1e9),Math.min(t.z1-.1,z<nz-1?cz[z+1]+m:1e9),lv+off,S.i*CELLS+y*nx*nz+z*nx+x)}
    S.vn=vo-v0;for(const[nm,k,w]of PA){const a=pg.attributes[nm];a.addUpdateRange(v0*w,S.vn*w);a.needsUpdate=true}}
  const range=()=>{let e=0;for(const S of slots)if(S.lot)e=Math.max(e,(S.i*SV+S.vn)/4*6);pg.setDrawRange(0,e)};
  const cellAt=(S,x,y,z)=>{let b=null,bd=1e9;for(let i=0;i<S.n;i++){const k=S.cells[i],d=Math.max(Math.abs(x-k.c.x)-k.h.x,0)+Math.max(Math.abs(y-k.c.y)-k.h.y,0)+Math.max(Math.abs(z-k.c.z)-k.h.z,0);if(d<bd){bd=d;b=k}}return b};
  function collapse(l,dx=0,dz=0){if(!l||l.dead)return false;wake();l.dead=true;l.hp=0;flag[l.id*4]=255;wk.tLot.value.needsUpdate=true;
    let S=slots.find(s=>!s.lot);if(!S){S=slots[0];for(const s of slots)if(s.t/s.T>S.t/S.T)S=s;finish(S)}
    const dl=Math.hypot(dx,dz);if(dl<.01){const a=R()*6.283;dx=Math.sin(a);dz=Math.cos(a)}else{dx/=dl;dz/=dl}
    const w=l.x1-l.x0,d=l.z1-l.z0,h=l.h,nx=w>13?2:1,nz=d>13?2:1,ny=cl(Math.round(h/9),1,Math.floor(CELLS/(nx*nz))),y0=l.y0||0;S.lot=l;S.t=0;S.dx=dx;S.dz=dz;S.ph=0;S.pt=0;S.gone=0;S.n=nx*ny*nz;S.T=cl(2.5+h/62,2.6,5);S.g=Math.max(G,2*h/((S.T-.75)**2)*.92);
    cx.length=cy.length=cz.length=0;for(let i=0;i<=nx;i++)cx.push(lerp(l.x0,l.x1,i/nx)+(i&&i<nx?rnd(-.14,.14)*w:0));for(let i=0;i<=nz;i++)cz.push(lerp(l.z0,l.z1,i/nz)+(i&&i<nz?rnd(-.14,.14)*d:0));for(let i=0;i<=ny;i++)cy.push(lerp(y0,h,i/ny)+(i&&i<ny?rnd(-.22,.22)*(h-y0)/ny:0));
    for(let y=0;y<ny;y++)for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){const k=S.cells[y*nx*nz+z*nx+x],i=k.i;k.on=true;k.hit=false;k.k=y;k.c.set((cx[x]+cx[x+1])/2,(cy[y]+cy[y+1])/2,(cz[z]+cz[z+1])/2);k.h.set((cx[x+1]-cx[x])/2,(cy[y+1]-cy[y])/2,(cz[z+1]-cz[z])/2);k.o.set(0,0,0);k.v.set(0,0,0);k.rv.set(0,0,0);k.q.identity();
        const f=ny>1?y/(ny-1):.5,side=(k.c.x-(l.x0+l.x1)/2)/w*dx+(k.c.z-(l.z0+l.z1)/2)/d*dz;k.t0=.42+y*Math.min(.15,.55/ny)-side*.38+rnd(0,.12);const tip=rnd(.10,.26)*(.4+f)*(28/Math.max(28,h)*.5+.5);k.w.set(dz*tip+rnd(-.09,.09),rnd(-.10,.10),-dx*tip+rnd(-.09,.09));k.lean=rnd(.8,1.5)*(.25+f)*Math.min(5,h*.085);
        const e=(r,a,b,c1,g)=>{const o=(r*NS+i)*4;sec[o]=a;sec[o+1]=b;sec[o+2]=c1;sec[o+3]=g};e(0,0,0,0,1);e(1,0,0,0,1);e(2,k.c.x,k.c.y,k.c.z,0);e(3,x?cx[x]-.8:-1e4,y?cy[y]-.8:-1e4,z?cz[z]-.8:-1e4,0);e(4,x<nx-1?cx[x+1]+.8:1e4,y<ny-1?cy[y+1]+.8:1e4,z<nz-1?cz[z+1]+.8:1e4,0)}
    for(let i=S.n;i<CELLS;i++){S.cells[i].on=false;sec[S.cells[i].i*4+3]=0}
    carve(S,l,nx,ny,nz,.8);range();secT.needsUpdate=true;
    for(const b of l.boxes)if(!b.rec||b.rec.lot===l)delBox(b);
    for(const r of l.recs)if(!r.gone){r.box=null;if(r.cell>=0)recDel(r);r.ride=cellAt(S,r[0],r[1]+1,r[2])}
    for(const o of dec)if(o.on&&o.lot===l)o.ride=cellAt(S,o.x,o.y,o.z);
    makeHeap(S,l,w,d,h);
    // the base bursts
    const per=2*(w+d),n=Math.round(cl(per/7,6,22)*dq);for(let i=0;i<n;i++){let q=(i+R())/n*per,x,z,ox=0,oz=0;if(q<w){x=l.x0+q;z=l.z1;oz=1}else if((q-=w)<d){x=l.x1;z=l.z0+q;ox=1}else if((q-=d)<w){x=l.x0+q;z=l.z0;oz=-1}else{q-=w;x=l.x0;z=l.z0+q;ox=-1}const v=rnd(3,8);puff(x+ox*.6,y0+rnd(.5,4),z+oz*.6,ox*v,rnd(0,1.5),oz*v,rnd(2.8,4.6),2.4,rnd(5.5,9.5),.8,0,1.3,.12)}
    hooks.collapse&&hooks.collapse(l,'start');return true}
  function finish(S){if(!S.lot)return;for(let p=S.ph;p<2;p++)phase(S,p);for(let i=0;i<S.n;i++){S.cells[i].on=false;sec[S.cells[i].i*4+3]=0}secT.needsUpdate=true;const l=S.lot;for(const r of l.recs)if(!r.gone)hide(r);for(const o of dec)if(o.on&&o.lot===l){o.on=false;DX[o.i*4+3]=0;dDirty=true}S.lot=null;range();if(S.heap){S.heap.rise=1;S.heap.done=true;sDirty=true}hooks.collapse&&hooks.collapse(l,'end')}
  const pend=[];
  for(const l of lots)if(l.kind==='bridge')l.ends=lots.filter(o=>o.kind==='building'&&o.x1>l.x0-1&&o.x0<l.x1+1&&o.z1>l.z0-1&&o.z0<l.z1+1);
  function phase(S,p){const l=S.lot,x=(l.x0+l.x1)/2,z=(l.z0+l.z1)/2;S.ph=p+1;if(p===0){for(const o of lots)if(o.ends&&!o.dead&&o.ends.includes(l))pend.push([o,1e9,S.dx,S.dz]);
      // debris reaches the street and the neighbours
      const r=Math.max(l.x1-l.x0,l.z1-l.z0)/2,ex=Math.min(16,l.h*.22);pend.push([x+S.dx*(r*.7+ex*.4),1,z+S.dz*(r*.7+ex*.4),r*.6+ex*.7,7,S.dx,.25,S.dz]);if(l.kind==='building')for(const o of lots)if(!o.dead&&o!==l){const m=1.5;const a=S.dx*ex,b=S.dz*ex;if(o.x1>l.x0-m+Math.min(0,a)&&o.x0<l.x1+m+Math.max(0,a)&&o.z1>l.z0-m+Math.min(0,b)&&o.z0<l.z1+m+Math.max(0,b)){const toward=((o.x0+o.x1)/2-x)*S.dx+((o.z0+o.z1)/2-z)*S.dz>0;pend.push([o,o.hp0*(toward?.34:.12)*Math.min(1.3,l.h/45),S.dx,S.dz])}}
      hooks.collapse&&hooks.collapse(l,'mid')}else if(S.heap)for(const b of S.heap.box)S.heap.boxes.push(c.addBox(...b,'prop'))}
  function fall(S,dt){const l=S.lot;S.t+=dt;let alive=0,top=0;
    for(let i=0;i<S.n;i++){const k=S.cells[i];if(!k.on)continue;const o=k.i*4,t=S.t-k.t0;if(t<=0){const a=.05*smooth(0,.4,S.t);sec[o]=Math.sin(S.t*61+k.k*2)*a;sec[o+2]=Math.cos(S.t*53+k.k*3)*a;alive++;top=Math.max(top,k.c.y+k.h.y);continue}
      if(!k.hit){k.v.y-=S.g*dt;k.v.x+=S.dx*k.lean*dt;k.v.z+=S.dz*k.lean*dt}else{k.v.y=Math.max(k.v.y-S.g*.35*dt,-19);k.v.x*=1-1.5*dt;k.v.z*=1-1.5*dt}
      k.o.addScaledVector(k.v,dt);k.rv.addScaledVector(k.w,dt*(1+t*1.7));const a=k.rv.length();if(a>1e-5)k.q.setFromAxisAngle(v1.copy(k.rv).divideScalar(a),a);
      const y=k.c.y+k.o.y,x=k.c.x+k.o.x,z=k.c.z+k.o.z,ext=k.h.y+Math.min(3,a*Math.max(k.h.x,k.h.z)*.7);
      if(!k.hit&&y-k.h.y<.6){k.hit=true;S.gone++;const sp=Math.min(24,-k.v.y);k.v.y*=.62;const ax=x-(l.x0+l.x1)/2,az=z-(l.z0+l.z1)/2,al=Math.hypot(ax,az)||1,ux=ax/al,uz=az/al;k.v.x+=ux*rnd(1,4);k.v.z+=uz*rnd(1,4);k.w.multiplyScalar(1.8);
        const n=Math.max(2,Math.round((S.n>16?5:8)*dq));for(let j=0;j<n;j++){const s=rnd(.35,1)*(4+sp*.42),e=rnd(-.8,.8),ca=Math.cos(e),sa=Math.sin(e),px=ux*ca-uz*sa,pz=uz*ca+ux*sa,s0=rnd(3,5.5);puff(x+px*k.h.x*rnd(.6,1.2),rnd(.8,3.5),z+pz*k.h.z*rnd(.6,1.2),px*s,rnd(.3,3.2),pz*s,rnd(5,9),s0,s0+rnd(6,11),rnd(.78,.97),0,.95,.2)}
        for(let j=0;j<Math.round(5*dq);j++){const e=rnd(-1,1),ca=Math.cos(e),sa=Math.sin(e),s=rnd(3,11);bit(x+ux*k.h.x,rnd(1,4),z+uz*k.h.z,(ux*ca-uz*sa)*s,rnd(2,8),(uz*ca+ux*sa)*s,rnd(.35,1.25),R()<.5?l.wl:CONC,rnd(.25,.7))}
        if(hooks.thud&&(i&3)===0)hooks.thud(v2.set(x,1,z),sp)}
      if(y+ext<-.3||S.t>S.T+2.5){k.on=false;sec[o+3]=0;continue}
      alive++;top=Math.max(top,y+k.h.y);sec[o]=k.o.x;sec[o+1]=k.o.y;sec[o+2]=k.o.z;sec[o+3]=1;const q=(NS+k.i)*4;sec[q]=k.q.x;sec[q+1]=k.q.y;sec[q+2]=k.q.z;sec[q+3]=k.q.w}
    secT.needsUpdate=true;
    // floors breaking: dust and slabs from the cracks, a column where the building stood
    S.pt-=dt*dq;while(S.pt<0&&S.t>.3&&alive){S.pt+=S.n>20?.022:.032;const k=S.cells[R()*S.n|0];if(!k.on)continue;const sx=R()<.5?-1:1,x=k.c.x+k.o.x,y=k.c.y+k.o.y-k.h.y,z=k.c.z+k.o.z,ox=R()<.5?sx:0,oz=ox?0:sx;if(y>1.5&&S.t>k.t0){puff(x+(ox?ox*k.h.x:rnd(-1,1)*k.h.x),y,z+(oz?oz*k.h.z:rnd(-1,1)*k.h.z),ox*rnd(1,4),k.v.y*.45,oz*rnd(1,4),rnd(2.2,4.2),2.4,rnd(6,10.5),.85,0,1.2);if(R()<.7)bit(x+ox*k.h.x,y,z+oz*k.h.z,ox*rnd(1,6)+S.dx*2,k.v.y*.7+rnd(0,3),oz*rnd(1,6)+S.dz*2,rnd(.3,1.3),R()<.6?l.wl:CONC,rnd(.2,.5))}
      else if(S.gone&&R()<.6)puff(rnd(l.x0,l.x1),rnd(1,Math.max(4,top*.5)),rnd(l.z0,l.z1),rnd(-1.5,1.5),rnd(.5,3.5),rnd(-1.5,1.5),rnd(5,9),5,rnd(9,15),.85,0,.8,.12)}
    // roof props and craters ride on their piece of wall
    for(const r of l.recs)if(!r.gone){const k=r.ride;if(!k||!k.on){hide(r);continue}m2.makeTranslation(-k.c.x,-k.c.y,-k.c.z);m1.makeRotationFromQuaternion(k.q).multiply(m2);m1.elements[12]+=k.c.x+k.o.x;m1.elements[13]+=k.c.y+k.o.y;m1.elements[14]+=k.c.z+k.o.z;m2.fromArray(r.set.mats0,r.i*16);m1.multiply(m2).toArray(r.set.mats,r.i*16);r.set.dirty=true}
    for(const d of dec)if(d.on&&d.lot===l){const k=d.ride,j=d.i*4;if(!k||!k.on){d.on=false;DX[j+3]=0}else{v1.set(d.x,d.y,d.z).sub(k.c).applyQuaternion(k.q).add(k.c).add(k.o);DO[j]=v1.x;DO[j+1]=v1.y;DO[j+2]=v1.z;v1.set(d.nx,d.ny,d.nz).applyQuaternion(k.q);DN[j]=v1.x;DN[j+1]=v1.y;DN[j+2]=v1.z}dDirty=true}
    if(S.heap){const q=smooth(.38,.95,S.t/S.T);if(q!==S.heap.rise){S.heap.rise=q;sDirty=true}}
    if(S.ph===0&&(S.gone>=S.n*.3||S.t>S.T*.5))phase(S,0);if(S.ph===1&&S.t>S.T*.72)phase(S,1);if(!alive)finish(S)}

  // ---------------------------------------------------------------- rubble that stays
  const heaps=[];let sDirty=false,nSt=0;const hv=V(),hq=new T.Quaternion(),he=new T.Euler(),hs=V();
  function makeHeap(S,l,w,d,h){if(l.kind==='bridge'||isWater((l.x0+l.x1)/2,(l.z0+l.z1)/2)){S.heap=null;return}const small=l.kind!=='building'&&l.kind!=='shed',H=small?cl(h*.05,.5,1.2):cl(1.7+h*.075,2.2,8),x=(l.x0+l.x1)/2+S.dx*1.2,z=(l.z0+l.z1)/2+S.dz*1.2,W=w+(small?1:4),D=d+(small?1:4),P={x,z,H,sl:[],bars:[],rise:0,done:false,boxes:[],box:[],m:new T.Matrix4(),tint:[0,0,0],lot:l};
    P.m.compose(hv.set(x,0,z),hq.setFromAxisAngle(v1.set(0,1,0),R()<.5?0:Math.PI),hs.set(W,H,D));for(let j=0;j<3;j++)P.tint[j]=lerp(CONC[j],l.wl[j],.42)*.8;
    const surf=(u,v)=>{const a=Math.abs(u),b=Math.abs(v),e=Math.max(a,b)*.55+Math.hypot(u,v)*.45;return Math.pow(cl(1-e),.62)*.82*H};
    const n=small?9:cl(Math.round(w*d/7.5),40,130);for(let i=0;i<n;i++){const out=i<n*.28,a=R()*6.283,r=Math.sqrt(R())*(out?1:.86),u=out?Math.cos(a)*rnd(.95,1.2):Math.cos(a)*r,v=out?Math.sin(a)*rnd(.95,1.2):Math.sin(a)*r,big=(small?.7:1)*(out?rnd(.5,1.5):i%4===0?rnd(2.6,5.2):rnd(.8,2.6)),y=surf(u,v),t=out?.3:rnd(.15,.85),ya=R()*6.283,m=new T.Matrix4();he.set(Math.sin(ya)*t,R()*6.283,Math.cos(ya)*t);const th=out?rnd(.3,.6)*big*.6:rnd(.28,.5);m.compose(hv.set(x+u*W/2,y+th*.3+big*Math.sin(t)*.16,z+v*D/2),hq.setFromEuler(he),hs.set(big*rnd(.9,1.6),th,big*rnd(.7,1.1)));const k=R(),q=k<.45?l.wl:k<.6?l.sl:CONC,f=rnd(.65,1.1);P.sl.push({m,c:[q[0]*f,q[1]*f,q[2]*f],big:big>2.4})}
    const nb=small?2:cl(Math.round(n*.14),4,14);for(let i=0;i<nb;i++){const s=P.sl[n-1-i],m=new T.Matrix4();he.set(rnd(-.7,.7),R()*6,rnd(-.7,.7));m.compose(hv.setFromMatrixPosition(s.m),hq.setFromEuler(he),hs.setScalar(rnd(1.1,2.2)));P.bars.push(m)}
    if(!small){P.box=[[x-W*.44,x+W*.44,0,H*.34,z-D*.44,z+D*.44],[x-W*.27,x+W*.27,0,H*.66,z-D*.27,z+D*.27]]}S.heap=P;heaps.push(P);sDirty=true}
  function statics(){sDirty=false;const A=slabs.instanceMatrix.array,B=slabs.geometry.attributes.iTint.array,MA=mounds.instanceMatrix.array,MB=mounds.geometry.attributes.iTint.array,E=bars.instanceMatrix.array,F2=bars.geometry.attributes.iTint.array;let n=0,mn=0,bn=0;for(const p of heaps)p.d=Math.hypot(p.x-camP.x,p.z-camP.z);heaps.sort((a,b)=>a.d-b.d);
    for(const p of heaps){if(p.rise<=0)continue;if(mn<NHEAP&&p.d<520){p.m.toArray(MA,mn*16);MA[mn*16+13]=(p.rise-1)*p.H*1.05;MB.set(p.tint,mn*3);mn++}if(p.d<260&&p.rise>.55){const y=(p.rise-1)*p.H*1.6;for(const s of p.sl)if(n<NSTAT&&(s.big||p.d<95)){s.m.toArray(A,n*16);A[n*16+13]+=y;B.set(s.c,n*3);n++}if(p.d<75)for(const m of p.bars)if(bn<NBAR){m.toArray(E,bn*16);E[bn*16+13]+=y;F2[bn*3]=.12;F2[bn*3+1]=.055;F2[bn*3+2]=.035;bn++}}}
    nSt=n;mounds.count=mn;bars.count=bn;span(mounds.instanceMatrix,0,mn*16);span(mounds.geometry.attributes.iTint,0,mn*3);span(bars.instanceMatrix,0,bn*16);span(bars.geometry.attributes.iTint,0,bn*3)}

  // ---------------------------------------------------------------- bodies
  const bodies=[],free=[];for(let i=0;i<MAXB+8;i++)free.push({pos:V(),vel:V(),quat:new T.Quaternion(),w:V(),h:V(),c:0,s:1,kind:'',rec:null,r:1,hp:0,held:false,burning:0,t:0,calm:0,burnt:false,I:1,m:1,inv:0,wet:false});
  const store=b=>{const r=b.rec,m=r.set.mats;v1.set(0,-b.c,0).applyQuaternion(b.quat).add(b.pos);m1.compose(v1,b.quat,v2.setScalar(b.s));m1.toArray(m,r.i*16);r.set.dirty=true;r.x=b.pos.x;r.y=b.pos.y-b.c;r.z=b.pos.z};
  function body(r){if(r.body)return r.body;if(bodies.length>=MAXB){let o=null;for(const b of bodies)if(!b.held&&(!o||b.t>o.t))o=b;if(o)settle(o)}const b=free.pop();if(!b)return null;const K=BODY[r.kind];if(r.box){delBox(r.box);r.box=null}if(r.cell>=0)recDel(r);r.body=b;b.rec=r;b.kind=r.kind;m1.fromArray(r.set.mats,r.i*16).decompose(v1,b.quat,v2);b.s=v2.x;b.c=K.c*b.s;b.h.set(K.h[0],K.h[1],K.h[2]).multiplyScalar(b.s);b.pos.set(0,b.c,0).applyQuaternion(b.quat).add(v1);b.vel.set(0,0,0);b.w.set(0,0,0);b.r=b.h.length()*.8;b.I=(b.h.x**2+b.h.y**2+b.h.z**2)*.52;b.m=K.m;b.hp=r.burnt?0:100;b.burnt=!!r.burnt;b.burning=0;b.held=false;b.t=0;b.calm=0;b.wet=false;b.ig=0;bodies.push(b);return b}
  const drop=b=>{const i=bodies.indexOf(b);if(i>=0)bodies.splice(i,1);b.rec.body=null;b.rec=null;b.held=false;free.push(b)};
  function settle(b){const r=b.rec;if(b.pos.y<-2||b.wet){drop(b);hide(r);return}store(b);recAdd(r);
    // tight upright box round the resting body
    m1.makeRotationFromQuaternion(b.quat);const e=m1.elements,hx=Math.abs(e[0])*b.h.x+Math.abs(e[4])*b.h.y+Math.abs(e[8])*b.h.z,hy=Math.abs(e[1])*b.h.x+Math.abs(e[5])*b.h.y+Math.abs(e[9])*b.h.z,hz=Math.abs(e[2])*b.h.x+Math.abs(e[6])*b.h.y+Math.abs(e[10])*b.h.z;if(r.kind!=='tree'&&r.kind!=='lamp'&&r.kind!=='bench'){r.box=c.addBox(b.pos.x-hx*.94,b.pos.x+hx*.94,Math.max(0,b.pos.y-hy),b.pos.y+hy*.96,b.pos.z-hz*.94,b.pos.z+hz*.94,'prop');r.box.rec=r}drop(b)}
  const bits=(r,x,y,z,v,vx=0,vy=0,vz=0)=>{const B=BITS[r.kind];if(!B)return;const n=Math.ceil(B[1]*dq);for(let i=0;i<n;i++)bit(x+rnd(-1,1)*B[0]*2,y+rnd(0,1)*B[0]*3,z+rnd(-1,1)*B[0]*2,vx*.7+rnd(-v,v),vy*.5+rnd(1,v+2),vz*.7+rnd(-v,v),rnd(.5,1.2)*B[0],B[2],rnd(.2,.6))};
  const explode=b=>{if(b.burnt)return;b.burnt=true;b.hp=0;b.burning=rnd(6,9);b.rec.burnt=true;const t=b.rec.set.tint,i=b.rec.i*3;t[i]=-Math.max(.05,t[i]);t[i+1]=-Math.max(.05,Math.abs(t[i+1]));t[i+2]=-Math.max(.05,Math.abs(t[i+2]));boomFx(b.pos,1);b.vel.multiplyScalar(.35);b.vel.y+=rnd(4,7);b.w.set(rnd(-5,5),rnd(-3,3),rnd(-5,5));pend.push([b.pos.clone(),b.kind])};
  function boomFx(p,k){for(let i=0;i<9*dq;i++)puff(p.x+rnd(-1,1)*k,p.y+rnd(0,1.4)*k,p.z+rnd(-1,1)*k,rnd(-5,5)*k,rnd(1,7)*k,rnd(-5,5)*k,rnd(.35,.8),1*k,rnd(2.2,3.6)*k,1,2,3,1);for(let i=0;i<7*dq;i++)puff(p.x+rnd(-1,1)*k,p.y+rnd(.5,2)*k,p.z+rnd(-1,1)*k,rnd(-2,2)*k,rnd(2,6)*k,rnd(-2,2)*k,rnd(2,4),1.3*k,rnd(3.5,5.5)*k,.7,1,1.3,.9);for(let i=0;i<9*dq;i++)bit(p.x,p.y+.4,p.z,rnd(-9,9),rnd(3,12),rnd(-9,9),rnd(.18,.5),[.05,.045,.04],.3)}
  const axs=[V(),V(),V()],r0=V(),n0=V(),vp=V(),rn=V(),cor=V();
  function step(b,dt){b.vel.y-=G*1.25*dt;b.pos.addScaledVector(b.vel,dt);const wl=b.w.length();if(wl>14)b.w.multiplyScalar(14/wl);if(wl>1e-4){q1.setFromAxisAngle(v1.copy(b.w).normalize(),Math.min(wl,14)*dt);b.quat.premultiply(q1).normalize()}
    if(b.wet||isWater(b.pos.x,b.pos.z)&&b.pos.y<c.WATER_Y+.4){if(!b.wet){b.wet=true;for(let i=0;i<8*dq;i++)puff(b.pos.x+rnd(-1.5,1.5),c.WATER_Y+.4,b.pos.z+rnd(-1.5,1.5),rnd(-2,2),rnd(3,8),rnd(-2,2),1.1,.5,rnd(1.4,2.4),.6,0,1.5,-6);hooks.thud&&hooks.thud(b.pos,8)}b.vel.multiplyScalar(1-2.4*dt);b.vel.y=Math.max(b.vel.y,-1.6);b.burning=0;return 0}
    m1.makeRotationFromQuaternion(b.quat).extractBasis(axs[0],axs[1],axs[2]);near(b.pos.x,b.pos.z,b.r*1.3+.3,tmp);let max=0,gd=0,cn=0;cor.set(0,0,0);let hitBox=null,hx=0,hy=0,hz=0,hnx=0,hny=0,hnz=0;
    for(let i=0;i<8;i++){r0.set(0,0,0).addScaledVector(axs[0],i&1?b.h.x:-b.h.x).addScaledVector(axs[1],i&2?b.h.y:-b.h.y).addScaledVector(axs[2],i&4?b.h.z:-b.h.z);const x=b.pos.x+r0.x,y=b.pos.y+r0.y,z=b.pos.z+r0.z;
      for(let j=-1;j<tmp.length;j++){let dep;if(j<0){if(y>=0||isWater(x,z))continue;dep=-y;n0.set(0,1,0)}else{const k=tmp[j];if(x<=k.x0||x>=k.x1||y<=k.y0||y>=k.y1||z<=k.z0||z>=k.z1)continue;const ax=Math.max(k.x0-b.pos.x,b.pos.x-k.x1),ay=Math.max(k.y0-b.pos.y,b.pos.y-k.y1),az=Math.max(k.z0-b.pos.z,b.pos.z-k.z1);if(ax>=ay&&ax>=az){n0.set(b.pos.x<(k.x0+k.x1)/2?-1:1,0,0);dep=n0.x<0?x-k.x0:k.x1-x}else if(ay>=az){n0.set(0,b.pos.y<(k.y0+k.y1)/2?-1:1,0);dep=n0.y<0?y-k.y0:k.y1-y}else{n0.set(0,0,b.pos.z<(k.z0+k.z1)/2?-1:1);dep=n0.z<0?z-k.z0:k.z1-z}}
        cor.x=Math.abs(n0.x*dep)>Math.abs(cor.x)?n0.x*dep:cor.x;cor.y=Math.abs(n0.y*dep)>Math.abs(cor.y)?n0.y*dep:cor.y;cor.z=Math.abs(n0.z*dep)>Math.abs(cor.z)?n0.z*dep:cor.z;
        vp.crossVectors(b.w,r0).add(b.vel);const vn=vp.dot(n0);cn++;if(vn>=0)continue;if(-vn>max){max=-vn;hitBox=j<0?null:tmp[j];hx=x;hy=y;hz=z;hnx=n0.x;hny=n0.y;hnz=n0.z}
        rn.crossVectors(r0,n0);const im=(1+(vn<-3?.22:0))*-vn/(1+rn.lengthSq()/b.I);b.vel.addScaledVector(n0,im);b.w.addScaledVector(rn,im/b.I);
        vp.crossVectors(b.w,r0).add(b.vel);vp.addScaledVector(n0,-vp.dot(n0));const tl=vp.length();if(tl>1e-3){vp.divideScalar(tl);rn.crossVectors(r0,vp);const ft=Math.min(.55*im+.02,tl/(1+rn.lengthSq()/b.I));b.vel.addScaledVector(vp,-ft);b.w.addScaledVector(rn,-ft/b.I)}}}
    b.pos.addScaledVector(cor,.8);if(cn){b.w.multiplyScalar(1-1.6*dt);b.vel.x*=1-.9*dt;b.vel.z*=1-.9*dt}
    if(max>13||max>4&&(b.lastHit||0)<b.t-.25){b.lastHit=b.t;impact(b,max,hitBox,hx,hy,hz,hnx,hny,hnz)}
    return cn}
  function impact(b,v,box,x,y,z,nx,ny,nz){hooks.thud&&hooks.thud(b.pos,v);const K=BODY[b.kind],car=b.kind==='car'||b.kind==='van';
    if(box&&box.rec&&!box.rec.body&&BODY[box.rec.kind]&&v>5){const o=body(box.rec);if(o){o.vel.set(-nx,.25,-nz).multiplyScalar(v*.55*Math.min(1.6,b.m/o.m));o.w.set(rnd(-2,2),rnd(-2,2),rnd(-2,2));if(v>13&&(o.kind==='car'||o.kind==='van'))explode(o)}}
    if(box&&box.lot&&!box.rec&&v>9)pend.push([x,y,z,nx,ny,nz,cl(v*.07*b.m**.3,.7,2.8),v*2.6*b.m,'h']);
    if(!box&&v>9)pend.push([x,0,z,0,1,0,cl(v*.05,.6,1.6),0,'h']);
    for(let i=0;i<Math.min(6,v*.35)*dq;i++)puff(x,y+.2,z,nx*2+rnd(-2.5,2.5),ny+rnd(0,1.5),nz*2+rnd(-2.5,2.5),rnd(.6,1.3),.4,rnd(1,2),.5,0,2);
    if(car&&v>13)explode(b);else if(K.brk&&v>K.brk)b.crush=true;else if(car&&v>6&&b.hp>0)b.hp=Math.max(5,b.hp-v*3)}
  function moveBodies(dt){for(let i=bodies.length-1;i>=0;i--){const b=bodies[i];if(!b)continue;b.t+=dt;if(!b.held){const n=Math.min(4,Math.max(1,Math.ceil(Math.max(dt/.017,b.vel.length()*dt/.7))));let cn=0;for(let k=0;k<n;k++)cn+=step(b,dt/n);
        if(cn&&b.vel.lengthSq()<.5&&b.w.lengthSq()<.5){b.calm+=dt;m1.makeRotationFromQuaternion(b.quat);const e=m1.elements,L=b.kind==='tree'||b.kind==='lamp'?e[5]:e[9];if(b.calm>.2&&b.t<11&&Math.abs(L)>.5&&b.h.y+b.h.z>1.5){b.calm=0;b.w.set(rnd(-1,1),0,rnd(-1,1)).normalize().multiplyScalar(1.9);b.vel.y=1.2}}else b.calm=0;
        if(b.crush){const r=b.rec;b.crush=false;bits(r,b.pos.x,b.pos.y,b.pos.z,6,b.vel.x,b.vel.y,b.vel.z);if(r.kind==='tank')for(let k=0;k<8*dq;k++)puff(b.pos.x+rnd(-1,1),b.pos.y,b.pos.z+rnd(-1,1),rnd(-5,5),rnd(0,5),rnd(-5,5),1.2,.8,rnd(2,3),.6,0,1.8,-5);drop(b);hide(r);continue}
        if(b.calm>.45&&b.burning<=0||b.t>14||b.wet&&b.pos.y<-5){settle(b);continue}}
      if(b.burning>0){b.burning-=dt;b.ig-=dt*dq;if(b.ig<0){b.ig=.085;puff(b.pos.x+rnd(-.7,.7),b.pos.y+.4,b.pos.z+rnd(-.7,.7),rnd(-.3,.3),rnd(1.4,2.6),rnd(-.3,.3),rnd(.4,.75),.75,rnd(.35,1.2),.85,2,.4,1);if(R()<.42)puff(b.pos.x,b.pos.y+1.6,b.pos.z,rnd(-.5,.5)+.6,rnd(2,3.4),rnd(-.5,.5)+.7,rnd(2.4,4),.7,rnd(2.6,4.2),.5,1,.25,.3)}}
      store(b)}}

  const hitR=[];
  function blast(x,y,z,r,power=12,dx=0,dy=0,dz=0){wake();const out={cars:0,props:0};hitR.length=0;for(let j=gi(z-r-3);j<=gi(z+r+3);j++)for(let i=gi(x-r-3);i<=gi(x+r+3);i++)for(const q of rc[j*GN+i]){const K=BODY[q.kind],h=K?K.c:.8,d=Math.hypot(Math.max(0,Math.abs(q.x-x)-1),Math.max(0,Math.abs(q.y+h-y)-h),Math.max(0,Math.abs(q.z-z)-1));if(d<r){q.bd=d;hitR.push(q)}}
    hitR.sort((a,b)=>a.bd-b.bd);let nb=0;for(const q of hitR){const K=BODY[q.kind],f=power*(1-.65*q.bd/r),car=q.kind==='car'||q.kind==='van';let ux=q.x-x,uz=q.z-z;const l=Math.hypot(ux,uz)||1;ux/=l;uz/=l;const vx=(ux*.75+dx)*f,vy=(.42+dy)*f,vz=(uz*.75+dz)*f;if(car)out.cars++;else out.props++;
      if(q.lot&&q.kind==='crane')continue;
      if(!K||nb>=MAXB-4){if(K&&car){out.cars--;continue}bits(q,q.x,q.y+.3,q.z,Math.min(8,power*.4),vx,vy,vz);hide(q);continue}
      const b=body(q);if(!b)continue;nb++;const im=1/Math.max(.6,Math.sqrt(b.m));b.vel.addScaledVector(v3.set(vx,vy,vz),im);b.w.add(v3.set(rnd(-1,1),rnd(-.6,.6),rnd(-1,1)).multiplyScalar(Math.min(7,f*.42)*im));if(q.kind==='tree'||q.kind==='lamp'){b.w.add(v3.set(uz,0,-ux).multiplyScalar(f*.16));for(let k=0;k<3*dq;k++)bit(q.x,.3,q.z,rnd(-3,3)+vx*.3,rnd(2,6),rnd(-3,3)+vz*.3,rnd(.1,.3),[.14,.1,.07])}}
    for(const b of bodies)if(!b.held&&b.t>.05){const d=b.pos.distanceTo(v3.set(x,y,z));if(d<r){const f=power*(1-.65*d/r)/Math.max(.6,Math.sqrt(b.m));v4.copy(b.pos).sub(v3).normalize();b.vel.x+=(v4.x*.7+dx)*f;b.vel.y+=(.4+dy)*f;b.vel.z+=(v4.z*.7+dz)*f}}return out}

  const GRAB={car:1,van:1,cont:1,crate:1};
  function grab(p,dir,range=5){wake();let best=null,bs=1e9;const test=(q,x,y,z,b)=>{v3.set(x-p.x,y-p.y,z-p.z);const d=v3.length();if(d>range+1.5)return;const a=d>.5?v3.dot(dir)/d:1;if(a<-.1&&d>3)return;const s=d+(1-a)*4;if(s<bs){bs=s;best=b||q}};for(let j=gi(p.z-range-2);j<=gi(p.z+range+2);j++)for(let i=gi(p.x-range-2);i<=gi(p.x+range+2);i++)for(const q of rc[j*GN+i])if(GRAB[q.kind]){const u=q.kind==='cont'&&rc[q.cell].some(o=>o!==q&&o.kind==='cont'&&Math.abs(o.x-q.x)<1&&Math.abs(o.z-q.z)<1&&o.y>q.y+1);if(!u)test(q,q.x,q.y+BODY[q.kind].c,q.z,null)}
    for(const b of bodies)if(GRAB[b.kind]&&!b.held)test(null,b.pos.x,b.pos.y,b.pos.z,b);if(!best)return null;const b=best.pos?best:body(best);if(b){b.held=true;b.t=0;b.vel.set(0,0,0);b.w.set(0,0,0)}return b}
  const okB=b=>b&&b.rec&&b.held;
  function carry(b,p,q){if(!okB(b))return false;b.pos.copy(p);if(q)b.quat.copy(q);b.t=0;return true}
  function throwBody(b,v){if(!okB(b))return false;b.held=false;b.t=0;b.calm=0;b.vel.copy(v);b.w.set(rnd(-1,1),rnd(-1,1),rnd(-1,1)).normalize().multiplyScalar(rnd(2.5,4.5));return true}
  let sp=0;const spare=byKind.car?byKind.car.list.filter(r=>r.spare):[];
  function spawnCar(x,y,z,yaw=0,tint){if(!spare.length)return null;wake();const r=spare[sp=(sp+1)%spare.length];if(r.body)drop(r.body);if(r.cell>=0)recDel(r);if(r.box){delBox(r.box);r.box=null}r.gone=false;r.burnt=false;const s=r.set,q=tint&&tint.isColor?[tint.r,tint.g,tint.b]:Array.isArray(tint)?tint:null,o=q?null:new T.Color(tint||'#8d8878');s.tint.set(q||[o.r,o.g,o.b],r.i*3);m1.compose(v1.set(x,y,z),q1.setFromAxisAngle(v2.set(0,1,0),yaw),ONE).toArray(s.mats,r.i*16);r.x=x;r.y=y;r.z=z;s.dirty=true;return body(r)}

  // ---------------------------------------------------------------- every frame
  function update(dt,h){if(h)hooks=h;if(!on)return;dt=Math.min(dt,.05);time+=dt;uWT.value=time;
    for(const S of slots)if(S.lot)fall(S,dt);moveBodies(dt);
    for(let k=pend.length;k>0;k--){const a=pend.shift();if(a[8]==='h')hit(a[0],a[1],a[2],a[3],a[4],a[5],a[6],a[7]);else if(a.length===8)blast(...a);else if(a.length===4)hurt(...a);else hooks.boom&&hooks.boom(a[0],6,a[1])}
    if(sDirty)statics();
    // flying bits
    {const A=slabs.instanceMatrix.array,B=slabs.geometry.attributes.iTint.array;let n=nSt;for(const o of fl){if(o.l<=0)continue;o.l-=dt;if(o.l<=0)continue;if(o.n<4){o.vy-=G*dt;o.x+=o.vx*dt;o.y+=o.vy*dt;o.z+=o.vz*dt;o.a+=o.w*dt;const g=o.s.y*.4;if(o.y<g&&o.vy<0&&!isWater(o.x,o.z)){o.y=g;o.n++;o.vy*=-.3;o.vx*=.55;o.vz*=.55;o.w*=.45;if(o.vy<.7)o.n=4}}const k=Math.min(1,o.l*1.6);m1.compose(v1.set(o.x,o.y,o.z),q1.setFromAxisAngle(o.ax,o.a),v2.copy(o.s).multiplyScalar(k)).toArray(A,n*16);B[n*3]=o.c[0];B[n*3+1]=o.c[1];B[n*3+2]=o.c[2];n++}
      flyN=n-nSt;slabs.count=n;if(n){span(slabs.instanceMatrix,0,n*16);span(slabs.geometry.attributes.iTint,0,n*3)}}
    // dust, far to near
    {dn=0;for(const o of du){if(o.l<=0)continue;o.l-=dt;if(o.l<=0)continue;const f=Math.exp(-o.dr*dt);o.vx*=f;o.vz*=f;o.vy=o.vy*f+o.up*dt;o.x+=(o.vx+.5*(1-f))*dt;o.y+=o.vy*dt;o.z+=(o.vz+.6*(1-f))*dt;o.ro+=o.rv*dt;o.d=(o.x-camP.x)**2+(o.y-camP.y)**2+(o.z-camP.z)**2;ord[dn++]=o}
      for(let i=1;i<dn;i++){const o=ord[i];let j=i-1;while(j>=0&&ord[j].d<o.d){ord[j+1]=ord[j];j--}ord[j+1]=o}const A=uP.array,B=uC.array;for(let i=0;i<dn;i++){const o=ord[i],u=1-o.l/o.m,k=i*4;A[k]=o.x;A[k+1]=o.y;A[k+2]=o.z;A[k+3]=lerp(o.s0,o.s1,1-(1-u)*(1-u));B[k]=o.ro;B[k+1]=o.ty;B[k+2]=o.a*Math.min(1,u*9)*(1-smooth(.55,1,u));B[k+3]=u}ug.instanceCount=dn;dust.visible=dn>0;if(dn){span(uP,0,dn*4);span(uC,0,dn*4)}}
    if(dDirty){dDirty=false;for(const k in dA)dA[k].needsUpdate=true}
    // nothing to draw, nothing to pay
    pieces.visible=pg.drawRange.count>0;slabs.visible=slabs.count>0;mounds.visible=mounds.count>0;bars.visible=bars.count>0}
  function reset(){for(const S of slots){S.lot=null;S.heap=null;for(const k of S.cells)k.on=false}for(let i=0;i<NS;i++)sec[i*4+3]=0;secT.needsUpdate=true;pg.setDrawRange(0,0);pend.length=0;while(bodies.length)drop(bodies[0]);heaps.length=0;nSt=0;for(const o of du)o.l=0;for(const o of fl)o.l=0;for(const o of dec){o.on=false;o.lot=null;o.ride=null;DX[o.i*4+3]=0}dA.iX.needsUpdate=true;lastBurn=null;slabs.count=mounds.count=bars.count=0;ug.instanceCount=0;sDirty=dDirty=false;ci=bi=0;hooks={};
    if(on&&snap){boxes.length=0;for(const b of snap.boxes){b.off=false;boxes.push(b)}snap.cells.forEach((a,i)=>{const q=cells[i];q.length=0;for(const b of a)q.push(b)});snap.rc.forEach((a,i)=>{const q=rc[i];q.length=0;for(const b of a)q.push(b)});rc.forEach((a,i)=>{for(const r of a)r.cell=i});lots.forEach((l,i)=>{l.dead=false;l.hp=l.hp0;l.boxes=snap.lotBoxes[i].slice()});recs.forEach((r,i)=>{r.box=snap.recBox[i];r.gone=false;r.burnt=false;r.ride=null;r.body=null;r.x=r[0];r.y=r[1];r.z=r[2]});for(const r of spare){r.gone=true;r.burnt=false;r.box=null;r.cell=-1}for(const s of sets){s.mats.set(s.mats0);s.tint.set(s.tint0);s.dirty=true}
      flag.fill(0);wk.tLot.value.needsUpdate=true}
    // sets are refilled on the next city.update, then the shader switch goes off
    c.refill(camP);wk.uWk.value=0;on=false;for(const o of vis)o.visible=false}
  return{lots,hit,burn,collapse,blast,grab,carry,throwBody,bodies,spawnCar,update,reset,
    moved(){if(on)sDirty=true},setQuality(q){dq=[.5,.8,1][q]},
    /** prime(true), draw one frame, prime(false): compiles the wreck shaders and uploads its textures while loading. */
    prime(v){for(const o of vis)o.visible=v;if(v){pg.setDrawRange(0,6);ug.instanceCount=1;slabs.count=mounds.count=bars.count=1}else{pg.setDrawRange(0,0);ug.instanceCount=0;slabs.count=mounds.count=bars.count=0}},
    lotAt(x,y,z){return face(x,y,z,0,0,1).lot},puff,stats:()=>({active:on,falling:slots.filter(s=>s.lot).length,bodies:bodies.length,dust:dn,bits:flyN,slabs:nSt,mounds:mounds.count,bars:bars.count,pieceTris:pg.drawRange.count/3,heaps:heaps.length})}}
