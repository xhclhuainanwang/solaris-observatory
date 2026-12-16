import {B,list,major,missions,state,relative,pos,vel,add,sub,mul,cross,dot,unit,angle,norm,clamp,PI,D,cos,sin,sqrt,sky,AU,GM,C,day,observe,observer,jd,utc,approx,range} from './astro.js'
import {S,$,T,btn,ib,choose,sel,metric,rule,name,field,num,get,small,tag,eq,panel,pair,canvas,fmt,exp,when,dates,timeVal,note,plot,saveJSON} from './ui.js'
import {globe,loadBody,camera,background,orbitCam,glow,path} from './render.js'
import {stars} from './scene.js'
import {conic,lambert,hohmann,clock,perihelion,scattering} from './physics.js'
const scratch=document.createElement('canvas')
const val=id=>$('#'+id).value,grid=(a,b)=>'<div class="grid"><div>'+a+'</div><div>'+b+'</div></div>',space='<div class="gap"></div>'
function dotAt(g,[x,y],r,col,text=''){
 g.fillStyle=col;g.beginPath();g.arc(x,y,r,0,PI*2);g.fill();g.font='19px Manrope,sans-serif';g.textAlign='left';g.fillText(text,x+r+6,y-6)
}
const link=(url,l)=>'<a target="_blank" rel="noopener" href="'+url+'">'+l+'</a>'
let timer,record,observation,obserial=0,craft,ct,course,points,center,viewing=false,angle1=.25,angle2=1.09,z=1,focus='jupiter'
export function stop(){clearInterval(timer);timer=null;obserial++}
function disc(id,t,v,from){
 let a=state(id,t),s=from,r=norm(sub(pos(a),pos(s)))
 return {id,t,u:unit(sub(pos(a),pos(s))),r,rad:Math.asin(Math.min(1,B[id].r/r))}
}
// Pinhole star camera. Disk radius is set by angular size. Apply occlusion in range order.
function telescope(c,id,t,q,observerState,fov,delay=true,from=null){
 let g=c.getContext('2d'),w=c.width,h=c.height,k=q.u,x=unit(cross(k,sky(0,90))),y=cross(x,k),project=v=>[dot(x,v),dot(y,v),dot(k,v)],F=h/2/Math.tan(fov*D/2)
 background(g,{x,k,project},stars,w,h,fov,false)
 let objects=[]
 for(let j of list){
 if(j===from)continue
 let d=disc(j,t,null,observerState)
 if(d.r<B[j].r+20&&j!==id)continue
 if(delay)for(let i=0;i<3;i++)d=disc(j,t-d.r/(C*day),null,observerState)
 let [a,b,v]=project(d.u)
 if(v<=0||Math.abs(a/v)*F>w*.52+F*d.rad||Math.abs(b/v)*F>h*.52+F*d.rad)continue
 objects.push({...d,X:w/2+F*a/v,Y:h/2-F*b/v,R:Math.min(1e5,F*Math.tan(d.rad)/v)})
 }
 for(let o of objects.sort((a,b)=>b.r-a.r)){
 let {X,Y,R}=o;loadBody(o.id)
 if(R>.6)globe(g,scratch,o.id,camera(o.id,o.t,0,0,0,[x,y,mul(k,-1)]),X,Y,R,{style:0})
 else dotAt(g,[X,Y],1.5,B[o.id].color)
 if(o.id!==id&&R<8&&Math.hypot(X-w/2,Y-h/2)>25)dotAt(g,[X,Y],1.5,'#adb8c7',name(o.id))
 }
 let r=clamp(F*Math.tan(q.diam*D*.5)+16,22,h*.45)
 for(let sign of [1,-1])for(let vertical of [true,false])path(g,[r,r+15].map(a=>[w/2+(vertical?0:a*sign),h/2+(vertical?a*sign:0)]),'#e2be8ccc',1.6)
 g.fillStyle='#e9d0a8';g.font='18px monospace';g.textAlign='left';g.fillText('FOV  '+fmt(fov,5)+'°',24,h-22)
 g.fillStyle='#ecf2f6';g.fillText(name(id)+'    '+when(utc(t))+' UTC',24,33)
}
export function observatory(){
 let target=S.obsTarget||(S.id==='earth'?'moon':S.id)
 S.obsTarget=null
 $('#body').innerHTML=grid(panel('',canvas('scope')+space+'<div id="sstatus"></div><div id="measured"></div>')+panel(T('视运动 · 下一昼夜','Apparent track · 24 h'),canvas('skyplot',960,270)+small(T('地方高度角按球形参考面计算，不含折射。无地平线观测取赤纬。曲线只画星历范围内的数据。','Spherical local horizon without refraction. Centre observations plot declination.'))),panel(T('观测设置','Station'),pair(field(T('观测天体','Station'),choose('obs','earth')),field(T('目标','Target'),choose('target',target)))+field(T('接收时刻 · UTC','Receive · UTC'),dates('otime',S.ms))+field(T('参考位置','Origin'),sel('siteMode',[[1,T('参考面站点','Surface site')],[0,T('天体中心','Centre')]],1))+pair(field(T('北纬 / °','Latitude / °'),num('lat',23.1,-90,90)),field(T('东经 / °','Longitude / °'),num('lon',113.3,-180,180)))+field(T('高度 / km','Altitude / km'),num('altitude',0,0,1e5))+field(T('成像时刻','Display'),sel('delayed',[[1,T('有限光速','Retarded')],[0,T('同时几何位置','Instantaneous')]],1))+field(T('视场角','Field of view'),sel('fov',[[0,T('目标自适应','Fit target')],[.01,'0.01°'],[1,'1°'],[10,'10°'],[60,'60°']],0))+field(T('静止波长 / nm','Rest wavelength / nm'),num('wave',656.28,1,1e9))+btn('measure',T('重新观测','Measure'),'telescope','primary wide')+btn('events',T('事件时间书签','Event bookmarks'),'eclipse','wide outline')+btn('obsSave',T('导出观测','Export'),'download','wide'))+panel(T('光时迭代','Light time'),eq('t_e=t_r-\\frac{|\\mathbf r_T(t_e)-\\mathbf r_O(t_r)|}{c}')+small(T('光时和雷达读数始终按传播计算。图像方向可切换。不含光行差、岁差章动和多体引力偏折。巨行星的站点位于参考层。','Light times always include propagation. No aberration, precession, nutation or deflection. Gas giants use a reference level.'))))
 measure()
}
export function measure(){
 let from=val('obs'),id=val('target'),ms=timeVal('otime'),t=jd(ms),delay=!!+val('delayed'),lat=+val('siteMode')?get('lat'):null,lon=get('lon'),h=get('altitude'),serial=++obserial
 if(from===id){$('#measured').innerHTML='';$('#sstatus').textContent=T('目标需要与观测天体不同。','Select a different target.');for(let k of ['scope','skyplot'])$('#'+k).width=$('#'+k).width;observation=null;return}
 let q=observe(from,id,t,delay,lat,lon,h),site=observer(from,t,lat,lon,h),q0=observe(from,id,t,delay),par=angle(q0.u,q.u)/D*3600,fov=+val('fov')||clamp(q.diam*(id==='saturn'?2.9:1.55),.00002,110)
 let wavelength=get('wave')*(1+q.vr/C)
 observation={from,id,ms,t,delay,lat,lon,h,q,par,wavelength}
 function paint(){if($('#scope')&&serial===obserial)telescope($('#scope'),id,t,q,site.s,fov,delay,from)}
 paint();loadBody(id).then(paint)
 let status=q.occ?T('太阳遮挡，光路不可用','Occulted by Sun'):q.alt==null?T('中心视点','Central view'):q.alt<0?T('地平线下 · 仅显示几何方向','Below horizon · geometric preview'):T('地平线上方','Above local horizon')
 $('#sstatus').innerHTML=tag(status)+'　'+small(T('J2000 赤道坐标 · 亚像素目标用光点标示。光时按天体中心计。','Equatorial J2000. Subpixel points enlarged. Light time to target centre.'))
 $('#measured').innerHTML=pair(metric(T('赤经','RA'),fmt(q.ra,6),'°')+metric(T('赤纬','Dec'),fmt(q.dec,6),'°')+metric(T('方位角','Azimuth'),fmt(q.az,5),'°')+metric(T('高度角','Altitude'),fmt(q.alt,5),'°')+metric(T('站点视差','Parallax'),fmt(par,4),'″')+metric(T('视直径','Angular size'),fmt(q.diam*3600,5),'″')+metric(T('光时角差','Light lag'),fmt(q.lag,5),'″'),metric(T('距离','Range'),fmt(q.r,1),'km')+metric(T('径向速度','Radial'),fmt(q.vr,5),'km/s')+metric(T('一阶多普勒','Doppler'),fmt(wavelength,6),'nm')+metric(T('单程光时','Light time'),fmt(q.dt,6),'s')+metric(T('几何往返','Two way'),fmt(q.round,6),'s')+metric('Shapiro',q.sh==null?'—':fmt(q.sh*1e6,5),'μs')+metric(T('发射时刻','Emission'),when(utc(t-q.dt/day)),'UTC'))
 let curve=[]
 for(let i=0;i<=144;i++){let r=observe(from,id,t+i/144,delay,lat,lon,h);if(r)curve.push([i/6,r.alt??r.dec])}
 plot('skyplot',[['#eac183',curve],['#546880',[[0,0],[24,0]]]],['Δt / h',lat==null?'δ / °':'Altitude / °'])
}
function trace(canvasId,paths,markers,dist){
 let c=$('#'+canvasId),w=c.width,h=c.height,g=c.getContext('2d'),view=orbitCam(angle1,angle2,dist*3.4/z,w,h)
 background(g,view,stars,w,h,58,false)
 for(let [arr,col,width] of paths)path(g,arr.map(view.map),col,width||1.8)
 for(let [p,label,col,r] of markers){let [x,y,d]=view.map(p);if(d<0)continue;glow(g,x,y,r*4,'233,192,125',.3);dotAt(g,[x,y],r,col,label)}
}
function gestures(id,draw){
 let el=$('#'+id),drag
 el.onpointerdown=e=>{drag=[e.clientX,e.clientY];el.setPointerCapture(e.pointerId)}
 el.onpointermove=e=>{if(!drag)return;angle1+=(e.clientX-drag[0])*.01;angle2=clamp(angle2+(e.clientY-drag[1])*.01,-1.56,1.56);drag=[e.clientX,e.clientY];draw()}
 el.onpointerup=el.onpointercancel=()=>drag=null
 el.onwheel=e=>{e.preventDefault();z=clamp(z*Math.exp(-e.deltaY*.001),.1,500);draw()}
}
export function archive(id=S.mission||'voyager1'){
 stop();S.mission=id;craft=missions.find(m=>m.id===id);let m=craft,rows=m.samples,leo=['hubble','iss'].includes(id);viewing=false;z=1;focus=leo?'earth':({cassini:'saturn',newhorizons:'pluto',parker:'sun',webb:'earth'})[id]||'jupiter';center=leo?'earth':'sun'
 $('#body').innerHTML=grid(panel('', '<div class="spread flex">'+sel('craft',missions.map(m=>[m.id,T(m.zh,m.name)]),id)+tag(rows.length?'JPL Horizons':T('仅事件','Events only'))+'</div>'+space+(rows.length?canvas('track')+'<input type="range" id="traj" min="0" max="10000" value="0"><div class="spread flex">'+btn('mplay',T('播放 / 暂停','Play / pause'),'play','outline')+btn('eye',T('切换舷窗视角','Toggle onboard'),'eye')+choose('lookat',focus)+'</div><div id="mread"></div>':'<p>'+T('仅收录事件。点击历史记录定位相关天体。','Events only. Select a record to explore the related body.')+'</p>')+'<p>'+T(m.note,m.noteEn)+'</p>'+small(T('虚线与轨迹均用于展示。拖动旋转，滚轮缩放。舷窗按目标自动取景，使用几何方向，未恢复真实姿态。','Drag to orbit, scroll to zoom. Onboard view tracks a target geometrically, without attitude history.'))+rule+link(m.source,'NASA · '+m.name)+(rows.length?'　'+link(m.trajectorySource,'Horizons'):'') )+panel(T('虚拟任务规划','Virtual transfer'),planner()),panel(T('历史任务时间线','Mission timeline'),m.events.map(([d,k,zh,en],i)=>btn('milestone:'+i,'<span>'+d+'</span>'+T(zh,en),'','event')).join('')+rule+small(T('事件按 UTC 日期记录。事件日无样本时只定位相关天体。虚拟规划不会修改历史数据。','Event dates in UTC. Dates outside coverage open the related body. Planning does not edit history.')))+(rows.length?panel(T('轨迹覆盖','Coverage'),small(when(utc(rows[0][0]))+' UTC<br>'+when(utc(rows.at(-1)[0]))+' UTC')+metric(T('样本数','Vectors'),fmt(rows.length))+small(m.kernel||'')+btn('historySave',T('导出轨迹','Export track'),'download','wide outline')):''))
 if(rows.length){
 ct=rows[Math.floor(rows.length*(leo?.12:.35))][0]
 points=rows.map(row=>{let p=row.slice(1,4);return leo?sub(p,pos(relative('earth','sun',row[0]))):p})
 course=Math.max(...points.map(norm))
 gestures('track',missionFrame);missionFrame()
 }
 z=1;plan()
}
function missionFrame(){
 let rows=craft.samples,a=rows[0][0],b=rows.at(-1)[0];ct=clamp(ct,a,b)
 let p=relative(craft.id,center,ct),r=norm(pos(p)),v=norm(vel(p)),ms=utc(ct),f=(ct-a)/(b-a)
 $('#traj').value=f*10000
 let extrap=craft.forecastSince&&ms>=Date.parse(craft.forecastSince)
 $('#mread').innerHTML=space+tag(when(ms)+' UTC')+'　'+tag(extrap?T('外推段','Extrapolated'):T('星历插值','Interpolated'))+pair(metric(name(center)+' · r',r>1e6?fmt(r/AU,6):fmt(r),r>1e6?'au':'km'),metric(name(center)+' · v',fmt(v,4),'km/s'))
 if(viewing){
 let q=observe(craft.id,focus,ct,false),F=clamp(q.diam*1.8,.00002,105)
 telescope($('#track'),focus,ct,q,state(craft.id,ct),F,false)
 if(!S.loadingTarget||S.loadingTarget!==focus){S.loadingTarget=focus;loadBody(focus).then(()=>{if(viewing&&$('#track'))missionFrame()})}
 return
 }
 let paths=[[points,'#7995be66',2],[points.slice(0,Math.ceil(f*points.length)),'#ffcb81',3]],marks=[[[0,0,0],name(center),B[center].color,9]]
 if(center==='sun')for(let id of major.slice(1)){
 if(B[id].a>course*1.6||B[id].a<course*.04)continue
 paths.push([Array.from({length:181},(_,i)=>pos(approx(id,ct,i*2))),'#75849b55',1])
 marks.push([pos(relative(id,'sun',ct)),name(id),B[id].color,5])
 }
 marks.push([pos(p),craft.name,'#fff4d2',6]);trace('track',paths,marks,course)
}
function planner(){
 let all=major.slice(1)
 return pair(field(T('出发天体','From'),choose('depart','earth',all)),field(T('抵达天体','To'),choose('arrival','mars',all)))+pair(field(T('出发时间 · UTC','Departure · UTC'),dates('departure',S.ms)),field(T('方案','Transfer'),sel('method',[['short','Lambert · '+T('短弧','short')],['long','Lambert · '+T('长弧','long')],['hoh','Hohmann']],'short')))+pair(field(T('飞行天数 · Lambert','Flight days · Lambert'),num('days',250,2,36000)),field('Isp / s',num('isp',450,50,100000)))+field(T('初始质量 / kg','Wet mass / kg'),num('fuel',10000,1,1e10))+btn('plan',T('计算转移轨道','Compute transfer'),'rocket','primary')+btn('savePlan',T('导出','Export'),'download')+space+'<div id="report"></div>'
}
function plan(){
 let a=val('depart'),b=val('arrival'),method=val('method'),ms=timeVal('departure'),t=jd(ms),dt=get('days')*day,isp=get('isp'),mass=get('fuel'),ho=method==='hoh',R=$('#report')
 record=null
 if(a===b){R.textContent=T('请选择不同的出发和抵达天体。','Choose different bodies.');return}
 let p=relative(a,'sun',t),q,u,v,d1,d2,end,err,pts,phase
 if(ho){
 let H=hohmann(B[a].a,B[b].a);dt=H.dt;d1=Math.abs(H.d1);d2=Math.abs(H.d2);p=[B[a].a,0,0];v=[0,sqrt(GM/B[a].a)+H.d1,0];end=[-B[b].a,0,0]
 phase=(180-dt*sqrt(GM/B[b].a**3)/D%360+360)%360
 }else{
 q=relative(b,'sun',t+dt/day)
 if(!q){R.textContent=T('到达时刻超出星历。','Arrival outside ephemeris.');return}
 end=pos(q);let sol=lambert(pos(p),end,dt,method==='long')
 if(!sol){R.textContent=T('零圈分支无可靠解，请改变飞行时间。','No reliable zero revolution solution.');return}
 v=sol.v1;d1=norm(sub(v,vel(p)));d2=norm(sub(vel(q),sol.v2))
 }
 pts=conic(pos(p),v,dt);err=norm(sub(pts.at(-1),end))
 let dv=d1+d2,prop=mass*(1-Math.exp(-dv*1000/(isp*9.80665))),min=Math.min(...pts.map(norm))
 let failed=!Number.isFinite(err)||err>1||min<B.sun.r
 record={a,b,ms,t,dt,method,isp,mass,prop,d1,d2,dv,p:pos(p),v,end,err,min,failed}
 R.innerHTML=tag(ho?T('理想共面圆轨道 · 不校验日期相位','Circular · ideal phasing'):T('日心二体 · 零圈解','Heliocentric · zero revolutions'))+space+canvas('planplot',960,440)+(failed?'<p class="gold">'+T('数值闭合未达标或穿越太阳，请勿采用此转移。','Closure failed or trajectory enters Sun. Reject transfer.')+'</p>':'')+pair(metric('Δv₁',fmt(d1,4),'km/s')+metric('Δv₂',fmt(d2,4),'km/s')+metric('Σ |Δv|',fmt(dv,4),'km/s'),metric(T('航程','Flight'),fmt(dt/day,3),'d')+metric(T('理想推进剂','Propellant'),fmt(prop,2),'kg')+metric(T('积分终点残差','Closure'),err<1?fmt(err*1000,5):fmt(err,3),err<1?'m':'km'))+metric(T('抵达 UTC','Arrival UTC'),when(ms+dt*1000))+(ho?metric(T('所需出发相位差','Required phase'),fmt(phase,3),'°'):'')+small(T('上图为黄道面投影。蓝点出发，金点抵达。速度增量为日心速度匹配，忽略停泊、逃逸和捕获成本。燃料按理想火箭方程估算，未扣除结构质量。','Ecliptic projection, blue departure, gold arrival. Heliocentric mismatch only. Excludes parking, escape and capture. Ideal rocket equation without a dry mass floor.'))
 let g=$('#planplot').getContext('2d'),R0=Math.max(...pts.map(norm),norm(end)),map=([x,y])=>[480+x*195/R0,220-y*195/R0]
 for(let id of [a,b]){g.beginPath();g.strokeStyle='#9baeca47';g.arc(480,220,195*B[id].a/R0,0,2*PI);g.stroke()}
 glow(g,480,220,55,'255,160,65',1);dotAt(g,[480,220],8,'#ffcb82')
 path(g,pts.map(map),'#ddd5b6',2.6);dotAt(g,map(p),7,'#80d3ff',name(a));dotAt(g,map(end),7,'#f2bc76',name(b))
}
export function instrumentAction(a){
 if(a==='measure')measure()
 if(a==='obsSave'&&observation)saveJSON('Observation',observation)
 if(a==='plan')plan()
 if(a==='savePlan'&&record)saveJSON('Transfer',record)
 if(a==='historySave')saveJSON(craft.id,craft)
 if(a==='eye'){viewing=!viewing;missionFrame()}
 if(a==='mplay'){
 if(timer)return stop()
 let rows=craft.samples,b=rows.at(-1)[0],a=rows[0][0]
 if(ct>=b)ct=a
 timer=setInterval(()=>{ct+= (b-a)/480;missionFrame();if(ct>=b)stop()},50)
 }
 if(a.startsWith('milestone:')){
 let [d,id]=craft.events[+a.slice(10)],t=jd(Date.parse(d+'T12:00Z'));stop()
 if(craft.samples.length&&t>=craft.samples[0][0]&&t<=craft.samples.at(-1)[0][0]){ct=t;focus=id;$('#lookat').value=id;missionFrame()}
 else{S.ms=Date.parse(d+'T12:00Z');document.querySelector('[data-a="page0"]').click();let target=document.querySelector('[data-a="go:'+id+'"]');if(target)target.click();else{S.id=id;document.querySelector('[data-a="page1"]').click()}note(T('该日无轨迹样本，已定位相关天体。','No sample coverage on this date. Showing related object.'))}
 }}
export function instrumentChange(e,live){
 let {id,value:v}=e.target
 if(id==='traj'){stop();let rows=craft.samples;ct=rows[0][0]+v/10000*(rows.at(-1)[0]-rows[0][0]);missionFrame();return}
 if(live)return
 if(id==='craft')archive(v)
 else if(id==='lookat'){focus=v;viewing=true;missionFrame()}
 else if(S.page===4)measure()
 else if(S.page===3&&id!=='traj')plan()
}
