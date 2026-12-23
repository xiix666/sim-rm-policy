"""Fit 5-second movement windows and speed quantiles from RMUC timeseries."""
import json, math, sqlite3, sys, statistics
from collections import defaultdict
from pathlib import Path

def fit(path):
    db=sqlite3.connect(path.resolve().as_uri()+'?mode=ro',uri=True)
    speeds=defaultdict(list)
    counts=defaultdict(int)
    last={}
    for game,robot,t,x,y,hp in db.execute(
        'SELECT game_id,robot_id,时刻秒,x,y,当前血量 FROM timeseries '
        'WHERE robot_id IN (3,4,7,103,104,107) ORDER BY game_id,robot_id,时刻秒'):
        key=game,robot
        if None in (x,y,hp) or hp<=0 or not (0<=x<=28 and 0<=y<=15):
            last.pop(key,None)
            continue
        if key not in last:
            last[key]=(t,x,y)
            continue
        t0,a,b=last[key]
        if t-t0<5:continue
        last[key]=(t,x,y)
        if t-t0!=5:continue
        role=robot%100
        v=math.hypot(x-a,y-b)/5
        if v>3:continue
        counts[role]+=1
        if v>=.1:speeds[role].append(v)
    db.close()
    return {str(k):dict(samples=n,moving=len(speeds[k])/n,
                        median=statistics.median(speeds[k])) for k,n in counts.items()
            if n>=20 and speeds[k]}

if __name__=='__main__':
    data=fit(Path(sys.argv[1]))
    if not data:raise SystemExit('没有足够的有效轨迹')
    Path(__file__).with_name('motion.json').write_text(json.dumps(data,indent=2))
    print(data)

