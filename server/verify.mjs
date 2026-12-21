// Run the same handler against the real migration, with a controlled race clock.
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {transformSync} from 'esbuild'
import assert from 'node:assert/strict'
const sqlite=new DatabaseSync(':memory:')
sqlite.exec(readFileSync('server/drizzle/0000_easy_marauders.sql','utf8'))
sqlite.exec(readFileSync('server/drizzle/0001_misty_ogun.sql','utf8'))
const DB={
 prepare(sql){
  const stmt=sqlite.prepare(sql)
  return {bind:(...params)=>({
   run:()=>({meta:stmt.run(...params)}),
   all:()=>({results:stmt.all(...params)})
  })}
 },
 batch(queries){
  sqlite.exec('BEGIN')
  try{const results=queries.map(q=>q.run());sqlite.exec('COMMIT');return results}
  catch(e){sqlite.exec('ROLLBACK');throw e}
 }
}
let now=Date.now()
const source=readFileSync('server/route.ts','utf8').replace("import {env} from 'cloudflare:workers'",'')
const code=transformSync(source,{loader:'ts',format:'cjs'}).code
const api={exports:{}}
new Function('module','env','Date',code)(api,{DB},{now:()=>now})
async function call(driver,weather,body,status=200){
 const method=body?'POST':'GET'
 const r=await api.exports[method](new Request('https://example.test/api/standings?weather='+weather,{
  method,headers:{'x-rosso-driver':driver,'content-type':'application/json'},body:JSON.stringify(body)
 }))
 const result=await r.json()
 assert.equal(r.status,status,JSON.stringify(result))
 assert(!JSON.stringify(result).includes(driver))
 return result
}
const a=crypto.randomUUID(),b=crypto.randomUUID()
const start=async d=>(await call(d,'dry',{action:'start'})).ticket
const post=(ticket,name='Lia',second=55000)=>({action:'post',ticket,name,grid:5000,laps:[57000,second]})
const first=post(await start(a))
await call(a,'dry',first,409)
now+=150000
await call(b,'dry',first,409)
await call(a,'heavy',first,409)
await call(a,'dry',{...first,name:'<bad>'},400)
await call(a,'dry',{...first,laps:[-1,3]},400)
assert.equal((await call(a,'dry',first)).rows[0].total,117000)
await call(a,'dry',first,409)
for(const [id,n,t] of [[b,'Kai',54000],[a,'Lia',68000],[a,'Lia',53000]]){
 const result=post(await start(id),n,t);now+=180000
 const rows=(await call(id,'dry',result)).rows
 assert.equal(rows[0].name,t===53000?'Lia':'Kai')
 if(t===68000)assert.equal(rows[1].total,117000)
}
assert.equal((await call(a,'light')).rows.length,0)
for(let i=0;i<21;i++){
 const id=crypto.randomUUID(),result=post(await start(id),'Driver '+i,48000)
 now+=140000;await call(id,'dry',result)
}
const rows=(await call(b,'dry')).rows
assert.equal(rows.length,21)
assert.equal(rows.at(-1).place,23)
assert.equal(rows.at(-1).mine,1)
assert.equal((await call(b,'dry',{action:'remove'})).rows.length,20)
assert((await call(a,'dry')).rows.some(r=>r.mine))
const preflight=await api.exports.OPTIONS(new Request('https://example.test/api/standings?weather=dry',{method:'OPTIONS',headers:{Origin:'null'}}))
assert.equal(preflight.headers.get('Access-Control-Allow-Origin'),'null')
assert.match(preflight.headers.get('Access-Control-Allow-Headers'),/X-Rosso-Driver/i)
const offline={action:'sync',name:'Roadster',grid:5000,laps:[57000,55000],elapsed:120000}
await call(a,'light',{...offline,elapsed:8000},400)
await call(a,'light',{...offline,laps:[10,55000]},400)
await call(a,'light',{...offline,name:'!'},400)
assert.equal((await call(a,'light',offline)).rows[0].offline,1)
assert.equal((await call(a,'light',offline)).rows.length,1)
assert.equal((await call(a,'light',{...offline,grid:6000})).rows[0].total,117000)
const ticket=(await call(a,'light',{action:'start'})).ticket
now+=150000
assert.equal((await call(a,'light',post(ticket,'Lia',53500))).rows[0].offline,0)
assert.equal((await call(a,'light',offline)).rows[0].total,115500)
console.log('Offline origin, validation, retries and online improvements passed.')
console.log('Passed validation, replay rejection, personal bests, independent weather, ranking, top 20 plus personal rank and removal.')
