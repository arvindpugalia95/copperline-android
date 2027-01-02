// Input for Copperline: Xbox-style pad, touch, keyboard + mouse, merged into one object.
//
//   const input=createInput(canvas,store)
//   const I=input.poll(dt)         call EVERY frame, in menus too (menu focus with the pad is driven from here). Always the same object:
//     mx,my        move stick, -1..1, my +1 = forward
//     lx,ly        camera change THIS frame in radians. lx + = look right, ly + = look up (invert Y already applied).
//                  With forward=(sin a,0,cos a) looking right means yaw -= lx.
//     swing        RT / big button / Shift / left mouse, held.  sprint = L3 toggle OR swing held (use it on the ground)
//     jump,jumpP,jumpR  zipP  attackP  heavyP  dodgeP  dive(B held)  trick(LB held)  reel(RB held)  resetP(R3)  pauseP(Start, Esc, pad unplugged)
//     zip (LT held)  reelP (RB pressed)
//     Ashgar uses the same fields: swing boost, zip eye beams, jump rise, dive sink, attackP punch, heavyP slam or clap, trick freezing breath, reelP grab or throw
//     lookActive   the player is turning the camera now (stays true .1 s after the last movement); lookMag 0..1 how hard
//     In the two titan contexts a double tap on boost (any device) keeps `swing` true until boost is pressed again: boostLock is then true
//     sink         fly down: the button for sprintT, held, in Ashgar's mode (pad only)
//     source       'pad' | 'touch' | 'key'  (also document.body.dataset.source, and a window event 'cl-source')
//   input.context('air'|'ground'|'fight'|'titanAir'|'titanGround')   which touch buttons show; cheap, may be called every frame
//   input.rumble(strong 0..1, weak 0..1, ms)
//   input.releaseAll()             drop everything; what is still held on the pad counts again only after it was let go
//   input.back()                   for the Android back key: pause in play, "back" in menus
//
// Whether a menu is open is read from document.body.dataset.screen, which hud.js sets. In menus every game field is 0/false and
// the pad / arrow keys send window events 'cl-nav' (detail 'up','down','left','right','ok','back') that hud.js listens to.
import {readRaw,evalMap} from './padsetup.js';
const cl=(v,a=0,b=1)=>v<a?a:v>b?b:v;
const ACTS=['swing','jump','zip','attack','heavy','dodge','trick','reel','sprintT','reset','pause'];
const KEYS={ShiftLeft:'swing',ShiftRight:'swing',Space:'jump',KeyQ:'zip',KeyE:'attack',KeyF:'heavy',KeyC:'dodge',KeyT:'trick',KeyR:'reel',KeyV:'reset',Escape:'pause'};
const NAVK={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',KeyW:'up',KeyS:'down',KeyA:'left',KeyD:'right',Enter:'ok',NumpadEnter:'ok',Space:'ok',Escape:'back',Backspace:'back'};
const svg=p=>`<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
export const ICONS={
  swing:svg('<path d="M5 3h14M12 3c.4 6.5-1 10.5-4.6 13.6"/><circle cx="6" cy="18.5" r="2.5"/>'),
  run:svg('<path d="M4 5l7 7-7 7M12.5 5l7 7-7 7"/>'),
  jump:svg('<path d="M12 17V4M6.5 9.500L12 4l5.5 5.500M5 21h14"/>'),
  zip:svg('<path d="M3.5 20.500L13.5 10.500M7.5 10.500h6v6"/><circle cx="18.5" cy="5.5" r="2.7"/>'),
  reel:svg('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.4"/><path d="M12 4h9"/>'),
  dodge:svg('<path d="M20 18c0-7-4-10-14-10M10.5 3.500L6 8l4.5 4.5"/>'),
  dive:svg('<path d="M12 3v16M6 13l6 6 6-6M5 4v4M19 4v4"/>'),
  trick:svg('<path d="M19.5 12a7.5 7.5 0 1 1-2.6-5.700M17.6 2v4.700h-4.7"/>'),
  attack:svg('<path d="M12 2.500v5M12 16.500v5M2.5 12h5M16.5 12h5M5.5 5.500L8.8 8.800M15.2 15.200l3.3 3.300M18.5 5.500l-3.3 3.300M8.8 15.200l-3.3 3.3"/>'),
  fly:svg('<path d="M12 21V6M6.5 11.5L12 6l5.5 5.5M5 3h14"/>'),
  down:svg('<path d="M12 3v15M6.5 12.5L12 18l5.5-5.500M5 21h14"/>'),
  beams:svg('<path d="M3 7.500c2-2.3 5-2.3 7 0M14 7.500c2-2.3 5-2.3 7 0M6.5 11L11 21M17.5 11L13 21"/>'),
  boost:svg('<path d="M4 15.500L12 8l8 7.500M4 21l8-7.5 8 7.500M12 2.500v1.5"/>'),
  punch:svg('<path d="M3 9.500h8.500M3 14.500h8.500M14 5.500h4.500L21.5 9v6l-3 3.500H14L11.5 15V9z"/>'),
  slam:svg('<path d="M12 2.500V14M7 9.500l5 5 5-5M2.5 18.500l4.5 2M21.5 18.500l-4.5 2M12 18v3.5"/>'),
  clap:svg('<path d="M9.5 6v12M14.5 6v12M6 8.500c-1.5 2.3-1.5 4.7 0 7M18 8.500c1.5 2.3 1.5 4.7 0 7M3 6c-2 4-2 8 0 12M21 6c2 4 2 8 0 12"/>'),
  freeze:svg('<path d="M12 3v18M4.2 7.500l15.6 9M19.8 7.500l-15.6 9M9.5 4.500L12 7l2.5-2.500M9.5 19.500L12 17l2.5 2.5"/>'),
  guard:svg('<path d="M12 3l7.5 3v5.500c0 4.500-3 7.700-7.5 9.500-4.500-1.800-7.500-5-7.500-9.500V6zM12 7v9.500"/>'),
  grab:svg('<path d="M4 12.500l2-4.500h12l2 4.500v4H4zM7 16.500v2M17 16.500v2M8 4.500l4-2.5 4 2.5"/>'),
  throw:svg('<path d="M3 19c3-8 8-11.5 16-11.500M13.5 3l5.5 4.5-4.5 5.500M3 12.500h4M3 7.500h6"/>'),
  forge:svg('<path d="M12 2.500l6 4v6l-6 9-6-9v-6zM6 6.500l6 3.500 6-3.500M12 10v11.5"/>'),
jet:svg('<path d="M12 2.500l2 7 7.500 6v2.500L14 16v3l2.500 2.500h-9L10 19v-3l-7.5 2v-2.500l7.500-6z"/>'),
  rockets:svg('<path d="M12 3c2.500 2.500 3 5 3 8v5H9v-5c0-3 .5-5.500 3-8zM9 12l-3 3.500V18h3M15 12l3 3.500V18h-3M12 19v3"/>'),
  minigun:svg('<path d="M3 8h6v8H3zM9 9.500h12M9 12h12M9 14.500h12M18 8.500v7M5 16v4"/>'),
  hand:svg('<path d="M7 12V6.500M10.500 11V4M14 11V4.500M17.500 12.500V7M7 12l-2.500-1.500L8 19c1 1.700 2 2.500 4.500 2.500 3.500 0 5-2.500 5-6v-3"/>'),
  turret:svg('<path d="M4 8h9v6H4zM13 9.500h8M13 12.500h8M8.500 14v3M4 21.500l4.500-4.500 4.500 4.500"/>'),
  giant:svg('<path d="M9.500 3h5v4.500h-5zM6 9.500h12l-1.500 7h-9zM6 9.500L3 16M18 9.500l3 6.500M9.500 16.500L9 21.500M14.500 16.500l.5 5"/>'),
  ship:svg('<path d="M3 13h18l-4 7H7zM7 13V8h7l3 5M10.500 8V3.500"/>'),
  cage:svg('<path d="M12 2.500v3M5 20.500V10c0-3 3-4.500 7-4.500s7 1.500 7 4.500v10.500zM9.500 6v14.500M14.500 6v14.500"/>'),
  saw:svg('<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="1.8"/><path d="M12 6l2-3.500M17.200 9l4 .3M17.200 15l2 3.500M12 18l-2 3.500M6.800 15l-4-.3M6.800 9l-2-3.500"/>'),
  heavy:svg('<path d="M12 2.500v10M7.5 8.500l4.5 4.5 4.5-4.500M3 16.500l4 1.500M21 16.500l-4 1.500M8 21.500h8"/>')};
// Slots sit at fixed places (CSS .s0 to .s7) and only their action changes, so the thumb never has to look for them.
const CTX={
  ground:[['swing','Run','run'],['jump','Jump'],['zip','Zip'],['attack','Attack'],['dodge','Dodge'],null],
  air:[['swing','Swing'],['jump','Jump'],['zip','Zip'],['reel','Reel'],['dodge','Dive','dive'],['trick','Trick']],
  fight:[['attack','Attack'],['dodge','Dodge'],['heavy','Heavy'],['swing','Swing'],['jump','Jump'],['zip','Zip']],
  titanAir:[['swing','Boost','boost'],['jump','Fly','fly'],['attack','Punch','punch'],['heavy','Slam','slam'],['dodge','Down','down'],['reel','Grab','grab'],['zip','Beams','beams'],['trick','Freeze','freeze']],
  titanGround:[['swing','Boost','boost'],['jump','Fly','fly'],['attack','Punch','punch'],['heavy','Clap','clap'],['dodge','Guard','guard'],['reel','Grab','grab'],['zip','Beams','beams'],['trick','Freeze','freeze']],
tjadeAir:[['swing','Jet','jet'],['jump','Fly','fly'],['attack','Fist','punch'],['heavy','Rockets','rockets'],['dodge','Down','down'],['reel','Grab','hand'],['zip','Minigun','minigun'],['trick','Make','forge']],
  tjadeGround:[['swing','Jet','jet'],['jump','Fly','fly'],['attack','Fist','punch'],['heavy','Rockets','rockets'],['dodge','Shield','guard'],['reel','Grab','hand'],['zip','Minigun','minigun'],['trick','Make','forge']],
  tjadeMake:[['swing','Jet','jet'],['jump','Fly','fly'],['attack','Turret','turret'],['heavy','Giant','giant'],['dodge','Ship','ship'],['reel','Cage','cage'],['zip','Saw','saw'],['trick','Back','dodge']]};
const THROW=['reel','Throw','throw'];
// Touch look: radians per pixel depend on how fast the finger goes (px per ms, from the event clock, so the frame rate does not matter):
// a slow finger gets about half the normal angle, a flick up to 1.7 times as much. SMOOTH is the time constant of the light smoothing; no angle is ever lost.
const gain=v=>.55+1.2*v*v/(v*v+.81),SMOOTH=.02,TAP=.24,TAP2=.32;
// Right stick: YAW and PITCH in radians a second at full tilt. Small tilts are fine (CURVE), holding the edge speeds the turn up by EDGE, EASE takes the jerk out of start and stop.
const LOOK_PX=.0056,MOUSE_PX=.0023,YAW=3.3,PITCH=2.4,STICK=52,EDGE=.7,EASE=.030,STOP=.010,CURVE=l=>.42*l+.58*l*l;

const axesOf=m=>['rx','ry'].map(k=>m&&m[k]&&m[k].a!==undefined?m[k].a:-1);
export function createInput(canvas,store){
  const out={mx:0,my:0,lx:0,ly:0,swing:false,jump:false,jumpP:false,jumpR:false,zipP:false,attackP:false,heavyP:false,dodgeP:false,dive:false,sink:false,trick:false,reel:false,zip:false,reelP:false,sprint:false,lookActive:false,lookMag:0,boostLock:false,resetP:false,pauseP:false,source:'key'};
  const body=document.body,get=(k,d)=>store&&store.get?store.get(k,d):d,inMenu=()=>!!body.dataset.screen&&body.dataset.screen!=='play';
  const zero=()=>Object.fromEntries(ACTS.map(a=>[a,false]));
  const key=zero(),tap=zero(),tch=zero(),pad=zero(),prev=zero(),block=zero();
  let source='',quiet=false,con={on:false,name:'',kind:'none'},conT=0,conS='',map=get('padmap2',null),lookX=0,lookY=0,penX=0,penY=0,lookT=0,clock=0,latch=false,swWas=false,swT=-9,upT=-9,sprintOn=false,sprintIdle=0,forcePause=false,lastMenu=inMenu(),lastPadT=-1e9;
  function setSource(s){if(s==='touch'&&con.on&&natUsed)return;if(s===source)return;source=out.source=s;body.dataset.source=s;if(s!=='touch')dropTouches();window.dispatchEvent(new CustomEvent('cl-source',{detail:s}))}
  // ---- which button does what. Kept apart for the two heroes; the menus always use A, B and Start.
  const BINDS={swing:'RT',zip:'LT',jump:'A',dodge:'B',attack:'X',heavy:'Y',trick:'LB',reel:'RB',sprintT:'L3',reset:'R3'},loadB=h=>({...BINDS,...get('bind.'+h,{})}),bind={ashgar:loadB('ashgar'),calder:loadB('calder')},CAN=Object.values(BINDS);
  let listen=null,why='';const live={on:false,lx:0,ly:0,rx:0,ry:0,b:{}},nb={ok:true,back:true};
  /** puts an action on a button; the action that was there takes the old one */
  function rebind(h,a,btn){const B=bind[h],o=Object.keys(B).find(k=>B[k]===btn);if(o&&o!==a)B[o]=B[a];B[a]=btn;store&&store.set&&store.set('bind.'+h,B);releaseAll()}
  function resetBind(h){bind[h]={...BINDS};store&&store.set&&store.set('bind.'+h,{});releaseAll()}
  const nav=d=>!quiet&&window.dispatchEvent(new CustomEvent('cl-nav',{detail:d}));

  /* ---------- keyboard and mouse ---------- */
  const down=new Set();
  const now=()=>performance.now();
  addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    if(now()-lastPadT<300&&NAVK[e.code]){e.preventDefault();return}            // Android repeats pad buttons as key events
    const menu=inMenu();
    if(menu){const n=NAVK[e.code];if(n){e.preventDefault();if(!e.repeat||n!=='ok'&&n!=='back'){setSource('key');nav(n)}}return}
    if(KEYS[e.code]||/^Key[WASD]$|^Arrow/.test(e.code)){e.preventDefault();setSource('key');if(!e.repeat){down.add(e.code);const a=KEYS[e.code];if(a)tap[a]=true}}
  });
  addEventListener('keyup',e=>down.delete(e.code));
  let mouseL=false,mouseR=false;
  addEventListener('mousemove',e=>{if(document.pointerLockElement!==canvas||inMenu())return;lookX+=e.movementX*MOUSE_PX;lookY-=e.movementY*MOUSE_PX});

  /* ---------- touch ---------- */
  let layer=document.getElementById('touch');
  if(!layer){layer=document.createElement('div');layer.id='touch';body.appendChild(layer)}
  const base=document.createElement('div'),knob=document.createElement('i');base.className='stick idle';base.appendChild(knob);layer.appendChild(base);
  const slots=[];for(let i=0;i<8;i++){const el=document.createElement('div');el.className='tb s'+i;layer.appendChild(el);slots.push({el,act:null,shown:null,id:null,x:0,y:0,r:0})}
  const fingers=new Map();let stick=null,carry=false,ctx='',wantCtx='air',wantT=0;
  function paint(s,i){const d=carry&&i===5&&ctx[0]==='t'?THROW:CTX[ctx][i];const k=d?d[1]:'';if(s.shown===k)return;s.shown=k;s.act=d?d[0]:null;s.el.classList.toggle('off',!d);if(d)s.el.innerHTML=ICONS[d[2]||d[0]]+'<b>'+d[1]+'</b>'}
  function applyCtx(c){ctx=c;slots.forEach((s,i)=>{if(s.id===null)paint(s,i)})}            // a button under a thumb keeps its job until it is let go
  addEventListener('cl-carry',e=>{carry=!!e.detail;applyCtx(ctx)});                             // hud.update({carry}) sends this: Grab becomes Throw
  function measure(){for(const s of slots){const r=s.el.getBoundingClientRect();s.x=r.left+r.width/2;s.y=r.top+r.height/2;s.r=r.width/2}}
  function restStick(){stick=null;base.className='stick idle';base.style.transform='';knob.style.transform='';}
  function press(s,on,id){s.id=on?id:null;if(s.act)tch[s.act]=on;if(on&&s.act)tap[s.act]=true;s.el.classList.toggle('on',on);if(!on)paint(s,slots.indexOf(s))}
  function dropFinger(id){const f=fingers.get(id);if(!f)return;fingers.delete(id);if(f===stick)restStick();if(f.slot)press(f.slot,false)}
  function dropTouches(){for(const id of [...fingers.keys()])dropFinger(id);for(const a of ACTS)tch[a]=false}
  addEventListener('pointerdown',e=>{
    if(e.pointerType==='mouse'){setSource('key');if(inMenu()||e.target.closest&&e.target.closest('button'))return;
      if(e.button===2){mouseR=true;tap.zip=true}
      if(e.button===0){mouseL=true;tap.swing=true;if(document.pointerLockElement!==canvas&&canvas.requestPointerLock)try{const p=canvas.requestPointerLock();p&&p.catch&&p.catch(()=>{})}catch(_){}}return}
    setSource('touch');if(inMenu()||e.target.closest&&e.target.closest('button'))return;
    e.preventDefault();measure();dropFinger(e.pointerId);
    const x=e.clientX,y=e.clientY,f={x,y,sx:x,sy:y,slot:null,look:false,moved:false,t:e.timeStamp,v:0};let bd=1e9;
    for(const s of slots){if(!s.act||s.id!==null)continue;const d=Math.hypot(x-s.x,y-s.y)-s.r;if(d<12&&d<bd){bd=d;f.slot=s}}
    if(f.slot)press(f.slot,true,e.pointerId);
    else if(x<innerWidth*.42){if(stick)return;stick=f;const m=STICK+10;f.sx=cl(x,m,innerWidth);f.sy=cl(y,m,innerHeight-m);base.className='stick';const l=layer.getBoundingClientRect();base.style.transform=`translate(${f.sx-l.left}px,${f.sy-l.top}px)`;moveKnob()}
    else f.look=true;
    fingers.set(e.pointerId,f)},{passive:false});
  function moveKnob(){const dx=stick.x-stick.sx,dy=stick.y-stick.sy,l=Math.hypot(dx,dy);const k=l>STICK?STICK/l:1;knob.style.transform=`translate(${dx*k}px,${dy*k}px)`;
    if(l>STICK*1.12){const m=(l-STICK*1.12)/l;stick.sx+=dx*m;stick.sy+=dy*m;const r=layer.getBoundingClientRect();base.style.transform=`translate(${stick.sx-r.left}px,${stick.sy-r.top}px)`}}
  addEventListener('pointermove',e=>{const f=fingers.get(e.pointerId);if(!f)return;const dx=e.clientX-f.x,dy=e.clientY-f.y;
    if(f===stick){f.x=e.clientX;f.y=e.clientY;moveKnob();return}
    if(!f.moved){if(f.slot&&Math.hypot(dx,dy)<6)return;f.moved=true}                         // a thumb resting on a button may tremble; what it moved so far is not thrown away
    f.x=e.clientX;f.y=e.clientY;if(f.look||f.slot&&(f.slot.act==='swing'||ctx[0]==='t'&&(f.slot.act==='zip'||f.slot.act==='trick'))){const ms=cl(e.timeStamp-f.t,1,60),n=1-Math.exp(-ms/24);f.t=e.timeStamp;f.v+=(Math.hypot(dx,dy)/ms-f.v)*(f.v?n:1);const g=gain(f.v)*LOOK_PX;penX+=dx*g;penY-=dy*g*.85}});
  const up=e=>{if(e.pointerType==='mouse'){if(e.button===0||e.type==='pointercancel')mouseL=false;if(e.button===2||e.type==='pointercancel')mouseR=false;return}dropFinger(e.pointerId)};
  addEventListener('pointerup',up);addEventListener('pointercancel',up);
  const noneLeft=e=>{if(e.touches.length===0)dropTouches()};addEventListener('touchend',noneLeft);addEventListener('touchcancel',noneLeft);   // Android can lose a pointerup
  addEventListener('contextmenu',e=>e.preventDefault());

  /* ---------- pad ---------- */
  const P={idx:-1,ref:null,mx:0,my:0,lx:0,ly:0,rt:false,lt:false,push:0,layout:'',neg4:false,neg25:0,neg45:0,lts:0,rts:0},nv={up:0,down:0,left:0,right:0,ok:false,back:false,dir:'',rep:0};
  const bv=(g,i)=>{const b=g.buttons[i];return b?typeof b==='number'?b:Math.max(b.value||0,b.pressed?1:0):0},ax=(g,i)=>{const v=g.axes[i];return Number.isFinite(v)?v:0};
  // where things are on this pad. Standard: as the spec says. Otherwise: Android WebView gives 17 buttons in spec order with the triggers as axes; raw xpad has 11 buttons; raw HID 15 or 16.
  const STD={A:0,B:1,X:2,Y:3,LB:4,RB:5,LT:6,RT:7,ST:9,L3:10,R3:11,U:12,D:13,L:14,R:15},
    XPAD={A:0,B:1,X:2,Y:3,LB:4,RB:5,LT:-1,RT:-1,ST:7,L3:9,R3:10,U:-1,D:-1,L:-1,R:-1},HID={A:0,B:1,X:3,Y:4,LB:6,RB:7,LT:8,RT:9,ST:11,L3:13,R3:14,U:-1,D:-1,L:-1,R:-1};
  const maps=g=>g.mapping==='standard'?STD:g.buttons.length<=11?XPAD:g.buttons.length<=16?HID:STD;
  function trig(g,m){let l=bv(g,m.LT),r=bv(g,m.RT);
    if(g.mapping!=='standard'&&g.axes.length>=6){const a=ax(g,2),b=ax(g,4),c=ax(g,5);
      if(!P.layout){P.neg25=a<-.9&&c<-.9&&b>-.5?P.neg25+1:0;P.neg45=b<-.9&&c<-.9&&a>-.5?P.neg45+1:0;if(P.neg25>12)P.layout='25';else if(P.neg45>4)P.layout='45'}
      if(P.layout==='25'){l=Math.max(l,(a+1)/2);r=Math.max(r,(c+1)/2)}
      else if(P.neg25===0){if(b<-.5||c<-.5)P.neg4=true;const n=P.neg4||P.layout==='45';l=Math.max(l,n?(b||-1)/2+.5:b);r=Math.max(r,n?(c||-1)/2+.5:c)}}
    P.lts=l;P.rts=r;P.lt=l>(P.lt?.2:.35);P.rt=r>(P.rt?.2:.35)}
  function dead(x,y,z,o){const l=Math.hypot(x,y);if(l<z){o.x=o.y=0;return 0}const k=cl((l-z)/(.94-z));o.x=x/l*k;o.y=y/l*k;return k}
  const v={x:0,y:0};
  // In the Android app the controller is read by the app itself (Pad.java) and arrives here in the standard layout.
  const nat=window.CopperPad&&window.CopperPad.read?window.CopperPad:null,NG={index:0,connected:true,mapping:'standard',native:true,axes:[0,0,0,0],buttons:new Array(17).fill(0)};let natOn=false,natT=0,natUsed=false;
  /** tells the screens when a controller comes or goes: window event 'cl-pad' {on,name,kind:'pad'|'other'|'touch'|'none'} */
  const tell=d=>window.dispatchEvent(new CustomEvent('cl-pad',{detail:d}));let note=0;
  function watch(dt){if(!nat||!nat.status||(conT-=dt)>0)return;conT=.4;let s='';try{s=nat.status()}catch(_){return}if(s===conS)return;conS=s;const q=s.split('|'),kind=q[1],name=q[2]||'Controller',was=con.on;con={on:kind==='pad',name,kind};if(con.on&&!was){setSource('pad');tell({on:true,name,kind});console.info('pad connected')}else if(kind==='other')tell({on:false,name,kind});else if(!con.on&&was){natUsed=false;if(P.idx<0&&source==='pad')setSource(matchMedia('(pointer:coarse)').matches?'touch':'key');tell({on:false,name,kind:'none'})}const t=+q[3]||0;if(t&&t!==note&&!map){note=t;tell({on:con.on,name,kind:'touch',by:t})}}
  addEventListener('gamepadconnected',e=>{if(!nat){con={on:true,name:e.gamepad.id.replace(/\s*\(.*$/,'')||'Controller',kind:'pad'};setSource('pad');tell(con)}});addEventListener('gamepaddisconnected',()=>{if(!nat&&con.on){con={on:false,name:'',kind:'none'};tell(con)}});
  // Key codes that the app turns into standard buttons: when the player says such a key belongs to the right stick, it must not press its button as well.
  const KEYBIT={96:0,97:1,99:2,100:3,102:4,103:5,104:6,105:7,109:8,108:9,82:9,106:10,107:11,19:12,20:13,21:14,22:15};
  let mdx=0,mdy=0;
  function native(dt){if(!nat)return false;natT-=dt;if(!natOn&&natT>0&&!map)return false;natT=.25;let s='';try{s=nat.read()}catch(_){}natOn=!!s;
    if(s){const q=s.split(','),b=+q[6]||0;for(let i=0;i<4;i++)NG.axes[i]=(+q[i]||0)/1e4;for(let i=0;i<17;i++)NG.buttons[i]=b>>i&1;NG.buttons[6]=Math.max(NG.buttons[6],q[4]/1e4);NG.buttons[7]=Math.max(NG.buttons[7],q[5]/1e4);mdx+=(+q[7]||0)/10;mdy+=(+q[8]||0)/10}else{NG.axes.fill(0);NG.buttons.fill(0)}
    if(map&&nat.raw){const r=readRaw(nat);if(r){for(const k of['rx','ry','rxn','ryn']){const m=map[k];if(m&&m.k!==undefined&&KEYBIT[m.k]!==undefined)NG.buttons[KEYBIT[m.k]]=0}evalMap(map,r,NG);return natOn=true}}
    else if(note&&nat.raw){const r=readRaw(nat);if(r&&r.t.length){touchSticks(r.t);return natOn=true}}
    return natOn}
  // A controller whose sticks come as screen touches: a drag that starts on the left half is the left stick, on the right half the right stick.
  function touchSticks(T){for(const t of T){const dx=(t.x-t.sx)/.065,dy=(t.y-t.sy)*innerHeight/innerWidth/.065;if(Math.hypot(dx,dy)<.2)continue;const i=t.sx<.5?0:2;if(Math.hypot(dx,dy)>Math.hypot(NG.axes[i],NG.axes[i+1])){NG.axes[i]=cl(dx,-1,1);NG.axes[i+1]=cl(dy,-1,1)}}}
  // a worn stick does not rest at zero: a small offset that stays quite still for a second is taken as its middle
  const still={x:0,y:0,t:0,ox:0,oy:0};
  function rest(x,y,dt){if(Math.abs(x-still.x)+Math.abs(y-still.y)>.006||Math.hypot(x,y)>.13){still.x=x;still.y=y;still.t=0}else if((still.t+=dt)>1){const k=1-Math.exp(-dt*4);still.ox+=(x-still.ox)*k;still.oy+=(y-still.oy)*k}}
  let looked=0;
  function pickPad(dt){if(native(dt))return NG;if(nat&&P.ref===NG){if(con.on&&P.idx>=0){NG.axes.fill(0);NG.buttons.fill(0);return NG}return null}let list;try{list=navigator.getGamepads?navigator.getGamepads():[]}catch(_){return null}
    let first=null,act=null;for(let i=0;i<list.length;i++){const g=list[i];if(!g||g.connected===false||g.axes.length<2||g.buttons.length<8)continue;first=first||g;if(g.index===P.idx)first=g;
      if(!act){const m=maps(g);for(const k of ['A','B','X','Y','ST','LB','RB'])if(bv(g,m[k])>.5){act=g;break}}}
    return act&&first&&first.index!==P.idx?act:first||act}
  function padClear(){for(const a of ACTS)pad[a]=false;P.mx=P.my=P.lx=P.ly=0;P.lt=P.rt=false;P.push=0;P.wx=P.wy=0;still.x=still.y=still.t=still.ox=still.oy=0;nv.dir='';nv.ok=nv.back=false;P.mag=0;P.sink=false}
  if(map&&nat&&nat.capture)nat.capture(!!map.touch,true);
  function readPad(dt,menu){watch(dt);if(quiet&&!listen)return;const g=pickPad(dt);live.on=!!g;
    if(!g){if(P.idx>=0){P.idx=-1;P.ref=null;padClear();if(source==='pad'){if(!menu){forcePause=true;why='controller lost'}setSource(matchMedia('(pointer:coarse)').matches?'touch':'key')}}return}
    if(g.index!==P.idx){padClear();P.idx=g.index;P.layout='';P.neg4=false;P.neg25=P.neg45=0}
    P.ref=g;const m=maps(g);trig(g,m);const rx=P.layout==='25'?3:2,ry=P.layout==='25'?4:3;
    const D=live.b;for(const k of['A','B','X','Y','LB','RB','L3','R3','ST','U','D','L','R'])D[k]=bv(g,m[k])>.5;D.RT=P.rt;D.LT=P.lt;live.lx=ax(g,0);live.ly=ax(g,1);live.rx=ax(g,rx);live.ry=ax(g,ry);
    if(quiet){if(listen){const k=CAN.find(k=>D[k]);if(!k)listen.free=true;else if(listen.free){const f=listen.cb;listen=null;quiet=false;releaseAll();f(k)}}return}
    {const B=bind[(wantCtx[0]==='t')?'ashgar':'calder'];for(const a in B)pad[a]=!!D[B[a]];pad.pause=D.ST}
    let ml=dead(ax(g,0),ax(g,1),.16,v);P.mx=v.x;P.my=-v.y;if(!menu){const hx=(bv(g,m.R)>.5?1:0)-(bv(g,m.L)>.5?1:0),hy=(bv(g,m.U)>.5?1:0)-(bv(g,m.D)>.5?1:0);if(hx||hy){const k=hx&&hy?.7072:1;P.mx=hx*k;P.my=hy*k}}   // the D-pad moves the hero as well

    const Rx=ax(g,rx),Ry=ax(g,ry);rest(Rx,Ry,dt);const ll=dead(Rx-still.ox,Ry-still.oy,cl(get('padDead',.1),.04,.35),v);
    {const a=Math.abs(v.x),b=Math.abs(v.y),m=.09*Math.max(a,b);if(a<b)v.x=Math.sign(v.x)*Math.max(0,a-m)/.91;else v.y=Math.sign(v.y)*Math.max(0,b-m)/.91}   // a sideways turn stays level although no thumb is quite straight
   
    const c=ll>0?CURVE(ll)/ll:0;const p0=P.push;P.push=ll>.93?Math.min(1,P.push+dt/.45):Math.max(0,P.push-dt/.10);const pm=(p0+P.push)/2,acc=1+EDGE*pm*pm;P.mag=ll;{const tx=v.x*c*acc*YAW,ty=-v.y*c*PITCH*(1+.25*pm),_1=P.wx=P.wx||0,_2=P.wy=P.wy||0,E=Math.hypot(tx,ty)<Math.hypot(_1,_2)?STOP:EASE,e=Math.exp(-dt/E),a=dt>0?E*(1-e)/dt:1;P.lx=tx+(P.wx-tx)*a;P.ly=ty+(P.wy-ty)*a;P.wx=tx+(P.wx-tx)*e;P.wy=ty+(P.wy-ty)*e;if(!ll&&Math.abs(P.wx)+Math.abs(P.wy)<.004)P.wx=P.wy=0}
    if(!menu&&looked>=0&&(looked+=Math.abs(P.lx)*dt)>1){looked=-1;console.info('pad look'+(g===NG?' native':''))}
    let du=bv(g,m.U)>.5,dd=bv(g,m.D)>.5,dl=bv(g,m.L)>.5,dr=bv(g,m.R)>.5;
    if(g.mapping!=='standard'){if(g.axes.length>=8){dl=dl||ax(g,6)<-.5;dr=dr||ax(g,6)>.5;du=du||ax(g,7)<-.5;dd=dd||ax(g,7)>.5}}
    let used=du||dd||dl||dr||ml>.25||ll>.25;if(!used)for(const k in D)if(D[k]){used=true;break}
    if(mdx||mdy)used=true;if(used){lastPadT=now();natUsed=true;setSource('pad')}
    if(menu){let d=du?'up':dd?'down':dl?'left':dr?'right':'';if(!d&&ml>.55)d=Math.abs(P.mx)>Math.abs(P.my)?P.mx>0?'right':'left':P.my>0?'up':'down';
      if(d!==nv.dir){nv.dir=d;nv.rep=.42;if(d)nav(d)}else if(d){nv.rep-=dt;if(nv.rep<=0){nv.rep=.11;nav(d)}}
      const ok=D.A,bk=D.B||D.ST;if(!ok)nb.ok=false;if(!bk)nb.back=false;                                    // Start leaves the pause screen too
      if(ok&&!nv.ok&&!nb.ok)nav('ok');if(bk&&!nv.back&&!nb.back)nav('back');nv.ok=ok;nv.back=bk}
    else nv.dir=''}

  function setLatch(b){if(b===latch)return;latch=b;slots[0].el.classList.toggle('lock',b);if(b)body.dataset.boost='lock';else delete body.dataset.boost}
  const unlatch=()=>setLatch(false);
  // two short presses in a row: the second one locks. The press that unlocks never starts a new pair.
  function boost(on){if(ctx[0]!=='t'){unlatch();swWas=on;return on}
    if(on&&!swWas){if(latch){unlatch();swT=-9}else swT=clock;if(clock-upT>TAP2)upT=-9}
    else if(!on&&swWas){if(clock-swT<TAP){if(upT>-9)setLatch(true);upT=latch?-9:clock}else upT=-9}
    swWas=on;return on||latch}
  function releaseAll(){nb.ok=nb.back=true;down.clear();mouseL=mouseR=false;dropTouches();for(const a of ACTS){key[a]=tap[a]=prev[a]=false;block[a]=true}lookX=lookY=penX=penY=lookT=0;sprintOn=false;P.push=0;unlatch();swWas=false;swT=upT=-9;
    for(const k in out)if(k!=='source')out[k]=typeof out[k]==='number'?0:false}
  addEventListener('blur',releaseAll);addEventListener('pagehide',releaseAll);document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseAll()});
  addEventListener('orientationchange',dropTouches);
  document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement!==canvas){mouseL=mouseR=false;if(!inMenu()&&source==='key'&&lastLock&&!con.on)forcePause=true}lastLock=document.pointerLockElement===canvas});let lastLock=false;

  const ps_=()=>get('padSpeed',1)/Math.max(.1,get('camSpeed',1));let wasPlay=null,moused=0;
  function poll(dt){
    dt=cl(dt||0,0,.1);const menu=inMenu();
    {const pl=!menu&&!quiet&&con.kind!=='none';if(pl!==wasPlay){wasPlay=pl;if(nat&&nat.playing)nat.playing(pl);if(nat&&nat.capture)nat.capture(pl||!!(map&&map.touch),!!map)}}
    if(menu!==lastMenu){lastMenu=menu;releaseAll();if(menu&&document.pointerLockElement)document.exitPointerLock()}
    readPad(dt,menu);
    if(menu){for(const a of ACTS){if(!pad[a])block[a]=false;tap[a]=prev[a]=false}for(const k in out)if(k!=='source')out[k]=typeof out[k]==='number'?0:false;lookX=lookY=penX=penY=mdx=mdy=0;forcePause=false;return out}
    clock+=dt;
    if(wantCtx!==ctx&&(wantT+=dt)>.12)applyCtx(wantCtx);
    for(const a of ACTS)key[a]=false;key.swing=mouseL;key.zip=mouseR;for(const c of down){const a=KEYS[c];if(a)key[a]=true}
    let mx=0,my=0;const k=(a,b)=>down.has(a)||down.has(b)?1:0;mx=k('KeyD','ArrowRight')-k('KeyA','ArrowLeft');my=k('KeyW','ArrowUp')-k('KeyS','ArrowDown');
    if(stick){const l=dead((stick.x-stick.sx)/STICK,(stick.y-stick.sy)/STICK,.14,v);if(l){mx+=v.x;my-=v.y}}
    if(source==='pad'){mx+=P.mx;my+=P.my}
    if(mdx||mdy){const k=.0040*ps_();lookX+=mdx*k;lookY-=mdy*k*.8;if(moused>=0&&(moused+=Math.abs(mdx*k))>.5){moused=-1;console.info('pad look mouse')}mdx=mdy=0}   // a right stick that is a mouse
    const ml=Math.hypot(mx,my);if(ml>1){mx/=ml;my/=ml}out.mx=mx;out.my=my;
    const sp=get('camSpeed',1),ps=get('padSpeed',1),inv=get('invertY',false)?-1:1;
    const e=1-Math.exp(-dt/SMOOTH),tx=penX*e,ty=penY*e;penX-=tx;penY-=ty;if(Math.abs(penX)+Math.abs(penY)<1e-5)penX=penY=0;lookX+=tx;lookY+=ty;
    const mag=Math.max(dt?cl(Math.hypot(lookX,lookY)/dt/5):0,source==='pad'?P.mag:0);lookT=mag>.012?.1:Math.max(0,lookT-dt);out.lookMag=mag;out.sink=source==='pad'&&ctx[0]==='t'&&pad.sprintT&&!block.sprintT;out.lookActive=lookT>0;
    out.lx=lookX*sp+(source==='pad'?P.lx*dt*ps:0);out.ly=(lookY*sp+(source==='pad'?P.ly*dt*ps:0))*inv;lookX=lookY=0;
    for(const a of ACTS){const phys=pad[a];if(!phys)block[a]=false;const on=(phys&&!block[a])||tch[a]||key[a]||tap[a];tap[a]=false;
      const p=on&&!prev[a],r=!on&&prev[a];prev[a]=on;
      switch(a){case 'swing':out.swing=boost(on);out.boostLock=latch;break;case 'jump':out.jump=on;out.jumpP=p;out.jumpR=r;break;case 'zip':out.zip=on;out.zipP=p;break;case 'attack':out.attackP=p;break;case 'heavy':out.heavyP=p;break;
        case 'dodge':out.dive=on;out.dodgeP=p;break;case 'trick':out.trick=on;break;case 'reel':out.reel=on;out.reelP=p;break;case 'sprintT':if(p)sprintOn=!sprintOn;break;case 'reset':out.resetP=p;break;case 'pause':out.pauseP=p;if(p)why=phys?'Start button':'keyboard or screen'}}
    sprintIdle=ml<.2?sprintIdle+dt:0;if(sprintIdle>.35)sprintOn=false;out.sprint=sprintOn||out.swing;
    if(forcePause){out.pauseP=true;forcePause=false}
    return out}

  let buzzT=0;
  function rumble(s,w=0,ms=60){s=cl(s);w=cl(w);if(source==='pad'){if(nat&&P.ref===NG){try{nat.rumble(s,w,Math.round(ms))}catch(_){}return}const g=P.ref,a=g&&(g.vibrationActuator||g.hapticActuators&&g.hapticActuators[0]);if(!a)return;
      try{const p=a.playEffect?a.playEffect('dual-rumble',{startDelay:0,duration:ms,strongMagnitude:s,weakMagnitude:w}):a.pulse&&a.pulse(Math.max(s,w),ms);p&&p.catch&&p.catch(()=>{})}catch(_){}}
    else if(source==='touch'&&navigator.vibrate){const p=Math.max(s,w*.6),t=now();if(p<.15||t<buzzT)return;const d=Math.round(cl(ms*p*.5,8,70));buzzT=t+d+35;try{navigator.vibrate(d)}catch(_){}}}
  applyCtx('air');setSource(matchMedia('(pointer:coarse)').matches?'touch':'key');
  if(map&&nat&&nat.mute)nat.mute(...axesOf(map));
  return{native:nat,live,bind,rebind,resetBind,BINDS,get why(){return why},set why(w){why=w},listen(cb){listen=cb?{cb,free:false}:null;quiet=!!cb;releaseAll()},get pad(){return con},get map(){return map},setMap(m){map=m;if(nat&&nat.mute)nat.mute(...axesOf(m));store&&store.set&&store.set('padmap2',m);if(nat&&nat.capture)nat.capture(!!(m&&m.touch),!!m);releaseAll()},quiet(b){quiet=b;releaseAll()},poll,rumble,releaseAll,context(c){if(CTX[c]&&c!==wantCtx){wantCtx=c;wantT=0}},back(){if(inMenu())nav('back');else{forcePause=true;why='Back'}},get source(){return source}}}
