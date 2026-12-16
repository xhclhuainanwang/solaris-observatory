import {moonPanel,moonLive,moonControl} from './satellite.js'
import {pose,coast,smoothZoom} from './navigation.js'
import {resetPerf,update,recordControls,recordAction} from './perf.js'
import {stats} from './gpu.js'
import {motion} from './scene.js'
import {add,sub,mul,B,list,major,init,setup,jd,utc,relative,pos,vel,norm,day,C,AU,clamp,PI} from './astro.js'
import {S,$,$$,T,name,ic,btn,ib,sel,choose,metric,rule,fmt,exp,modal,note,save,small,tag,kicker,field,get,source,kinds,when,dates,timeVal,mobile} from './ui.js'
import {previewMap,orbitCam,maps,loadBody,surfaceType,route} from './render.js'
import {draw,thumb,hit,setMoving,setStars,reset,layerNames} from './scene.js'
import {show,action,change,leave} from './pages.js'
const fetchJSON=f=>fetch(f+'.json').then(r=>{if(!r.ok)throw Error(f+' '+r.status);return r.json()})
const tabs=()=>T(['探索','天体百科','轨道动力学','航天任务','天文观测','科学实验','数据管理'],['Explore','Atlas','Dynamics','Missions','Observe','Experiments','Data'])
const rates=[1,60,3600,21600,86400,604800,2592000,31557600]
let dirty=0,prev=0,thumbCount=0
function head(){
 $('header').innerHTML=btn('page0','<img src="logo.svg">SOLARIS','','logo')+'<nav>'+tabs().map((title,i)=>btn('page'+i,title,['orbit','book-open','activity','rocket','telescope','flask-conical','database'][i],i===S.page?'active':'')).join('')+'</nav><div class="tools">'+btn('lang',T('EN','中文'))+'<i class="sep"></i>'+ib('settings','settings',T('设置和快捷键','Preferences'))+ib('full',document.fullscreenElement?'minimize':'maximize',T('全屏','Fullscreen'))+'</div>'
 if(mobile())$('nav .active').scrollIntoView({inline:'nearest'})
}
function left(){
 let el=$('#left');el.hidden=!S.left;if(!S.left)return
 el.innerHTML='<div class="spread treehead"><h3>'+T('天体目录','Objects')+'</h3>'+ib('left','panel-left-close',T('收起目录','Collapse'))+'</div><label class="search">'+ic('search')+'<input id="query" placeholder="'+T('搜索天体','Search objects')+'"></label><div id="tree"></div>';tree()
}
function tree(q=''){
 const row=(id,child=false)=>{
 let moons=list.filter(k=>B[k].parent===id),on=S.opened.has(id)
 return '<div class="object '+(S.id===id?'selected ':'')+(child?'child':'')+'">'+btn('go:'+id,'<canvas class="mini" data-id="'+id+'"></canvas>'+name(id))+(moons.length&&!q?btn('fold:'+id,moons.length+ic(on?'chevron-down':'chevron-right'),'','chev',T('收录卫星','Catalogued moons')):'')+'</div>'+(!q&&on?moons.map(i=>row(i,true)).join(''):'')
 }
 function group(key,title,items){
 let h=S.opened.has(key)
 return btn('fold:'+key,title+ic(h?'chevron-down':'chevron-right'),'','group')+(h?items.map(i=>row(i)).join(''):'')
 }
 $('#tree').innerHTML=q?list.filter(id=>(id+B[id].zh).includes(q.toLowerCase())).map(i=>row(i)).join('')||small(T('没有匹配天体','No matches')):group('planets',T('太阳与行星','Sun & planets'),major)+rule+group('dwarfs',T('矮行星','Dwarf planets'),list.slice(9,14))+group('minor',T('彗星与小行星','Comets & asteroids'),list.slice(-4))
 refreshThumbs()
}
function refreshThumbs(){$$('.mini').forEach(c=>{let id=c.dataset.id,k=[!!maps[id],!!maps["mini_"+id],id==='earth'&&!!maps.night&&!!maps.clouds,id==='saturn'&&!!maps.ring].join()
 if(c.dataset.rendered===k)return
 c.dataset.rendered=k;thumb(id,c);if(!maps[id])previewMap(id)})}
