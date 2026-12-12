import {CatmullRomCurve3,Vector3} from 'three'
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), mod=(x,n)=>(x%n+n)%n, wrap=x=>mod(x+Math.PI,Math.PI*2)-Math.PI
const curve=new CatmullRomCurve3([[0,0],[0,-120],[32,-209],[129,-247],[217,-209],[249,-132],[340,-92],[396,-30],[354,49],[236,79],[180,140],[87,170],[16,115],[0,60]].map(([x,z])=>new Vector3(x,0,z)),true)
curve.arcLengthDivisions=5000
export const length=Math.round(curve.getLength()), laps=2, step=1/120
const path=curve.getSpacedPoints(length)
for(let i=0;i<length;i++){
 const d=path[(i+1)%length].clone().sub(path[mod(i-1,length)])
 path[i].yaw=Math.atan2(d.x,-d.z)
}
export function at(s,d=0){
 s=mod(s,length)
 const i=Math.floor(s),t=s-i,a=path[i],b=path[(i+1)%length],yaw=a.yaw+wrap(b.yaw-a.yaw)*t
 return {x:a.x+(b.x-a.x)*t+Math.cos(yaw)*d,z:a.z+(b.z-a.z)*t+Math.sin(yaw)*d,yaw,k:wrap(b.yaw-a.yaw)}
}
export function grid(){
 return Array.from({length:6},(_,i)=>({i,s:-3-(5-i)*6,d:i%2?1.65:-1.65,u:0,v:0,r:0,h:0,steer:0,ax:0,ay:0,slip:0,brake:0,rpm:850,gear:1,throttle:0,hit:0,time:0,lap:0,split:0,best:Infinity}))
}
// Standing water follows the same patches as the road shader.
export function water(s,d){return Math.max(0,Math.sin(.19*s+1.4*d)+.45*Math.cos(.39*s-.7*d)-.6)}
const mass=1290, a=1.26,b=1.33,L=a+b,height=.53,I=2020,g=9.81
export function drive(c,input,wet,dt=step){
 let {s,d,u,v,h,r}=c
 const speed=Math.abs(u),edge=Math.abs(d)>5.64
 let {gas,stop,turn,hand}=input
 let reverse=u<-.1||stop&&u<.08&&!gas
 if(reverse)[gas,stop]=[stop,gas]
 const mu=(edge?.46:.99)-wet*(edge?.15:.27)-wet*water(s,d)*Math.min(.22,speed*.007)
 const angle=Math.min(.56, .038+L*10.8/(u*u+12))
 c.steer+=(turn*angle-c.steer)*(1-Math.exp(-dt*(turn?5.8:9)))
 const steer=c.steer
 const ratios=[0,12.2,7.7,5.2,3.85]
 let gear=Math.max(1,c.gear)
 if(speed*ratios[gear]*27>5050&&gear<4)gear++
 if(speed*ratios[gear]*27<2720&&gear>1)gear--
 c.gear=reverse?-1:gear
 let ratio=reverse?12:ratios[gear]
 c.rpm=Math.max(850+gas*800,speed*ratio*27)
 const torque=245-65*((c.rpm-3300)/2700)**2
 const thrust=gas*(reverse?-1:1)*Math.max(0,torque)*ratio*.87/.353*(c.rpm>5520||reverse&&speed>9?0:1)
 const fz=mass*clamp((g*b-c.ax*height)/L,2.7,7.5),rz=mass*g-fz
 const brake=stop*Math.min(mass*10.4,speed*mass/dt)*Math.sign(u)
 const sin=Math.sin(steer),cos=Math.cos(steer)
 // Slip angles in each wheel frame. Regularisation at walking speed prevents low-speed chatter.
 const af=Math.atan2((v+a*r)*cos-u*sin,Math.max(3.6,Math.abs(u*cos+(v+a*r)*sin)))
 const ar=Math.atan2(v-b*r,Math.max(3.6,speed))
 function tyre(fx,alpha,limit,stiff){
   const fy=-limit*Math.tanh(stiff*alpha/limit)
   const scale=Math.max(1,Math.hypot(fx,fy)/limit)
   return [fx/scale,fy/scale]
 }
 let [fx,fy]=tyre(-.62*brake,af,fz*mu,76000)
 const traction=clamp(1-Math.abs(ar)*4.4,.28,1)
 let [rx,ry]=tyre(thrust*traction-.38*brake-(hand?Math.sign(u)*5600:0),ar,rz*mu*(hand?.54:1),84000)
 const lat=fy*cos+fx*sin, drag=u*speed*.49+Math.tanh(2*u)*(176+wet*59+(edge?1650:0)+(gas?0:210))
 let ax=(rx+fx*cos-fy*sin-drag)/mass,ay=(lat+ry)/mass
 c.ax+=(ax-c.ax)*dt*7;c.ay+=(ay-c.ay)*dt*6
 c.slip=Math.max(Math.abs(af),Math.abs(ar),Math.abs(thrust)/(mu*rz)*.16)
 c.throttle=gas;c.brake=stop||hand
 // Body frame momentum, yaw inertia and mild steering stability assistance.
 c.r+=dt*((a*lat-b*ry)/I-r*(hand?.2:1.14)+(hand?0:clamp(ar*11,-3,3)))
 c.u+=dt*(ax+r*v);c.v+=dt*(ay-r*u)
 if(!gas&&Math.abs(c.u)<.07)c.u=0
 const k=at(s).k
 const ds=(c.u*Math.cos(h)-c.v*Math.sin(h))/(1-d*k)
 c.s+=ds*dt;c.d+=dt*(c.u*Math.sin(h)+c.v*Math.cos(h));c.h=wrap(h+(c.r-ds*k)*dt)
 c.hit=Math.max(0,c.hit-dt)
 const side=Math.sign(c.d),bound=6.15-1.18*Math.abs(Math.sin(c.h))
 if(Math.abs(c.d)>bound){
   const normal=(c.u*Math.sin(c.h)+c.v*Math.cos(c.h))*side
   c.d=bound*side
   if(normal>1&&!c.hit)c.hit=.32
   if(normal>0){
     c.u-=1.22*normal*side*Math.sin(c.h);c.v-=1.22*normal*side*Math.cos(c.h)
     const tangent=c.u*Math.cos(c.h)-c.v*Math.sin(c.h)
     c.r*=.7
     c.h*=Math.exp(-dt*20)
     const away=side*(-.42-normal*.15)
     c.u=tangent*Math.cos(c.h)*(1-dt*1.5)+away*Math.sin(c.h)
     c.v=-tangent*Math.sin(c.h)+away*Math.cos(c.h)
   }
 }
}
export function recover(c){
 Object.assign(c,{u:0,v:0,h:0,r:0,steer:0,ax:0,ay:0,d:0,hit:0})
}
export function target(s,wet){
 let limit=47
 for(let i=0;i<=152;i+=8){
  const k=Math.abs(wrap(at(s+i+8).yaw-at(s+i-8).yaw))/16
  limit=Math.min(limit,Math.sqrt((6.5-2.05*wet)/Math.max(k,.001)+Math.max(0,i-7)*(10-3.4*wet)))
 }
 return limit
}
export function rivals(c,cars,wet,dt){
 let desired=target(c.s,wet)*(.68+.035*c.i)
 let lane=1.86*Math.sin(c.s*.011+c.i*2.3)
 for(const other of cars)if(other!==c){
   const diff=wrap((other.s-c.s)*Math.PI*2/length)*length/(Math.PI*2)
   if(diff>=0&&diff<16&&Math.abs(other.d-c.d)<2.4){
     lane=clamp(other.d+(c.d>=other.d?2.65:-2.65),-4,4)
     if(diff<6)desired=Math.min(desired,Math.max(0,other.u-1))
   }
 }
 let accel=clamp((desired-c.u)*2,-6.8,Math.min(3.45-wet*.72,75/(c.u+1)))
 c.brake=accel<-.9;c.u+=accel*dt
 c.v+=clamp(1.1*(lane-c.d)-c.v,-dt*2,dt*2)
 c.d=clamp(c.d+dt*c.v,-4.55,4.55);c.s+=c.u*dt/(1-c.d*at(c.s).k)
 c.h=Math.atan2(c.v,c.u+5);c.ay=c.u*c.u*at(c.s).k;c.ax=accel
}
export function contact(p,o){
 const ds=mod(p.s-o.s+length/2,length)-length/2,dd=p.d-o.d
 const xs=4.34-Math.abs(ds),xd=1.83-Math.abs(dd)
 if(xs<=0||xd<=0)return
 if(xs<xd){
  const n=Math.sign(ds)||1,impact=(o.u-p.u)*n
  p.s+=n*xs*.5;o.s-=n*xs*.5
  if(impact>0){p.u+=impact*n*.61;o.u-=impact*n*.61;if(impact>1)p.hit=.35}
 }else{
  const n=Math.sign(dd)||1
  p.d+=n*xd*.55;o.d-=n*xd*.45
  const dv=o.v-p.v-p.u*Math.sin(p.h)
  if(dv*n>0){p.v+=dv*.65;o.v-=dv*.35;if(Math.abs(dv)>1)p.hit=.25}
 }
}
