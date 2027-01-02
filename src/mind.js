// The mind of the villains. It watches how the player fights and remembers it, on the phone itself, from fight to fight.
//   know[kind]  0..1  how well he knows one way to hit him. Grows when it is used again and again, fades when the player mixes
//   prof[kind]        what the player lives on, over all rounds: the next villain arrives prepared for it
//   worth[id]         how much each of his own attacks hurt THIS player, near and far: what works comes more often
//   guard             how often the player waits behind his guard: then come blows that break it
//   drift             where the player really goes compared with a straight line: he aims there
//   edge              the player wins fast and unhurt: up. He loses: down
import {cl,lerp} from './util.js';
export const KINDS=['beam','punch','slam','clap','car','dash','ice','volley'];
export const LABEL={beam:'beams',punch:'punches',slam:'slam',clap:'clap',car:'thrown cars',dash:'ramming',ice:'freeze',volley:'darts'};
// the same moves in the words of the green hero
const JL={...LABEL,beam:'minigun',punch:'fists',slam:'hammer',clap:'saw and ship',ice:'grip',volley:'rockets'},JT={beam:'the Minigun',punch:'Fist',slam:'Grab, his hand',clap:'the Ship or the Saw',car:'a thrown car',ice:'the Cage',volley:'Rockets'};
const TRY={beam:'Beams',punch:'Punch',slam:'Slam',clap:'Clap',car:'a thrown car',ice:'Freeze'};
const zero=()=>Object.fromEntries(KINDS.map(k=>[k,0]));
export function createMind(store){
  const M={know:zero(),use:zero(),prof:zero(),worth:{},guard:0,drift:{x:0,y:0,z:0},edge:0,smart:.3,level:1,told:{},fights:0};
  const key0=()=>(M.jade?'j.':'')+'duel.mind';M.jade=false;M.label=k=>(M.jade?JL:LABEL)[k];M.hero=j=>{M.jade=!!j;load()};
  const load=()=>{const o=store.get(key0(),null);Object.assign(M,{prof:zero(),worth:{},guard:0,edge:0,fights:0,drift:{x:0,y:0,z:0}});
    if(o&&typeof o==='object'){for(const k of KINDS)M.prof[k]=cl(+(o.prof||{})[k]||0);for(const k in o.worth||{})M.worth[k]=cl(+o.worth[k]||0,0,40);M.guard=cl(+o.guard||0);M.edge=cl(+o.edge||0,-.25,.5);M.fights=+o.fights||0;for(const k of['x','y','z'])M.drift[k]=cl(+(o.drift||{})[k]||0,-9,9)}};
  const save=()=>{const r=v=>Math.round(v*1000)/1000,m=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,r(v)]));store.set(key0(),{prof:m(M.prof),worth:m(M.worth),guard:r(M.guard),edge:r(M.edge),fights:M.fights,drift:m(M.drift)})};
  load();
  /** a new villain. In the story he is never sharper than `cap` */
  M.begin=(level,cap=1)=>{M.level=level;M.smart=cl(.28+.07*(level-1)+M.edge*.5,.15,cap);const carry=Math.min(.7,.10+.07*(level-1))*(cap<1?.5:1);for(const k of KINDS){M.know[k]=M.prof[k]>.2?Math.min(.6,M.prof[k]*1.2*carry):0;M.use[k]=0}M.told={};return M.best(M.prof)};
  /** the kind the player uses most, or '' */
  M.best=o=>{let b='',v=.3;for(const k of KINDS)if(o[k]>v){v=o[k];b=k}return b};
  /** a hit of `part` of his full health. Returns what is left of it after all he has learned */
  M.took=(kind,part)=>{if(!(kind in M.know))return 1;M.use[kind]+=part;const r=part*lerp(6.5,11,M.smart),k=M.know[kind]<.2?1.35:1.06-.86*M.know[kind];for(const q of KINDS)M.know[q]=q===kind?Math.min(.97,M.know[q]+r*(1-M.know[q])):Math.max(0,M.know[q]-r*.3);return k};
  M.tick=dt=>{for(const k of KINDS)M.know[k]=Math.max(0,M.know[k]-dt*.012)};
  /** kinds he knows by now, and what would still surprise him */
  M.known=()=>KINDS.filter(k=>M.know[k]>.5);
  M.advice=res=>Object.keys(M.jade?JT:TRY).filter(k=>(res[k]??1)>.5).sort((a,b)=>M.know[a]-M.know[b]||(a==='beam')-(b==='beam')).slice(0,2).map(k=>(M.jade?JT:TRY)[k]).join(' or ');
  // ---- his own attacks: near and far are two different things
  const key=(id,far)=>id+(far?'+':'');
  M.weight=(id,far)=>{const v=M.worth[key(id,far)];return v===undefined?1.15:lerp(1,cl(.25+v/7,.25,2.6),.35+.65*M.smart)};
  M.reward=(id,far,v)=>{const k=key(id,far),o=M.worth[k];M.worth[k]=o===undefined?lerp(6,v,.5):lerp(o,v,.28)};
  M.sawGuard=g=>{M.guard=lerp(M.guard,g?1:0,.16)};
  M.missed=(x,y,z)=>{const q=M.drift;q.x=cl(lerp(q.x,x,.14),-9,9);q.y=cl(lerp(q.y,y,.14),-4,4);q.z=cl(lerp(q.z,z,.14),-9,9)};
  /** the fight is over: keep what was seen */
  M.end=(won,time,hp)=>{let s=0;for(const k of KINDS)s+=M.use[k];if(s>.05)for(const k of KINDS)M.prof[k]=lerp(M.prof[k],M.use[k]/s,M.fights?.45:.9);M.fights++;
    if(won)M.edge=Math.min(.5,M.edge+(time<50?.07:time<90?.03:0)+(hp>70?.05:hp>40?.02:0));else M.edge=Math.max(-.25,M.edge-.12);save()};
  M.forget=()=>{store.set(key0(),null);load()};
  return M}
