// a player who thinks: guards late, flies out of crushing blows, mixes his moves, breaks shields with freeze or the slam. He should win the early rounds and get real trouble later.
const out=[];const T=g.T,V3=T.Vector3,d=new V3(),RE=window.REACT||.22;g.TM.mind.forget();
for(const L of window.LV||[1,2,3,4,5,6,7,8,10,13,16]){g.menu();g.start('duel');const V=g.TM.V,E=V.E,S=g.TM.S,M=g.TM.mind;g.TM.start({level:L,ease:1,onWin(){}});let t=0,n=0,plan='go',pt=0,tl=0,gd=0,bad=0,used={},pu=0,br=0,crush=0,last='';const cnt={};
 while(t<240&&g.TM.duel.st!=='won'&&!S.dead){run(1,()=>{if(!E.alive)return{};d.copy(E.pos).sub(S.pos);const D=d.length(),yaw=Math.atan2(d.x,d.z),p=Math.asin(d.y/D),dy=Math.atan2(Math.sin(yaw-g.cy.yaw),Math.cos(yaw-g.cy.yaw));
   const I={lx:-dy*.07,ly:(p-g.cy.pitch)*.07,source:'pad'};tl=E.st==='tele'||E.st==='do'&&E.t<1.2?tl+1/60:0;pt-=1/60;
   if(tl>RE&&E.crush||E.last==='nova'&&tl>RE||S.hp<22&&D<14&&E.st!=='move'){I.swing=true;I.my=.1;I.mx=1;I.jump=S.mode==='ground';I.jumpP=I.jump&&n%30===0;return I}
   if(tl>RE&&tl<1.4&&D<45&&E.frozen<=0){if(tl>RE&&tl<RE+1.1){I.dive=true;return I}}
   if(pt<=0){pt=.9+Math.random()*.7;const o=[['beam',D<70&&S.heat<.35&&!S.hotLock&&(E.def.res.beam||1)>.3],['punch',D<12],['slam',S.pos.y-S.floorY>5&&D<15],['ice',D<22&&E.def.id!=='sleetmar']].filter(q=>q[1]).map(q=>q[0]);if(E.gd>.4){plan=D<22&&E.def.id!=='sleetmar'?'ice':D<15&&S.pos.y-S.floorY>4?'slam':'go'}else{o.sort((a,b)=>M.know[a]-M.know[b]+Math.random()*.4-.2);plan=o[0]||'go'}cnt[plan]=(cnt[plan]||0)+1}
   if(E.gd>.5&&(plan==='beam'||plan==='punch'))plan=D<22&&E.def.id!=='sleetmar'?'ice':'go';
   if(plan==='beam'){I.zip=S.heat<.9;I.mx=.5}else if(plan==='punch'){I.my=.6;I.attackP=n%11===0}else if(plan==='slam'){I.heavyP=n%40===0}else if(plan==='ice'){I.trick=D<25;I.my=D>12?1:0}else{I.my=D>10?1:-.2;I.mx=.5;I.swing=D>22;if(S.mode==='ground')I.jump=I.jumpP=n%40<20}
   if(S.mode==='ground'&&plan!=='ice')I.jump=I.jumpP=n%40<20;return I});t+=1/60;n++;if(!Number.isFinite(S.pos.x+E.pos.x+E.pos.y+E.hp+M.drift.x+M.drift.y+M.drift.z))bad++;if(E.gd>.5)gd++;if(E.crush&&E.st==='tele')crush++;if(E.last!==last){last=E.last;used[last]=(used[last]||0)+1}}
 out.push([L,E.def.name,S.dead?'LOST':g.TM.duel.st==='won'?'WON':'open',t.toFixed(0)+'s','hero',S.hp|0,'boss',Math.round(100*E.hp/E.max),'smart',M.smart.toFixed(2),'edge',M.edge.toFixed(2),'guard%',Math.round(100*gd/n),'bad',bad,JSON.stringify(cnt),JSON.stringify(used)].join(' '))}
out.push(localStorage.getItem('copperline.duel.mind'));return out
