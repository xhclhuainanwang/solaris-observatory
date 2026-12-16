import {landscape} from './terrain.js'
let dem,tex
self.onmessage=({data})=>{
 if(data.dem){dem=data.dem;tex=data.tex}
 if(data.update){dem.tiles=data.tiles;dem.unit=data.unit}
 const pixels=landscape(dem,tex,data.o)
 self.postMessage({pixels,o:data.o},[pixels.buffer])
}
