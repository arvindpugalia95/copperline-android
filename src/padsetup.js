// Set-up screen for controllers with a layout of their own. The player moves each stick and presses each button once; whatever arrives
// (a key, an axis, or a touch made by a pad that plays touch screen) is remembered. readRaw and evalMap turn it into the standard layout.
const COPY=[
  ['lx','Push the left stick to the right','stick'],['ly','Push the left stick up','stick'],['rx','Push the right stick to the right','stick'],['ry','Push the right stick up','stick'],
  [0,'Press A','btn'],[1,'Press B','btn'],[2,'Press X','btn'],[3,'Press Y','btn'],[4,'Press LB, the small left shoulder button','btn'],[5,'Press RB, the small right shoulder button','btn'],
  [6,'Press LT, the left trigger','trig'],[7,'Press RT, the right trigger','trig'],[9,'Press Start, the menu button','btn'],[13,'Press down on the D-pad','btn'],[12,'Press up on the D-pad','btn']];
/** {k:Set of key codes, a:{axis:value}, t:[{x,y,sx,sy}]} */
export function readRaw(nat){let s;try{s=nat.raw()}catch(_){return null}if(!s)return null;const q=s.split(';'),R={k:new Set(),a:{},t:[]};
  for(const c of q[0].slice(1).split(','))if(c)R.k.add(+c);for(const c of(q[1]||'a').slice(1).split(','))if(c){const[i,v]=c.split(':');R.a[i]=v/1e4}
  for(const c of(q[2]||'t').slice(1).split(','))if(c){const v=c.split(':');R.t.push({id:v[0],x:v[1]/1e4,y:v[2]/1e4,sx:v[3]/1e4,sy:v[4]/1e4})}return R}
const near=(t,b,r)=>Math.hypot(t.sx-b.x,(t.sy-b.y)*.45)<r;
function amount(b,R,used){if(!b)return 0;if(b.k!==undefined)return R.k.has(b.k)?1:0;if(b.a!==undefined){const v=R.a[b.a];return v===undefined?0:Math.max(-1,Math.min(1,(v-b.r)*b.s/b.m))}
  if(b.t){for(const t of R.t)if(!used.has(t.id)&&near(t,b.t,.045))return 1}return 0}
export function evalMap(M,R,NG){const used=new Set(),ax=NG.axes,st=[[M.lx,M.ly,0],[M.rx,M.ry,2]];
  for(const[X,Y,i]of st){if(!X&&!Y)continue;if(X&&X.ts){ax[i]=ax[i+1]=0;for(const t of R.t)if(near(t,X.ts,.11)){used.add(t.id);const r=X.ts.r;ax[i]=Math.max(-1,Math.min(1,(t.x-t.sx)/r));ax[i+1]=Math.max(-1,Math.min(1,(t.y-t.sy)*(innerHeight/innerWidth)/r))}}
    else{const k=i?'r':'l';ax[i]=amount(X,R,used)-amount(M[k+'xn'],R,used);ax[i+1]=-amount(Y,R,used)+amount(M[k+'yn'],R,used)}}
  if(!M.whole)return true;
  for(let i=0;i<17;i++)NG.buttons[i]=0;for(const[id]of COPY)if(typeof id==='number')NG.buttons[id]=Math.max(0,amount(M[id],R,used));
  // the D-pad nearly always comes in one of two ways
  const hx=R.a[15]||0,hy=R.a[16]||0,B=NG.buttons;if(hy<-.5||R.k.has(19))B[12]=1;if(hy>.5||R.k.has(20))B[13]=1;if(hx<-.5||R.k.has(21))B[14]=1;if(hx>.5||R.k.has(22))B[15]=1;return true}
const COPY_R=[['rx','Push the right stick to the right','stick'],['ry','Push the right stick up','stick']],NEG={rx:['rxn','Push the right stick to the left','stick'],ry:['ryn','Push the right stick down','stick'],lx:['lxn','Push the left stick to the left','stick'],ly:['lyn','Push the left stick down','stick']};
const same=(a,b)=>!!a&&!!b&&(a.k!==undefined&&a.k===b.k||a.a!==undefined&&a.a===b.a&&(a.s===b.s||a.st||b.st)||a.t&&b.t&&Math.hypot(a.t.x-b.t.x,(a.t.y-b.t.y)*.45)<.04);
/** what changed since the pad was at rest */
export function sense(R,rest,kind,skip){let best=null,bv=0;for(const i in R.a){const r=rest.a[i]||0,d=R.a[i]-r;if(Math.abs(d)>.55&&Math.abs(d)>bv){const b={a:+i,s:Math.sign(d),r,m:Math.max(.6,Math.abs(d)>1.2?2:1)};if(!skip.some(q=>same(q,b))){best=b;bv=Math.abs(d)}}}
  if(best&&kind!=='btn')return best;
  if(kind==='stick'){for(const k of R.k)if(!rest.k.has(k)){const b={k};if(!skip.some(q=>same(q,b)))return b}for(const t of R.t){const d=Math.hypot(t.x-t.sx,(t.y-t.sy)*innerHeight/innerWidth);if(d>.02)return{ts:{x:t.sx,y:t.sy,r:Math.max(.03,d)},id:t.id}}return best}
  for(const k of R.k)if(!rest.k.has(k)){const b={k};if(!skip.some(q=>same(q,b)))return b}
  for(const t of R.t){const b={t:{x:t.sx,y:t.sy}};if(!skip.some(q=>same(q,b)))return b}return best}

