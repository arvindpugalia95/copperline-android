// Painted dusk behind the real index.html; a tiny main loop so input, hud and audio can be driven from tests.
import {createInput} from '../../src/input.js';import {createHud,createStore} from '../../src/hud.js';import * as audio from '../../src/audio.js';
const c=document.getElementById('c'),g=c.getContext('2d');
function paint(){const w=c.width=innerWidth*2,h=c.height=innerHeight*2;let k=g.createLinearGradient(0,0,0,h);k.addColorStop(0,'#7f7f9e');k.addColorStop(.4,'#e09a72');k.addColorStop(.62,'#ffd596');k.addColorStop(.72,'#b9785a');k.addColorStop(1,'#3d2a2c');g.fillStyle=k;g.fillRect(0,0,w,h);
  k=g.createRadialGradient(w*.66,h*.55,0,w*.66,h*.55,h*.6);k.addColorStop(0,'#fff0c4');k.addColorStop(.12,'#ffdf9a');k.addColorStop(1,'#ffcf8a00');g.fillStyle=k;g.fillRect(0,0,w,h);
  for(let l=0;l<3;l++){g.fillStyle=['#b27a68','#7d5450','#4a3238'][l];for(let x=0,i=0;x<w;i++){const bw=(50+(i*37+l*51)%70)*(1+l*.5),bh=h*(.2+.1*l+((i*73+l*29)%50)/170);g.fillRect(x,h-bh,bw-4,bh);x+=bw}}}
paint();addEventListener('resize',paint);
const store=createStore(),log=[];const A=n=>(...a)=>log.push([n,...a]);
const hud=createHud(store,{input:()=>window.T&&T.input,start:m=>{log.push(['start',m]);hud.screen('play')},resume:()=>{log.push(['resume']);hud.screen('play')},menu:()=>{log.push(['menu']);hud.screen('menu')},restart:()=>{log.push(['restart']);hud.screen('play')},setting:A('setting'),pause:()=>{log.push(['pause']);hud.screen('pause')},ui:A('ui')});
const input=createInput(c,store);
window.T={hud,input,store,log,audio,step(n=1,dt=1/60){let o;const ev=[];for(let i=0;i<n;i++){o=input.poll(dt);for(const k in o)if(/P$|R$/.test(k)&&o[k])ev.push(k);if(o.pauseP)hud.screen('pause')}return{...o,ev}}};
hud.screen('menu');
// Build with node test/ui/build.mjs BEFORE every run of check.py: an old bundle passes old checks.
// Build with node test/ui/build.mjs BEFORE every run of check.py: an old bundle passes old checks.
// Build with node test/ui/build.mjs BEFORE every run of check.py: an old bundle passes old checks.
