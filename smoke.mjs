import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import path from 'node:path'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling']})
const page=await browser.newPage({viewport:{width:1280,height:720}})
page.on('console',m=>console.log(m.type(),m.text().slice(0,1500)))
page.on('pageerror',e=>console.log(e))
const shot=async name=>page.screenshot({path:name+'.jpg',quality:92})
try{
await page.goto(pathToFileURL(path.resolve('Rosso Corsa.html')).href)
await page.waitForTimeout(600);await shot('title')
await page.click('#start')
await page.waitForSelector('#hud',{timeout:16000})
await page.keyboard.down('w')
await shot('grid')
await page.waitForFunction(()=>+document.querySelector('#speed').innerText>21,null,{timeout:30000})
await shot('race')
await page.keyboard.press('c');await page.keyboard.press('c');await page.waitForTimeout(650);await shot('hood')
await page.keyboard.press('c');await page.waitForTimeout(600);await shot('front')
await page.keyboard.press('Escape');await page.getByText('Main menu').click()
await page.setViewportSize({width:393,height:852});await shot('mobile')
}finally{await browser.close()}
