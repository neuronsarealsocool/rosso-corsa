const $=id=>document.getElementById(id)
const dialog=$('standings'),form=$('publishTime'),status=$('boardStatus')
const hosted=location.protocol==='https:'||location.protocol==='http:'
const publicGame='https://rosso-corsa.neuronsarealsocool.chatgpt.site'
const category=wet=>wet===1?'heavy':wet?'light':'dry'
const tabs=[...dialog.querySelectorAll('[data-weather]')]
const time=ms=>String(Math.floor(ms/60000)).padStart(2,'0')+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0')
let driver,weather,session,entry,revision=0,busy=false,timer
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
 const controller=new AbortController()
 const stop=setTimeout(()=>controller.abort(),12000)
 try{
  const headers={'X-Rosso-Driver':key()}
  if(body)headers['Content-Type']='application/json'
  const res=await fetch('/api/standings?weather='+track,{
   method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,cache:'no-store',signal:controller.signal
  })
  const data=await res.json()
  if(!res.ok)throw new Error(data.error||'Standings unavailable.')
  return data
 }finally{clearTimeout(stop)}
}
export function startTiming(wet){
 entry=null
 if(hosted)session=request(category(wet),{action:'start'}).catch(()=>null)
}
export function finishTiming(wet,race,firstCrossing,lapOne){
 if(!hosted)return
 const ms=t=>Math.round(t*1000)
 const grid=ms(firstCrossing),first=ms(lapOne)
 entry={weather:category(wet),total:ms(race),grid,laps:[first,ms(race)-grid-first],ticket:session}
}
export function boardLabel(){
 return entry?'Post time · Leaderboard':'Leaderboard'
}
function draw(rows){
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
  if(row.mine){
   const label=document.createElement('small')
   label.textContent='YOU'
   tr.children[1].append(label)
  }
  list.append(tr)
 }
 $('emptyBoard').hidden=!!rows.length
 $('removeTime').hidden=!rows.some(r=>r.mine)
}
function updateForm(){
 form.hidden=!entry||weather!==entry.weather
 if(!form.hidden)$('yourTime').textContent=time(entry.total)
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
  if(body?.action==='post'){
   try{localStorage.setItem('rosso-nickname',body.name)}catch{}
   entry=null
   updateForm()
  }
  draw(data.rows)
  if(!quiet||status.dataset.retry)status.textContent=data.message||'Best two-lap race per driver · Top 20'
  delete status.dataset.retry
 }catch(e){
  if(id!==revision)return
  status.dataset.retry='true'
  status.textContent=e.name==='Error'?e.message:'Unable to connect. Tap Refresh to retry.'
 }finally{
  if(body){
   busy=false
   for(const el of [...tabs,$('submitTime'),$('removeTime'),$('reloadBoard')])el.disabled=false
  }
 }
}
function choose(track){
 weather=track
 tabs.forEach(tab=>tab.setAttribute('aria-pressed',String(tab.dataset.weather===track)))
 $('rankRows').replaceChildren()
 $('removeTime').hidden=$('emptyBoard').hidden=true
 $('rankScroll').scrollTop=0
 updateForm()
 refresh()
}
export function showBoard(wet){
 if(!hosted){
  window.open(publicGame+'/?standings='+category(wet),'_blank','noopener')
  return
 }
 dialog.showModal()
 try{$('nickname').value=localStorage.getItem('rosso-nickname')||''}catch{}
 choose(category(wet))
 timer=setInterval(()=>{if(!document.hidden)refresh(null,true)},15000)
}
export function boardOpen(){return dialog.open}
dialog.oncancel=e=>{if(busy)e.preventDefault()}
dialog.onclose=()=>{revision++;clearInterval(timer)}
$('closeBoard').onclick=()=>{if(!busy)dialog.close()}
$('reloadBoard').onclick=()=>refresh()
tabs.forEach(tab=>tab.onclick=()=>choose(tab.dataset.weather))
form.onsubmit=async e=>{
 e.preventDefault()
 if(!entry||busy)return
 const saved=entry, ticket=(await saved.ticket)?.ticket
 if(!dialog.open||saved!==entry||weather!==saved.weather)return
 if(!ticket){
  status.textContent='No start signal from the server. Reconnect and race again to post.'
  return
 }
 await refresh({action:'post',ticket,grid:saved.grid,laps:saved.laps,name:$('nickname').value.trim()})
}
$('removeTime').onclick=()=>{
 if(confirm('Remove your posted time for these conditions?'))refresh({action:'remove'})
}
const route=new URLSearchParams(location.search).get('standings')
if(hosted&&['heavy','light','dry'].includes(route))showBoard({heavy:1,light:.45,dry:0}[route])
