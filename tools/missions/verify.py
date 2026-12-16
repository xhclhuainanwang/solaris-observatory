"""Offline verification. Requires the compact product and audit, no network."""
from pathlib import Path
from hashlib import sha256
from datetime import date
from math import isfinite, dist
import json
from build import ROOT,OUT,midpoint_error

report=json.loads((ROOT/'audit.json').read_bytes())
archive=OUT.read_bytes()
assert sha256(archive).hexdigest()==report['missionsSha256']
missions=json.loads(archive)
assert len({m['id'] for m in missions})==len(missions)==14
count=0
events=0
for m in missions:
    samples=m['samples']
    timeline=[date.fromisoformat(v[0]) for v in m['events']]
    assert sorted(timeline)==timeline
    assert all(len(e)==4 for e in m['events'])
    events+=len(timeline)
    if not samples:
        assert m['id'] in ('apollo11','perseverance','curiosity')
        continue
    rec=report['metrics'][m['id']]
    assert rec['count']==len(samples)
    assert samples[0][0]==rec['firstTDB'] and samples[-1][0]==rec['lastTDB']
    assert all(len(s)==7 and all(map(isfinite,s)) for s in samples)
    dt,unit=m['step'].split()
    sec=int(dt)*{'m':60,'h':3600,'d':86400}[unit]
    assert all(abs((b[0]-a[0])*86400-sec)<0.0002 for a,b in zip(samples,samples[1:]))
    actual=midpoint_error(samples)
    assert all(abs(v-rec['leaveOneOutHermite'][k])<1e-6 for k,v in actual.items())
    assert rec['maxPositionRoundingKm']<0.00088 and rec['maxVelocityRoundingKmS']<8.8e-8
    count+=len(samples)
print('Verified',len(missions),'missions,',events,'timeline entries,',count,'samples')