export function openSetup(input,done,right){const STEPS=(right?COPY_R:COPY).slice();const nat=input.native,el=document.createElement('div');el.id='pw';document.body.append(el);const mk=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x)e.textContent=x;return e};
  const end=()=>{clearInterval(timer);if(nat&&nat.playing)nat.playing(false);input.quiet(false);if(nat&&nat.capture)nat.capture(!!(input.map&&input.map.touch),!!input.map);el.remove();done&&done()};let timer=0;
  const frame=(h,p,btns,n=-1)=>{el.textContent='';el.append(mk('h3','',h),mk('p','',p));if(n>=0){const d=mk('div','dots');STEPS.forEach((_,i)=>{const e=mk('i');if(i<n)e.className='on';d.append(e)});el.append(d)}const r=mk('div','row');for(const[t,f]of btns){const b=mk('button','btn',t);b.addEventListener('click',f);r.append(b)}el.append(r)};
  if(!nat||!nat.raw){frame('Set up controller','This works in the Android app only.',[['Close',end]]);return}
  input.quiet(true);nat.capture(true,true);nat.playing&&nat.playing(true);let mx=0;let step=0,M={name:input.pad.name,whole:!right},rest=null,calm=0,got=null,gotT=0,ts=null;const skip=[];
  const show=()=>{calm=0;mx=0;rest=null;got=null;ts=null;if(step>=STEPS.length){const n=Object.keys(M).filter(k=>M[k]&&!/^(name|whole|touch)$/.test(k)).length+(M.lx&&M.lx.ts?1:0)+(M.rx&&M.rx.ts?1:0);clearInterval(timer);if(!n){frame('Nothing arrived','The phone sends nothing from this controller to the game. Switch the controller to its Android or Xbox mode, connect it again, then try once more.',[['Try again',()=>{step=0;M={name:input.pad.name,whole:!right};skip.length=0;timer=setInterval(tick,16);show()}],['Close',end]]);return}
      if(M.whole||right)M.touch=Object.values(M).some(b=>b&&(b.t||b.ts));input.setMap(M);console.info('padmap '+JSON.stringify(M));frame(right?'Right stick ready':'Controller ready',right?'Move it in the game to look round.':n+' of '+STEPS.length+' controls are set.',[['Done',end]]);let p=nat.raw();const w=setInterval(()=>{if(!el.isConnected)return clearInterval(w);const R=readRaw(nat);if(!right&&R&&amount(M[0],R,new Set())>.5){clearInterval(w);end()}},50);return}
    frame(STEPS[step][1],'Then let go. Use your finger on the buttons below if you need to.',[['Skip',()=>{step++;show()}],['Use standard layout',()=>{input.setMap(null);end()}],['Cancel',end]],step)};
  function tick(){const R=readRaw(nat);if(!R)return;const[id,,kind]=STEPS[step]||[];if(id===undefined)return;
    {let q='';try{q=nat.read()}catch(_){}q=q?q.split(','):[];mx+=Math.abs(+q[7]||0)+Math.abs(+q[8]||0);if(/^r/.test(id)&&mx>600){if(right){clearInterval(timer);input.setMap(null);frame('Right stick ready','It moves like a mouse, and the game now uses that for the camera.',[['Done',end]]);return}step=STEPS.findIndex(c=>typeof c[0]==='number');show();return}}
    if(!rest){const busy=R.k.size||R.t.length||got&&got.a!==undefined&&Math.abs((R.a[got.a]||0)-got.r)>.25;const t=performance.now();if(busy||!calm)calm=t;if(!busy&&t-calm>200){rest=R;got=null}return}
    if(!got){got=sense(R,rest,kind,skip);gotT=performance.now();return}
    const el_=performance.now()-gotT,c=sense(R,rest,kind,skip);if(c){if(c.ts){if(!got.ts||c.ts.r>got.ts.r)got=c}else if(kind==='trig'&&c.a!==undefined)got=c;else if(c.a!==undefined&&got.a===c.a&&c.m>got.m)got=c}
    if(el_<(got.ts||kind==='trig'||got.a!==undefined?320:120)&&!(el_>50&&!c))return;delete got.id;
    if(got.ts){const k=id==='lx'||id==='ly'?['lx','ly']:['rx','ry'];M[k[0]]=got;M[k[1]]=null;if(id==='lx'||id==='rx')step++}else{M[id]=got;if(kind==='stick')got.st=true;if(got.k!==undefined&&NEG[id])STEPS.splice(step+1,0,NEG[id])}skip.push(got);const g=got;step++;show();got=g}
  timer=setInterval(tick,16);show()}
