from browser_config import edge_path
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=edge_path)
    p=b.new_page()
    p.goto(Path('RM27.html').resolve().as_uri())
    ev=p.evaluate
    assert ev("""()=>{
      fresh(defaults,27)
      const f=now(),r=f.robots[3]
      Object.assign(r,{x:5,y:7,heat:120})
      function stats(t){
        let e=effects(r,3,t)
        return [attributes(r,3,t).power,actualCooling(r,3,e),e.expose,e.def].join()
      }
      if(stats(0)!=='150,10,25,0')return false
      if(!posture(r,1,false,10)||stats(10)!=='50,90,25,0'||posture(r,2,false,59))return false
      if(!posture(r,2,false,60)||stats(60)!=='50,10,0,50')return false
      if(!posture(r,2,true,110)||stats(110)!=='50,10,0,99')return false
      for(let t=111;t<=261;t++)robotTick(f,r,3,t)
      if(r.enhanced||posture(r,2,true,262))return false
      return posture(r,1,true,265)&&r.heat===0
    }""")
    assert ev("""()=>{
      for(const i of [0,4]){
        fresh(defaults,27)
        const f=now(),r=f.robots[i],k=i>>2,v=f.teams[k]
        ;[r.x,r.y]=worksite(i)
        if(zone(r,i)!=='装配区'||immune(r,i,1)||terrain(r.x,r.y)!==0)return false
        v.order='112';v.durations=[30,15,20]
        for(let t=1;t<=930;t++){
          jobStep(r,i,t,v,f.events,f.robots)
          if(t<=750&&!immune(r,i,t))return false
          if(t>750&&immune(r,i,t))return false
          if(t===600&&r.assemblyTicks!==300)return false
          if(t===800&&r.assemblyTicks!==0)return false
          if(t===415){const count=r.assemblyTicks; r.x+=1
            if(immune(r,i,t))return false
            r.x-=1
            if(r.assemblyTicks!==count)return false}
        }
      }
      return true
    }""")
    assert ev("""()=>{
      for(const side of [0,1]){
        fresh(defaults,27)
        const f=now(),k=1-side,v=f.teams[k],r=f.robots[4*side],c=f.robots[4*side+1]
        Object.assign(r,{installed:true,deployed:true})
        const id=10+k
        hitStructure(f,4*side,id,200)
        if(v.base!==10000||objectiveTarget(f,r,4*side,7)===id)return false
        ;[c.x,c.y]=pointAt(k,11,3.75)
        for(let t=1;t<=50;t++)controlTick(f,t)
        if(!v.temp||v.post!==1000||objectiveTarget(f,r,4*side,7)!==id)return false
        hitStructure(f,4*side,id,200)
        if(v.base!==9800)return false
        c.x=5;c.y=5
        for(let t=51;t<=100;t++)controlTick(f,t)
        if(!protectedBase(v,k))return false
        hitStructure(f,4*side,id,200,true)
        if(v.base!==9600)return false
      }
      return true
    }""")
    assert ev("""()=>{
      const a={x:11,y:2.5},b={x:11,y:2.7}
      if(!terrainTransit(a,b)||!terrainTransit({...a,deck:'跳跃'},b))return false
      for(const [x,y] of [[6,1],[9.3,2],[14,.5],[14,1.5],[2.8,12.3]])if(!fireLocked({x,y}))return false
      fresh(defaults,27)
      const f=now(),r=f.robots[3],enemy=f.robots[5]
      Object.assign(r,{x:5,y:6,ammo:20,crossing:true,aim:'敌方3号'})
      Object.assign(enemy,{x:6,y:6})
      battle(f,10)
      if(r.ammo!==20||r.shot===10)return false
      r.crossing=false;battle(f,11)
      return r.shot===11
    }""")
    print('OK')
    b.close()
