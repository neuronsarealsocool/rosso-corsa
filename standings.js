import {formatTime as time} from './timing.js'
const $=id=>document.getElementById(id)
const dialog=$('standings'),form=$('publishTime'),status=$('boardStatus')
const api=location.protocol==='file:'?'https://rosso-corsa.neuronsarealsocool.chatgpt.site':''
const category=wet=>wet===1?'heavy':wet?'light':'dry'
const tabs=[...dialog.querySelectorAll('[data-weather]')]
const prefix='rosso-pending-'
const pending=new Map()
let driver,weather,session,entry,revision=0,busy=false,timer,syncing=false
function key(){
 if(!driver){
  try{driver=localStorage.getItem('rosso-driver')}catch{}
  if(!driver){
   driver=crypto.randomUUID()
   try{localStorage.setItem('rosso-driver',driver)}catch{}
  }
 }
 return driver
}
async function request(track,body){
 if(!navigator.onLine)throw new TypeError('Offline')
 const controller=new AbortController()
 const stop=setTimeout(()=>controller.abort(),12000)
 try{
  const headers={'X-Rosso-Driver':key()}
  if(body)headers['Content-Type']='application/json'
  const res=await fetch(api+'/api/standings?weather='+track,{
   method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,
   credentials:'omit',cache:'no-store',signal:controller.signal
  })
  const data=await res.json()
  if(!res.ok){
   const error=new Error(data.error||'Standings unavailable.')
   error.rejected=[400,409,413].includes(res.status)
   throw error
  }
  if(body?.action!=='start'&&(data.weather!==track||!Array.isArray(data.rows)))throw new TypeError('Invalid response')
  return data
 }finally{clearTimeout(stop)}
}
export function startTiming(wet){
 entry=null
 session={start:performance.now(),ticket:request(category(wet),{action:'start'}).catch(()=>null)}
}
export function finishTiming(wet,times){
 entry={weather:category(wet),...times,ticket:session.ticket,elapsed:Math.round(performance.now()-session.start)}
}
export function boardLabel(){
 return entry?'Post time · Leaderboard':'Leaderboard'
}
function draw(rows,cached=false){
 const list=$('rankRows')
 list.replaceChildren()
 for(const row of rows){
  const tr=document.createElement('tr')
  if(row.mine)tr.className='mine'
  for(const val of [row.place,row.name,time(row.lap),time(row.total)]){
   const td=document.createElement('td')
   td.textContent=String(val)
   tr.append(td)
  }
  for(const text of [row.mine&&'YOU',row.offline&&'OFFLINE']){
   if(!text)continue
   const label=document.createElement('small')
   label.textContent=text
   tr.children[1].append(label)
  }
  list.append(tr)
 }
 $('emptyBoard').hidden=!!rows.length||cached
 $('removeTime').hidden=cached||!rows.some(r=>r.mine)
}
function updateForm(){
 form.hidden=!entry||weather!==entry.weather
 if(!form.hidden)$('yourTime').textContent=time(entry.total)
}
function showPending(){
 const items=[...pending.values()]
 const here=items.filter(item=>item.weather===weather)
 const failed=here.find(item=>item.error)
 const badge=$('syncBadge')
 badge.hidden=!items.length
 badge.textContent=syncing?'Syncing…':items.length+' pending'
 for(const tab of tabs){
  tab.classList.toggle('pending',items.some(item=>item.weather===tab.dataset.weather))
 }
 $('queue').hidden=!here.length
 $('cancelQueue').disabled=syncing
 if(here.length){
  const best=Math.min(...here.map(item=>item.grid+item.laps[0]+item.laps[1]))
  const label=syncing?'Syncing':here.length+' pending'
  $('queueText').textContent=failed?'Not posted · '+failed.error:
   label+' · '+time(best)+(here.some(item=>item.temporary)?' · Keep tab open':'')
 }
 $('submitTime').textContent=navigator.onLine?'Post time':'Queue time'
}
function remember(track,rows){
 try{localStorage.setItem('rosso-board-'+track,JSON.stringify(rows))}catch{}
}
function offline(){
 let rows
 try{rows=JSON.parse(localStorage.getItem('rosso-board-'+weather))}catch{}
 const cached=Array.isArray(rows)&&rows.length>0
 draw(cached?rows:[],true)
 status.textContent=(navigator.onLine?'Unable to connect':'Offline')+(cached?' · Last saved standings':' · Standings unavailable')
 status.dataset.retry='true'
 showPending()
}
function accepted(data){
 remember(data.weather,data.rows)
 if(dialog.open&&weather===data.weather){
  revision++
  draw(data.rows)
  status.textContent=data.message||'Best two-lap race per driver · Top 20'
  delete status.dataset.retry
 }
}
function forget(id){
 pending.delete(id)
 try{localStorage.removeItem(id)}catch{}
}
function enqueue(saved,name){
 const id=prefix+crypto.randomUUID()
 const item={weather:saved.weather,name,grid:saved.grid,laps:saved.laps,elapsed:saved.elapsed}
 // Each race has its own storage key, so a late response cannot clear a newer time.
 try{
  localStorage.setItem('rosso-driver',key())
  localStorage.setItem(id,JSON.stringify(item))
 }catch{item.temporary=true}
 pending.set(id,item)
 showPending()
 status.textContent=item.temporary?'Storage blocked. Keep this tab open to sync.':'Saved here. Will post automatically when online.'
}
async function sync(){
 if(syncing||busy||!navigator.onLine||!pending.size)return
 syncing=true
 showPending()
 try{
  for(const [id,item] of pending){
   if(item.error)continue
   const {weather:track,name,grid,laps,elapsed}=item
   try{
    const data=await request(track,{action:'sync',name,grid,laps,elapsed})
    forget(id)
    if(!busy)accepted(data)
   }catch(e){
    if(!e.rejected)break
    item.error=e.message
   }
  }
 }finally{syncing=false;showPending()}
}
async function refresh(body,quiet=false){
 if(busy||!dialog.open)return
 const id=++revision
 if(body){
  busy=true
  for(const el of [...tabs,$('submitTime'),$('removeTime'),$('reloadBoard')])el.disabled=true
 }
 if(!quiet)status.textContent=body?'Saving…':'Loading standings…'
 try{
  const data=await request(weather,body)
  if(id!==revision||!dialog.open)return
  remember(weather,data.rows)
  draw(data.rows)
  if(!quiet||status.dataset.retry)status.textContent=data.message||'Best two-lap race per driver · Top 20'
  delete status.dataset.retry
 }catch(e){
  if(id!==revision)return
  if(e.rejected){status.textContent=e.message;return}
  offline()
  if(body?.action==='post'||body?.action==='sync')enqueue(entry,body.name)
  else return
 }finally{
  if(body){
   busy=false
   for(const el of [...tabs,$('submitTime'),$('removeTime'),$('reloadBoard')])el.disabled=false
  }
 }
 if(body?.action==='post'||body?.action==='sync'){
  try{localStorage.setItem('rosso-nickname',body.name)}catch{}
  entry=null
  updateForm()
  if($('postResult'))$('postResult').textContent=boardLabel()
 }
}
function choose(track){
 weather=track
 tabs.forEach(tab=>tab.setAttribute('aria-pressed',String(tab.dataset.weather===track)))
 $('rankRows').replaceChildren()
 $('removeTime').hidden=$('emptyBoard').hidden=true
 $('rankScroll').scrollTop=0
 updateForm()
 showPending()
 refresh()
}
export function showBoard(wet){
 dialog.showModal()
 try{$('nickname').value=localStorage.getItem('rosso-nickname')||''}catch{}
 choose(category(wet))
 timer=setInterval(()=>{if(!document.hidden&&navigator.onLine)refresh(null,true)},15000)
}
export function boardOpen(){return dialog.open}
dialog.oncancel=e=>{if(busy)e.preventDefault()}
dialog.onclose=()=>{revision++;clearInterval(timer)}
$('closeBoard').onclick=()=>{if(!busy)dialog.close()}
function reconnect(){
 showPending()
 sync()
 if(dialog.open&&!busy)refresh()
}
$('reloadBoard').onclick=reconnect
tabs.forEach(tab=>tab.onclick=()=>choose(tab.dataset.weather))
form.onsubmit=async e=>{
 e.preventDefault()
 if(!entry||busy)return
 const name=$('nickname').value.trim().normalize('NFC')
 if(!/^[\p{L}\p{N}][\p{L}\p{N} ._-]{0,15}$/u.test(name)){
  status.textContent='Start with a letter or number. Use up to 16 characters.'
  return
 }
 const saved=entry,ticket=navigator.onLine?(await saved.ticket)?.ticket:null
 if(!dialog.open||saved!==entry||weather!==saved.weather)return
 const {grid,laps,elapsed}=saved
 await refresh(ticket?{action:'post',ticket,grid,laps,name}:{action:'sync',elapsed,grid,laps,name})
}
$('cancelQueue').onclick=()=>{
 if(!syncing&&confirm('Discard all pending times for these conditions?')){
  for(const [id,item] of pending)if(item.weather===weather)forget(id)
  showPending()
  refresh()
 }
}
$('removeTime').onclick=()=>{
 if(confirm('Remove your posted time for these conditions?'))refresh({action:'remove'})
}
try{
 for(const id of Object.keys(localStorage)){
  if(!id.startsWith(prefix))continue
  try{
   const item=JSON.parse(localStorage.getItem(id))
   if(item&&Array.isArray(item.laps)&&tabs.some(t=>t.dataset.weather===item.weather))pending.set(id,item)
  }catch{}
 }
}catch{}
window.addEventListener('online',reconnect)
window.addEventListener('storage',e=>{
 // Honour a discard or a successful upload in another open copy of this game.
 if(e.key?.startsWith(prefix)&&e.newValue===null){
  pending.delete(e.key)
  showPending()
  if(dialog.open&&!busy)refresh()
 }
})
window.addEventListener('offline',()=>{showPending();if(dialog.open&&!busy){revision++;offline()}})
window.addEventListener('pageshow',()=>sync())
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()})
setInterval(sync,15000)
showPending()
sync()
const route=new URLSearchParams(location.search).get('standings')
if(['heavy','light','dry'].includes(route))showBoard({heavy:1,light:.45,dry:0}[route])
