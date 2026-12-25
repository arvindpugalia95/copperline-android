// All sound for Copperline, synthesised. No files. Short sounds are computed once into small buffers (cheap to play on a phone), loops and music are WebAudio graphs.
//
//   initAudio(ctx?)   call from the first tap / key / pad press (safe to call again, it also resumes). ctx is only for tests.
//   sfx(name,vol=1,pan=0,opt)     pan -1..1. opt for 'step' and 'land': 'metal' | 'stone' (default) | 'wood'; opt.rate changes pitch
//     fire attach miss release jump land landHard step zip whoosh punch heavy block grunt dodge perfect hurt droneHit droneDown trick ui win lose chain
//     more: uiOk, uiPunch (ticket punch), reel, drop (thug falls)
//   Called every frame while they apply (cheap; each fades out by itself when its value is 0, all are silenced by quiet()):
//     wind(speed m/s)   tension(load 0..1.5, cable strain in the current swing, 0 = no cable)   scrape(0..1)   reeling(0..1)   drone(dist metres,on,pan=0,vel=0)
//   music('menu'|'free'|'fight'|'chase'|'off')   crossfades; musicEnergy(0..1) adds or thins layers (speed in free swing, foes left in a fight)
//   musicOn(bool)   setVolume(0..1)   sleepAudio(hidden)   quiet()  all loops to silence (pause, results)
const cl=(v,a=0,b=1)=>v<a?a:v>b?b:v,TAU=Math.PI*2,SR=32000;
let seed=11;const rnd=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296},rr=(a,b)=>a+rnd()*(b-a);

/* ================= small synth: everything draws into a Float32Array ================= */
const mk=s=>new Float32Array(Math.ceil(s*SR));
// ringing metal or body: partials [freq, level, decay s], optional pitch drop
function ring(o,t,ps,{att=.001,drop=0,dropT=.03}={}){const s=t*SR|0;for(const [f,a,d] of ps){const n=Math.min(o.length-s,d*7*SR|0);let ph=rnd()*TAU*(drop?0:1);const k=Math.exp(-1/(d*SR));let e=a;const ka=att*SR;for(let i=0;i<n;i++){ph+=TAU*f*(1+drop*Math.exp(-i/(dropT*SR)))/SR;o[s+i]+=Math.sin(ph)*e*(i<ka?i/ka:1);e*=k}}}
// filtered noise with a moving band. env(x) and freq(x) take 0..1 along the length
function hiss(o,t,len,freq,env,{q=1.2,type='b',amp=1}={}){const s=t*SR|0,n=Math.min(o.length-s,len*SR|0);let lo=0,b=0,g=0,e=0;for(let i=0;i<n;i++){if(!(i&15)){const x=i/n;g=Math.tan(Math.PI*cl(freq(x),30,SR*.44)/SR);e=env(x)*amp}
  const v=rnd()*2-1,r=1/q,h=(v-(r+g)*b-lo)/(1+g*(g+r)),bp=g*h+b,lp=g*bp+lo;b=g*h+bp;lo=g*bp+lp;o[s+i]+=(type==='b'?bp*r:type==='l'?lp:h)*e}}
const hit=(a,p=4)=>x=>(x<a?x/a:1)*Math.pow(1-x,p),bell=(c,w)=>x=>Math.exp(-(((x-c)/w)**2));
function tone(o,t,len,freq,env,{amp=1,shape=0}={}){const s=t*SR|0,n=Math.min(o.length-s,len*SR|0);let ph=0;for(let i=0;i<n;i++){const x=i/n;ph+=freq(x)/SR;const y=Math.sin(TAU*ph);o[s+i]+=(shape?Math.tanh(y*shape)/Math.tanh(shape):y)*env(x)*amp}}
const sat=(o,k)=>{const d=Math.tanh(k);for(let i=0;i<o.length;i++)o[i]=Math.tanh(o[i]*k)/d};
function finish(o,peak){let dc=0,px=0,m=0;for(let i=0;i<o.length;i++){const y=o[i]-px+.996*dc;px=o[i];dc=y;o[i]=y;m=Math.max(m,Math.abs(y))}const k=m?peak/m:0,f=Math.min(o.length*.2,.04*SR)|0;for(let i=0;i<o.length;i++)o[i]*=k*(i>=o.length-f?(o.length-i)/f:1);return o}
const inharm=(f,n,a,d,sp=2.76)=>{const r=[1,sp,sp*1.96,sp*3.24,sp*4.8],p=[];for(let i=0;i<n;i++)p.push([f*r[i]*rr(.99,1.01),a*Math.pow(.62,i),d*Math.pow(.62,i)]);return p};

