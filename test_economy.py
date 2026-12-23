from browser_config import edge_path
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=edge_path)
    page = browser.new_page()
    page.goto(Path('RM27.html').resolve().as_uri())
    ev = page.evaluate
    assert ev("""()=>{
      $('order0').value='12321'
      fresh(defaults,27)
      const f=now(),v=f.teams[0],r=f.robots[0]
      if(v.order!=='12321'||v.total!==0)return false
      for(let t=1;t<=4200;t++)payday(v,t)
      if(v.gold!==1600||v.total!==1600)return false
      ;[r.x,r.y]=worksite(0)
      v.durations=[1,1,1]
      for(let t=1;t<=1230;t++)jobStep(r,0,t,v,f.events,f.robots)
      if(v.rates.join()!= '40,20,20,8,4'||v.level!==3||r.max!==600||r.level!==10)return false
      v.gold-=150
      v.payouts.fill(1300)
      payday(v,1300)
      render()
      return $('cash0').textContent==='1542 / 1692'&&!reward(v,4,1799)&&reward(v,4,1800)===40&&!reward(v,4,2300)
    }"""
    )
    assert ev("""()=>{
      fresh(defaults,27)
      const f=now(),[a,b]=f.teams
      
      armorTick(f,600);armorTick(f,1200)
      if(a.tokens!==2||reinforce(f,0,65,30))return false
      for(let j=0;j<10;j++)for(let i of [0,4]){
        f.teams[i>>2].fired++
        if(plateHit(f,i,1-(i>>2),[60+j,30])!==1)return false
      }
      if(!reinforce(f,0,65,30)||!reinforce(f,1,65,30)||a.tokens!==1)return false
      if(Math.abs(radius(a,b)-Math.sqrt(130*60/(3*Math.PI)))>1e-6)return false
      const d=liveValues(f,1200)
      if(d['0x020E/加固区域半径']!==29||d['0x0A05/自定义装甲 · 半径']!==29)return false
      if(plateHit(f,4,0,[65,30])!==.5||plateHit(f,4,0,[0,0])!==1.5)return false
      b.temp=true
      hitStructure(f,0,11,200,true)
      return b.base===9800
    }""")
    assert ev("""()=>{
      fresh(defaults,27)
      const f=now(),[a,b]=f.teams,R=f.robots
      for(const i of [0,4]){
        const v=f.teams[i>>2]
        v.order='1234'
        for(let d=1;d<=3;d++)reward(v,d,1200)
        ;[R[i].x,R[i].y]=worksite(i)
      }
      for(let t=1800;t<2700;t++){
        for(const i of [0,4])jobStep(R[i],i,t,f.teams[i>>2],f.events,R)
        if(R[0].job==='装配 4 级'&&R[0].progress&&R[4].job==='装配 4 级'&&R[4].progress)return false
      }
      return a.level===4&&b.level===4&&a.payouts[3]>=2199&&b.payouts[3]-a.payouts[3]>=299
    }""")
    assert ev("""()=>{
      fresh(defaults,27)
      const f=now(),v=f.teams[0],r=f.robots[0]
      ;[r.x,r.y]=worksite(0)
      const step=t=>jobStep(r,0,t,v,f.events,f.robots)
      step(1);r.x+=1
      for(let t=2;t<=150;t++)step(t)
      if(r.progress!==1)return false
      step(151)
      return !r.progress&&!v.payouts.length&&!v.level
    }""")
    print('OK')
    browser.close()
