import * as T from 'three';
import {SUN,C,U} from './env.js';
import {V,cl,lerp,rr,damp,angd,smooth} from './util.js';
import {createCity} from './city.js';import {createHero} from './hero.js';import {createFoes,createDrone} from './foes.js';
import {createInput} from './input.js';import {createHud,createStore} from './hud.js';import * as A from './audio.js';import {createPlayer,HIP} from './player.js';
import {createView} from './view.js';import {createTitanMode} from './titanmode.js';import {createStory,MISSIONS} from './story.js';
const $=i=>document.getElementById(i),store=createStore();
const view=createView($('c'),store),{scene,cam,gl}=view;
const city=createCity(scene,{seed:7}),hero=createHero(scene);
let auth=null;const sfx=(n,v=1,p,opt)=>{let pan=0,k=1;if(p&&p.isVector3){const dx=p.x-cam.position.x,dz=p.z-cam.position.z,d=Math.hypot(dx,dz)||1;pan=cl((dx*-Math.cos(cy.yaw)+dz*Math.sin(cy.yaw))/d,-1,1)*.7;k=G.mode==='titan'?cl(1.25-d/150,.10,1):cl(1.2-d/70,.05,1);if(G.mode==='titan')opt={...opt,dist:d}}A.sfx(n,v*k,pan,opt)};
const input=createInput($('c'),store),fx=view.fx;

// ---------- player events: sound, rumble, dust
const E={fire(){sfx('fire',.8);input.rumble(.1,.3,40)},miss(){sfx('miss',.7);if(G.mode!=='menu'&&G.time-G.missHint>6){G.missHint=G.time;hud.toast('','No wall in reach')}},attach(j){sfx('attach',.8);input.rumble(.35+cl(j/30)*.4,.3,70);G.shake=Math.max(G.shake,cl(j/40)*.35);fx.spark(P.anchor,V(0,-1,0),8)},release(l){sfx('release',.7);if(P.flow){cy.kick=l?13:7;sfx('whoosh',l?.7:.35);if(l)input.rumble(.5,.4,90)}G.swings++;G.chainBest=Math.max(G.chainBest,P.chain)},jump(v){sfx('jump',.6)},
  land(v){if(v>16){sfx('landHard',1);input.rumble(1,.6,180);G.shake=Math.max(G.shake,cl(v/45)*.8);fx.dust(tmp.copy(P.pos).setY(P.pos.y-HIP),22,v*.16)}else{sfx('land',cl(v/12,.15,.8));if(v>5)fx.dust(tmp.copy(P.pos).setY(P.pos.y-HIP),7,1.6)}if(G.slam){G.slam=false;slamHit()}},step(v){sfx('step',cl(v/14,.2,.7),null,P.mode==='wall'?'metal':'stone')},zip(){sfx('zip',.9);input.rumble(.3,.5,90)},wall(){sfx('land',.4)},trick(){sfx('trick',.7);G.tricks++;G.score+=25},bump(v){sfx('landHard',.7);input.rumble(.8,.5,140);G.shake=Math.max(G.shake,.5)},wrap(){sfx('attach',.35)},dodge(){sfx('dodge',.8)}};
{let best=null,bs=-1;const o={},d=new T.Vector3(),p0=new T.Vector3(),B=[];for(let x=-200;x<=200;x+=20)for(let z=-200;z<=200;z+=20){city.near(x,z,1,B);let q=null;for(const b of B)if(b.kind==='building'&&(!q||b.y1>q.y1))q=b;if(!q||q.y1<38||q.y1>72||q.x1-q.x0<12||q.z1-q.z0<12)continue;
    for(const [ax,az] of [[1,0],[-1,0],[0,1],[0,-1]])for(const f of [.25,.75]){const px=ax?(ax>0?q.x1-1.6:q.x0+1.6):lerp(q.x0,q.x1,f),pz=az?(az>0?q.z1-1.6:q.z0+1.6):lerp(q.z0,q.z1,f);city.near(px,pz,2.2,B);if(B.some(b=>b!==q&&b.y1>q.y1+.2))continue;p0.set(px+ax*4,q.y1-4,pz+az*4);
      for(const turn of [0,.6,-.6]){const yaw=Math.atan2(ax,az)+turn;d.set(Math.sin(yaw),0,Math.cos(yaw));let open=city.ray(p0,d,220,o)?o.t:220;for(const w of [-.16,.16]){d.set(Math.sin(yaw+w),0,Math.cos(yaw+w));open=Math.min(open,city.ray(p0,d,220,o)?o.t*1.6:220)}let walls=0;for(let k=-1;k<=1;k+=2)for(const a of [.4,.8,1.2])for(const e of [.35,.7]){d.set(Math.sin(yaw+k*a)*Math.cos(e),Math.sin(e),Math.cos(yaw+k*a)*Math.cos(e));if(city.ray(p0,d,70,o)&&o.box&&o.ny<.5)walls++}
        const sc=Math.min(open,160)/160+walls*.16+Math.max(0,Math.sin(yaw)*SUN.x+Math.cos(yaw)*SUN.z)*.5;if(open>50&&sc>bs){bs=sc;best={x:px,y:q.y1,z:pz,yaw,walls,open}}}}}if(best)city.spawn=best}
