import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
const V=T.Vector3, pi=Math.PI
export function texture(w,h,paint){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;paint(canvas.getContext('2d'),w,h)
 const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;return t
}
export function batch(root){
 let bins=new Map()
 root.updateMatrixWorld(true)
 for(let m of [...root.children]){
  if(!m.isMesh||Array.isArray(m.material))continue
  let g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone()
  if(!m.material.map)g.deleteAttribute('uv');g.applyMatrix4(m.matrix)
  if(!bins.has(m.material))bins.set(m.material,[])
  bins.get(m.material).push(g);root.remove(m)
 }
 for(let [mat,geos] of bins)root.add(new T.Mesh(mergeGeometries(geos),mat))
}
export function roadster(col,id){
 const root=new T.Group(),body=new T.Group();root.add(body)
 const detail=id===0,standard=(color,metalness=0,roughness=.48)=>new T.MeshStandardMaterial({color,metalness,roughness})
 const red=standard(col,.34,.19),silver=standard(0xe8f0ff,.92,.12),black=standard(0x0b0d11),cream=standard(0xffedcf),leather=standard(0x432319),skin=standard(0xbe8464),rubber=standard(0x141619,0,.78)
 const emission=color=>new T.MeshBasicMaterial({color})
 const lamp=emission(0xffdb98),tail=emission(0xff2716),amber=emission(0xff870c)
 red.side=T.DoubleSide
 function mesh(geo,m,x=0,y=0,z=0,parent=body){
  let obj=new T.Mesh(geo,m);obj.position.set(x,y,z);parent.add(obj);return obj
 }
 function oval(m,x,y,z,w,h,d,parent=body){
  const o=mesh(new T.SphereGeometry(1,detail?28:12,detail?16:9),m,x,y,z,parent);o.scale.set(w,h,d);return o
 }
 function box(m,x,y,z,w,h,d,r=.01){
  return mesh(new RoundedBoxGeometry(w,h,d,detail?3:1,r),m,x,y,z)
 }
 function line(m,points,r=.012,closed=false,parent=body){
  let curve=new T.CatmullRomCurve3(points.map(p=>new V(...p)),closed)
  return mesh(new T.TubeGeometry(curve,detail?points.length*6:points.length*2,r,detail?8:5,closed),m,0,0,0,parent)
 }
 // Loft rounded longitudinal body sections. Outer wings rise above the bonnet and taper into the boot.
 const profiles=[[-2.15,.31,.64,.56],[-2.09,.60,.79,.69],[-1.93,.788,.855,.86],[-1.68,.858,.891,.955],[-1.31,.89,.915,.994],[-.88,.86,.939,.958],[-.36,.805,.942,.886],[-.16,.794,.921,.847],[.1,.78,.862,.799],[.5,.793,.825,.776],[.82,.82,.858,.808],[1.02,.865,.916,.907],[1.27,.885,.91,.954],[1.49,.87,.86,.92],[1.78,.826,.76,.823],[2,.759,.61,.686],[2.13,.644,.49,.54],[2.17,.52,.4,.407]]
 const interp=new T.CatmullRomCurve3(profiles.map(([z,w,h])=>new V(z,w,h)),false,'catmullrom')
 const wing=new T.CatmullRomCurve3(profiles.map(([z,w,h,f])=>new V(z,w,f)),false,'catmullrom')
 const count=detail?119:51
 for(const sign of [-1,1]){
  const verts=[],idx=[],sill=[]
  for(let i=0;i<=count;i++){
   let {x:z,y:w,z:h}=interp.getPoint(i/count),f=wing.getPoint(i/count).z
   let arch=Math.abs(z+1.31),bottom=arch<.435?.36+Math.sqrt(.435**2-arch**2):.216
   let p=[[0,h],[.28*w,h-.012],[.52*w,h-.047],[.66*w,h-.081],[.76*w,f-.022],[.85*w,f],[.932*w,f-.028],[.985*w,f-.088],[w,Math.max(bottom,f-.19)],[.979*w,bottom],[.68*w,bottom],[.58*w,.212],[0,.208]]
   if(z>-.2&&z<1.03)sill.push([sign*w*.774,f+.007,z])
   p.forEach(([x,y],j)=>{
    verts.push(sign*x,y,z)
    if(i&&j&&!(j<=4&&z>-.148&&z<1.031)){
     let q=i*p.length+j,u=q-p.length
     if(sign>0)idx.push(u-1,q-1,q,u-1,q,u)
     else idx.push(u-1,q,q-1,u-1,u,q)
    }
   })
  }
  let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setIndex(idx);geo.computeVertexNormals();mesh(geo,red)
  line(silver,sill,.014)
  const x=sign*.64
  oval(red,x,.656,-1.912,.174,.18,.152)
  oval(silver,x,.652,-2.018,.148,.148,.076)
  oval(lamp,x,.652,-2.048,.124,.124,.064)
  if(detail){
   oval(emission(0xfff9d8),x,.652,-2.084,.084,.076,.033)
   for(let i=-5;i<=5;i++)line(lamp,[[x+i*.016,.59,-2.108],[x+i*.016,.708,-2.108]],.002)
  }
  oval(amber,x,.866,-1.826,.047,.047,.058)
  oval(silver,x,.82,-.33,.078,.048,.036)
  line(silver,[[x,.78,-.33],[x,.89,-.31],[x+sign*.114,.95,-.26]],.013)
  oval(silver,x+sign*.11,.956,-.26,.083,.057,.036)
  oval(red,x,.591,1.998,.105,.122,.102)
  oval(silver,x,.597,2.061,.085,.094,.058)
  oval(tail,x,.596,2.091,.071,.079,.046)
  oval(amber,x,.484,2.079,.038,.024,.038)
  line(silver,[[sign*.246,.302,2.218],[sign*.568,.307,2.199],[sign*.757,.303,2.09],[sign*.79,.3,1.99]],.048)
  box(silver,sign*.334,.336,2.227,.077,.266,.092,.038)
  line(silver,[[sign*.195,.313,-2.227],[sign*.644,.32,-2.182],[sign*.78,.31,-2.07]],.045)
  oval(silver,sign*.273,.359,-2.228,.049,.144,.053)
  const seat=box(cream,sign*.3,.722,.773,.564,.48,.155,.074);seat.rotation.x=.18
  for(let j=-3;j<=3;j++)box(cream,sign*.3+j*.064,.746,.702,.063,.339,.036,.015).rotation.x=.18
  line(cream,[[sign*.618,.846,.645],[sign*.635,.964,.974],[sign*.48,.991,1.057],[sign*.24,.984,1.077],[0,.97,1.09]],.062)
  line(silver,[[sign*.62,.81,-.13],[sign*.594,1.319,.029],[sign*.33,1.344,.026],[0,1.352,.023]],.022)
  line(silver,[[sign*.6,.901,-.157],[sign*.294,.941,-.186],[0,.955,-.19]],.014)
  if(detail){
   line(black,[[sign*.809,.797,.233],[sign*.785,.514,.241],[sign*.779,.257,.257],[sign*.799,.245,.681],[sign*.825,.496,.75],[sign*.823,.795,.781]],.005)
   line(red,Array.from({length:35},(_,i)=>[sign*(.869-.06*((i-17)/17)**2),.306+.505*Math.sin(i*pi/34),1.299+.457*Math.cos(i*pi/34)]),.009)
   oval(silver,sign*.871,.381,1.235,.022,.052,.052)
  }
  for(let z of [-1.31,1.3]){
   const pivot=new T.Group(),wheel=new T.Group();root.add(pivot);pivot.add(wheel)
   pivot.position.set(sign*(z<0?.741:.681),.357,z)
   pivot.name=z<0?'front':'rear'
   let tyre=mesh(new T.TorusGeometry(.273,.088,detail?16:8,detail?52:24),rubber,0,0,0,wheel)
   tyre.rotation.y=pi/2;tyre.scale.z=1.18
   oval(black,0,0,0,.07,.261,.261,wheel)
   for(let r of [.211,.236,.062])mesh(new T.TorusGeometry(r,.013,6,36),silver,.088*sign,0,0,wheel).rotation.y=pi/2
   oval(silver,.111*sign,0,0,.041,.061,.061,wheel)
   if(detail)for(let i=0;i<40;i++){
    let a=i*pi/20,b=a+(i%2?.39:-.39)
    mesh(new T.CylinderGeometry(.004,.004,.197,4),silver,.09*sign,.12*Math.cos(a),.12*Math.sin(a),wheel).rotation.x=b
   }
   batch(wheel)
  }
 }
 box(black,0,.49,.448,1.32,.39,1.26)
 box(red,0,.381,2.088,1.11,.23,.153,.06)
 oval(silver,0,.584,-2.122,.229,.302,.074)
 oval(black,0,.59,-2.146,.214,.283,.064)
 for(let i=-8;i<=8;i++){
  const x=i*.024,f=Math.sqrt(1-(x/.21)**2)
  line(silver,[[x,.59-.266*f,-2.162-.025*f],[x,.59,-2.16-.061*f],[x,.59+.266*f,-2.162-.025*f]],.006)
 }
 box(black,0,.261,-2.222,.397,.123,.027)
 const glass=standard(0xb2d4ed,.36,.1);glass.transparent=true;glass.opacity=.23;glass.side=T.DoubleSide;glass.depthWrite=false
 mesh(new T.PlaneGeometry(1.178,.454),glass,0,1.125,-.073).rotation.x=.438
 box(silver,0,1.245,.051,.183,.066,.036)
 box(leather,0,.842,-.129,1.19,.162,.129,.053)
 mesh(new T.TorusGeometry(.174,.013,8,32),leather,-.295,.91,.12).rotation.x=-.39
 // Driver, leather jacket, gloves and period open-face helmet
 oval(black,-.293,.866,.544,.242,.249,.162)
 for(const s of [-1,1])line(black,[[-.293+s*.183,.938,.52],[-.293+s*.236,.832,.311],[-.293+s*.158,.96,.121]],.059)
 oval(skin,-.293,1.103,.487,.121,.143,.133)
 oval(cream,-.293,1.168,.509,.151,.146,.164)
 oval(black,-.293,1.127,.504,.154,.034,.171)
 oval(black,-.293,1.127,.373,.136,.058,.05)
 box(cream,0,.945,1.088,1.23,.116,.216,.058)
 line(black,[[-.39,.84,1.48],[-.39,.756,1.746],[-.356,.564,2.051],[0,.536,2.085],[.356,.564,2.051],[.39,.756,1.746],[.39,.84,1.48]],.004)
 oval(silver,0,.628,1.996,.071,.033,.053)
 box(silver,0,.394,2.185,.474,.15,.032)
 const plate=texture(512,160,c=>{c.fillStyle='#0c1016';c.fillRect(0,0,512,160);c.fillStyle='#fff6df';c.font='bold 113px Arial';c.textAlign='center';c.fillText('CO • 0'+(id+1),256,122)})
 plate.anisotropy=8;mesh(new T.PlaneGeometry(.451,.131),new T.MeshBasicMaterial({map:plate}),0,.395,2.204)
 for(let x of [.407,.49]){
  oval(silver,x,.181,2.091,.037,.037,.164);oval(black,x,.181,2.212,.029,.029,.061)
 }
 batch(body)
 root.userData={body,tail,wheels:root.children.slice(1)}
 return root
}
