import {surveyPanel,closeSurvey,mountSurvey,surveyAction,surveyChange} from './survey.js'
import {reset} from './scene.js'
import {B,list,missions,D,clamp,sin,cos} from './astro.js'
import {S,T,$,name,btn,sel,field,fmt,exp,pair,panel,rule,tag,small,kicker,metric,choose,kinds,source,canvas} from './ui.js'
import {globe,camera,loadBody,maps,surfaceType} from './render.js'
import {layerNames} from './scene.js'
let other='earth',cut=false,radar=false,match=false,yaw=.84,theta=.25
let drawFrame,fullTimer
const scratch=document.createElement('canvas')
const story={
sun:['光球发出的光穿过行星际空间。试着比较阳光到达八颗行星的时间。','Light leaving the photosphere reaches each planet at a different time.'],
earth:['白昼地图、云层和夜间灯光来自三张不同的合成图。转动视角，观察晨昏圈两侧同一片大陆的变化。','Separate daylight, cloud and night maps meet at the solar terminator. Rotate the view across a continent.'],
moon:['月海记录了早期玄武岩熔岩流。下方用激光测高格网查看静海附近的高程。单个网格覆盖数千米，无法分辨着陆器。','Basalt flooded the lunar maria. Explore the elevation grid near Tranquility Base. Its cells span kilometres, too coarse to resolve a lander.'],
mars:['火星的高程基准是引力等势面。在同一基准下，比较奥林匹斯山的盾状火山和水手谷的谷底。','Martian elevation is measured from an equipotential surface. Compare Olympus Mons and Valles Marineris.'],
venus:['可见光中，金星表面被厚云遮挡。切换到雷达合成底图查看云下的起伏线索。','The Venusian cloud deck hides the ground. Switch to a synthetic radar view to inspect surface patterns.'],
jupiter:['条带和大红斑位于云层。参考半径对应大气中的一个压力层，向下气体逐渐过渡为致密流体。','The bands and Great Red Spot are cloud features. The reference level lies in the atmosphere, above increasingly dense fluid.'],
saturn:['卡西尼环缝分隔 A 环和 B 环。沿环面观察，投影宽度迅速变小。环上的暗区是土星遮挡阳光形成的影子。','The Cassini Division separates rings A and B. Tilt the line of sight toward the ring plane and track the shadow cast by Saturn.'],
uranus:['天王星的自转轴几乎位于轨道面内。负自转周期表示相对于所选北极的逆行自转。','Uranus spins nearly on its side. A signed rotation period encodes the retrograde sense.'],
neptune:['海王星是一颗冰巨星。这个分类描述内部成分，并不意味着存在可着陆的冰面。','Neptune is an ice giant. Its composition does not imply a solid surface for landing.'],
io:['周期性潮汐形变为火山活动提供能量。可在动力学页比较木卫一、二、三的近共振轨道。','Tidal deformation in the resonant Jovian system supplies energy for volcanism.'],
europa:['冰壳裂纹可见于拼图，深部海洋的位置和厚度则依赖内部结构模型。','Fractures are mapped on the ice. The depth and thickness of the inferred ocean depend on interior models.'],
titan:['浓雾遮蔽土卫六表面。切换到卡西尼近红外拼图，观察极区与低纬地区反照率的差异。','Haze obscures Titan. Use the Cassini near infrared mosaic to compare polar and equatorial albedo.'],
enceladus:['南极裂隙喷流为地下海洋提供了间接证据。这里的冰层厚度仅作结构示意。','South polar plumes are evidence of a subsurface ocean. The illustrated shell thickness is schematic.']}
function describe(id){
 let b=B[id]
 return metric(T('平均半径','Radius'),fmt(b.r,3),'km')+metric(T('质量','Mass'),b.mass?exp(b.mass):'—','kg')+metric(T('密度','Density'),b.mass?fmt(b.density,4):'—','g/cm³')+metric(T('参考重力','Gravity'),b.mass?fmt(b.g,4):'—','m/s²')+metric(T('逃逸速度','Escape'),b.mass?fmt(b.esc,4):'—','km/s')+metric(T('自转周期','Spin'),['hyperion','nereid'].includes(id)?'—':fmt(b.spin*24,3),'h')+metric(T('公转周期','Orbit'),fmt(b.period,3),'d')+metric(T('半长轴','Semimajor axis'),fmt(b.a,0),'km')+metric(T('偏心率','Eccentricity'),fmt(b.e,5))+metric(T('轴倾角','Obliquity'),fmt(b.tilt),'°')+metric(T('代表温度','Indicative T'),fmt(b.temp),'K')+metric(T('大气或外逸层','Atmosphere'),b.atm||'—')
}
function draw(fast=false){
 let id=S.id,c=$('#model3d');if(!c)return
 let g=c.getContext('2d'),w=c.width,h=c.height
 g.fillStyle='#030609';g.fillRect(0,0,w,h)
 globe(g,scratch,id,camera(id,S.t,yaw,theta,-.32),w/2,h/2,id==='saturn'?198:218,{cut,radar,res:fast?.55:1})
 if(fast)return
 c=$('#duo');g=c.getContext('2d');g.fillStyle='#04070b';g.fillRect(0,0,c.width,c.height)
 for(let [i,k] of [id,other].entries()){
 let r=match?144*B[k].r/Math.max(B[id].r,B[other].r):144
 globe(g,scratch,k,camera(k,S.t,yaw,theta,-.32),215+420*i,166,r,{cut,radar,rings:false})
 g.font='21px Manrope,sans-serif';g.textAlign='center';g.fillStyle='#fff';g.fillText(name(k)+'    '+fmt(B[k].r,3)+' km',215+420*i,362)
 }
}
export function atlas(fresh=true){
 let id=S.id,b=S.b
 if(id===other)other=id==='earth'?'mars':'earth'
 closeAtlas()
 if(fresh){theta=['saturn','uranus','pluto'].includes(id)?-.41:.23;cut=radar=false}
 let timeline=missions.flatMap(m=>m.events.filter(e=>e[1]===id).map(e=>[e[0],T(m.zh,m.name),T(e[2],e[3]),m.id])).sort((a,b)=>a[0].localeCompare(b[0]))
 let text=story[id]?T(...story[id]):T('比较平均半径、密度和逃逸速度，可检验球对称近似下质量与引力的关系。自转与地形资料有限时，朝向和色彩仅作示意。','Compare size, density and escape velocity in the spherical approximation. Orientation and colour are illustrative where mapping is incomplete.')
 $('#body').innerHTML='<div class="grid"><div>'+panel('','<div class="spread flex"><div class="row">'+tag(kinds()[b.kind])+kicker(b.name)+'</div><div class="row">'+btn('acut',cut?T('外观','Exterior'):T('内部剖面','Cutaway'),'layers','outline')+(['venus','titan'].includes(id)?btn('radar',radar?T('云层','Clouds'):T('云下地图','Map'),'globe','outline'):'')+'</div></div><div class="gap"></div>'+canvas('model3d',960,540)+'<p>'+text+'</p>'+small(T(['合成材质','观测拼图 · 缺测区以暗色示意','程序材质 · 非观测影像'],['Composite','Mosaic · dark missing regions','Procedural illustration'])[surfaceType(id)]+'　·　'+source(id))+(cut?rule+tag(T('由内至外 · 结构假说','Inside out · Hypothesis'))+'<p>'+layerNames(id).join('　/　')+'</p>'+small(T('地球分层有地震学约束，其余为间接反演或示意。色彩与厚度不代表实测。','Seismology constrains Earth. Other layers are inferred or hypothetical. Thickness and colours are illustrative.')):''))+surveyPanel(id,fresh)+panel(T('并排比较','Compare'),'<div class="spread">'+choose('other',other)+btn('match',match?T('统一画幅','Fit disks'):T('同一比例','Same scale'),'ruler','outline')+'</div><div class="gap"></div>'+canvas('duo',850,392)+small(T('图中隐去环。当前为','Rings hidden. ')+(match?T('等比例','True ratio'):T('等画幅','Equal framing')))+pair(describe(id),describe(other)))+'</div><div>'+panel(name(id),describe(id)+rule+small(T('负周期表示逆行。巨行星重力和温度取大气参考层，太阳取有效温度。多数规则卫星按同步自转近似。','Signed periods denote retrograde spin. Giants use atmospheric levels, the Sun effective temperature. Most regular moons assume synchronous rotation.'))+btn('go:'+id,T('进入三维近景','Explore'),'orbit','wide outline'))+panel(T('探测记录','Mission archive'),timeline.map(([d,n,t,k])=>btn('mission:'+k,'<span>'+d+'</span>'+n+' · '+t,'','event')).join('')||small(T('无关联事件','No linked events')))+'</div></div>'
 const model=$('#model3d')
 Promise.all([loadBody(id),loadBody(other)]).then(()=>{
  if(S.page!==1||model!==$('#model3d'))return
  draw();mountSurvey()
 })
 let drag
 model.onpointerdown=e=>{drag=[e.clientX,e.clientY];model.setPointerCapture(e.pointerId)}
 model.onpointermove=e=>{
  if(!drag)return
  yaw-=(e.clientX-drag[0])*.008
  theta=clamp(theta+(e.clientY-drag[1])*.008,-1.55,1.55)
  drag=[e.clientX,e.clientY]
  if(!drawFrame)drawFrame=requestAnimationFrame(()=>{drawFrame=null;draw(true)})
  clearTimeout(fullTimer);fullTimer=setTimeout(()=>draw(),190)
 }
 model.onlostpointercapture=()=>{drag=null;cancelAnimationFrame(drawFrame);drawFrame=null;clearTimeout(fullTimer);draw()}
}
export function closeAtlas(){
 closeSurvey();cancelAnimationFrame(drawFrame);drawFrame=null;clearTimeout(fullTimer)
}
export function atlasAction(a){if(surveyAction(a))return;if(a==='acut')cut=!cut;if(a==='radar')radar=!radar;if(a==='match')match=!match;atlas(false)}
export function atlasChange(e,live){
 let {id,value:v}=e.target
 if(surveyChange(id,v,live))return
 if(live)return
 if(id==='other'){other=v;atlas(false)}
 if(id==='pick'){S.id=v;reset(0);if(S.b.parent)S.opened.add(S.b.parent);atlas()}
}
