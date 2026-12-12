import * as T from 'three'
import {at,length,clamp} from './physics.js'
import {texture,roadster,batch} from './car.js'
const V=T.Vector3,pi=Math.PI
let seed=249
function rnd(){seed=seed*16807%2147483647;return seed/2147483647}
function asphalt(){
 return texture(1024,1024,(c,w,h)=>{
  const img=c.createImageData(w,h)
  for(let i=0;i<img.data.length;i+=4){
   const a=58+Math.pow(rnd(),2)*135
   img.data.set([a,a,a,255],i)
  }
  c.putImageData(img,0,0)
  for(let i=0;i<20000;i++){
   c.fillStyle=rnd()>.48?'#00000020':'#eeeeee16'
   c.fillRect(rnd()*w,rnd()*h,1+rnd()*4,1+rnd()*60)
  }
 })
}
function forest(type){
 return texture(512,1024,(c,w,h)=>{
  c.fillStyle='#201e19';c.fillRect(248,60,15,964)
  for(let i=0;i<5100;i++){
   let t=rnd(),f=type===0?(.09+t*.88)*(1+.135*Math.sin(t*85)):Math.sqrt(1-(t*2-1)**2)*.82
   let x=(rnd()-.5)*w*.86*f,y=t*845+46+Math.abs(x)*.34
   const l=6+rnd()*14+(-x/27)-t*4
   c.fillStyle='hsl('+(138+rnd()*31)+' 23% '+l+'%)'
   c.beginPath();c.ellipse(x+256,y,4+rnd()*14,6+rnd()*29,Math.sign(x)*-.69,0,2*pi);c.fill()
   for(let j=0;j<10;j++)c.fillRect(x+225+rnd()*62,y-24+rnd()*48,rnd()*6,2+rnd()*7)
  }
 })
}
function villa(){
 return texture(768,768,(c,w,h)=>{
 c.fillStyle='#c5a37b';c.fillRect(0,0,w,h)
 for(let y=0;y<3;y++){
  c.fillStyle='#e4c69e';c.fillRect(0,y*256,w,14)
  c.fillStyle='#645647';c.fillRect(0,y*256+14,w,4)
  for(let i=0;i<4;i++){
   let x=i*192+48,b=256*y+54
   c.fillStyle='#e2cba9';c.fillRect(x-9,b-9,114,171)
   c.fillStyle='#202625';c.fillRect(x-37,b,170,150)
   c.fillStyle=rnd()<.45?'#ffcc76':'#45464b';c.fillRect(x+6,b+6,84,138)
   c.fillStyle='#252427';c.fillRect(x+45,b,5,150);c.fillRect(x,b+52,96,6)
   c.fillStyle='#fae4c5';c.fillRect(x-16,b+150,128,12)
  }
 }
 for(let i=0;i<60000;i++){c.fillStyle='#251e1618';c.fillRect(w*rnd(),h*rnd(),2,3)}
 })
}
function ribbon(lo,hi,y1,y2,mat){
 const p=[],u=[],idx=[]
 for(let i=0;i<=length;i++){
  const a=at(i,lo),b=at(i,hi);p.push(a.x,y1,a.z,b.x,y2,b.z);u.push(lo,i,hi,i)
  if(i){const j=i*2;idx.push(j-2,j-1,j,j,j-1,j+1)}
 }
 let g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2))
 g.setIndex(idx);g.computeVertexNormals()
 return new T.Mesh(g,mat)
}
export async function create(canvas){
 const mobile=matchMedia("(any-pointer:coarse)").matches||navigator.maxTouchPoints>0
 const renderer=new T.WebGLRenderer({canvas,antialias:!mobile,powerPreference:'high-performance'})
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(54,1,.06,910),mirror=cam.clone()
 const image=await new T.TextureLoader().loadAsync(__LAKE__)
 image.colorSpace=T.SRGBColorSpace;image.wrapS=T.MirroredRepeatWrapping;image.repeat.set(2,1)
 let sky=new T.Mesh(new T.CylinderGeometry(374,374,391,144,1,true),new T.MeshBasicMaterial({map:image,side:T.BackSide,fog:false}))
 sky.position.y=89;scene.add(sky)
 scene.background=new T.Color(0x687e94)
 const env=new T.WebGLCubeRenderTarget(256,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 let cube=new T.CubeCamera(.1,650,env);cube.update(renderer,scene)
 scene.environment=env.texture;scene.environmentIntensity=1.55
 scene.add(new T.HemisphereLight(0xe4efff,0x7a758b,1.28))
 const sun=new T.DirectionalLight(0xffecdd,1.78);sun.position.set(-6,10,-6);scene.add(sun)
 scene.fog=new T.FogExp2(0x98aabc,.0068)
 const rt=new T.WebGLRenderTarget(800,450)
 const noise=asphalt();noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.anisotropy=8;noise.colorSpace=T.NoColorSpace
 const roadMat=new T.ShaderMaterial({
 uniforms:{reflection:{value:rt.texture},noise:{value:noise},wet:{value:1},car:{value:new V()},dir:{value:new T.Vector2()}},
 vertexShader:`varying vec2 tc; varying vec4 clip; varying vec3 pos;
 void main(){pos=position;tc=uv;clip=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=clip;}`,
 fragmentShader:`uniform sampler2D reflection,noise; uniform float wet; uniform vec3 car; uniform vec2 dir;
 varying vec2 tc; varying vec4 clip; varying vec3 pos;
 void main(){
 float d=tc.x,s=tc.y,x=abs(d);
 float n=texture2D(noise,tc*.115).r;
 float grain=texture2D(noise,tc*.44).r;
 float pool=max(0.,sin(s*.19+d*1.4)+.45*cos(s*.39-.7*d)-.6);
 float tire=2.-smoothstep(.0,.36,abs(x-2.04))-smoothstep(.0,.34,abs(x-3.44));
 vec3 base=vec3(.075,.088,.105)*(.32+n+grain*.37-tire*.16);
 float edge=1.-smoothstep(.065,.09,abs(x-5.47));
 float center=(1.-smoothstep(.048,.072,x))*step(4.8,mod(s,8.));
 float line=max(edge,center);
 if(s<1.65)line=mod(floor(s/.55)+floor(d/.55),2.);
 if(x>5.67)base=(mod(s,4.)<2.?vec3(.58,.038,.027):vec3(.78))*(.25+n);
 if(x>6.3)base=vec3(.09,.102,.086)*(.1+n);
 base=mix(base,vec3(.76,.8,.78)*(.32+grain),line*.89);
 vec2 st=clip.xy/clip.w*vec2(.5,-.5)+.5;
 float f=clamp(1.-cameraPosition.y/max(1.,distance(pos,cameraPosition)),0.,1.);
 vec2 ripple=vec2(n-.43,texture2D(noise,tc*.029).r-.43)*vec2(.036,.17)*(1.1-.71*pool);
 vec3 ref=texture2D(reflection,clamp(st+ripple,.003,.997)).rgb;
 float gloss=wet*clamp(.105+.42*f*f+pool*.33+(n-.46)*.58,.03,.89);
 vec3 rgb=mix(base*(1.-wet*.55),ref,gloss);
 vec2 rel=pos.xz-car.xz;float z=dot(rel,dir),a=dot(rel,vec2(dir.y,-dir.x));
 rgb+=vec3(1.,.69,.36)*smoothstep(1.,2.5,z)*(1.-smoothstep(3.,16.,z))*(1.-smoothstep(.2,1.2+.21*z,abs(abs(a)-.64)))*(.13+n*.21);
 rgb=mix(rgb,vec3(.32,.398,.485),1.-exp(-.000043*clip.w*clip.w));
 gl_FragColor=vec4(rgb,1.);
 #include <colorspace_fragment>
 }`})
 // Near-shore ripples are anchored in the world. Fade to the panorama at the far shore.
 const lakeMat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  uniforms:{grain:{value:noise},time:{value:0}},
  vertexShader:`varying vec3 pos;
  void main(){pos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform float time;uniform sampler2D grain;varying vec3 pos;
  void main(){
    float wd=distance(cameraPosition,pos);
    vec2 q=pos.zx*vec2(.092,.024);
    float a=texture2D(grain,q+vec2(.009,.003)*time).r;
    float b=texture2D(grain,q*.49+vec2(-.004,.003)*time).r;
    float ripples=sin(pos.z*9.+b*13.+time*1.4)*.04+sin(pos.x*3.+a*8.+time)*.036;
    vec3 water=mix(vec3(.027,.068,.104),vec3(.31,.395,.48),smoothstep(.31,.69,a*.44+b*.56+ripples));
    gl_FragColor=vec4(water,1.-smoothstep(12.,45.,wd));
    #include <colorspace_fragment>
  }`
 })
 scene.add(ribbon(-65,-7,-.83,-.83,lakeMat))
 const road=ribbon(-7.4,7.4,0,0,roadMat);scene.add(road)
 const basic=(color,opts={})=>new T.MeshBasicMaterial({color,...opts}),mat=(color,opts={})=>new T.MeshLambertMaterial({color,side:T.DoubleSide,...opts})
 const rail=mat(0x879098),black=mat(0x20282f),ground=mat(0x354737,{map:noise}),roof=mat(0x66433a),wall=basic(0xaca69a,{map:villa()}),light=basic(0xffdc9d),red=basic(0xd73120),white=basic(0xdddeda)
 const glow=texture(128,128,c=>{
  let grad=c.createRadialGradient(64,64,0,64,64,64);grad.addColorStop(0,'white');grad.addColorStop(.12,'#ffffff99');grad.addColorStop(.38,'#ffffff39');grad.addColorStop(1,'#ffffff00');c.fillStyle=grad;c.fillRect(0,0,128,128)
 })
 const lamps=basic(0xff9832,{map:glow,transparent:true,blending:T.AdditiveBlending,depthWrite:false})
 const trees=[0,1].map(i=>mat(0xa5b3ac,{map:forest(i),alphaTest:.45}))
 const chevron=basic(0xffffff,{map:texture(128,128,c=>{
   c.fillStyle='#ffcc37';c.fillRect(0,0,128,128);c.lineWidth=35;c.strokeStyle='#0b1116';c.beginPath();c.moveTo(35,-8);c.lineTo(94,64);c.lineTo(35,136);c.stroke()
 }),side:T.DoubleSide})
 const sign=basic(0xffffff,{map:texture(2048,192,c=>{
 c.fillStyle='#161d25';c.fillRect(0,0,2048,192)
 for(let i of [0,1])for(let x=0;x<8;x++)for(let j=0;j<4;j++){
   c.fillStyle=(x+j)%2?'#f4ece0':'#ec3326';c.fillRect(i*1664+x*48,j*48,48,48)
 }
 c.font='italic 900 142px Arial';c.fillStyle='#fbf7ef';c.textAlign='center';c.fillText('ROSSO CORSA',1024,148)
 })})
 const plane=new T.PlaneGeometry(),box=new T.BoxGeometry(),bins=new Map(),obj=new T.Object3D()
 function place(m,s,d,y,w,h,depth=0,rot=0){
  let p=at(s,d);obj.position.set(p.x,y,p.z);obj.rotation.y=-p.yaw+rot;obj.scale.set(w,h,depth||1);obj.updateMatrix()
  if(!bins.has(m))bins.set(m,[])
  bins.get(m).push([obj.matrix.clone(),depth])
 }
 for(let side of [-1,1]){
  scene.add(ribbon(7.04*side,7.04*side,.38,.662,rail),ribbon(7.04*side,7.16*side,.662,.69,white),ribbon(7.1*side,7.1*side,.16,.335,rail))
  if(side>0)scene.add(ribbon(7,29,-.03,.64,ground))
  else{
   scene.add(ribbon(-7,-9,-.04,-.23,ground),ribbon(-9,-9,-.23,-.86,black))
   const bank=ribbon(-9,-22,-.23,-.05,ground)
   const pos=bank.geometry.attributes.position
   for(let j=1;j<pos.count;j+=2){
    const s=(j-1)/2
    const h=Math.max(Math.min(s-227,475-s),Math.min(s-832,1028-s))
    pos.setY(j,-3.2+3.36*clamp(h/17,0,1))
   }
   bank.geometry.computeVertexNormals();scene.add(bank)
  }
  for(let i=0;i<length;i+=4){
   place(black,i,7.15*side,.345,.16,.69,.15)
   place(i%8?red:white,i,7*side,.547,.08,.113,.32)
   let k=at(i).k
   if(side*k<-.011&&i%12===0){
    place(black,i,7.31*side,1,.08,2,.1);place(chevron,i,7.31*side,1.53,-side*1.03,1.04,0,-side*.63)
   }
   if(i%32===0&&(side>0||i<160||i>length-90)){
     place(black,i,7.63*side,2.97,.103,5.94,.103)
     place(black,i,6.79*side,5.89,1.76,.107,.131)
     place(light,i,6.03*side,5.79,.651,.139,.296)
     place(lamps,i-.24,6.03*side,5.74,3,3)
   }
   if(side>0||i>249&&i<453||i>855&&i<1005){
    for(let j=0;j<(side>0?3:1);j++){
     let loc=i+rnd()*4,dist=(10+j*6+rnd()*6)*side,h=7+rnd()*15,type=rnd()<.54?1:0
     let width=h*(type?.24:.54)
     for(let ang of [.46,-1.11])place(trees[type],loc,dist,h*.47,width,h,0,ang)
    }
   }
   if(side>0&&i%20===0&&(i<144||i>length-115||i>630&&i<810)){
    let height=9+rnd()*7
    place(wall,i,17,height/2,9,height,11)
    place(roof,i,17,height,9.9,.83,11.8)
    place(roof,i,17,height+1,7,.72,9)
   }
  }
  place(black,0,7.49*side,3.2,.41,6.4,.49)
 }
 place(black,0,0,6.1,15.4,1.5,.43);place(sign,-.24,0,6.1,15.3,1.44)
 for(let [m,arr] of bins){
   let o=new T.InstancedMesh(arr[0][1]?box:plane,m,arr.length)
   arr.forEach(([matrix],i)=>o.setMatrixAt(i,matrix));scene.add(o)
 }
 const shade=texture(128,256,c=>{c.fillStyle='black';c.filter='blur(8px)';c.fillRect(15,20,98,216)})
 const models=[0xb70519,0x12493c,0xf4cc67,0x24447c,0xf5dfbf,0x323436].map((col,i)=>{
   let car=roadster(col,i);scene.add(car)
   let shadow=new T.Mesh(new T.PlaneGeometry(2.58,5.34),basic(0x000000,{map:shade,transparent:true,opacity:.89,depthWrite:false}))
   shadow.rotation.x=-pi/2;shadow.position.y=.02;car.add(shadow)
   for(let x of [-.64,.64]){
    let flare=new T.Sprite(new T.SpriteMaterial({map:glow,color:0xff3010,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
    flare.position.set(x,.594,2.18);flare.name='flare';car.add(flare)
   }
   return car
 })
 const sprays=[]
 for(let i=0;i<110;i++){
  const p=new T.Sprite(new T.SpriteMaterial({map:glow,color:0xd6e7ef,depthWrite:false,transparent:true}))
  scene.add(p);sprays.push(p)
 }
 let yaw=0,mode=-1
 function resize(){
  const ratio=Math.min(devicePixelRatio,mobile?1.4:1.5,(mobile?1100:1800)/innerWidth,(mobile?1100:1250)/innerHeight)
  renderer.setPixelRatio(ratio);renderer.setSize(innerWidth,innerHeight,false)
  const quality=mobile?.33:.5
  rt.setSize(Math.floor(innerWidth*ratio*quality),Math.floor(innerHeight*ratio*quality))
  cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()
 }
 resize();window.addEventListener('resize',resize)
 function render(cars,view,wet,dt,clock){
  for(const c of cars){
   const m=models[c.i],p=at(c.s,c.d),{body,wheels,tail}=m.userData
   m.visible=!c.i||Math.hypot(p.x-models[0].position.x,p.z-models[0].position.z)<290
   m.position.set(p.x,0,p.z);m.rotation.y=-p.yaw-c.h
   body.rotation.z=-c.ay*.006;body.rotation.x=c.ax*.006
   tail.color.set(c.brake?0xff7153:0xf61a0d)
   for(let f of m.children)if(f.name==='flare')f.scale.setScalar(c.brake?1.08:.49)
   for(const w of wheels){w.children[0].rotation.x-=dt*c.u/.35;if(w.name==='front')w.rotation.y=-c.steer}
  }
  lakeMat.uniforms.time.value=clock
  const c=cars[0],p=at(c.s,c.d),heading=p.yaw+c.h
  const wanted=heading+(view===3?pi-.71:0)
  yaw=mode!==view?wanted:yaw+Math.atan2(Math.sin(wanted-yaw),Math.cos(wanted-yaw))*(1-Math.exp(-dt*(view===2?70:9)))
  mode=view
  const forward=new V(Math.sin(yaw),0,-Math.cos(yaw))
  let [dist,elev,pitch]=[[6.95,2.74,.218],[9.8,4.48,.312],[-.23,1.36,.096],[5.75,1.41,.098]][view]
  if(cam.aspect<.82&&view!==2)dist+=Math.min(3,(.82-cam.aspect)*5)
  cam.position.copy(models[0].position).addScaledVector(forward,-dist)
  cam.position.y=elev+c.hit*.086*Math.sin(clock*122)
  cam.fov=clamp(52+Math.abs(c.u)*.178+(1.43-cam.aspect)*15,50,81);cam.updateProjectionMatrix()
  cam.rotation.order='YXZ';cam.rotation.set(-pitch,-yaw,-c.ay*.00165,'YXZ')
  sky.position.copy(cam.position);sky.position.y=89
  for(let j=0;j<sprays.length;j++){
   const car=cars[j%6],m=models[car.i],t=(j*.2371+clock*1.72)%1,S=sprays[j]
   S.visible=wet>0&&car.u>3
   if(!S.visible)continue
   S.position.set((.74+t*.22)*(j%12<6?1:-1),.16+t*.4,1.52+t*(1.6+car.u*.085)).applyQuaternion(m.quaternion).add(m.position)
   S.material.opacity=wet*(1-t)*.26*Math.min(1,car.u/24);S.scale.setScalar(.59+t*2.66)
  }
  const uni=roadMat.uniforms;uni.wet.value=wet;uni.car.value.copy(models[0].position);uni.dir.value.set(Math.sin(heading),-Math.cos(heading))
  if(wet){
   mirror.copy(cam);mirror.position.y*=-1;mirror.rotation.x*=-1;mirror.rotation.z*=-1
   road.visible=false;renderer.setRenderTarget(rt);renderer.render(scene,mirror);renderer.setRenderTarget(null);road.visible=true
  }
  renderer.render(scene,cam)
 }
 return {render,reset(){mode=-1}}
}
