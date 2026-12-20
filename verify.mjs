import assert from 'node:assert/strict'
import {formatSeconds,formatTime,raceTimes} from './timing.js'
import {length,laps,at,grid,drive,step,recover,rivals,target,contact,clamp,wrap} from './physics.js'

// Recorded finish, minute rollover, and a fastest lap that would absorb 1 ms
// if computed by subtracting already rounded segments from the race total.
assert.equal(formatSeconds(Infinity),'--:--.---')
assert.equal(formatSeconds(59.9994),'00:59.999')
assert.equal(formatSeconds(59.9996),'01:00.000')
for(const [race,first,second,expected,best] of [
 [139+113*step,69+97*step,65.8,'02:19.942','01:05.800'],
 [138+3*step,69+step,65+step,'02:18.025','01:05.008'],
 [119.9996,56.9996,59.0004,'02:00.000','00:57.000']
]){
 const {total,laps,grid}=raceTimes(race,first,second)
 assert.equal(formatTime(total),expected)
 assert.equal(formatSeconds(race),expected)
 assert.equal(grid+laps[0]+laps[1],total)
 assert.equal(formatTime(Math.min(...laps)),best)
}
console.log('Race and lap rounding passed')
const coast={turn:0,gas:0,stop:0,hand:0}
const braking=[]
for(const wet of [0,.45,1]){
 let p=grid()[0];p.s=20;p.d=0;p.u=100/3.6
 let dist=0
 for(let i=0;i<1200&&p.u>0;i++){dist+=p.u*step;drive(p,{...coast,stop:1},wet)}
 console.log('100-0 km/h',wet,dist.toFixed(2),'m')
 assert.equal(p.u,0);braking.push(dist)
}
assert(braking[0]<braking[1]&&braking[1]<braking[2])
for(const wet of [1,0,.45]){
 const cars=grid(),p=cars[0]
 let gas=1,stop=0,turn=0,impacts=0,max=0,last=0,crossings=0
 for(let i=0;i<120*250;i++){
  if(i%10===0){
   const speed=target(p.s,wet)*.96
   gas=+(p.u<speed);stop=+(p.u>speed+1)
   const look=clamp(p.u*.55,5,22)
   const a=at(p.s,p.d),b=at(p.s+look,0)
   const error=wrap(Math.atan2(b.x-a.x,a.z-b.z)-a.yaw-p.h)
   const lock=Math.min(.56,.038+2.59*10.8/(p.u*p.u+12))
   turn=clamp(2*2.59*Math.sin(error)/look/lock*1.24,-1,1)
  }
  drive(p,{turn,gas,stop,hand:0},wet)
  for(let j=1;j<cars.length;j++)rivals(cars[j],cars,wet,step)
  for(let j=0;j<cars.length;j++)for(let n=j+1;n<cars.length;n++)contact(cars[j],cars[n])
  if(p.hit>0&&last<=0)impacts++;last=p.hit;max=Math.max(p.u,max)
  assert(Number.isFinite(p.h)&&Math.abs(p.d)<7.5)
  if(p.s>=length*crossings)crossings++
  if(crossings>laps){
   console.log('finish',wet,(i*step).toFixed(1),'s, max km/h',Math.round(max*3.6),'impacts',impacts,'position',1+cars.filter(c=>c.s>p.s).length,cars.map(c=>Math.round(c.s)))
   break
  }
 }
 assert.equal(crossings,3)
 recover(p);assert.equal(p.u,0);assert.equal(p.h,0)
}
