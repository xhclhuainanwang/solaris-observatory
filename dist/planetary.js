import {B,PI,cos,sin,clamp} from './astro.js'
import {balance,tides,jeans} from './physics.js'
import {T,$,field,choose,num,get,panel,pair,metric,exp,fmt,small,eq,canvas} from './ui.js'
export function panels(){
 return pair(panel(T('太阳风与磁层','Solar wind and magnetosphere'),
 eq('P_{\\rm sw}=m_p n v^2=\\frac{B_0^2}{2\\mu_0}\\left(\\frac{R}{r}\\right)^6')+
 pair(field(T('理想偶极','Dipole'),choose('magbody','earth',['earth','jupiter'])),field(T('赤道磁场 / μT','Equatorial field / μT'),num('mag0',31,.01,10000)))+
 pair(field(T('质子密度 / cm⁻³','Density / cm⁻³'),num('wind',5,.0001,1e6)),field(T('风速 / km s⁻¹','Speed / km s⁻¹'),num('windv',400,1,4000)))+
 canvas('magview',900,410)+'<div id="mag"></div>'+small(T('金线为偶极磁力线，左侧为日向。蓝线示意磁层顶，橙色示意辐射带。仅计算日下点压力平衡。忽略电流、磁重联、内部等离子体及太阳风磁压。','Gold dipole field, Sun to left. Magnetopause and radiation belts are schematic. Only the pressure balance at the nose is solved. No currents or reconnection.'))),
 panel(T('同步卫星的潮汐加热','Synchronous tidal heating'),
 pair(field(T('卫星','Moon'),choose('tidalMoon','io',['io','europa','enceladus','titan','moon'])),field('k₂ / Q',num('love',.01,0,1)))+eq('\\dot E=\\frac{21 n^5 R^5}{2G}\\frac{k_2}{Q}e^2')+'<div id="heat"></div>'+small(T('取星表偏心率及平均运动。耗散参数是用户假设，忽略倾角、天平动和热输运。','Uses mean motion and catalogue eccentricity. Dissipation is assumed. No obliquity, libration or heat transport.')))+
 panel(T('大气热逃逸','Jeans escape'),
 pair(field(T('天体','Body'),choose('exo','earth',['earth','mars','venus','titan','pluto'])),field(T('外逸层底高度 / km','Exobase height / km'),num('exoH',500,0,1e5)))+
 pair(field(T('粒子质量 / u','Mass / u'),num('exoM',1,.01,300)),field(T('温度 / K','Temperature / K'),num('exoT',1000,1,1e5)))+
 field(T('组分数密度 / m⁻³','Species number density / m⁻³'),num('exoN',1e10,0,1e30))+'<div id="escape"></div>'+small(T('Maxwell 分布的向外逃逸通量。输入均为假设值，强流体外流时不适用。','Outward flux from a Maxwellian. Inputs are hypothetical. Invalid in hydrodynamic outflow.'))))
}
let last
export function computePlanet(){
 let id=$('#magbody').value
 if(last!==id){$('#mag0').value=id==='earth'?31:430;$('#wind').value=id==='earth'?5:.18;last=id}
 let b=B[id],B0=get('mag0'),n=get('wind'),speed=get('windv'),{P,r}=balance(B0,n,speed)
 let out=r>1?metric(T('日下点距离','Subsolar distance'),fmt(r,3),'R')+metric(T('参考面以上','Altitude'),fmt((r-1)*b.r,0),'km'):small(T('解在参考面内，模型失效。','Inside reference level, model invalid.'))
 $('#mag').innerHTML=metric(T('动压','Ram pressure'),fmt(P*1e9,5),'nPa')+out
 let g=$('#magview').getContext('2d'),u=Math.min(65,230/r),R=u*r
 g.save();g.fillStyle='#03070d';g.fillRect(0,0,900,410);g.translate(428,205)
 const line=(x,y,X,Y,c)=>{g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.strokeStyle=c;g.stroke()}
 const edge=y=>-R+.55*y*y/R
 g.lineWidth=2
 for(let y=-180;y<=180;y+=30){
 let p=Math.min(360,edge(y)-12)
 for(let x=-390;x<p-12;x+=48){line(x,y,x+30,y,'#689bb5');line(x+24,y-4,x+30,y,'#689bb5');line(x+24,y+4,x+30,y,'#689bb5')}
 }
 g.beginPath()
 for(let y=-210;y<=210;y++)g.lineTo(edge(y),y)
 g.strokeStyle='#8ddfff';g.lineWidth=3;g.stroke();g.lineTo(480,210);g.lineTo(480,-210);g.clip()
 if(r>1){
 for(let a=1.5;a<Math.max(15,r*6);a*=1.34)for(let sign of [-1,1]){
 g.beginPath()
 for(let i=0;i<=180;i++){let t=PI*i/180,z=a*u*sin(t)**2;g.lineTo(sign*z*sin(t),z*cos(t))}
 g.strokeStyle='#e4c599a6';g.lineWidth=1.5;g.stroke()
 }
 for(let sign of [-1,1])for(let m of [1.8,4]){
 g.fillStyle='#e2723945';g.beginPath();g.ellipse(sign*m*u,0,u*.44,m*u*.38,0,0,PI*2);g.fill()
 }}
 g.restore();g.fillStyle=b.color;g.beginPath();g.arc(428,205,Math.max(.5,u),0,2*PI);g.fill()
 let m=B[$('#tidalMoon').value],kQ=get('love'),W=tides(m.period,m.r,m.e,kQ)
 $('#heat').innerHTML=metric('e',fmt(m.e,6))+metric(T('耗散功率','Power'),exp(W),'W')+metric(T('平均热流','Mean flux'),exp(W/(4*PI*(1000*m.r)**2)),'W m⁻²')
 let planet=B[$('#exo').value],h=get('exoH'),T0=get('exoT'),mass=get('exoM'),N=get('exoN'),{lambda,flux}=jeans(planet.mu,planet.r+h,T0,mass,N)
 $('#escape').innerHTML=metric('λ',fmt(lambda,4))+metric('Φ',lambda<3?T('接近流体逃逸，停算','Outflow regime'):flux===0?T('低于数值范围','Underflow'):exp(flux),lambda<3?'':'m⁻² s⁻¹')
 return {dipole:{id,B_uT:B0,n_cm3:n,speed_kms:speed,P_Pa:P,subsolar_R:r>1?r:null},tides:{moon:m.id,kQ,W},escape:{id:planet.id,h_km:h,T_K:T0,mass_u:mass,N_m3:N,lambda,flux_m2_s:lambda<3?null:flux}}
}
