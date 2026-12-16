import {coverage,regional} from './relief.js'
import {B} from './astro.js'
import {maps} from './render.js'
import {course,destination,transect,landscape,wrap} from './terrain.js'
import {S,T,$,field,canvas,btn,sel,save,pair,panel,small} from './ui.js'

export const sites={mars:[[18.65,-133.8,'奥林匹斯山','Olympus Mons'],[-13.9,-59.2,'水手谷','Valles Marineris'],[18.44,77.45,'毅力号着陆区','Jezero'],[-4.59,137.44,'好奇号着陆区','Gale']],moon:[[.675,23.47,'阿波罗 11 号','Apollo 11'],[20.19,30.77,'阿波罗 17 号','Apollo 17'],[-43.3,-11.36,'第谷环形山','Tycho']]}
let revision=0,current,latest,sent,high=true
let o,worker,waiting,active=false,failed=false,frame,timer,rows,point=60
const angle=v=>((v%360)+360)%360
const coords=(a,b)=>Math.abs(a).toFixed(3)+'° '+(a<0?'S':'N')+'　'+Math.abs(b).toFixed(3)+'° '+(b<0?'W':'E')
export function closeSurvey(){
 revision++;current=latest=sent=null;worker?.terminate();worker=null;active=false;waiting=null;rows=null
 cancelAnimationFrame(frame);frame=null;clearTimeout(timer)
}
function resetSite(index){
 const [lat,lon]=sites[S.id][index]
 Object.assign(o,{index,lat,lon,bearing:0,alt:55})
 point=60
}
export function surveyPanel(id,fresh){
 if(!sites[id])return ''
 if(fresh||o?.id!==id){
  o={id,R:B[id].r,alt:55,exag:1.5,range:400}
  resetSite(0)
 }
 return panel(T('局部地形与测线','Terrain & transect'),
 '<div class="spread flex">'+sel('site',sites[id].map((a,i)=>[i,T(a[2],a[3])]),o.index,'',T('地标','Landmark'))+'<div class="row">'+btn('lookAt',T('远眺地标','Look toward site'),'telescope','outline')+btn('siteReset',T('回到地标','Recenter'),'crosshair','outline')+'</div></div>'+
 '<div class="spread flex reliefRow">'+sel('relief',[[1,T('自动精细','Auto detail')],[0,T('基础格网','Base grid')]],+high,'',T('地形精度','Terrain detail'))+'<span class="small" id="lod"></span></div>'+
 '<div class="surveyView">'+canvas('terrain',960,430)+'<div id="compass"></div><div id="height">'+T('正在载入地形…','Loading terrain…')+'</div></div>'+
 '<div class="spread flex">'+small(T('左右拖动转向，上下拖动沿航向移动','Drag to steer and travel'))+'<div class="row">'+btn('turnL','−15°','','outline')+btn('advance',T('前进 25 km','Move 25 km'),'','outline')+btn('turnR','+15°','','outline')+'</div></div>'+
 pair(field(T('离地高度','Above ground')+' <span id="altTxt"></span>','<input type="range" min="4" max="125" value="'+o.alt+'" id="alt" aria-label="'+T('离地高度','Above ground')+'">'),field(T('垂直夸张','Exaggeration'),sel('exag',[1,1.5,2,3,5].map(n=>[n,n+' ×']),o.exag)))+
 '<div class="spread flex"><h3>'+T('航向高程剖面','Elevation profile')+'</h3><div class="row">'+sel('transect',[100,200,400,800].map(n=>[n,n+' km']),o.range,'',T('测线长度','Profile length'))+btn('exportLine','CSV','download','outline').replace('<button ','<button disabled ')+'</div></div>'+
 canvas('profile',960,224)+'<div class="spread flex"><div class="mono gold" id="sample"></div>'+btn('movePoint',T('移至采样点','Go to sample'),'','outline')+'</div>'+
 '<input type="range" min="0" max="200" id="sampleIndex" value="'+point+'" aria-label="'+T('采样点','Sample')+'">'+
 small((id==='mars'?'MOLA · GMM3':'LOLA · R = 1737.4 km')+T('　测线按上方格网双线性插值，远景缺块沿用基础格网。剖面不应用夸张，照明、雾和地表颜色为示意。','　Bilinear profile. Distant gaps use base tiles. Profile heights are unscaled. Lighting, haze and colour are illustrative.')),'survey')
}
function chart(){
 const c=$('#profile')
 if(!rows||!c)return
 const g=c.getContext('2d'),heights=rows.map(row=>row[3])
 let lo=Math.min(...heights),hi=Math.max(...heights),margin=Math.max(.125,(hi-lo)*.1)
 hi+=margin;lo-=margin
 const X=i=>103+i*4.12,Y=h=>22+(hi-h)*150/(hi-lo)
 g.fillStyle='#080e16';g.fillRect(0,0,960,224);g.lineWidth=1;g.font='19px monospace'
 for(let i=0;i<=3;i++){
  const y=22+i*50
  g.fillStyle='#263442';g.fillRect(103,y,824,1);g.fillStyle='#aabcca';g.textAlign='right';g.fillText((hi-i*(hi-lo)/3).toFixed(2),90,y+6)
 }
 g.textAlign='center';g.fillText('km',56,207)
 for(let i=0;i<=4;i++)g.fillText(o.range*i/4+(i===4?' km':''),X(i*50),207)
 const color=o.id==='mars'?'#efad75':'#b5d5ee'
 g.beginPath();heights.forEach((h,i)=>g.lineTo(X(i),Y(h)));g.strokeStyle=color;g.lineWidth=2.7;g.stroke()
 g.lineTo(X(200),172);g.lineTo(X(0),172);g.closePath()
 let fade=g.createLinearGradient(0,20,0,172);fade.addColorStop(0,color+'66');fade.addColorStop(1,color+'06');g.fillStyle=fade;g.fill()
 const [d,a,b,z]=rows[point]
 g.fillStyle='#fff';g.fillRect(X(point),20,1.6,154);g.beginPath();g.arc(X(point),Y(z),5.5,0,Math.PI*2);g.fill()
 $('#sample').textContent=d.toFixed(1)+' km　·　'+coords(a,b)+'　·　'+z.toFixed(2)+' km'
 $('#sampleIndex').value=point
}
function put({pixels,o:view}){
 const c=$('#terrain')
 if(!c||view.id!==S.id)return
 const tmp=new ImageData(pixels,view.w,view.h)
 if(c.width!==view.w){c.width=view.w;c.height=view.h}
 c.getContext('2d').putImageData(tmp,0,0)
 $('#compass').textContent=T('航向 ','Heading ')+angle(view.bearing).toFixed(1)+'°'
 $('#height').textContent=coords(view.lat,view.lon)+'　·　'+view.height.toFixed(2)+' km'
}
function pump(){
 if(active||!waiting)return
 const {view,dem}=waiting;waiting=null
 const tex=maps[o.id]
 if(!failed&&typeof Worker!=='undefined'){
  try{
   const first=!worker
   if(first){
    worker=new Worker(new URL('./terrain-worker.js',import.meta.url),{type:'module'})
    worker.onmessage=({data})=>{active=false;put(data);pump()}
    worker.onerror=()=>{failed=true;worker?.terminate();worker=null;active=false;refresh()}
   }
   active=true
   const change=sent!==dem.tiles
   worker.postMessage({o:view,...(first?{dem:maps[o.id+'_dem'],tex}:{}),...(change?{update:true,tiles:dem.tiles,unit:dem.unit}:{})})
   sent=dem.tiles
   return
  }catch{failed=true;active=false;worker?.terminate();worker=null}
 }
 put({pixels:landscape(dem,tex,view),o:view})
}
function display(dem,moving,caption){
 latest=dem;rows=transect(dem,o);chart()
 $('#lod').textContent=caption
 $('#altTxt').textContent=o.alt+' km'
 $('#alt').value=o.alt;$('#transect').value=o.range
 waiting={dem,view:{...o,height:rows[0][3],w:moving?480:960,h:moving?215:430}}
 pump()
}
function refresh(moving=false){
 const ticket=++revision
 const c=$('#terrain')
 if(!c||!o||o.id!==S.id)return
 const dem=maps[o.id+'_dem']
 if(!dem||!maps[o.id])return
 clearTimeout(timer)
 if(moving)timer=setTimeout(()=>refresh(false),180)
 if(frame)cancelAnimationFrame(frame)
 frame=requestAnimationFrame(()=>{
  frame=null
  if(!c.isConnected)return
  const base='0.25° · 4 px/°',fine='0.0625° · 16 px/°'
  if(!high){display(dem,moving,base);return}
  const keys=coverage(o,transect(dem,o))
  if(current&&keys.every(k=>current.tiles[k])){display(current,moving,fine);return}
  display(dem,moving,base+T(' · 预览',' · Preview'))
  if(moving)return
  regional({...o},keys).then(tiles=>{
   if(ticket!==revision||!c.isConnected)return
   current={...dem,tiles,unit:o.id==='moon'?.0005:.001}
   display(current,false,fine)
  }).catch(()=>{
   if(ticket===revision&&c.isConnected)$('#lod').textContent=base+T(' · 精细格网不可用',' · Fine grid unavailable')
  })
 })
}
function move(d){
 const [a,b]=destination(o.lat,o.lon,o.bearing,d,o.R)
 o.lat=a;o.lon=wrap(b)
}
export function mountSurvey(){
 let c=$('#terrain')
 if(!c)return
 if(!maps[S.id+'_dem']||!maps[S.id]){$('#height').textContent=T('高程或底图加载失败','Terrain unavailable');return}
 $('[data-a="exportLine"]').disabled=false
 let drag
 c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY]}
 c.onpointermove=e=>{
  if(!drag)return
  o.bearing=angle(o.bearing-(e.clientX-drag[0])*180/c.clientWidth)
  move((e.clientY-drag[1])*o.alt*2/c.clientHeight)
  drag=[e.clientX,e.clientY];refresh(true)
 }
 c.onlostpointercapture=()=>{drag=null;refresh()}
 const p=$('#profile')
 function locate(e){point=Math.min(200,Math.max(0,Math.round((e.offsetX*960/p.clientWidth-103)/4.12)));chart()}
 p.onpointerdown=e=>{p.setPointerCapture(e.pointerId);locate(e)}
 p.onpointermove=e=>{if(p.hasPointerCapture(e.pointerId))locate(e)}
 refresh()
}
export function surveyChange(id,v,live){
 if(!$('#terrain'))return false
 if(id==='sampleIndex'){point=+v;chart();return true}
 if(id==='alt'){o.alt=+v;refresh(live);return true}
 if(live)return false
 if(id==='relief')high=!!+v
 else if(id==='site')resetSite(+v)
 else if(id==='exag')o.exag=+v
 else if(id==='transect')o.range=+v
 else return false
 refresh();return true
}
export function surveyAction(a){
 if(!$('#terrain'))return false
 if(a==='siteReset')resetSite(o.index)
 else if(a==='lookAt'){
  const [a,b]=sites[o.id][o.index],km=o.id==='moon'?100:300
  const [lat,lon]=destination(a,b,210,km,o.R)
  Object.assign(o,{lat,lon,bearing:course(lat,lon,a,b),alt:o.id==='moon'?9:16,range:o.id==='moon'?200:400})
  point=km*200/o.range
 }else if(a==='turnL'||a==='turnR')o.bearing=angle(o.bearing+(a==='turnL'?-15:15))
 else if(a==='advance')move(25)
 else if(a==='movePoint')move(o.range*point/200)
 else if(a==='exportLine'){
  const src=o.id==='mars'?'MOLA':'LOLA'
  const data=rows
  if(!data)return
  const lines=data.map(row=>[o.id,src,latest.tiles?.0625:.25,o.bearing,...row].join(','))
  save('SOLARIS_'+src+'.csv',new Blob(['body,grid,step_deg,initial_heading_deg,distance_km,latitude_deg,longitude_east_deg,elevation_km\n'+lines.join('\n')],{type:'text/csv'}))
  return true
 }else return false
 refresh();return true
}
