"""Build offline SolarIS mission arrays, then check precision at all source epochs."""
from pathlib import Path
from datetime import date
import re,sys,hashlib,json,math,statistics
from cache import JOBS,query,localfile,validate
ROOT=Path(__file__).resolve().parent
OUT=ROOT.parent.parent/'dist'/'missions.json'
nasa="https://science.nasa.gov/mission/"
missions=[]
def add(id,name,zh,source,milestones,note='',noteEn='',forecast=None,refs=()):
    events=[v.split('|') for v in milestones.strip().splitlines()]
    for e in events:
        assert len(e)==4
        date.fromisoformat(e[0])
    assert events==sorted(events)
    src=source if source.startswith('https://') else nasa+source+'/'
    if not note:
        note='仅有历史事件，未接入航天器状态矢量。'
        noteEn='Historical events only. No state vectors.'
    missions.append(dict(id=id,name=name,zh=zh,source=src,events=events,note=note,noteEn=noteEn,forecastSince=forecast,additionalSources=list(refs),samples=[]))

add('voyager1','Voyager 1','旅行者一号','voyager/voyager-1','''
1977-09-05|earth|从卡纳维拉尔角升空|Launch from Cape Canaveral
1979-03-05|jupiter|飞掠木星|Jupiter flyby
1980-11-12|saturn|飞掠土星|Saturn flyby
1990-02-14|earth|拍摄《暗淡蓝点》|Pale Blue Dot portrait
2012-08-25|sun|穿越日球层顶|Heliopause crossing
''','15 天间隔。1981 年前用近似拼接圆锥曲线，1992 年 4 月后为外推。','15 d spacing. Approximate patched conics before 1981, extrapolated after April 1992.','1992-04-25',['https://www.nasa.gov/history/45-years-ago-voyager-1-begins-its-epic-journey-to-the-outer-planets-and-beyond/','https://science.nasa.gov/resource/voyager-1s-pale-blue-dot/'])
add('voyager2','Voyager 2','旅行者二号','voyager/voyager-2','''
1977-08-20|earth|发射|Launch
1979-07-09|jupiter|飞掠木星|Jupiter flyby
1981-08-26|saturn|飞掠土星|Saturn flyby UTC
1986-01-24|uranus|飞掠天王星|Uranus flyby
1989-08-25|neptune|飞掠海王星|Neptune flyby
2018-11-05|sun|穿越日球层顶|Heliopause crossing
''','5 天间隔。海王星飞掠前后为拼接圆锥曲线与跟踪拟合的交界，1992 年 10 月后为外推。','5 d spacing. Patched conics until 29 Aug 1989, then tracking fit. Extrapolated after October 1992.','1992-10-31',['https://www.jpl.nasa.gov/missions/voyager-2/','https://science.nasa.gov/wp-content/uploads/2023/09/DSC_monograph24.pdf#page=129'])
add('cassini','Cassini','卡西尼号','cassini/quick-facts','''
1997-10-15|earth|发射|Launch
1998-04-26|venus|第一次金星引力助推|First Venus assist
1999-06-24|venus|第二次金星引力助推|Second Venus assist
1999-08-18|earth|地球引力助推|Earth assist
2000-12-30|jupiter|木星引力助推|Jupiter assist
2004-07-01|saturn|进入土星轨道|Saturn orbit insertion
2005-01-14|titan|惠更斯号降落土卫六|Huygens lands on Titan
2017-09-15|saturn|进入土星大气|Atmospheric entry at Saturn
''','12 小时间隔。卡西尼轨道器的导航重建，细节不足以定位近拱点与卫星飞掠。惠更斯号仅列事件。','12 h spacing. Orbiter reconstruction, coarse at periapses and moon flybys. Huygens is an event only.',refs=[nasa+'cassini/'])
add('juno','Juno','朱诺号','juno','''
2011-08-05|earth|发射|Launch
2013-10-09|earth|地球引力助推|Earth assist
2016-07-05|jupiter|进入木星轨道|Jupiter orbit insertion UTC
2021-06-07|ganymede|飞掠木卫三|Ganymede flyby
2022-09-29|europa|飞掠木卫二|Europa flyby
2023-12-30|io|飞掠木卫一|Io flyby
''','12 小时间隔。木星近拱点与卫星飞掠欠采样，不能据此量取最近距离。','12 h spacing. Perijove and moon flybys are undersampled. Do not use to measure closest approach.')
add('newhorizons','New Horizons','新视野号','new-horizons','''
2006-01-19|earth|发射|Launch
2007-02-28|jupiter|木星引力助推|Jupiter assist
2015-07-14|pluto|飞掠冥王星与卡戎|Pluto and Charon flyby
2019-01-01|sun|飞掠柯伊伯带天体 Arrokoth|Arrokoth flyby
2024-10-01|sun|日心距离达到 60 AU|Reached 60 AU from the Sun
''','5 天间隔。任务导航解的拼接，适合巡航轨道展示，无法解析近飞细节。','5 d spacing. Merged navigation solutions for cruise visualization. Flybys are not resolved.')
add('parker','Parker Solar Probe','帕克太阳探测器','parker-solar-probe','''
2018-08-12|earth|发射|Launch
2018-10-03|venus|第一次金星引力助推|First Venus assist
2018-11-06|sun|第一次通过近日点|First perihelion
2021-04-28|sun|首次穿入日冕|First crossing into the corona
2024-11-06|venus|第七次金星引力助推|Seventh Venus assist
2024-12-24|sun|创纪录的近日点飞越|Record close approach to the Sun
''','12 小时间隔。跟踪拟合，近日点附近的极值仅供示意。','12 h spacing. Tracking fit. Extrema near perihelion are illustrative.',refs=['https://science.nasa.gov/svs/animation-nasas-parker-solar-probe-enters-solar-atmosphere/','https://science.nasa.gov/svs/parker-solar-probe-humanitys-closest-encounter-with-the-sun/'])
add('pioneer10','Pioneer 10','先驱者十号','pioneer-10','''
1972-03-03|earth|发射，按世界时|Launch UTC
1973-12-04|jupiter|飞掠木星|Jupiter flyby
1983-06-13|neptune|跨越海王星公转轨道的距离|Crossed the orbital distance of Neptune
2003-01-23|earth|地球收到最后一次信号|Final signal received on Earth
''','10 天间隔。旧导航解沿用 DE118 时代模型，仅作历史示意。','10 d spacing. Legacy DE118 era trajectory for historical context only.')
add('pioneer11','Pioneer 11','先驱者十一号','pioneer-11','''
1973-04-06|earth|发射|Launch
1974-12-03|jupiter|飞掠木星|Jupiter flyby
1979-09-01|saturn|首次近距离探访土星|First Saturn flyby
1995-09-30|earth|科学运行结束|Science operations end
''','7 天间隔。旧导航解沿用 DE118 时代模型，仅作历史示意。','7 d spacing. Legacy DE118 era trajectory for historical context only.')
add('webb','James Webb','韦布空间望远镜','webb','''
2021-12-25|earth|随阿丽亚娜五号升空|Ariane 5 launch
2022-01-24|earth|进入日地 L₂ 附近的晕轨道|Halo orbit insertion near Sun–Earth L₂
''','2 天间隔。戈达德飞行动力学团队重建的轨道。','2 d spacing. Reconstructed by Goddard Flight Dynamics Facility.',refs=['https://science.nasa.gov/blogs/webb/2022/01/24/orbital-insertion-burn-a-success-webb-arrives-at-l2/'])
add('iss','ISS','国际空间站','https://www.nasa.gov/international-space-station/unity-module/','''
1998-11-20|earth|曙光号功能货舱发射|Zarya module launch
1998-12-06|earth|团结号与曙光号对接|Unity and Zarya joined
2024-01-01|earth|近地轨道回放窗口|Low Earth orbit replay window
''','2024 年 1 月 1 日 TDB 单日，间隔 3 分钟。基于两行轨道根数，非实时定位。','3 min spacing on 1 Jan 2024 TDB only. Historical TLE solution, no live tracking.')
add('hubble','Hubble','哈勃空间望远镜','hubble/observatory/missions-to-hubble/deployment','''
1990-04-24|earth|发现号航天飞机升空|Launch on Discovery
1990-04-25|earth|入轨部署|Deployment
2024-01-01|earth|近地轨道回放窗口|Low Earth orbit replay window
''','2024 年 1 月 1 日 TDB 单日，间隔 3 分钟。基于两行轨道根数，非实时定位。','3 min spacing on 1 Jan 2024 TDB only. Historical TLE solution, no live tracking.')
add('apollo11','Apollo 11','阿波罗十一号','https://www.nasa.gov/mission/apollo-11/','''
1969-07-16|earth|土星五号发射|Saturn V launch
1969-07-20|moon|鹰号着陆静海|Eagle lands at Tranquility Base
1969-07-24|earth|指令舱溅落太平洋|Command module splashdown
''')
add('curiosity','Curiosity','好奇号','msl-curiosity','''
2011-11-26|earth|发射|Launch
2012-08-06|mars|着陆盖尔陨石坑|Gale crater landing
''')
add('perseverance','Perseverance','毅力号','mars-2020-perseverance','''
2020-07-30|earth|发射|Launch
2021-02-18|mars|着陆杰泽罗陨石坑|Jezero crater landing
''')

