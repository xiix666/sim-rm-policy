"""Learn observable 5-second movement choices, not hidden player orders."""
import sqlite3,sys,json
from pathlib import Path
import numpy as np

db=sqlite3.connect(Path(sys.argv[1]).resolve().as_uri()+'?mode=ro',uri=True)
games=dict(db.execute('select game_id, 场次号%5 from matches'))
g,i,t,x,y,h,m,shots=np.array(db.execute("""
select game_id,robot_id,时刻秒,x,y,当前血量,最大血量,
coalesce(累计17mm发弹,0)+coalesce(累计42mm发弹,0)
from timeseries where robot_id%100 in (1,2,3,4,7)
and 当前血量>0 and 最大血量>0 and x between 0 and 28 and y between 0 and 15 and x+y>0
order by game_id,robot_id,时刻秒""").fetchall(),dtype=float).T
x=np.where(i>100,28-x,x)
y=np.where(i>100,15-y,y)
links=(np.diff(g)==0)&(np.diff(i)==0)&(np.diff(t)==1)&(np.hypot(np.diff(x),np.diff(y))<=3)
k=np.flatnonzero(np.lib.stride_tricks.sliding_window_view(links,7).all(axis=1))+2
test=np.array([games[a]==0 for a in g[k]])
dx=x[k+5]-x[k]
dy=y[k+5]-y[k]
# Advance, retreat, reposition, hold. Condition on prior contact only.
a=np.select([dx>1.5,dx< -1.5,np.hypot(dx,dy)>1],[0,1,2],3)
contact=(shots[k]>shots[k-2])|(h[k]<h[k-2])
role=np.searchsorted([1,2,3,4,7],i[k]%100)
s=(((role*3+np.minimum(t[k]//140,2).astype(int))*3+np.digitize(x[k],[8,17]))*2+(h[k]<.4*m[k]))*2+contact
def counts(index,size):
    return np.bincount((index*4+a)[~test],minlength=size*4).reshape(size,4)
base=counts(role,5)+1
base=base/base.sum(1,keepdims=True)
p=counts(s,180)+40*np.repeat(base,36,axis=0)
p/=p.sum(1,keepdims=True)
for model in (base[role[test]],p[s[test]]):
    print('held out log loss',-np.log(model[np.arange(test.sum()),a[test]]).mean())
print(len(k),test.sum(),base)
# One sample per forward crossing, independent of time spent on the flank.
# Transfer relative preference only. The old field has no 2027 tunnel labels.
outer=[]
response=[]
for r in range(5):
    tr=(role==r)&~test
    crossing=k[tr&(x[k]<8)&(x[k+1]>=8)]
    outer.append(round(float((1+(abs(y[crossing+1]-7.5)>3.75).sum())/(2+len(crossing))),5))
    # Return fire within 1/2/3 seconds after an isolated hit while previously silent.
    hit=k[tr&(h[k]<h[k-1])&(shots[k]==shots[k-2])]
    response.append([round(float((1+(shots[hit+d]>shots[hit]).sum())/(2+len(hit))),5) for d in (1,2,3)])
print('outer',outer,'response',response)
Path('intent.json').write_text(json.dumps(dict(train=int((~test).sum()),test=int(test.sum()),
    policy=p.round(6).tolist(),outer=outer,response=response)))
