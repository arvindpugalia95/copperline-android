import asyncio
from playwright.async_api import async_playwright
# a made-up native bridge: a normal pad, a pad with strange buttons, and a pad that plays touch screen
FAKE="""window.F={st:'0|none|',note:0,rd:'',k:[],a:{},t:{},cap:null};window.CopperPad={status:()=>F.st+'|'+F.note,read:()=>F.rd,capture:b=>{F.cap=b},rumble(){},raw(){const n=v=>Math.round(v*1e4);return 'k'+F.k.map(x=>x+',').join('')+';a'+Object.entries(F.a).map(([i,v])=>i+':'+n(v)+',').join('')+';t'+Object.entries(F.t).map(([i,v])=>i+':'+v.map(n).join(':')+',').join('')}};"""
async def page(b,E):
  c=await b.new_context(viewport={'width':640,'height':288},is_mobile=True,has_touch=True);g=await c.new_page();g.on('pageerror',lambda e:(E.append(str(e)),print('ERR',str(e)[:300])));g.on('console',lambda m:print('  log',m.text[:200]) if m.type in('error',) or 'pad' in m.text else 0);await g.add_init_script(FAKE)
  await g.goto('file:///home/claude/cl/dist/index.html');await g.wait_for_function('window.__ready',timeout=90000);await g.evaluate("__g.view.render=()=>{}");return g
Q="({pop:document.querySelector('#pn').hidden?'':document.querySelector('#pn').innerText.replace(/\\n/g,' / '),touch:getComputedStyle(document.querySelector('#touch')).display,src:document.body.dataset.source,title:(document.querySelector('#pw h3')||{}).textContent,state:__g.G.state})"
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);E=[]
    g=await page(b,E);w=g.wait_for_timeout
    await g.evaluate("F.st='1|pad|EvoFox Game Pad'");await w(1500);print('connected',await g.evaluate(Q));await g.screenshot(path='/tmp/s1.png')
    foc=lambda:g.evaluate("(document.activeElement||{}).innerText")
    a=await foc();await g.evaluate("F.rd='0,10000,0,0,0,0,0'");await w(700);await g.evaluate("F.rd='0,0,0,0,0,0,0'");await w(500);print('stick moves menu',repr(a),'->',repr(await foc()))
    await g.evaluate("F.st='2|none|'");await w(1500);print('gone',await g.evaluate(Q))
    # touch pad: sticks are drags, buttons are taps
    await g.evaluate("F.st='3|none|';F.note=2");await w(1500);print('touch pad',await g.evaluate(Q));await g.screenshot(path='/tmp/s2.png')
    await g.locator('#pn button').click();await w(900);await g.screenshot(path='/tmp/s3.png')
    async def drag(x,y,dx,dy):
      for i in range(9): await g.evaluate(f"F.t={{0:[{x}+{dx}*{i}/8,{y}+{dy}*{i}/8,{x},{y}]}}");await w(60)
      await w(500);await g.evaluate("F.t={}");await w(1200)
    async def tap(x,y): await g.evaluate(f"F.t={{1:[{x},{y},{x},{y}]}}");await w(500);await g.evaluate("F.t={}");await w(1200)
    print(await g.evaluate(Q));await drag(.15,.7,.06,0);print((await g.evaluate(Q))['title']);await drag(.6,.6,.06,0);print((await g.evaluate(Q))['title'])
    pts=[(.9,.9),(.95,.8),(.85,.8),(.9,.6),(.1,.2),(.9,.2),(.2,.1),(.8,.1),(.5,.05),(.3,.9),(.3,.7)]
    for x,y in pts: await tap(x,y)
    print(await g.evaluate(Q),await g.evaluate('JSON.stringify(__g.input.map)'));await g.screenshot(path='/tmp/s4.png')
    await tap(.9,.9);print('A closes',await g.evaluate(Q),'capture',await g.evaluate('F.cap'))
    await g.evaluate("__g.hud&&0;document.querySelector('[data-mode=titan]')&&0");await g.evaluate("__g.start('titan')");await w(3000)
    await g.evaluate("F.t={0:[.21,.7,.15,.7],1:[.66,.6,.6,.6],2:[.8,.1,.8,.1]}");await w(900);print('play: left right, look right, RT',await g.evaluate("(()=>{const o=__g.input.poll(.016);return [o.mx,o.my,o.lx,o.swing,o.trick,o.source]})()"),await g.evaluate(Q));await g.screenshot(path='/tmp/s5.png')
    # a pad with its own key codes and axes
    g=await page(b,E);w=g.wait_for_timeout
    await g.evaluate("F.st='1|other|SHANWAN Gamepad';F.a={11:0,14:0,0:0,1:0}");await w(1500);print('odd pad',await g.evaluate(Q));await g.locator('#pn button').click();await w(500)
    for js in ["F.a[0]=1","F.a[1]=-1","F.a[14]=1","F.a[11]=-1"]+["F.k=[%d]"%k for k in(97,96,100,99,105,104)]+["F.a[17]=1","F.k=[103]","F.k=[82]","F.k=[20]","F.k=[19]"]:
      t=(await g.evaluate(Q))['title'];await g.evaluate(js);await w(600);await g.evaluate("F.k=[];F.a={11:0,14:0,0:0,1:0,17:0}");await w(500)
    print(await g.evaluate(Q),await g.evaluate('JSON.stringify(__g.input.map)'));await g.evaluate("F.k=[97]");await w(300);await g.evaluate("F.k=[]");await w(300)
    await g.evaluate("__g.start('titan')");await w(800);await g.evaluate("F.a={0:0,1:-1,14:0,11:0,17:1};F.k=[105]");await w(400);print('fly',await g.evaluate("(()=>{const o=__g.input.poll(.016);return [o.mx,o.my,o.lx,o.swing,o.zip,o.trick,o.reel,o.source]})()"),await g.evaluate(Q));print('errors',E)
    await b.close()
asyncio.run(main())