const PL=createPlayer(city,(n,d)=>E[n]&&E[n](d)),P=PL.P;
const cy={yaw:P.yaw,pitch:-.08,pos:V(),idle:0,dist:6,fov:64,roll:0,look:V(),up:0};
const G={jade:store.get('hero','calder')==='jadrik',mode:'menu',state:'loading',time:0,shake:0,ts:1,slow:0,combo:0,comboT:0,comboBest:0,score:0,swings:0,tricks:0,chainBest:0,topSpeed:0,missHint:-9,wave:0,arena:null,stage:'',crit:0,lost:0,slam:false,target:null,buf:null,hs:0,finisher:0,tut:0,strike:null};
const tmp=V(),t1=V(),t2=V(),t3=V();

// ---------- fights
const hooks={playerHit(dmg,dx,dz){if(P.dead||G.mode!=='fight'||P.hurtT<.35)return;P.hp=Math.max(0,P.hp-dmg);P.hurtT=0;P.atk=null;G.combo=0;P.vel.x=dx*5;P.vel.z=dz*5;PL.hold(.22);sfx('hurt',1);hud.flash('hurt');input.rumble(.9,.7,200);G.shake=.6;if(P.hp<=0){P.dead=true;G.over=1.8;G.ts=.3;A.sfx('lose',1)}},
  sfx(n,v,p){const m={clang:'block',crash:'droneHit',swing:'whoosh',thud:'drop',punch:0,punchHeavy:0,block:0}[n];if(m!==0)sfx(m||n,v,p)},spark:(p,n)=>fx.spark(p,n,10),dust:(p,n)=>fx.dust(p,typeof n==='number'?n:8,2),down(f){G.score+=f&&f.armored?200:100}};
const foes=createFoes(scene,city,hooks);
const drone=createDrone(scene,city,{...hooks,down(){G.stage='won';G.over=2.2;G.score+=500}});
const MV={jab:[.36,.13,14],cross:[.38,.15,18],kick:[.48,.2,24],spin:[.56,.25,22],upper:[.58,.22,20],finish:[1.02,.5,60],slam:[.5,.05,35]},SEQ=['jab','cross','kick','jab','cross','spin'];let seq=0;
function strike(id,target){const m=MV[id];P.atk={id,t:0,dur:m[0],hitT:m[1],done:false,target};PL.release&&P.shot&&(P.shot=null);if(target){tmp.copy(target.pos).sub(P.pos);P.yaw=Math.atan2(tmp.x,tmp.z)}sfx('whoosh',id==='finish'?1:.6);if(id==='finish'){G.slow=Math.max(G.slow,.7);G.finisher=1}}
function combat(dt){const I=input.now;
  if(P.mode==='ground'&&!P.vault&&!P.dead){if(I.attackP)G.buf={k:'a',t:.3};if(I.heavyP)G.buf={k:'h',t:.3}}
  else if(I.heavyP&&(P.mode==='air'||P.mode==='swing')&&P.pos.y-HIP-P.floorY>2.5&&G.mode!=='chase'){PL.release(false);P.vel.set(P.vel.x*.35,Math.min(P.vel.y,-24),P.vel.z*.35);G.slam=true;P.atk={id:'slam',t:0,dur:3,hitT:9,air:true};sfx('whoosh',1)}
  if(G.buf&&(G.buf.t-=dt)<=0)G.buf=null;
  const a=P.atk;if(a){a.t+=dt;if(a.air){if(P.mode==='ground'||P.mode==='wall'||P.mode==='perch')P.atk=null}else{const tg=a.target;let to=1.15;if(tg&&tg.alive&&!a.done){tmp.copy(tg.pos).sub(P.pos);tmp.y=0;const d=tmp.length();P.yaw+=angd(P.yaw,Math.atan2(tmp.x,tmp.z))*Math.min(1,dt*20);const need=d-to,left=Math.max(.03,a.hitT-a.t);tmp.divideScalar(d||1).multiplyScalar(cl(need/left,-3,19));P.vel.x=tmp.x;P.vel.z=tmp.z}else{P.vel.x*=Math.exp(-dt*12);P.vel.z*=Math.exp(-dt*12)}
      if(!a.done&&a.t>=a.hitT){a.done=true;blow(a)}if(a.t>=a.dur||(a.done&&G.buf&&a.t>a.hitT+.1&&a.id!=='finish'))P.atk=null}}
  if(!P.atk&&G.buf&&P.mode==='ground'&&!P.dodge&&P.hurtT>.2){const k=G.buf.k;G.buf=null;const tg=foes.aim(P,P.moveX,P.moveZ,k==='h'?6:7.5);if(k==='h')strike(G.combo>=8&&tg?'finish':'upper',tg);else{strike(SEQ[seq++%6],tg)}}
  if(I.dodgeP&&P.mode==='ground'){const d=foes.danger();P.atk=null;if(d){G.slow=.9;G.crit=2.5;hud.flash('perfect');sfx('perfect',.9);G.score+=30}}
  G.comboT-=dt;G.crit-=dt;if(G.comboT<=0&&G.combo){G.combo=0;seq=0}}