// name: [variants, peak, build(variant)]
const DEF={
  fire:[3,.6,v=>{const o=mk(.62),f=[196,208,185][v];ring(o,0,[[f,.8,.12],[f*2.02,.6,.1],[f*3.07,.42,.075],[f*4.2,.3,.05],[f*6.4,.2,.03]],{drop:.35,dropT:.022});hiss(o,0,.05,()=>3400,hit(.05,3),{q:.8,amp:.9});
    for(let i=0,t=.03;t<.45;i++){hiss(o,t,.009,()=>2700+i*45,hit(.1,2),{q:4,amp:.62*(1-t/.5)});t+=.0105+t*.012}hiss(o,.01,.4,x=>1500+x*2600,x=>Math.pow(1-x,1.6),{q:1.6,amp:.34});return o}],
  attach:[3,.62,v=>{const o=mk(.6),f=[520,470,565][v];ring(o,0,[[f,.6,.09],[f*1.51,.5,.12],[f*2.33,.36,.08],[f*3.67,.24,.05],[f*5.2,.14,.03]]);ring(o,0,[[118,.9,.05]],{drop:.8,dropT:.012});hiss(o,0,.03,()=>4200,hit(.05,2),{amp:.6});ring(o,.028,[[f*1.12,.28,.05],[f*2.7,.16,.04]]);return o}],
  miss:[2,.22,v=>{const o=mk(.42);for(let i=0,t=0;t<.3;i++){hiss(o,t,.012,()=>1900-i*50,hit(.1,2),{q:4,amp:.7});t+=.021+i*.0016}ring(o,.31,[[330+v*20,.4,.03],[610,.2,.02]]);return o}],
  release:[3,.46,v=>{const o=mk(.4),f=[300,322,280][v];ring(o,0,[[f,.6,.07],[f*2.1,.4,.05],[f*3.4,.28,.03]],{drop:-.25,dropT:.03});hiss(o,.0,.26,x=>1100+x*3600,hit(.12,2),{q:1.4,amp:.75});return o}],
  jump:[2,.3,v=>{const o=mk(.3);hiss(o,0,.26,x=>500+x*1100,bell(.3,.22),{q:1,amp:.8});ring(o,0,[[105+v*8,.55,.035]],{drop:.4});return o}],
  land:[3,.6,v=>{const o=mk(.32);ring(o,0,[[82+v*6,1,.05],[158,.35,.03]],{drop:.9,dropT:.016});hiss(o,0,.12,x=>900-x*600,hit(.03,3),{type:'l',amp:1.1});ring(o,.012,[[940+v*70,.08,.03]]);return o}],
  landHard:[2,.8,v=>{const o=mk(.75);ring(o,0,[[54+v*3,1.2,.12],[97,.6,.07]],{drop:1.5,dropT:.025});hiss(o,0,.3,x=>1700*(1-x)+180,hit(.01,3),{type:'l',amp:1.5});for(let i=0;i<9;i++)hiss(o,rr(.06,.42),.025,()=>rr(900,2600),hit(.1,3),{q:2,amp:rr(.1,.3)});sat(o,1.5);return o}],
  step:[4,.24,v=>{const o=mk(.14);ring(o,0,[[128+v*11,.6,.018]],{drop:.6,dropT:.01});hiss(o,0,.055,()=>1500+v*180,hit(.05,3),{q:.7,amp:.8});hiss(o,.045,.05,()=>2600,hit(.3,2),{q:.8,amp:.24});return o}],
  stepMetal:[4,.24,v=>{const o=mk(.24);ring(o,0,[[212+v*14,.5,.03],[505+v*21,.3,.05],[1130,.14,.04]]);hiss(o,0,.03,()=>2600,hit(.05,2),{amp:.5});return o}],
  stepWood:[3,.26,v=>{const o=mk(.17);ring(o,0,[[176+v*17,.8,.025],[392+v*20,.35,.016]],{drop:.25,dropT:.01});hiss(o,0,.03,()=>1100,hit(.05,2),{amp:.4});return o}],
  zip:[2,.42,v=>{const o=mk(.6);tone(o,0,.5,x=>240+720*x*x+v*20,x=>.34*Math.sin(Math.PI*Math.min(1,x*1.02))**.7,{shape:2.2});for(let t=0,i=0;t<.46;i++){hiss(o,t,.007,()=>2200+t*4200,hit(.1,2),{q:4,amp:.5});t+=.016-.018*t}hiss(o,0,.55,x=>700+x*3600,bell(.62,.3),{q:1.1,amp:.7});return o}],
  whoosh:[4,.3,v=>{const o=mk(.28),c=[900,1100,760,1250][v];hiss(o,0,.26,x=>c*(.6+1.5*Math.exp(-(((x-.5)/.22)**2))),bell(.45,.19),{q:1.5});return o}],
  punch:[4,.85,v=>{const o=mk(.3),f=[88,102,78,95][v];ring(o,0,[[f,1.2,.045],[f*1.9,.55,.026]],{drop:1.3,dropT:.014});hiss(o,0,.05,()=>[1500,2100,1200,1750][v],hit(.02,2.5),{q:.8,amp:1.3});hiss(o,.004,.13,x=>620-x*350,hit(.05,3),{type:'l',amp:1});if(v&1)hiss(o,.03,.05,()=>3000,hit(.1,3),{q:1.5,amp:.3});sat(o,1.7);return o}],
  heavy:[2,.86,v=>{const o=mk(.62);ring(o,0,[[58+v*5,1.4,.1],[112,.6,.05]],{drop:2,dropT:.022});hiss(o,0,.07,()=>1300,hit(.02,2),{q:.7,amp:1.5});hiss(o,0,.36,x=>900*(1-x)+130,hit(.01,3),{type:'l',amp:1.1});ring(o,.01,[[310+v*24,.14,.1],[742,.09,.08]]);sat(o,2);return o}],
  block:[3,.56,v=>{const o=mk(.75),f=[410,452,378][v];ring(o,0,inharm(f,5,.6,.2,1.83));ring(o,0,[[150,.6,.03]],{drop:.6});hiss(o,0,.025,()=>4600,hit(.03,2),{amp:.8});return o}],
  grunt:[5,.42,v=>{const len=[.2,.26,.17,.3,.23][v],f0=[112,98,128,104,92][v],o=mk(len+.05),src=mk(len+.05);let ph=0;for(let i=0;i<len*SR;i++){const x=i/(len*SR),f=f0*(1.25-.45*x)*(1+.02*Math.sin(i*.0113));ph+=f/SR;const p=ph%1;src[i]=((p<.42?Math.sin(Math.PI*p/.42)**2:0)-.3+(rnd()-.5)*.5)*Math.min(1,x*14)*Math.pow(1-x,.9)}
    for(const [fm,bw,a] of [[[620,540,700,480,590][v],110,1],[[1080,1200,1010,950,1150][v],140,.5],[2450,240,.13]]){const r=Math.exp(-Math.PI*bw/SR),c1=2*r*Math.cos(TAU*fm/SR),c2=-r*r;let y1=0,y2=0;for(let i=0;i<o.length;i++){const y=src[i]*(1-r)+c1*y1+c2*y2;y2=y1;y1=y;o[i]+=y*a}}return o}],
  dodge:[2,.3,v=>{const o=mk(.3);hiss(o,0,.27,x=>2400-1500*x+v*200,bell(.28,.2),{q:1.3});hiss(o,.05,.12,()=>5200,bell(.4,.3),{q:1,amp:.25});return o}],
  perfect:[1,.44,()=>{const o=mk(1.5);[[0,587.3],[.07,880],[.14,1318.5]].forEach(([t,f])=>ring(o,t,[[f,.5,.28],[f*2.005,.18,.2],[f*3.98,.07,.08]],{att:.003}));hiss(o,0,.4,x=>3000+x*3500,bell(.3,.3),{q:1.5,amp:.12});return o}],
  hurt:[3,.68,v=>{const o=mk(.42);ring(o,0,[[72+v*7,1.2,.07],[139,.5,.04]],{drop:1.2,dropT:.02});hiss(o,0,.16,x=>1000-x*700,hit(.02,3),{type:'l',amp:1.3});ring(o,.006,[[236+v*15,.2,.09],[531,.14,.07],[1210,.06,.04]]);sat(o,1.5);return o}],
  droneHit:[3,.6,v=>{const o=mk(.55),f=[690,760,625][v];ring(o,0,inharm(f,4,.5,.09,1.62));ring(o,0,[[165,.8,.035]],{drop:.8});hiss(o,0,.05,()=>3600,hit(.03,2),{amp:.8});for(let i=0;i<6;i++)hiss(o,rr(.04,.32),.012,()=>rr(3500,8000),hit(.1,2),{q:2,amp:rr(.15,.4)});return o}],
  droneDown:[1,.84,()=>{const o=mk(2);tone(o,0,1.05,x=>430*Math.pow(.22,x)*(1+.05*Math.sin(x*70)),x=>.3*Math.min(1,x*20)*(1-x*.5)*(x<.98?1:0),{shape:3});hiss(o,.0,1,x=>2400-1700*x,x=>.3*(1-x),{q:2});ring(o,1.02,[[52,1.5,.2],[96,.7,.12]],{drop:1.8,dropT:.03});hiss(o,1.02,.75,x=>1700*Math.pow(1-x,2)+140,hit(.01,3),{type:'l',amp:1.6});for(let i=0;i<9;i++)ring(o,rr(1.06,1.7),[[rr(600,2600),.12,.05]]);sat(o,1.5);return o}],
  trick:[3,.22,v=>{const o=mk(.44);hiss(o,0,.2,x=>700+x*900+v*90,bell(.5,.22),{q:1.4});hiss(o,.19,.22,x=>900+x*1200,bell(.45,.22),{q:1.4,amp:.8});return o}],
  ui:[1,.2,()=>{const o=mk(.07);ring(o,0,[[1240,.5,.008],[2480,.2,.005]]);hiss(o,0,.008,()=>3800,hit(.1,2),{amp:.3});return o}],
  uiOk:[1,.28,()=>{const o=mk(.22);ring(o,0,[[660,.5,.03],[1322,.2,.02]]);ring(o,.055,[[990,.45,.045],[1984,.16,.025]]);return o}],
  uiPunch:[1,.5,()=>{const o=mk(.3);ring(o,0,[[190,.8,.018],[1450,.35,.014]],{drop:.5});hiss(o,0,.02,()=>2900,hit(.05,2),{amp:.9});ring(o,.085,[[260,.35,.018],[2100,.22,.02]]);hiss(o,.085,.016,()=>3600,hit(.05,2),{amp:.5});return o}],
  win:[1,.5,()=>{const o=mk(2.6);[[0,293.7],[.13,440],[.26,587.3],[.39,659.3],[.52,880]].forEach(([t,f],i)=>ring(o,t,[[f,.42,i>3?.42:.22],[f*2.004,.2,.18],[f*3.01,.08,.1],[f*5.4,.04,.03]],{att:.002}));ring(o,.52,[[146.8,.4,.5],[220,.25,.45]],{att:.02});return o}],
  lose:[1,.44,()=>{const o=mk(2);[[0,349.2],[.22,293.7],[.5,207.7]].forEach(([t,f],i)=>ring(o,t,[[f,.42,i>1?.36:.2],[f*2.003,.16,.14],[f*2.98,.06,.07]],{att:.004}));ring(o,.5,[[73.4,.6,.35]],{att:.01});return o}],
  chain:[2,.28,v=>{const o=mk(.5);for(let i=0;i<8;i++){const t=i*rr(.035,.055),f=rr(1500,3300);ring(o,t,[[f,.32,.03],[f*1.47,.2,.02]]);hiss(o,t,.008,()=>5000,hit(.1,2),{amp:.25})}return o}],
  reel:[1,.3,()=>{const o=mk(.34);for(let t=0;t<.28;t+=.017)hiss(o,t,.008,()=>2400+t*2200,hit(.1,2),{q:4,amp:.7});return o}],
  drop:[2,.5,v=>{const o=mk(.42);ring(o,0,[[70+v*6,1,.06]],{drop:.8});hiss(o,0,.12,x=>700-x*450,hit(.03,3),{type:'l',amp:1.1});ring(o,.13,[[92,.45,.04]],{drop:.5});hiss(o,.13,.16,()=>1400,hit(.1,3),{q:.7,amp:.35});return o}],
  /* loops: seamless by crossfading the end into the start */
  _wind:[1,.7,()=>loop(4,o=>{let a=0,b=0;for(let i=0;i<o.length;i++){const v=rnd()*2-1;a+=.12*(v-a);b+=.012*(v-b);o[i]=v*.16+a*.7+b*1.6}})],
  _creak:[1,.6,()=>loop(3.1,o=>{for(let t=0;t<3.2;){const g=rr(.012,.05),f=rr(240,330);ring(o,t,[[f,.35,.02],[f*2.43,.26,.016],[f*4.1,.12,.01]]);hiss(o,t,.012,()=>1700,hit(.1,2),{q:2.5,amp:rr(.1,.35)});t+=g*(1+.8*Math.sin(t*2.027))}})],
  _scrape:[1,.6,()=>loop(1.7,o=>{hiss(o,0,o.length/SR,()=>1900,()=>.7,{q:.8});for(let i=0;i<70;i++)hiss(o,rr(0,o.length/SR-.03),.02,()=>rr(1500,4200),hit(.1,2),{q:2.5,amp:rr(.2,.9)})})],
  _reel:[1,.5,()=>loop(.96,o=>{for(let i=0;i<Math.floor(o.length/SR/.016);i++)hiss(o,i*.016,.008,()=>2600+(i%3)*160,hit(.1,2),{q:4,amp:.8});tone(o,0,o.length/SR,()=>125,()=>.12,{shape:2.5})})],
  _drone:[1,.55,()=>loop(2,o=>{for(const f of [92,94.5,97,99.5]){let p=0;for(let i=0;i<o.length;i++){p+=f/SR;const s=2*(p%1)-1;o[i]+=(Math.tanh(s*2)*.4+.4*Math.sin(TAU*p*2)+.12*Math.sin(TAU*p*7))*(.8+.2*Math.sin(TAU*p*.0217))}}let l=0;for(let i=0;i<o.length;i++){l+=.5*(o[i]-l);o[i]=l+(rnd()-.5)*.08}})],
  /* instruments, root pitch in ROOT */
  iPad:[1,.5,()=>loop(4,o=>{for(const [m,a] of [[1,1],[2,.6],[3,.42],[4,.2],[5,.13],[6,.07]])for(const dt of [-.35,0,.4]){const f=Math.round((146.83*m+dt*m)*4)/4,ph=rnd()*TAU;for(let i=0;i<o.length;i++)o[i]+=Math.sin(ph+TAU*f*i/SR)*a}},0)],
  iTine:[1,.6,()=>{const o=mk(1.9);ring(o,0,[[293.66,.8,.34],[587.9,.22,.2],[293.66*2.76,.12,.07],[293.66*5.4,.07,.025]],{att:.002});return o}],
  iPluck:[1,.6,()=>{const n=Math.round(SR/146.83),o=mk(1.6),b=new Float32Array(n);let y=0;for(let i=0;i<n;i++){y+=.35*(rnd()*2-1-y);b[i]=y}for(let i=0;i<o.length;i++){const j=i%n,k=(j+1)%n;o[i]=b[j];b[j]=(b[j]*.52+b[k]*.48)*.993}return o}],
  iBass:[1,.8,()=>{const o=mk(1);tone(o,0,1,()=>73.42,x=>Math.min(1,x*90)*Math.pow(1-x,1.7),{shape:1.6});tone(o,0,.4,()=>146.84,x=>Math.min(1,x*60)*Math.pow(1-x,3)*.3);return o}],
  iKick:[1,.85,()=>{const o=mk(.34);ring(o,0,[[49,1,.07]],{drop:2.4,dropT:.022});hiss(o,0,.012,()=>1800,hit(.05,2),{amp:.25});return o}],
  iDrum:[2,.7,v=>{const o=mk(.5);ring(o,0,[[v?148:98,1,.075],[v?236:157,.4,.045],[v?322:221,.18,.03]],{drop:.3,dropT:.03});hiss(o,0,.05,()=>v?1700:900,hit(.03,3),{q:.7,amp:.45});return o}],
  iRim:[1,.5,()=>{const o=mk(.12);ring(o,0,[[840,.5,.012],[1720,.35,.009]]);hiss(o,0,.02,()=>3000,hit(.05,2),{amp:.4});return o}],
  iShake:[2,.4,v=>{const o=mk(.11);hiss(o,0,v?.09:.05,()=>6200,bell(v?.35:.2,.25),{q:.9});return o}],
  iAnvil:[1,.4,()=>{const o=mk(1);ring(o,0,inharm(622,4,.5,.22,1.71));return o}]};
