import {beltVertex,pathVertex,mapFragment} from './shaders.js'
import {basis} from './orbit.js'
export function makeMapRenderer(gl,program,stats){
 const [belt,P]=program(beltVertex,mapFragment),[path,Q]=program(pathVertex,mapFragment)
 function attributes(sizes,instanced){
  let vao=gl.createVertexArray(),handle=gl.createBuffer(),offset=0
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,handle)
  const stride=sizes.reduce((x,y)=>x+y)*4
  sizes.forEach((n,i)=>{
   gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,stride,offset)
   gl.vertexAttribDivisor(i,instanced?1:0);offset+=n*4
  })
  gl.bindVertexArray(null)
  return {vao,handle}
 }
 let cloud=attributes([3,2],false),lines=attributes([3,3,3,4],true),data=new Float32Array(64*13)
 let count=0,inner=0
 function prepare(program,u,obj,view,log){
  gl.useProgram(program);gl.bindVertexArray(obj.vao);gl.bindBuffer(gl.ARRAY_BUFFER,obj.handle)
  gl.uniform3fv(u.eye,view.eye);gl.uniform3fv(u.rightV,view.x);gl.uniform3fv(u.upV,view.y)
  gl.uniform3fv(u.forwardV,view.k);gl.uniform2fv(u.lens,view.lens);gl.uniform2fv(u.shift,view.shift||[0,0])
  gl.uniform1i(u.logarithmic,Number(log))
 }
 return {
  belts(rows,view,log,sun,t,phase,scale,outer){
   prepare(belt,P,cloud,view,log)
   if(!count){
    count=rows.length;inner=rows.findIndex(row=>row[3]===4)
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(rows.flat()),gl.STATIC_DRAW)
   }
   gl.uniform3fv(P.sun,sun);gl.uniform1f(P.elapsed,(t-2451545)*.0172021)
   gl.uniform1f(P.phase,phase);gl.uniform1f(P.size,Math.max(1,1.25*scale))
   gl.drawArrays(gl.POINTS,0,outer?count:inner);stats.calls++;gl.bindVertexArray(null)
  },
  paths(rows,view,log,t,base,scale){
   if(!rows.length)return
   prepare(path,Q,lines,view,log)
   let i=0
   for(let [id,center,emphasis] of rows){
    let {o,a,v}=basis(id,t)
    for(let j=0;j<3;j++)data[i++]=(o[j]+(center[j]-base[j]))/scale
    for(let x of a)data[i++]=x/scale
    for(let x of v)data[i++]=x/scale
    data.set(emphasis===1?[.94,.76,.51,.77]:emphasis===2?[.46,.51,.61,.27]:[.53,.62,.71,.48],i);i+=4
   }
   gl.bufferData(gl.ARRAY_BUFFER,data.subarray(0,i),gl.DYNAMIC_DRAW)
   gl.drawArraysInstanced(gl.LINE_STRIP,0,289,rows.length)
   gl.bindVertexArray(null);stats.calls++
  }
 }
}
