"""Compare actual browser-module outputs against CSPICE evaluating DE440s directly."""
from pathlib import Path
import hashlib,json,sys,subprocess
import numpy as np
import spiceypy as spice
from pack import HERE, SHA256
TGT = {'sun':10,'mercury':199,'venus':299,'earth':399,'moon':301,'emb':3,
       'mars':4,'jupiter':5,'saturn':6,'uranus':7,'neptune':8,'pluto':9}
path=Path(sys.argv[1]).resolve()
assert hashlib.sha256(path.read_bytes()).hexdigest()==SHA256
spice.furnsh(str(path))
start,end=2396752.5,2506352.5
# Every 4d boundary also covers all 8d, 16d and 32d boundaries.
ticks=np.arange(start,end+1,4)
dates=np.unique(np.r_[ticks, np.nextafter(ticks[1:],-np.inf),2451545.0,
                      np.random.default_rng(440).uniform(start,end,8192)])
params=json.dumps({'dates':dates.tolist(),'targets':list(TGT)}).encode()
raw=subprocess.check_output(['node',str(HERE/'sample.mjs')],input=params)
app=np.frombuffer(raw,'<f8').reshape(len(TGT),len(dates),6)
epochs=(dates-2451545.)*86400.
ref={}
for i,(name,ident) in enumerate(TGT.items()):
    native=np.array([spice.spkgeo(ident,et,'ECLIPJ2000',0)[0] for et in epochs])
    assert np.all(np.isfinite(app[i]))
    diff=app[i]-native
    pos=np.linalg.norm(diff[:,:3],axis=1)*1e6 # km -> mm
    vel=np.linalg.norm(diff[:,3:],axis=1)*1e9 # km/s -> um/s
    ref[name]=(np.median(pos),np.max(pos),np.median(vel),np.max(vel))
    print(name,*ref[name],flush=True)
spice.kclear()
def row(vals):
    return ' | '.join(f'{v:.6g}' for v in vals)
lines=['# SOLARIS · DE440s 星历缓存交叉验证','',
       f'在相同 TDB 时刻，将网站原版 JavaScript 的几何状态向量与 {spice.tkvrsn("TOOLKIT")} 对原始 SPK 文件的 spkgeo 结果比较。两者均采用太阳系质心原点和 ECLIPJ2000 轴。未加观测光行时或光行差。','',
       f'每个目标验证 {len(dates):,} 个历元，共 {len(TGT)*len(dates):,} 个六维状态。样本包括全部 4 日记录边界、非起点边界之前的相邻双精度 JD、J2000 和 8,192 个固定种子为 440 的均匀随机时刻。节点覆盖原文件的 8 日、16 日和 32 日边界。另检验未初始化、非法目标、超界时刻和重复初始化行为。','',
       '| 目标 | NAIF ID | 位置中位数 mm | 位置最大值 mm | 速度中位数 μm/s | 速度最大值 μm/s |',
       '|---|---:|---:|---:|---:|---:|']
for name,values in ref.items():
    lines.append(f'| {name} | {TGT[name]} | {row(values)} |')
worst=np.max(np.array(list(ref.values())),axis=0)
assert worst[1]<30 and worst[3]<5,'Numerical regression'
lines += ['',f'三维欧几里得残差峰值为 {worst[1]:.6g} mm 与 {worst[3]:.6g} μm/s。通过本项目 30 mm 与 5 μm/s 的缓存回归阈值。','',
          '**范围说明**　仅检验相同星历的压缩与求值误差，包括将双精度 JD 转为 CSPICE 所需的双精度 J2000 起算秒数时的舍入差异。这里的毫米残差不代表天体位置的绝对观测精度。时间转换、用户输入、视位置、轨道外推、行星中心与系统质心偏差均未计入。','',
          '原始文件与重现步骤见 [README.md](README.md)。']
(HERE/'validation.md').write_text('\n'.join(lines)+'\n',encoding='utf-8')