function loop(len,fill,xf=.35){const o=mk(len+xf),n=len*SR|0,f=o.length-n;fill(o);if(!f)return o;for(let i=0;i<f;i++){const k=i/f;o[i]=o[i]*Math.sqrt(k)+o[n+i]*Math.sqrt(1-k)}return o.slice(0,n)}
const PEAK=.9,GAP={step:.05,ui:.03,grunt:.12,punch:.03,chain:.1,block:.05},LOW={step:1,ui:1,whoosh:1,grunt:1};

/* ================= graph ================= */
let C=null,master,sfxBus,musBus,echo,vol=.8,musOn=true,asleep=false,bank=new Map(),loops={},voices=0,mv=0,lastT={},lastV={},queue=[],timer=0;
function build(name){const d=DEF[name];if(!d)return null;let b=bank.get(name);if(b)return b;b=[];const flat=name[0]==='_'||name==='iPad';
  for(let v=0;v<d[0];v++){seed=name.length*7919+name.charCodeAt(name.length-1)*131+v*977+5;let o=d[2](v);if(BODY[name]){let m=1e-6,l=0;for(const x of o)m=Math.max(m,Math.abs(x));for(let i=0;i<o.length;i++){const y=Math.tanh(o[i]/m*6);l+=.05*(y-l);o[i]+=(y-l)*m*BODY[name]}}if(flat){let m=0;for(const x of o)m=Math.max(m,Math.abs(x));for(let i=0;i<o.length;i++)o[i]*=d[1]/m}else finish(o,d[1]);const a=C.createBuffer(1,o.length,SR);a.getChannelData(0).set(o);b.push(a)}
  bank.set(name,b);return b}
