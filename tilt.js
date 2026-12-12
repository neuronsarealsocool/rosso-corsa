const rad=Math.PI/180
// Gravity along the screen's right edge, independent of compass heading.
export function roll(beta,gamma,angle){
 if(!Number.isFinite(beta)||!Number.isFinite(gamma))return null
 const x=Math.sin(gamma*rad)*Math.cos(beta*rad),y=Math.sin(beta*rad)
 return Math.asin(Math.max(-1,Math.min(1,x*Math.cos(angle*rad)+y*Math.sin(angle*rad))))/rad
}
export function steering(delta){
 const a=Math.min(1,Math.max(0,(Math.abs(delta)-2.4)/24))
 return Math.sign(delta)*a**1.25
}
export function makeTilt(update){
 let active=false,pending=false,last=null,zero=null,axis,timeout,turn=0
 function stop(note=''){
  clearTimeout(timeout)
  window.removeEventListener('deviceorientation',read)
  active=pending=false
  last=zero=null;turn=0
  update(note)
 }
 function centre(){
  zero=last;turn=0
 }
 function read(e){
  const angle=screen.orientation?.angle??window.orientation??0
  const sample=roll(e.beta,e.gamma,angle)
  if(sample===null)return
  last=sample
  if(axis!==angle||zero===null){axis=angle;centre()}
  if(!active){
   clearTimeout(timeout);active=true;pending=false
   update('Tilt on. Hold your phone level to drive straight.')
  }
 }
 async function toggle(){
  if(pending)return
  if(active){stop('Touch steering on.');return}
  const api=window.DeviceOrientationEvent
  if(!api||!window.isSecureContext){stop('Tilt unavailable. Use the steering buttons.');return}
  pending=true;update('Hold your phone in the driving position.')
  try{
   if(typeof api.requestPermission==='function'&&await api.requestPermission()!=='granted'){
    stop('Motion access denied. Use the steering buttons.');return
   }
   if(!pending)return
   window.addEventListener('deviceorientation',read)
   timeout=setTimeout(()=>stop('No tilt signal. Use the steering buttons.'),3000)
  }catch{stop('Motion access unavailable. Use the steering buttons.')}
 }
 function step(dt){
  if(!active)return 0
  turn+=(steering(last-zero)-turn)*(1-Math.exp(-dt*17))
  return turn
 }
 return {get enabled(){return active},get waiting(){return pending},toggle,centre,step,get turn(){return turn}}
}
