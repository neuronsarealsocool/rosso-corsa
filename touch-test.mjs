import {chromium,webkit,devices} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const url=process.argv[2]||pathToFileURL('Rosso Corsa.html').href
for(const engine of [webkit,chromium]){
 const browser=await engine.launch(engine===webkit?{}:{channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(url)
  await page.tap('#start')
  await page.waitForSelector('#hud',{timeout:20000})
  const gas=page.locator('[data-code="ArrowUp"]')
  const down=page.locator('#touch .down')
  // A native tap checks that the browser delivers the touch stream to the game.
  await page.evaluate(()=>{
   window.seenPress=false
   window.addEventListener('touchstart',()=>{window.seenPress=!!document.querySelector('#touch .down')},{once:true})
  })
  await gas.tap()
  assert(await page.evaluate(()=>window.seenPress))
  assert.equal(await down.count(),0)
  await page.evaluate(()=>{
   const btn=code=>document.querySelector('[data-code="Arrow'+code+'"]')
   const gas=btn('Up'),left=btn('Left'),right=btn('Right'),brake=btn('Down')
   const check=(ok,why)=>{if(!ok)throw Error(why)}
   const pressed=(...list)=>{
    const active=[...document.querySelectorAll('#touch .down')]
    check(active.length===list.length&&list.every(b=>active.includes(b)),
     'Held '+active.map(b=>b.textContent)+' expected '+list.map(b=>b.textContent))
   }
   // WebKit has no public Touch constructor. Supply just the contacts
   // exposed by a real touch event so interrupted sequences are repeatable.
   const finger=(target,identifier)=>{
    const r=target.getBoundingClientRect()
    return {target,identifier,clientX:r.x+r.width/2,clientY:r.y+r.height/2,force:1}
   }
   const send=(type,changedTouches,touches,target=changedTouches[0].target)=>{
    const event=new Event(type,{bubbles:true,cancelable:true})
    Object.assign(event,{changedTouches,touches})
    target.dispatchEvent(event)
    return event.defaultPrevented
   }
   for(const b of [left,right,gas,brake]){
    const style=getComputedStyle(b)
    check((style.webkitUserSelect||style.userSelect)==='none','Selectable button')
    const f=finger(b,1)
    check(send('touchstart',[f],[f]),'Native press was not suppressed')
    check(send('touchforcechange',[f],[f]),'Force change not suppressed')
    for(const name of ['contextmenu','selectstart','webkitmouseforcewillbegin']){
     check(!b.dispatchEvent(new Event(name,{bubbles:true,cancelable:true})),name)
    }
    pressed(b)
    send('touchend',[f],[],document.body)
    pressed()
   }
   const g=finger(gas,10),l=finger(left,12),r=finger(right,19),g2=finger(gas,30)
   send('touchstart',[g,l],[g,l]);pressed(gas,left)
   send('touchcancel',[l],[g]);pressed(gas)
   send('touchstart',[g2],[g,g2]);pressed(gas)
   send('touchend',[g],[g2]);pressed(gas)
   send('touchmove',[{...g2,clientX:2,clientY:2}],[g2]);pressed()
   send('touchend',[g2],[])
   send('touchstart',[r],[r]);pressed(right)
   // Deliberately drop its end. Next event contains only the new contact.
   send('touchstart',[g],[g]);pressed(gas)
   send('touchcancel',[g],[]);pressed()
   const pointer=(name,target)=>target.dispatchEvent(new PointerEvent(name,
     {bubbles:true,pointerType:'touch',pointerId:41,pressure:1}))
   pointer('pointerdown',gas);send('touchstart',[g],[g]);pressed(gas)
   pointer('pointercancel',window);pressed()
   send('touchstart',[r],[r]);window.dispatchEvent(new Event('orientationchange'));pressed()
   send('touchstart',[g,l],[g,l]);window.dispatchEvent(new Event('pagehide'));pressed()
  })
  await page.getByText('Resume',{exact:true}).tap()
  if(engine===chromium){
   const cdp=await page.context().newCDPSession(page)
   const pos=await gas.boundingBox()
   const point={x:pos.x+pos.width/2,y:pos.y+pos.height/2,id:0,force:1}
   const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
   await page.waitForFunction(()=>!document.querySelector('#count').textContent)
   await touch('touchStart',[point])
   await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>=18)
   assert.equal(await down.count(),1)
   assert.equal(await page.evaluate(()=>getSelection().toString()),'')
   await touch('touchCancel',[])
   assert.equal(await down.count(),0)
   const speed=Number(await page.textContent('#speed'))
   await page.waitForFunction(v=>Number(document.querySelector('#speed').textContent)<v,speed)
  }
  assert.deepEqual(errors,[])
  console.log(engine.name(),'passed touch, pressure, selection and interruption checks')
 }finally{await browser.close()}
}
