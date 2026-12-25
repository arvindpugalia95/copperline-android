import * as T from 'three';
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),cl=(v,a=0,b=1)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,rr=(a,b)=>a+Math.random()*(b-a);
export const damp=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt)),angd=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a)),smooth=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)};
export const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
export function canvas(w,h,f){const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);return c}
