import {precise} from './ephem/sat.js'
import icons from './lib/icons.js'
import {B,list,major,clamp,DE,range,day,jd,utc} from './astro.js'
export const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],mobile=()=>innerWidth<=800
export const S={clouds:true,aurora:true,en:false,id:'saturn',page:0,mode:0,scale:3,frame:'sun',style:1,quality:1,ms:Date.now(),step:3600,play:false,dir:1,left:!mobile(),right:innerWidth>980,tab:0,opened:new Set(['planets']),yaw:1.17,pitch:-.34,roll:-.37,zoom:1,pan:[0,0,0],off:[0,0],cut:false,radar:false,labels:true,orbits:true,groups:true,tour:0,pure:false,keys:[],get t(){return jd(this.ms)},get b(){return B[this.id]}}
export const T=(cn,en)=>S.en?en:cn,name=id=>id==='ssb'?T('太阳系质心','SSB'):B[id]?.[T('zh','name')]||id
export const ic=n=>'<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" fill="none">'+(icons[n]||icons.orbit)+'</svg>'
export const btn=(key,label,icon='',cls='',title='')=>'<button data-a="'+key+'" class="'+cls+'" '+(title?'title="'+title+'" aria-label="'+title+'"':'')+'>'+(icon?ic(icon):'')+label+'</button>',ib=(key,icon,title,cls='')=>btn(key,'',icon,'icon '+cls,title)
export const sel=(key,values,v,cls='',title='')=>'<select aria-label="'+(title||key)+'" title="'+(title||key)+'" id="'+key+'" class="'+cls+'">'+values.map(it=>{let [x,l]=Array.isArray(it)?it:[it,it];return '<option value="'+x+'" '+(v==x?'selected':'')+'>'+l+'</option>'}).join('')+'</select>'
export const choose=(key,id,all=list)=>sel(key,all.map(i=>[i,name(i)]),id)
export const field=(label,inside)=>'<label class="field">'+label+inside+'</label>',num=(key,val,min=-1e16,max=1e16,step='any')=>'<input type="number" id="'+key+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+val+'">',get=(key,d=0)=>{let e=$('#'+key);return !e||e.value===''?d:clamp(Number(e.value),+e.min,+e.max)}
export const fmt=(n,d=2)=>Number.isFinite(n)?n.toLocaleString('en-US',{maximumFractionDigits:d}):'—',exp=(n,d=3)=>{if(!Number.isFinite(n)||n===0)return n===0?'0':'—';let [m,k]=n.toExponential(d).split('e');return m+' × 10<sup>'+Number(k)+'</sup>'}
export const metric=(title,value,unit='')=>'<div class="metric"><span>'+title+'</span><b>'+value+(unit?' <i>'+unit+'</i>':'')+'</b></div>'
export const panel=(title,body,cls='')=>'<section class="panel '+cls+'">'+(title?'<h3>'+title+'</h3>':'')+body+'</section>',pair=(a,b)=>'<div class="pair"><div>'+a+'</div><div>'+b+'</div></div>'
export const small=s=>'<div class="small">'+s+'</div>',rule='<div class="rule"></div>',tag=s=>'<span class="tag">'+s+'</span>',kicker=t=>'<div class="kicker">'+t+'</div>',canvas=(id,w=960,h=500)=>'<canvas class="plot" width="'+w+'" height="'+h+'" id="'+id+'"></canvas>'
export const eq=t=>'<div class="formula">'+(window.katex?.renderToString(t,{throwOnError:false})||t)+'</div>'
export const kinds=()=>T(['恒星','类地行星','巨行星','矮行星','天然卫星','小天体','航天器'],['Star','Terrestrial','Giant planet','Dwarf planet','Natural satellite','Small body','Spacecraft'])
export const when=ms=>new Date(ms).toISOString().slice(0,19).replace('T',' '),dates=(id,ms)=>'<input type="datetime-local" id="'+id+'" min="1850-01-01T00:00" max="2149-12-31T23:59:59" value="'+when(ms).replace(' ','T')+'" step="1">'
export const timeVal=(id,fallback=S.ms)=>{let t=Date.parse($('#'+id).value+'Z');return Number.isFinite(t)?clamp(t,Date.UTC(1850,0),Date.UTC(2150,0)-1000):fallback}
export function source(id){
 if(precise(id,S.t))return 'Horizons · '+T('几何位置','Geometric')
 if(B[id]?.samples)return 'JPL Horizons'
 if(DE(id,S.t))return 'DE440s'+(['mars','jupiter','saturn','uranus','neptune','pluto'].includes(id)?T(' · 系统质心',' · Barycenter'):T(' · 中心',' · Center'))
 return B[id]?.parent?T('JPL 平均根数 · 近似','JPL mean elements'):T('SBDB · 二体近似','SBDB · Kepler')
}
export function modal(title,body){let d=$('dialog');d.innerHTML='<div class="spread"><h3>'+title+'</h3>'+ib('close','x',T('关闭','Close'))+'</div>'+rule+body;if(!d.open)d.showModal()}
let tmr
export function note(s){let n=$('#toast');n.textContent=s;n.style.display='block';clearTimeout(tmr);tmr=setTimeout(()=>n.style.display='none',3400)}
export function save(name,blob){let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)}
export function saveJSON(name,obj){save(name+'.json',new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}))}
export function plot(id,lines,labels=[],scatter=false){
 let c=$('#'+id);if(!c)return;let g=c.getContext('2d'),w=c.width,h=c.height,pts=lines.flatMap(l=>l[1]).filter(p=>p.every(Number.isFinite));g.fillStyle='#060a11';g.fillRect(0,0,w,h)
 g.font='20px monospace';g.fillStyle='#a9b6c9';g.lineWidth=1
 if(!pts.length){g.fillText(T('本时间段无交点','No crossings'),50,80);return}
 let xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys)
 let X=x=>124+(w-156)*(x-x0)/(x1-x0||1),Y=y=>h-48-(h-80)*(y-y0)/(y1-y0||1)
 for(let i=0;i<=4;i++){let y=y0+(y1-y0)*i/4;g.strokeStyle='#ffffff18';g.beginPath();g.moveTo(117,Y(y));g.lineTo(w-25,Y(y));g.stroke();g.textAlign='right';g.fillText(Number(y.toPrecision(3)).toString(),110,Y(y)+5)}
 g.textAlign='left';g.fillText(fmt(x0,3),110,h-15);g.textAlign='right';g.fillText(fmt(x1,3),w-23,h-15)
 g.textAlign='center';g.fillText(labels[0]||'',w/2,h-13);g.fillText(labels[1]||'',w/2,22)
 for(let [col,points] of lines){g.lineWidth=2.5;g.fillStyle=g.strokeStyle=col;g.beginPath();for(let [x,y] of points)scatter?g.fillRect(X(x)-2,Y(y)-2,5,5):g.lineTo(X(x),Y(y));g.stroke()}
}
