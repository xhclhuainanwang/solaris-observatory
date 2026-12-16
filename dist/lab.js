import {B,major,relative,AU,GM,day,PI,pos,vel,mul,add,norm,sub,clamp,cos,sin} from './astro.js'
import {MU,elements} from './physics.js'
import {S,T,$,name,btn,ib,sel,field,num,get,fmt,exp,pair,panel,rule,small,eq,saveJSON,note,metric,plot,canvas} from './ui.js'
import {path,orbitCam} from './render.js'
let input=[],idx=1,scenario='inner',result,worker,play,frame=0,saved,scale=1,yaw=0,pitch=1.43,vector=true,comparison,scan
const presets=()=>T(['内太阳系','八大行星','移除木星','地月双体','水星与太阳','双星系统','三体八字轨道','地月 L₄','木卫共振','小行星掠地','理想化碰撞','行星引力助推'],['Inner planets','All planets','Remove Jupiter','Earth & Moon','Mercury & Sun','Binary','Figure eight','Earth–Moon L₄','Jovian resonance','Earth flyby','Collision','Gravity assist'])
const cases=['inner','all','remove','moon','mercury','binary','eight','l4','jovian','flyby','impact','assist']
const body=(id,m,x,v,r=1e-6,color='#e9c381')=>({id,m,x,v,r,color})
function seed(k){
 let ids={inner:major.slice(0,5),all:major,remove:major.filter(i=>i!=='jupiter'),moon:['earth','moon'],mercury:['sun','mercury'],jovian:['jupiter','io','europa','ganymede']}[k]||[]
 input=ids.map(id=>{let b=B[id],a=relative(id,ids[0],S.t);return body(id,b.mu/GM,mul(pos(a),1/AU),mul(vel(a),day/AU),b.r/AU,b.color)})
 if(k==='binary')input=[body('A',1,[-.5,0,0],[0,-Math.sqrt(MU/2),0],.004),body('B',1,[.5,0,0],[0,Math.sqrt(MU/2),0],.004,'#a4d4ff')]
 if(k==='eight'){
 let v=[.466203685,.43236573,0],x=[.97000436,-.24308753,0]
 input=[body('A',1,x,mul(v,Math.sqrt(MU))),body('B',1,mul(x,-1),mul(v,Math.sqrt(MU)),.001,'#74ceee'),body('C',1,[0,0,0],mul(v,-2*Math.sqrt(MU)),.001,'#ef7e64')]
 }
 if(k==='l4'){
 let d=384400/AU,mu=B.earth.mu/GM,m=B.moon.mu/GM,w=Math.sqrt((mu+m)*MU/d)
 input=[body('earth',mu,[0,0,0],[0,0,0],6371/AU,'#89bbff'),body('moon',m,[d,0,0],[0,w,0],1737/AU),body('L4',1e-22,[d*.5,d*.8660254,0],[-w*.8660254,w*.5,0],1e-10,'#80e1af')]
 }
 if(['impact','flyby','assist'].includes(k)){
 let d=k==='assist'?1500000:150000,y=k==='impact'?200:k==='assist'?280000:26000
 let id=k==='assist'?'jupiter':'earth',b=B[id]
 input=[body(id,b.mu/GM,[0,0,0],[0,0,0],b.r/AU,b.color),body('X',1e-17,[-d/AU,y/AU,0],[(k==='assist'?22:10)*day/AU,0,0],1/AU,'#ef845a')]
 }
 let total=input.reduce((s,p)=>s+p.m,0)
 for(let key of ['x','v']){let origin=mul(input.reduce((s,p)=>add(s,mul(p[key],p.m)),[0,0,0]),1/total);input.forEach(p=>p[key]=sub(p[key],origin))}
 idx=input.length-1;scale=1;pitch=1.39;yaw=0;result=scan=comparison=null
}
export function stopLab(){clearInterval(play);play=null;worker?.terminate();worker=null}
function edit(){
 let p=input[idx]
 $('#edit').innerHTML=field(T('编辑初态','Edit initial state'),sel('who',input.map((q,j)=>[j,name(q.id)]),idx))+pair(field('M / M☉',num('mass',p.m,1e-26,1e5)),field('R / km',num('radius',p.r*AU,0,1e10)))+['x','y','z'].map((k,i)=>pair(field(k+' / au',num('x'+i,p.x[i])),field('v'+k+' / km s⁻¹',num('v'+i,p.v[i]*AU/day)))).join('')+'<div class="flex">'+btn('addmass',T('新建','Add'),'plus','outline')+btn('remove',T('删除','Delete'),'minus')+'</div>'+rule+(idx?'<details><summary>'+T('由近拱点根数设置','Set at periapsis')+'</summary><div class="gap"></div>'+field('a / au',num('axis',norm(sub(p.x,input[0].x)),1e-8,1e4))+pair(field('e',num('ecc',.05,0,.999)),field('i / °',num('inc',0,-180,180)))+btn('kep',T('应用根数','Apply elements'),'orbit','outline')+'</details>':'')
}
function read(){
 let p=input[idx];p.m=get('mass',p.m);p.r=get('radius',p.r*AU)/AU
 for(let i=0;i<3;i++){p.x[i]=get('x'+i,p.x[i]);p.v[i]=get('v'+i,p.v[i]*AU/day)*day/AU}
}
export function lab(){
 stopLab();seed(scenario)
 let [span,dt]={moon:[100,.03],jovian:[20,.003],mercury:[730,.05],l4:[90,.025],flyby:[.5,.0005],impact:[.25,.0001],assist:[2,.001],eight:[368,.05],binary:[350,.2],all:[4332,.2],remove:[4332,.2]}[scenario]||[730,.15]
 $('#body').innerHTML='<div class="grid"><div>'+panel('','<div class="spread flex">'+sel('preset',cases.map((k,i)=>[k,presets()[i]]),scenario)+'<div class="flex">'+btn('calc',T('积分','Integrate'),'play','primary')+btn('replay',T('回放','Replay'),'history','outline')+ib('vec','activity',T('速度与加速度','Vectors'))+ib('exportlab','download',T('导出复现实验','Export'))+'</div></div><div class="gap"></div>'+canvas('sim',1100,600)+'<input id="simtime" type="range" min="0" max="100" value="0"><div id="diag"></div>'+small(T('拖动旋转，滚轮缩放。点的大小经过放大。青色为速度，金色为加速度，矢量按各自最大值缩放。','Drag to orbit, scroll to zoom. Markers enlarged. Cyan velocity and gold acceleration use separate scales.')))+panel(T('守恒量与轨道截面','Conservation & Poincaré section'),canvas('energy',940,245)+'<div class="gap"></div>'+canvas('section',940,255)+small(T('截面取末天体相对于首天体的 y = 0 正向穿越。短轨道可能没有交点。','Last body relative to primary at upward y = 0 crossings.')))+panel(T('初态对照与扫描','Initial conditions'),'<div class="flex">'+btn('baseline',T('保留对照轨迹','Pin reference'),'layers','outline')+btn('lyap',T('有限时 Lyapunov','Finite time Lyapunov'),'activity')+btn('scan',T('扫描 264 组初态','Scan 264 states'),'chart-line')+'</div><div id="analysis"></div>')+'</div><div>'+panel(T('独立模拟','Isolated simulation'),pair(field(T('积分天数','Days'),num('span',span,1e-5,1e6)),field(T('最大步长 / 天','Step / d'),num('step',dt,1e-8,100)))+field(T('引力模型','Forces'),sel('model',[['n','Newton'],['gr','Newton + 1PN'],['j','Newton + J₂']],'n'))+field('J₂',num('j2',input[0].id==='jupiter'?.014697:input[0].id==='sun'?2.2e-7:.00108263,0,.5))+'<div id="edit"></div>'+rule+btn('calc',T('应用参数并积分','Run with edits'),'play','primary wide')+btn('restart',T('恢复预设','Reset preset'),'rotate-ccw','wide outline')+btn('page0',T('返回真实星历','Return to ephemeris'),'orbit','wide'))+panel(T('模型边界','Scope'),eq('\\ddot{\\mathbf r}_i=\\sum_{j\\ne i}\\frac{Gm_j\\mathbf r_{ji}}{r_{ji}^3}')+small(T('速度 Verlet 积分在近遇时缩短步长。检测到半径接触即停。固定步长牛顿段为辛格式。1PN 及 J₂ 仅修正首天体对其余天体的加速度，J₂ 极轴为 z。能量按牛顿式计算。切换预设或离开页面将重置实验。','Velocity Verlet adapts near encounters and stops at contact. Only fixed Newtonian steps are symplectic. Test particle 1PN or J₂ about body zero, pole z. Newtonian diagnostic energy. Leaving resets edits.')))+'</div></div>'
 edit();let el=$('#sim'),drag
 el.onpointerdown=e=>{drag=[e.clientX,e.clientY];el.setPointerCapture(e.pointerId)}
 el.onpointermove=e=>{if(drag){yaw+=(e.clientX-drag[0])*.01;pitch=clamp(pitch+(e.clientY-drag[1])*.01,-1.56,1.56);drag=[e.clientX,e.clientY];paint()}}
 el.onpointerup=el.onpointercancel=()=>drag=null
 el.onwheel=e=>{e.preventDefault();scale=clamp(scale*Math.exp(-e.deltaY*.001),.05,500);paint()}
 run()
}
function run(type='calc'){
 stopLab();read()
 let span=get('span'),dt=get('step'),model=$('#model').value,opt={gr:model==='gr',j2:model==='j'?get('j2'):0}
 let cfg=structuredClone({input,span,dt,opt,type,jd:S.t,scenario})
 if(type!=='scan'){saved=cfg;result=scan=null;frame=0;$('#analysis').innerHTML=''}
 worker=new Worker('./worker.js',{type:'module'})
 $('#diag').innerHTML=small(T('计算中…','Computing…'))
 worker.onerror=e=>$('#diag').textContent=e.message
 worker.onmessage=({data:r})=>{
 if(r.exception){$('#diag').textContent=r.exception;return}
 if(r.rows){scan={cfg,rows:r.rows};paint();drawScan();return}
 result=r;frame=r.frames.length-1;$('#simtime').max=frame
 let E0=r.d0.E
 plot('energy',[['#edbc79',r.frames.map(f=>[f.t,(f.d.E-E0)/(Math.abs(E0)||1)])]],['t / d','ΔE / |E₀|'])
 plot('section',[['#80cedc',r.section]],['x / au','vx / au d⁻¹'],true)
 if(r.lyap)$('#analysis').innerHTML=metric('λ ('+fmt(r.lyap[1],3)+' d)',exp(r.lyap[0]),'d⁻¹')+small(T('初始位移 10⁻⁸ au，每 50 步重归一。有限时间增长率不能证明混沌。','Offset 10⁻⁸ au, reset every 50 steps. Finite time growth does not prove chaos.'))
 paint()
 }
 worker.postMessage(cfg)
}
function paint(){
 if(!result)return
 let c=$('#sim'),g=c.getContext('2d'),w=c.width,h=c.height,r=result,f=r.frames[frame],a=saved.input,R=1e-12
 $('#simtime').value=frame
 for(let j of r.frames)for(let q of j.x)R=Math.max(R,norm(q))
 const view=orbitCam(yaw,pitch,3.55/scale,w,h),map=x=>view.map(mul(x,1/R))
 g.fillStyle='#05090f';g.fillRect(0,0,w,h)
 for(let i=-10;i<=10;i++)for(let k of [0,1])path(g,[-1,1].map(m=>map(mul(k?[i/5,m*2,0]:[m*2,i/5,0],R))),'#a4c9df12')
 if(comparison)for(let i=0;i<comparison[0].x.length;i++)path(g,comparison.map(o=>map(o.x[i])),'#adb6c55a',2)
 let V=Math.max(...f.v.map(norm)),A=Math.max(...f.a.map(norm))
 for(let [i,p] of a.entries()){
 path(g,r.frames.slice(0,frame+1).map(o=>map(o.x[i])),p.color+'ce',2)
 let [x,y,z]=map(f.x[i]);if(z<0)continue
 g.fillStyle=p.color;g.beginPath();g.arc(x,y,Math.min(14,5+Math.pow(p.m,.25)*7),0,2*PI);g.fill();g.font='20px Manrope,sans-serif';g.fillText(name(p.id),x+12,y-9)
 if(vector)for(let [v,M,col] of [[f.v[i],V,'#6ae0ed'],[f.a[i],A,'#f1ba6e']]){
 if(!M)continue
 let [b,c]=map(add(f.x[i],mul(v,.32*R/M))),d=Math.atan2(c-y,b-x)
 if(Math.hypot(x-b,y-c)>4)path(g,[[x,y],[b,c],[b-10*cos(d+.5),c-10*sin(d+.5)],[b,c],[b-10*cos(d-.5),c-10*sin(d-.5)]],col,2)
 }}
 g.fillStyle='#dce4ed';g.font='20px monospace';g.fillText('t = '+fmt(f.t,5)+' d',26,37);g.fillText('R = '+R.toPrecision(4)+' au',26,h-25)
 let l=norm(r.d0.L),warn=r.stop==='contact'?T('检测到接触，已停算。末帧能量取接触前。','Contact detected. Last energy precedes contact.'):r.stop?T('达到步数或数值边界，结果截断。','Step or numeric limit.'):''
 $('#diag').innerHTML='<div class="gold">'+warn+'</div>'+pair(metric('E',exp(f.d.E),'M☉ au²/d²')+metric('U',exp(f.d.U),'M☉ au²/d²')+metric('|L|',exp(norm(f.d.L)),'M☉ au²/d'),metric('max |ΔE/E₀|',exp(r.error))+metric('|ΔL| / |L₀|',l>1e-22?exp(norm(sub(f.d.L,r.d0.L))/l):'—')+metric(T('步数','Steps'),fmt(r.steps)))
}
function drawScan(){
 $('#analysis').innerHTML=canvas('scanplot',880,300)+small(T('横轴为相对初速度倍率 0.60 到 1.65，纵轴为中心质量倍率 0.45 到 1.55。蓝色为末态二体比能负，金色为正，红色为接触，灰色为步数超限。只诊断有限时段。','Relative speed 0.60 to 1.65, mass 0.45 to 1.55. Blue and gold denote negative and positive final pair energy, red contact, grey incomplete. Finite time only.'))
 let g=$('#scanplot').getContext('2d')
 scan.rows.forEach(({E,stop},i)=>{g.fillStyle=stop?(stop==='contact'?'#d25353':'#3b444f'):E>=0?'#e3ae65':'#327798';g.fillRect(i%22*40,275-Math.floor(i/22)*25,38,23)})
}
export function labAction(a){
 if(a==='restart')return lab()
 if(a==='replay'&&result){if(play){clearInterval(play);play=null;return}if(frame>=result.frames.length-1)frame=0;play=setInterval(()=>{frame=Math.min(frame+3,result.frames.length-1);paint();if(frame===result.frames.length-1){clearInterval(play);play=null}},35)}
 if(a==='vec'){vector=!vector;paint()}
 if(['calc','lyap','scan'].includes(a))run(a)
 if(a==='baseline'&&result){comparison=result.frames;note(T('已保留灰色轨迹','Reference pinned in grey'));paint()}
 if(a==='exportlab'&&result)saveJSON('SOLARIS_Nbody',{units:'au d solar GM ratio',saved,result,scan})
 if(['addmass','remove','kep'].includes(a)){
 read()
 if(a==='addmass'){if(input.length>=20)return note('N ≤ 20');let m=3e-7;input.push({...body('X'+input.length,m,[],[],1e-6,'#95d9de'),...elements(input[0],1.2,.05,0,m)});idx=input.length-1}
 if(a==='remove'){if(input.length<=2)return note('N ≥ 2');input.splice(idx,1);idx=0}
 if(a==='kep')Object.assign(input[idx],elements(input[0],get('axis'),get('ecc'),get('inc'),input[idx].m))
 edit();run()
 }}
export function labChange(e,live){let {id,value:v}=e.target;if(id==='simtime'&&result){frame=+v;paint();return}
 if(live)return
 if(id==='preset'){scenario=v;lab()}
 if(id==='who'){read();idx=+v;edit()}
}