const BODY={jump:.3,land:.45,landHard:.35,punch:.3,heavy:.35,hurt:.4,drop:.45,step:.2,iKick:.4,iBass:.3,iDrum:.3};      // phone speakers play nothing below about 250 Hz: add overtones of the low body so the weight is still heard
const G=(v,to)=>{const g=C.createGain();g.gain.value=v;if(to)g.connect(to);return g};
export function initAudio(ctx){
  if(C&&!ctx){if(!asleep&&C.state!=='running'&&C.resume)C.resume().catch(()=>{});return C}
  if(ctx){C=ctx;bank=new Map();loops={};voices=mv=0;lastT={};lastV={};layer=null;want='off'}else{const A=window.AudioContext||window.webkitAudioContext;if(!A)return null;try{C=new A({latencyHint:'interactive'})}catch(_){C=null;return null}}
  master=G(vol*vol);const comp=C.createDynamicsCompressor();comp.threshold.value=-11;comp.knee.value=8;comp.ratio.value=3.2;comp.attack.value=.004;comp.release.value=.2;
  const trim=G(.74),clip=C.createWaveShaper(),k=new Float32Array(2049);for(let i=0;i<2049;i++){const x=(i/1024-1)*1.6,a=Math.abs(x);k[i]=Math.sign(x)*(a<.7?a:.7+.26*Math.tanh((a-.7)/.26))}clip.curve=k;      // straight up to .7, then rounds off below .96: the output can never pass 0 dBFS
  comp.connect(trim);const pre=G(1/1.6);trim.connect(pre);pre.connect(clip);clip.connect(master);master.connect(C.destination);
  sfxBus=G(.95,comp);musBus=G(musOn?.5:0,comp);
  echo=G(.3);const d1=C.createDelay(1),d2=C.createDelay(1),f1=C.createBiquadFilter(),fb=G(.36);d1.delayTime.value=.297;d2.delayTime.value=.421;f1.type='lowpass';f1.frequency.value=2100;echo.connect(d1);d1.connect(f1);f1.connect(d2);d2.connect(fb);fb.connect(d1);f1.connect(G(.5,musBus));d2.connect(G(.4,musBus));
  if(!ctx){queue=Object.keys(DEF).sort((a,b)=>(b==='uiPunch')-(a==='uiPunch'));const work=()=>{const t=performance.now();while(queue.length&&performance.now()-t<9)build(queue.shift());if(queue.length)setTimeout(work,14)};setTimeout(work,0);   // a few ms at a time, no hitch
    clearInterval(timer);timer=setInterval(()=>{if(C&&C.state==='running')schedule(C.currentTime+.32)},90);if(C.resume)C.resume().catch(()=>{})}
  return C}