def midpoint_error(r):
    """Drop one internal state and compare cubic Hermite with it.
    Diagnostic at twice the original step, not an accuracy guarantee."""
    err=[]
    for a,b,c in zip(r,r[1:],r[2:]):
        dt=(c[0]-a[0])*86400
        pos=[(a[i]+c[i])/2+(a[i+3]-c[i+3])*dt/8 for i in [1,2,3]]
        err.append(math.dist(pos,b[1:4]))
    return dict(medianKm=statistics.median(err),maxKm=max(err))

def extract(cache):
    stats={}
    for m in missions:
        id=m['id']
        if id not in JOBS: continue
        raw=localfile(cache,id).read_bytes()
        data=json.loads(raw)
        ephem=validate(data)
        target=re.search(r'Target body name: [^\n]+',ephem)[0]
        assert f'({JOBS[id][0]})' in target
        m['trajectorySource']=query(JOBS[id])
        m['kernel']=re.search(r'\{source: ([^}]+)',target)[1]
        m['step']=JOBS[id][3]
        m['apiVersion']=data['signature']['version']
        m['revision']=re.search(r'Revised:\s*(.+?\d{4})',ephem)[1]
        m['frame']='Sun center · J2000 ecliptic · geometric · JD TDB · km, km/s'
        unrounded=[]
        for line in ephem.split('$$SOE')[1].split('$$EOE')[0].strip().splitlines():
            parts=line.split(',')
            raw_state=[float(parts[0])]+list(map(float,parts[2:8]))
            assert len(raw_state)==7 and all(map(math.isfinite,raw_state))
            unrounded.append(raw_state)
            m['samples'].append([raw_state[0]]+[round(q,3) for q in raw_state[1:4]]+[round(q,7) for q in raw_state[4:]])
        r=m['samples']
        assert all(a[0]<b[0] for a,b in zip(r,r[1:]))
        dp=max(math.dist(a[1:4],b[1:4]) for a,b in zip(r,unrounded))
        dv=max(math.dist(a[4:],b[4:]) for a,b in zip(r,unrounded))
        assert dp<0.00088 and dv<8.8e-8
        stats[id]=dict(target=target,apiVersion=m['apiVersion'],revision=m['revision'],source=m['trajectorySource'],
                       rawSHA256=hashlib.sha256(raw).hexdigest(),count=len(r),firstTDB=r[0][0],lastTDB=r[-1][0],
                       maxPositionRoundingKm=dp,maxVelocityRoundingKmS=dv,leaveOneOutHermite=midpoint_error(r))
    out=json.dumps(missions,ensure_ascii=False,separators=(',',':'),allow_nan=False).encode()
    assert len(out)<4_000_000
    assert json.loads(out)==missions
    OUT.write_bytes(out)
    (ROOT/'audit.json').write_text(json.dumps(dict(missionsSha256=hashlib.sha256(out).hexdigest(),metrics=stats),indent=2)+'\n')
    print('bytes',len(out),'missions',len(missions),'dates',sum(len(m['events']) for m in missions),'states',sum(len(m['samples']) for m in missions))
if __name__=='__main__': extract(Path(sys.argv[1]))
