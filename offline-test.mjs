import {chromium,webkit} from 'playwright-core'
import {buildSync} from 'esbuild'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

// Keep fixtures on the local Worker. Only the clock and finish are simulated.
const local='http://127.0.0.1:43271'
const publicGame='https://rosso-corsa.neuronsarealsocool.chatgpt.site'
const main=fs.readFileSync('main.js','utf8')+`
window.finishFixture=(seconds)=>{
 const now=performance.now.bind(performance)
 performance.now=()=>now()+seconds*1000
 race=seconds;lapOne=56;p.split=seconds-61;placing=3
 finish()
 performance.now=now
}`
const js=buildSync({stdin:{contents:main,resolveDir:process.cwd()},bundle:true,write:false,
 define:{__LAKE__:JSON.stringify('data:image/png;base64,'+fs.readFileSync('lake.png').toString('base64'))}}).outputFiles[0].text
const original=fs.readFileSync('Rosso Corsa.html','utf8').replaceAll(publicGame,local)
const fixture=original.replace(/<script>[\s\S]*<\/script>/,()=>'<script>'+js.replaceAll(publicGame,local)+'</script>')
assert(!fixture.includes(publicGame))
fs.mkdirSync('release',{recursive:true})
const file='release/test-offline.html',url=pathToFileURL(file).href
for(const engine of [chromium,webkit]){
 const browser=await engine.launch(engine===webkit?{}:{channel:'chrome',chromiumSandbox:true,args:['--enable-unsafe-swiftshader']})
 const context=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width:390,height:844}})
 const errors=[]
 async function open(){
  const page=await context.newPage()
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200))})
  page.setDefaultTimeout(15000)
  await page.goto(url)
  return page
 }
 const count=()=>page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('rosso-pending-')).length)
 let page
 async function queue(seconds){
  await page.click('#start')
  await page.waitForSelector('#hud')
  await page.evaluate(s=>window.finishFixture(s),seconds)
  await page.click('#postResult')
  await page.fill('#nickname','Lake 7')
  await page.click('#submitTime')
  await page.waitForSelector('#queue')
  assert.equal(await count(),1)
 }
 async function remove(){
  page.once('dialog',d=>d.accept())
  await page.click('#removeTime')
  await page.waitForSelector('#rankRows .mine',{state:'detached'})
 }
 try{
  console.log(engine.name(),'testing file')
  fs.writeFileSync(file,fixture)
  await context.setOffline(true)
  page=await open()
  await queue(126)
  await page.screenshot({path:'release/queued-'+engine.name()+'.png'})
  await page.close()
  // Reopen the distribution HTML, with only the API hostname replaced.
  fs.writeFileSync(file,original)
  page=await open()
  await page.waitForSelector('#syncBadge')
  const synced=page.waitForResponse(r=>r.url().startsWith(local+'/api/')&&r.request().method()==='POST')
  await context.setOffline(false)
  assert.equal((await synced).status(),200)
  await page.waitForSelector('#syncBadge',{state:'hidden'})
  assert.equal(await count(),0)
  await page.click('#scores')
  await page.waitForSelector('#rankRows .mine')
  const row=await page.textContent('#rankRows .mine')
  assert(row.includes('Lake 7')&&row.includes('02:06.000')&&row.includes('OFFLINE'))
  await page.screenshot({path:'release/synced-'+engine.name()+'.png'})
  await context.setOffline(true)
  await page.waitForFunction(()=>document.querySelector('#boardStatus').textContent.includes('Last saved'))
  assert((await page.textContent('#rankRows .mine')).includes('Lake 7'))
  await context.setOffline(false)
  await page.waitForSelector('#removeTime')
  await remove()
  await page.close()
  console.log(engine.name(),'reopen, automatic upload and cached standings passed')
  fs.writeFileSync(file,fixture)
  await context.setOffline(true)
  page=await open()
  await queue(124)
  await context.setOffline(false)
  await page.waitForSelector('#rankRows .mine')
  assert((await page.textContent('#rankRows .mine')).includes('02:04.000'))
  assert.equal(await count(),0)
  await remove()
  await page.close()
  await context.setOffline(true)
  page=await open()
  await queue(123)
  page.once('dialog',d=>d.accept())
  await page.click('#cancelQueue')
  assert.equal(await count(),0)
  await page.close()
  page=await open()
  await queue(122)
  // Let D1 commit, then drop only its acknowledgement. Retry on the next
  // connection event, just as a player changing networks would.
  await page.evaluate(()=>{
   const send=window.fetch
   window.fetch=async (url,opts)=>{
    const res=await send(url,opts)
    if(JSON.parse(opts?.body||'{}').action==='sync'&&res.ok&&!window.lost){
     window.lost=true
     throw new TypeError('Simulated lost response')
    }
    return res
   }
  })
  await context.setOffline(false)
  await page.waitForFunction(()=>window.lost&&!document.getElementById('cancelQueue').disabled)
  assert.equal(await count(),1)
  await context.setOffline(true)
  await context.setOffline(false)
  await page.waitForSelector('#queue',{state:'hidden'})
  assert.equal(await count(),0)
  assert.equal(await page.locator('#rankRows .mine').count(),1)
  assert((await page.textContent('#rankRows .mine')).includes('02:02.000'))
  await remove()
  assert.deepEqual(errors,[])
  console.log(engine.name(),'in-place reconnect, discard and lost acknowledgement retry passed')
 }finally{await browser.close()}
}
