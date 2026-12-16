import {B,day,D,list,norm,angle,sub,pos,vel,state,clamp,utc} from './astro.js'
import {precise,meta,ready} from './ephem/sat.js'
import {S,T,$,name,btn,ib,sel,source,small,kicker,rule,metric,fmt,when} from './ui.js'
export function shadow(id,t,moon=state(id,t),host=state(B[id].parent,t),sun=state('sun',t)){
 if(!moon||!host||!sun)return
 const a=pos(sub(host,moon)),b=pos(sub(sun,moon)),distance=norm(a)
 const planet=Math.asin(B[B[id].parent].r/distance),star=Math.asin(B.sun.r/norm(b)),gap=angle(a,b)-planet
 const r=sub(moon,host)
 return {distance,speed:norm(vel(r)),gap:gap/D,phase:gap<=-star?2:gap>=star?0:1,margin:gap-star}
}
// Search only inside the same model interval. Refine the first outside-to-inside transition.
export async function nextShadow(id,t,cancelled=()=>false){
 const stop=Math.min(t+14,meta.end)
 if(!precise(id,t))return null
 const step=2/1440
 let prev=shadow(id,t),deadline=performance.now()+5,n=0
 for(let x=t;x<stop;){
  if(++n%64===0 && performance.now()>=deadline){
   await new Promise(resolve=>setTimeout(resolve,0))
   if(cancelled())return null
   deadline=performance.now()+5
  }
  let y=Math.min(stop,x+step),q=shadow(id,y)
  if(prev.phase===0&&q.phase>0){
   let lo=x,hi=y
   for(let i=0;i<18;i++){
    const mid=(lo+hi)/2
    if(shadow(id,mid).phase>0)hi=mid;else lo=mid
   }
   return hi
  }
  prev=q;x=y
 }
 return null
}
const children=id=>list.filter(k=>B[k].parent===id).sort((a,b)=>B[a].a-B[b].a)
export function moonPanel(locate){
 jump=locate
 const moons=children(S.id)
 if(!moons.includes(S.moon))S.moon=moons.includes('io')?'io':moons.includes('enceladus')?'enceladus':moons[0]
 return '<div class="spread">'+kicker(T('卫星系统','Moon system'))+ib('right','panel-right-close',T('收起详情','Collapse'),'close')+'</div><h1>'+name(S.id)+'</h1>'+
 sel('targetMoon',moons.map(k=>[k,name(k)+' · '+B[k].name]),S.moon,'wide',T('观测卫星','Selected moon'))+
 '<div id="moonFacts"></div>'+rule+'<div class="spread">'+kicker(T('未来 48 小时','Next 48 h'))+small(T('中心距 / km','Range / km'))+'</div><canvas id="moonPlot" width="520" height="174"></canvas>'+
 small(T('金线为距离，蓝色段为进入母星阴影。点击曲线定位时间。','Gold shows distance. Blue bars mark eclipses. Select a time on the chart.'))+
 '<div id="moonEvent"></div><div id="eventText" class="small"></div>'+rule+
 btn('go:'+S.moon,T('靠近','Explore')+' '+name(S.moon),'orbit','outline wide')+
 small(T('卫星按半长轴排列，尺寸已放大。母星按平均半径球体处理，未计算光行时、大气和环。','Sorted by semimajor axis. Sizes enlarged. Spherical host at mean radius. No light time, atmosphere or rings.'))
}
let series
export function moonLive(){
 const c=$('#moonPlot')
 if(!c||S.mode!==1||!S.moon||!S.right||S.page)return
 const t=S.t,id=S.moon,q=shadow(id,t)
 if(!q)return
 const high=precise(id,t)
 $('#moonFacts').innerHTML=small(source(id))+metric(T('中心距','Distance'),fmt(q.distance,1),'km')+metric(T('相对速度','Rel. speed'),fmt(q.speed,3),'km/s')+metric(T('太阳可见性','Solar disk'),T(['无遮挡','部分遮挡','完全遮挡'],['Clear','Partial','Hidden'])[q.phase])+metric(T('太阳中心距星缘','Limb offset'),fmt(q.gap,3),'°')
 const target=$('#moonEvent'),key=id+high
 if(target.dataset.key!==key){
  target.dataset.key=key
  target.innerHTML=high?btn('nextShadow',T('查找下次入影','Next eclipse'),'eclipse','outline wide'):meta.data[id]&&ready()?btn('cacheDate',T('前往 Horizons 时段','Go to Horizons window'),'calendar-days','outline wide'):''
  $('#eventText').textContent=''
 }
 if(!series||series.c!==c||series.key!==key||t<series.start||t-series.start>1/96){
  const pts=[]
  for(let i=0;i<=288;i++){
   const x=t+i/144
   if(high!==precise(id,x))break
   const p=shadow(id,x)
   if(!p)break
   pts.push(p)
  }
  series={c,key,start:t,pts}
  const g=c.getContext('2d'),v=pts.map(p=>p.distance)
  const l=Math.min(...v),h=Math.max(...v),X=i=>12+496*i/288
  g.fillStyle='#080e17';g.fillRect(0,0,520,174)
  g.fillStyle='#294254'
  for(let i=0;i<5;i++)g.fillRect(X(i*72),36,1,100)
  g.beginPath()
  for(let i=0;i<pts.length;i++){
   if(pts[i].phase){g.fillStyle=pts[i].phase===2?'#619bcf':'#a7defa';g.fillRect(X(i),125,2.1,10)}
   g.lineTo(X(i),111-70*(v[i]-l)/Math.max(1e-7,h-l))
  }
  g.lineWidth=3;g.strokeStyle='#edbd82';g.stroke()
  g.fillStyle='#b8cbdc';g.font='23px monospace'
  g.fillText(fmt(l,0)+' – '+fmt(h,0),12,25)
  for(let i=0;i<5;i++)g.fillText(i*12+'h',X(72*i)-i*10,163)
  c.onclick=e=>{
   const i=clamp(Math.round((e.offsetX*520/c.clientWidth-12)*288/496),0,pts.length-1)
   jump(series.start+i/144)
  }
 }
}
let jump
export async function moonControl(a,locate){
 if(a==='cacheDate')locate(meta.start+42.5)
 if(a==='nextShadow'){
  const note=$('#eventText'),button=$('#moonEvent button'),id=S.moon,start=S.t
  if(!button||button.disabled)return
  button.disabled=true
  note.textContent=T('正在检索…','Searching…')
  const cancelled=()=>!button.isConnected||!S.right||S.page||S.mode!==1||S.moon!==id||(!S.play&&S.t!==start)
  try{
   const t=await nextShadow(id,start,cancelled)
   if(cancelled()){if(button.isConnected)note.textContent='';return}
   if(!t){note.textContent=T('缓存内未来 14 天范围未检出。','No crossing found in the available next 14 days.');return}
   const after=Math.min(t+1/1440,meta.end)
   locate(after)
   note.textContent=T('预计入影 ','Ingress ')+when(utc(t))+' UTC'+(after<meta.end?T(' · 显示入影后 1 分钟',' · Showing +1 min'):T(' · 已到缓存终点',' · End of interval'))
  }finally{button.disabled=false}
 }
}