function blow(a){const f=Math.sin(P.yaw),g=Math.cos(P.yaw),m=MV[a.id];let n=0;const one=(e,k)=>{tmp.copy(e.pos).sub(P.pos);tmp.y=0;const d=tmp.length()||1;const r=foes.hit(e,m[2]*(G.crit>0?1.6:1)*k,tmp.x/d,tmp.z/d,a.id==='finish'?11:a.id==='kick'||a.id==='spin'?6:3.2,a.id);t1.copy(e.pos).setY(e.pos.y+1.35);fx.hit(t1,r==='block');sfx(r==='block'?'block':a.id==='jab'||a.id==='cross'?'punch':'heavy',1,e.pos);n++;return r};
  for(const e of foes.list){if(!e.alive)continue;tmp.copy(e.pos).sub(P.pos);if(Math.abs(e.pos.y-(P.pos.y-HIP))>2.5)continue;tmp.y=0;const d=tmp.length(),c=(tmp.x*f+tmp.z*g)/(d||1);if(e===a.target?d<2.3:d<(a.id==='spin'?2.3:1.6)&&(a.id==='spin'||c>.6&&(a.id==='kick'||a.id==='finish')))one(e,1)}
  if(n){G.combo+=n;G.comboT=3;G.comboBest=Math.max(G.comboBest,G.combo);G.score+=10*n;G.hs=a.id==='finish'?.13:a.id==='kick'||a.id==='spin'?.065:.04;G.shake=Math.max(G.shake,a.id==='finish'?.6:.2);input.rumble(a.id==='finish'?1:.4,.5,a.id==='finish'?200:60);if(a.id==='finish')G.combo=0}}
function slamHit(){fx.dust(tmp.copy(P.pos).setY(P.pos.y-HIP),34,7);sfx('heavy',1);G.shake=.9;let n=0;for(const e of foes.list){if(!e.alive)continue;t1.copy(e.pos).sub(P.pos);t1.y=0;const d=t1.length();if(d<5){foes.hit(e,35*cl(1.3-d/6,.4,1),t1.x/(d||1),t1.z/(d||1),8,'slam');n++}}if(n){G.combo+=n;G.comboT=3;G.hs=.08}const a=P.atk;if(a&&a.id==='slam'){a.hitT=a.t;a.dur=a.t+.5;a.air=false;a.done=true;P.vel.set(0,0,0)}}

// ---------- drone: near enough and in the air, attack fires a short line and pulls Calder into it
function droneStrike(dt){const I=input.now,s=G.strike;const d=drone.pos.distanceTo(P.pos);G.reach=d<19&&drone.active;
  if(s){s.t+=dt;const k=cl(s.t/s.dur);t1.copy(drone.pos);t1.y-=.3;P.pos.lerpVectors(s.from,t1,k*k*(3-2*k));P.vel.copy(t1).sub(s.from).multiplyScalar(1/s.dur);if(k>=1){G.strike=null;P.atk=null;P.frozen=false;P.mode='air';P.jumpT=0;P.vel.copy(drone.vel).multiplyScalar(.75);P.vel.y=Math.max(P.vel.y,0)+10;drone.hit(1);fx.hit(t1,false);sfx('droneHit',1);G.slow=.45;G.hs=.09;G.shake=.6;input.rumble(1,.8,180);G.score+=150;hud.toast(drone.hp>0?drone.hp+' more':'Got it')}return true}
  if(I.attackP&&G.reach&&(P.mode==='air'||P.mode==='swing'||P.mode==='perch'||P.mode==='ground')){if(P.mode==='swing')PL.release(false);G.strike={t:0,dur:cl(d/48,.14,.4),from:P.pos.clone()};P.mode='air';P.atk={id:'kick',t:0,dur:.5,hitT:G.strike.dur,air:true};sfx('fire',1);sfx('whoosh',.8);return true}return false}

