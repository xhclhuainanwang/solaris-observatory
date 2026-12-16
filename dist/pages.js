import {ready,precise} from './ephem/sat.js'
import {S,$,T,btn,ic,ib,sel,field,choose,num,get,fmt,exp,pair,panel,rule,tag,small,kicker,metric,saveJSON,when,note} from './ui.js'
import {B,list,major,missions,relative,state,DE,jd,utc,range} from './astro.js'
import {lab,labAction,labChange,stopLab} from './lab.js'
import {closeAtlas,atlas,atlasAction,atlasChange} from './atlas.js'
import {science,scienceAction,scienceChange} from './science.js'
import {observatory,archive,instrumentAction,instrumentChange,stop} from './instruments.js'
import {maps,errors} from './render.js'
let titles=['','Planetary atlas','Orbital dynamics','Flight archive','Observatory','Physics laboratory','Data registry']
export function leave(){closeAtlas();stop();stopLab()}
export function show(title){
 let extra=S.page===1?choose('pick',S.id):S.page===2?tag(T('虚拟实验 · 与星历隔离','Sandbox · isolated')):tag(when(S.ms)+' UTC')
 $('#page').innerHTML='<div class="wrap"><div class="heading"><div>'+kicker('SOLARIS　 /　 '+titles[S.page])+'<h1>'+title+'</h1></div><div class="flex">'+extra+btn('page0',T('返回探索','Explore'),'orbit','outline')+'</div></div><div id="body"></div></div>'
 ;[null,atlas,lab,archive,observatory,science,data][S.page]()
}
export function action(a){
 if(a.startsWith('mission:')){S.mission=a.slice(8);$('[data-a="page3"]').click();return}
 if(S.page===1)atlasAction(a)
 if(S.page===2)labAction(a)
 if(S.page===3||S.page===4)instrumentAction(a)
 if(S.page===5)scienceAction(a)
 if(a==='verify')verify()
 if(a==='vectors'){let origin=$('#ref').value;saveJSON('SOLARIS_ECLIPJ2000',{jdTDB:S.t,UTC:when(S.ms),origin,units:'km, km/s',vectors:Object.fromEntries(list.map(id=>[id,relative(id,origin,S.t)]))})}
}
export function change(e,live){
 if(e.target.closest('dialog'))return
 if(S.page===1)atlasChange(e,live)
 if(S.page===2)labChange(e,live)
 if(S.page===3||S.page===4)instrumentChange(e,live)
 if(S.page===5&&!live)scienceChange()
}
const file=(a,b)=>'<a href="'+a+'" download>'+b+'</a>'
const source=(a,b)=>'<a href="'+a+'" target="_blank" rel="noopener">'+b+'</a>'
let credits
async function data(){
 $('#body').innerHTML='<div class="cardgrid">'+[
 ['DE440s','1850 – 2149',T('历元有效范围 · UTC 年','Supported calendar years')],
 ['NASA / JPL',list.length+' + '+missions.length,T('自然天体与任务档案','Natural bodies and missions')],
 ['HORIZONS',fmt(missions.reduce((n,m)=>n+m.samples.length,0)),T('11 条轨迹的状态向量','State vectors for 11 trajectories')],
 ['ASSETS','39 + 64',T('原资源与新增高程分块','Maps and new DEM tiles')]].map(([k,v,l])=>panel('',kicker(k)+'<div class="big">'+v+'</div>'+small(l))).join('')+'</div>'+pair(panel(T('星历与轨道','States and orbits'),'<p>'+T('太阳、水星、金星、地球与月球采用 DE440s 中心。2026-11-01 至 2027-03-01 零时 TDB 使用 Horizons 的木星、土星及其 13 颗卫星相对系统质心的状态，共 57,135 组。时段外或校验失败时，外行星和冥王星取 DE440s 系统质心，除月球外的卫星使用平均根数，边界可能跳变，小天体使用单历元二体解。轨道线是参考椭圆。','DE440s centres for Sun, Mercury, Venus, Earth and Moon. 57,135 Horizons states for Jupiter, Saturn and 13 moons from 2026-11-01 to 2027-03-01 00:00 TDB. Outside this interval or on file error, outer planets and Pluto use system barycentres and non-lunar satellites use mean elements. Boundary jumps are possible. Minor bodies use osculating conics. Orbit lines are guides.')+'</p><p>'+T('1972 年之前使用近似地球时差。未来闰秒按最后已知值保持，TDB 采用短周期近似。小天体和卫星的相位误差会随时间增大，不提供协方差或导航保证。','Approximate ΔT before 1972. Future leap seconds frozen. Short periodic TDB correction. Satellite and small body phases drift. No covariance or navigation guarantee.')+'</p>'+rule+source('https://naif.jpl.nasa.gov/pub/naif/generic_kernels/spk/planets/','NAIF SPK')+' · '+source('https://ssd.jpl.nasa.gov/sats/elem/','JPL SAT')+' · '+source('https://ssd-api.jpl.nasa.gov/doc/sbdb.html','SBDB')+' · '+source('https://ssd.jpl.nasa.gov/horizons/manual.html','Horizons')+rule+'<div class="flex">'+choose('ref',S.frame,['ssb',...list])+btn('vectors',T('导出六维状态','Export states'),'download','outline')+'</div>'),panel(T('本地诊断','Diagnostics'),metric('JUP / SAT',!ready()?'ERROR':precise('io',S.t)?'Horizons':T('时段外','Outside window'))+metric('DE440s',DE('earth',S.t)?'OK':'ERROR')+metric(T('已解码纹理','Resident maps'),Object.keys(maps).length)+metric(T('加载异常','Failed'),errors.join(', ')||'0')+metric('JD TDB',S.t.toFixed(7))+'<p>'+T('缓存与同一 SPK 的 CSPICE 对照最大位置差约 29.43 mm。这是文件压缩与求值误差，不代表天体绝对位置精度。','Cache vs CSPICE maximum difference ≈ 29.43 mm. This is an encoding and evaluation residual, not absolute position accuracy.')+'</p>'+btn('verify',T('校验 39 项基础资源','Verify 39 base assets'),'shield-check','outline')+'<p id="hash"></p><div class="flex">'+file('catalog.json','JPL catalog')+file('missions.json','Horizons JSON')+file('sbdb.json','SBDB JSON')+file('maps/credits.json','Credits JSON')+file('relief/index.json','LOLA / MOLA 16 px/°')+file('stars.json','Stars')+file('downloads/SOLARIS_Data.json',T('科学数据清单','Manifest'))+file('downloads/SOLARIS_Report.html',T('使用与验证报告','Guide and tests'))+'</div>'))+panel(T('材质与使用条件','Assets & attribution'),'<p>'+T('Solar System Scope / INOVE 的行星合成图按 CC BY 4.0 使用。新增 LOLA 与 MOLA 采用 0.0625° 格网，来源与分块校验值见上方 LOLA / MOLA 清单。地球云层平流和极光属于程序示意。没有影像的天体使用程序纹理。土卫六的橙色是示意上色。下方的恒星拼图采用 Gaia DR2 等星表，交互背景使用 D3 Celestial 星表，电影模式另加微弱程序星点。','Planet composites by Solar System Scope / INOVE under CC BY 4.0. LOLA and MOLA tiles use 0.0625° cells. See the tile index above for attribution. Cloud advection and aurora are procedural. Unmapped bodies use procedural textures. Titan is tinted. This panorama includes Gaia DR2. Interactive stars use D3 Celestial, with faint synthetic points in Cinema.')+'</p><img style="width:100%;height:180px;object-fit:cover;border-radius:9px" src="maps/stars.jpg" alt="NASA SVS 4851"><div id="credits" class="scroll"></div>')+panel(T('使用说明与限制','Guide & limitations'),'<p>'+T('主视图拖动旋转，右键或 WASD 平移，滚轮或双指缩放。点击时钟输入 UTC。卫星系统按宿主取景。外侧假想奥尔特云与其他带区为统计示意。望远镜可复核对齐事件。动力学页的共振与飞掠属于独立初值实验。','Orbit with drag, right drag or WASD to pan, scroll or pinch to zoom. Edit UTC via the clock. Satellite view centres its host. Belts and Oort cloud are schematic. Use Observe for alignments and Dynamics for sandbox experiments.')+'</p><p>'+T('当前没有全年实时航天器、完整空间天气、地面工程级测绘或精确星体姿态。剖面层厚度与色彩为示意。时间书签不代替当地食甚计算。','No live spacecraft feed, full space weather, survey grade terrain or precise attitude. Cutaway thickness and colour are illustrative. Event bookmarks do not locate local eclipse maximum.')+'</p>'+source('lib/three.txt','Three.js')+' · '+source('lib/katex.txt','KaTeX')+' · '+source('lib/lucide.txt','Lucide')+' · '+source('lib/stars.txt','D3 Celestial')+' · '+source('lib/OFL.txt','Manrope'))
 credits=await (await fetch('maps/credits.json')).json()
 if($('#credits'))$('#credits').innerHTML='<table><tbody>'+credits.map(m=>'<tr><td>'+file('maps/'+m.file,m.file)+'<br>'+small(m.resolution)+'</td><td>'+source(m.source,m.credit)+small(m.version)+'</td><td>'+m.type+'<br>'+small(m.processing)+'</td><td>'+source(m.terms,m.license)+'</td></tr>').join('')+'</tbody></table>'
}
async function verify(){
 if(!credits)return
 let n=0,h=$('#hash'),fails=[]
 for(let m of credits){
 try{let raw=await (await fetch('./maps/'+m.file)).arrayBuffer(),sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw))).map(x=>x.toString(16).padStart(2,'0')).join('')
 if(sha===m.sha256)n++;else fails.push(m.file)}catch{fails.push(m.file)}
 h.textContent=n+' / '+credits.length+' SHA-256 · '+(fails.join(', ')||'OK')
 }
}
