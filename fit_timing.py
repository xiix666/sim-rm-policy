"""Extract empirical 2026 assembly and consecutive rune arm statistics."""
import sqlite3,sys,re,json
from collections import defaultdict
import numpy as np
from pathlib import Path
db=sqlite3.connect(Path(sys.argv[1]).resolve().as_uri()+'?mode=ro',uri=True)
data=defaultdict(list)
last={}
for g,k,t,event,kind,value,note in db.execute("select game_id,阵营,时刻秒,事件类型,类别,数值,备注 from events where 事件类型 in ('装配成功','能量机关') order by game_id,阵营,时刻秒,rowid"):
    if event=='装配成功':
        if value and value>0:data[kind].append(value)
        continue
    arm=int(float(re.search('arm_cnt=([0-9.]+)',note)[1]))
    tag='small' if '1.0' in kind else 'big'
    if tag=='big' and 1<=value<=10:data['ring'].append(value)
    key=g,k,tag
    prev,at,start=last.get(key,(0,t,t))
    if arm==prev+1 and arm>1:
        data[tag].append(t-at)
        if arm==5:data[tag+'Span'].append(t-start)
    else:start=t
    last[key]=arm,t,start
out={}
for k,v in sorted(data.items()):
    q=np.percentile(v,range(5,100,5)).round(2).tolist()
    print(k,len(v),q)
    out[k]=q
out['ringCDF']=[float(np.mean(np.array(data['ring'])<=i)) for i in range(1,11)]
Path('timing.json').write_text(json.dumps(out,ensure_ascii=False),encoding='utf8')
