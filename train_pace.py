"""Tabular offline RL on RMUC 2026 official timeseries. Source https://bbs.robomaster.com/article/1936220"""
import sqlite3,sys,json
from pathlib import Path
import numpy as np
db=sqlite3.connect(Path(sys.argv[1]).resolve().as_uri()+'?mode=ro',uri=True)
games=dict(db.execute('select game_id, 场次号%5 from matches'))
data=np.asarray(db.execute("""select game_id,robot_id,时刻秒,x,y,当前血量,最大血量 from timeseries
where robot_id%100 in (2,3,4,7) and 当前血量>0 and 最大血量>0 and x between 0 and 28 and y between 0 and 15 and x+y>0
order by game_id,robot_id,时刻秒""").fetchall(),dtype=float)
g,i,t,x,y,h,m=data.T
speed=np.hypot(np.diff(x),np.diff(y))
valid=(np.diff(g)==0)&(np.diff(i)==0)&(np.diff(t)==1)&(speed<=3)
k=np.where(valid[1:]&valid[:-1])[0]+1
test=np.array([games[a]==0 for a in g[k]])
def state(j):
 return (((np.searchsorted([2,3,4,7],i[j]%100)*3+np.minimum(t[j]//140,2).astype(int))*2+(h[j]<.4*m[j]))*3+np.digitize(speed[j-1],[.15,1.2]))
s,a,ns=state(k),np.digitize(speed[k],[.15,1.2]),state(k+1)
N=72
def count(mask):
 return np.bincount(s[mask]*3+a[mask],minlength=N*3).reshape(N,3)
cnt=count(~test)
prob=(cnt+1)/(cnt.sum(1,keepdims=True)+3)
# Penalize HP loss, regularize towards supported actions and avoid extrapolation.
tr=~test
ix=(s*3+a)[tr]
P=np.bincount(ix*N+ns[tr],minlength=N*3*N).reshape(N,3,N)/np.maximum(cnt[:,:,None],1)
reward=np.bincount(ix,weights=np.clip((h[k+1]-h[k])/m[k],-1,0)[tr],minlength=N*3).reshape(N,3)/np.maximum(cnt,1)
q=np.zeros_like(reward)
for _ in range(60):
 v=np.log((prob*np.exp(q/.15)).sum(1))*.15
 q=reward+.85*(P@v)-.02/np.sqrt(cnt+1)
policy=prob*np.exp(q/.15)
policy/=policy.sum(1,keepdims=True)
report=dict(source='https://bbs.robomaster.com/article/1936220',train_games=sum(bool(v) for v in games.values()),test_games=sum(not v for v in games.values()),train=int(tr.sum()),test=int(test.sum()),test_accuracy=float((policy[s[test]].argmax(1)==a[test]).mean()),majority=float(np.bincount(a[test]).max()/test.sum()))
print(report)
Path(__file__).with_name('pace.json').write_text(json.dumps(dict(report=report,policy=policy.round(6).tolist()),indent=1))

