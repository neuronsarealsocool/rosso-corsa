import {chromium} from 'playwright-core'
import fs from 'node:fs'
import {buildSync} from 'esbuild'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:1160,height:650}})
const errors=[]
page.on('pageerror',e=>errors.push(String(e)))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
// Inject a checkpoint fixture in-memory so lap crossings can be tested in real UI time.
const main=fs.readFileSync('main.js','utf8')+`
window.checkpoint=(s,v=0)=>{
 view=v;world.reset();race=Math.max(2,race);p.s=s;recover(p);p.u=15;state='racing'
}
`
const js=buildSync({stdin:{contents:main,resolveDir:process.cwd()},bundle:true,write:false,minify:true,define:{__LAKE__:JSON.stringify('data:image/png;base64,'+fs.readFileSync('lake.png').toString('base64'))}}).outputFiles[0].text
const pageSource=fs.readFileSync('Rosso Corsa.html','utf8').replace(/<script>[\s\S]*<\/script>/,()=>'<script>'+js+'</script>')
try{
 await page.setContent(pageSource)
 await page.click('#help');await page.click('#panel button')
 await page.click('#start')
 await page.waitForSelector('#hud')
 await page.evaluate(()=>window.checkpoint(-.02))
 await page.waitForTimeout(800)
 for(const [s,v] of [[228,0],[595,1],[906,3]]){
  await page.evaluate(([s,v])=>window.checkpoint(s,v),[s,v]);await page.waitForTimeout(700);await page.screenshot({path:'bend'+s+'.jpg'})
 }
 await page.evaluate(()=>window.checkpoint(1298.98))
 await page.waitForFunction(()=>document.getElementById('lap').textContent==='2')
 await page.evaluate(()=>window.checkpoint(2597.98))
 await page.getByText('Race again').waitFor()
 await page.getByText('Main menu').click()
 await page.click('#weather');await page.click('#weather');assert.equal(await page.textContent('#weather'),'Dry')
 await page.click('#start');await page.waitForSelector('#hud')
 await page.keyboard.press('Escape');await page.getByText('Resume').click()
 await page.keyboard.press('Escape');await page.getByText('Restart race').click()
 await page.waitForSelector('#hud')
 assert.deepEqual(errors,[])
 console.log('Controls, lap transitions, podium, weather, resume, restart passed')
}finally{await browser.close()}