// ---------- missions
import {openSetup} from './padsetup.js';
const jk=k=>(G.jade?'j.':'')+k;
function pickHero(h){G.jade=h==='jadrik';if(G.state==='menu')hero.setVisible(h==='calder')}
const hud=createHud(store,{start,hero:pickHero,resume,padsetup(right){if(G.state==='play')pause();openSetup(input,()=>window.dispatchEvent(new Event('cl-padset')),right)},input:()=>input,menu,restart(){start(G.duel?'duel':G.story?'story':G.mode)},first(){if(G.story){store.set(jk('story.at'),0);store.set(jk('story.lost'),0);start('story')}else{store.set(jk('duel.round'),1);TM.mind.forget();start('duel')}},setting,pause,ui:k=>{A.initAudio();A.sfx(k==='ok'?'uiOk':k==='punch'?'uiPunch':'ui',1)}});
function nextArena(){let best=null,bd=1e9;for(const a of city.arenas){if(a===G.arena||G.seen.has(a))continue;const d=Math.abs(Math.hypot(a.x-P.pos.x,a.z-P.pos.z)-190);if(d<bd){bd=d;best=a}}if(!best){G.seen.clear();best=city.arenas[Math.random()*city.arenas.length|0]}G.arena=best;G.seen.add(best);G.stage='go'}
function start(mode){console.info('start '+mode);if(mode==='titan'||mode==='duel'||mode==='story')TM.setHero(hud.who()==='jadrik'?'jadrik':'ashgar');TM.preview(0,null);console.info('hero '+hud.who());G.duel=mode==='duel';G.story=mode==='story';G.storyEnd='';if(G.duel||G.story)mode='titan';A.initAudio();foes.clear();drone.stop();Object.assign(G,{mode,state:'play',time:0,combo:0,comboT:0,comboBest:0,score:0,swings:0,tricks:0,chainBest:0,topSpeed:0,wave:0,arena:null,seen:new Set(),stage:'',crit:0,lost:0,slam:false,buf:null,strike:null,over:0,slow:0,ts:1,tut:0,tutT:0,left:180});P.hp=100;P.dead=false;P.frozen=false;P.chain=0;const s=city.spawn;PL.reset(tmp.set(s.x,s.y+HIP,s.z));P.yaw=cy.yaw=s.yaw;cy.pitch=-.12;cy.snap=true;
  const ti=mode==='titan';hero.setVisible(!ti);if(ti)TM.start(G.duel?{level:store.get(jk('duel.round'),1),ease:1-.1*Math.min(3,store.get(jk('duel.lost'),0)),onWin(n){store.set(jk('duel.round'),n);store.set(jk('duel.lost'),0);hud.best('duel',n,'Round '+n)}}:null,G.story?ST:null);else TM.stop();if(mode==='fight'){G.wave=1;nextArena()}if(mode==='chase'){drone.start(P);hud.toast('Catch the drone','Get close, then attack')}A.music(mode);hud.screen('play',{mode});input.releaseAll()}
function resume(){if(G.state!=='pause')return;G.state='play';hud.screen('play',{mode:G.mode});A.music(G.mode);A.initAudio();input.releaseAll()}
function menu(){freeBest();A.quiet();G.state='menu';G.mode='menu';TM.stop();hero.setVisible(hud.who()==='calder');foes.clear();drone.stop();P.dead=false;P.hp=100;const s=city.spawn;PL.reset(tmp.set(s.x,s.y+HIP,s.z));P.yaw=s.yaw;cy.yaw=s.yaw+2.5;hud.screen(first_?'heroes':'menu');first_=false;A.music('menu')}
let first_=true;
function pause(){if(G.state!=='play')return;G.state='pause';freeBest();hud.screen('pause',{mode:G.mode});input.releaseAll();A.quiet();A.music('off')}
function results(win){G.state='results';input.releaseAll();A.quiet();const sc=Math.round(G.score),t=G.time,mm=Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0'),kmh=Math.round(G.topSpeed*3.6)+' km/h';
  const rows=G.mode==='fight'?[['Fights won',(win?4:G.wave-1)+' of 4'],['Longest combo',G.comboBest],['Time',mm],['Top speed',kmh]]:[['Drone hits',(3-Math.max(0,drone.hp))+' of 3'],['Cables fired',G.swings],['Tricks',G.tricks],['Top speed',kmh]];
  if(G.duel){const u=TM.duel,q=TM.st;store.set(jk('duel.lost'),store.get(jk('duel.lost'),0)+1);hud.screen('results',{mode:'duel',win:false,title:(u.st==='fight'?TM.V.E.def.name+' wins':'The light goes out'),rows:[['Round',u.L],['Beaten this time',u.won],['Buildings lost',q.lots],['Time',mm]].map(([label,value])=>({label,value:String(value)})),best:{value:u.L,text:'Round '+u.L,better:'high'}});A.sfx('lose',.8);A.music('menu');return}
  if(G.story){const u=ST.st,q=TM.st,end=G.storyEnd==='end';if(!end)store.set(jk('story.lost'),store.get(jk('story.lost'),0)+1);hud.screen('results',{mode:'story',win:end,title:end?'The last light holds':u.fail||'The light goes out',rows:[['Mission',(u.i+1)+' of 10'],['Name',MISSIONS[u.i]],['Buildings lost',q.lots],['Time',mm]].map(([label,value])=>({label,value:String(value)}))});A.sfx(end?'win':'lose',.8);A.music('menu');return}
  if(G.mode==='titan'){const q=TM.st,n=x=>Math.round(x).toLocaleString('en-US');hud.screen('results',{mode:'titan',win:true,title:G.jade?'The green light goes out':'The fire goes out',rows:[['Damage',n(q.damage)],['Buildings',q.lots],['Vehicles',q.cars],['Longest streak',q.best],['Time',mm]].map(([label,value])=>({label,value:String(value)})),best:{value:q.damage,text:n(q.damage),better:'high'}});A.sfx('lose',.8);A.music('menu');return}
  hud.screen('results',{mode:G.mode,win,title:win?(G.mode==='fight'?'Docks cleared':'Drone down'):(G.mode==='fight'?'Beaten back':'It got away'),rows:rows.map(([label,value])=>({label,value:String(value)})),best:G.mode==='fight'?{value:sc,text:sc+' points',better:'high'}:win?{value:t,text:mm,better:'low'}:undefined});A.sfx(win?'win':'lose',1);A.music('menu')}