function locate(t){
 S.ms=utc(t);S.play=false;bound();foot();motion()
}
function live(){
 const badge=$('#originBadge')
 if(badge&&badge.textContent!==source(S.id))badge.textContent=source(S.id)
 if(S.mode===1)moonLive()
 let b=S.b,r=relative(S.id,S.frame,S.t),dist=norm(pos(r)),v=norm(vel(r)),p=$('#coords')
 if(p&&(S.tab||p.dataset.for!==S.id)){p.dataset.for=S.tab?'':S.id;p.innerHTML=S.tab===0?metric(T('平均半径','Mean radius'),fmt(b.r,3),'km')+metric(T('质量','Mass'),b.mass?exp(b.mass):'—','kg')+metric(T('参考重力','Gravity'),b.mass?fmt(b.g,4):'—','m/s²')+metric(T('自转周期','Rotation'),['hyperion','nereid'].includes(b.id)?'—':fmt(b.spin*24),'h')+metric(T('公转周期','Orbital period'),b.period?fmt(b.period>730?b.period/365.25:b.period,3):'—',b.period>730?T('年','yr'):T('天','d'))+metric(T('轨道偏心率','Eccentricity'),fmt(b.e,5)):metric(T('原点','Origin'),name(S.frame))+metric(T('距离','Range'),dist>1e7?fmt(dist/AU,6):fmt(dist,2),dist>1e7?'au':'km')+metric(T('相对速率','Speed'),fmt(v,5),'km/s')+metric(T('几何光时','Range / c'),fmt(dist/C,3),'s')+pos(r).map((x,i)=>metric('XYZ'[i],fmt(x,1),'km')).join('')+vel(r).map((x,i)=>metric('V'+'xyz'[i],fmt(x,5),'km/s')).join('')+small('ECLIPJ2000 · '+source(S.id))}
 if($('#datetime'))$('#datetime').textContent=when(S.ms)
 if($('#ruler'))ruler()
}
function right(){
 let el=$('#right');el.hidden=!S.right;if(!S.right)return
 if(S.mode===1){el.innerHTML=moonPanel(locate);moonLive();return}
 let b=S.b,m=list.filter(id=>B[id].parent===b.id),ord=major.indexOf(b.id)
 el.innerHTML='<div class="spread">'+kicker(T(b.name,b.zh))+ib('right','panel-right-close',T('收起详情','Collapse'),'close')+'</div><div class="spread"><h1>'+name(S.id)+'</h1><span class="glyph">'+(['☉','☿','♀','♁','♂','♃','♄','♅','♆'][ord]||'')+'</span></div><div class="flex">'+tag((ord===5||ord===6)?T('气态巨行星','Gas giant'):ord>6?T('冰巨星','Ice giant'):kinds()[b.kind])+'<span class="sub">'+(b.parent?name(b.parent):ord>0?T('距日第 '+ord+' 颗','Orbit '+ord):'')+'</span></div><div class="tabs">'+[T('物理参数','Properties'),T('实时星历','Ephemeris')].map((n,i)=>btn('tab'+i,n,'',S.tab===i?'active':'')).join('')+'</div><div id="coords"></div>'+rule+(S.cut?small(T('推测性分层示意 · 非实测','Conceptual layers')+'<br>'+layerNames(S.id).join(' · ')):m.length?'<div class="spread"><span class="sub">'+T('已收录卫星','Moons in atlas')+'</span>'+btn('mode1',m.length+' '+T('颗','')+ic('chevron-right'),'','gold close')+'</div>':small(source(S.id)))+btn('page1',T('天体百科','Open atlas'),'book-open','wide outline')
 if(S.id==='earth'&&!S.mode&&!S.cut){
  el.insertAdjacentHTML('beforeend',rule+'<div class="spread">'+kicker(T('大气图层','Atmosphere'))+btn('pole',T('极光视角','Polar view'),'','gold close')+'</div><div class="flex skyLayers">'+
   btn('layer:clouds',T('动态云层','Clouds'),S.clouds?'check':'circle-dashed',S.clouds?'active':'')+
   btn('layer:aurora',T('极光','Aurora'),S.aurora?'check':'circle-dashed',S.aurora?'active':'')+'</div>'+small(T('随模拟时间演化 · 非实时天气','Simulated · no live weather')))
 }
 live()
}
function hud(){
 S.hudVersion=(S.hudVersion||0)+1
 let b=S.b,lab=S.mode===0?T(['合成材质','观测拼图','程序材质'],['Composite','Mosaic','Procedural'])[surfaceType(b.id)]:S.scale===2?T('对数 · 尺寸放大 · 带区示意','Log · Enlarged · Model belts'):S.scale===0?T('真实比例 · 标记增强','True scale · Markers enlarged'):T('天体尺寸放大','Sizes enhanced')
 if(S.mode===1)lab=T('尺寸放大 · 参考椭圆','Enlarged · Guide orbits')
 if(!S.mode&&S.b.parent)lab+=T(' · 入影明暗示意',' · Model shadow')
 if(!S.mode&&S.id==='earth'&&S.aurora)lab+=T(' · 极光示意',' · Model aurora')
 if(S.cut)lab=T('内部结构示意','Illustrative layers')
 $('#hud').innerHTML='<div class="top"><div class="glass seg">'+T(['近景','卫星系统','太阳系'],['Close','Moons','System']).map((n,i)=>btn('mode'+i,n,'',S.mode===i?'active':'')).join('')+btn('flight',T('飞行','Fly'),'',S.flight?'active':'')+'</div></div>'+(S.flight?'<div class="flight glass"><b id="range"></b><div>'+T('加速相机 · 拖动转向 · 滚轮调速','Fast camera · drag to look · scroll for speed')+'</div><div>'+['a','w','s','d','q','e'].map((k,i)=>btn('thrust:'+k,['← A','↑ W','↓ S','→ D','−Z Q','+Z E'][i])).join('')+'</div></div>':'')+'<div class="under">'+btn('tour',T('巡游太阳系','Grand tour'),'play','primary')+'<div class="glass seg">'+ib('out','minus',T('缩小','Zoom out'))+ib('reset','crosshair',T('复位视角','Reset view'))+ib('in','plus',T('放大','Zoom in'))+'<i class="sep"></i>'+ib('cut',S.mode?'orbit':'layers',S.mode?T('轨道线','Orbits'):T('内部剖面','Cutaway'),(!S.mode&&S.cut||S.mode&&S.orbits)?'active':'')+ib('camera','camera',T('4K 截图','4K still'))+ib('pure','scan',T('沉浸模式','Immersive'))+'</div></div><div class="caption small"><span id="originBadge">'+source(S.id)+'</span><br>'+lab+'</div>'+(mobile()?'<div class="hint small"><b class="gold">'+name(S.id)+'</b>　'+lab+'</div>':'')+(S.left?'':ib('left','panel-left',T('天体目录','Objects'),'glass reopen left'))+(S.right?'':ib('right','panel-right',T('天体资料','Info'),'glass reopen right'))+(S.perf?'<div id="perf"></div>':'')
 if(!S.mode&&!S.cut){
  const items=T(['近景','卫星尺度','内太阳系','外太阳系','奥尔特云'],['Close','Moons','Inner','Outer','Oort cloud'])
  $('#hud').insertAdjacentHTML('beforeend','<div class="lensbar"><div id="distance"></div><div class="steps">'+items.map((label,i)=>btn('range:'+i,label,'','',label)).join('')+(previous?ib('returnView','step-back',T('返回上一天体','Previous body')):'')+'</div></div>')
 }
 if(S.perf)update()
}
function foot(){
 let opts=T(['真实比例','尺寸增强','对数尺度','局部参考系'],['True scale','Enhanced','Log scale','Local'])
 $('footer').innerHTML='<canvas id="ruler" class="ruler"></canvas><div class="footcontrols"><div class="row">'+btn('date','<span id="datetime"></span> <small>UTC</small>','calendar-days','date')+btn('now',T('现在','Now'),'','gold optional')+'</div><div class="row transport">'+ib('back','step-back',T('后退一步','Previous step'))+ib('reverse','rewind',T('倒放','Reverse'),S.dir<0?'active':'')+ib('play',S.play?'pause':'play',T('播放或暂停','Play / pause'),'primary play')+ib('forward','fast-forward',T('正放','Forward'),S.dir>0&&S.play?'active':'')+ib('next','step-forward',T('前进一步','Next step'))+sel('rate',rates.map((r,i)=>[r,T(['实时','1 分 / 秒','1 时 / 秒','6 时 / 秒','1 天 / 秒','7 天 / 秒','30 天 / 秒','1 年 / 秒'],['1×','1 min/s','1 h/s','6 h/s','1 d/s','7 d/s','30 d/s','1 yr/s'])[i]]),S.step,'',T('时间速率','Time rate'))+'</div><div class="row">'+ib('events','eclipse',T('天文事件','Events'),'optional')+sel('scale',opts.map((n,i)=>[i,n]),S.scale,'',T('显示尺度','Scale'))+sel('frame',[['sun',T('日心系','Sun')],['ssb',T('质心系','SSB')],['earth',T('地心系','Earth')],...list.filter(i=>i!=='sun'&&i!=='earth').map(i=>[i,name(i)])],S.frame,'frame',T('星历原点','Origin'))+sel('style',T(['自然观测','电影增强','科研分析'],['Natural','Cinema','Analysis']).map((n,i)=>[i,n]),S.style,'',T('渲染风格','Rendering'))+'</div></div>'
 live()
}
function ruler(){
 let c=$('#ruler'),w=c.clientWidth,h=c.clientHeight;if(!w||!h)return
 if(c.width!==w*2||c.height!==h*2){c.width=w*2;c.height=h*2}let g=c.getContext('2d');g.setTransform(2,0,0,2,0,0);g.clearRect(0,0,w,h);let span=Math.max(S.step,60)*1000,step=mobile()?86:116
 g.font='12px monospace';g.textAlign='center'
 for(let i=-Math.ceil(w/step)*5;i<=Math.ceil(w/step)*5;i++){
 let t=Math.floor(S.ms/span*5+i)*span/5,x=w/2+(t-S.ms)*step/span,k=Math.round(t/span*5)%5===0
 if(x<0||x>w)continue
 g.fillStyle=k?'#778397':'#353b47';g.fillRect(x,0,1,k?10:5)
 if(k){g.fillStyle=Math.abs(x-w/2)<step*.49?'#edca97':'#9ba5b3';g.fillText(when(t).slice(span>=86400000?0:11,span>=86400000?10:16),x,26)}
 }
 g.fillStyle='#e9bd83';g.beginPath();g.moveTo(w/2-5,0);g.lineTo(w/2+5,0);g.lineTo(w/2,6);g.fill();g.fillRect(w/2,0,1,13)
}
function render(){
 head();$('#page').hidden=S.page===0;$('main').hidden=$('footer').hidden=!!S.page
 if(!S.page){left();right();hud();foot()}else show(tabs()[S.page])
}
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let previous=null
function go(id,mode=0,restore=null){
 const from=!S.page&&!S.mode&&!mode&&!S.cut&&S.id!==id?pose(S):null
 if(from)previous=from
 loadBody(id)
 leave();S.page=0;S.id=id;S.tab=0;if(mobile())S.left=S.right=false
 if(S.b.parent)S.opened.add(S.b.parent)
 reset(mode)
 if(restore){Object.assign(S,restore);S.goal=S.zoom}
 if(from&&!reduced.matches&&!S.instant)S.journey={from,start:performance.now(),duration:2150}
 render()
 let item=$('.selected');if(item&&S.left)item.scrollIntoView({block:'nearest'})
}
const held=new Set()
function fly(){
 if(S.flight){reset(0);render();return}
 held.clear();reset(2);S.flight=true;S.scale=0;S.play=false
 let id=S.id,delta=pos(relative(id,S.frame,S.t)),lit=id==='sun'?[1,0,0]:pos(relative('sun',id,S.t))
 let R=Math.max(S.b.r,1),a=Math.atan2(lit[1],lit[0])
 S.yaw=a+Math.PI/2+.66;S.pitch=.22
 S.pan=sub(mul(delta,1/AU),mul(orbitCam(S.yaw,S.pitch,1,10,10).k,6*R/AU));S.speed=R*.38
 render()
}
function drive(dt){
 if(!held.size||!S.flight||S.tour)return
 let {k,x}=orbitCam(S.yaw,S.pitch,1,10,10),sign=(a,b)=>Number(held.has(a))-Number(held.has(b))
 let u=add(add(mul(k,sign('w','s')),mul(x,sign('d','a'))),[0,0,sign('e','q')])
 let d=S.speed*dt/(1000*AU),step=mul(u,d/(norm(u)||1)),target=mul(pos(relative(S.id,S.frame,S.t)),1/AU)
 // Closest point along a motion segment. Avoid entering the focus even at high speed.
 let R=1.36*S.b.r/AU,p=sub(S.pan,target),next=add(S.pan,step),u0=clamp(-p.reduce((s,v,i)=>s+v*step[i],0)/(norm(step)**2||1),0,1)
 if(norm(add(p,mul(step,u0)))<R&&u0>0)return
 S.pan=next;motion()
}
window.addEventListener('keyup',e=>held.delete(e.key.toLowerCase()))
window.addEventListener('blur',()=>held.clear())
document.addEventListener('pointerdown',e=>{let b=e.target.closest('[data-a^="thrust:"]');if(b){b.setPointerCapture(e.pointerId);held.add(b.dataset.a.slice(-1))}})
for(let ev of ['pointerup','pointercancel'])document.addEventListener(ev,e=>{let b=e.target.closest('[data-a^="thrust:"]');if(b)held.delete(b.dataset.a.slice(-1))})
function finishTrip(){if(S.journey){S.journey=null;motion()}}
function zoom(f){finishTrip();motion();if(S.flight){S.speed=clamp(S.speed*f**3,.001,5e9);$('#range').textContent=fmt(S.speed,3)+' km/s';return}let goal=S.goal??S.zoom
 if(!S.mode&&!S.cut&&goal<.55)f=f**2.7
 S.goal=clamp(goal*f,S.mode===2?.0001:S.mode||S.cut?.18:1.5*S.b.r/(200000*AU),S.mode?1e6:6)
 if(reduced.matches)S.zoom=S.goal
}
function jump(index){
 finishTrip()
 const r=S.b.r,moons=list.filter(k=>B[k].parent===S.id)
 const local=S.b.parent?S.b.a:Math.max(r*30,...moons.map(k=>B[k].a))
 const target=[0,local*3.2,5*AU,105*AU,160000*AU][index]
 S.off=[0,0];S.spin=null
 S.goal=index?(S.id==='saturn'?5:2.33)*r/target:1
 if(reduced.matches)S.zoom=S.goal
 motion()
}
function animate(dt,now){
 if(S.journey&&now>=S.journey.start+S.journey.duration)finishTrip()
 if(S.spin&&!S.journey){
  const [a,x]=coast(S.spin[0],dt),[b,y]=coast(S.spin[1],dt)
  S.yaw+=a;S.pitch=clamp(S.pitch+b,-1.55,1.55)
  S.spin=Math.hypot(x,y)>.000025?[x,y]:null;motion()
 }
 if(S.goal&&S.zoom!==S.goal){S.zoom=smoothZoom(S.zoom,S.goal,dt);motion()}
}
function pure(on){
 S.pure=on;document.body.classList.toggle('pure',on)
 $('#shot').innerHTML=S.tour?'<div class="filmname"></div><div class="shotbar">'+ib('prevshot','step-back','Previous')+btn('pure',T('结束巡游','End tour'),'circle-stop')+ib('nextshot','step-forward','Next')+'</div>':on?ib('pure','minimize','ESC','reveal glass'):''
}
function settings(){
 modal(T('显示与操作','Display & controls'),field(T('渲染质量','Resolution'),sel('quality',[[1,T('自动 · 交互时调节分辨率','Adaptive')],[2,T('高画质','High')],[0,T('节能 · 30 FPS','Eco · 30 FPS')]],S.quality))+field(T('主场景渲染','Scene renderer'),sel('engine',[[0,'WebGL 2 · Auto'],[1,'Canvas 2D']],Number(!!S.compat)))+small(stats.backend+(stats.reason?' · '+T('已自动降级','Fallback active'):''))+btn('toggle:perf',T('性能面板 · P','Performance · P'),S.perf?'check':'activity',S.perf?'active':'')+small(T('P95 为最近 90 帧的第 95 百分位帧间隔。GL 为图形调用数，MiB 仅估算纹理，JS 为主线程提交耗时。','P95 frame interval over up to 90 frames. GL calls, estimated texture MiB and JS submission time.'))+recordControls()+rule+field(T('坐标原点','Origin'),choose('frame2',S.frame,['ssb',...list]))+['orbits','labels','groups'].map((k,i)=>btn('toggle:'+k,T(['轨道线','天体名称','小天体群 · 统计示意'],['Orbit curves','Labels','Illustrative belts'])[i],S[k]?'check':'circle-dashed',S[k]?'active':'')).join('')+rule+small(T('拖动旋转，右键平移，双指或滚轮缩放。WASD 平移，Q / E 缩放。F 切换飞行，飞行时用 WASD 移动、Q / E 升降、滚轮调速。空格播放，H 隐藏界面，R 复位，Esc 退出。单步长度等于所选速率的一秒。','Drag to orbit, right drag to pan, pinch or scroll to zoom. WASD pans, Q / E zoom. F toggles flight with WASD to move, Q / E for altitude and scroll for speed. Space plays, H hides panels, R resets, Esc exits. One step advances one second at the selected rate.'))+rule+btn('toggle:instant',T('即时切换天体','Instant body changes'),S.instant?'check':'circle-dashed',S.instant?'active':'')+small(T('近景向外缩放可连续查看卫星和太阳系。数字键 1 至 5 切换距离，Esc 跳过转场，退格返回上一天体。','Zoom out from Close for a continuous view. Keys 1 to 5 set range. Esc skips travel. Backspace returns.'))+rule+btn('key',T('记录镜头','Save shot')+' · '+S.keys.length,'camera','outline')+btn('custom',T('播放镜头','Play shots'),'film')+btn('clear',T('清除','Clear'))+btn('events',T('天文事件','Events'),'eclipse')+S.keys.map((key,i)=>'<div class="spread">'+name(key.id)+btn('delete:'+i,T('删除','Delete'),'x')+'</div>').join(''))
}
const events=[['2024-04-08T18:17','sun','日全食','Total solar eclipse'],['2026-08-12T17:46','sun','日全食','Total solar eclipse'],['2025-03-14T06:59','moon','月全食','Total lunar eclipse'],['2012-06-06T01:29','venus','金星凌日','Venus transit'],['2020-12-21T18:20','jupiter','木土大合','Great conjunction'],['2025-01-16T02:00','mars','火星冲日','Mars opposition'],['1986-02-09T11:00','halley','哈雷彗星过近日点','Halley perihelion']]
function handle(a){
 if(a.startsWith('layer:')){
  const k=a.slice(6);S[k]=!S[k];right();hud();motion();return
 }
 if(a==='pole'){
  reset(0);S.aurora=true;S.pitch=1.08;S.yaw=2.6;S.roll=0
  if(mobile())S.right=false
  right();hud();foot();return
 }
 if(a==='nextShadow'||a==='cacheDate')return moonControl(a,locate)
 if(a==='returnView'&&previous)return go(previous.id,0,previous)
 if(a.startsWith('range:'))return jump(+a.slice(6))
 if(a==='flight')return fly()
 if(a.startsWith('thrust:'))return
 if(a==='key'&&S.flight)return note(T('请先退出飞行','Exit flight before recording a shot'))
 if(a==='close')return $('dialog').close()
 if(a==='lang'){S.en=!S.en;document.documentElement.lang=S.en?'en':'zh-CN';leave();render();return}
 if(a==='full'){if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen?.().catch(()=>note(T('浏览器不允许全屏','Fullscreen unavailable')));return}
 if(a==='settings')return settings()
 if(a==='recordPerf'||a==='savePerf')return recordAction(a,hud,settings)
 if(a.startsWith('toggle:')){let k=a.slice(7);S[k]=!S[k];settings();hud();return}
 if(a==='key'||a==='clear'||a.startsWith('delete:')){if(a==='clear')S.keys=[];else if(a.startsWith('delete:'))S.keys.splice(+a.slice(7),1);else S.keys.push(Object.fromEntries(['id','mode','pitch','yaw','zoom','roll','off','pan','scale','cut','style','frame'].map(k=>[k,S[k]])));settings();return}
 if(a.startsWith('page')){finishTrip();S.spin=null;leave();S.page=+a[4];S.play=false;render();$('#page').scrollTop=0;return}
 if(a.startsWith('go:'))return go(a.slice(3))
 if(a==='events')return modal(T('天文事件','Events'),small(T('历史时间书签，UTC 约值。在天文观测页选择地点复核可见性。','Approximate UTC bookmarks. Check local visibility in Observe.'))+events.map(([time,id,zh,en],i)=>btn('event:'+i,'<span>'+time.slice(0,10)+'</span>'+T(zh,en),'','event')).join(''))
 if(a.startsWith('event:')){let [time,id]=events[+a.split(':')[1]];S.ms=Date.parse(time+'Z');S.play=false;$('dialog').close();S.obsTarget=id;handle('page4');return}
 if(a==='custom'||a==='tour'){finishTrip();S.spin=null;
 if(a==='custom'&&!S.keys.length)return note(T('请先记录镜头','Save a shot first'))
 $('dialog').close();if(S.page)handle('page0');S.tour=performance.now();S.custom=a==='custom';S.play=false;pure(true);return}
 if(S.page)return action(a)
 if(a==='left'||a==='right'){S[a]=!S[a];if(mobile()&&S[a])S[a==='left'?'right':'left']=false;left();right();hud();return}
 if(a.startsWith('fold:')){let id=a.slice(5);S.opened.has(id)?S.opened.delete(id):S.opened.add(id);tree();return}
 if(a.startsWith('tab')){S.tab=+a[3];right();return}
 if(a.startsWith('mode')){let m=+a[4];if(m===1&&S.b.parent)S.moon=S.id;if(m===1&&!S.b.parent&&!list.some(i=>B[i].parent===S.id))return note(T('该天体没有收录的卫星','No catalogued moons'));reset(m);render();return}
 if(a==='cut'){finishTrip();if(!S.mode&&S.zoom<.64){S.goal=S.zoom=1;S.off=[0,0]}if(S.mode)S.orbits=!S.orbits;else S.cut=!S.cut;hud();right();return}
 if(a==='pure'){S.tour=0;pure(!S.pure);foot();return}
 if(a.endsWith('shot')){S.tour=Math.min(performance.now()-1,S.tour+(a==='nextshot'?-5200:5200));return}
 if(a==='camera'){
 let c=document.createElement('canvas');c.width=3840;c.height=2160;draw(c,true);c.toBlob(b=>save('SOLARIS_'+S.id+'.png',b));return}
 if(a==='in'||a==='out')return zoom(a==='in'?1.25:.8)
 if(a==='reset'){if(S.flight){S.flight=false;return fly()}reset();hud();return}
 if(a==='date')return modal(T('观测时间 · UTC','Time · UTC'),field('1850 – 2149',dates('dt',S.ms))+small(T('1972 年以前按 UT 近似。未来闰秒未知，按最后已知值处理。','Before 1972 UT is approximated. Future leap seconds held fixed.'))+btn('applydate',T('应用时间','Apply'),'check','primary wide')+btn('now',T('回到现在','Now'),'clock-3','wide'))
 if(a==='now'||a==='applydate'){S.ms=a==='now'?Date.now():timeVal('dt');S.play=false;$('dialog').close()}
 if(a==='play')S.play=!S.play
 if(a==='back'||a==='next'){S.play=false;S.ms+=(a==='next'?1:-1)*S.step*1000}
 if(a==='reverse'||a==='forward'){S.play=true;S.dir=a==='reverse'?-1:1}
 bound();foot()
}
function bound(){let t=clamp(S.ms,Date.UTC(1850,0),Date.UTC(2150,0)-1000);if(t!==S.ms){S.play=false;S.ms=t;note(T('已到星历边界','Ephemeris limit'));foot()}}
document.addEventListener('click',e=>{let b=e.target.closest('[data-a]');if(b)handle(b.dataset.a)})
document.addEventListener('input',e=>{if(e.target.id==='query')tree(e.target.value.trim());else if(S.page)change(e,true)})
document.addEventListener('change',e=>{
 let {id,value:v}=e.target
 if(id==='targetMoon'){S.moon=v;right();motion();return}
 if(id==='quality'||id==='engine'){
 if(id==='engine')S.compat=!!+v;else S.quality=+v
 resetPerf();motion()
 }
 else if(id==='frame2'||id==='frame'){if(S.flight)S.pan=add(S.pan,mul(pos(relative(S.frame,v,S.t)),1/AU));S.frame=v;if(!S.page)foot()}
 else if(S.page)change(e,false)
 else if(id==='scale'){S.scale=+v;reset(S.scale===3?0:2);render()}
 else if(id==='rate')S.step=+v
 else if(id==='style')S.style=+v
})
document.addEventListener('fullscreenchange',head)
let fingers=new Map(),drag,scroll,scrub=false
const sky=$('#sky')
sky.oncontextmenu=e=>e.preventDefault()
sky.onpointerdown=e=>{finishTrip();S.spin=null;sky.setPointerCapture(e.pointerId);fingers.set(e.pointerId,[e.clientX,e.clientY]);drag={x:e.clientX,y:e.clientY,dist:0,time:e.timeStamp,pan:e.button!==0||e.shiftKey};setMoving(true)}
const gap=()=>{let [a,b]=[...fingers.values()];return Math.hypot(a[0]-b[0],a[1]-b[1])}
function pan(x,y){motion();
 if(S.flight)return
 if(!S.mode)S.off=[S.off[0]+x/sky.clientWidth,S.off[1]+y/sky.clientHeight]
 else {let f=(S.mode===1?48:S.scale===2?12:80)/sky.clientHeight/S.zoom;S.pan=[S.pan[0]-x*f*Math.cos(S.yaw)+y*f*Math.sin(S.yaw),S.pan[1]-x*f*Math.sin(S.yaw)-y*f*Math.cos(S.yaw),0]}
}
sky.onpointermove=e=>{
 if(!drag||!fingers.has(e.pointerId))return
 let d=fingers.size===2?gap():0;fingers.set(e.pointerId,[e.clientX,e.clientY])
 if(d){zoom(gap()/d);drag.dist=20;drag.spin=null;return}
 let x=e.clientX-drag.x,y=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;drag.dist+=Math.hypot(x,y)
 if(drag.pan)pan(x,y);else{let a=-x*.007,b=(S.mode?1:-1)*y*.006,dt=Math.max(8,e.timeStamp-drag.time)
 S.yaw+=a;S.pitch=clamp(S.pitch+b,-1.55,1.55);drag.time=e.timeStamp
 drag.spin=[a,b].map(v=>clamp(v/dt,-.003,.003))}
}
sky.onpointerup=sky.onpointercancel=e=>{
 fingers.delete(e.pointerId)
 if(fingers.size===1){const [x,y]=[...fingers.values()][0];drag={x,y,time:e.timeStamp,dist:20,pan:false};return}
 if(e.type==='pointerup'&&drag){
  if(drag.dist<5&&(S.mode||S.zoom<.64)&&!drag.pan){
   let k=sky.width/sky.clientWidth,id=hit(e.offsetX*k,e.offsetY*k)
   if(id)go(id)
  }else if(drag.dist>=5&&!reduced.matches&&!S.flight&&e.timeStamp-drag.time<65)S.spin=drag.spin
 }
 drag=null;setMoving(false)
}
sky.onwheel=e=>{e.preventDefault();zoom(Math.exp(-clamp(e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?500:1),-240,240)*.0028))}
document.addEventListener('pointerdown',e=>{if(e.target.id==='ruler'){scroll=[e.clientX,S.ms];S.play=false;e.target.setPointerCapture(e.pointerId)}})
document.addEventListener('pointermove',e=>{if(scroll){S.ms=scroll[1]-(e.clientX-scroll[0])*Math.max(S.step,60)*1000/(mobile()?86:116);bound();scrub=true}})
document.addEventListener('pointerup',()=>{if(scroll){scroll=null;scrub=false;foot()}})
window.onkeydown=e=>{
 if($('dialog').open||['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName)||e.ctrlKey||e.metaKey)return
 if(e.key==='Escape'){if(S.journey)return finishTrip();if(S.pure)handle('pure');else if(S.page)handle('page0');return}
 if(S.page)return
 let k=e.key.toLowerCase(),a={' ':'play',r:'reset',h:'pure',q:'out',e:'in',arrowleft:'back',arrowright:'next'}[k]
 if(k==='backspace'&&!S.tour&&previous){e.preventDefault();return handle('returnView')}
 if(!S.mode&&!S.cut&&!S.tour&&/^[1-5]$/.test(k))return jump(+k-1)
 if(k==='p'&&!S.tour){S.perf=!S.perf;hud();return}
 if(k==='f'&&!S.tour)return fly()
 if(S.flight&&'wasdqe'.includes(k)&&!S.tour){e.preventDefault();held.add(k);return}
 if(a){e.preventDefault();handle(a)}else if('wasd'.includes(k))pan(k==='a'?25:k==='d'?-25:0,k==='w'?25:-25)
}
window.addEventListener('resize',()=>{if(!S.page)ruler()})
document.addEventListener('visibilitychange',()=>{prev=performance.now();resetPerf();held.clear()})
function loop(now){
 let dt=Math.min(250,now-prev);prev=now
 if(!S.page&&!document.hidden){
 if(S.play){S.ms+=S.step*S.dir*dt;bound()}
 if(scrub){live();scrub=false;motion()}
 if(!S.tour)animate(dt,performance.now())
 if(S.flight)drive(dt)
 if(draw(sky)===false)handle('pure')
 if(now-dirty>250){if(S.perf)update();if(S.play)live();if(thumbCount!==Object.keys(maps).length){thumbCount=Object.keys(maps).length;refreshThumbs()}dirty=now}
 }
 requestAnimationFrame(loop)
}
async function start(){
 loadBody('saturn')
 let [catalog,sb,stars,craft]=await Promise.all([fetchJSON('catalog'),fetchJSON('sbdb'),fetchJSON('stars'),fetchJSON('missions'),init()])
 setup(catalog,sb,craft);setStars(stars)
 render();$('#load').hidden=true;requestAnimationFrame(loop)
}
start().catch(e=>{$('#load span').textContent=T('数据加载失败 · ','Load failed · ')+e.message;console.error(e)})
