# python3 test/ui/check.py : fake pad, real touch points through CDP, keyboard, blur; prints FAIL lines
from playwright.sync_api import sync_playwright
U='file:///home/claude/cl/test/ui/out/ui.html';n=[0,0]
def ok(c,t):
  n[0 if c else 1]+=1
  if not c:print('FAIL',t)
PAD="window.G={index:0,connected:true,mapping:'%s',axes:%s,buttons:Array.from({length:%d},()=>({value:0,pressed:false}))};navigator.getGamepads=()=>[window.G&&G.connected?G:null,null];window.B=(i,v)=>{G.buttons[i]={value:v,pressed:v>.5}};"
with sync_playwright() as p:
  b=p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  def page(init=None,touch=True,w=915,h=412):
    c=b.new_context(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch);g=c.new_page();g.on('pageerror',lambda e:ok(False,'page error '+str(e)))
    if init:g.add_init_script(init)
    g.goto(U);return g
  st=lambda g,k=1:g.evaluate(f'T.step({k})')
  # ---- pad, standard mapping
  g=page(PAD%('standard','[0,0,0,0]',17));e=g.evaluate
  lab=lambda:e("(document.querySelector('.scr:not([hidden]) .sel')||{}).textContent||''")
  st(g);ok(lab().startswith('Free'),'menu first focus '+lab())
  def tap(i):e(f'B({i},1)');r=st(g);e(f'B({i},0)');st(g);return r
  tap(13);ok(lab().startswith('Dock'),'dpad down '+lab());tap(13);ok(lab().startswith('Drone'),'down2 '+lab());tap(13);ok(lab()=='Change hero','down3 '+lab());tap(15);ok(lab()=='Settings','right '+lab());tap(15);ok(lab()=='Buttons','right2 '+lab());tap(14);ok(lab()=='Settings','left '+lab())
  ok(e("document.body.dataset.source")=='pad','source pad');ok(e("getComputedStyle(document.activeElement).outlineStyle")=='solid','focus ring')
  tap(0);ok(e("document.body.dataset.page")=='settings','A opens settings');ok(lab().startswith('Touch camera'),'settings focus '+lab())
  tap(15);ok(abs(e("T.store.get('camSpeed')")-1.1)<1e-6,'slider right');tap(14);tap(14);ok(abs(e("T.store.get('camSpeed')")-.9)<1e-6,'slider left')
  tap(13);tap(13);tap(13);tap(15);ok(e("T.store.get('invertY')")is True,'toggle right');tap(0);ok(e("T.store.get('invertY')")is False,'A toggles')
  for _ in range(3):tap(13)
  ok(lab().startswith('Graphics'),'graphics '+lab());tap(15);ok(e("T.store.get('gfx')")=='low','gfx');tap(14)
  ok(e("T.log.filter(l=>l[0]=='setting').length")>=6,'setting actions')
  tap(1);ok(e("document.body.dataset.page")=='menu' and lab()=='Settings','B back keeps focus')
  tap(15);tap(0);ok(e("document.body.dataset.page")=='controls','controls open');e("document.querySelectorAll('#tabs button')[2].click()");ok('W A S D'in e("document.querySelector('#cbody').textContent"),'tabs by pad');tap(1)
  e("G.axes[1]=-1");st(g);ok(lab().startswith('Drone'),'stick up '+lab());e("G.axes[1]=1");st(g,60);e("G.axes[1]=0");st(g);tap(12);e("T.store.set('camSpeed',1)")
  for _ in range(6):
    if lab().startswith('Free'):break
    tap(12)
  e("B(0,1)");st(g);g.wait_for_timeout(330);ok(e("document.body.dataset.screen")=='play','start');r=st(g,3);ok(not r['jump'] and 'jumpP' not in r['ev'],'A held from the menu does not jump');e("B(0,0)");st(g)
  for i,k,h in ((0,'jumpP','jump'),(2,'attackP',None),(3,'heavyP',None),(1,'dodgeP','dive'),(6,'zipP',None),(11,'resetP',None),(4,None,'trick'),(5,None,'reel'),(7,None,'swing')):
    e(f'B({i},1)');r=st(g);ok((not k or k in r['ev']) and (not h or r[h]),f'press {i}');r=st(g,3);ok(not r['ev'] and (not h or r[h]),f'hold {i} {r["ev"]}');e(f'B({i},0)');r=st(g);ok(not h or not r[h],f'let go {i}');
    if i==0:ok('jumpR'in r['ev'],'jumpR')
  e("B(7,.3)");ok(not st(g)['swing'],'RT .3 off');e("B(7,.5)");ok(st(g)['swing'],'RT .5');e("B(7,.25)");ok(st(g)['swing'],'RT hysteresis');e("B(7,0)");st(g)
  e("G.axes=[.1,.05,.08,0]");r=st(g);ok(r['mx']==0 and r['lx']==0,'dead zone');e("G.axes=[0,-1,1,0]");r=st(g);r2=st(g,60);ok(abs(r['my']-1)<.01 and r['lx']>0 and r2['lx']>r['lx']*1.4,f"sticks {r['lx']} {r2['lx']}");e("G.axes=[0,0,0,-1]");ok(st(g)['ly']>0,'stick up looks up');e("T.store.set('invertY',true)");ok(st(g)['ly']<0,'invert');e("T.store.set('invertY',false);G.axes=[0,-1,0,0]")
  tap(10);ok(st(g)['sprint'],'L3 sprint');e("G.axes=[0,0,0,0]");ok(not st(g,40)['sprint'],'sprint ends when idle')
  e("B(7,1);B(0,1)");st(g);e("window.dispatchEvent(new Event('blur'))");r=st(g,3);ok(not r['swing'] and not r['jump'],'held through blur is ignored');e("B(7,0);B(0,0)");st(g);e("B(7,1)");ok(st(g)['swing'],'works again after blur');e("B(7,0)");st(g)
  e("B(9,1)");r=st(g);ok('pauseP'in r['ev'],'Start');e("T.hud.screen('pause')");st(g,5);ok(e("document.body.dataset.screen")=='pause','Start held does not unpause');e("B(9,0)");st(g);tap(9);ok(e("document.body.dataset.screen")=='play','Start resumes')
  e("B(7,1)");st(g);e("G.connected=false");r=st(g);ok(r['pauseP'] and not r['swing'],'unplug pauses');e("G.connected=true;B(7,0)");st(g);e("T.hud.screen('play')");tap(2);ok(e("T.input.source")=='pad','plug in again')
  # rumble
  e("window.R=[];G.vibrationActuator={playEffect:(t,o)=>{R.push([t,o]);return Promise.resolve()}};T.input.rumble(.7,.3,90)");ok(e("R.length&&R[0][0]=='dual-rumble'&&R[0][1].strongMagnitude==.7"),'rumble')
  # ---- non-standard pads
  g=page(PAD%('','[0,0,0,0,0,0,0,0]',17));e=g.evaluate;e("T.hud.screen('play')");st(g,3);e("G.axes[5]=1");r=st(g);ok(r['swing'],'android axis trigger 0..1');e("G.axes[5]=0;G.axes[4]=1");r=st(g);ok('zipP'in r['ev'] and not r['swing'],'android LT axis');e("G.axes[4]=0;G.axes[2]=1");r=st(g);ok(r['lx']>0 and not r['swing'],'right stick 2/3')
  g=page(PAD%('','[0,0,-1,0,0,-1,0,0]',11));e=g.evaluate;e("T.hud.screen('play')");st(g,20);e("G.axes[5]=1");r=st(g);ok(r['swing'],'xpad RT -1..1');e("G.axes[5]=-1;G.axes[3]=1");r=st(g);ok(not r['swing'] and r['lx']>0,'xpad right stick');e("B(7,1)");ok('pauseP'in st(g)['ev'],'xpad start')
  g=page(PAD%('','[0,0,0,0,-1,-1]',17));e=g.evaluate;e("T.hud.screen('play')");r=st(g,20);ok(not r['swing'],'rest at -1');e("G.axes[5]=.6");ok(st(g)['swing'],'4/5 -1..1 RT')
  # ---- touch through CDP
  for w,h in((915,412),(800,360)):
    g=page(None,True,w,h);e=g.evaluate;c=g.context.new_cdp_session(g)
    def T(t,*pts):c.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[{'x':x,'y':y,'id':i}for i,x,y in pts]});t=='touchMove' and g.wait_for_timeout(45)
    bt=lambda t:e("t=>{const b=[...document.querySelectorAll('.tb:not(.off)')].find(b=>b.textContent==t).getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]}",t)
    x,y=e("(()=>{const r=document.querySelector('#menu [data-go=settings]').getBoundingClientRect();return [r.left+20,r.top+20]})()");T('touchStart',(1,x,y));T('touchEnd');g.wait_for_timeout(80);ok(e("document.body.dataset.page")=='settings','touch opens settings')
    x,y,q=e("(()=>{const r=document.querySelectorAll('.sl')[3].getBoundingClientRect();return [r.left+r.width*.8,r.top+20,r.width]})()");T('touchStart',(1,x,y));T('touchMove',(1,x-q*.3,y));T('touchEnd');ok(abs(e("T.store.get('volume')")-.5)<.06,f"drag slider {e('T.store.get(`volume`)')}")
    e("T.hud.screen('play')");st(g,20)
    for C,names in(('ground',{'Run':'swing','Jump':'jump','Zip':'zipP','Attack':'attackP','Dodge':'dodgeP'}),('air',{'Swing':'swing','Jump':'jump','Zip':'zipP','Reel':'reel','Dive':'dive','Trick':'trick'}),('fight',{'Attack':'attackP','Dodge':'dodgeP','Heavy':'heavyP','Swing':'swing','Jump':'jump','Zip':'zipP'})):
      e(f"T.input.context('{C}')");st(g,20);vis=e("[...document.querySelectorAll('.tb:not(.off)')].map(b=>b.textContent)");ok(sorted(vis)==sorted(names),f'{C} {vis}')
      for t,k in names.items():
        x,y=bt(t);T('touchStart',(1,x,y));T('touchEnd');r=st(g);ok(r[k]is True,f'quick tap {t}');r=st(g);ok(not r[k],f'{t} ends')
        T('touchStart',(1,x,y));r=st(g,4);ok(k[-1]=='P' or r[k],f'hold {t}');T('touchEnd');ok(not st(g)[k],f'{t} let go')
    e("T.input.context('air')");st(g,20);x,y=bt('Swing')
    T('touchStart',(1,120,h-110));T('touchStart',(1,120,h-110),(2,x,y));T('touchMove',(1,120,h-170),(2,x,y));r=st(g);ok(r['swing'] and r['my']>.9,'stick and swing together')
    T('touchMove',(1,120,h-170),(2,x-30,y));st(g);T('touchMove',(1,120,h-170),(2,x-70,y-10));r=st(g);ok(r['lx']<0 and r['ly']>0 and r['swing'],f"drag on swing turns camera {r['lx']}")
    jx,jy=bt('Jump');T('touchStart',(1,120,h-170),(2,x-70,y-10),(3,jx,jy));r=st(g);ok('jumpP'in r['ev'] and r['swing'],'third finger jump')
    e("T.input.context('fight')");r=st(g,20);ok(r['swing'],'context change keeps a held button');T('touchEnd');r=st(g,2);ok(not r['swing'] and r['my']==0 and not r['jump'],'all let go');ok(e("document.querySelector('.s0').textContent")=='Attack','relabel after release')
    e("T.input.context('air')");st(g,20);T('touchStart',(1,w*.55,120));T('touchMove',(1,w*.55+20,120));st(g);T('touchMove',(1,w*.55+60,100));r=st(g);ok(r['lx']>.1 and r['ly']>0,'look drag');T('touchEnd')
    T('touchStart',(1,x,y));st(g);e("window.dispatchEvent(new Event('blur'))");r=st(g,3);ok(not r['swing'],'blur drops touch');T('touchEnd');ok(e("document.querySelectorAll('.tb.on').length")==0,'no lit button')
    x,y=e("(()=>{const r=document.querySelector('#pz').getBoundingClientRect();return [r.left+20,r.top+20]})()");T('touchStart',(1,x,y));T('touchEnd');g.wait_for_timeout(80);ok(e("document.body.dataset.screen")=='pause','pause button')
    # hide on pad, return on touch
    e("T.hud.screen('play');"+PAD%('standard','[0,0,0,0]',17)+"B(2,1)");st(g);ok(e("getComputedStyle(document.querySelector('#touch')).display")=='none','touch hides with pad');e("B(2,0)");st(g);T('touchStart',(1,500,150));T('touchEnd');st(g);ok(e("getComputedStyle(document.querySelector('#touch')).display")=='block','touch returns')
  # ---- Ashgar: eight actions on pad, touch and keyboard
  A8=(('swing',None,7,'Boost','Shift'),('zip','zipP',6,'Beams','q'),('jump','jumpP',0,'Fly',' '),('dive','dodgeP',1,'Down','c'),(None,'attackP',2,'Punch','e'),(None,'heavyP',3,'Slam','f'),('trick',None,4,'Freeze','t'),('reel','reelP',5,'Grab','r'))
  g=page(PAD%('standard','[0,0,0,0]',17));e=g.evaluate
  # ---- choose a hero: the card under the light is the hero, A goes on to his modes, B comes back
  H=lambda:e("[document.body.dataset.page,T.hud.who(),document.querySelector('#menu h1').textContent,[...document.querySelectorAll('.tk:not([hidden]) .nm b')].map(b=>b.textContent).join()].join('|')")
  def tap(i):e(f'B({i},1)');st(g);e(f'B({i},0)');st(g);g.wait_for_timeout(40)
  e("T.hud.screen('heroes')");ok(H().startswith('heroes|calder'),'heroes first '+H());tap(13);tap(13);ok('|jadrik|Jadrik|Free flight,Story,Super villains'in H(),'down to Jadrik '+H());tap(0);ok(H().startswith('menu|jadrik'),'A to his modes '+H());tap(1);ok(H().startswith('heroes|jadrik'),'B back '+H());tap(15);ok(e("document.querySelector('#heroes .sel').textContent")=='Play as Jadrik','right to Play');tap(0);ok(H().startswith('menu|jadrik'),'Play '+H());tap(1);tap(12);ok('|ashgar|'in H(),'up to Ashgar '+H());tap(0);ok(e("document.querySelectorAll('#menu .tk:not([hidden])').length")==3,'three modes')
  e("B(0,1)");st(g);e("B(0,0)");st(g);g.wait_for_timeout(330);ok(e("T.log.some(l=>l[0]=='start'&&l[1]=='titan')"),'ashgar ticket starts titan');e("T.input.context('titanAir')");st(g,20)
  for h,k,i,_,_2 in A8:
    e(f'B({i},1)');r=st(g);ok((not k or k in r['ev'])and(not h or r[h]),f'titan pad {i}');r=st(g,4);ok(not r['ev']and(not h or r[h]),f'titan pad hold {i} {r["ev"]}');e(f'B({i},0)');r=st(g);ok(not h or not r[h],f'titan pad up {i}')
  e("B(7,1);B(6,1);G.axes=[0,-1,.8,0]");r=st(g,2);ok(r['swing']and r['zip']and r['my']>.9 and r['lx']>0,'pad boost + beams + move + look');e("B(7,0);B(6,0);G.axes=[0,0,0,0]")
  e("T.hud.update({mode:'titan',carry:true,cross:{hot:true,heat:.2}})");ok(e("(()=>{const p=document.querySelector('#cr p');return !p.hidden&&p.textContent})()")=='RBThrow','pad throw prompt')
  for w,h in((915,412),(800,360)):
    g=page(None,True,w,h);e=g.evaluate;c=g.context.new_cdp_session(g)
    def T(t,*pts):c.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[{'x':x,'y':y,'id':i}for i,x,y in pts]});t=='touchMove' and g.wait_for_timeout(45)
    bt=lambda t:e("t=>{const b=[...document.querySelectorAll('.tb:not(.off)')].find(b=>b.textContent==t).getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]}",t)
    e("T.hud.screen('play',{mode:'titan'});T.input.context('titanAir')");st(g,20)
    for hd,k,_,t,_2 in A8:
      x,y=bt(t);T('touchStart',(1,x,y));T('touchEnd');r=st(g);ok((not k or k in r['ev'])and(not hd or r[hd]),f'titan quick tap {t} {w}');st(g,30);T('touchStart',(1,x,y));r=st(g,4);ok(not hd or r[hd],f'titan hold {t}');T('touchEnd');r=st(g);ok(not hd or not r[hd],f'titan let go {t}')
    bx,by=bt('Boost');ex,ey=bt('Beams')
    T('touchStart',(1,120,h-110));T('touchStart',(1,120,h-110),(2,bx,by));T('touchStart',(1,120,h-110),(2,bx,by),(3,ex,ey));T('touchMove',(1,120,h-170),(2,bx,by),(3,ex,ey));r=st(g,2);ok(r['my']>.9 and r['swing']and r['zip'],'three fingers: move, boost, beams')
    T('touchMove',(1,120,h-170),(2,bx-20,by),(3,ex,ey));st(g);T('touchMove',(1,120,h-170),(2,bx-60,by-10),(3,ex,ey));r=st(g);ok(r['lx']<-.1 and r['ly']>0 and r['zip']and r['swing']and r['my']>.9,f"camera on boost while beams fire {r['lx']}")
    T('touchMove',(1,120,h-170),(2,bx-60,by-10),(3,ex-20,ey));st(g);T('touchMove',(1,120,h-170),(2,bx-60,by-10),(3,ex-50,ey+15));r=st(g);ok(r['lx']<-.1 and r['ly']<0 and r['zip']and r['swing'],f"camera on beams {r['lx']}")
    T('touchEnd');r=st(g,2);ok(not r['zip']and not r['swing']and r['my']==0,'all three let go')
    T('touchStart',(2,ex,ey));st(g);T('touchStart',(2,ex,ey),(4,w*.5,130));T('touchMove',(2,ex,ey),(4,w*.5+20,130));st(g);T('touchMove',(2,ex,ey),(4,w*.5+70,130));r=st(g);ok(r['zip']and r['lx']>.1,'two fingers: beams and look');e("window.dispatchEvent(new Event('blur'))");r=st(g,2);ok(not r['zip'],'blur drops beams');T('touchEnd')
    e("T.hud.update({mode:'titan',carry:true})");ok('Throw'in e("[...document.querySelectorAll('.tb')].map(b=>b.textContent)"),'Grab becomes Throw');e("T.hud.update({mode:'titan',carry:false})");ok('Grab'in e("[...document.querySelectorAll('.tb')].map(b=>b.textContent)"),'back to Grab')
    e("T.input.context('titanGround')");st(g,20);v=e("[...document.querySelectorAll('.tb:not(.off)')].map(b=>b.textContent)");ok('Clap'in v and 'Down'not in v and len(v)==8,f'ground {v}')
  for w,h in((915,412),(800,360)):
    g=page(None,True,w,h);e=g.evaluate;c=g.context.new_cdp_session(g)
    def T(t,*pts):c.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[{'x':x,'y':y,'id':i}for i,x,y in pts]})
    def tp_(q):x,y=e("q=>{const r=document.querySelector(q).getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]}",q);T('touchStart',(1,x,y));T('touchEnd');g.wait_for_timeout(90)
    P_=lambda:e("document.body.dataset.page+T.hud.who()")
    e("T.hud.screen('heroes')");tp_('.hc.jadrik');ok(P_()=='heroesjadrik',f'first touch shows him {P_()}');tp_('.hc.jadrik');ok(P_()=='menujadrik',f'second touch goes on {P_()}');tp_('#menu [data-go=heroes]');ok(P_()=='heroesjadrik','change hero '+P_());tp_('.hc.calder');tp_('#hi button');ok(P_()=='menucalder','play button '+P_())
    for p_ in('heroes','menu'):
      e(f"T.hud.screen('{p_}')");q=e("p=>[...document.querySelectorAll('#'+p+' [data-nav]')].filter(x=>!x.hidden).map(x=>{const r=x.getBoundingClientRect();return[r.left,r.top,r.right,r.bottom]})",p_);ok(all(a[0]>=0 and a[1]>=0 and a[2]<=w+1 and a[3]<=h+1 for a in q),f'{p_} inside {w}');ok(not any(a[0]<b[2]-1 and b[0]<a[2]-1 and a[1]<b[3]-1 and b[1]<a[3]-1 for i,a in enumerate(q) for b in q[i+1:]),f'{p_} no overlap {w}')
    e("T.hud.screen('play',{mode:'titan'});T.input.context('tjadeAir')");st(g,20);v=e("[...document.querySelectorAll('.tb:not(.off)')].map(b=>b.textContent).sort().join()");ok(v=='Down,Fist,Fly,Grab,Jet,Make,Minigun,Rockets','jadrik buttons '+v)
    e("T.input.context('tjadeMake')");st(g,20);v=e("[...document.querySelectorAll('.tb:not(.off)')].map(b=>b.textContent).sort().join()");ok(v=='Back,Cage,Fly,Giant,Jet,Saw,Ship,Turret','jadrik second hand '+v);ok(e("[...document.querySelectorAll('.tb:not(.off) b')].every(b=>b.scrollWidth<=b.parentNode.clientWidth+2)"),'labels fit')
  g=page(None,False);e=g.evaluate;e("T.hud.screen('play',{mode:'titan'});T.input.context('titanAir')");st(g,20)
  for h,k,_,t,key in A8:
    g.keyboard.down(key);r=st(g);ok((not k or k in r['ev'])and(not h or r[h]),f'titan key {key}');g.keyboard.up(key);r=st(g);ok(not h or not r[h],f'titan key up {key}')
  g.mouse.move(600,150);g.mouse.down(button='right');ok(st(g)['zip'],'right mouse beams');g.mouse.up(button='right');ok(not st(g)['zip'],'right mouse up')
  m=e("""async()=>{const d={mode:'titan',speed:60,height:50,hp:80,combo:6,alert:3,damage:1250000,carry:true,cross:{hot:true,heat:.5}};for(let i=0;i<90;i++)T.hud.update(d);let c=0;const o=new MutationObserver(l=>c+=l.length);o.observe(document.body,{subtree:true,childList:true,attributes:true,characterData:true});for(let i=0;i<50;i++)T.hud.update(d);await new Promise(r=>setTimeout(r,60));return [c,document.querySelector('#dm b').textContent]}""");ok(m==[0,'1,250,000'],f'titan quiet {m}')
  # ---- look response: same turn for the same finger path at 30, 60 and 120 frames a second; slow is finer than quick; nothing lost
  # finger moves are sent with their own clock, so this measures the maths and not this machine
  LOOK="""([fps,px,ms,btn])=>{T.hud.screen('play',{mode:'titan'});T.input.context('titanAir');for(let i=0;i<40;i++)T.input.poll(1/60);let X=0,Y=0,first=0,act=0,mag=0;const s0=btn&&document.querySelector('.s0').getBoundingClientRect(),x0=btn?s0.left+50:500,y0=btn?s0.top+50:150;const base=5000,ev=(n,x,y,t)=>{const e=new PointerEvent(n,{pointerId:9,pointerType:'touch',clientX:x,clientY:y,bubbles:true,cancelable:true});Object.defineProperty(e,'timeStamp',{value:t});window.dispatchEvent(e)};
   ev('pointerdown',x0,y0,base);const n=Math.round(ms/1000*fps);for(let i=1;i<=n;i++){ev('pointermove',x0-px*i/n,y0,base+ms*i/n);const o=T.input.poll(1/fps);X+=o.lx;Y+=o.ly;if(i===1)first=o.lx;act+=o.lookActive;mag=Math.max(mag,o.lookMag)}ev('pointerup',x0-px,y0,base+ms+1);let o;for(let i=0;i<fps*.4;i++){o=T.input.poll(1/fps);X+=o.lx}return{X:-X,first:-first,act:act/n,mag,end:o.lookActive}}"""
  g=page(None,True);e=g.evaluate
  for px,ms,what in((30,500,'slow'),(200,300,'normal'),(260,130,'flick')):
    q=[g.evaluate(LOOK,[f,px,ms,False])for f in(30,60,120)];xs=[a['X']for a in q];print('look',what,[round(x,4)for x in xs],'deg/px',round(xs[1]/px*57.3,3));ok((max(xs)-min(xs))/xs[1]<.03,f'{what} look equal at 30/60/120 {xs}');ok(all(a['first']>0 for a in q),what+' turns in the first frame');ok(all(a['act']>.95 and 0<a['mag']<=1 and not a['end']for a in q),what+' lookActive')
    globals()['R'+what]=xs[1]/px
  ok(Rflick>Rslow*2,f'flick turns further per pixel {Rflick/Rslow:.2f}')
  a=g.evaluate(LOOK,[60,200,300,True]);ok(abs(a['X']/200/Rnormal-1)<.05,f"dragging on Boost turns as far as the open screen {a['X']/200/Rnormal:.3f}")
  a=g.evaluate(LOOK,[60,1,100,False]);ok(a['X']>0,'one pixel already turns')
  g=page(PAD%('standard','[0,0,0,0]',17));e=g.evaluate;e("T.hud.screen('play')");q=[]
  for f in(30,60,120):
    e("G.axes=[0,0,0,0]");st(g,60);q.append(e(f"(()=>{{G.axes=[0,0,1,0];let x=0;for(let i=0;i<{f};i++)x+=T.input.poll(1/{f}).lx;return x}})()"))
  print('pad full stick, 1 s',[round(x,3)for x in q]);ok((max(q)-min(q))/q[1]<.02,f'pad turn equal {q}');r=st(g);ok(r['lookActive']and r['lookMag']>.99,'pad lookMag');e("G.axes=[0,0,.05,0]");ok(not st(g,20)['lookActive'],'pad rest')
  # ---- double tap on Boost
  g=page(None,True);e=g.evaluate;c=g.context.new_cdp_session(g)
  def T(t,*pts):c.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[{'x':x,'y':y,'id':i}for i,x,y in pts]});t=='touchMove' and g.wait_for_timeout(45)
  e("T.hud.screen('play',{mode:'titan'});T.input.context('titanAir')");st(g,20);bx,by=e("(()=>{const b=document.querySelector('.s0').getBoundingClientRect();return [b.left+50,b.top+50]})()")
  def tp(n=5,gap=6):T('touchStart',(1,bx,by));st(g,n);T('touchEnd');return st(g,gap)
  r=tp();ok(not r['swing'],'one tap does not lock');r=tp();ok(r['swing']and r['boostLock'],'double tap locks');r=st(g,300);ok(r['swing'],'stays on for 5 s');ok(e("document.querySelector('.s0').classList.contains('lock')"),'locked button shows it')
  e("T.input.context('titanGround')");ok(st(g,20)['swing'],'landing keeps it');r=tp();ok(not r['swing'],'tap again stops');r=tp(5,30);ok(not r['swing'],'the stopping tap does not start a pair');st(g,60)
  tp(30);r=tp(30);ok(not r['swing'],'two long presses do not lock');st(g,60);tp(5,40);r=tp(5,40);ok(not r['swing'],'two slow taps do not lock');st(g,60)
  tp();tp();e("window.dispatchEvent(new Event('blur'))");ok(not st(g,3)['swing'],'blur unlocks');tp();tp();e("T.hud.screen('pause')");st(g);e("T.hud.screen('play')");ok(not st(g,3)['swing'],'pause unlocks');st(g,60)
  e("T.input.context('air')");st(g,20);tp();r=tp();ok(not r['swing'],'no lock when swinging as Calder')
  g=page(PAD%('standard','[0,0,0,0]',17));e=g.evaluate;e("T.hud.screen('play',{mode:'titan'});T.input.context('titanAir')");st(g,20)
  for _ in(0,1):e("B(7,1)");st(g,5);e("B(7,0)");r=st(g,6)
  ok(r['swing'],'pad double pull locks');e("B(7,1)");ok(st(g,20)['swing'],'pressing keeps boosting');e("B(7,0)");ok(not st(g)['swing'],'and letting go ends it')
  # ---- a press shows and acts within one frame; stick ring follows the thumb
  g=page(None,True);e=g.evaluate;c=g.context.new_cdp_session(g);e("T.hud.screen('play',{mode:'titan'});T.input.context('titanAir')");st(g,20)
  T('touchStart',(1,bx,by));ok(e("document.querySelector('.s0').classList.contains('on')")and st(g)['swing'],'press shown and used in one frame');T('touchEnd');T('touchStart',(1,120,300));T('touchMove',(1,220,300));r=st(g);q=e("(()=>{const b=document.querySelector('.stick').getBoundingClientRect();return b.left+b.width/2})()");ok(abs(220-q)<60 and r['mx']>.99,f'ring follows the thumb {q}');T('touchMove',(1,185,300));r=st(g);ok(r['mx']<.5,f"turning back answers at once {r['mx']}");T('touchEnd')
  # ---- settings and the lock marker
  g=page(PAD%('standard','[0,0,0,0]',17));e=g.evaluate;st(g);e("document.querySelector('#menu [data-go=settings]').click()");lb=lambda:e("document.querySelector('.sr.sel .lb').textContent")
  def tap(i):e(f'B({i},1)');st(g);e(f'B({i},0)');st(g)
  names=[]
  for _ in range(12):names.append(lb());tap(13)
  ok([n[:6]for n in names]==['Touch ','Right ','Right ','Invert','Volume','Music','Graphi','Auto-a','Flight','Ashgar','Ashgar','Swing '],f'settings order {names}')
  tap(12)
  while not lb().startswith('Auto'):tap(12)
  tap(14);ok(e("T.store.get('aim')")==1,'aim light');tap(14);ok(e("T.store.get('aim')")==0,'aim off');tap(13);tap(15);ok(e("T.store.get('fly')")=='heavy','fly heavy');ok(e("JSON.stringify(T.log.filter(l=>l[0]=='setting').map(l=>l.slice(1)))")=='[["aim",1],["aim",0],["fly","heavy"]]','actions')
  m=e("""async()=>{T.hud.screen('play',{mode:'titan'});const d={mode:'titan',lock:{x:300,y:200,r:40,kind:'foe',hp:.5,k:1}},q=document.getElementById('lk'),r=[];T.hud.update(d);r.push(!q.hasAttribute('hidden')&&q.getAttribute('class')=='mk foe');let c=0;const o=new MutationObserver(l=>c+=l.length);o.observe(document.body,{subtree:true,childList:true,attributes:true});for(let i=0;i<30;i++)T.hud.update(d);await 0;r.push(c===0);d.lock.kind='car';T.hud.update(d);r.push(q.getAttribute('class')=='mk car');d.lock=null;T.hud.update(d);r.push(q.hasAttribute('hidden'));const t=performance.now();for(let i=0;i<2000;i++){d.lock={x:i%900,y:200,r:20+i%60,kind:['person','car','foe'][i>>5&3]||'foe',hp:i%50/50,k:1};T.hud.update(d)}r.push((performance.now()-t)/2000);return r}""");ok(m[:4]==[True]*4,f'lock marker {m}');print('hud.update with moving lock ms',round(m[4],4))
  # ---- keyboard, DOM quiet when nothing changes
  g=page(None,False);e=g.evaluate;g.keyboard.press('ArrowDown');ok('Dock'in e("document.querySelector('.sel').textContent"),'arrow');g.keyboard.press('Enter');g.wait_for_timeout(330);ok(e("T.log.filter(l=>l[0]=='start').length")==1,'enter starts once');st(g,2)
  for k,f in(('q','zipP'),('e','attackP'),('f','heavyP'),('c','dodgeP'),(' ','jumpP'),('v','resetP')):
    g.keyboard.press(k);ok(f in st(g)['ev'],k);st(g)
  g.keyboard.down('w');g.keyboard.down('Shift');r=st(g);ok(r['my']==1 and r['swing'],'w shift');g.keyboard.up('w');g.keyboard.up('Shift');ok(not st(g)['swing'],'up');g.keyboard.press('Escape');ok('pauseP'in st(g)['ev'],'esc')
  m=e("""async()=>{T.hud.screen('play');const d={mode:'fight',speed:20.2,height:30,hp:80,combo:3,score:100,time:5.1,wave:1,foes:3,droneHp:.5,objective:'x',target:{x:100,y:100,on:true,dist:20},zip:{x:200,y:100},anchor:{x:300,y:80,ok:true},danger:{x:300,y:200,t:.3}};T.hud.update(d);await 0;let c=0;const o=new MutationObserver(l=>c+=l.length);o.observe(document.body,{subtree:true,childList:true,attributes:true,characterData:true});for(let i=0;i<50;i++)T.hud.update(d);await new Promise(r=>setTimeout(r,250));const a=c;const t=performance.now();for(let i=0;i<2000;i++){d.speed=20+i%7;d.anchor.x=300+i;T.hud.update(d)}return [a,(performance.now()-t)/2000]}""");ok(m[0]==0,f'DOM writes when idle {m[0]}');print('hud.update ms',round(m[1],4))
  b.close()
print('passed',n[0],'failed',n[1])
