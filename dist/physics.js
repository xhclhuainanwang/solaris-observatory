import {AU,GM,G,D,day,C,PI,pos,vel,sub,add,mul,dot,cross,norm,unit,clamp,angle,sin,cos,sqrt} from './astro.js'
export const MU=GM*day**2/AU**3,c=C*day/AU
// au, day, GM_sun. Perturbations for a test mass about primary 0, pole z.
export function forces(b,opt={}){
 let a=b.map(()=>[0,0,0]),limit=Infinity,collision=null,U=0
 for(let i=0;i<b.length;i++)for(let j=i+1;j<b.length;j++){
  let p=b[i],q=b[j],r=sub(q.x,p.x),v=sub(q.v,p.v),d=norm(r),mu=MU*(p.m+q.m)
  if(d<=p.r+q.r||d<1e-14){collision=[i,j];continue}
  limit=Math.min(limit,.025*sqrt(d**3/mu),.06*d/(norm(v)||1e-30))
  let f=MU/(d*d*d)
  U-=MU*p.m*q.m/d
  for(let k=0;k<3;k++){a[i][k]+=f*q.m*r[k];a[j][k]-=f*p.m*r[k]}
  if(!i&&opt.gr){let u=MU*p.m;a[j]=add(a[j],mul(add(mul(r,4*u/d-dot(v,v)),mul(v,4*dot(r,v))),u/(c*c*d**3)))}
  if(!i&&opt.j2){let z=5*(r[2]/d)**2;a[j]=add(a[j],mul(r.map((x,k)=>x*(z-(k===2?3:1))),1.5*opt.j2*p.r**2*f*p.m/d**2))}
 }
 return {a,limit,collision,U}
}
export function diag(b,f=forces(b)){
 let K=0,L=[0,0,0],P=[0,0,0]
 for(let p of b){K+=.5*p.m*dot(p.v,p.v);L=add(L,mul(cross(p.x,p.v),p.m));P=add(P,mul(p.v,p.m))}
 return {E:K+f.U,K,U:f.U,L,P}
}
export function step(b,h,f,opt={}){
 for(let i=0;i<b.length;i++){let p=b[i];p.v=add(p.v,mul(f.a[i],.5*h));p.x=add(p.x,mul(p.v,h))}
 let next=forces(b,opt)
 for(let i=0;i<b.length;i++)b[i].v=add(b[i].v,mul(next.a[i],.5*h))
 return opt.gr?forces(b,opt):next
}
export function integrate(input,span,dt,opt={},cap=150000){
 let b=structuredClone(input),f=forces(b,opt),d0=diag(b,f),t=0,steps=0,error=0,section=[],frames=[],stop='',d=d0
 function store(){frames.push({t,x:b.map(p=>p.x),v:b.map(p=>p.v),a:f.a,d})}
 store()
 while(t<span-1e-11){
  if(f.collision){stop='contact';break}
  let h=Math.min(dt,span-t,opt.fixed?Infinity:f.limit)
  if(!(h>1e-12)||!isFinite(d.E)){stop='limit';break}
  if(steps++>=cap){stop='budget';break}
  let p=b.at(-1),prev=sub(p.x,b[0].x),vx=p.v[0]-b[0].v[0]
  f=step(b,h,f,opt);t+=h
  if(f.collision){stop='contact';break}
  let now=sub(p.x,b[0].x)
  if(prev[1]<0&&now[1]>=0){let u=-prev[1]/(now[1]-prev[1]);section.push([prev[0]+(now[0]-prev[0])*u,vx+(p.v[0]-b[0].v[0]-vx)*u])}
  d=diag(b,f);error=Math.max(error,Math.abs(d.E-d0.E)/(Math.abs(d0.E)||1))
  if(t>=span*frames.length/(opt.points||600))store()
 }
 if(frames.at(-1).t!==t)store()
 return {b,frames,error,stop,steps,section,d0,d,t,collision:f.collision}
}
export function compare(input,span,dt,opt){
 let b=structuredClone(input),eps=1e-8,cl=structuredClone(input)
 cl.at(-1).x[0]+=eps
 let f=forces(b,opt),g=forces(cl,opt),sum=0,t=0,part=0
 for(let i=0;i<60000&&t<span;i++){
 if(f.collision||g.collision)break
 let h=Math.min(f.limit,g.limit,dt,span-t)
 if(h<1e-12)break
 f=step(b,h,f,opt);g=step(cl,h,g,opt);t+=h
 if(i%50===49||t>=span){
 let diff=cl.map((p,k)=>[...sub(p.x,b[k].x),...mul(sub(p.v,b[k].v),1/sqrt(MU))])
 let d=hyp(diff)
 if(!d)break
 sum+=Math.log(d/eps);part=t
 cl=b.map((p,k)=>({...p,x:add(p.x,mul(pos(diff[k]),eps/d)),v:add(p.v,mul(vel(diff[k]),eps*sqrt(MU)/d))}))
 g=forces(cl,opt)
 }}
 return [sum/part,part]
}
const hyp=diff=>Math.hypot(...diff.flat())
export function hohmann(r1,r2,mu=GM){
 let a=(r1+r2)/2,v1=sqrt(mu/r1),v2=sqrt(mu/r2),d1=sqrt(mu*(2/r1-1/a))-v1,d2=v2-sqrt(mu*(2/r2-1/a))
 return {d1,d2,dv:Math.abs(d1)+Math.abs(d2),dt:PI*sqrt(a**3/mu),a}
}
function stump(z){if(Math.abs(z)<1e-5)return [.5-z/24+z*z/720,1/6-z/120+z*z/5040]
 let x=sqrt(Math.abs(z));return z>0?[(1-cos(x))/z,(x-sin(x))/x**3]:[(Math.cosh(x)-1)/-z,(Math.sinh(x)-x)/x**3]}
