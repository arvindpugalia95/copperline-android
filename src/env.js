// Shared light, colour and haze. Every material in the world goes through haze() so the parts look like one picture.
import * as T from 'three';
export const SUN=new T.Vector3(-.62,.235,-.75).normalize();           // direction TOWARDS the sun, low in the north-west
export const C={sun:new T.Color('#ffb46e'),sky:new T.Color('#8fa3c4'),ground:new T.Color('#6b4a3e'),
  hazeFar:new T.Color('#e0966a'),hazeSun:new T.Color('#ffcf8a'),hazeAway:new T.Color('#8d83a3'),copper:new T.Color('#c8743a'),line:new T.Color('#ff9a4a')};
export const U={time:{value:0},sunDir:{value:SUN},hazeFar:{value:C.hazeFar},hazeSun:{value:C.hazeSun},hazeAway:{value:C.hazeAway},hazeD:{value:.00165},depthT:{value:null},depthOn:{value:0},res:{value:new T.Vector2(1,1)},nf:{value:new T.Vector2(.12,2600)}};
/** soft edges of dust and fire against walls: uses the depth of the last frame when the picture step provides it */
export const SOFT_GLSL='uniform sampler2D depthT;uniform float depthOn;uniform vec2 res,nf;float softEdge(float w){if(depthOn<.5)return 1.;float z=texture2D(depthT,gl_FragCoord.xy/res).r;if(z>=1.)return 1.;float L=nf.x*nf.y/(nf.y-z*(nf.y-nf.x));return clamp((L-1./gl_FragCoord.w)/w,0.,1.);}\n';
export const HAZE_GLSL=`
uniform vec3 sunDir,hazeFar,hazeSun,hazeAway;uniform float hazeD;
vec3 applyHaze(vec3 col,vec3 wp,vec3 cam){vec3 d=wp-cam;float L=length(d);d/=max(L,.001);
 float hy=max(0.,(wp.y+cam.y)*.5);float dens=hazeD*(.45+.9*exp(-hy*.016));float a=1.-exp(-L*dens);a=min(a,.94);
 float s=max(0.,dot(d,sunDir));vec3 h=mix(hazeAway,hazeFar,smoothstep(-.5,.7,dot(normalize(d.xz+1e-4),normalize(sunDir.xz))));h=mix(h,hazeSun,pow(s,6.)*.85);return mix(col,h,a);}`;
/** Adds the shared haze to a built-in three.js material (Standard, Lambert, Basic...). Works with instancing and skinning. `extra(shader)` may patch further. */
export function haze(m,extra){m.fog=false;const old=m.onBeforeCompile;m.onBeforeCompile=(s,r)=>{Object.assign(s.uniforms,{sunDir:U.sunDir,hazeFar:U.hazeFar,hazeSun:U.hazeSun,hazeAway:U.hazeAway,hazeD:U.hazeD,uTime:U.time});
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vHazeP;').replace('#include <project_vertex>','#include <project_vertex>\n{vec4 hw=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nhw=instanceMatrix*hw;\n#endif\nvHazeP=(modelMatrix*hw).xyz;}');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vHazeP;uniform float uTime;'+HAZE_GLSL).replace('#include <opaque_fragment>','#include <opaque_fragment>\ngl_FragColor.rgb=applyHaze(gl_FragColor.rgb,vHazeP,cameraPosition);');
  extra&&extra(s,r)};if(extra)m.customProgramCacheKey=()=>'hz'+extra.toString().length+(m.name||'');return m}
