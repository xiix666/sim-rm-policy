from browser_config import edge_path
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=edge_path)
    p=b.new_page()
    p.goto(Path('RM27.html').resolve().as_uri())
    ev=p.evaluate
    for mirror in [0,1]:
        for pair in [[[5.55,1.55],[4.95,.75]],[[6.75,.75],[5.55,.75]],[[6.8,1.55],[5.4,1.55]],[[8.4,1],[6.4,3]],[[6.8,.55],[5.45,.55],1],[[6.8,1.55],[5.45,1.55],2]]:
            result=ev("""([side,pair])=>{
              fresh(defaults,27)
              const R=now().robots,xy=(x,y)=>pointAt(side,x,y)
              for(const r of R)Object.assign(r,{auto:false,path:[],ammo:0,aim:'不射击'})
              const ids=[2,5],goal=[xy(6.4,3),xy(8.4,1)]
              ids.forEach((i,j)=>{
                const r=R[i];[r.x,r.y]=xy(...pair[j]);r.lane=2
                if(pair[2]!==j+1)r.path=route(r,...goal[j],i)||[]
                else goal[j]=[r.x,r.y]
              })
              seek(180)
              if(!F.every(f=>separated(f.robots)))throw Error('overlap')
              return ids.map((i,j)=>{
                const reached=F.findIndex(f=>Math.hypot(f.robots[i].x-goal[j][0],f.robots[i].y-goal[j][1])<.01)
                const r=now().robots[i]
                return [reached,round(r.x),round(r.y)]
              })
            }""",[mirror,pair])
            assert all(t>=0 for t,x,y in result),(mirror,pair,result)
    assert ev("""()=>{
      for(const k of [0,1]){
        fresh(defaults,27)
        const f=now(),r=f.robots[k*4+1],target=9-k
        Object.assign(r,{v:0,path:[],still:4})
        for(const [x,y] of [[13.35,10.6],[13.6,11.65],[12,11]]){
          ;[r.x,r.y]=pointAt(k,x,y)
          if(objectiveTarget(f,r,k*4+1,5.8)!==target)return false
        }
        ;[r.x,r.y]=pointAt(k,14.6,10.5)
        if(objectiveTarget(f,r,k*4+1,5.8)!==-1)return false
        r.aim='前哨站'
        if(objectiveTarget(f,r,k*4+1,5.8)!==target)return false
      }
      return true
    }""")
    assert ev("""()=>{
      fresh(defaults,27)
      const f=now(),r=f.robots[0]
      ;[r.x,r.y]=worksite(0)
      j=0
      Object.assign(r,{progress:100,assemblyTicks:100,shieldAt:0})
      render()
      if(!$('spec').textContent.includes('35.0 秒'))return false
      Object.assign(r,{assemblyTicks:451,shieldAt:-1})
      render()
      return $('spec').textContent.includes('无敌已用完')
    }""")
    b.close()