export function sfx(name,v=1,pan=0,opt){
  if(!C||asleep||!(v>.004))return;const surf=typeof opt==='string'?opt:opt&&opt.surface;let n=name;if(name==='step'&&surf==='metal')n='stepMetal';else if(name==='step'&&surf==='wood')n='stepWood';else if(name==='ui'&&opt==='ok')n='uiOk';else if(name==='ui'&&opt==='punch')n='uiPunch';
  if(!DEF[n]||n[0]==='_')return;const t=C.currentTime;if(lastT[n]!==undefined&&t-lastT[n]<(GAP[name]||.02))return;if(voices>=(LOW[name]?11:20))return;lastT[n]=t;
  const b=build(n);let i=Math.random()*b.length|0;if(b.length>1&&i===lastV[n])i=(i+1)%b.length;lastV[n]=i;                        // never the same take twice in a row
  play(b[i],t,cl(v,0,1.4),(opt&&opt.rate||1)*(name==='ui'||name==='win'||name==='lose'||name==='perfect'?1:.955+Math.random()*.09),cl(pan||0,-1,1),sfxBus);
  if(name==='land'&&surf==='metal')sfx('step',v,pan,'metal')}
function play(buf,t,v,rate,pan,to,dur){const s=C.createBufferSource(),g=C.createGain();s.buffer=buf;s.playbackRate.value=rate;g.gain.value=v;s.connect(g);let e=g;if(pan&&C.createStereoPanner){e=C.createStereoPanner();e.pan.value=pan*.8;g.connect(e)}e.connect(to);const m=to!==sfxBus;m?mv++:voices++;s.onended=()=>{m?mv--:voices--;e.disconnect()};s.start(t);if(dur)s.stop(t+dur);return g}

