import {startTiming,finishTiming,showBoard,boardOpen,boardLabel} from './standings.js'
import {bindDrivingInput} from './driving-input.js'
import {makeTilt} from './tilt.js'
import {create} from './circuit.js'
import {length,laps,at,grid,drive,step,recover,rivals,target,contact,clamp} from './physics.js'
const $=id=>document.getElementById(id)
const icon=d=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>'
$('expand').innerHTML=icon('M4 9V4H9 M15 4H20V9 M4 15V20H9 M15 20H20V15')
$('pause').innerHTML=icon('M8 5V19 M16 5V19')
$('camera').innerHTML=icon('M2 7H7L9 4H15L17 7H22V20H2Z M16 13A4 4 0 1 1 8 13A4 4 0 1 1 16 13')
const mobile=matchMedia('(any-pointer:coarse)').matches||navigator.maxTouchPoints>0
document.body.classList.toggle('touchDevice',mobile)
const tilt=makeTilt(note=>{
 document.body.classList.toggle('tilting',tilt.enabled)
 $('tilt').textContent=tilt.enabled?'Tilt on':tilt.waiting?'Waiting…':'Tilt off'
 $('tilt').setAttribute('aria-pressed',String(tilt.enabled))
 $('tiltNote').textContent=note
 $('start').disabled=tilt.waiting
 $('help').disabled=tilt.waiting
})
$('tilt').onclick=tilt.toggle
$('centre').onclick=()=>{tilt.centre();message('STEERING CENTRED')}
$('reset').innerHTML=icon('M5 4V10H11 M5 10A8 8 0 1 1 5 16')
$('reset').onclick=()=>{if(state==='racing'){recover(p);world.reset();message('BACK ON TRACK')}}
if(!document.fullscreenEnabled)$('expand').hidden=true
const meter=$('steerMeter').firstElementChild
let firstCrossing=0,lapOne=0
$('scores').onclick=()=>showBoard(wet)
let autoGas=false
function toggleAutoGas(){
 autoGas=!autoGas
 $('touch').querySelector('[data-code=ArrowUp]').textContent=autoGas?'AUTO':'GAS'
}
function gasLabel(){return 'Auto throttle · '+(autoGas?'On':'Off')}
$('help').insertAdjacentHTML('afterbegin',icon('M2 5H22V19H2Z M6 9h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1 M6 12h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1 M8 15h8'))
const keys=new Set()
let state='menu',before,view=0,wet=1,cars=grid(),p=cars[0],world,clock=0,race=0,elapsed=0,acc=0,notice='',until=0,placing,beepAt,lastTime=0,muted=false
const controlsHeld=bindDrivingInput($('touch'),()=>state==='count'||state==='racing')
function releaseInputs(){
 keys.clear()
 controlsHeld.clear()
}
const pad=x=>String(x).padStart(2,'0')
const format=x=>!isFinite(x)||x<=0?'--:--.---':pad(Math.floor(x/60))+':'+pad(Math.floor(x%60))+'.'+String(Math.floor(x*1000)%1000).padStart(3,'0')
let best=Infinity
function conditions(){
 try{best=Number(localStorage['como-1-'+wet])||Infinity}catch{best=Infinity}
 $('best').textContent=format(best)
 $('weather').innerHTML=icon(wet?'M5 15A4 4 0 0 1 6 7A6 6 0 0 1 17.5 8A3.6 3.6 0 0 1 19 15 M9 14l-2 5m6-4l-2 6m6-7l-2 5':'M4 15A4 4 0 0 1 6 7A6 6 0 0 1 17.5 8A4 4 0 0 1 18 16H5Z')+(wet===1?'Heavy rain':wet?'Light rain':'Dry')+icon('M7 10L12 15L17 10')
}
$('weather').onclick=()=>{wet=wet===1?.45:wet?0:1;conditions()}
conditions()
function map(canvas,live){
 const g=canvas.getContext('2d'),point=s=>{const q=at(s);return [34+q.x*1.02,201+q.z*.71]}
 g.clearRect(0,0,480,350);g.beginPath()
 for(let s=0;s<length;s+=3)g.lineTo(...point(s))
 g.closePath();g.lineJoin='round';g.lineWidth=19;g.strokeStyle='#03101a9a';g.stroke();g.strokeStyle='#f7f7ed';g.lineWidth=live?8:11;g.stroke()
 g.fillStyle='#ff382d';g.fillRect(15,195,37,13)
 if(live)for(const c of [...cars].reverse()){
  g.fillStyle=c.i?'#ffc761':'#ff392d';g.strokeStyle=c.i?'#14202a':'white';g.lineWidth=4
  g.beginPath();g.arc(...point(c.s),c.i?9:14,0,Math.PI*2);g.stroke();g.fill()
 }
}
map($('route'),false)
let ctx,out,motor,volume,noise,roadNoise,squeal
function sound(){
 $('audio').innerHTML=icon('M3 9H7L13 4V20L7 15H3Z '+(muted?'M17 9L23 15M23 9L17 15':'M16 8Q20 12 16 16M19 5Q26 12 19 19'))
 if(out)out.gain.setTargetAtTime(muted?0:.43,ctx.currentTime,.04)
}
sound()
function initAudio(){
 if(!window.AudioContext)return
 if(ctx){ctx.resume();return}
 ctx=new AudioContext();out=ctx.createGain();out.connect(ctx.destination);sound()
 function channel(){
  const gain=ctx.createGain();gain.gain.value=0;gain.connect(out);return gain
 }
 motor=ctx.createOscillator();volume=channel()
 motor.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(15),Float32Array.from([0,.63,.24,.48,.14,.27,.13,.18,.09,.07,.04,.03,.04,.01,.02])))
 motor.connect(volume);motor.start()
 const buffer=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate)
 const vals=buffer.getChannelData(0);for(let i=0;i<vals.length;i++)vals[i]=Math.random()*2-1
 noise=ctx.createBufferSource();noise.buffer=buffer;noise.loop=true;noise.start()
 const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=2300
 roadNoise=channel();noise.connect(filter);filter.connect(roadNoise)
 squeal=channel();let whine=ctx.createBiquadFilter();whine.type='bandpass';whine.frequency.value=1090;whine.Q.value=7
 noise.connect(whine);whine.connect(squeal)
}
function ping(freq){
 if(!ctx)return
 const o=ctx.createOscillator(),g=ctx.createGain();o.connect(g);g.connect(out);o.frequency.value=freq;g.gain.value=.31;g.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+.38);o.start();o.stop(ctx.currentTime+.4)
}
function mix(active){
 if(!ctx)return
 let t=ctx.currentTime
 motor.frequency.setTargetAtTime(p.rpm/20+Math.sin(clock*57)*.9,t,.06)
 volume.gain.setTargetAtTime(active?.15+.18*p.throttle:0,t,.095)
 roadNoise.gain.setTargetAtTime(active?.16*wet+Math.abs(p.u)*.005+p.hit*.97:0,t,.05)
 squeal.gain.setTargetAtTime(active&&Math.abs(p.u)>6?clamp(p.slip-.135,0,.32):0,t,.06)
}
$('audio').onclick=()=>{muted=!muted;sound();if(!muted)initAudio()}
$('expand').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{}}
function panel(title,content,items){
 $('veil').hidden=false
 $('panel').innerHTML='<h2>'+title+'</h2>'+content
 items.forEach(([name,action],i)=>{
  const el=document.createElement('button');el.className=['cta','soft'][i]||'text';el.textContent=name;el.onclick=action;$('panel').appendChild(el)
 })
 $('panel').querySelector('button')?.focus({preventScroll:true})
}
function controls(){
 state='help'
 if(mobile){
  const advice='<p>Tap Tilt on the menu and allow motion access. Hold the phone level, then turn it like a steering wheel. Tap Centre to reset your grip.</p><p>Or hold Left and Right to steer. Hold Gas to accelerate and Brake to slow down or reverse. Landscape gives a wider view.</p>'
  panel('Controls',advice,[['Back',menu],[gasLabel(),()=>{toggleAutoGas();controls()}]])
  return
 }
 const rows=[['Steer','A D','← →'],['Accelerate','W','↑'],['Brake / reverse','S','↓'],['Handbrake','Space'],['Change camera','C'],['Return to track','R'],['Sound / fullscreen','M F'],['Pause','Esc']]
 panel('Controls',rows.map(([label,...keys])=>'<div class="row">'+label+'<div>'+keys.map(k=>'<kbd>'+k+'</kbd>').join('')+'</div></div>').join(''),[['Back',menu]])
}
$('help').onclick=controls
function menu(){
 state='menu';releaseInputs()
 $('expand').hidden=!document.fullscreenEnabled
 $('reset').hidden=true
 for(let i of ['cover','menu'])$(i).hidden=false
 for(let i of ['hud','camera','pause','veil'])$(i).hidden=true
 conditions()
}
function pause(){
 if(!['count','racing'].includes(state))return
 before=state;state='paused';releaseInputs()
 pausePanel()
}
function pausePanel(){
 const options=[['Resume',resume],['Restart race',start]]
 if(mobile){
  options.push([gasLabel(),()=>{toggleAutoGas();pausePanel()}])
  if(tilt.enabled)options.push(['Use touch steering',()=>{tilt.toggle();pausePanel()}])
 }
 options.push(['Main menu',menu])
 panel('Paused','',options)
}
function resume(){state=before;$('veil').hidden=true;lastTime=performance.now()}
$('pause').onclick=pause
function message(text,duration=1.3){notice=text;until=race+duration}
$('camera').onclick=()=>{view=(view+1)%4;message(['Chase','High chase','Bonnet','Front view'][view])}
async function start(){
 if(state==='loading'||tilt.waiting)return
 state='loading';releaseInputs();initAudio();$('veil').hidden=true
 const original=$('start').innerHTML;$('start').textContent='Preparing grid…'
 try{
   await new Promise(r=>requestAnimationFrame(r))
   world??=await create($('game'))
   view=0;race=-3;elapsed=0;beepAt=-4;acc=0;until=-4;cars=grid();p=cars[0];placing=6
   world.reset();world.render(cars,0,wet,0,clock)
   for(let i of ['cover','menu','expand'])$(i).hidden=true
   for(let i of ['hud','camera','pause'])$(i).hidden=false
   $('reset').hidden=!mobile
   if(tilt.enabled)tilt.centre()
   firstCrossing=lapOne=0;startTiming(wet)
   state='count';lastTime=performance.now();hud()
 }catch(e){
   console.error(e);state='error';panel('Grid unavailable','Open the game in Chrome or Edge with WebGL 2 and hardware acceleration enabled.',[['Back',menu]])
 }finally{$('start').innerHTML=original}
}
$('start').onclick=start
function finish(){
 state='result';releaseInputs()
 finishTiming(wet,race,firstCrossing,lapOne)
 const result=['','1st','2nd','3rd','4th','5th','6th'][placing]
 panel(result+' place','<div class="row">Race time <span>'+format(race)+'</span></div><div class="row">Fastest lap <span>'+format(p.best)+'</span></div>',[['Race again',start],[boardLabel(),()=>showBoard(wet)],['Main menu',menu]])
 $('panel').querySelectorAll('button')[1].id='postResult'
}
const held=(...codes)=>codes.some(x=>keys.has(x)||controlsHeld.held.has(x))?1:0
function tick(){
 race+=step
 if(race<0){
   if(Math.floor(race)!==beepAt){beepAt=Math.floor(race);ping(495)}
   p.rpm=850+held('ArrowUp','KeyW')*2210
   return
 }
 if(state==='count'){state='racing';ping(985)}
 const stop=held('ArrowDown','KeyS')
 const gas=stop?0:autoGas?1:held('ArrowUp','KeyW')
 const manual=held('ArrowRight','KeyD')-held('ArrowLeft','KeyA')
 drive(p,{turn:manual||tilt.step(step),gas,stop,hand:held('Space')},wet)
 for(let i=1;i<cars.length;i++)rivals(cars[i],cars,wet,step)
 for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++)contact(cars[i],cars[j])
 placing=cars.filter(c=>c.s>p.s).length+1
 if(p.s>=p.lap*length){
  if(p.lap===0)firstCrossing=race
  if(p.lap===1)lapOne=race-firstCrossing
  if(p.lap>0){
   p.split=race-p.time;p.best=Math.min(p.best,p.split)
   if(p.split<best){
    best=p.split
    try{localStorage['como-1-'+wet]=best}catch{}
    message('PERSONAL BEST   '+format(best),2.3)
   }else message('FINAL LAP',2)
  }
  p.lap++;p.time=race
  if(p.lap>laps)finish()
 }
 elapsed=race-p.time
}
function hud(){
 if(tilt.enabled)meter.style.left=(50+tilt.turn*46)+'%'
 $('speed').textContent=Math.round(Math.abs(p.u)*3.6);$('gear').textContent=p.gear<0?'R':p.gear
 $('rpm').style.width=clamp(p.rpm/55,0,100)+'%';$('place').textContent=placing
 $('timer').textContent=elapsed>0?format(elapsed):'00:00.000';$('last').textContent=p.split?'Last  '+format(p.split):p.lap?'Lap time':'Race start'
 $('count').textContent=race<0?Math.ceil(-race):race<.81?'GO':''
 $('lap').textContent=clamp(p.lap,1,laps);map($('map'),true)
 $('alert').textContent=race<until?notice:Math.abs(p.h)>1.6?(mobile?'WRONG WAY':'WRONG WAY   ·   R TO RESET'):p.u>target(p.s,wet)*1.025?'BRAKE   ·   '+Math.round(3.6*target(p.s,wet))+' KM/H':Math.abs(p.d)>5.58?'LOW GRIP':''
}
window.addEventListener('keydown',e=>{
 if(boardOpen())return
 if(e.ctrlKey||e.altKey||e.metaKey)return
 if(e.code==='Enter'&&document.activeElement?.tagName==='BUTTON'&&document.activeElement.offsetParent)return
 if(/^(Arrow|Space|Enter)/.test(e.code))e.preventDefault()
 keys.add(e.code);if(e.repeat)return
 switch(e.code){
  case 'KeyM':$('audio').click();break
  case 'KeyF':$('expand').click();break
  case 'Escape':case 'KeyP':if(state==='paused')resume();else if(state==='help'||state==='error')menu();else pause();break
  case 'KeyC':if(state==='racing'||state==='count')$('camera').click();break
  case 'KeyR':$('reset').click();break
  case 'Enter':if(state==='menu'||state==='result')start();break
 }
})
window.addEventListener('keyup',e=>keys.delete(e.code))
function interrupt(){
 if(state==='count'||state==='racing')pause()
 else releaseInputs()
}
window.addEventListener('blur',interrupt)
window.addEventListener('pagehide',interrupt)
window.addEventListener('orientationchange',releaseInputs)
screen.orientation?.addEventListener?.('change',releaseInputs)
document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt()})
const rain=$('rain'),r=rain.getContext('2d')
const drops=Array.from({length:1600},()=>[Math.random(),Math.random(),.17+Math.random()*.83])
function rainFX(dt,active){
 let w=innerWidth,h=innerHeight
 if(rain.width!==w||rain.height!==h){rain.width=w;rain.height=h}
 r.clearRect(0,0,w,h);if(!wet)return
 const speed=active?p.u:0
 for(let layer=0;layer<3;layer++){
  r.beginPath();r.lineWidth=layer===2?1.1:.73
  r.strokeStyle='rgba(224,240,255,'+((.08+layer*.048)*(active?1:.66))+')'
  for(let i=layer;i<Math.min(1600,wet*w*h*.0008);i+=3){
   let a=drops[i],x=a[0]*w,y=a[1]*h
   let dx=(-145+(x-w/2)*speed*.032)*a[2],dy=(1020+(y-h*.42)*speed*.035)*a[2]
   a[0]+=dx*dt/w;a[1]+=dy*dt/h
   if(a[1]>1||a[1]<0||a[0]<0||a[0]>1){a[0]=Math.random();a[1]=0}
   r.moveTo(x,y);r.lineTo(x+dx*.022,y+dy*.022)
  }
  r.stroke()
 }
}
function frame(now){
 let dt=clamp((now-lastTime)/1000,0,.12);lastTime=now;clock+=dt
 const active=state==='count'||state==='racing'
 if(active){
  acc+=dt
  while(acc>=step&&state!=='result'){tick();acc-=step}
  hud();world.render(cars,view,wet,dt,clock)
 }
 mix(active)
 if(state!=='paused')rainFX(dt,active)
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
