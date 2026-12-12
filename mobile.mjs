import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {roll,steering} from './tilt.js'
for(const [beta,gamma,angle] of [[0,25,0],[25,45,90],[-25,-45,270],[0,-25,180]]){
 assert(steering(roll(beta,gamma,angle))>.88)
 assert(steering(roll(-beta,-gamma,angle))<-.88)
}
assert(steering(1)===0)
assert(roll(null,null,90)===null)
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:390,height:844}})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
const shot=name=>page.screenshot({path:name+'.jpg',quality:90})
const rotate=async(beta,gamma)=>page.evaluate(([beta,gamma])=>{
 window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{beta,gamma}))
},[beta,gamma])
try{
 await page.goto(process.argv[2]||pathToFileURL("Rosso Corsa.html").href)
 await page.waitForSelector('#tilt',{timeout:4000})
 await page.evaluate(()=>{window.DeviceOrientationEvent.requestPermission=async()=>'denied'})
 await page.tap('#tilt')
 assert.match(await page.textContent('#tiltNote'),/denied/)
 assert(await page.isEnabled('#start'))
 await page.evaluate(()=>{window.DeviceOrientationEvent.requestPermission=async()=>'granted'})
 await page.tap('#tilt');await rotate(0,0)
 assert.equal(await page.textContent('#tilt'),'Tilt on')
 await shot('tiltmenu')
 await page.setViewportSize({width:844,height:390})
 await shot('wide')
 await page.tap('#help');await shot('info')
 await page.getByText('Back',{exact:true}).tap()
 await page.tap('#start');await page.waitForSelector('#hud',{timeout:15000})
 await page.waitForFunction(()=>document.querySelector('#count').textContent==='GO',null,{timeout:30000})
 await rotate(0,0);await rotate(20,20)
 await page.waitForFunction(()=>Math.abs(parseFloat(document.querySelector('#steerMeter i').style.left)-50)>15,null,{timeout:5000})
 await page.tap('#centre')
 await page.waitForFunction(()=>document.querySelector('#steerMeter i').style.left==='50%',null,{timeout:5000})
 await shot('tilthud')
 await page.tap('#pause');await shot('tiltpause')
 await page.getByText('Use touch steering').tap()
 await page.getByText('Resume').tap()
 await page.setViewportSize({width:375,height:667})
 await shot('touchhud')
 const cdp=await page.context().newCDPSession(page)
 const points=await page.evaluate(()=>['ArrowRight','ArrowUp'].map((name,id)=>{
   const b=document.querySelector('[data-code='+name+']').getBoundingClientRect()
   return {x:b.x+b.width/2,y:b.y+b.height/2,id}
 }))
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points})
 await page.waitForFunction(()=>+document.querySelector('#speed').textContent>3,null,{timeout:6000})
 assert.equal(await page.locator('.down').count(),2)
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 await page.waitForFunction(()=>!document.querySelector('.down'))
 assert.deepEqual(errors,[])
 console.log('Passed tilt, calibration, fallback, simultaneous steering and throttle.')
}finally{await browser.close()}
