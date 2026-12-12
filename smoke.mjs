import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import path from 'node:path'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling']})
const page=await browser.newPage({viewport:{width:1280,height:720}})
page.on('console',m=>console.log(m.type(),m.text().slice(0,1500)))
page.on('pageerror',e=>console.log(e))
const shot=async name=>page.screenshot({path:name+'.jpg',quality:92})
try{
await page.goto(pathToFileURL(path.resolve('Rosso Corsa.html')).href)
async function checkCover(){
 const img=page.locator('#cover img')
 await img.waitFor({state:'visible',timeout:5000})
 assert(await img.evaluate(async el=>{
   await el.decode()
   return el.naturalWidth>1000 && el.naturalHeight>500 && el.clientWidth===innerWidth
 }),'Main menu artwork should decode and span the viewport')
}
await checkCover()
await page.reload()
await checkCover()
await shot('title')
await page.click('#start')
await page.waitForSelector('#hud',{timeout:16000})
await page.keyboard.down('w')
await shot('grid')
await page.waitForFunction(()=>+document.querySelector('#speed').innerText>21,null,{timeout:30000})
await shot('race')
await page.keyboard.press('c');await page.keyboard.press('c');await page.waitForTimeout(650);await shot('hood')
await page.keyboard.press('c');await page.waitForTimeout(600);await shot('front')
await page.keyboard.press('Escape');await page.getByText('Main menu').click()
await page.setViewportSize({width:393,height:852});await checkCover();await shot('mobile')
}finally{await browser.close()}
