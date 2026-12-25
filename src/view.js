// Picture: renderer, sky, light, cable, particles, bloom and grading, quality steps.
import * as T from 'three';import {SUN,C,U,HAZE_GLSL} from './env.js';import {V,cl,lerp,rr,damp,canvas} from './util.js';
export function createView(cv,store){
  const gl=new T.WebGLRenderer({canvas:cv,powerPreference:'high-performance',antialias:false,stencil:false});gl.toneMapping=T.ACESFilmicToneMapping;gl.toneMappingExposure=1;gl.shadowMap.enabled=true;gl.shadowMap.type=T.PCFShadowMap;gl.info.autoReset=false;
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(62,2,.12,2600);
  // sky
  const dome=new T.Mesh(new T.SphereGeometry(1,48,32),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,depthTest:false,uniforms:{t:U.time,sunDir:U.sunDir},vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
   fragmentShader:`varying vec3 d;uniform vec3 sunDir;uniform float t;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}float fb(vec2 p){return n(p)*.5+n(p*2.03+7.)*.27+n(p*4.1+3.)*.15+n(p*8.3)*.08;}
   void main(){vec3 v=normalize(d);float y=max(v.y,0.),m=max(0.,dot(v,sunDir)),az=dot(normalize(v.xz+1e-5),normalize(sunDir.xz))*.5+.5;
    vec3 lo=mix(vec3(.50,.43,.58),vec3(1.25,.66,.34),pow(az,1.6)),mid=mix(vec3(.30,.36,.58),vec3(.92,.60,.46),pow(az,2.2)),hi=vec3(.12,.21,.44);
    vec3 c=mix(lo,mid,smoothstep(0.,.22,y));c=mix(c,hi,smoothstep(.14,.8,y));c+=vec3(1.,.55,.22)*pow(m,7.)*.5+vec3(1.4,.8,.36)*pow(m,60.)*.8;
    if(v.y>.015){vec2 q=v.xz/(v.y+.16);float a=fb(q*vec2(.9,2.1)+vec2(t*.004,0.)),b=fb(q*vec2(1.7,4.2)+9.);float k=smoothstep(.46,.78,a*.72+b*.34)*smoothstep(.015,.12,v.y)*(1.-smoothstep(.55,.95,v.y));vec3 lit=mix(vec3(.62,.44,.55),vec3(1.7,.92,.55),pow(az,1.5));c=mix(c,mix(lit*.62,lit,smoothstep(.75,.4,a)),k*.72);}
    c+=vec3(16.,9.5,4.6)*smoothstep(.99955,.99978,dot(v,sunDir));if(v.y<0.)c=mix(c,vec3(.55,.36,.3),smoothstep(0.,-.2,v.y));gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`}));dome.frustumCulled=false;dome.renderOrder=-10;scene.add(dome);
  {const es=new T.Scene();const d2=new T.Mesh(dome.geometry,dome.material);d2.scale.setScalar(50);d2.frustumCulled=false;es.add(d2);const pg=new T.PMREMGenerator(gl);scene.environment=pg.fromScene(es,.02,.1,200).texture;pg.dispose()}
  const sun=new T.DirectionalLight(C.sun,4.2);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);const sc=sun.shadow.camera;sc.left=sc.bottom=-48;sc.right=sc.top=48;sc.near=10;sc.far=420;sun.shadow.bias=-.0004;sun.shadow.normalBias=.06;scene.add(sun,sun.target,new T.HemisphereLight(C.sky,C.ground,1.1));
  // the shadow box follows the hero in whole texels so that edges do not crawl
  const sr=V().crossVectors(V(0,1,0),SUN).normalize(),su=V().crossVectors(SUN,sr),fc=V();
  function light(p,cy){fc.copy(p);if(cy){fc.x+=Math.sin(cy)*16;fc.z+=Math.cos(cy)*16}const tx=96/sun.shadow.mapSize.x,a=Math.round(fc.dot(sr)/tx)*tx,b=Math.round(fc.dot(su)/tx)*tx,c=fc.dot(SUN);fc.set(0,0,0).addScaledVector(sr,a).addScaledVector(su,b).addScaledVector(SUN,c);sun.target.position.copy(fc);sun.position.copy(fc).addScaledVector(SUN,240);sun.target.updateMatrixWorld()}

  // ---- cable: a flat strip that always faces the camera, with a hot core. Sags when it is slack, shivers when it bites.
  const CN=40,cP=new Float32Array(CN*2*3),cU=new Float32Array(CN*2*2),ci=[];for(let i=0;i<CN;i++){cU[i*4]=0;cU[i*4+2]=1;cU[i*4+1]=cU[i*4+3]=i/(CN-1);if(i<CN-1)ci.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2)}
  const cg=new T.BufferGeometry();cg.setAttribute('position',new T.BufferAttribute(cP,3).setUsage(T.DynamicDrawUsage));cg.setAttribute('uv',new T.BufferAttribute(cU,2));cg.setIndex(ci);
  const cm=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{t:U.time,pow:{value:0}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 u;uniform float t,pow;void main(){float d=abs(u.x-.5)*2.;float core=smoothstep(.42,.2,d),glow=pow2(1.-d);float run=.75+.25*sin(u.y*90.-t*40.);vec3 c=vec3(2.7,.86,.17)*core*run+vec3(1.7,.45,.08)*glow*(.35+pow);gl_FragColor=vec4(c,core+glow*.45);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'.replace('void main','float pow2(float x){return x*x;}\nvoid main')});
  const cab=new T.Mesh(cg,cm);cab.frustumCulled=false;cab.renderOrder=4;cab.visible=false;scene.add(cab);const q0=V(),q1=V(),q2=V(),sd=V(),pts=[];let snap=0,ghost=null;for(let i=0;i<8;i++)pts.push(V());
  function cable(P,line,dt,hand){snap=Math.max(0,snap-dt*3);if(!line){cab.visible=false;cable.on=false;return}if(!cable.on){cable.on=true;snap=1}cab.visible=true;cm.uniforms.pow.value=cl((P.tension||0)/70);
    let n=0;pts[n++].copy(hand);if(line.k<1)pts[n++].copy(hand).lerp(line.to,line.k);else{pts[n++].copy(line.to);if(P.mode==='swing')for(let i=P.pivots.length-1;i>=0&&n<8;i--)pts[n++].copy(P.pivots[i].p)}
    let tot=0;for(let i=1;i<n;i++)tot+=pts[i].distanceTo(pts[i-1]);const slack=P.mode==='swing'?Math.max(0,P.L-pts[0].distanceTo(pts[1])):0,sag=Math.min(4,Math.sqrt(slack*pts[0].distanceTo(pts[1])*.4))+(line.k<1?.5:0);let seg=1,acc=0,sl=pts[1].distanceTo(pts[0]);
    for(let i=0;i<CN;i++){const at=i/(CN-1)*tot;while(at>acc+sl+1e-4&&seg<n-1){acc+=sl;seg++;sl=pts[seg].distanceTo(pts[seg-1])}const f=sl>0?cl((at-acc)/sl):0;q0.lerpVectors(pts[seg-1],pts[seg],f);const env=Math.sin(Math.PI*f);if(seg===1){q0.y-=env*sag;const w=Math.sin(f*26-U.time.value*60)*snap*env*.28;q0.x+=w;q0.z+=w*.6}
      q1.copy(pts[seg]).sub(pts[seg-1]);q2.copy(q0).sub(cam.position);const L=q2.length();sd.crossVectors(q1,q2);const m=sd.length()||1;sd.multiplyScalar(Math.max(.028,L*.0042)/m);cP[i*6]=q0.x+sd.x;cP[i*6+1]=q0.y+sd.y;cP[i*6+2]=q0.z+sd.z;cP[i*6+3]=q0.x-sd.x;cP[i*6+4]=q0.y-sd.y;cP[i*6+5]=q0.z-sd.z}cg.attributes.position.needsUpdate=true}

  // ---- particles: dust, sparks, wind
  const PN=900,pp=[],pg=new T.BufferGeometry(),pA=new Float32Array(PN*3),pC=new Float32Array(PN*4),pS=new Float32Array(PN*2);let pi=0,live=0;for(let i=0;i<PN;i++)pp.push({l:0});for(const [k,a,s] of [['position',pA,3],['col',pC,4],['inf',pS,2]])pg.setAttribute(k,new T.BufferAttribute(a,s).setUsage(T.DynamicDrawUsage));
  const puff=new T.CanvasTexture(canvas(96,96,g=>{for(let i=0;i<26;i++){const a=Math.random()*6.3,r=Math.random()*22,x=48+Math.cos(a)*r,y=48+Math.sin(a)*r,s=rr(9,23),q=g.createRadialGradient(x,y,0,x,y,s),v=rr(170,255)|0;q.addColorStop(0,`rgba(${v},${v},${v},.3)`);q.addColorStop(1,'rgba(210,210,210,0)');g.fillStyle=q;g.fillRect(0,0,96,96)}}));
  const pm=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,uniforms:{m:{value:puff},h:{value:800}},vertexShader:'attribute vec4 col;attribute vec2 inf;varying vec4 c;varying float k;uniform float h;void main(){c=col;k=inf.y;vec4 p=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(320.,inf.x*h*projectionMatrix[1][1]*.5/max(.2,-p.z));if(col.a<=0.)gl_Position=vec4(2.,2.,2.,1.);}',fragmentShader:'uniform sampler2D m;varying vec4 c;varying float k;void main(){vec2 q=gl_PointCoord-.5;float d=length(q);float a=k>.5?smoothstep(.5,0.,d):texture2D(m,gl_PointCoord).a*smoothstep(.5,.25,d);a*=c.a;if(a<.004)discard;gl_FragColor=vec4(c.rgb*a,k>.5?0.:a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'});
  const po=new T.Points(pg,pm);po.frustumCulled=false;po.renderOrder=6;scene.add(po);
  const part=(x,y,z,vx,vy,vz,l,s0,s1,r,g,b,a,k,gr,dr)=>{const o=pp[pi=(pi+1)%PN];o.x=x;o.y=y;o.z=z;o.vx=vx;o.vy=vy;o.vz=vz;o.l=o.m=l;o.s0=s0;o.s1=s1;o.r=r;o.g=g;o.b=b;o.a=a;o.k=k;o.gr=gr;o.d=dr};
  let windT=0;const fx={part,dust(p,n=8,v=2){for(let i=0;i<n;i++){const a=i/n*6.28+rr(-.2,.2),s=v*rr(.5,1.1);part(p.x+Math.cos(a)*.3,p.y+.12,p.z+Math.sin(a)*.3,Math.cos(a)*s,rr(.2,.9),Math.sin(a)*s,rr(.5,1.1),.3,rr(1,2),.62,.47,.38,.34,0,-.2,3)}},
    spark(p,n,c=10){for(let i=0;i<c;i++)part(p.x,p.y,p.z,rr(-3,3)+(n?.x||0)*3,rr(-1,4)+(n?.y||0)*2,rr(-3,3)+(n?.z||0)*3,rr(.2,.6),.09,.01,7,3.2,1,1,1,12,1)},
    hit(p,block){part(p.x,p.y,p.z,0,0,0,.07,.35,.75,block?.8:2,block?1.1:.9,block?1.8:.3,.5,1,0,0);for(let i=0;i<14;i++)part(p.x,p.y,p.z,rr(-6,6),rr(-3,6),rr(-6,6),rr(.15,.4),.1,.01,block?3:7,block?4:3.4,block?6:1.2,1,1,14,1.5);if(!block)for(let i=0;i<4;i++)part(p.x,p.y,p.z,rr(-1,1),rr(0,1),rr(-1,1),.4,.2,.8,.6,.48,.4,.25,0,0,3)},
    update(dt,P,c){windT-=dt;if(P.speed>20&&P.mode!=='ground'&&windT<=0){windT=.05;const v=P.vel,s=P.speed;for(let i=0;i<2;i++)part(P.pos.x+v.x*.55+rr(-7,7),P.pos.y+v.y*.55+rr(-4,5),P.pos.z+v.z*.55+rr(-7,7),-v.x*.05,0,-v.z*.05,.7,.03,.03,1.4,1,.7,cl((s-20)/30)*.7,1,0,0)}
      for(let i=0;i<PN;i++){const o=pp[i];if(o.l<=0){pC[i*4+3]=0;continue}o.l-=dt;const f=Math.exp(-o.d*dt);o.vx*=f;o.vz*=f;o.vy=o.vy*f-o.gr*dt;o.x+=o.vx*dt;o.y+=o.vy*dt;o.z+=o.vz*dt;const u=1-Math.max(0,o.l)/o.m;pA[i*3]=o.x;pA[i*3+1]=o.y;pA[i*3+2]=o.z;pC[i*4]=o.r;pC[i*4+1]=o.g;pC[i*4+2]=o.b;pC[i*4+3]=o.a*Math.min(1,(1-u)*1.7);pS[i*2]=lerp(o.s0,o.s1,1-(1-u)*(1-u));pS[i*2+1]=o.k}for(const k of ['position','col','inf'])pg.attributes[k].needsUpdate=true}};

  // ---- post: small bloom chain, filmic curve, warm grade, a touch of speed blur at the edges
  const HF={type:T.HalfFloatType,depthBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter};let rt=null;const b1=new T.WebGLRenderTarget(4,4,HF),b2=new T.WebGLRenderTarget(4,4,HF),b3=new T.WebGLRenderTarget(4,4,HF),b4=new T.WebGLRenderTarget(4,4,HF);
  const fs=new T.Scene(),fcam=new T.OrthographicCamera(-1,1,1,-1,0,1),quad=new T.Mesh(new T.PlaneGeometry(2,2));quad.frustumCulled=false;fs.add(quad);const VS='varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',mk=(un,f)=>new T.ShaderMaterial({uniforms:un,vertexShader:VS,fragmentShader:'varying vec2 u;'+f,depthTest:false,depthWrite:false});
  const mBr=mk({t:{value:null},px:{value:new T.Vector2()}},'uniform sampler2D t;uniform vec2 px;void main(){vec3 c=min(texture2D(t,u+px).rgb,vec3(9.))+min(texture2D(t,u-px).rgb,vec3(9.))+min(texture2D(t,u+vec2(px.x,-px.y)).rgb,vec3(9.))+min(texture2D(t,u+vec2(-px.x,px.y)).rgb,vec3(9.));c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.95,2.2,l),1.);}'),
   mBl=mk({t:{value:null},d:{value:new T.Vector2()}},'uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,u).rgb*.227+(texture2D(t,u+d*1.385).rgb+texture2D(t,u-d*1.385).rgb)*.316+(texture2D(t,u+d*3.231).rgb+texture2D(t,u-d*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}'),
   mF=mk({t:{value:null},a:{value:null},b:{value:null},sp:{value:0},hurt:{value:0},slow:{value:0},tm:U.time},`uniform sampler2D t,a,b;uniform float sp,hurt,slow,tm;void main(){vec2 d=u-.5;float r=dot(d,d);vec3 c=texture2D(t,u).rgb;if(sp>.01){vec2 s=d*r*sp*.22;c=(c+texture2D(t,u-s).rgb+texture2D(t,u-s*2.).rgb)/3.;}c+=texture2D(a,u).rgb*.55+texture2D(b,u).rgb*.6;
    c*=1.-r*.62;float l=dot(c,vec3(.3,.59,.11));c=mix(c,vec3(l)*vec3(.95,1.,1.12),slow*.4);c=mix(vec3(l),c,1.08);c+=vec3(.5,.02,0.)*hurt*r*2.2;gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    gl_FragColor.rgb=mix(gl_FragColor.rgb,gl_FragColor.rgb*gl_FragColor.rgb*(3.-2.*gl_FragColor.rgb),.16);
    #include <colorspace_fragment>
    gl_FragColor.rgb+=(fract(sin(dot(gl_FragCoord.xy+fract(tm)*60.,vec2(12.98,78.23)))*43758.5)-.5)*.012;}`);
  const pass=(m,to)=>{quad.material=m;gl.setRenderTarget(to);gl.render(fs,fcam)};
  let q=2,want=-1,auto=true,pr=1,post=true,cityRef=null,fT=0,fN=0,bad=0;
  // step 0 is the best picture, 5 the fastest
  const STEP=[{pr:1.6,ms:4,sh:2048,post:1,c:2},{pr:1.35,ms:4,sh:2048,post:1,c:1},{pr:1.15,ms:2,sh:1024,post:1,c:1},{pr:1,ms:2,sh:1024,post:1,c:1},{pr:.85,ms:0,sh:1024,post:1,c:0},{pr:.75,ms:0,sh:512,post:0,c:0}];
  function size(){const w=innerWidth,h=innerHeight;if(!w||!h)return;const s=STEP[q];pr=Math.min(devicePixelRatio||1,s.pr);gl.setPixelRatio(pr);gl.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();const W=Math.floor(w*pr),Hh=Math.floor(h*pr);rt?.dispose();rt=post?new T.WebGLRenderTarget(W,Hh,{type:T.HalfFloatType,samples:s.ms,minFilter:T.LinearFilter,magFilter:T.LinearFilter}):null;for(const [b,k] of [[b1,4],[b2,4],[b3,12],[b4,12]])b.setSize(Math.max(2,W/k|0),Math.max(2,Hh/k|0))}
  function setQ(n){q=cl(n,0,5);const s=STEP[q];post=!!s.post;if(sun.shadow.mapSize.x!==s.sh){sun.shadow.mapSize.set(s.sh,s.sh);sun.shadow.map?.dispose();sun.shadow.map=null}cityRef?.setQuality?.(s.c);size()}
  addEventListener('resize',()=>{want=q});cv.addEventListener('webglcontextlost',e=>{e.preventDefault();console.warn('graphics lost, reloading');setTimeout(()=>location.reload(),400)});
  let lastP=null,cyaw=0;
  return{gl,scene,cam,fx,cable,sun,get q(){return q},setQ(n){want=n},
    setMode(m,city){cityRef=city;auto=m==='auto';want=m==='low'?4:m==='medium'?2:m==='high'?0:Math.min(5,store.get('q',1))},
    measure(ms,play){if(!auto||ms>1500||!play){fT=fN=0;bad=0;return}fT+=ms;fN++;
      // very slow: react within a second and skip steps. Slightly slow: wait until it is sure
      if(fT>700&&fT/fN>45&&q<5){const n=Math.min(5,q+(fT/fN>90?3:2));fT=fN=bad=0;want=n;store.set('q',n);console.info('quality step '+n);return}
      if(fN<90)return;const a=fT/fN;fT=fN=0;if(a>18.6){if(++bad>=2&&q<5){bad=0;want=q+1;store.set('q',q+1);console.info('quality step '+(q+1))}}else bad=0},
    warm(){if(want>=0){setQ(want);want=-1}gl.compile(scene,cam)},
    render(dt,P,G,still){if(want>=0){setQ(want);want=-1}gl.info.reset();light(P.pos,G.mode==='menu'?0:Math.atan2(-cam.matrixWorld.elements[8],-cam.matrixWorld.elements[10]));dome.scale.setScalar(1);pm.uniforms.h.value=innerHeight*pr;
      if(!post){gl.setRenderTarget(null);gl.render(scene,cam);return}
      gl.setRenderTarget(rt);gl.clear();gl.render(scene,cam);mBr.uniforms.t.value=rt.texture;mBr.uniforms.px.value.set(1/rt.width,1/rt.height);pass(mBr,b1);
      mBl.uniforms.t.value=b1.texture;mBl.uniforms.d.value.set(1/b1.width,0);pass(mBl,b2);mBl.uniforms.t.value=b2.texture;mBl.uniforms.d.value.set(0,1/b1.height);pass(mBl,b1);mBl.uniforms.t.value=b1.texture;mBl.uniforms.d.value.set(1.4/b3.width,0);pass(mBl,b3);mBl.uniforms.t.value=b3.texture;mBl.uniforms.d.value.set(0,1.4/b3.height);pass(mBl,b4);
      const f=mF.uniforms;f.t.value=rt.texture;f.a.value=b1.texture;f.b.value=b4.texture;f.sp.value=damp(f.sp.value,P.mode==='ground'?0:cl((P.speed-20)/32),4,dt);f.hurt.value=G.mode==='fight'||G.mode==='titan'?Math.max(cl(1-P.hurtT*2.2),cl((35-P.hp)/60)):0;f.slow.value=damp(f.slow.value,G.slow>0?1:0,9,dt);pass(mF,null)}}
}
