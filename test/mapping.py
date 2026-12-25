import asyncio
from playwright.async_api import async_playwright
exec(open('/home/claude/cl/test/setup.py').read().split('async def page')[0].split('import async_playwright')[1])
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);c=await b.new_context(viewport={'width':915,'height':412},is_mobile=True,has_touch=True);g=await c.new_page();g.on('pageerror',lambda e:print('ERR',e));g.on('console',lambda m:print('  log',m.text) if 'pad' in m.text else 0)
    await g.add_init_script(FAKE+"CopperPad.info=()=>'right=AXIS_Z/AXIS_RZ triggers=AXIS_BRAKE/AXIS_GAS [1000511] [2002] devices=2';CopperPad.playing=v=>{F.play=v};CopperPad.mute=(a,b)=>{F.mute=[a,b]};")
    await g.goto('file:///home/claude/cl/dist/index.html');await g.wait_for_function('window.__ready',timeout=150000);await g.evaluate("window.__r=__g.view.render;__g.view.render=()=>{}");w=g.wait_for_timeout
    rd=lambda v:g.evaluate("v=>{F.rd=v}",v)
    await rd('0,0,0,0,0,0,0');await g.evaluate("F.st='1|pad|EvoFox Game Pad'");await w(800)
    await g.evaluate("[...document.querySelectorAll('button')].find(b=>/^Controls/.test(b.innerText)).click()");await w(5000)
    await rd('-7000,-7000,9000,-3000,0,10000,8');await w(500);await g.screenshot(path='/tmp/p1.png')
    await rd('0,0,0,0,0,0,0');await w(400)
    # rebind punch to RB with the pad's own buttons
    await g.evaluate("[...document.querySelectorAll('.ac')].find(b=>/^Punch/.test(b.innerText)).click()");await w(400);await g.screenshot(path='/tmp/p2.png');await rd('0,0,0,0,0,0,32');await w(300);await rd('0,0,0,0,0,0,0');await w(300)
    print('bind',await g.evaluate("JSON.stringify(__g.input.bind.ashgar)"),await g.evaluate("document.body.dataset.page"))
    r=await g.evaluate("""()=>{const g=__g,out={};g.start('titan');const S=g.TM.S,st=(rd,n,f)=>{for(let i=0;i<n;i++){F.rd=rd;f&&f(i);g.tick(1/60,false)}},Z='0,0,0,0,0,0,0';st(Z,60);st('0,0,0,0,0,0,32',3);out.punch=S.act&&S.act.id;st(Z,60);
      let y=g.cy.yaw;st('0,0,10000,0,0,0,0',30);out.stick=+(g.cy.yaw-y).toFixed(2);st(Z,60);y=g.cy.yaw;st('0,0,0,0,0,0,0,100,0',30);out.mouse=+(g.cy.yaw-y).toFixed(2);st(Z,40);
      F.st='2|pad|EvoFox Game Pad';F.note=1;st(Z,40);y=g.cy.yaw;st(Z,30,()=>{F.t={0:[.80,.6,.72,.6]}});out.touch=+(g.cy.yaw-y).toFixed(2);F.t={};st('',30);out.gap=g.G.state;F.st='3|none|';st('',60);out.gone=[g.G.state,g.input.why];out.play=F.play;return out}""");print(r)
    # right stick only set-up: a stick on key codes, and Start's code among them
    await g.evaluate("__g.menu();F.note=0;F.st='4|pad|EvoFox Game Pad';F.rd='0,0,0,0,0,0,0'");await w(900)
    await g.evaluate("[...document.querySelectorAll('button')].filter(b=>b.offsetParent).find(b=>/^Controls/.test(b.innerText)).click()");await w(500);await g.evaluate("[...document.querySelectorAll('.fs button')][0].click()");await w(700);await g.screenshot(path='/tmp/p3.png')
    for k in (108,109,96,97): 
      print(await g.evaluate("document.querySelector('#pw h3').textContent"));await g.evaluate(f"F.k=[{k}]");await w(500);await g.evaluate("F.k=[]");await w(600)
    print(await g.evaluate("[document.querySelector('#pw h3').textContent,JSON.stringify(__g.input.map)]"));await g.evaluate("document.querySelector('#pw button').click()");await w(400)
    print(await g.evaluate("""()=>{const g=__g,out={};g.start('titan');const st=(rd,n)=>{for(let i=0;i<n;i++){F.rd=rd;g.tick(1/60,false)}};st('0,0,0,0,0,0,0',60);let y=g.cy.yaw;F.k=[108];st('0,0,0,0,0,0,512',30);out.d=+(g.cy.yaw-y).toFixed(2);out.state=g.G.state;F.k=[];st('0,0,0,0,0,0,0',30);F.k=[108];return out}"""))
    await b.close()
asyncio.run(main())
