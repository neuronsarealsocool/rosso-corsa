import {chromium} from 'playwright-core'
import {buildSync} from 'esbuild'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const url=process.argv[2]||'http://127.0.0.1:43271/'
assert(['127.0.0.1','localhost'].includes(new URL(url).hostname),'Use a local database for fixture scores')
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling']})
// Cross the checkpoints in a test-only client. The production Worker still
// requires the elapsed time to pass before accepting either score.
const main=fs.readFileSync('main.js','utf8')+`
window.completeTestRace=mobile=>{
 race=mobile?139+113/120:119.9996
 lapOne=mobile?69+97/120:59.0004
 p.split=mobile?65.8:56.9996
 placing=3;finish()
}`
const {version}=JSON.parse(fs.readFileSync('package.json','utf8'))
const bundle=buildSync({stdin:{contents:main,resolveDir:process.cwd()},bundle:true,write:false,define:{__LAKE__:JSON.stringify('/racing-'+version+'/lake.png')}}).outputFiles[0].text
const errors=[]
async function player(mobile){
 const page=await browser.newPage(mobile?{isMobile:true,hasTouch:true,viewport:{width:390,height:844}}:{viewport:{width:1152,height:720}})
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/race.js',r=>r.fulfill({contentType:'application/javascript',body:bundle}))
 await page.goto(url)
 await page.screenshot({path:mobile?'board-mobile-menu.jpg':'board-menu.jpg'})
 const start=page.waitForResponse(r=>r.url().includes('api/standings')&&r.request().method()==='POST')
 await page.click('#start')
 const begun=await start
 assert.equal(begun.status(),200)
 const {ticket}=await begun.json()
 assert(ticket)
 await page.waitForSelector('#hud')
 await page.evaluate(mobile=>window.completeTestRace(mobile),mobile)
 const expected=mobile?'02:19.942':'02:00.000'
 assert.deepEqual(await page.locator('#panel .row span').allTextContents(),[expected,mobile?'01:05.800':'00:57.000'])
 await page.click('#postResult')
 assert.equal(await page.textContent('#yourTime'),expected)
 await page.fill('#nickname',mobile?'Terra 7':'Cloud 9')
 await page.waitForFunction(()=>!document.querySelector('#boardStatus').textContent.startsWith('Loading'))
 await page.screenshot({path:mobile?'board-mobile.jpg':'board-desktop.jpg'})
 return page
}
async function post(page){
 const saved=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().includes('api/standings'))
 await page.click('#submitTime')
 const res=await saved
 return [res.status(),await res.json()]
}
try{
 const [a,b]=await Promise.all([player(true),player(false)])
 assert.equal((await post(a))[0],409)
 console.log('Rejected premature race. Waiting for both clocks.')
 await new Promise(r=>setTimeout(r,140000))
 const [sa,first]=await post(a);assert.equal(sa,200,JSON.stringify(first))
 const [sb,second]=await post(b);assert.equal(sb,200,JSON.stringify(second))
 assert.equal(second.rows[0].name,'Cloud 9')
 assert.equal(second.rows[1].name,'Terra 7')
 await a.waitForFunction(()=>document.querySelector('#rankRows')?.textContent.includes('Cloud 9'))
 for(const page of [a,b]){
  assert.equal(await page.locator('#rankRows .mine').count(),1)
  const own=await page.locator('#rankRows .mine').textContent()
  assert(own.includes(page===a?'Terra 7':'Cloud 9'))
  const cells=await page.locator('#rankRows .mine td').allTextContents()
  assert.deepEqual(cells.slice(-2),page===a?['01:05.800','02:19.942']:['00:57.000','02:00.000'])
  await page.screenshot({path:page===a?'rank-mobile.jpg':'rank-desktop.jpg'})
  await page.click('[data-weather="dry"]')
  await page.waitForSelector('#emptyBoard')
  await page.reload()
  await page.click('#scores')
  await page.waitForSelector('#rankRows .mine')
 }
 for(const page of [a,b]){
  page.once('dialog',d=>d.accept())
  await page.click('#removeTime')
  await page.waitForFunction(()=>!document.querySelector('#rankRows .mine'))
 }
 assert.deepEqual(errors,[])
 console.log('Both players passed posting, order, refresh, personal highlighting, weather separation, persistence and removal.')
}finally{await browser.close()}
