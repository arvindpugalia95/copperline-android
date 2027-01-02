// Solid light: the things Jadrik makes. Every shape is our own, built here from flat panes with bright edges. All of them point along +z.
//   const L=createLight(scene); L.make(shape,dur,upd(o,k,t),size) one thing for a while; L.keep(name,shape) a thing that stays (set .k to show it); L.update(dt); L.clear()
import * as T from 'three';import {V,cl,smooth} from './util.js';import {U} from './env.js';
function shape(f){const P=[],N=[],E=[];const a=V(),b=V(),n=V(),m=new T.Matrix4(),e=new T.Euler();
  const dist=(p,A,B)=>{a.subVectors(B,A);const l=a.length()||1;b.subVectors(p,A);return a.cross(b).length()/l};
  const put=(p,ds)=>{P.push(p.x,p.y,p.z);N.push(n.x,n.y,n.z);E.push(...ds)};
  const quad=(A,B,C,D)=>{n.subVectors(B,A).cross(V().subVectors(D,A)).normalize();const q=[[A,B],[B,C],[C,D],[D,A]],d=p=>q.map(([x,y])=>dist(p,x,y));const s=[A,B,C,D].map(d);put(A,s[0]);put(B,s[1]);put(C,s[2]);put(A,s[0]);put(C,s[2]);put(D,s[3])};
  const tri=(A,B,C,rim)=>{n.subVectors(B,A).cross(V().subVectors(C,A)).normalize();const d=p=>rim?[dist(p,A,B),9,9,9]:[dist(p,A,B),dist(p,B,C),dist(p,C,A),9];put(A,d(A));put(B,d(B));put(C,d(C))};
  const mat=(x,y,z,o)=>m.makeRotationFromEuler(e.set(o.rx||0,o.ry||0,o.rz||0)).setPosition(x,y,z);
  /** box; its front (+z) face is scaled by tx, ty */
  const box=(x,y,z,sx,sy,sz,o={})=>{mat(x,y,z,o);const{tx=1,ty=1}=o,c=(i,j,k)=>V(i*sx/2*(k>0?tx:1),j*sy/2*(k>0?ty:1),k*sz/2).applyMatrix4(m),q=(...v)=>quad(...v.map(w=>c(...w)));
    q([-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]);q([1,-1,-1],[-1,-1,-1],[-1,1,-1],[1,1,-1]);q([1,-1,1],[1,-1,-1],[1,1,-1],[1,1,1]);q([-1,-1,-1],[-1,-1,1],[-1,1,1],[-1,1,-1]);q([-1,1,1],[1,1,1],[1,1,-1],[-1,1,-1]);q([-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1])};
  /** n-sided prism along z from z0 (radius r0) to z1 (radius r1) */
  const prism=(k,r0,r1,z0,z1,o={})=>{mat(o.x||0,o.y||0,o.z||0,o);const c=(i,r,z)=>V(Math.cos(i/k*6.2832+(o.a||0))*r,Math.sin(i/k*6.2832+(o.a||0))*r,z).applyMatrix4(m);for(let i=0;i<k;i++){const A=c(i,r0,z0),B=c(i+1,r0,z0),C=c(i+1,r1,z1),D=c(i,r1,z1);if(r1<.02)tri(A,B,D);else if(r0<.02)tri(D,A,C);else quad(A,B,C,D);if(!o.open){if(r1>.02)tri(D,C,V(0,0,z1).applyMatrix4(m),true);if(r0>.02)tri(B,A,V(0,0,z0).applyMatrix4(m),true)}}};
  f({box,prism,quad,tri});const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('e',new T.Float32BufferAttribute(E,4));return g}
