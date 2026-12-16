import {stats} from './gpu.js'
import {S,T,$,btn,small,note,saveJSON} from './ui.js'
let last=0,frames=[],costs=[],paint=0,scale=1,adjust=0,budget=96000,wasBusy=false,rolling=[]
export function resolution(now,busy){
 if(!busy)return S.quality===0?.85:Math.min(devicePixelRatio,1.65)
 return S.quality===2?Math.min(devicePixelRatio,1.5):S.quality===0?.72:scale
}
export const rasterBudget=()=>S.quality===2?0:S.quality===0?45000:budget
export function resetPerf(){rolling=[];adjust=0;budget=96000;wasBusy=false;last=paint=0;frames=[];costs=[];scale=1}
export function monitor(now,w,h,busy,begin){
 if(recording&&now>=recording.start&&now<=recording.start+10000){
  recording.frames.push({t:now-recording.start,sceneMs:performance.now()-begin,backend:stats.backend,body:S.id,view:S.flight?'flight':S.tour?'tour':S.journey?'transition':S.mode===1?'moons':S.mode===2?'system':S.zoom<.64&&!S.cut?'tracking':'close',quality:S.quality,w,h,busy,glCalls:stats.calls})
 }
 let dt=last?now-last:Infinity;last=now
 if(dt>1000||!last||busy!==wasBusy){frames=[];costs=[];rolling=[]}
 else if(dt>0){
  let ms=performance.now()-begin
  frames.push(dt);costs.push(ms)
  if(busy&&S.quality===1){
   rolling.push([dt,ms])
   if(rolling.length>=8&&now-adjust>460){
    const median=i=>rolling.map(x=>x[i]).sort((a,b)=>a-b)[Math.floor(rolling.length/2)]
    const frame=median(0),cpu=median(1)
    if(stats.backend==='Canvas 2D')budget=cpu>13?Math.max(40000,budget*.7):cpu<6?Math.min(170000,budget*1.15):budget
    scale=frame>24?Math.max(.58,scale-(frame>45?.21:.1)):frame<17.4&&cpu<10?Math.min(1,scale+.07):scale
    rolling=[];adjust=now
   }
   if(rolling.length>24)rolling.shift()
  }
 }
 wasBusy=busy
 if(frames.length>90){frames.shift();costs.shift()}
 if(now-paint<400||!frames.length)return
 paint=now
 if(S.perf)update()
}
export function update(){
 const el=$('#perf')
 if(!el)return
 const ms=performance.now()-last>500||!frames.length?0:frames.reduce((a,b)=>a+b)/frames.length
 const slow=[...frames].sort((a,b)=>a-b)[Math.floor(frames.length*.95)]
 const c=$('#sky')
 const line=stats.backend+' · '+(ms?(1000/ms).toFixed(1)+' FPS  P95 '+slow.toFixed(1)+' ms':T('静止','Idle'))+'\n'+c.width+' × '+c.height+(stats.calls?' · '+stats.calls+' GL · ≈'+stats.mb.toFixed(0)+' MiB':'')+(ms?' · JS '+(costs.reduce((a,b)=>a+b)/costs.length).toFixed(1)+' ms':'')
 const text=recording?line+'\n'+T('记录中 · ','Recording · ')+Math.max(0,Math.ceil(10-(performance.now()-recording.start)/1000))+' s':line
 if(el.textContent!==text)el.textContent=text
}

let recording=null,report=null
const quantile=(a,p)=>a.length?[...a].sort((x,y)=>x-y)[Math.ceil(a.length*p)-1]:null
export function summarize(data){
 const samples=data.frames,groups={}
 let prev
 for(const row of samples){
  const key=[row.backend,row.body,row.view,row.quality].join('/')
  if(row.busy){
   const group=groups[key]??={cost:[],intervals:[]}
   group.cost.push(row.sceneMs)
   if(prev?.busy&&prev.key===key)group.intervals.push(row.t-prev.t)
  }
  prev={busy:row.busy,key,t:row.t}
 }
 return Object.entries(groups).map(([scene,{cost,intervals:a}])=>({
  scene,n:a.length,fps:a.length?1000*a.length/a.reduce((s,x)=>s+x,0):null,
  p50ms:quantile(a,.5),p95ms:quantile(a,.95),sceneP95ms:quantile(cost,.95),
  over50ms:a.filter(x=>x>50).length
 })).sort((a,b)=>b.n-a.n)
}
export function recordControls(){
 if(S.page)return ''
 let first=report?.summary[0]
 return '<div class="flex">'+(recording?small(T('正在记录…','Recording…')):btn('recordPerf',T('记录 10 秒性能','Record 10 s'),'activity','outline'))+(report?btn('savePerf','JSON','download','outline'):'')+'</div>'+
 small(first?.n?first.scene+' · '+first.n+' '+T('个帧间隔','intervals')+' · '+first.fps.toFixed(1)+' FPS · P95 '+first.p95ms.toFixed(1)+' ms · JS P95 '+first.sceneP95ms.toFixed(1)+' ms':T('开始后拖动、缩放或播放，结果仅保留在本页，随时可导出。','Rotate, zoom or play while recording. Results stay in this tab until exported.'))
}
export function recordAction(a,hud,settings){
 if(a==='savePerf'&&report)return saveJSON('SOLARIS_Performance',report)
 if(recording)return
 $('dialog').close();S.perf=true;hud()
 recording={version:'2.0.4',start:performance.now(),frames:[]}
 setTimeout(()=>{
  const data=recording
  recording=null
  report={...data,summary:summarize(data)}
  const row=report.summary[0]
  update()
  note(row?.n?row.fps.toFixed(1)+' FPS · P95 '+row.p95ms.toFixed(1)+' ms · '+T('设置中可导出 JSON','Export JSON in settings'):T('连续帧不足，请在播放或拖动时记录','Too few frames. Record while moving or playing.'))
  if($('[data-a="toggle:perf"]')&&$('dialog').open)settings()
 },10000)
}
