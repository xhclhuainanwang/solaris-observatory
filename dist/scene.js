import {shadow} from './satellite.js'
import {framing} from './navigation.js'
import {makeField,prepareField,fieldFrame,drawField} from './field.js'
import {orbit as sampleOrbit} from './orbit.js'
import {gpu} from './gpu.js'
import {resolution,monitor,rasterBudget} from './perf.js'
import {B,list,major,state,relative,approx,AU,pos,mul,add,sub,unit,norm,clamp,PI,D,cos,sin,jd,day,sky} from './astro.js'
import {previewMap,camera,background,glow,orbitCam,makeStars,maps,globe,loadBody,route,surfaceType,getMap,path} from './render.js'
import {S,T,name,$,fmt,mobile,ic} from './ui.js'
const scratch=document.createElement('canvas')
export let stars=[]
let motionEnd=0,epochKey='',orbitPoints=new Map()
export function motion(){motionEnd=performance.now()+170}
window.addEventListener('rendererchange',()=>lastKey='')
let pick=[],clusters=[],stamp=0,lastKey='',dragging=false,tween=0
export const setStars=s=>{stars=makeStars(s)}
export function thumb(id,c){
 let g=c.getContext('2d');c.width=76;c.height=62
 globe(g,scratch,id,camera(id,S.t,.65,id==='saturn'?-.33:id==='uranus'?-.88:.14,id==='saturn'?.35:0),38,31,id==='saturn'?16:26,{mini:true,rings:id==='saturn'})
}
let field,buffer,fieldCount=0,fieldKey=''
const backdrop=document.createElement('canvas')
let backdropKey=''
function skyLayer(g,view,w,h,fov,faint){
 const key=[w,h,...view.x,...view.k,...view.y,fov,faint].join()
 if(key!==backdropKey){
  if(backdrop.width!==w||backdrop.height!==h){backdrop.width=w;backdrop.height=h}
  background(backdrop.getContext('2d'),view,stars,w,h,fov,faint)
  backdropKey=key
 }
 g.drawImage(backdrop,0,0)
}
export function transform(p,mode){let r=norm(p);return mode===2&&r>0?mul(p,Math.log1p(r*3)/r):p}
export function reset(mode=S.mode){
 S.journey=null;S.goal=1;S.spin=null;S.flight=false;S.mode=mode;S.zoom=1;S.off=[0,0];S.pan=[0,0,0];S.cut=false;S.roll=mode?0:S.id==='saturn'?-.37:.22
 S.yaw=mode?.32:1.12;S.pitch=mode===1?1.16:mode===2?.56:S.id==='saturn'?-.34:['uranus','pluto'].includes(S.id)?-.68:.23
 if(mode===1){S.scale=3;if(S.b.parent)S.id=S.b.parent;if(S.id==='sun')return reset(2)}
 if(!mode)S.scale=3
 if(mode===2&&S.scale===3)S.scale=2
 tween=performance.now()
}
export function setMoving(v){dragging=v}
export function hit(x,y){return pick.find(q=>Math.hypot(x-q.x,y-q.y)<q.r)?.id}
function mapSpace(g,w,h,t,s,tracking=null){
 const local=s.mode===1,host=local?s.id:s.frame,base=tracking?tracking.base:pos(state(host,t)),ratio=local?B[host].r:AU
 // Framing follows CSS pixels even when the backing buffer changes resolution.
 const cssWidth=s.full?w:$('#sky').clientWidth||w
 const focus=local?s.moon:s.id
 const log=s.scale===2,real=s.scale===0,available=mobile()?.88:Math.max(.32,1-((s.left?230:0)+(s.right?293:0))/cssWidth)
 let span=local?Math.max(...list.filter(i=>B[i].parent===host).map(i=>B[i].a/ratio),6):log?5.65:36
 let dist=span*(local?2.34:2.7)/Math.min(w*available/h*.85,1)/s.zoom
 const flying=s.flight&&!s.tour
 let key=[t,host,s.scale,local,tracking?.base].join()
 if(key!==epochKey){orbitPoints.clear();epochKey=key}
 let view=tracking?.view||orbitCam(s.yaw,s.pitch,dist,w,h,s.pan)
 if(flying){
  view=orbitCam(s.yaw,s.pitch,1,w,h,add(s.pan,view.k),51)
  let nav=$('#range')
  if(nav){let r=norm(sub(mul(sub(pos(state(s.id,t)),base),1/AU),s.pan))*AU
   nav.textContent=name(s.id)+'　'+fmt(r,0)+' km　·　'+fmt(s.speed,3)+' km/s'}
 }
 if(s.gl)s.gl.background(view,w,h,tracking?63:flying?51:40,s.style===1)
 else skyLayer(g,view,w,h,tracking?63:flying?51:40,s.style===1)
 const coords=p=>transform(mul(sub(p,base),1/ratio),s.scale)
 let project=p=>view.map(transform(mul(sub(p,base),1/ratio),s.scale))
 let sun=pos(state('sun',t)),bodies=local?[host,...list.filter(i=>B[i].parent===host)]:list.filter(i=>!B[i].parent||flying||tracking)
 const px=w/cssWidth
 let scale=clamp(Math.min(w/1300,h/750),.7,1.6),display=[],occupied=[],paths=[]
 if(s.groups&&!local&&(!tracking||tracking.distance>AU*.08)){
  if(!clusters.length)clusters=makeField()
  let j=pos(relative('jupiter','sun',t)),phase=Math.atan2(j[1],j[0])
  const outer=tracking?tracking.distance>1000*AU:log||s.zoom<=.04
  const offset=mul(sub(sun,base),1/AU)
  if(s.gl)s.gl.belts(clusters,view,log,offset,t,phase,scale,outer)
  else{
   if(!field){field=prepareField(clusters);buffer=new Float64Array(field.length*5)}
   const fk=[key,s.busy,outer].join()
   if(fk!==fieldKey){fieldKey=fk;fieldCount=fieldFrame(field,buffer,offset,log,t,phase,s.busy?3:1,outer)}
   drawField(g,view,w,h,scale,buffer,fieldCount)
  }
 }
 for(let id of bodies){
 let b=B[id],p=pos(state(id,t)),[x,y,z,f]=project(p)
 const separation=tracking?norm(sub(p,base)):0
 if(tracking&&id!==s.id&&separation>tracking.distance*60&&id!=='sun')continue
 const showCurve=tracking?b.a<tracking.distance*3&&b.a>tracking.distance*.0006:id!==host
 if(s.orbits&&showCurve&&(!flying||id===focus)&&id!=='sun'&&b.a){
 if(s.gl)paths.push([id,b.parent?pos(state(b.parent,t)):sun,id===focus?1:b.kind>=3&&!local?2:0])
 else{
 if(!orbitPoints.has(id)){
 let center=b.parent?pos(state(b.parent,t)):sun
 orbitPoints.set(id,sampleOrbit(id,t,center,coords))
 }
 const orbit=orbitPoints.get(id),curve=[]
 for(let n=0;n<orbit.length;n+=s.busy?2:1)curve.push(view.map(orbit[n]))
 path(g,curve,id===focus?'#efc183aa':b.kind>=3&&!local?'#75839c3a':'#879fb667',id===focus?1.35:1)
 }
 }
 if(z<1e-14||x<-w||x>2*w||y<-h||y>2*h)continue
 let r=f*b.r/ratio
 if(!real)r=local?(id===host?Math.max(r,16*scale):Math.max(4*scale,Math.min(17*scale,r*3),r)):Math.max(log?0:r,(id==='sun'?17:b.kind===2?10:b.kind===1?6:3)*scale)
 display.push({id,x,y,z,r,b})
 }
 if(s.gl)s.gl.paths(paths,view,log,t,base,ratio)
 pick=[]
 for(let {id,x,y,r,b} of display.sort((a,b)=>b.z-a.z)){
 if(r>2.6&&r<2*w){
 if(r<38&&id!==focus)previewMap(id);else loadBody(id)
 let cam=camera(id,t,.82,id==='saturn'?-.34:.18,.38,real||local?[view.x,view.y,mul(view.k,-1)]:null)
 let opt={eclipse:b.parent?shadow(id,t)?.phase:0,clouds:s.clouds,aurora:s.aurora,budget:s.busy?rasterBudget():0,res:r>140&&s.busy&&s.quality!==2?.72:1,style:s.style,radar:s.radar,time:(t-2451545)*86400,crop:true}
 if(s.gl)s.gl.body(id,cam,x,y,r,opt)
 else globe(g,scratch,id,cam,x,y,r,opt)
 }else if(r>=2*w){continue}else if(!real||r>=.45){g.fillStyle=b.color;g.beginPath();g.arc(x,y,r,0,2*PI);g.fill()}
 if(id===focus&&(!tracking||r<24)){g.strokeStyle='#f2cf97bb';g.beginPath();g.arc(x,y,r+7,0,2*PI);g.stroke()}
 pick.unshift({id,x,y,r:Math.max(10,r)})
 }
 if(s.labels){
 let fs=Math.max(10,15*px);g.font='500 '+fs+'px Manrope,sans-serif';g.textAlign='left'
 for(let {id,x,y,r,b} of display.sort((a,b)=>a.id===focus?-1:b.id===focus?1:a.b.kind-b.b.kind)){
 if(tracking&&((id===focus&&r>24)||(b.parent&&r<.12&&id!==focus)))continue
 let tw=g.measureText(name(id)).width,tx=x+r+9,ty=y-7
 let free=(X,Y)=>!occupied.some(([px,py,pw])=>Math.abs(Y-py)<22&&X<px+pw+10&&X+tw+10>px)&&!display.some(o=>o.id!==id&&Math.abs(Y-6-o.y)<o.r+7&&X<o.x+o.r+6&&X+tw>o.x-o.r-6)
 let p=[[tx,ty],[tx,ty+24],[x-tw-r-8,ty],[x-tw-r-8,ty+24]].find(a=>free(...a))
 if(!p)continue
 ;[tx,ty]=p;occupied.push([tx,ty,tw]);g.fillStyle=id===focus?'#ffda9f':'#d5ddea';g.shadowColor='black';g.shadowBlur=s.busy?0:4
 g.fillText(name(id),tx,ty);g.shadowBlur=0
 if(real&&r<1){g.strokeStyle='#bcc8e083';g.beginPath();g.arc(x,y,3,0,2*PI);g.stroke()}
 pick.push({id,x:tx+tw*.5,y:ty-5,r:Math.max(14,tw*.5)})
 }}
}
export function drawBody(g,w,h,s,t,res=1,offset=0){
 const id=s.id,cam=camera(id,t,s.yaw,s.pitch,s.roll)
 if(s.gl)s.gl.background(cam,w,h,63,s.style===1,true)
 else skyLayer(g,{...cam,k:mul(cam.k,-1),project:v=>{let [x,y,z]=cam.project(v);return [x,y,-z]}},w,h,63,s.style===1)
 let space=s.full||mobile()?0:(s.left?$('#left').offsetWidth+34:0)+(s.right?$('#right').offsetWidth+34:0)
 let avail=Math.max(w*.39,w-space*(w/$('#sky').clientWidth||1)),r=Math.min(h*(s.touring?.43:.35),avail*(id==='saturn'?.208:id==='uranus'?.228:.378))*s.zoom
 if(s.touring&&id==='saturn')r*=.76
 let x=w*(.5+s.off[0])+offset,y=h*(.5+s.off[1])
 loadBody(id)
 if(!s.gl&&s.style===1&&!s.cut)glow(g,x-r*.45,y-r*.24,r*2.24,id==='earth'?'53,107,180':id==='saturn'?'157,124,87':'161,167,183',.07)
 let options={eclipse:B[id].parent?shadow(id,t)?.phase:0,clouds:s.clouds,aurora:s.aurora,res,budget:s.busy?rasterBudget():0,style:s.style,cut:s.cut,radar:s.radar,time:(t-2451545)*86400}
 if(s.gl)s.gl.body(id,cam,x,y,r,options)
 else globe(g,scratch,id,cam,x,y,r,options)
 if(s.style===2){
 g.strokeStyle='#a6c2cc99';g.setLineDash([5,5]);path(g,[[x-cam.axis[0]*r*1.35,y+cam.axis[1]*r*1.35],[x+cam.axis[0]*r*1.35,y-cam.axis[1]*r*1.35]],'#a6c2cc99');g.setLineDash([])
 }
 return r
}
export function layerNames(id){return id==='sun'?T(['核心','辐射区','对流区','光球'],['Core','Radiative','Convection','Photosphere']):['europa','titan','enceladus'].includes(id)?T(['核心','岩石层','海洋？','冰壳'],['Core','Rock','Ocean?','Ice']):B[id].kind===2?T(['致密核心？','流体深层','流体外层','云顶'],['Core?','Fluid','Envelope','Clouds']):T(['内核','外核','地幔','地壳'],['Inner core','Outer core','Mantle','Crust'])}
export function draw(canvas,force=false){
 let now=performance.now(),s={...S},t=S.t,fly=s.tour>0,cut=1
 if(fly){
 let a=(now-s.tour)/5200,i=Math.floor(a),f=a-i,path=s.custom?s.keys:route
 if(i>=path.length)return false
 let id=path[i];cut=clamp(Math.min(f,1-f)*12,0,1)
 s.flight=false;s.journey=null
 if(s.custom){let key=id;id=key.id;Object.assign(s,key);s.yaw+=.42*f;s.zoom*=1-.19*f}
 else Object.assign(s,{mode:id==='outer'?2:0,id:id==='outer'?'sun':id,frame:'sun',style:1,scale:2,pitch:id==='saturn'?-.15-.33*f:id==='uranus'||id==='pluto'?-.62:.18+.22*f,yaw:.42+1.08*f,zoom:1.37-.57*f,off:[.165-.28*f,0],pan:[0,0,0],roll:-.42+.2*f,cut:false})
 s.touring=true
 let el=$('.filmname');if(el&&el.dataset.i!=i){el.dataset.i=i;el.innerHTML='<div class="kicker">S O L A R I S　 /　 '+(i+1)+'　·　'+path.length+'</div><h1>'+ (id==='outer'?T('外太阳系','Outer Solar System'):name(id))+'</h1><div class="small">'+T('电影增强 · 加速巡游 · 非等比例','Cinema · Accelerated · Scale varies')+'</div>'}
 }
 if(s.journey)s.progress=clamp((now-s.journey.start)/s.journey.duration,0,1)
 let busy=!force&&!!(s.journey||fly||dragging||s.play||now<motionEnd||now-tween<720)
 let key=[s.hudVersion,s.progress,busy,s.compat,s.perf,s.speed,s.moon,s.en,s.flight,s.ms,s.id,s.mode,s.zoom,s.yaw,s.pitch,s.roll,s.cut,s.style,s.scale,s.labels,s.orbits,s.groups,s.left,s.right,s.frame,s.radar,s.off,s.pan,s.quality,dragging,Object.keys(maps).length,canvas.clientWidth,canvas.clientHeight,s.pure,now-tween<720].join()
 if(!force&&!fly&&lastKey===key&&now-tween>720)return true
 if(!force&&busy&&!s.quality&&now-stamp<30)return true
 const begin=performance.now()
 if(!force){lastKey=key;stamp=now}
 let ratio=force?1:resolution(now,busy)
 let w=force?canvas.width:Math.round(canvas.clientWidth*ratio),h=force?canvas.height:Math.round(canvas.clientHeight*ratio)
 if(w<1||h<1)return true
 if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h}
 const livePick=pick
 let g=canvas.getContext('2d');g.save();s.full=force||s.pure
 s.busy=busy;s.gl=force?null:gpu($('#gpu'),stars,w,h,!s.compat)
 if(s.gl)g.clearRect(0,0,w,h)
 if(s.full||mobile())s.left=s.right=false
 if(!fly&&!force&&!s.journey&&now-tween<720&&!matchMedia('(prefers-reduced-motion: reduce)').matches)s.zoom*=1-.31*Math.pow(1-(now-tween)/720,3)
 if(s.mode)mapSpace(g,w,h,t,s)
 else{
 pick=[]
 let offset=((s.left?$('#left').offsetWidth+24:0)-(s.right?$('#right').offsetWidth+24:0))*ratio*.5
 let near=(!fly||s.custom)&&!s.cut&&(s.zoom<.64||s.journey)
 let info=$('#distance')
 if(near){
  const space=s.full||mobile()?0:(s.left?$('#left').offsetWidth+34:0)+(s.right?$('#right').offsetWidth+34:0)
  const tracked=framing(s,t,w,h,Math.max(w*.39,w-space*ratio),offset)
  mapSpace(g,w,h,t,{...s,scale:0},tracked)
  if(info&&!force)info.textContent=s.journey?T('加速转场 · ','Accelerated · ')+name(s.id):name(s.id)+' · '+(tracked.distance<1e7?fmt(tracked.distance,0)+' km':fmt(tracked.distance/AU,4)+' au')+T(' · 真实比例',' · True scale')+(tracked.distance>1000*AU?T(' · 云团示意',' · Illustrative cloud'):'')
 }else{
 if(info&&!force)info.textContent=''
 drawBody(g,w,h,s,t,force?1:busy?(s.quality===2?1:s.quality?.63:.49):s.quality?1:.68,offset)
 }
 }
 if(cut<1){g.fillStyle='rgba(0,0,0,'+(1-cut)+')';g.fillRect(0,0,w,h)}
 g.restore();if(force)pick=livePick;else monitor(now,w,h,busy,begin);return true
}