const SHAPES={
  fist(q){q.box(0,.02,-.05,1.02,.92,.72);for(let i=0;i<4;i++){const x=-.39+.26*i,d=.03*(i===1||i===2);q.box(x,.20,.50+d,.235,.46,.40,{ty:.86,tx:.94});q.box(x,-.20,.46+d,.235,.34,.36,{tx:.94})}q.box(-.10,-.40,.60,.62,.22,.24,{rz:.22});q.box(-.52,-.22,.28,.22,.30,.62,{ry:.25});q.prism(8,.50,.58,-.95,-.45,{a:.39});q.prism(8,.66,.66,-1.15,-.95,{a:.39})},
  hand(q){q.box(0,0,-.55,1.15,1.05,.26);for(let i=0;i<4;i++){const x=-.45+.30*i,l=i===0||i===3?.9:1;q.box(x,.78*l,-.30,.25,.62*l,.22,{rx:.45});q.box(x,1.08*l,.14,.23,.24,.60*l,{rx:.55});}q.box(-.72,-.10,-.24,.26,.30,.66,{ry:.5});q.box(-.66,-.16,.26,.22,.26,.50,{ry:-.35});q.prism(8,.40,.50,-1.25,-.68,{a:.39});q.prism(8,.58,.58,-1.42,-1.25,{a:.39})},
  hammer(q){q.prism(6,.10,.10,-.9,1.3,{rx:-1.5708});q.prism(6,.16,.16,-1.05,-.85,{rx:-1.5708});q.box(0,1.62,0,.92,.86,1.05);for(const s of[1,-1]){q.box(0,1.62,s*.74,1.08,1.02,.44,{tx:s>0?.86:1,ty:s>0?.86:1});q.box(0,1.62,s*.40,1.12,1.06,.12)}q.box(0,2.12,0,.42,.16,.60);q.prism(6,.24,.18,0,.2,{y:1.05,rx:-1.5708})},
  blade(q){q.box(0,0,1.75,.52,.10,2.3,{tx:.86,ty:.7});q.box(0,0,3.15,.45,.07,.52,{tx:.04,ty:.3});q.box(0,0,.52,1.25,.20,.20);q.box(.62,0,.66,.18,.18,.42,{tx:.3});q.box(-.62,0,.66,.18,.18,.42,{tx:.3});q.prism(6,.10,.10,-.3,.45);q.prism(6,.17,.17,-.44,-.3)},
  saw(q){const k=14;q.prism(k,1,1,-.06,.06);q.prism(8,.34,.34,-.13,.13);for(let i=0;i<k;i++){const t=(i+.5)/k*6.2832,c=(r,an,z)=>V(Math.cos(an)*r,Math.sin(an)*r,z);q.tri(c(1,t-.2,.05),c(1,t+.2,.05),c(1.36,t+.32,0));q.tri(c(1,t+.2,-.05),c(1,t-.2,-.05),c(1.36,t+.32,0))}},
  // an icebreaker's bow, as the harbour knows it
  bow(q){const S=s=>{const A=V(0,-.75,1.7),B=V(0,1.0,2.7),C=V(s*.95,1.0,.9),D=V(s*.62,-.75,.5),E=V(s*1.25,1.0,-1.5),F=V(s*.80,-.75,-1.5);const o=s>0?(...v)=>q.quad(...v):(a,b,c,d)=>q.quad(a,d,c,b);o(A,D,C,B);o(D,F,E,C);};S(1);S(-1);q.quad(V(-.95,1,.9),V(.95,1,.9),V(1.25,1,-1.5),V(-1.25,1,-1.5));q.tri(V(-.95,1,.9),V(0,1,2.7),V(.95,1,.9));q.quad(V(-1.25,1,-1.5),V(1.25,1,-1.5),V(.8,-.75,-1.5),V(-.8,-.75,-1.5));
    for(const s of[1,-1])for(let i=0;i<3;i++)q.box(s*(1.10+.05*i),.25,.45-.75*i,.14,1.5,.14,{rz:-s*.22});q.box(0,1.12,1.0,.16,.14,3.2);q.prism(6,.10,.10,0,.9,{y:1.05,z:.2,rx:-1.5708})},
  shard(q){q.prism(5,.012,.17,-.42,-.05);q.prism(5,.17,.012,-.05,.62)},
  dart(q){q.prism(4,.01,.10,-.75,-.1);q.prism(4,.10,.01,-.1,.45)},
  dome(q){const g=new T.IcosahedronGeometry(1.5,1),p=g.attributes.position;for(let i=0;i<p.count;i+=3)q.tri(...[0,1,2].map(j=>V().fromBufferAttribute(p,i+j)))},
  cage(q){for(let i=0;i<10;i++){const t=i/10*6.2832;for(const[y,r0,r1]of[[-.72,.62,1],[.0,1,1],[.72,1,.62]]){const h=y===0?.75:.78,r=(r0+r1)/2,tl=y===0?0:Math.atan2(r1-r0,h);q.box(Math.cos(t)*r,y,Math.sin(t)*r,.085,h,.085,{ry:-t,rz:-tl})}}for(const[y,r]of[[-1.08,.62],[-.37,1.02],[.37,1.02],[1.08,.62]])q.prism(12,r,r,-.05,.05,{y,rx:-1.5708,open:true});q.prism(6,.62,.10,0,.28,{y:1.1,rx:-1.5708,open:true})},
  // six barrels in a cradle, with a drum behind
  gat(q){for(let i=0;i<6;i++){const t=i/6*6.2832;q.prism(6,.095,.095,.1,2.1,{x:Math.cos(t)*.24,y:Math.sin(t)*.24})}for(const z of[.35,1.15,1.95])q.prism(12,.38,.38,z,z+.12);q.prism(8,.30,.34,-.8,.12);q.box(0,-.38,-.35,.28,.30,.50)},
  rocket(q){q.prism(8,.16,.16,-.7,.45);q.prism(8,.16,.01,.45,.95);q.prism(8,.10,.16,-.85,-.7);for(let i=0;i<4;i++){const t=i/4*6.2832+.785;q.box(Math.cos(t)*.24,Math.sin(t)*.24,-.58,.30,.03,.34,{rz:t,tx:.5})}},
  turret(q){q.box(0,.1,-.1,.62,.50,.86,{tx:.8,ty:.7});for(const x of[-.20,.20]){q.prism(6,.085,.085,.2,1.25,{x,y:.12});q.prism(6,.12,.12,1.1,1.28,{x,y:.12})}q.box(0,.48,-.18,.22,.22,.40);q.prism(6,.16,.34,0,.7,{y:-.15,rx:1.5708});q.prism(6,.62,.62,0,.10,{y:-.85,rx:1.5708})},
  // his jet: a long needle, cranked wings, two fins
  jet(q){q.prism(6,.42,.46,-1.3,.5,{a:.52});q.prism(6,.46,.02,.5,2.9,{a:.52});for(const s of[1,-1]){const w=s>0?(...v)=>q.quad(...v):(a,b,c,d)=>q.quad(a,d,c,b);for(const y of[.03,-.03]){const a=V(s*.35,y,.75),b=V(s*.35,y,-1.15),c=V(s*2.35,y*.4,-1.35),d=V(s*2.35,y*.4,-.85);y>0?w(a,d,c,b):w(a,b,c,d)}q.box(s*1.25,-.14,-.25,.13,.13,1.1,{tx:.3,ty:.3});const f=s>0?(...v)=>q.quad(...v):(a,b,c,d)=>q.quad(a,d,c,b);f(V(s*.34,.25,-.55),V(s*.34,.25,-1.35),V(s*.74,1.0,-1.55),V(s*.74,1.0,-1.2));f(V(s*.34,.25,-1.35),V(s*.34,.25,-.55),V(s*.74,1.0,-1.2),V(s*.74,1.0,-1.55));q.prism(8,.24,.17,-1.75,-1.3,{x:s*.22})}},
  // the guardian: chest, head and upper arm; his hands are the big fist
  gchest(q){q.box(0,.55,0,2.3,1.15,1.25,{tx:.86,ty:.9});q.box(0,-.35,0,1.5,.75,.95);q.box(0,-.95,0,1.05,.5,.7);q.prism(8,.42,.02,-1.2,-3.6,{rx:0});q.prism(6,.55,.06,0,2.6,{y:-1.15,rx:1.5708});for(const s of[1,-1]){q.box(s*1.42,.85,0,.85,.75,1.0,{rz:-s*.25});q.box(s*.55,.62,.66,.75,.55,.18,{tx:.8,ty:.8})}q.prism(6,.28,.28,.60,.80,{y:.05})},
  ghead(q){q.box(0,.1,0,.72,.85,.80,{tx:.82});q.box(0,.14,.42,.60,.16,.10);q.box(0,.66,-.05,.16,.42,.85,{ty:.5});for(const s of[1,-1])q.box(s*.42,.25,-.05,.14,.6,.45,{rz:-s*.2})},
  garm(q){q.box(0,0,.55,.52,.52,1.1,{tx:.8,ty:.8});q.prism(8,.38,.38,-.2,.15)},
  prow(q){for(let i=0;i<3;i++)q.prism(10,1.5-.25*i,.9-.28*i,-1.5+1.1*i,-.7+1.1*i,{open:true,a:i*.3})}};
