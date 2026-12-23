"""RMUC 2026. Same-second, single active shooter proxy, no shooter id in event log."""
import sqlite3,sys,numpy as np
from pathlib import Path
db=sqlite3.connect(Path(sys.argv[1]).resolve().as_uri()+'?mode=ro',uri=True)
events=db.execute("""select distinct game_id,时刻秒,阵营,事件类型 from events where 事件类型='能量机关'
or (事件类型='受击' and 机器人类型='前哨站' and 类别='17mm')""")
keys={(g,t,(s=='蓝')^(kind=='受击'),kind) for g,t,s,kind in events}
shots={}
last={}
for g,t,i,x,y,a in db.execute("""select game_id,时刻秒,robot_id,x,y,累计17mm发弹 from timeseries
where robot_id%100 in(3,4,7) and 当前血量>0 and x*y>0 order by game_id,robot_id,时刻秒"""):
    if i>100:x,y=28-x,15-y
    prev=last.get((g,i))
    last[g,i]=(t,x,y,a)
    if prev and t-prev[0]==1 and a>prev[3]:
        shots.setdefault((g,t,i>100),[]).append((x,y,np.hypot(x-prev[1],y-prev[2])))
for kind in ('能量机关','受击'):
    sample=np.array([shots[g,t,b][0] for g,t,b,k in keys if k==kind and len(shots.get((g,t,b),[]))==1])
    print(kind,len(sample),np.median(sample,axis=0),np.mean(sample[:,2]<.3))

