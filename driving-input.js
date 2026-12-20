// Driving buttons are momentary. Keyboard, finger and mouse/pen input
// must each release independently, even when they hold the same action.
export function bindDrivingInput(pad,playing){
 const buttons=[...pad.querySelectorAll('button[data-code]')]
 const held=new Set(),fingers=new Map(),pointers=new Map()
 const touchPointers=new Set()
 const nativeTouch='ontouchstart' in window
 function buttonAt(x,y){
  const hit=document.elementFromPoint(x,y)
  return buttons.find(b=>b.contains(hit))
 }
 function sync(){
  held.clear()
  for(const b of fingers.values())if(b)held.add(b.dataset.code)
  for(const b of pointers.values())if(b)held.add(b.dataset.code)
  for(const b of buttons)b.classList.toggle('down',held.has(b.dataset.code))
 }
 function clear(){
  fingers.clear()
  pointers.clear()
  touchPointers.clear()
  sync()
 }
 function touch(e){
  if(!playing()||!e.changedTouches||!e.touches)return
  // Suppress Safari's long-press and compatibility mouse actions only
  // for touches that start on a pedal or steering button.
  let driving=false
  for(const t of e.changedTouches){
   if(e.type==='touchstart'&&buttons.includes(t.target)){
    fingers.set(t.identifier,t.target)
   }
   if(!fingers.has(t.identifier))continue
   driving=true
   if(e.type==='touchend'||e.type==='touchcancel')fingers.delete(t.identifier)
   if(e.type==='touchmove')fingers.set(t.identifier,buttonAt(t.clientX,t.clientY))
  }
  if(driving&&e.cancelable)e.preventDefault()
  // A later touch event can repair a missing end event, even when it
  // comes from another control. Never infer release from force or time.
  const active=new Set(Array.from(e.touches,t=>t.identifier))
  if(!active.size)touchPointers.clear()
  for(const id of fingers.keys())if(!active.has(id))fingers.delete(id)
  sync()
 }
 if(nativeTouch){
  // A second release path if the browser interrupts the touch event stream.
  // Pointer IDs and Touch identifiers are unrelated. Only clear the full
  // set when the last tracked touch pointer has lifted or been cancelled.
  window.addEventListener('pointerdown',e=>{
   if(e.pointerType==='touch'&&playing())touchPointers.add(e.pointerId)
  },true)
  for(const name of ['touchstart','touchmove','touchend','touchcancel','touchforcechange']){
   window.addEventListener(name,touch,{capture:true,passive:false})
  }
 }
 pad.addEventListener('pointerdown',e=>{
  if(!playing()||e.button!==0||!buttons.includes(e.target))return
  if(nativeTouch&&e.pointerType==='touch')return
  e.preventDefault()
  pointers.set(e.pointerId,e.target)
  // Window listeners still receive release events if capture is unavailable.
  try{e.target.setPointerCapture?.(e.pointerId)}catch{}
  sync()
 })
 window.addEventListener('pointermove',e=>{
  if(!pointers.has(e.pointerId))return
  if(e.buttons===0)pointers.delete(e.pointerId)
  else pointers.set(e.pointerId,buttonAt(e.clientX,e.clientY))
  sync()
 },true)
 function endPointer(e){
  if(e.pointerType==='touch'&&nativeTouch){
   if(e.type!=='lostpointercapture'&&touchPointers.delete(e.pointerId)&&!touchPointers.size){
    fingers.clear()
    sync()
   }
  }else if(pointers.delete(e.pointerId))sync()
 }
 for(const name of ['pointerup','pointercancel','lostpointercapture']){
  window.addEventListener(name,endPointer,true)
 }
 const suppress=e=>{if(!e.target.closest?.("input"))e.preventDefault()}
 for(const name of ['selectstart','dragstart','webkitmouseforcewillbegin']){
  document.addEventListener(name,suppress,true)
 }
 pad.addEventListener('contextmenu',suppress)
 return {held,clear}
}