const VS='attribute vec4 e;varying vec4 vE;varying vec3 n,w,p;void main(){vE=e;p=position;vec4 m=modelMatrix*vec4(position,1.);w=m.xyz;n=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*m;}';
const FS='varying vec4 vE;varying vec3 n,w,p;uniform float k,t,s,hot;float h3(vec3 q){q=fract(q*.3183+.1);q*=17.;return fract(q.x*q.y*q.z*(q.x+q.y+q.z));}void main(){float d=min(min(vE.x,vE.y),min(vE.z,vE.w))*s;float c=h3(floor(p*4.5)+.5);if(c>k*1.15+.02)discard;vec3 V_=normalize(cameraPosition-w);float f=pow(1.-abs(dot(normalize(n),V_)),2.);float px=fwidth(d);float ln=smoothstep(.045*min(1.6,s*.6+.5)+px,.0,d),gw=exp(-d*7./max(.6,s*.55)),fl=.5+.5*sin((w.x+w.y*1.7+w.z)*2.6-t*9.);vec3 col=mix(vec3(.004,.105,.035),vec3(.015,.42,.14),f*.7+.30*gw+.25*fl)+vec3(.16,1.25,.48)*ln+vec3(.01,.26,.08)*gw;col*=1.+.9*hot;float a=(.50+.24*f+.50*ln+.18*gw+.06*fl)*smoothstep(0.,.35,k);gl_FragColor=vec4(col,min(1.,a));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
export function createLight(scene){
  const geo={},G=k=>geo[k]||(geo[k]=shape(SHAPES[k])),mk=()=>{const m=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{k:{value:0},s:{value:1},hot:{value:0},t:U.time},vertexShader:VS,fragmentShader:FS,extensions:{derivatives:true}});m.name='solidLight';const o=new T.Mesh(G('dart'),m);o.frustumCulled=false;o.visible=false;o.renderOrder=5;scene.add(o);return o};
  const pool=[];for(let i=0;i<56;i++)pool.push({m:mk(),t:0,d:0,upd:null});const kept={},M=new T.Matrix4(),O=V(),UP=V(0,1,0),X=V(1,0,0);let pi=0;
  const L={
    /** turns an object so that its +z looks along d */
    look(o,d,roll=0){M.lookAt(d,O,Math.abs(d.y)>.985?X:UP);o.quaternion.setFromRotationMatrix(M);if(roll)o.rotateZ(roll)},
    make(k,dur,upd,size=1,hot=0){let q=pool.find(q=>!q.upd);if(!q)q=pool[pi=(pi+1)%pool.length];q.t=0;q.d=dur;q.upd=upd;q.m.geometry=G(k);q.m.scale.setScalar(size);q.size=size;q.hot=hot;q.m.rotation.set(0,0,0);return q},
    keep(name,k){if(!kept[name]){const m=mk();m.geometry=G(k);kept[name]={m,k:0,hot:0}}return kept[name]},
    update(dt){for(const q of pool){if(!q.upd){q.m.visible=false;continue}q.t+=dt;const u=q.t/q.d;if(u>=1){q.upd=null;q.m.visible=false;continue}q.m.visible=true;const w=q.m.material.uniforms;w.k.value=smooth(0,.10,u)*(1-smooth(.72,1,u));w.hot.value=q.hot;q.upd(q.m,u,q.t,dt);w.s.value=q.m.scale.x}
      for(const n in kept){const q=kept[n];q.m.visible=q.k>.02;if(q.m.visible){const w=q.m.material.uniforms;w.k.value=cl(q.k);w.hot.value=q.hot;w.s.value=q.m.scale.x}}},
    prime(v){pool[0].m.visible=v;if(v)for(const k in SHAPES)G(k)},
    clear(){for(const q of pool){q.upd=null;q.m.visible=false}for(const n in kept){kept[n].k=0;kept[n].m.visible=false}}};
  return L}
