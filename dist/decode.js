// Serialize decodes to contain peak working memory for full resolution imagery.
let jobs=Promise.resolve()
self.onmessage=({data:m})=>{jobs=jobs.then(async()=>{
 let img
 try{
  const res=await fetch(m.url)
  if(!res.ok)throw Error(res.status)
  img=await createImageBitmap(await res.blob())
  const w=m.mini?Math.min(img.width,160):img.width,h=Math.round(img.height*w/img.width)
  const g=new OffscreenCanvas(w,h).getContext('2d',{willReadFrequently:true})
  g.drawImage(img,0,0,w,h)
  const d=g.getImageData(0,0,w,h).data
  self.postMessage({key:m.key,w,h,d},[d.buffer])
 }catch{self.postMessage({key:m.key})}
 finally{img?.close()}
})}