/* ================= loops driven every frame ================= */
function lp(name,fx){let l=loops[name];if(l)return l;const s=C.createBufferSource(),f=C.createBiquadFilter(),g=G(0),p=C.createStereoPanner?C.createStereoPanner():G(1);s.buffer=build(name)[0];s.loop=true;f.type=fx||'lowpass';f.frequency.value=400;s.connect(f);f.connect(g);g.connect(p);p.connect(sfxBus);s.start(0,Math.random()*s.buffer.duration);return loops[name]={s,f,g,p,v:0,fr:400,r:1,pn:0}}
function drive(l,v,fr,r,tc=.07){const t=C.currentTime;if(Math.abs(v-l.v)>.004||v===0&&l.v!==0){l.v=v;l.g.gain.setTargetAtTime(v,t,tc)}if(Math.abs(fr-l.fr)>l.fr*.03){l.fr=fr;l.f.frequency.setTargetAtTime(fr,t,tc)}if(Math.abs(r-l.r)>.01){l.r=r;l.s.playbackRate.setTargetAtTime(r,t,tc)}}
const live=n=>C&&!asleep&&(loops[n]||null);let bufT=0,b1=0,b2=0;
export function wind(sp){if(!C||asleep)return;if(!loops._wind&&sp<3)return;const l=lp('_wind'),k=cl((sp-4)/46);bufT+=.016+k*.02;b1+=(Math.sin(bufT*2.1)+Math.sin(bufT*3.7+1)-b1)*.1;b2+=(Math.random()*2-1-b2)*.16;const bt=1+k*(.16*b1+.34*b2);
  drive(l,k<=0?0:(.05+.62*Math.pow(k,1.5))*bt,260+2300*Math.pow(k,1.25)*(1+.2*b2),.8+.5*k,.09)}
export function tension(x){if(!C||asleep)return;x=cl(x||0,0,1.5);if(!loops._creak&&x<=.15)return;const k=cl((x-.3)/1.1);drive(lp('_creak'),k*k*.42,900+2600*k,.7+.55*k,.1)}
export function scrape(x){if(!C||asleep)return;x=cl(x||0);if(!loops._scrape&&!x)return;drive(lp('_scrape'),x*.3,1400+3200*x,.8+.35*x,.05)}
export function reeling(x){if(!C||asleep)return;x=cl(x||0);if(!loops._reel&&!x)return;drive(lp('_reel'),x*.2,5200,.85+.3*x,.05)}
export function drone(dist,on,pan=0,vel=0){if(!C||asleep)return;if(!on&&!loops._drone)return;const l=lp('_drone'),d=Math.max(0,dist||0),v=on?.5/(1+Math.pow(d/16,1.7)):0;drive(l,v<.004?0:v,500+3800*Math.exp(-d/38),cl(1.12+vel*.004,.8,1.5),.12);if(l.p.pan&&Math.abs(pan-l.pn)>.04){l.pn=pan;l.p.pan.setTargetAtTime(cl(pan,-1,1)*.8,C.currentTime,.08)}}
export function quiet(){for(const n in loops)if(live(n)){loops[n].v=0;loops[n].g.gain.setTargetAtTime(0,C.currentTime,.12)}}