function freeBest(){if(G.mode==='titan'&&!G.duel&&!G.story&&TM.st.damage>0)hud.best('titan',TM.st.damage,Math.round(TM.st.damage).toLocaleString('en-US'));if(G.mode==='free'){const k=Math.round(G.topSpeed*3.6);if(k>30)hud.best('free',k,k+' km/h')}}
function setting(k,v){if(k==='volume')A.setVolume(v);if(k==='flow')P.flow=!!v;if(k==='gfx')view.setMode(v,city);if(k==='music')A.musicOn(v);if(k==='aim'||k==='fly'||k==='suit'||k==='cape')TM.set(k,v)}
P.flow=!!store.get('flow',true);
const HINTS=[['Jump with {A}, then hold {RT} to fire a cable','Tap {Jump}, then hold {Swing} in the air to fire a cable',()=>G.swings>0],['Let go of {RT} as you rise to fly further','Let go of {Swing} as you rise to fly further',()=>G.swings>2],['Press {A} on a swing to leap off it','Tap {Jump} on a swing to leap off it',()=>P.jumpT<.1&&G.swings>3],['Hold {RB} to shorten the cable and speed up','Hold {Reel} to shorten the cable and speed up',()=>P.reeling],['Press {LT} to pull yourself to the marked ledge','Tap {Zip} to pull yourself to the marked ledge',()=>P.mode==='zip'],['Hold {RT} against a wall to run up it','Hold {Swing} against a wall to run up it',()=>P.mode==='wall'&&P.wallRun]];
function mission(dt){if(G.over>0){G.over-=dt;if(G.over<=0)return results(G.stage==='won')}
  if(G.mode==='free'&&!store.get('tutDone',false)){const h=HINTS[G.tut];if(h){if(!G.tutOn){G.tutOn=true;G.tutT=0;hud.hint(h[0],h[1])}G.tutT+=dt;if(h[2]()&&G.tutT>1||G.tutT>25){G.tut++;G.tutOn=false}}else{store.set('tutDone',true);hud.hint()}}
  if(G.mode==='fight'&&!P.dead&&!G.over){const a=G.arena,d=Math.hypot(a.x-P.pos.x,a.z-P.pos.z),dy=Math.abs(P.pos.y-HIP-a.y);if(G.stage==='go'&&d<a.r+4&&dy<14){G.stage='fight';foes.start(a,G.wave);hud.toast('Fight '+G.wave,'Clear them out')}
    else if(G.stage==='fight'&&foes.alive()===0){G.stage='clear';G.pause=1.6;G.score+=250*G.wave;G.slow=1.1;sfx('chain',1)}else if(G.stage==='clear'&&(G.pause-=dt)<=0){if(G.wave>=4){G.stage='won';G.over=.6}else{G.wave++;P.hp=Math.min(100,P.hp+45);nextArena();hud.toast('Clear','Next fight marked')}}
    if(G.stage==='go')P.hp=Math.min(100,P.hp+dt*4)}
  if(G.mode==='chase'&&G.stage!=='won'){G.left-=dt;const d=drone.pos.distanceTo(P.pos);G.lost=d>190?G.lost+dt:0;if((G.lost>12||G.left<=0)&&!G.over){G.over=1.2;hud.toast('It got away','')}}
  if(P.pos.y<HIP+.3&&city.isWater&&city.isWater(P.pos.x,P.pos.z)){sfx('landHard',.6);fx.dust(P.pos,16,4);PL.reset();cy.snap=true;hud.toast('','Back to dry land')}
  G.away=false;if(G.mode==='fight'&&G.stage==='fight'){const a=G.arena;G.away=Math.hypot(a.x-P.pos.x,a.z-P.pos.z)>a.r+4||Math.abs(P.pos.y-HIP-a.y)>16}
  if(P.mode==='swing'||P.mode==='air')G.score+=dt*Math.max(0,P.speed-14)*(G.mode==='free'?.6:.12)}

