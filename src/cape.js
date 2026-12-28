// Ashgar's ash cape: position-based cloth on the CPU. It lives in a frame that travels with him (world axes), so high speed never tears it.
import * as T from 'three';import {haze,U,SUN} from './env.js';import {cl,lerp,smooth} from './util.js';
const NX=11,NY=15,N=NX*NY,V3=T.Vector3,hyp=Math.hypot;
/** pins: NX points in chest space. */
export function createCape(scene,pins){
 const p=new Float32Array(N*3),q=new Float32Array(N*3),nr=new Float32Array(N*3),rest=new Float32Array(N),LEN=1.36,I=(i,j)=>j*NX+i;
 // cut: narrow at the shoulders, wider below, uneven hem
 const wTop=.60,wBot=1.24,hem=[.86,.97,.90,1,.93,1.02,.95,.99,.88,.96,.84];const X0=new Float32Array(N),Y0=new Float32Array(N);
 for(let j=0;j<NY;j++)for(let i=0;i<NX;i++){const u=i/(NX-1)-.5,v=j/(NY-1);X0[I(i,j)]=u*lerp(wTop,wBot,Math.pow(v,.75));Y0[I(i,j)]=v*LEN*hem[i]}
 // links: a, b, length, stiffness
 const La=[],Lb=[],Ll=[],Lk=[];const link=(a,b,k)=>{La.push(a);Lb.push(b);Ll.push(hyp(X0[a]-X0[b],Y0[a]-Y0[b]));Lk.push(k)};
 for(let j=0;j<NY;j++)for(let i=0;i<NX;i++){if(j<NY-1)link(I(i,j),I(i,j+1),1);if(i<NX-1&&j>0)link(I(i,j),I(i+1,j),1);if(i<NX-1&&j<NY-1){link(I(i,j),I(i+1,j+1),.45);link(I(i+1,j),I(i,j+1),.45)}}
 for(let j=0;j<NY;j++)for(let i=0;i<NX;i++){if(j<NY-2)link(I(i,j),I(i,j+2),.10);if(i<NX-2&&j>0)link(I(i,j),I(i+2,j),.07)}
 const M=La.length,la=Int16Array.from(La),lb=Int16Array.from(Lb),ll=Float32Array.from(Ll),lk=Float32Array.from(Lk);
 for(let j=1;j<NY;j++)for(let i=0;i<NX;i++)rest[I(i,j)]=Y0[I(i,j)]*1.012;
 const pin=new Float32Array(NX*3),pinO=new Float32Array(NX*3),v=new V3(),w=new V3(),caps=[];for(let i=0;i<14;i++)caps.push({a:new V3(),b:new V3(),ra:0,rb:0});let nc=0,time=0,acc=0,fresh=true,gust=0;
 // ---- drawing: the net is drawn at twice its fineness through a smooth curve
 const FX=NX*2-1,FY=NY*2-1,FN=FX*FY,P=new Float32Array(FN*3),NN=new Float32Array(FN*3),uv=new Float32Array(FN*2),ix=[];
 for(let j=0;j<FY;j++)for(let i=0;i<FX;i++){uv[(j*FX+i)*2]=i/(FX-1);uv[(j*FX+i)*2+1]=j/(FY-1);if(i<FX-1&&j<FY-1){const a=j*FX+i;ix.push(a,a+FX,a+1,a+1,a+FX,a+FX+1)}}
 const g=new T.BufferGeometry(),aP=new T.BufferAttribute(P,3).setUsage(T.DynamicDrawUsage),aN=new T.BufferAttribute(NN,3).setUsage(T.DynamicDrawUsage);g.setAttribute('position',aP);g.setAttribute('normal',aN);g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(ix);
 const un={uHeat:{value:1},uTear:{value:0},uCA:{value:new V3(.018,.024,.038)},uCB:{value:new V3(.046,.058,.086)}},NOI='float cH(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float cN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(cH(i),cH(i+vec2(1,0)),f.x),mix(cH(i+vec2(0,1)),cH(i+1.),f.x),f.y);}uniform float uTear;float tear(vec2 u){float tq=0.;if(uTear>.01){float a=cN(u*vec2(4.5,5.5)+2.7)*.62+cN(u*vec2(13.,15.)+5.)*.28+cN(u*vec2(41.,37.))*.10;float bt=smoothstep(.02,.35,u.y);tq=(a-(.16+.42*uTear*bt))*.55;float s=abs(u.x-.5+.22*sin(floor(u.x*5.)*2.4+1.))-.0;float rip=cN(vec2(u.x*7.,1.7));tq=min(tq,(1.-u.y)-uTear*(.10+.42*rip*rip)+.04*cN(u*vec2(30.,20.)));}float n=cN(u*vec2(9.,7.))*.6+cN(u*vec2(26.,19.)+7.)*.28+cN(u*vec2(70.,50.))*.12;float side=min(u.x,1.-u.x);float bs=min((1.-u.y)*1.0-.13*n-.05*step(.62,cN(vec2(u.x*17.,3.)))*n,(side+.012-.034*n*smoothstep(.15,.7,u.y))*1.1);return uTear>.01?min(bs,tq):bs;}';
 const m=haze(new T.MeshStandardMaterial({color:'#ffffff',roughness:.86,metalness:0,side:T.DoubleSide}),s=>{s.uniforms.uHeat=un.uHeat;s.uniforms.uTear=un.uTear;s.uniforms.uCA=un.uCA;s.uniforms.uCB=un.uCB;s.uniforms.uSunV={value:SUN};
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vC;varying vec3 vWN;').replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nvC=uv;vWN=normal;');
  const R=(a,b)=>{s.fragmentShader=s.fragmentShader.replace(a,b)};
  R('#include <common>','#include <common>\nvarying vec2 vC;varying vec3 vWN;uniform float uHeat;uniform vec3 uSunV,uCA,uCB;'+NOI);
  R('#include <map_fragment>',`float tr=tear(vC);if(tr<0.)discard;float n1=cN(vC*vec2(5.,6.)),n2=cN(vC*vec2(46.,64.)),fr=cN(vC*vec2(90.,16.))*.6+cN(vC*vec2(18.,60.))*.4;
   vec2 wv=vC*vec2(150.,190.);float wfw=1.-smoothstep(.15,.7,length(fwidth(wv))),wt=(.5+.5*sin(wv.x*6.283))*(.5+.5*sin(wv.y*6.283+3.14*floor(wv.x)));float seam=smoothstep(.012,.0,abs(min(vC.x,1.-vC.x)-.055))*step(vC.y,.93)*step(.35,fract(vC.y*70.));diffuseColor.rgb=mix(uCA,uCB,n1*.6+n2*.25+fr*.25)*mix(1.,.72+.5*wt,wfw)*(1.+.9*seam*wfw)*mix(1.,.55,smoothstep(.10,.0,tr));if(!gl_FrontFacing)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.05,.05),.6);`);
  R('#include <emissivemap_fragment>',`float ed=exp(-tr*tr*2600.),pulse=.55+.45*sin(uTime*2.1+vC.x*31.+n2*6.);totalEmissiveRadiance+=mix(vec3(1.7,.16,.01),vec3(3.6,1.0,.09),ed)*ed*smoothstep(.35,.75,n1*.5+n2*.5+.10*uHeat+.12*pulse)*(.35+.55*uHeat)*smoothstep(.25,.75,vC.y);
   float bk=max(0.,-dot(normalize(vWN)*(gl_FrontFacing?1.:-1.),uSunV));totalEmissiveRadiance+=vec3(.11,.045,.018)*bk*bk*(.6+.5*fr);`)});m.name='ashCape';
 const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);
 // the depth pass must not show the torn-off parts
 const dm=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});dm.onBeforeCompile=s=>{s.uniforms.uTear=un.uTear;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vC;').replace('#include <begin_vertex>','#include <begin_vertex>\nvC=uv;');s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vC;'+NOI).replace('#include <map_fragment>','if(tear(vC)<0.)discard;')};mesh.customDepthMaterial=dm;

 function drop(){for(let j=0;j<NY;j++)for(let i=0;i<NX;i++){const k=I(i,j)*3;p[k]=pin[i*3]+back.x*Y0[I(i,j)]*.12+side.x*(X0[I(i,j)]-X0[i])*.5;p[k+1]=pin[i*3+1]-Y0[I(i,j)]*.99;p[k+2]=pin[i*3+2]+back.z*Y0[I(i,j)]*.12+side.z*(X0[I(i,j)]-X0[i])*.5}q.set(p);pinO.set(pin)}
 const back=new V3(0,0,-1),side=new V3(1,0,0),wind=new V3(),af=new V3();
 function sub(h,k0,wx,wy,wz,turb,floor){time+=h;const damp=Math.exp(-1.1*h),hh=h*h;
  // normals of the coarse net carry the wind
  for(let j=0;j<NY;j++)for(let i=0;i<NX;i++){const a=I(i,Math.max(0,j-1))*3,b=I(i,Math.min(NY-1,j+1))*3,c=I(Math.max(0,i-1),j)*3,d=I(Math.min(NX-1,i+1),j)*3,ax=p[b]-p[a],ay=p[b+1]-p[a+1],az=p[b+2]-p[a+2],bx=p[d]-p[c],by=p[d+1]-p[c+1],bz=p[d+2]-p[c+2];let x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx;const L=hyp(x,y,z)||1,k=I(i,j)*3;nr[k]=x/L;nr[k+1]=y/L;nr[k+2]=z/L}
  for(let j=1;j<NY;j++)for(let i=0;i<NX;i++){const k=I(i,j)*3,v0=(p[k]-q[k])/h,v1=(p[k+1]-q[k+1])/h,v2=(p[k+2]-q[k+2])/h,s=j/(NY-1),ph=time*(5+turb*.55)-s*7.5+i*.55;
   const f1=Math.sin(ph)*.6+Math.sin(ph*1.83+i*1.1)*.4,f2=Math.sin(ph*.77+2+i*.9);const rx=wx-v0+side.x*f2*turb*.5,ry=wy-v1+f1*turb*.55,rz=wz-v2+side.z*f2*turb*.5;
   // cloth that has flown over the head or the shoulder slides back behind him
   const mx_=pin[15],my_=pin[16],mz_=pin[17],ff=-((p[k]-mx_)*back.x+(p[k+1]-my_)*back.y+(p[k+2]-mz_)*back.z),pull=ff>-.12&&p[k+1]>my_-.75?cl((ff+.12)*4)*34:0;
   const nx=nr[k],ny=nr[k+1],nz=nr[k+2],d=rx*nx+ry*ny+rz*nz,F=cl(d*(1.1+.16*Math.abs(d)),-150,150);
   const a0=nx*F+rx*.55+af.x+back.x*pull,a1=ny*F+ry*.55-9.8+af.y,a2=nz*F+rz*.55+af.z+back.z*pull;
   for(let e=0;e<3;e++){const o=p[k+e];let vv=(o-q[k+e])*damp;const mx=.30;vv=vv>mx?mx:vv<-mx?-mx:vv;q[k+e]=o;p[k+e]=o+vv+(e==0?a0:e==1?a1:a2)*hh}}
  for(let i=0;i<NX;i++)for(let e=0;e<3;e++)p[i*3+e]=q[i*3+e]=lerp(pinO[i*3+e],pin[i*3+e],k0);
  for(let it=0;it<5;it++){for(let c=0;c<M;c++){const a=la[c]*3,b=lb[c]*3,dx=p[b]-p[a],dy=p[b+1]-p[a+1],dz=p[b+2]-p[a+2],L=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-6;let k=(L-ll[c])/L*lk[c];if(L<ll[c])k*=.6;const fa=a<NX*3,fb=b<NX*3;if(fa&&fb)continue;const u=fa?0:fb?1:.5,t=fb?0:fa?1:.5;p[a]+=dx*k*u;p[a+1]+=dy*k*u;p[a+2]+=dz*k*u;p[b]-=dx*k*t;p[b+1]-=dy*k*t;p[b+2]-=dz*k*t}
   if(it>=2)solid(floor)}
  // no thread gets longer than it is cut
  for(let j=1;j<NY;j++)for(let i=0;i<NX;i++){const k=I(i,j)*3,u=i*3,dx=p[k]-p[u],dy=p[k+1]-p[u+1],dz=p[k+2]-p[u+2],L=hyp(dx,dy,dz),R=rest[I(i,j)];if(L>R){const s=R/L;p[k]=p[u]+dx*s;p[k+1]=p[u+1]+dy*s;p[k+2]=p[u+2]+dz*s}}
  solid(floor)}
 function solid(floor){for(let i=NX;i<N;i++){const k=i*3;let x=p[k],y=p[k+1],z=p[k+2],hit=0;for(let c=0;c<nc;c++){const o=caps[c],A=o.a,B=o.b,dx=B.x-A.x,dy=B.y-A.y,dz=B.z-A.z,L2=dx*dx+dy*dy+dz*dz;let t=((x-A.x)*dx+(y-A.y)*dy+(z-A.z)*dz)/L2;t=t<0?0:t>1?1:t;let ex=x-A.x-dx*t,ey=y-A.y-dy*t,ez=z-A.z-dz*t;const r=o.ra+(o.rb-o.ra)*t,d2=ex*ex+ey*ey+ez*ez;if(d2<r*r){
     // whatever slips into the body leaves by the back, never by the chest
     let d=Math.sqrt(d2);if(c<2){const f=-(ex*back.x+ez*back.z+ey*back.y);if(f>0){ex+=back.x*f*1.6;ey+=back.y*f*1.6;ez+=back.z*f*1.6;d=hyp(ex,ey,ez)}}
     if(d<1e-5){ex=back.x;ey=back.y;ez=back.z;d=1}const s=r/d;x=A.x+dx*t+ex*s;y=A.y+dy*t+ey*s;z=A.z+dz*t+ez*s;hit=1}}
   if(y<floor){y=floor;hit=2}if(hit){p[k]=x;p[k+1]=y;p[k+2]=z;const fr=hit==2?.35:.12;q[k]+=(x-q[k])*fr;q[k+1]+=(y-q[k+1])*fr;q[k+2]+=(z-q[k+2])*fr}}}
 /** chest: position and rotation of the chest bone relative to his position (world axes). bodies: function(cap) that fills capsules, returns the count */
 function update(dt,S,cp,cq,fill,tele,acl,o){for(let i=0;i<NX;i++){v.copy(pins[i]).applyQuaternion(cq).add(cp);pin[i*3]=v.x;pin[i*3+1]=v.y;pin[i*3+2]=v.z}
  back.set(0,0,-1).applyQuaternion(cq);side.set(1,0,0).applyQuaternion(cq);nc=fill(caps);if(fresh||tele){drop();fresh=false}
  const sp=S.vel.length(),e=sp>.01?18*Math.tanh(sp/26)/sp:0,t=S.time||time;gust=.55+.45*Math.sin(t*.7)*Math.sin(t*.31+1);const wi=(S.mode==='ground'&&sp<1?2.7:3.6)*(1+.9*Math.max(0,Math.sin(t*1.9+Math.sin(t*.83)*2)));const dg=.8+.5*Math.sin(t*.23);un.uTear.value+=((S.tear||0)-un.uTear.value)*Math.min(1,dt*3);
  wind.set(-S.vel.x*e+wi*gust*Math.sin(dg),-S.vel.y*e+(S.mode==='hover'?1.5*gust:.35*gust),-S.vel.z*e+wi*gust*Math.cos(dg));const turb=1.9*gust+smooth(6,70,sp)*9.5;
  af.copy(acl).multiplyScalar(-.16);const al=af.length();if(al>9)af.multiplyScalar(9/al);if(o){af.x+=o.x;af.y+=o.y;af.z+=o.z}
  const floor=(S.mode==='ground'?-1.08:(S.floorY!==undefined?S.floorY-S.pos.y:-99))+.025,n=Math.max(1,Math.min(6,Math.ceil(dt/.0092))),h=dt/n;for(let k=1;k<=n;k++)sub(h,k/n,wind.x,wind.y,wind.z,turb,floor);pinO.set(pin);
  if(!(Math.abs(p[N*3-1])<20&&Math.abs(p[N*3-2])<20&&Math.abs(p[NX*9])<20))drop();draw();mesh.position.copy(S.pos)}
 function draw(){// Catmull-Rom between the points, first along x then along y
  const C=(a,b,c,d)=>(-a+9*b+9*c-d)*.0625;for(let j=0;j<NY;j++)for(let i=0;i<FX;i++){const o=(j*2*FX+i)*3,k=i>>1;if(!(i&1)){const s=I(k,j)*3;P[o]=p[s];P[o+1]=p[s+1];P[o+2]=p[s+2]}else{const a=I(Math.max(0,k-1),j)*3,b=I(k,j)*3,c=I(k+1,j)*3,d=I(Math.min(NX-1,k+2),j)*3;for(let e=0;e<3;e++)P[o+e]=C(p[a+e],p[b+e],p[c+e],p[d+e])}}
  for(let j=0;j<NY-1;j++)for(let i=0;i<FX;i++){const o=((j*2+1)*FX+i)*3,a=(Math.max(0,j-1)*2*FX+i)*3,b=(j*2*FX+i)*3,c=((j+1)*2*FX+i)*3,d=(Math.min(NY-1,j+2)*2*FX+i)*3;for(let e=0;e<3;e++)P[o+e]=C(P[a+e],P[b+e],P[c+e],P[d+e])}
  for(let j=0;j<FY;j++)for(let i=0;i<FX;i++){const a=(Math.max(0,j-1)*FX+i)*3,b=(Math.min(FY-1,j+1)*FX+i)*3,c=(j*FX+Math.max(0,i-1))*3,d=(j*FX+Math.min(FX-1,i+1))*3,ax=P[b]-P[a],ay=P[b+1]-P[a+1],az=P[b+2]-P[a+2],bx=P[d]-P[c],by=P[d+1]-P[c+1],bz=P[d+2]-P[c+2],x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,L=hyp(x,y,z)||1,o=(j*FX+i)*3;NN[o]=x/L;NN[o+1]=y/L;NN[o+2]=z/L}
  aP.needsUpdate=aN.needsUpdate=true}
 return{look(c){const[a,b]=c||[[.018,.024,.038],[.046,.058,.086]];un.uCA.value.set(...a);un.uCB.value.set(...b)},mesh,update,un,p,N,NX,NY,caps,tris:ix.length/3,stretch(){let m=0;for(let c=0;c<M;c++)if(lk[c]===1){const a=la[c]*3,b=lb[c]*3;m=Math.max(m,hyp(p[a]-p[b],p[a+1]-p[b+1],p[a+2]-p[b+2])/ll[c])}return m},depth(){let m=0;for(let i=NX;i<N;i++)for(let c=0;c<nc;c++){const o=caps[c];v.set(p[i*3],p[i*3+1],p[i*3+2]);w.copy(o.b).sub(o.a);const t=cl((v.x-o.a.x)*w.x/w.lengthSq()+(v.y-o.a.y)*w.y/w.lengthSq()+(v.z-o.a.z)*w.z/w.lengthSq());w.multiplyScalar(t).add(o.a);m=Math.max(m,lerp(o.ra,o.rb,t)-w.distanceTo(v))}return m}}}
