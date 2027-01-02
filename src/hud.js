// Menus and in-play display for Copperline. Markup and CSS live in index.html.
//
//   const store=createStore()                 get(k,default), set(k,v); works even when localStorage is blocked
//   const hud=createHud(store,actions) actions={start(mode),resume(),menu(),restart(),setting(key,value)}, mode 'free'|'fight'|'chase'|'titan';
//                                           also used if present: pause() (touch pause button), ui(kind) (menu ticks: undefined|'ok'|'punch')
//   hud.screen('loading',{progress:0..1,text})
//   hud.screen('menu')  hud.screen('play')  hud.screen('pause')
//   hud.screen('results',{mode,win,title?,rows:[{label,value}],best?:{value:number,text,better:'high'|'low'}})   `best` is compared, saved and marked
//   hud.best(mode,value,text,better='high')   save a best without a results screen (free swing: top speed). true when it is a new best
//   hud.update(d)  every frame in play. Keys, all optional:
//     mode, speed (m/s), height (m), hp 0..100, combo, score, time (s), objective (text), wave, foes, droneHp 0..1
//     target {x,y,on,edge,dist}|null   screen px; when on is false the marker goes to the screen edge and points along `edge`
//                                      (radians, 0 = right, clockwise on screen); without `edge` it points from the centre to x,y
//     zip {x,y}|null    anchor {x,y,ok}|null    danger {x,y,t}|null (t = seconds until the blow lands, .55..0)
//     Ashgar (mode 'titan'): alert 0..5 (bells, 0 hides them), damage (crowns), combo (streak), carry (bool; Grab turns into Throw),
//       cross {hot,heat,over}|null  crosshair in the middle: hot = something under it can be hit, heat 0..1 of the eye beams (`heat` at top level works too),
//                                   over = beams locked until they cool (default: heat at .97 or more). `score` and `time` are not shown in this mode
//       lock {x,y,r,kind:'person'|'car'|'foe',hp:0..1|undefined,k:0..1}|null   auto-aim marker: px, r half-size of the target, k closes and fades it in
//   hud.toast(text,small)   big line and optional small line under it
//   hud.hint(padText,touchText)   '{RT}' '{A}' '{L}' (left stick)... become glyphs, and keys on a keyboard; in touchText '{Swing}' is a button name. hint() hides it
//   hud.flash('hurt'|'perfect')
// Settings (saved in store, then actions.setting(key,value)): camSpeed .4..2 (1), padSpeed .4..2.5 (1), padDead .04...3 (.1), invertY false, volume 0..1 (.8), music true, gfx 'auto'|'low'|'medium'|'high', flow true, aim 0|1|2 (2), fly 'easy'|'heavy' ('easy')
import {ICONS} from './input.js';
export const DEFAULTS={padSpeed:1,padDead:.1,camSpeed:1,invertY:false,volume:.8,music:true,gfx:'auto',flow:true,aim:2,fly:'easy',suit:'blue',cape:'ash'};

export function createStore(prefix='copperline.'){
  const mem=new Map();
  return{get(k,d){if(mem.has(k))return mem.get(k);let v=d;try{const s=localStorage.getItem(prefix+k);if(s!==null)v=JSON.parse(s)}catch(_){v=d}mem.set(k,v);return v},
    set(k,v){mem.set(k,v);try{localStorage.setItem(prefix+k,JSON.stringify(v))}catch(_){}}}}

// The heroes: id, name, what he is, his powers, his sign
export const HEROES=[
  ['calder','Calder','Rider of the copper cable',['Swing between towers','Run up walls','Fast fists and kicks'],'<path d="M4 5h40M33 5C35 22 27 34 11 39"/><circle cx="8" cy="41" r="4"/>'],
  ['ashgar','Ashgar','Fire under bronze skin',['Burning eye beams','Breath of ice','Tears machines apart'],'<circle cx="24" cy="24" r="9"/><path d="M24 3v7M24 38v7M3 24h7M38 24h7M9 9l5 5M34 34l5 5M39 9l-5 5M14 34l-5 5"/>'],
  ['jadrik','Jadrik','He makes things out of green light',['Flying fists, rockets, minigun','A jet, a giant, a great hand','Turrets, saw, cage and ship'],'<path d="M24 3l13 11-4 21-9 10-9-10-4-21zM11 14l13 6 13-6M24 20v25M24 20L15 35M24 20l9 15"/>']];
const OF={calder:['free','fight','chase'],ashgar:['titan','story','duel'],jadrik:['titan','story','duel']};
const MODES=[['free','Free swing','The whole city, no clock','Top speed'],['fight','Dock fights','Clear the gangs, wave by wave','Best score'],['chase','Drone chase','Bring down the runaway courier drone','Best time'],['titan','Free flight','The whole city is yours to break','Most damage'],['story','Story','Ten missions, one after the other','Finished'],['duel','Super villains','Eight foes, harder every round','Reached']];
const KEYNAME={RT:'Shift',LT:'Q',A:'Space',B:'C',X:'E',Y:'F',LB:'T',RB:'R',L:'WASD',R:'Mouse',L3:'Shift',R3:'V',Start:'Esc'};
const cl=(v,a=0,b=1)=>v<a?a:v>b?b:v;
const clock=t=>{const m=Math.floor(t/60),s=Math.floor(t%60);return m+':'+(s<10?'0':'')+s};

