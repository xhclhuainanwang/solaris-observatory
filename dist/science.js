import {panels,computePlanet} from './planetary.js'
import {B,list,major,state,relative,pos,vel,add,sub,mul,cross,dot,unit,angle,norm,clamp,PI,D,cos,sin,sqrt,sky,AU,GM,C,day,observe,observer,jd,utc,approx,range,ob,rotX} from './astro.js'
import {S,$,T,btn,ib,choose,sel,metric,rule,name,field,num,get,small,tag,eq,panel,pair,canvas,fmt,exp,when,dates,timeVal,note,plot,saveJSON} from './ui.js'
import {clock,perihelion,scattering} from './physics.js'
const val=k=>$('#'+k).value
let report={}
export function science(){
 let planets=major.slice(1)
 $('#body').innerHTML='<div class="pair"><div>'+panel(T('太阳光的旅程','Sunlight travel times'),small(T('从太阳中心发出的信号到达各行星的单程时间，按当前接收历元反推。','Light time from solar centre at the selected reception epoch.'))+planets.map(id=>{let q=observe(id,'sun',S.t);return metric(name(id),fmt(q.dt,3),'s')+'<div style="background:#1c2530;height:4px;border-radius:5px"><div style="height:100%;background:'+B[id].color+';width:'+q.dt/160+'%"></div></div>'}).join('')+rule+small('1 au / c = '+fmt(AU/C,7)+' s · '+when(S.ms)+' UTC'))+panel(T('弱场时钟比较','Weak field clocks'),eq('\\frac{d\\tau}{dt}\\simeq1-\\frac{U}{c^2}-\\frac{v^2}{2c^2}')+pair(field(T('地轨高度 / km','Altitude / km'),num('height',20200,100,1e6)),field(T('日轨半径 / au','Solar orbit / au'),num('rad',.05,.005,10000)))+'<div id="clocks"></div>'+small(T('正值表示相对赤道地面钟走得快。地球系统取共同的日心项，略去潮汐与交叉项。太阳附近和深空钟取日心圆轨道。','Positive means faster than the equatorial clock. Common heliocentric term near Earth. No tides or cross terms. Circular solar orbits elsewhere.')))+panel(T('近日点进动','Apsidal advance'),choose('precess','mercury',planets)+eq('\\Delta\\varpi=\\frac{6\\pi GM_\\odot}{a(1-e^2)c^2}')+'<div id="advance"></div>'+canvas('prePlot',740,240)+small(T('金色为弱场一阶解析累计值，蓝色为牛顿二体基线。未含其他行星的摄动。','Gold is analytical 1PN accumulation. Blue is the Newtonian two body baseline.')) )+'</div><div>'+panel(T('暗物质年调制','Dark matter modulation'),tag(T('理想化晕模型','Idealized halo'))+'<p>'+T('使用 DE440s 的地球日心速度，计算未截断 Maxwell 分布的平均逆速率。改变最小入射速度，观察峰值日期与振幅。','Earth velocity from DE440s enters the mean inverse speed for an untruncated Maxwell distribution. Vary the threshold to explore the peak date.')+'</p>'+pair(field('vₘᵢₙ / km s⁻¹',num('vmin',250,0,750)),field('v₀ / km s⁻¹',num('v0',220,150,350)))+eq('\\eta=\\frac{\\mathrm{erf}[(v_{\\min}+v_E)/v_0]-\\mathrm{erf}[(v_{\\min}-v_E)/v_0]}{2v_E}')+canvas('dm',780,300)+'<div id="dmval"></div>'+small(T('太阳在银河坐标的速度取 [11.1, 232.24, 7.25] km/s。未含逃逸截断、太阳引力聚焦或探测器响应。','Solar Galactic velocity [11.1, 232.24, 7.25] km/s. No truncation, solar focusing or detector response.'))+'<a href="https://arxiv.org/abs/1209.3339" target="_blank">Freese et al. · 1209.3339</a>')+panel(T('飞掠、逃逸与潮汐','Flyby, escape & tides'),field(T('中心天体','Primary'),choose('planet','jupiter',planets))+pair(field('v∞ / km s⁻¹',num('vinf',6,.1,250)),field(T('近拱高度 / km','Periapsis / km'),num('hp',5000,0,1e8)))+field(T('卫星密度 / g cm⁻³','Satellite density / g cm⁻³'),num('density',2,.1,20))+eq('\\delta=2\\arcsin\\frac{1}{1+r_p v_\\infty^2/GM}')+'<div id="enc"></div>'+small(T('二体双曲轨道。速度矢量变化量不等于日心速率增益。洛希极限假设无强度流体卫星。','Hyperbolic two body trajectory. Vector change is not a heliocentric speed gain. Fluid Roche limit.')))+panel(T('对齐事件搜索','Alignment search'),pair(field(T('天体 A','Body A'),choose('A','sun',list.filter(i=>i!=='earth'))),field(T('天体 B','Body B'),choose('B','moon',list.filter(i=>i!=='earth'))))+pair(field(T('开始 UTC','Start UTC'),dates('start',S.ms)),field(T('天数','Days'),num('spanE',60,1,366)))+sel('extremum',[[1,T('最小角距','Closest')],[-1,T('最大角距','Farthest')]],1)+btn('find',T('搜索','Find'),'search','outline')+'<div id="alignment"></div>'+small(T('按地心视线每 3 小时采样，细化局部极值。角距小于两视半径之和才可能发生地心掩食。未搜索地表食带。','Geocentric directions sampled every 3 h. Refines local extrema only. No local eclipse paths.')) )+'</div></div>'+panels()+btn('scienceSave',T('导出实验结果','Export results'),'download','outline')
 compute();find()
}
function erf(x){
 let t=1/(1+.3275911*Math.abs(x))
 return Math.sign(x)*(1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-.284496736)*t+.254829592)*t*Math.exp(-x*x))
}
export function compute(){
 let h=get('height'),a=get('rad'),e=B.earth,r=e.r,ve=2*PI*r/(e.spin*day),p=relative('earth','sun',S.t),base=clock(GM,norm(pos(p)),norm(vel(p))),earth=base+clock(e.mu,r,ve)
 let rate=(x)=>fmt((x-earth)*day*1e6,4),orb=base+clock(e.mu,r+h,sqrt(e.mu/(r+h))),sol=clock(GM,a*AU,sqrt(GM/(a*AU))),deep=clock(GM,100*AU,sqrt(GM/(100*AU)))
 let red=e.mu*(1/r-1/(r+h))/C**2
 $('#clocks').innerHTML=metric(T('地面基准','Ground'),0,'μs/d')+metric(T('地球圆轨道','Geocentric'),rate(orb),'μs/d')+metric(T('日心圆轨道','Solar orbit'),rate(sol),'μs/d')+metric('100 au',rate(deep),'μs/d')+metric(T('地面发射引力红移 z','Ground redshift z'),exp(red))
 let b=B[val('precess')],da=perihelion(b.a,b.e),century=da*36525/b.period
 $('#advance').innerHTML=metric(T('每圈','Per orbit'),fmt(da,7),'″')+metric(T('每世纪','Per century'),fmt(century,5),'″')
 plot('prePlot',[['#ebc08a',[[0,0],[100,century]]],['#7bb6e2',[[0,0],[100,0]]]],['yr','Δϖ / arcsec'])
 let j=B[val('planet')],rp=j.r+get('hp'),v=get('vinf'),delta=scattering(j.mu,rp,v),roche=2.44*j.r*(j.density/get('density'))**(1/3)
 $('#enc').innerHTML=metric(T('偏转角','Deflection'),fmt(delta/D,4),'°')+metric('|Δv|',fmt(2*v*sin(delta/2),4),'km/s')+metric(T('逃逸速度','Escape'),fmt(sqrt(2*j.mu/rp),4),'km/s')+metric(T('潮汐梯度','Tidal gradient'),exp(2*j.mu/rp**3),'s⁻²')+metric(T('流体洛希半径','Roche radius'),fmt(roche),'km')
 let y=new Date(S.ms).getUTCFullYear(),start=Date.UTC(y,0),v0=get('v0'),vmin=get('vmin'),data=[]
 const mat=[[-.05487556,-.87343709,-.48383502],[.49410943,-.44482963,.74698224],[-.86766615,-.19807637,.45598378]]
 for(let d=0;d<(Date.UTC(y+1,0)-start)/86400000;d++){
 let t=jd(start+d*86400000),w=rotX(vel(relative('earth','sun',t)),ob),q=norm(add([11.1,232.24,7.25],mat.map(row=>dot(row,w)))),eta=(erf((vmin+q)/v0)-erf((vmin-q)/v0))/(2*q)
 data.push([d+1,eta*1000])
 }
 plot('dm',[['#74cfdd',data]],['Day / '+y,'η × 10³   s/km'])
 let high=Math.max(...data.map(i=>i[1])),low=Math.min(...data.map(i=>i[1])),peak=when(start+data.findIndex(i=>i[1]===high)*86400000).slice(0,10)
 $('#dmval').innerHTML=metric(T('采样峰值日','Peak day'),peak)+metric(T('相对半振幅','Fractional amplitude'),fmt(100*(high-low)/(high+low),3),'%')
 report={planetary:computePlanet(),time:S.t,h,a,earth,orb,sol,deep,red,precess:b.id,century,flyby:j.id,rp,v,delta,roche,vmin,v0,y,peak,eta_x1000:data}
}
function find(){
 let a=val('A'),b=val('B'),start=jd(timeVal('start')),days=get('spanE'),s=+val('extremum'),R=$('#alignment')
 if(a===b){R.textContent=T('请选择两个不同天体','Select different objects');return}
 function score(t){return s*angle(observe('earth',a,t).u,observe('earth',b,t).u)}
 let arr=[],d=.125
 for(let t=start+d;t<Math.min(start+days,range[1]-1)-d/2;t+=d){
 let f=score(t)
 if(f>score(t-d)||f>score(t+d))continue
 let lo=t-d,hi=t+d
 for(let k=0;k<30;k++){let m=(hi-lo)/3;if(score(lo+m)<score(hi-m))hi-=m;else lo+=m}
 let j=(hi+lo)/2
 arr.push([j,score(j)*s/D,(observe('earth',a,j).diam+observe('earth',b,j).diam)/2])
 if(arr.length===6)break
 }
 report.events={a,b,start,days,s,arr}
 R.innerHTML=arr.length?arr.map(([j,v,r])=>metric(when(utc(j)).slice(0,16),fmt(v,5)+'° '+(v<r?T('视盘相交','Overlap'):''))).join(''):small(T('窗口内未找到局部极值。','No local extremum in range.'))
}
export function scienceAction(a){if(a==='find')find();if(a==='scienceSave')saveJSON('SOLARIS_science',report)}
export function scienceChange(){compute();find()}
