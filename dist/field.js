// Reuse the unprojected cluster data. CPU path avoids allocating per-particle vectors.
import {AU,PI} from './astro.js'
export function makeField(){
 const rows=[]
 let s=8123,r=()=>((s=s*16807%2147483647)/2147483647)
 for(let [n,min,max,h,k] of [[4300,2.08,3.42,.31,0],[850,4.8,5.55,.6,1],[2800,30,51,6,2],[1300,48,140,26,3],[3800,2000,90000,0,4]]){
  for(let i=0;i<n;i++){
   let d=min+r()*(max-min),a=k===1?(r()-.5)*.62+(i%2?1:-1)*PI/3:r()*PI*2,z=k===4?2*r()-1:(r()+r()+r()-1.5)*h/d
   rows.push([d,a,z,k,r()*.5+.2])
  }
 }
 return rows
}
export function prepareField(rows){
 return rows.map(([d,a,z,k,b])=>[d*Math.sqrt(1-z*z),a,d*z,k,b,.0172021/(d*Math.sqrt(d))])
}
export function fieldFrame(pts,buffer,offset,log,t,phase,stride,outer){
 let n=0
 for(let i=0;i<pts.length;i+=stride){
  let row=pts[i],k=row[3]
  if(!outer&&k===4)break
  let a=row[1]+(k===1?phase:k===4?0:(t-2451545)*row[5])
  let x=offset[0]+row[0]*Math.cos(a),y=offset[1]+row[0]*Math.sin(a),z=offset[2]+row[2]
  if(log){let d=Math.sqrt(x*x+y*y+z*z),s=d?Math.log1p(3*d)/d:1;x*=s;y*=s;z*=s}
  buffer[n++]=x;buffer[n++]=y;buffer[n++]=z;buffer[n++]=k;buffer[n++]=row[4]
 }
 return n
}
export function drawField(g,view,w,h,scale,buf,count){
 let {eye,x,y,k,lens,shift=[0,0]}=view,fx=w*lens[0]/2,fy=h*lens[1]/2,cx=w*(1+shift[0])/2,cy=h*(1-shift[1])/2
 let last=-1
 for(let i=0;i<count;i+=5){
  let X=buf[i]-eye[0],Y=buf[i+1]-eye[1],Z=buf[i+2]-eye[2],z=X*k[0]+Y*k[1]+Z*k[2]
  if(z<=0)continue
  let u=cx+fx*(X*x[0]+Y*x[1]+Z*x[2])/z,v=cy-fy*(X*y[0]+Y*y[1]+Z*y[2])/z
  if(u<0||v<0||u>=w||v>=h)continue
  let group=buf[i+3]
  if(group!==last){last=group;g.fillStyle=group<2?'#ebc598':'#adc6ed'}
  g.globalAlpha=buf[i+4]*(group===4?.42:.68);g.fillRect(u,v,1.25*scale,1.25*scale)
 }
 g.globalAlpha=1
}