/* ================= music, written live =================
   Port Emberly mode: D dorian with a raised fourth passing through. Each state has its own tempo, chords and players; phrases are made up as it goes and rest often. */
const SC=[0,2,3,5,7,9,10];                                                     // semitones from D
const STATE={menu:{bpm:58,lv:1.35,chords:[[0,7,14,17],[-4,8,15,19],[-7,5,12,21],[-2,10,14,17]]},
  free:{bpm:72,lv:1.25,chords:[[0,7,14,15],[5,9,12,19],[-4,8,12,19],[3,10,14,19],[0,7,10,17],[-2,5,14,21],[-4,3,12,14],[5,12,14,21]]},
  fight:{bpm:102,lv:.95,chords:[[0,7,12,15],[0,7,12,15],[-4,3,12,15],[-2,5,10,14]]},
  chase:{bpm:128,lv:.9,chords:[[0,7,14,15],[3,10,14,17],[-4,8,12,15],[5,9,12,17]]}};
let layer=null,want='off',energy=.5;
const P2=n=>Math.pow(2,n/12);
function note(inst,t,semi,v,{pan=0,dur=0,send=0,atk=0,var:vr=0,root=0}={}){if(mv>=24)return;const b=build(inst);const g=play(b[vr%b.length],t,atk?0:v,P2(semi-root),pan,layer.g,dur?dur+.02:0);if(atk){g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+atk);g.gain.setValueAtTime(v,t+dur-dur*.35);g.gain.linearRampToValueAtTime(0,t+dur)}if(send)g.connect(layer.e);}
function pad(t,semi,v,dur,pan){const b=build('iPad')[0],s=C.createBufferSource(),f=C.createBiquadFilter(),g=C.createGain(),a=dur*.3;s.buffer=b;s.loop=true;s.playbackRate.value=P2(semi);f.type='lowpass';f.Q.value=.3;f.frequency.setValueAtTime(420,t);f.frequency.linearRampToValueAtTime(1050+energy*700,t+dur*.45);f.frequency.linearRampToValueAtTime(420,t+dur*1.25);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+a);g.gain.setValueAtTime(v,t+dur*.85);g.gain.linearRampToValueAtTime(0,t+dur*1.25);s.connect(f);f.connect(g);let e=g;if(C.createStereoPanner){e=C.createStereoPanner();e.pan.value=pan;g.connect(e)}e.connect(layer.g);e.connect(layer.e);s.onended=()=>e.disconnect();s.start(t,Math.random()*3);s.stop(t+dur*1.26)}
export function music(st){if(!STATE[st])st='off';want=st;if(!C)return;if(layer&&layer.st===st)return;const t=C.currentTime;
  if(layer){const o=layer;for(const g of [o.g,o.e]){g.gain.cancelScheduledValues(t);g.gain.setTargetAtTime(0,t,.55)}setTimeout(()=>{o.g.disconnect();o.e.disconnect()},4500);layer=null}
  if(st==='off')return;const g=G(0,musBus),e=G(0,echo),S=STATE[st];g.gain.setValueAtTime(0,t);g.gain.setTargetAtTime(S.lv,t+.1,st==='fight'||st==='chase'?.35:1.1);e.gain.setValueAtTime(0,t);e.gain.setTargetAtTime(S.lv,t+.1,.8);
  layer={st,g,e,next:t+.25,step:0,deg:4,phrase:0,rest:1,motif:[]}}
export function musicEnergy(x){energy=cl(x)}
export function musicOn(b){musOn=!!b;if(C)musBus.gain.setTargetAtTime(musOn?.5:0,C.currentTime,.25)}
// sixteenth-note clock: writes everything up to time `to`
export function schedule(to){if(!C)return;if(!layer&&want!=='off')music(want);const L=layer;if(!L)return;if(!musOn){L.next=Math.max(L.next,C.currentTime+.2);return}
  if(L.next<C.currentTime-.05)L.next=C.currentTime+.05;                          // woke from sleep: skip, never catch up
  const S=STATE[L.st],d=60/S.bpm/4;while(L.next<to){beat(L,S,L.next,L.step,d);L.step++;L.next+=d}}