// ---------- camera
function camera(dt,I){const lk=I.lookActive||Math.abs(I.lx)+Math.abs(I.ly)>.0006;cy.idle=lk?I.source==='pad'?-1:0:cy.idle+dt;   // after the right stick the view stays put a second longer
  cy.yaw-=I.lx;cy.pitch=cl(cy.pitch+I.ly,-1.15,1.1);const v=P.vel,hs=Math.hypot(v.x,v.z),fight=G.mode==='fight'&&G.stage==='fight'&&P.mode==='ground';
  if(I.resetP){cy.idle=9;cy.turn=.35}cy.turn=(cy.turn||0)-dt;
  if(P.mode!=='wall'&&!fight&&hs>4&&(cy.idle>.45||cy.turn>0))cy.yaw+=angd(cy.yaw,Math.atan2(v.x,v.z))*(1-Math.exp(-dt*(cy.turn>0?12:lerp(.6,P.flow&&P.mode!=='ground'?3.4:2,cl(hs/30)))*smooth(.45,1.1,cy.idle)));
  else if(P.mode==='wall'&&cy.idle>.8)cy.yaw+=angd(cy.yaw,Math.atan2(-P.wallN.x,-P.wallN.z))*(1-Math.exp(-dt*1.4));
  if(cy.idle>.6){const fl=P.flow&&P.mode!=='ground'&&P.mode!=='wall'&&hs>8,w=P.mode==='wall'&&P.wallRun?.42:P.mode==='ground'?-.13:fl?cl(Math.atan2(v.y,hs)*.5-.07,-.72,.24):cl(v.y*.012-.1,-.6,.16);cy.pitch=damp(cy.pitch,w,fl?2.3:1.3,dt)}
  const sp=cl(P.speed/42),D=fight?5.4:lerp(4.5,P.flow?6.1:7.6,smooth(0,1,sp))*(P.mode==='perch'?1.1:1);cy.dist=damp(cy.dist,D,3,dt);
  tmp.copy(P.pos);tmp.y+=.62;if(cy.snap){cy.look.copy(tmp);cy.snap=false}
  // the hero runs a little ahead of the camera when he accelerates, so speed can be felt
  const L=cy.look;{const kx=P.flow?lerp(16,19,sp):lerp(16,24,sp),ky=P.flow?lerp(13,14,sp):lerp(13,20,sp);L.x=damp(L.x,tmp.x,kx,dt);L.y=damp(L.y,tmp.y,ky,dt);L.z=damp(L.z,tmp.z,kx,dt)}t2.copy(L).sub(tmp);const mlag=P.flow?2.1:1.5;if(t2.length()>mlag)L.copy(tmp).addScaledVector(t2.normalize(),mlag);
  const cp=Math.cos(cy.pitch),fx_=Math.sin(cy.yaw)*cp,fy=Math.sin(cy.pitch),fz=Math.cos(cy.yaw)*cp;t1.set(-fx_,-fy,-fz);
  // over the shoulder, and never inside a wall
  const rx=-Math.cos(cy.yaw),rz=Math.sin(cy.yaw),so=lerp(.55,.15,sp);t3.set(L.x+rx*so,L.y+.25,L.z+rz*so);let d=cy.dist;if(city.ray(t3,t1,d+.5,ho))d=Math.max(.9,ho.t-.4);cy.real=cy.real===undefined?d:d<cy.real?damp(cy.real,d,26,dt):damp(cy.real,d,4,dt);cam.position.copy(t3).addScaledVector(t1,cy.real);if(cam.position.y<.35)cam.position.y=.35;
  cy.pos.copy(cam.position);G.shake=Math.max(0,G.shake-dt*1.9);const s=G.shake*G.shake,tt=G.time*38;const lat=(v.x*rx+v.z*rz);cy.roll=damp(cy.roll,P.flow&&(P.mode==='swing'||P.mode==='air')?cl((P.turn||0)*.115,-.17,.17):P.mode==='swing'?cl(-lat*.006,-.13,.13):0,3.5,dt);cy.kick=damp(cy.kick||0,0,3.2,dt);
  cam.rotation.order='YXZ';cam.rotation.set(cy.pitch+Math.sin(tt*1.3)*s*.05-.03,cy.yaw+Math.PI+Math.sin(tt*1.7+1)*s*.05,cy.roll+Math.sin(tt)*s*.04);
  cy.fov=damp(cy.fov,lerp(60,P.flow?88:84,smooth(.1,1,sp))+(cy.kick||0)+P.dive*6+(P.mode==='zip'?8:0)-(G.slow>0?6:0),4,dt);cam.fov=cy.fov;cam.updateProjectionMatrix();cam.updateMatrixWorld()}