export function createHud(store,actions={}){
  const $=id=>document.getElementById(id),body=document.body,q=(e,s)=>e.querySelector(s),mk=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
  const act=(n,...a)=>actions[n]&&actions[n](...a),src=()=>body.dataset.source||'touch',set=k=>store.get(k,DEFAULTS[k]);
  let cur='loading',page='',from='menu',busy=false,mode='',who=store.get('hero','calder');if(!OF[who])who='calder';const last={};               // last focused item per page

  /* ---------- glyphs ---------- */
  function rich(el,text,pad){el.textContent='';for(const p of String(text).split(/(\{[^}]+\})/)){if(!p)continue;const m=/^\{(.+)\}$/.exec(p);
    if(!m){el.appendChild(document.createTextNode(p));continue}
    let n=m[1];if(!pad){el.appendChild(mk('span','gl t',n));continue}
    if(src()==='pad')n=PN[onPad(n)]||onPad(n);if(src()==='key')n=KEYNAME[n]||n;else if(n==='L')n='Left stick';else if(n==='R')n='Right stick';
    el.appendChild(mk('span','gl'+(/^[ABXY]$/.test(n)&&src()==='pad'?' r':''),n))}}

  /* ---------- pages ---------- */
  const PAGES=['heroes','menu','pause','results','settings','controls','loading'];
  function show(p){page=p;body.dataset.page=p;for(const n of PAGES)$(n).hidden=n!==p;if(p==='play'||p==='loading'){document.activeElement&&document.activeElement.blur();return}
    const it=items();if(p==='controls')(hero=who==='calder'?'calder':'ashgar',tab(inp()&&inp().pad.on||src()==='pad'?0:from==='pause'&&mode==='titan'?3:src()==='touch'?1:2));if(p==='menu'){dress();cable()}if(p==='heroes'){dress();last.heroes=it.find(e=>e._hero===who)}select(it.includes(last[p])?last[p]:p==='settings'?it[1]:it[0])}
  const items=()=>[...$(page).querySelectorAll('[data-nav]')].filter(e=>!e.hidden);
  function select(el){if(!el)return;for(const e of items())e.classList.toggle('sel',e===el);last[page]=el;el.focus({preventScroll:true});if(el._hero&&el._hero!==who)pick(el._hero)}
  function open(p){from=page==='heroes'||page==='menu'?page:cur;if(p==='buttons'){show('controls');tab(0);const c=$('cbody').querySelector('.ac');if(c)select(c)}else show(p)}
  function goBack(){if(wait&&page==='controls'){unwait();return true}if(page==='settings'||page==='controls'){show(from);return true}if(page==='pause'){act('resume');return true}if(page==='results'){act('menu');return true}if(page==='menu'){show('heroes');return true}return false}
  function move(d){const it=items(),c=it.includes(last[page])?last[page]:it[0];if(!it.length)return;
    if((d==='left'||d==='right')&&c._adj){c._adj(d==='left'?-1:1);act('ui');return}
    if(page==='settings'&&(d==='up'||d==='down')){select(it[(it.indexOf(c)+(d==='up'?-1:1)+it.length)%it.length]);act('ui');return}     // two columns, read one after the other
    const v=d==='up'||d==='down',in_=o=>o.left+(v?0:o.width/2),r=c.getBoundingClientRect(),cx=in_(r),cy=r.top+r.height/2,s=d==='up'||d==='left'?-1:1;let b=null,bs=1e9;
    for(const e of it){if(e===c)continue;const o=e.getBoundingClientRect(),dx=in_(o)-cx,dy=o.top+o.height/2-cy,al=(v?dy:dx)*s,off=Math.abs(v?dx:dy);if(al<8||!v&&off>al)continue;const k=al+off*.6;if(k<bs){bs=k;b=e}}
    if(!b&&v){const i=it.indexOf(c);b=s<0?it[it.length-1]:it[0];if(i<0)b=it[0]}                                 // wrap round
    if(b&&b!==c){select(b);act('ui')}}
  addEventListener('cl-nav',e=>{if(cur==='play'||cur==='loading'||busy)return;const d=e.detail;if(d==='ok'){const c=last[page];if(c){c._ok?c._ok():c.click()}}else if(d==='back')goBack();else move(d)});
  $('ui').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||busy)return;if(b.dataset.nav!==undefined)select(b);
    if(b.dataset.go){act('ui','ok');b.dataset.go==='back'?goBack():b.dataset.go==='heroes'||b.dataset.go==='menu'?show(b.dataset.go):open(b.dataset.go)}else if(b.dataset.do){act('ui','ok');act(b.dataset.do)}});
  $('pz').addEventListener('click',()=>{if(cur==='play')act('pause')});

  /* ---------- the heroes ---------- */
  const HC={};for(const[id,name,what,,sign]of HEROES){const b=mk('button','hc '+id);b.dataset.nav='';b._hero=id;b.innerHTML='<svg viewBox="0 0 48 48">'+sign+'</svg>';const n=mk('span','nm');n.append(mk('b','',name),mk('span','',what));b.append(n);let was_='';
    b.addEventListener('pointerdown',()=>{was_=who});b.addEventListener('click',()=>{if(was_&&was_!==id||who!==id){was_='';pick(id);return}was_='';act('ui','punch');setTimeout(()=>show('menu'),0)});$('hcs').append(b);HC[id]=b}
  function pick(id){who=id;store.set('hero',id);act('hero',id);dress()}
  function dress(){const H=HEROES.find(h=>h[0]===who);for(const k in HC)HC[k].classList.toggle('on',k===who);body.dataset.hero=who;q($('hi'),'b').textContent=H[1];q($('hi'),'ul').textContent='';for(const t of H[3])q($('hi'),'ul').append(mk('li','',t));q($('hi'),'button').textContent='Play as '+H[1];q($('menu'),'h1').textContent=H[1];for(const[m]of MODES)tk['$'+m].hidden=!OF[who].includes(m);bests()}
  const bk=m=>'best.'+(who==='jadrik'?'j.':'')+m;

  /* ---------- menu tickets ---------- */
  const tix=$('tix'),tk={};
  for(const [m,name,what,bl] of MODES){const b=mk('button','tk '+m);b.dataset.nav='';const n=mk('span','nm');n.append(mk('b','',name),mk('span','',what));const s=mk('span','st');s.append(mk('span','',bl),mk('b'));b.append(n,s,mk('i','hole'));tix.append(b);tk[m]=q(s,'b');tk['$'+m]=b;
    b.addEventListener('click',()=>{if(busy)return;busy=true;select(b);b.classList.add('punch');act('ui','punch');setTimeout(()=>{busy=false;b.classList.remove('punch');act('start',m)},230)})}
  function bests(){for(const [m] of MODES){const b=store.get(bk(m),null);tk[m].textContent=b?b.text:'None yet';tk[m].classList.toggle('long',!!b&&b.text.length>8)}}
  function best(mode,value,text,better='high'){const o=store.get(bk(mode),null);if(!Number.isFinite(value)||o&&(better==='low'?value>=o.value:value<=o.value))return false;store.set(bk(mode),{value,text:String(text)});bests();return true}
  dress();
  function cable(){const h=q($('menu'),'h1');const rg=document.createRange();rg.selectNodeContents(h);const r=rg.getBoundingClientRect(),w=innerWidth,y=r.top+r.height*.5,x=r.right+16;
    const d=`M${x} ${y}Q${x+(w-x)*.5} ${y+innerHeight*.2} ${w+4} ${y-r.height*.28}`;for(const p of $('menucable').children)p.setAttribute('d',d);$('menucable').setAttribute('viewBox',`0 0 ${w} ${innerHeight}`)}
  addEventListener('resize',()=>{if(page==='menu')cable();for(const k in was)if(k[0]==='@')delete was[k]});
  document.fonts&&document.fonts.ready.then(()=>{if(page==='menu')cable()});

  /* ---------- settings ---------- */
  const rows=[];
  function change(k,v){if(store.get(k,DEFAULTS[k])===v)return;store.set(k,v);act('setting',k,v);rows.forEach(r=>r())}
  function row(label,note){const r=mk('div','sr'),l=mk('div','lb',label),c=mk('div','ct');if(note)l.append(mk('small','',note));r.append(l,c);r.tabIndex=-1;r.dataset.nav='';r.addEventListener('pointerdown',()=>select(r));$('set').append(r);return[r,c]}
  function slider(k,label,a,b,step,fmt){const [r,c]=row(label),s=mk('div','sl'),i=mk('i'),u=mk('u'),v=mk('span','val');s.append(i,u);c.append(s,v);
    const paint=()=>{const f=(set(k)-a)/(b-a)*100;i.style.width=u.style.left=f+'%';v.textContent=fmt(set(k))};const put=x=>change(k,+cl(Math.round(x/step)*step,a,b).toFixed(3));
    let id=null;const at=e=>{const o=s.getBoundingClientRect();put(a+(b-a)*cl((e.clientX-o.left)/o.width))};
    s.addEventListener('pointerdown',e=>{id=e.pointerId;try{s.setPointerCapture(id)}catch(_){}at(e)});s.addEventListener('pointermove',e=>{if(e.pointerId===id)at(e)});const off=e=>{if(e.pointerId===id)id=null};s.addEventListener('pointerup',off);s.addEventListener('pointercancel',off);
    r._adj=d=>put(set(k)+d*step);r._ok=()=>{};rows.push(paint);paint()}
  function choice(k,label,opts,note){const [r,c]=row(label,note),g=mk('div','sg');c.append(g);const bs=opts.map(([v,t,col])=>{const b=mk('button',col?'sw':'',col?'':t);if(col){b.style.setProperty('--sw',col);b.setAttribute('aria-label',t)}b.tabIndex=-1;b.addEventListener('click',()=>{change(k,v);act('ui')});g.append(b);return b});
    const paint=()=>bs.forEach((b,i)=>b.classList.toggle('on',opts[i][0]===set(k)));const at=()=>opts.findIndex(o=>o[0]===set(k));
    r._adj=d=>change(k,opts[cl(at()+d,0,opts.length-1)][0]);r._ok=()=>{change(k,opts[(at()+1)%opts.length][0]);act('ui')};rows.push(paint);paint()}
  const onoff=[[false,'Off'],[true,'On']];
  slider('camSpeed','Touch camera speed',.4,2,.1,v=>v.toFixed(1)+'x');
  slider('padSpeed','Right stick speed',.4,2.5,.1,v=>v.toFixed(1)+'x');
  slider('padDead','Right stick dead zone',.04,.3,.02,v=>Math.round(v*100)+'%');
  choice('invertY','Invert up and down',onoff);
  slider('volume','Volume',0,1,.05,v=>Math.round(v*100)+'%');
  choice('music','Music',onoff);
  choice('gfx','Graphics',[['auto','Auto'],['low','Low'],['medium','Medium'],['high','High']]);
  choice('aim','Auto-aim',[[0,'Off'],[1,'Light'],[2,'Strong']],'For Ashgar and Jadrik');
  choice('fly','Flight',[['easy','Easy'],['heavy','Heavy']],'Heavy keeps its momentum');
  choice('suit','Ashgar\'s suit',[['blue','Blue','#1f4f9c'],['coal','Coal','#33343b'],['wine','Wine','#8a2334'],['moss','Moss','#2c7a4c'],['violet','Violet','#6a45b4'],['bone','Bone','#d9ccb4'],['copper','Copper','#c07a3e']]);
  choice('cape','Ashgar\'s cape',[['ash','Ash','#5a6478'],['coal','Coal','#26262c'],['bone','Bone','#dccfb8'],['moss','Moss','#356a48'],['violet','Violet','#58408e'],['copper','Copper','#b0713a']]);
  choice('flow','Swing style',[[true,'Flowing'],[false,'Simulation']],'Simulation is harder');

  /* ---------- controls page ---------- */
  // The controller page: the pad as it is being used right now, and next to it what each button does. Press an action, then press the button it should be on.
  const PADSVG=(()=>{const f=(x,y,c)=>`<g data-b="${c}"><circle class="bd" cx="${x}" cy="${y}" r="12"/><text x="${x}" y="${y+5}" text-anchor="middle" style="font-size:15px">${c}</text></g>`;
    return `<svg class="padlive" viewBox="272 18 316 246" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><path class="bd2" data-b="LT" d="M334 56C336 40 346 36 366 38L374 54Z"/><path class="bd2" data-b="RT" d="M526 56C524 40 514 36 494 38L486 54Z"/><path class="bd2" data-b="LB" d="M328 78C334 64 350 60 392 64V72Z"/><path class="bd2" data-b="RB" d="M532 78C526 64 510 60 468 64V72Z"/><path class="bd" d="M330 88C346 76 380 74 398 80H462C480 74 514 76 530 88C556 112 578 196 574 236C572 262 546 266 530 246C516 228 506 214 490 212H370C354 214 344 228 330 246C314 266 288 262 286 236C282 196 304 112 330 88Z" style="fill:#3a2621"/>
      <circle class="bd" cx="352" cy="128" r="22"/><circle class="bd kn" data-b="L3" cx="352" cy="128" r="12"/><circle class="bd" cx="468" cy="186" r="22"/><circle class="bd kn" data-b="R3" cx="468" cy="186" r="12"/>
      <path class="bd2" data-b="U" d="M386 178v-10h12v10z"/><path class="bd2" data-b="D" d="M386 192v10h12v-10z"/><path class="bd2" data-b="L" d="M385 179h-10v12h10z"/><path class="bd2" data-b="R" d="M399 179h10v12h-10z"/><rect class="bd2" x="404" y="122" width="13" height="8" rx="4"/><rect class="bd2" data-b="ST" x="441" y="122" width="13" height="8" rx="4"/>
      ${f(508,102,'Y')}${f(534,128,'B')}${f(508,154,'A')}${f(482,128,'X')}</svg>`})();
  const DOES={ashgar:[['jump','Fly up'],['swing','Boost'],['attack','Punch'],['heavy','Slam, clap'],['zip','Eye beams'],['trick','Freeze'],['dodge','Guard'],['reel','Grab, throw'],['sprintT','Fly down'],['reset','Level the view']],
    calder:[['swing','Swing, run'],['jump','Jump'],['attack','Attack'],['heavy','Heavy blow'],['dodge','Dodge, dive'],['zip','Zip'],['reel','Reel in'],['trick','Air tricks'],['sprintT','Run on, off'],['reset','Reset camera']]};
  const SEM={RT:'swing',LT:'zip',A:'jump',B:'dodge',X:'attack',Y:'heavy',LB:'trick',RB:'reel',L3:'sprintT',R3:'reset'},PN={L3:'L stick press',R3:'R stick press'},inp=()=>act('input'),onPad=(n,h)=>{const I=inp();return I&&SEM[n]?I.bind[h||(mode==='titan'?'ashgar':'calder')][SEM[n]]:n};
  let hero='ashgar',raf=0,wait=null,unwait=()=>{};
  function padPage(c){const I=inp();wait=null;c.innerHTML='<div class="pp"><div class="pl">'+PADSVG+'<p class="now"></p><p class="tech"></p></div><div class="pr"><div class="hs"></div><div class="as"></div><div class="fs"></div></div></div>';const now=q(c,'.now'),tech=q(c,'.tech'),as=q(c,'.as'),hs=q(c,'.hs'),fs=q(c,'.fs');
    const btn=(host,t,f,cls='')=>{const b=mk('button','bt '+cls,t);b.dataset.nav='';b.addEventListener('click',()=>{act('ui');f(b)});host.append(b);return b};
    const stop=()=>{wait=null},name=k=>PN[k]||k,did=k=>{const B=I.bind[hero],a=Object.keys(B).find(a=>B[a]===k);return[a,(DOES[hero].find(d=>d[0]===a)||[0,'Nothing'])[1]]};let cells=[];
    // first the buttons, each with its action; pressing one shows all actions to choose from
    function draw(to){hs.textContent='';as.textContent='';cells=[];
      if(wait){const k=wait,cur=did(k)[0];hs.append(mk('p','ask',name(k)+' should do:'));btn(hs,'Cancel',()=>{stop();draw(k)});let c0=null;
        for(const[a,n]of DOES[hero]){const b=btn(as,'',()=>{I.rebind(hero,a,k);stop();draw(k)},a===cur?'cur':'');b.append(mk('span','',n));if(a===cur)c0=b}select(c0||as.children[0]);return}
      for(const[h,n]of[['ashgar','Ashgar, Jadrik'],['calder','Calder']]){const b=btn(hs,n,()=>{hero=h;draw()},h===hero?'on':'');if(h===hero&&!to)to=b}
      for(const k of['A','B','X','Y','LB','RB','LT','RT','L3','R3']){const b=btn(as,'',()=>{wait=k;draw()},'ac');b.append(mk('span','gl'+(/^[ABXY]$/.test(k)?' r':''),name(k)),mk('span','',did(k)[1]));cells.push([k,b]);if(to===k)to=b}
      if(to&&to.nodeType&&!first)select(to)}
    let first=true;unwait=()=>{const k=wait;stop();draw(k)};
    btn(fs,'Fix right stick',()=>{stop();act('padsetup',true)},'key');btn(fs,'Set up all',()=>{stop();act('padsetup')});btn(fs,'Standard buttons',()=>{stop();I.resetBind(hero);draw()});
    if(I)draw();first=false;const parts=[...c.querySelectorAll('[data-b]')],kn=[...c.querySelectorAll('.kn')];let seen=false,tt=0;
    cancelAnimationFrame(raf);const loop=t=>{if(!now.isConnected||page!=='controls'){stop();return}raf=requestAnimationFrame(loop);if(!I)return;const L=I.live;for(const e of parts)e.classList.toggle('lit',!!L.b[e.dataset.b]);for(const[k,b]of cells)b.classList.toggle('lit',!!L.b[k]);
      kn[0].style.transform=`translate(${(cl(L.lx,-1,1)*11).toFixed(1)}px,${(cl(L.ly,-1,1)*11).toFixed(1)}px)`;kn[1].style.transform=`translate(${(cl(L.rx,-1,1)*11).toFixed(1)}px,${(cl(L.ry,-1,1)*11).toFixed(1)}px)`;if(Math.hypot(L.rx,L.ry)>.5)seen=true;
      if(t-tt>300){tt=t;const n=I.pad.on?I.pad.name:'No controller connected';now.textContent=!I.pad.on?n:seen?'Right stick works':'Move the right stick. If the picture does not follow, use Fix right stick.';let s='';try{s=I.native&&I.native.info?I.native.info():''}catch(_){}tech.textContent=[I.pad.on?n:'',s,I.why?'last pause: '+I.why:''].filter(Boolean).join(' | ')}};raf=requestAnimationFrame(loop)}
  addEventListener('cl-padset',()=>{if(page==='controls'&&!tabI)tab(0)});
  const TOUCH=[['swing','Swing','Hold. Slide on it to look round'],['jump','Jump','In a swing: let go and leap'],['zip','Zip','Fly to the marked point'],['reel','Reel','Hold to shorten the cable'],['dive','Dive','Hold to fall faster'],['trick','Trick','Hold in the air'],['attack','Attack','Tap again for a combo'],['heavy','Heavy','Slow, breaks a guard'],['dodge','Dodge','Tap when the ring closes'],['run','Run','Hold on roofs and streets']];
  const KEYSL=[['W A S D','Move'],['Mouse','Camera'],['Shift, left mouse','Hold to swing, or to run'],['Space','Jump, let go of the cable'],['Q','Zip to the marked point'],['R','Reel in the cable'],['C','Dodge, hold to dive'],['T','Hold for air tricks'],['E','Attack'],['F','Heavy blow'],['V','Reset the camera'],['Esc','Pause']];
  const ASH=[['boost','Boost','Hold to fly fast','RT','Shift'],['beams','Beams','Hold on: they grow and cut houses','LT','Q'],['fly','Fly','Take off, hold to climb','A','Space'],['guard','Guard','Hold to block attacks','B','C'],['down','Down','Hold to sink and land','L3','C'],['punch','Punch','Walls, cars and machines','X','E'],['slam','Slam','In the air: crash down','Y','F'],['clap','Clap','On the ground: thunder clap','Y','F'],['freeze','Freeze','Hold to breathe frost','LB','T'],['grab','Grab','Lift cars and people, tear tanks','RB','R']];
  const JAD=[['jet','Jet','Hold: a jet closes round you','RT','Shift'],['minigun','Minigun','Hold to fire','LT','Q'],['punch','Fist','Flies out. The 4th is a hammer','X','E'],['rockets','Rockets','Three that follow the target','Y','F'],['hand','Grab','Lift. Then throw, or Fist','RB','R'],['guard','Shield','Hold. It bursts when you let go','B','C'],['forge','Make','Tap, then pick one of these:','LB','T'],['turret','Turret','A gun that stays and shoots','X','E'],['giant','Giant','A guardian fights beside you','Y','F'],['saw','Saw','Cuts a whole house in two','LT','Q'],['cage','Cage','Holds a villain, crushes a tank','RB','R'],['ship','Ship','Rams everything ahead','B','C']];
  const tabs=['Controller','Touch','Keyboard','Flying'].map((t,i)=>{const b=mk('button','',t);b.tabIndex=-1;b.addEventListener('click',()=>{tab(i);act('ui')});$('tabs').append(b);return b});let tabI=0;
  $('tabs').tabIndex=-1;$('tabs').dataset.nav='';$('tabs')._adj=d=>tab(cl(tabI+d,0,3));$('tabs')._ok=()=>tab((tabI+1)%4);
  function tab(i){tabI=i;tabs.forEach((b,j)=>b.classList.toggle('on',i===j));const c=$('cbody');if(!i){padPage(c);return}
    if(i===3){c.innerHTML='<div class="keys ash">'+(who==='jadrik'?JAD:ASH).map(t=>[...t.slice(0,3),onPad(t[3],'ashgar'),t[4]]).map(t=>`<p><span>${ICONS[t[0]]}<b style="font-weight:600;margin-left:6px">${t[1]}</b></span><span>${t[2]}</span><span><i class="gl${t[3].length<2?' r':''}" style="font-style:normal">${t[3]}</i><i class="gl key" style="font-style:normal">${t[4]}</i></span></p>`).join('')+'<p><span>Sticks</span><span>Left stick or D-pad flies, right stick is the camera</span><span></span></p><div class="foot">Tap Boost twice to keep flying fast, press it again to stop.</div><div class="foot">Auto-aim locks on to the person, car or enemy nearest the crosshair. Change it in Settings.</div></div>';return}
    c.innerHTML='<div class="keys">'+(i===1?TOUCH.map(t=>`<p><span>${ICONS[t[0]]}<b style="font-weight:600;margin-left:8px">${t[1]}</b></span><span>${t[2]}</span></p>`):KEYSL.map(t=>`<p><span>${t[0]}</span><span>${t[1]}</span></p>`)).join('')+'</div>'}

  /* ---------- in play: everything below writes to the DOM only when a value really changed ---------- */
  const was={},E={hp:$('hp'),hpI:q($('hp'),'i'),obj:$('obj'),wv:$('wv'),dr:$('dr'),drI:q($('dr'),'i'),drA:q($('dr'),'u'),drS:q($('dr'),'span'),drR:q($('dr'),'em'),sc:$('sc'),cb:$('cb'),cbN:q($('cb'),'b'),cbS:q($('cb'),'span'),sag:q($('sp'),'path'),sp:$('sp').querySelectorAll('b'),an:$('an'),zp:$('zp'),zpL:q($('zp'),'span'),tg:$('tg'),tgA:q($('tg'),'svg'),tgD:q($('tg'),'span'),al:$('al'),dm:$('dm'),dmN:q($('dm'),'b'),lk:$('lk'),lkC:[...$('lk').querySelectorAll('.c')],lkH:q($('lk'),'.h'),lkB:q($('lk'),'.h .b'),lkF:q($('lk'),'.h .f'),cr:$('cr'),crF:q($('cr'),'.fg'),crH:q($('cr'),'.hr'),crP:q($('cr'),'p'),hud:$('hud'),dg:$('dg'),dgO:q($('dg'),'.out'),dgL:q($('dg'),'.plate')};
  const ch=(k,v)=>was[k]!==v&&((was[k]=v),true),vis=(k,e,on)=>{if(ch('v'+k,on))e.toggleAttribute('hidden',!on)};
  function put(k,e,x,y){x=Math.round(x*2)/2;y=Math.round(y*2)/2;if(was['x'+k]!==x||was['y'+k]!==y){was['x'+k]=x;was['y'+k]=y;e.style.transform='translate('+x+'px,'+y+'px)'}}
  const bump=e=>{if(e.animate)e.animate([{transform:'scale(1.22)'},{transform:'scale(1)'}],{duration:170,easing:'ease-out'})};
  function glyphs(){const s=src();E.zpL.textContent='';if(s!=='touch'){const g=mk('span');E.zpL.append(g);rich(g,'{LT}',true)}rich(E.dgL,mode==='titan'?'Get clear':s==='touch'?'Dodge':'{B}Dodge',s!=='touch');rich(E.crP,'{RB}Throw',true)}
  const BELL='<svg viewBox="0 0 22 24"><path d="M11 2.5v2M4 18c1.6-1.600 1.8-3.500 1.9-6.500C6 7.500 8 4.500 11 4.500s5 3 5.100 7c.1 3 .3 4.900 1.900 6.500zM9 20.5c.5 1.300 3.500 1.300 4 0"/></svg>';
  E.al.insertAdjacentHTML('beforeend',BELL.repeat(5));const bells=[...E.al.querySelectorAll('svg')];let dmShown=0;
  function titan(d,on){
    const al=on?cl(Math.round(d.alert||0),0,5):0;vis('al',E.al,al>0);if(ch('al',al)){const up=al>(was.alP||0);bells.forEach((b,i)=>{b.classList.toggle('lit',i<al);if(up&&i>=(was.alP||0)&&i<al)bump(b)});E.al.classList.toggle('max',al===5);was.alP=al}
    const dmOn=on&&d.damage!=null;vis('dm',E.dm,dmOn);if(dmOn){const t=Math.max(0,Math.round(d.damage||0));if(t<dmShown||t-dmShown<20)dmShown=t;else dmShown+=Math.ceil((t-dmShown)*.2);if(ch('dm',dmShown))E.dmN.textContent=dmShown.toLocaleString('en-US')}
    const c=on?d.cross:null;vis('cr',E.cr,!!c);if(c){const h=Math.round(cl(c.heat==null?d.heat||0:c.heat)*50)/50,ov=c.over==null?h>=.97:!!c.over;if(ch('ht',h)){E.crF.setAttribute('stroke-dasharray',(h*75).toFixed(1)+' 100');E.cr.classList.toggle('warm',h>.6)}
      vis('hr',E.crH,h>0);if(ch('ov',ov))E.cr.classList.toggle('over',ov);if(ch('hot',!!c.hot))E.cr.classList.toggle('hot',!!c.hot);vis('crP',E.crP,!!d.carry&&src()!=='touch')}
    if(ch('ca',on&&!!d.carry))window.dispatchEvent(new CustomEvent('cl-carry',{detail:was.ca}))}
  // Lock marker: four pieces of hot metal that close round the target. Tall and curved for people, low and square for cars, toothed tongs for enemies.
  const LK={person:[.6,1],car:[1,.62],foe:[.86,.86]},SX=[-1,1,-1,1],SY=[-1,-1,1,1];
  function lock(l){vis('lk',E.lk,!!l);if(!l)return;const kd=LK[l.kind]?l.kind:'foe';if(ch('lkk',kd))E.lk.setAttribute('class','mk '+kd);put('lk',E.lk,l.x,l.y);
    const k=Math.round(cl(l.k==null?1:l.k)*25)/25,r=Math.round(cl(l.r||20,13,150));if(ch('lko',k))E.lk.style.opacity=k;
    if(ch('lkr',r*100+k+kd)){const m=1+(1-k)*(1-k)*1.1,x=(r*LK[kd][0]+5)*m,y=(r*LK[kd][1]+5)*m,s=cl(r/30,.85,1.7);E.lkC.forEach((e,i)=>e.setAttribute('transform',`translate(${(SX[i]*x).toFixed(1)} ${(SY[i]*y).toFixed(1)}) scale(${SX[i]*-s} ${SY[i]*-s})`));
      const w=Math.round(cl(x*1.5,26,84));was.lkw=w;E.lkH.setAttribute('transform',`translate(${-w/2} ${(y+9).toFixed(1)})`);E.lkB.setAttribute('width',w+3);was.lkh=-1}
    const h=l.hp==null?-1:cl(l.hp);vis('lkh1',E.lkH,h>=0);if(h>=0&&ch('lkh',Math.round(h*50)))E.lkF.setAttribute('width',(was.lkw*h).toFixed(1));}
  function update(d){
    const T=d.mode==='titan';if(d.mode&&d.mode!==mode){mode=d.mode;glyphs()}if(ch('T',T)){E.hud.classList.toggle('titan',T);E.cbS.textContent=T?'streak':'hits'}titan(d,T);lock(d.lock||null);
    const hp=Math.round(cl(d.hp==null?100:d.hp,0,100));vis('hp',E.hp,d.mode!=='free'||hp<100);if(ch('hp',hp)){E.hpI.style.transform='scaleX('+hp/100+')';E.hp.classList.toggle('low',hp<=30)}
    const ob=d.objective||'';if(ch('ob',ob)){E.obj.hidden=!ob;E.obj.textContent=ob}
    const w=d.wave||0,f=d.foes==null?-1:d.foes;vis('wv',E.wv,w>0);if(w>0&&(ch('w',w)|ch('f',f))){E.wv.textContent='';E.wv.append(mk('b','','Wave '+w));if(f>=0)E.wv.append(mk('span','',f===0?'All down':f+' left'))}
    const dh=d.droneHp==null?-1:Math.round(cl(d.droneHp)*100);const bs=d.boss||null;vis('dr',E.dr,dh>=0||!!bs);if(ch('bn',bs?bs.name+(bs.froz?'!':''):'')){E.dr.classList.toggle('boss',!!bs);E.drS.textContent=bs?bs.name+(bs.froz?', '+(bs.word||'frozen'):''):'Drone'}if(bs){const q=Math.round(bs.hp*200);if(ch('dh',q))E.drI.style.transform='scaleX('+q/200+')';const m=Math.round(bs.arm*50);if(ch('ba',m)){E.drA.hidden=!m;E.drA.style.transform='scaleX('+m/50+')'}const rt=(typeof d.round==='string'?d.round:'Round '+d.round)+(bs.know||'');if(ch('rn',rt))E.drR.textContent=rt}else if(dh>=0&&ch('dh',dh))E.drI.style.transform='scaleX('+dh/100+')';
    const sc=T||d.score==null||d.mode==='free'&&!d.score?-1:Math.round(d.score),tm=T||d.time==null||d.mode==='free'?-1:Math.floor(d.time);vis('sc',E.sc,sc>=0||tm>=0);
    if(ch('sc',sc)|ch('tm',tm)){E.sc.textContent='';if(tm>=0){const e=mk('div');e.append(mk('span','','Time'),mk('b','',clock(tm)));E.sc.append(e)}if(sc>=0){const e=mk('div');e.append(mk('span','','Score'),mk('b','',sc.toLocaleString('en')));E.sc.append(e)}}
    const co=d.combo>1?d.combo|0:0;vis('cb',E.cb,co>0);if(co&&ch('co',co)){const up=co>(was.coP||0);was.coP=co;E.cbN.textContent=co;if(up)bump(E.cb)}else if(!co)was.coP=0,was.co=0;
    const kmh=Math.round((d.speed||0)*3.6);if(ch('sp',kmh))E.sp[0].textContent=kmh;const h=Math.max(0,Math.round(d.height||0));if(ch('h',h))E.sp[1].textContent=h;
    const g=Math.round((1-cl((d.speed||0)/(T?120:48)))*22);if(ch('g',g))E.sag.setAttribute('d','M14 9Q84 '+(9+g)+' 154 9');                    // the cable pulls tight as you speed up
    const a=d.anchor;vis('an',E.an,!!a);if(a){if(ch('ak',!!a.ok))E.an.classList.toggle('ok',!!a.ok);put('an',E.an,a.x,a.y)}
    const z=d.zip;vis('zp',E.zp,!!z);if(z)put('zp',E.zp,z.x,z.y);
    const t=d.target;vis('tg',E.tg,!!t);if(t)target(t);
    const k=d.danger;vis('dg',E.dg,!!k);if(k){put('dg',E.dg,k.x,k.y);const u=k.y>innerHeight-176;if(ch('du',u))E.dg.classList.toggle('up',u);const s=Math.round((1+cl((k.t||0)/.55)*.9)*50)/50;if(ch('ds',s))E.dgO.style.transform='scale('+s+')'}}
  function target(t){let x=t.x,y=t.y,r=0;const W=was['@W']||(was['@W']=innerWidth),H=was['@H']||(was['@H']=innerHeight);
    if(!t.on){let a=t.edge;if(typeof a!=='number')a=Math.atan2(y-H/2,x-W/2);const c=Math.cos(a),s=Math.sin(a),hw=W/2-64,up=H/2-96,dn=H/2-92,k=Math.min(hw/Math.max(1e-4,Math.abs(c)),(s<0?up:dn)/Math.max(1e-4,Math.abs(s)));x=W/2+c*k;y=H/2+s*k;r=Math.round(a*180/Math.PI/3)*3-90;
      if(src()==='touch'){if(mode==='titan'&&x>W-300)x=W-300;else if(x>W-330)y=Math.min(y,H-252);else if(x<190)y=Math.min(y,H-170)}}
    else{x=cl(x,40,W-40);y=cl(y,40,H-40)}
    put('tg',E.tg,x,y);if(ch('tr',r))E.tgA.style.transform=r?'rotate('+r+'deg)':'';const m=Math.round(t.dist||0);if(ch('td',m))E.tgD.textContent=m+' m'}

  let toastA=null,flashA=null;
  function toast(text,small){const e=$('ts');q(e,'b').textContent=text||'';q(e,'span').textContent=small||'';if(toastA)toastA.cancel();e.style.display=text?'block':'none';if(!text)return;const A=toastA=e.animate([{opacity:0},{opacity:1,offset:.06},{opacity:1,offset:.8},{opacity:0}],{duration:small?2600:1700});A.onfinish=()=>{if(toastA===A)e.style.display='none'}}
  let hp=['',''];function hint(p='',t=p){hp=[p,t];const e=$('ht'),tx=src()==='touch'?t:p;if(tx)rich(e,tx,src()!=='touch');e.classList.toggle('on',!!tx)}
  function flash(k){const e=$('fl');e.className=k;if(flashA)flashA.cancel();flashA=e.animate([{opacity:1},{opacity:0}],{duration:k==='hurt'?420:360,easing:'ease-out'})}

  function results(d={}){const s=$('results'),r=q(s,'.rt');q(s,'h2').textContent=d.title||(d.win===false?d.mode==='titan'?HEROES.find(h=>h[0]===who)[1]+' falls':'Not this time':d.mode==='chase'?'Drone down':d.mode==='fight'?'Docks cleared':d.mode==='titan'?'The city lies open':'Run complete');r.textContent='';
    for(const o of d.rows||[]){const e=mk('div');e.append(mk('span','',o.label),mk('b','',o.value));r.append(e)}
    if(d.best&&best(d.mode,d.best.value,d.best.text,d.best.better))r.append(mk('div','best','New best'));r.classList.toggle('many',r.children.length>4);{const b=s.querySelector('[data-do=first]');const fb=d.mode==='duel'||d.mode==='story';b.hidden=!fb;b.textContent=d.mode==='story'?'From mission 1':'From round 1';if(fb)b.setAttribute('data-nav','');else b.removeAttribute('data-nav')}r.hidden=!r.children.length}
  function screen(n,d){busy=false;if(d&&d.mode&&d.mode!==mode){mode=d.mode;glyphs()}const p=cur;cur=n;body.dataset.screen=n;
    if(n==='loading'){show('loading');const f=d&&d.progress||0;q($('loading'),'.fill').style.strokeDashoffset=1-cl(f);if(d&&d.text)$('ldt').textContent=d.text;return}
    if(n==='play'){show('play');if(p!=='pause'){toast('');hint()}return}
    if(n==='menu')bests();if(n==='results')results(d);last[n]=n==='menu'?last[n]:null;show(n)}
  addEventListener('cl-source',()=>{glyphs();hint(...hp)});
  // a strip at the top when a controller comes or goes
  const pn=mk('div','plate');pn.id='pn';pn.hidden=true;pn.innerHTML='<svg viewBox="0 0 48 32"><path d="M14 6h20c6 0 9 5 11 13 1.500 7-5 9.500-9 4l-3-4H15l-3 4c-4 5.500-10.500 3-9-4C5 11 8 6 14 6zM14 10v7M10.500 13.500h7M32 11.500v.1M36 15v.1M29 15v.1"/></svg><div><b></b><span></span></div>';body.append(pn);let pnT=0;
  function strip(t,s,btn,ms=4200){q(pn,'b').textContent=t;q(pn,'span').textContent=s||'';const o=pn.querySelector('button');if(o)o.remove();if(btn){const b=mk('button','btn',btn);b.addEventListener('click',()=>{pn.hidden=true;act('padsetup')});pn.append(b)}pn.hidden=false;pn.animate&&pn.animate([{transform:'translate(-50%,-120%)'},{transform:'translate(-50%,0)'}],{duration:260,easing:'cubic-bezier(.2,.9,.3,1)'});clearTimeout(pnT);pnT=setTimeout(()=>{pn.hidden=true},ms)}
  addEventListener('cl-pad',e=>{const d=e.detail;act('ui');if(d.kind==='touch')strip('Controller is acting as a touch screen',d.by===2?'Another app or game mode does this. Set it up here instead.':'Set it up once and it works.','Set up',30000);else if(d.kind==='other')strip(d.name,'Connected, but not as a game controller.','Set up',12000);else if(d.on)strip('Controller connected',d.name);else strip('Controller disconnected','Touch controls are back')});
  glyphs();
  return{who:()=>who,strip,screen,update,toast,hint,flash,best,back:goBack,get current(){return cur}}}
