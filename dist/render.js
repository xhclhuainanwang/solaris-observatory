import {B,relative,bodyFrame,unit,pos,sub,add,dot,cross,mul,sky,clamp,D,PI,sin,cos,sqrt,asin,atan2,day,AU} from './astro.js'
import {Vector3,PerspectiveCamera} from './lib/three.module.min.js'
export const maps={},pending={},errors=[]
let decoder,broken=false
const requests=new Map()
function decode(m,done){
 if(!decoder&&!broken&&typeof OffscreenCanvas!=='undefined'&&typeof Worker!=='undefined'){
  try{
   decoder=new Worker(new URL('./decode.js',import.meta.url))
   decoder.onmessage=({data})=>{let cb=requests.get(data.key);requests.delete(data.key);cb?.(data.d?data:null)}
   decoder.onerror=()=>{broken=true;decoder.terminate();decoder=null;for(let cb of requests.values())cb(null);requests.clear()}
  }catch{broken=true}
 }
 if(!decoder)return done(null)
 requests.set(m.key,done);decoder.postMessage(m)
}
export function getMap(id,ext='jpg',mini=false){
 const key=mini?'mini_'+id:id
 if(pending[key])return pending[key]
 return pending[key]=new Promise(resolve=>{
 const url=new URL('./maps/'+id+'.'+ext,import.meta.url).href
 decode({key,url,mini},result=>{
 if(result){maps[key]=result;resolve(result);return}
 let img=new Image
 img.onload=()=>{let c=document.createElement('canvas');c.width=mini?160:img.width;c.height=mini?80:img.height;let g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0,c.width,c.height);maps[key]={w:c.width,h:c.height,d:g.getImageData(0,0,c.width,c.height).data};resolve(maps[key])}
 img.onerror=()=>{errors.push(key);resolve(null)};img.src=url
 })
 })
}
export function previewMap(id){
 if(!maps[id]&&covered.includes(id))getMap(id,'jpg',true)
 if(id==='saturn')getMap('ring','png')
}
const covered='sun mercury venus earth mars jupiter saturn uranus neptune moon pluto ariel callisto deimos dione enceladus europa ganymede iapetus io mimas miranda oberon phobos rhea tethys titania triton umbriel titan charon bennu'.split(' ')
const ready=new Map()
export function loadBody(id){
 if(ready.has(id))return ready.get(id)
 if(covered.includes(id))getMap(id)
 if(id==='earth'){getMap('night');getMap('clouds')}
 if(id==='saturn')getMap('ring','png')
 if(id==='venus')getMap('venus_surface')
 if(['moon','mars'].includes(id))getMap(id+'_dem','png')
 const loaded=Promise.all([id,...(id==='earth'?['night','clouds']:id==='saturn'?['ring']:id==='venus'?['venus_surface']:[id+'_dem'])].map(key=>pending[key]))
 ready.set(id,loaded);return loaded
}
export const surfaceType=id=>!covered.includes(id)?2:covered.indexOf(id)>=9?1:0
export const route='sun mercury venus earth moon mars ceres jupiter io europa saturn titan uranus neptune pluto outer'.split(' ')
export function camera(id,t,yaw=.9,el=.25,roll=.28,forced){
 let [prime,side,n]=bodyFrame(id,t),sun=id==='sun'?[1,0,0]:unit(pos(relative('sun',id,t)))
 let a=unit(sub(sun,mul(n,dot(n,sun)))),b=cross(n,a)
 let k=add(mul(add(mul(a,cos(yaw)),mul(b,sin(yaw))),cos(el)),mul(n,sin(el)))
 let r=unit(cross(n,k)),u=cross(k,r),x=add(mul(r,cos(roll)),mul(u,-sin(roll))),y=add(mul(r,sin(roll)),mul(u,cos(roll)))
 if(forced){[x,y,k]=forced}
 let project=v=>[dot(v,x),dot(v,y),dot(v,k)]
 return {x,y,k,project,light:project(sun),axis:project(n),prime:project(prime),side:project(side)}
}
export const layers=id=>id==='sun'?[.25,.71,.98]:id==='earth'?[.192,.546,.99]:['europa','titan'].includes(id)?[.39,.9,.985]:id==='enceladus'?[.75,.9,.985]:B[id].kind===2?[.24,.58,.92]:id==='moon'?[.2,.94,.98]:[.43,.84,.96]
export function glow(g,x,y,r,color,power=.5){
 let a=g.createRadialGradient(x,y,0,x,y,r)
 for(let [u,v] of [[0,1],[.18,.52],[.42,.17],[.7,.05],[1,0]])a.addColorStop(u,'rgba('+color+','+power*v+')')
 g.fillStyle=a;g.fillRect(x-r,y-r,r*2,r*2)
}
export const rim={earth:[44,136,255],venus:[250,189,92],jupiter:[220,200,173],saturn:[250,208,139],mars:[237,143,108],neptune:[77,137,253],titan:[255,172,62],uranus:[115,212,255],pluto:[92,164,255]}
// Body-centred parallel ray intersections with an oblate spheroid and ring plane.
// Synthetic cloud advection, indexed by latitude to avoid per-fragment trigonometry.
const wind=new Float32Array(512)
let windEpoch
function weather(time){
 if(windEpoch===time)return
 windEpoch=time
 const drift=(time*3.1e-7)%1,phase=(time/98000)%(2*PI)
 for(let i=0;i<512;i++){
  const a=(i/511-.5)*PI
  wind[i]=drift+.024*sin(phase+4*a)*cos(a)+.009*sin(6*a-phase*2)
 }
}
export function pixels(buf,w,h,id,cam,R,cx,cy,opt={}){
 const {light:[lx,ly,lz],axis:[nx,ny,nz],prime:[ax,ay,az],side:[bx,by,bz]}=cam
 const sat=id==='saturn',ice=id==='uranus'||id==='neptune',earth=id==='earth',solar=id==='sun',cut=opt.cut,film=opt.style!==0
 let tex=maps[opt.radar&&id==='venus'?'venus_surface':id]||maps['mini_'+id],td=tex?.d,tw=tex?.w,th=tex?.h,night=maps.night,cloud=maps.clouds,ring=maps.ring,air=rim[id],base=parseInt(B[id].color.slice(1),16),L=layers(id)
 const rings=(sat||ice)&&opt.rings!==false,inv=1/R,flat=sat?.902:id==='jupiter'?.936:ice?.98:1
 const ell=1/flat**2-1,aa=1+ell*nz*nz,lit=nx*lx+ny*ly+nz*lz
 const amb=opt.style===0?.013:opt.style===2?.28:.068
 const palette=(['europa','enceladus','titan'].includes(id)?[[251,188,110],[163,118,81],[21,102,159],[182,222,243]]:B[id].kind===2?[[252,211,153],[88,123,163],[174,193,201],[230,194,136]]:[[255,224,126],[255,148,32],[198,68,24],[114,67,54]])
 const degrees=1/PI,extra=opt.time||0,lightScale=opt.eclipse===2?.045:opt.eclipse===1?.52:1
 const lights=earth&&opt.aurora&&!cut,phase=(extra/3100)%(2*PI)
 if(earth&&opt.clouds!==false)weather(extra)
 // Conservative row bounds for the projected globe, haze and the inclined outer ring.
 const edge=air||solar?1.6:1, A=nz*nz+nx*nx
 const ringVisible=rings&&Math.abs(nz)>.0002
 buf.fill(0)
 for(let j=0;j<h;j++){
 let y=(cy-j-.5)*inv
 let span=sqrt(Math.max(0,edge-y*y)),left=-span,right=span
 if(ringVisible&&y*y<2.35*2.35*A){
  const mid=-nx*ny*y/A,half=Math.abs(nz)*sqrt(2.35*2.35*A-y*y)/A
  left=Math.min(left,mid-half);right=Math.max(right,mid+half)
 }
 const start=Math.max(0,Math.floor(cx+left*R)),end=Math.min(w,Math.ceil(cx+right*R))
 for(let i=start,idx=4*(j*w+start);i<end;i++,idx+=4){
  let x=(i+.5-cx)*inv,s=x*x+y*y,t0=nx*x+ny*y,bb=ell*nz*t0,disc=bb*bb-aa*(s-1+ell*t0*t0)
  let red=0,green=0,blue=0,alpha=0,z=-9
  if(disc>=0){
   z=(sqrt(disc)-bb)/aa
   let dp=t0+nz*z,tx=x+ell*dp*nx,ty=y+ell*dp*ny,tz=z+ell*dp*nz
   let nd=(tx*lx+ty*ly+tz*lz)/sqrt(tx*tx+ty*ty+tz*tz),daylight=Math.max(nd,0)
   let u=.5+atan2(x*bx+y*by+z*bz,x*ax+y*ay+z*az)*.5*degrees,v=clamp(.5-asin(clamp(dp/flat,-1,1))*degrees,0,.999999)
   let f=amb+(1-amb)*sqrt(daylight)*1.16
   if(td){
    let p=(((v*th|0)*tw)+(u*tw|0)%tw)*4
    red=td[p];green=td[p+1];blue=td[p+2]
    if(red+green+blue<12&&!earth){red=63;green=61;blue=60}
   }else{
    let a=12*sin(134*u+sin(v*100))*sin(96*v+sin(145*u))+6*sin(624*u)*cos(v*458)+7*sin(1242*v+sin(u*985))
    red=(base>>16)+a;green=((base>>8)&255)+a;blue=(base&255)+a
   }
   if(id==='titan'&&!opt.radar){red=red*.45+154;green=green*.33+100;blue=blue*.2+25}
   if(solar){f=1.24*(.62+.38*z);green=green*.84+14;blue*=.72}
   if(earth){
    let a=0
    if(cloud&&opt.clouds!==false){
     const p=4*((v*cloud.h|0)*cloud.w+((u+2+wind[v*511|0])%1*cloud.w|0))
     a=cloud.d[p]/290
     red+=(255-red)*a;green+=(255-green)*a;blue+=(255-blue)*a
    }
    if(night){
     const q=4*((v*night.h|0)*night.w+(u*night.w|0)%night.w),m=clamp(-nd*6,0,1)*.94*(1-.6*a)
     red=red*f+night.d[q]*m;green=green*f+night.d[q+1]*m;blue=blue*f+night.d[q+2]*m;f=1
    }
    if(lights&&nd<.04&&(v<.22||v>.78)){
     const t=2*PI*u
     const offset=Math.min(v,1-v)-.113-.046*cos(t+(v<.5?1.7:-1.44))-.006*sin(5*t+phase)-.003*sin(13*t-2*phase)
     const band=offset/.008
     if(Math.abs(band)<5){
      const k=clamp((.04-nd)*4,0,1)*(.64+.18*sin(33*t+phase*3)+.15*sin(73*t-phase))
      const greenArc=k*Math.exp(-band*band),redArc=k*Math.exp(-.39*(band+1.5)**2)
      red+=17*greenArc+97*redArc;green+=215*greenArc+11*redArc;blue+=136*greenArc+49*redArc
     }
    }
   }
   if(sat){
    f*=.88+.025*sin(v*734)+.008*sin(v*3210)
    if(dp*lit<0&&ring&&nd>0){
      let l=-dp/lit,xs=x+lx*l,ys=y+ly*l,zs=z+lz*l,rs=sqrt(xs*xs+ys*ys+zs*zs)
      if(rs>1.10&&rs<2.35)f*=1-.91*ring.d[4*((rs-1.10)*.8*ring.w|0)+3]/255
    }
   }
   f*=lightScale;red*=f;green*=f;blue*=f
   if(film&&!solar){let k=clamp(-nd*6,0,1);red+=2*k;green+=5*k;blue+=10*k}
   if(air){// Approximate slant path, phase and twilight. Display coefficients only.
    let m=Math.min(1,Math.max(0,tz)),sunlit=clamp((nd+.13)*4,0,1)
    let a=(.06+.94*sunlit)*(.35+.65*sqrt(daylight))*(.045+.99*(1-m)**4)*(.78+.22*lz*lz)*(film?1:.58)
    let dusk=earth?Math.max(0,1-Math.abs(nd+.015)*9)*(.32+.68*(1-m)**2):0
    red+=air[0]*a+97*dusk;green+=air[1]*a+36*dusk;blue+=air[2]*a+6*dusk}
   if(opt.style===2&&(u*24%1<4*inv||v*12%1<2*inv)){red+=32;green+=52;blue+=55}
   if(cut&&x>-.08&&y>-.18){
    let rho=sqrt(s),level=rho<L[0]?0:rho<L[1]?1:rho<L[2]?2:3
    let h0=level?L[level-1]:0,h1=L[level]||1
    let k=(rho-h0)/(h1-h0),shade=(1.13-.37*k+.077*sin(rho*412+sin(atan2(x,y)*40))+.055*cos(x*270)*sin(y*378))*(1-.5*Math.exp(-Math.abs(k)*24))
    red=palette[level][0]*shade;green=palette[level][1]*shade;blue=palette[level][2]*shade
    if(k>.98){red+=60;green+=56;blue+=45}z=0
   }
   alpha=255*clamp(disc*R*.65,0,1)
  }else if((air||solar)&&disc>-.6){
   let m=clamp((x*lx+y*ly+.22)*1.4,.03,1)
   if(solar){let a=atan2(y,x);red=255;green=123;blue=28;alpha=197*Math.exp(disc*(20+5*sin(127*a+extra)+8*sin(357*a)))}
   else{red=air[0];green=air[1];blue=air[2];alpha=m*(film?173:97)*Math.exp(disc*(earth?43:id==='titan'?24:id==='mars'?99:69))}
  }
  if(ringVisible){
   let zr=-t0/nz,rr2=s+zr*zr
   if(zr>z&&rr2<2.35**2&&rr2>1.10**2){
    let rr=sqrt(rr2)
    let a=0,rr0=0,gg0=0,bb0=0
    if(sat&&ring){
     let p=4*((rr-1.1)*.8*ring.w|0),d=ring.d
     a=Math.min(.988,d[p+3]/244)
     let f=(1.15+.68*sqrt(Math.abs(lit)))*(nz*lit<0?.51:1)*(.98+.035*sin(1243*rr))
     let proj=x*lx+y*ly+zr*lz
     if(proj<0)f*=.09+.91*clamp((s+zr*zr-proj*proj-.98)*24,0,1)
     rr0=(d[p]+21)*f;gg0=(d[p+1]+18)*f;bb0=(d[p+2]+12)*f
    }else if(ice&&Math.abs(sin(rr*116))<.115&&rr>1.57&&rr<2.05){a=.34;rr0=157;gg0=178;bb0=190}
    if(a>0){let k=(1-a)*alpha/255,c=1/(a+k)
     red=(rr0*a+red*k)*c;green=(gg0*a+green*k)*c;blue=(bb0*a+blue*k)*c;alpha=255*(a+k)}
   }
  }
  buf[idx]=red;buf[idx+1]=green;buf[idx+2]=blue;buf[idx+3]=alpha
 }}
}
// Keep small map sprites from repeatedly resizing the close-up raster surface.
const surfaces=new Map()
function surface(w,h){
 const key=w*512+h
 let c=surfaces.get(key)
 if(c)return c
 if(surfaces.size>=48)surfaces.delete(surfaces.keys().next().value)
 c=document.createElement('canvas');surfaces.set(key,c);return c
}
export function globe(g,scratch,id,cam,x,y,r,opt={}){
 if(r<.6)return
 const ring=['saturn','uranus','neptune'].includes(id)&&opt.rings!==false
 let [a,b,c]=cam.axis
 let X=r*Math.max(1.14,ring?2.37*sqrt(1-a*a):0),Y=r*Math.max(1.14,ring?2.37*sqrt(1-b*b):0)
 const l=Math.max(0,Math.floor(x-X)),top=Math.max(0,Math.floor(y-Y)),w=Math.min(g.canvas.width,Math.ceil(x+X))-l,h=Math.min(g.canvas.height,Math.ceil(y+Y))-top
 if(w<=0||h<=0)return
 let scale=Math.min(opt.res||1,opt.budget?Math.sqrt(opt.budget/(w*h)):1),W=Math.ceil(w*scale),H=Math.ceil(h*scale)
 if(id==='sun'&&!opt.mini){glow(g,x,y,4*r,'255,112,24',.9);glow(g,x,y,2*r,'255,141,35',1)}
 if(W<=192&&H<=192&&(opt.mini||opt.crop))scratch=surface(W,H)
 if(scratch.width!==W||scratch.height!==H){scratch.width=W;scratch.height=H}
 let ctx=scratch.getContext('2d'),img=scratch.frame
 if(!img||img.width!==W||img.height!==H)img=scratch.frame=ctx.createImageData(W,H)
 pixels(img.data,W,H,id,cam,r*scale,(x-l)*scale,(y-top)*scale,opt)
 ctx.putImageData(img,0,0);g.drawImage(scratch,l,top,w,h)
}
let faintTile
export function background(g,view,stars,w,h,fov=67,faint=true){
 let F=h/(2*Math.tan(fov*D/2))
 g.fillStyle='#030509';g.fillRect(0,0,w,h)
 if(faint){
 if(!faintTile){
  faintTile=document.createElement('canvas');faintTile.width=faintTile.height=1024
  const h=faintTile.getContext('2d')
  let seed=446833,rand=()=>((seed=seed*16807%2147483647)/2147483647)
  for(let i=0;i<4400;i++){
   h.fillStyle='rgba(192,210,238,'+(.12+rand()**3*.57)+')'
   let size=rand()*.85+.25;h.fillRect(rand()*1024,rand()*1024,size,size)
  }
 }
 let left=(view.x[1]*w%1024+1024)%1024-1024,top=(view.k[2]*h%1024+1024)%1024-1024
 for(let x=left;x<w;x+=1024)for(let y=top;y<h;y+=1024)g.drawImage(faintTile,x,y)
 }
 for(let a of stars){
 let [x,y,z]=view.project(a.v);if(z<.01)continue
 x=w*.5+F*x/z;y=h*.5-F*y/z
 if(x<0||x>w||y<0||y>h)continue
 let r=Math.max(.42,1.68-a.mag*.205)*Math.max(1,h/950),clr=a.bv>.9?'255,218,178':'196,219,255'
 if(r>1.05)glow(g,x,y,7*r,clr,.4)
 g.beginPath();g.fillStyle='rgba('+clr+','+clamp(.4+(6-a.mag)*.18,.3,1)+')';g.arc(x,y,r,0,2*PI);g.fill()
 }
}
export function makeStars(rows){return rows.map(([r,d,mag,bv])=>({v:sky(r,d),mag,bv}))}
export function orbitCam(yaw,pitch,dist,width,height,target=[0,0,0],fov=40){
 const camera=new PerspectiveCamera(fov,width/height,1e-7,1e8)
 camera.up.set(0,0,1)
 camera.position.set(target[0]+dist*cos(pitch)*sin(yaw),target[1]-dist*cos(pitch)*cos(yaw),target[2]+dist*sin(pitch))
 camera.lookAt(...target);camera.updateMatrixWorld()
 const v=new Vector3(),q=new Vector3(),dir=camera.getWorldDirection(new Vector3()),k=dir.toArray(),x=unit(cross(k,[0,0,1])),y=cross(x,k)
 function map(p){
  v.set(...p);let z=q.subVectors(v,camera.position).dot(dir)
  v.project(camera)
  return [(v.x+1)*width/2,(1-v.y)*height/2,z,height/(2*Math.tan(fov*D/2)*z)]
 }
 const F=1/Math.tan(fov*D/2)
 return {map,x,y,k,eye:camera.position.toArray(),lens:[F*height/width,F],project:v=>[dot(v,x),dot(v,y),dot(v,k)]}
}
export function path(g,points,col='#a4badc66',width=1){
 g.strokeStyle=col;g.lineWidth=width;g.beginPath();let open=false
 for(let [x,y,z=1] of points){if(z<=0||!isFinite(x+y)){open=false;continue}if(!open)g.moveTo(x,y);else g.lineTo(x,y);open=true}g.stroke()
}
