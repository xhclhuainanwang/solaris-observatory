import {state as DE,init as initDE,range} from './ephem/ephem.js'
import {loadSatellites,sample,meta as satMeta} from './ephem/sat.js'
export {range,DE}
export async function init(){await Promise.all([initDE(),loadSatellites()]);return true}
export const D=Math.PI/180,AU=149597870.7,C=299792.458,GM=132712440041.2794,G=6.67430e-20,day=86400,J=2451545
export const {sin,cos,sqrt,atan2,asin,hypot,PI,abs,acos}=Math
export const sub=(a,b)=>a.map((x,i)=>x-b[i]),add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,v)=>a.map(x=>x*v),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),norm=a=>hypot(...a),unit=a=>mul(a,1/(norm(a)||1)),cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a],clamp=(v,l,h)=>Math.min(h,Math.max(l,v)),pos=a=>a.slice(0,3),vel=a=>a.slice(3),angle=(a,b)=>atan2(norm(cross(a,b)),dot(a,b))
const leap='1972-07 1973-01 1974-01 1975-01 1976-01 1977-01 1978-01 1979-01 1980-01 1981-07 1982-07 1983-07 1985-07 1988-01 1990-01 1991-01 1992-07 1993-07 1994-07 1996-01 1997-07 1999-01 2006-01 2009-01 2012-07 2015-07 2017-01'.split(' ').map(x=>Date.parse(x+'-01T00:00Z'))
export function jd(ms){
 let u=ms/86400000+2440587.5,a=(357.53+.9856003*(u-J))*D,y=1970+ms/31556952000,x=y-1900
 let dt=ms>=Date.UTC(1972,0)?42.184+leap.filter(v=>ms>=v).length:y>=1961?33.58+1.05*(y-1961):y>=1941?24.02+.54*(y-1941):y>=1920?21.2+.84493*(y-1920)-.0761*(y-1920)**2+.0020936*(y-1920)**3:y>=1900?-2.79+1.494119*x-.0598939*x*x+.0061966*x**3-.000197*x**4:y>=1860?7.62+.5737*(y-1860)-.251754*(y-1860)**2+.01680668*(y-1860)**3-.0004473624*(y-1860)**4+(y-1860)**5/233174:7.6
 return u+(dt+.001657*sin(a)+.000022*sin(2*a))/day
}
export function utc(t){let m=(t-2440587.5)*86400000;return Math.round(m+(t-jd(m))*86400000)}
export function rotX([x,y,z],a){return [x,y*cos(a)-z*sin(a),z*cos(a)+y*sin(a)]}
function rotZ([x,y,z],a){return [x*cos(a)-y*sin(a),x*sin(a)+y*cos(a),z]}
export const ob=23.439291111*D
export function sky(ra,dec){return rotX([cos(ra*D)*cos(dec*D),sin(ra*D)*cos(dec*D),sin(dec*D)],-ob)}
const poles={sun:[286.13,63.87,84.176],mercury:[281.01,61.415,329.6],venus:[272.76,67.16,160.2],earth:[0,90,190.147],moon:[269.995,66.54,38.32],mars:[317.269,54.432,176.63],jupiter:[268.0566,64.4953,284.95],saturn:[40.589,83.537,38.9],uranus:[257.311,-15.175,203.81],neptune:[299.36,43.46,249.98],pluto:[132.993,-6.163,302.695],ceres:[291.42,66.76,170.65]}
const labels='太阳 水星 金星 地球 火星 木星 土星 天王星 海王星 谷神星 冥王星 阋神星 鸟神星 妊神星 月球 火卫一 火卫二 木卫一 木卫二 木卫三 木卫四 木卫五 土卫一 土卫二 土卫三 土卫四 土卫五 土卫六 土卫七 土卫八 天卫一 天卫二 天卫三 天卫四 天卫五 海卫一 海卫八 海卫二 卡戎 哈雷彗星 贝努 龙宫 灶神星'.split(' ')
const cols='ffab43 b4a496 eabb80 4e90ca ca714d c99d76 dfc393 a1e4e8 4675ce 9b9790 c6ac89 e6dfdc bc7967 dddde0'.split(' ')
const temps=[5772,440,737,288,210,165,134,76,72,167,44,42,36,40,250],tilts=[7.25,.034,177.36,23.44,25.19,3.13,26.73,97.77,28.32,4,122.53]
const atmos=['H · He','Na · O · He','CO₂ · N₂','N₂ · O₂ · Ar','CO₂ · N₂ · Ar','H₂ · He · CH₄','H₂ · He · CH₄','H₂ · He · CH₄','H₂ · He · CH₄','H₂O ?','N₂ · CH₄','N₂ ?','CH₄ ?','—','He · Ne · Ar']
export let B={},list=[],major=[],missions=[]
export function setup(catalog,small,craft=[]){
 B={sun:{name:'Sun',r:695700,mass:GM/G,spin:25.38},...catalog,halley:{name:'Halley',r:5.5,mass:2.2e14,spin:2.2},bennu:{name:'Bennu',r:.245,mass:7.329e10,spin:.179},ryugu:{name:'Ryugu',r:.448,mass:4.5e11,spin:.318},vesta:{name:'Vesta',r:262.7,mass:2.59e20,spin:.2226}}
 list=Object.keys(B);major=list.slice(0,9);missions=craft
 list.forEach((id,i)=>{
  let b=B[id],s=small[id]
  if(s)Object.assign(b,{a:s.a*AU,e:s.e,period:360/s.n,s})
  let [ra,dec,w]=poles[id]||poles[b.parent]||[0,66.56,0],axis=sky(ra,dec)
  if(['uranus','pluto'].includes(id))axis=mul(axis,-1)
  Object.assign(b,{id,zh:labels[i],color:'#'+(cols[i]||({io:'e3bd50',titan:'e9a950',europa:'e6d7b1',enceladus:'ddedff'})[id]||'b4b5b5'),axis,w,temp:temps[i]||({titan:94,europa:102,enceladus:75,triton:38})[id],tilt:tilts[i],atm:atmos[i]||({titan:'N₂ · CH₄',triton:'N₂ · CH₄',europa:'O₂',io:'SO₂'})[id],kind:!i?0:i<=4?1:i<=8?2:i<=13?3:b.parent?4:5})
  b.mu=id==='sun'?GM:G*b.mass;b.g??=b.mu*1000/b.r**2;b.esc??=sqrt(2*b.mu/b.r);b.density??=b.mass/(4*PI/3*b.r**3*1e12)
 })
 for(let m of craft)if(m.samples?.length)B[m.id]={...m,kind:6,r:.004,color:'#e6d2a4'}
}
export function kepler(M,e){
 M=atan2(sin(M),cos(M));let E=e<.8?M:(M<0?-PI:PI)
 for(let i=0;i<32;i++){let d=(E-e*sin(E)-M)/(1-e*cos(E));E-=d;if(abs(d)<1e-13)break}return E
}
export function ellipse(a,e,i,node,w,M,period,pole){
 const E=kepler(M*D,e),v=a*2*PI/(period*day)/(1-e*cos(E)),k=sqrt(1-e*e)
 function tr(x,y){let q=rotZ(rotX(rotZ([x,y,0],w*D),i*D),node*D)
 if(pole){let u=unit(cross(sky(0,90),pole)),v=cross(pole,u);return add(add(mul(u,q[0]),mul(v,q[1])),mul(pole,q[2]))}
 return q}
 return [...tr(a*(cos(E)-e),a*k*sin(E)),...tr(-v*sin(E),v*k*cos(E))]
}
export function approx(id,t,phase){
 let b=B[id],dt=t-J
 if(b.sat){
  let [w,m,i,o,p,ap,np,ra,dec]=b.sat,d=id==='nereid'?t-2458849.5:dt
  let pole=b.frame==='ecliptic'?null:b.frame==='Laplace'?sky(ra,dec):sky(...poles[b.parent])
  if(ap)w+=360*d/(365.25*ap)
  if(np)o-=360*d/(365.25*np)
  return ellipse(b.a,b.e,i,o,w,phase??m+360*d/p,p,pole)
 }
 if(b.s){let s=b.s;return ellipse(b.a,b.e,s.i,s.om,s.w,phase??s.ma+s.n*(t-s.epoch),b.period)}
 if(b.elements){let [a,e,i,L,w,n]=b.elements.map((v,k)=>v+b.rates[k]*dt/36525);return ellipse(a*AU,e,i,n,w-n,phase??L-w,b.period)}
 return [0,0,0,0,0,0]
}
export function hermite(rows,t){
 if(!rows?.length||t<rows[0][0]||t>rows.at(-1)[0])return null
 let lo=0,hi=rows.length-1
 while(hi-lo>1){let mid=(lo+hi)>>1;if(rows[mid][0]<=t)lo=mid;else hi=mid}
 let a=rows[lo],b=rows[hi],h=(b[0]-a[0])*day,u=(t-a[0])*day/h,x=[]
 for(let k=1;k<4;k++){let A=3*(b[k]-a[k])-h*(2*a[k+3]+b[k+3]),F=2*(a[k]-b[k])+h*(a[k+3]+b[k+3])
 x[k-1]=a[k]+u*(h*a[k+3]+u*(A+u*F));x[k+2]=a[k+3]+u*(2*A+3*u*F)/h}
 return x
}
export function state(id,t){
 const high=sample(id,t)
 if(high){
  const origin=DE(satMeta.data[id].host,t)
  return origin&&add(origin,high)
 }
 const a=DE(id,t);if(a)return a
 const b=B[id];if(!b||t<range[0]||t>range[1])return null
 const s=b.samples?hermite(b.samples,t):approx(id,t)
 return s&&add(s,b.parent?state(b.parent,t):DE('sun',t))
}
export function relative(id,to,t){let a=state(id,t),b=state(to,t);return a&&b?sub(a,b):null}
export function bodyFrame(id,t){
 let b=B[id],n=b.axis,x=unit(cross(sky(0,90),n)),a=D*(b.w+360*((t-J)/b.spin%1))
 if(id==='earth'){x=[1,0,0];a=(280.46061837+360.98564736629*((utc(t)/86400000+2440587.5)-J))*D}
 if(b.parent){let r=relative(id,b.parent,t);n=unit(cross(pos(r),vel(r)));x=unit(mul(pos(r),-1));a=0}
 let y=cross(n,x)
 return [add(mul(x,cos(a)),mul(y,sin(a))),add(mul(x,-sin(a)),mul(y,cos(a))),n]
}
export function observer(id,t,lat,lon,h=0){
 let s=state(id,t);if(lat==null)return {s}
 let b=B[id],[x,y,n]=bodyFrame(id,t),east=add(mul(x,-sin(lon*D)),mul(y,cos(lon*D))),up=add(mul(cross(east,n),cos(lat*D)),mul(n,sin(lat*D))),dr=mul(up,b.r+h),dv=mul(cross(n,dr),2*PI/(day*b.spin))
 return {s:add(s,[...dr,...dv]),up,east,north:cross(up,east)}
}
export function observe(from,id,t,delayed=true,lat=null,lon=0,h=0){
 let {s,up,east,north}=observer(from,t,lat,lon,h),a=state(id,t),geo=sub(a,s),dt=0
 for(let k=0;k<6;k++){dt=norm(pos(sub(a,s)))/C;a=state(id,t-dt/day);if(!a)return null}
 let q=delayed?sub(a,s):geo,u=unit(pos(q)),eq=rotX(u,ob),r=norm(pos(q)),vr=dot(u,vel(q)),sun=pos(state('sun',t)),p=sub(pos(s),sun),z=sub(pos(a),sun),sum=norm(p)+norm(z)
 let impact=norm(cross(p,unit(sub(z,p)))),occ=id!=='sun'&&from!=='sun'&&dot(p,sub(z,p))<0&&dot(z,sub(p,z))<0&&impact<B.sun.r
 let sh=occ||from==='sun'||id==='sun'?null:2*GM/C**3*Math.log((sum+C*dt)/(sum-C*dt))
 let back=dt
 for(let k=0;k<4;k++){let o=observer(from,t-(dt+back)/day,lat,lon,h);back=norm(pos(sub(a,o.s)))/C}
 return {u,q,r,vr,dt,round:dt+back,sh,occ,geo,lag:angle(pos(geo),pos(sub(a,s)))/D*3600,ra:(atan2(eq[1],eq[0])/D+360)%360,dec:asin(eq[2])/D,alt:up?asin(clamp(dot(u,up),-1,1))/D:null,az:up?(atan2(dot(u,east),dot(u,north))/D+360)%360:null,diam:2*asin(B[id].r/r)/D}
}