export function lambert(r,s,dt,long=false,mu=GM){
 let R=norm(r),S=norm(s),cosine=dot(r,s)/R/S,A=(long?-1:1)*sqrt(R*S*(1+cosine))
 if(Math.abs(cosine)>.999999999||!(dt>0))return null
 function calc(z){let [c,k]=stump(z),y=R+S+A*(z*k-1)/sqrt(c)
 if(y<0)return [-dt,0]
 return [((y/c)**1.5*k+A*sqrt(y))/sqrt(mu)-dt,y]}
 let lo=-4,hi=4*PI**2-1e-4
 while(calc(lo)[0]>0&&lo>-1024)lo*=2
 if(calc(lo)[0]>0||calc(hi)[0]<0)return null
 for(let i=0;i<85;i++){let mid=(lo+hi)/2;if(calc(mid)[0]<0)lo=mid;else hi=mid}
 let [err,y]=calc((lo+hi)/2),f=1-y/R,g=A*sqrt(y/mu),dg=1-y/S
 if(!Number.isFinite(err)||Math.abs(err)>.02||!g)return null
 return {v1:mul(sub(s,mul(r,f)),1/g),v2:mul(sub(mul(s,dg),r),1/g),err}
}
export function conic(r,v,T,n=360,mu=GM){
 // Independent RK4 check of the Lambert boundary values. Use km and seconds.
 const accel=x=>mul(x,-mu/norm(x)**3),pts=[r],h=T/n/24
 const mix=(a,b,c,d)=>mul(add(add(a,d),mul(add(b,c),2)),h/6)
 for(let i=1;i<=24*n;i++){
  const a=accel(r),v2=add(v,mul(a,h/2)),a2=accel(add(r,mul(v,h/2)))
  const v3=add(v,mul(a2,h/2)),a3=accel(add(r,mul(v2,h/2)))
  const v4=add(v,mul(a3,h)),a4=accel(add(r,mul(v3,h)))
  r=add(r,mix(v,v2,v3,v4));v=add(v,mix(a,a2,a3,a4))
  if(i%24===0)pts.push(r)
 }
 return pts
}
export const perihelion=(a,e,mu=GM)=>6*PI*mu/(a*(1-e*e)*C*C)/D*3600
export const clock=(mu,r,v)=>-(mu/r+v*v/2)/C**2
export const scattering=(mu,r,v)=>2*Math.asin(1/(1+r*v*v/mu))
export function elements(primary,a,e,inc,m){
 let r=a*(1-e),v=sqrt(MU*(primary.m+m)*(1+e)/r)
 return {x:add(primary.x,[r,0,0]),v:add(primary.v,[0,v*cos(inc*D),v*sin(inc*D)])}
}

// SI. Idealized subsolar pressure balance, synchronous eccentric tide and thermal escape.
export const balance=(B,n,v)=>{let P=n*1e6*1.67262192595e-27*(v*1000)**2;return {P,r:(B*1e-6/(2*4e-7*PI*P)**.5)**(1/3)}}
export const tides=(period,R,e,kQ)=>10.5*(2*PI/(period*day))**5*(1000*R)**5*e**2*kQ/6.67430e-11
export function jeans(mu,r,T,A,N){
 let v=sqrt(2*1.380649e-23*T/(A*1.66053906892e-27)),lambda=mu*2e6/r/v**2
 return {lambda,flux:N*v*(1+lambda)*Math.exp(-lambda)/(2*sqrt(PI))}
}
