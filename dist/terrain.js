// Angles in degrees, distances and DEM elevations in km. Pixel centres are half a cell in.
const D=Math.PI/180
const {sin,cos,atan2,asin,sqrt,floor,min,max}=Math
const limit=(v,a,b)=>min(b,max(a,v))
export const wrap=v=>v-360*floor((v+180)/360)
export function destination(lat,lon,bearing,distance,R){
 const a=lat*D,b=bearing*D,u=distance/R
 const v=asin(limit(sin(a)*cos(u)+cos(a)*sin(u)*cos(b),-1,1))
 return [v/D,wrap(lon+atan2(sin(b)*sin(u)*cos(a),cos(u)-sin(a)*sin(v))/D)]
}
export function course(lat,lon,toLat,toLon){
 const a=lat*D,b=toLat*D,d=(toLon-lon)*D
 return (atan2(sin(d)*cos(b),cos(a)*sin(b)-sin(a)*cos(b)*cos(d))/D+360)%360
}
export function tileNumber(lat,lon){
 return min(3,max(0,floor((90-lat)/45)))*8+min(7,floor((wrap(lon)+180)/45))
}
export function elevation(dem,lat,lon,gradient){
 if(dem.tiles){
  const k=tileNumber(lat,lon),d=dem.tiles[k]
  if(d){
   const x=(wrap(lon)+180)*16-.5-720*(k%8)+2
   const y=limit((90-lat)*16-.5,0,2879)-720*floor(k/8)+2
   const i=floor(x),j=floor(y),u=x-i,v=y-j,a=j*724+i,n=724
   const l=d[a]*(1-u)+d[a+1]*u,r=d[a+n]*(1-u)+d[a+n+1]*u
   if(gradient){
    const diff=dem.unit*2 // central difference / 2, scaled to the base grid spacing
    gradient[0]=diff*((1-v)*((d[a+1]-d[a-1])*(1-u)+(d[a+2]-d[a])*u)+v*((d[a+n+1]-d[a+n-1])*(1-u)+(d[a+n+2]-d[a+n])*u))
    gradient[1]=diff*((d[a-n]*(1-u)+d[a-n+1]*u-r)*(1-v)+(l-d[a+n+n]*(1-u)-d[a+n+n+1]*u)*v)
   }
   return (l*(1-v)+r*v)*dem.unit
  }
 }
 const {w,h,d}=dem
 const x=(wrap(lon)/360+.5)*w-.5,y=limit((.5-lat/180)*h-.5,0,h-1)
 const i=floor(x),j=floor(y),u=x-i,v=y-j
 const a=4*(j*w+(i+w)%w),b=4*(j*w+(i+1)%w),n=j<h-1?4*w:0
 const l=d[a]+(d[b]-d[a])*u,r=d[a+n]+(d[b+n]-d[a+n])*u
 if(gradient){
  // Interpolate centred slopes separately. Shading stays continuous across cell edges.
  const west=4*(j*w+(i+w-1)%w),east=4*(j*w+(i+2)%w)
  const up=j?4*w:0,down=j<h-2?8*w:n
  gradient[0]=.0625*((1-v)*((d[b]-d[west])*(1-u)+(d[east]-d[a])*u)+v*((d[b+n]-d[west+n])*(1-u)+(d[east+n]-d[a+n])*u))
  const north=d[a-up]*(1-u)+d[b-up]*u,south=d[a+down]*(1-u)+d[b+down]*u
  gradient[1]=.0625*((north-r)*(1-v)+(l-south)*v)
 }
 return (l+(r-l)*v-80)*.125
}
export function transect(dem,o){
 const {lat,lon,bearing,R,range}=o
 return Array.from({length:201},(_,i)=>{
  const d=range*i/200,[a,b]=destination(lat,lon,bearing,d,R)
  return [d,a,b,elevation(dem,a,b)]
 })
}
export function landscape(dem,tex,o){
 const {id,lat,lon,bearing,R,alt,exag,w,h}=o
 const out=new Uint8ClampedArray(w*h*4),mars=id==='mars',f=w*.79
 const eye=R+alt+elevation(dem,lat,lon)*exag
 // Great circles through the camera nadir. Project radial heights into the local tangent frame.
 const rows=[]
 for(let z=1;z<min(R*.69,1500);z+=.65+z*(w<600?.019:.0075))rows.push([sin(z/R),cos(z/R),mars?1-Math.exp(-z*.00145):0])
 const s=sin(lat*D),c=cos(lat*D),slope=[0,0]
 const vert=h*(alt<20?.32:.125),cell=R*Math.PI/dem.h
 for(let x=0;x<w;x++){
  const off=Math.atan((x+.5-w*.5)/f),u=bearing*D+off,cb=cos(u),sb=sin(u),depth=cos(off)
  let floorY=h
  for(let i=0;i<rows.length;i++){
   const row=rows[i],sn=row[0],cs=row[1]
   const a=asin(limit(s*cs+c*sn*cb,-1,1))/D
   const b=wrap(lon+atan2(sb*sn,c*cs-s*sn*cb)/D)
   const r=R+elevation(dem,a,b,slope)*exag
   const top=max(0,floor(vert+f*(eye-r*cs)/(r*sn*depth)))
   if(top>=floorY)continue
   const tx=(b/360+.5)*tex.w-.5,ty=limit((.5-a/180)*tex.h-.5,0,tex.h-1)
   const left=floor(tx),topRow=floor(ty),fx=tx-left,fy=ty-topRow
   const p=4*(topRow*tex.w+(left+tex.w)%tex.w),q=4*(topRow*tex.w+(left+1)%tex.w)
   const stride=topRow===tex.h-1?0:tex.w*4
   const rgb=tex.d
   const channel=k=>((1-fx)*rgb[p+k]+fx*rgb[q+k])*(1-fy)+((1-fx)*rgb[p+stride+k]+fx*rgb[q+stride+k])*fy
   const dx=slope[0]*exag/(cell*max(.03,cos(a*D))),dy=slope[1]*exag/cell
   const shade=limit((.92+1.85*dx-1.1*dy)/sqrt(1+dx*dx+dy*dy),.18,1.75)
   const fog=row[2],k=shade*(1-fog)
   const red=channel(0)*k+fog*211,green=channel(1)*k+fog*145,blue=channel(2)*k+fog*98
   for(let y=top,j=4*(top*w+x);y<floorY;y++,j+=4*w){
    out[j]=red;out[j+1]=green;out[j+2]=blue;out[j+3]=255
   }
   floorY=top
   if(!top)break
  }
  for(let y=0,j=x*4;y<floorY;y++,j+=4*w){
   const k=min(1,y/(h*.55))
   out[j]=mars?59+151*k:3;out[j+1]=mars?43+102*k:4;out[j+2]=mars?42+56*k:7;out[j+3]=255
  }
 }
 return out
}