function walk(L){L.deg=cl(L.deg+[-2,-1,-1,1,1,2][Math.random()*6|0],1,11);const o=Math.floor(L.deg/7);return SC[L.deg%7]+12*o}
function beat(L,S,t,n,d){const s=n%16,bar=n>>4,R=Math.random,hum=()=>t+R()*.012;
  if(L.st==='menu'||L.st==='free'){const slow=L.st==='menu',c=S.chords[(bar>>1)%S.chords.length];
    if(s===0&&bar%2===0){const D=d*32;c.forEach((k,i)=>pad(t+i*.05,k,(i?.105:.15)*(i===3?.8:1),D,[-.1,-.45,.4,.1][i]));if(!slow||bar%4===0)note('iBass',t,c[0]-(c[0]>2?12:0),.34,{})}
    if(!slow&&s===10&&bar%2===1&&R()<.6)note('iBass',t,c[0]-(c[0]>2?12:0)+7,.2);
    if(s===0&&--L.rest<=0){if(L.phrase>0){L.phrase=0;L.rest=slow?4:2+(R()*3|0)}else{L.phrase=1;L.rest=slow?2:2+(R()<.4?1:0);if(R()<.55||!L.motif.length){L.motif=[];for(let i=0;i<16;i+=2)if(R()<(slow?.26:.4)||i===0)L.motif.push(i)}}}         // phrases of 2 or 3 bars, then real silence
    if(L.phrase&&L.motif.includes(s)&&!(s&&R()<.15)){let k=walk(L);if(s===0||s===8){const all=c.map(x=>((x%12)+12)%12);let b=k,bd=9;for(let i=-3;i<=3;i++)if(all.includes(((k+i)%12+12)%12)&&Math.abs(i)<bd){bd=Math.abs(i);b=k+i}k=b}note('iTine',hum(),k,.2+R()*.08,{pan:R()*.7-.35,send:1})}
    if(!slow){if(energy>.3&&s%4===2)note('iPluck',hum(),c[1+((n>>2)%3)],.09+energy*.07,{pan:s<8?-.4:.4,send:1});if(energy>.55&&s%2===0)note('iShake',hum(),0,(s%4===2?.09:.05)*energy,{pan:.25,var:s%4===2?1:0});if(energy>.7&&(s===0||s===8))note('iKick',t,0,.2*energy)}
    return}
  if(L.st==='fight'){const c=S.chords[(bar>>1)%4],P=[[0,6,10],[0,3,6,11],[0,6,8,14],[0,3,8,11]][(bar>>1)%4],hi=[[4,12,15],[4,7,12],[4,12,13],[4,10,12,14]][bar%4];
    if(s===0&&bar%2===0){pad(t,c[0],.13,d*30,-.3);pad(t,c[1],.09,d*30,.3)}
    if(P.includes(s))note('iDrum',hum(),0,s?.42:.55,{pan:-.2,send:0});if(hi.includes(s))note('iDrum',hum(),R()<.3?2:0,.3+energy*.1,{pan:.25,var:1,send:1});if(s===0||s===8&&energy>.4)note('iKick',t,0,.5);
    if(energy>.25&&s%2===0)note('iShake',hum(),0,s%4===2?.17:.08,{pan:.4,var:0});if(s===4||s===12)note('iRim',hum(),0,.16+energy*.1,{pan:-.35});
    if([0,3,6,10,12].includes(s)&&!(s===12&&bar%2))note('iBass',t,c[0]+(s===10?7:s===6&&bar%2?10:0),.4,{dur:d*2.2});
    if(energy>.5&&bar%4>1&&[0,3,7,10].includes(s))note('iPluck',hum(),c[1+(s%3)]+12,.17,{pan:.15,send:1});if(bar%8===7&&s===8)note('iAnvil',t,-5,.1,{pan:-.5,send:1});return}
  const c=S.chords[(bar>>1)%4],arp=[0,1,2,3,2,1,3,2][(n>>1)%8];                                       // chase
  if(s%4===0)note('iKick',t,0,s===0?.5:.4);if(s%2===0)note('iBass',t,c[0]+(s===14?12:0),s%4===2?.4:.24,{dur:d*1.7});
  if(s%4===2)note('iShake',hum(),0,.2,{pan:.3,var:1});else if(energy>.5)note('iShake',hum(),0,.08,{pan:.3});if(s===4||s===12)note('iRim',t,0,.22,{pan:-.2,send:1});
  if(s===0&&bar%2===0){pad(t,c[1],.09,d*30,.35);pad(t,c[2]-12,.09,d*30,-.35)}
  if(bar%8<6&&(n&1)===0)note('iPluck',hum(),c[arp]+(bar%4>1?12:0),.12+.09*energy+(s%8?0:.05),{pan:arp*.25-.35,send:s%4===2?1:0});
  if(bar%8>3&&(s===0||s===6||s===11&&R()<.6))note('iTine',hum(),walk(L)+(R()<.2?12:0),.17,{pan:-.2,send:1});if(bar%8===7&&s>11)note('iDrum',t,0,.2+(s-12)*.07,{var:1})}

export function setVolume(v){vol=cl(v);if(C)master.gain.setTargetAtTime(vol*vol,C.currentTime,.03)}
export function sleepAudio(h){asleep=!!h;if(!C||!C.suspend||!C.resume)return;(h?C.suspend():C.resume()).catch(()=>{})}
export const SFX_NAMES=Object.keys(DEF).filter(n=>n[0]!=='_'&&!/^i[A-Z]/.test(n));
export const _test={build,DEF,schedule,SR,use(c){C=c;bank=new Map();loops={};voices=0},voices:()=>voices+mv};