const ho={};
// menu: the hero stands on the right, the street and the sun behind him
let mt=0,mo_=.25;function menuCam(dt){mt+=dt;const a=P.yaw+.62+Math.sin(mt*.11)*.16,h=innerWidth/innerHeight;t1.copy(P.pos);cam.position.set(t1.x+Math.sin(a)*2.9,t1.y+.42,t1.z+Math.cos(a)*2.9);tmp.set(t1.x,t1.y+.36,t1.z);const y=Math.atan2(tmp.x-cam.position.x,tmp.z-cam.position.z);cam.fov=46;cam.rotation.order='YXZ';cam.rotation.set(-.02,y+Math.PI+Math.atan(Math.tan(.401)*h)*(mo_=damp(mo_,document.body.dataset.page==='heroes'?.25:.45,5,dt)),0);cam.updateProjectionMatrix();cam.updateMatrixWorld()}

// ---------- one frame
const hd={mode:'',target:null,zip:null,anchor:null,danger:null},mk={target:{},zip:{},anchor:{},danger:{}},H0=V(),H1=V();
function mark(p,o,edge){t1.copy(p).project(cam);const w=innerWidth,h=innerHeight,front=t1.z<1;let x=(t1.x*.5+.5)*w,y=(.5-t1.y*.5)*h,on=front&&x>30&&x<w-30&&y>30&&y<h-30;if(!on&&!edge)return null;if(!on){let dx=t1.x*(front?1:-1),dy=-t1.y*(front?1:-1);if(!front&&Math.abs(dy)<.2)dy=1;const k=Math.min((w/2-46)/Math.max(1e-3,Math.abs(dx)*w/2),(h/2-46)/Math.max(1e-3,Math.abs(dy)*h/2));x=w/2+dx*w/2*k;y=h/2+dy*h/2*k;o.edge=Math.atan2(dy*h,dx*w)}else o.edge=null;o.x=x;o.y=y;o.on=on;return o}
function tick(dt,draw=true){const I=input.poll(dt);input.now=I;
  if(I.pauseP&&G.state==='play'){pause();return}
  if(G.state==='pause'||G.state==='results'||G.state==='loading'){if(draw)view.render(dt,G.mode==='titan'?TM.PP:P,G,true);return}
  G.hs-=dt;G.slow-=dt;G.ts=damp(G.ts,G.over>0&&(P.dead||TM.S.dead)?.3:G.slow>0?.32:1,G.slow>0?18:7,dt);const wdt=dt*(G.hs>0?.05:G.ts);G.time+=wdt;U.time.value+=wdt;
  if(G.state==='menu'){P.time+=dt;const h_=hud.who();if(h_==='calder')hero.update(dt,P);TM.preview(dt,h_==='calder'?null:h_,tmp.set(P.pos.x,P.pos.y-HIP,P.pos.z),P.yaw);menuCam(dt);view.cable(P,null,dt);city.update(dt,cam.position);view.render(dt,P,G);return}
  if(G.mode==='titan'){TM.tick(dt,wdt,I);if(G.over>0){G.over-=dt;if(G.over<=0){TM.PP.speed=0;return results(false)}}TM.hudData(hd);hud.update(hd);if(draw)view.render(dt,TM.PP,G);return}
  if(!P.dead){if(G.mode==='chase'?!droneStrike(wdt):true)combat(wdt)}else P.atk=null;
  if(!G.strike){I.trick=I.trick;PL.update(wdt,I,cy)}else{P.time+=wdt;P.speed=P.vel.length()}
  G.topSpeed=Math.max(G.topSpeed,P.speed);foes.update(wdt,P);if(drone.active||G.mode==='chase')drone.update(wdt,P);
  hero.update(wdt,P);camera(dt,I);
  let line=null;if(P.mode==='swing')line={k:1,to:P.anchor};else if(P.shot)line={k:cl(P.shot.t/P.shot.dur),to:P.shot.to};else if(P.mode==='zip')line={k:1,to:P.zipTo,zip:true};else if(G.strike)line={k:1,to:drone.pos,zip:true};
  if(line)hero.hand(line.zip?1:P.hand,H0);view.cable(P,line,wdt,H0);
  fx.update(wdt,P,cam);city.update(wdt,cam.position);if(G.state==='play')mission(wdt);if(G.state!=='play'){view.render(dt,P,G);return}
  A.tension(P.mode==='swing'?P.tension/55:0);A.reeling(P.mode==='swing'&&P.reeling?1:0);A.scrape(P.skim&&P.mode==='swing'?.4:0);if(G.mode==='chase')A.drone(drone.pos.distanceTo(P.pos),drone.active);A.musicEnergy(G.mode==='fight'?(G.stage==='fight'?.5+foes.alive()*.07:.25):cl(P.speed/38));
  A.wind(P.mode==='ground'||P.mode==='perch'?P.speed*.3:P.speed);
  // hud
  const air=P.mode!=='ground'&&P.mode!=='perch';input.context(G.mode==='fight'&&G.stage==='fight'&&P.pos.y-HIP-P.floorY<4?'fight':G.mode==='chase'&&G.reach?'fight':air?'air':'ground');
  hd.mode=G.mode;hd.speed=P.speed;hd.height=P.pos.y-HIP;hd.hp=P.hp;hd.combo=G.combo;hd.score=Math.round(G.score);hd.time=G.mode==='chase'?G.left:G.time;hd.wave=G.wave;hd.foes=foes.alive();hd.droneHp=G.mode==='chase'?cl(drone.hp/3):undefined;
  let tp=null;if(G.mode==='fight'&&(G.stage==='go'||G.away))tp=t2.set(G.arena.x,G.arena.y+2,G.arena.z);else if(G.mode==='chase'&&drone.active)tp=t2.copy(drone.pos);
  hd.target=tp?mark(tp,mk.target,true):null;if(hd.target){hd.target.dist=tp.distanceTo(P.pos);hd.target.hot=G.mode==='chase'&&G.reach}
  hd.zip=P.zipMark.ok&&P.mode!=='zip'&&!(G.stage==='fight'&&!air)?mark(t2.copy(P.zipMark.p).setY(P.zipMark.p.y-HIP),mk.zip,false):null;
  hd.anchor=null;if(P.mode==='air'&&!P.shot){if(P.preview.ok){hd.anchor=mark(P.preview.p,mk.anchor,false);if(hd.anchor)hd.anchor.ok=true}else{mk.anchor.x=innerWidth/2;mk.anchor.y=innerHeight*.3;mk.anchor.ok=false;hd.anchor=mk.anchor}}
  const dg=G.stage==='fight'?foes.danger():null;hd.danger=null;if(dg){t2.copy(dg.pos).y+=2.15;hd.danger=mark(t2,mk.danger,true);if(hd.danger)hd.danger.t=dg.warnT}
  hd.cross=hd.lock=null;hd.alert=hd.damage=hd.carry=undefined;hd.objective=G.mode==='fight'?(G.stage==='go'?'Go to '+(G.arena.name||'the fight'):G.away?'Go back to the fight':G.stage==='fight'?'Defeat the Ropers':'Clear'):G.mode==='chase'?(G.reach?'Attack now':'Catch the drone'):'';hud.update(hd);
  if(draw)view.render(dt,P,G)}
