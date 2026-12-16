import {makeMapRenderer} from './mapgpu.js'
import {vertex,fragment,starVertex,starFragment} from './shaders.js'
import {B} from './astro.js'
import {layers,rim,maps} from './render.js'
let backend,failed=false
export const stats={backend:'Canvas 2D',calls:0,mb:0,reason:''}
export function gpu(canvas,stars,w,h,enabled){
 if(!enabled||failed){if(canvas)canvas.hidden=true;stats.backend='Canvas 2D';stats.calls=0;return null}
 try{
  if(!backend){
   const gl=canvas.getContext('webgl2',{alpha:false,depth:false,stencil:false,antialias:false})
   if(!gl){failed=true;stats.reason='WebGL 2 unavailable';canvas.hidden=true;return null}
   backend=build(gl,stars)
   canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();failed=true;canvas.hidden=true;stats.reason='Context lost';window.dispatchEvent(new Event('rendererchange'))})
   canvas.addEventListener('webglcontextrestored',()=>{failed=false;backend=null;stats.reason='';window.dispatchEvent(new Event('rendererchange'))})
  }
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  canvas.hidden=false;stats.backend='WebGL 2';stats.calls=0
  return backend
 }catch(e){failed=true;stats.reason=e.message;console.warn(e);canvas.hidden=true;stats.backend='Canvas 2D';return null}
}
function build(gl,stars){
 function program(v,f){
  const p=gl.createProgram()
  for(let [type,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
   let sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);gl.attachShader(p,sh);gl.deleteShader(sh)
  }
  gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p)+gl.getAttachedShaders(p).map(s=>gl.getShaderInfoLog(s)).join(' '))
  let loc={}
  for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
   let k=gl.getActiveUniform(p,i).name;loc[k]=gl.getUniformLocation(p,k)
  }
  return [p,loc]
 }
 const [world,U]=program(vertex,fragment),[sky,V]=program(starVertex,starFragment)
 let data=stars.flatMap(o=>[...o.v,o.mag,o.bv||0]),seed=12345,rand=()=>((seed=seed*16807%2147483647)/2147483647)
 for(let i=0;i<56000;i++){
  let z=rand()*2-1,l=Math.sqrt(1-z*z),phi=rand()*Math.PI*2
  data.push(l*Math.cos(phi),l*Math.sin(phi),z,8.1+rand()**3*.56,0)
 }
 const vao=gl.createVertexArray();gl.bindVertexArray(vao)
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW)
 gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,20,0)
 gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,2,gl.FLOAT,false,20,12)
 gl.bindVertexArray(null);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
 gl.clearColor(.012,.02,.035,1)
 const cache=new Map(),blank={w:1,h:1,d:new Uint8Array(4)},limit=150*1024*1024
 let bytes=0
 function bind(key,i){
  let src=maps[key]||blank
  gl.activeTexture(gl.TEXTURE0+i)
  if(cache.has(src)){
   let o=cache.get(src);cache.delete(src);cache.set(src,o);gl.bindTexture(gl.TEXTURE_2D,o.tex);return
  }
  let tex=gl.createTexture(),size=src.w*src.h*4*4/3
  gl.bindTexture(gl.TEXTURE_2D,tex)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,src.w,src.h,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(src.d.buffer,src.d.byteOffset,src.d.byteLength))
  gl.generateMipmap(gl.TEXTURE_2D)
  cache.set(src,{tex,size});bytes+=size
  while(bytes>limit&&cache.size>4){
   let [k,o]=cache.entries().next().value;gl.deleteTexture(o.tex);bytes-=o.size;cache.delete(k)
  }
  stats.mb=bytes/1048576
 }
 gl.useProgram(world)
 ;['imageMap','nightMap','cloudMap','ringMap'].forEach((k,i)=>gl.uniform1i(U[k],i))
 return {
  ...makeMapRenderer(gl,program,stats),
  background(view,w,h,fov,faint,reverse=false){
   gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT);gl.useProgram(sky)
   let F=1/Math.tan(fov*Math.PI/360)
   gl.uniform3f(V.lens,F*h/w,F,Math.max(1,h/950))
   gl.uniform3fv(V.rightV,view.x);gl.uniform3fv(V.upV,view.y);gl.uniform3fv(V.forwardV,reverse?view.k.map(x=>-x):view.k)
   gl.bindVertexArray(vao);gl.drawArrays(gl.POINTS,0,stars.length+(faint?56000:0));gl.bindVertexArray(null);stats.calls++
  },
  body(id,cam,x,y,R,opt){
   gl.useProgram(world)
   let key=opt.radar&&id==='venus'?'venus_surface':maps[id]?id:'mini_'+id
   const ice=id==='uranus'||id==='neptune',type=id==='sun'?1:id==='saturn'?2:ice?3:id==='earth'?4:id==='titan'&&!opt.radar?5:0
   bind(key,0);bind(type===4?'night':'',1);bind(type===4?'clouds':'',2);bind(type===2?'ring':'',3)
   gl.uniform3f(U.center,x,gl.drawingBufferHeight-y,R)
   for(let n of ['axis','prime','side','light'])gl.uniform3fv(U[n],cam[n])
   gl.uniform3fv(U.air,(rim[id]||[0,0,0]).map(x=>x/255))
   gl.uniform3fv(U.base,B[id].color.slice(1).match(/../g).map(x=>parseInt(x,16)/255))
   gl.uniform3fv(U.bounds,layers(id))
   gl.uniform1f(U.falloff,id==='earth'?43:id==='titan'?24:id==='mars'?99:69)
   gl.uniform1f(U.flatness,type===2?.902:id==='jupiter'?.936:ice?.98:1)
   gl.uniform1f(U.clock,opt.time%(2*Math.PI));gl.uniform1f(U.cloudOffset,(opt.time*3.1e-7)%1)
   if(type===4){
    gl.uniform1i(U.cloudsOn,+(opt.clouds!==false));gl.uniform1i(U.auroraOn,+!!opt.aurora)
    gl.uniform1f(U.windPhase,opt.time/98000%(2*Math.PI));gl.uniform1f(U.arcPhase,opt.time/3100%(2*Math.PI))
   }
   gl.uniform1i(U.eclipse,opt.eclipse||0);gl.uniform1i(U.style,opt.style);gl.uniform1i(U.cut,+!!opt.cut);gl.uniform1i(U.kind,type);gl.uniform1i(U.hasMap,+!!maps[key])
   gl.uniform1i(U.palette,['europa','titan','enceladus'].includes(id)?1:B[id].kind===2?2:0)
   const crop=type!==1||opt.crop
   if(crop){
    const d=Math.ceil(R*(type===1?7:type===2||type===3?2.4:opt.style===1?2.94:1.27))+2
    gl.enable(gl.SCISSOR_TEST);gl.scissor(Math.floor(x)-d,Math.floor(gl.drawingBufferHeight-y)-d,2*d,2*d)
   }
   gl.drawArrays(gl.TRIANGLES,0,3);stats.calls++
   if(crop)gl.disable(gl.SCISSOR_TEST)
  }
 }
}