const TM=createTitanMode({store,scene,cam,city,tex:foes._kit?.tex,view,A,hud,input,G,cy,sfx,mark});
const ST=createStory({scene,city,TM,hud,sfx,S:TM.S,store,ring:TM.ring,mark,cy,G});
const IDLE={lx:0,ly:0,mx:0,my:0};

// ---------- start
// Android drops the click after a slow press (it takes it for a long press), so buttons act when the finger lifts
{let dn=null,at=-1e9;addEventListener('pointerdown',e=>{dn=e.pointerType==='touch'&&e.target.closest?e.target.closest('button'):null},true);
  addEventListener('pointerup',e=>{const b=dn;dn=null;if(!b||e.pointerType!=='touch')return;const u=document.elementFromPoint(e.clientX,e.clientY);if(!u||u.closest('button')!==b)return;at=performance.now();b.click()},true);
  addEventListener('click',e=>{if(e.isTrusted&&performance.now()-at<900){e.stopImmediatePropagation();e.preventDefault()}},true)}
let backT=0;window.onAppBack=()=>{const p=document.body.dataset.page;if(G.state==='menu'&&(p==='heroes'||!p))return 1;input.back();return 0};
let blurT=0;addEventListener('blur',()=>{input.releaseAll();clearTimeout(blurT);blurT=setTimeout(()=>{if(!document.hasFocus()&&G.state==='play'){input.why='another window';pause()}},input.pad.on?450:0)});document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();A.sleepAudio(document.hidden)});
TM.set('aim',store.get('aim',2));TM.set('fly',store.get('fly','easy'));TM.set('suit',store.get('suit','blue'));TM.set('cape',store.get('cape','ash'));A.setVolume(store.get('volume',.8));A.musicOn(store.get('music',true));view.setMode(store.get('gfx','auto'),city);hud.screen('loading');
window.__g={ST,store,TM,G,P,PL,city,hero,foes,drone,cy,cam,view,input,hud,start,pause,menu,tick,gl,scene,T};
let last=0;function loop(t){requestAnimationFrame(loop);const dt=Math.min(.05,(t-last)/1000||.016);view.measure(t-last,G.state==='play');last=t;tick(dt)}
Promise.race([document.fonts?.ready,new Promise(r=>setTimeout(r,1500))]).then(()=>{hero.update(.016,P);view.warm(city);menu();window.__ready=true;console.info('ready');if(!window.__test)requestAnimationFrame(t=>{last=t;loop(t)})});
