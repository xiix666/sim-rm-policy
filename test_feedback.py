from browser_config import edge_path
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=edge_path)
    page=browser.new_page()
    page.goto(Path('RM27.html').resolve().as_uri())
    ev=page.evaluate
    ev("fresh(defaults,27);j=7;render()")
    for button,expected in [('heal','满血'),('refill','150'),('openGate','30.0'),('launch','先开闸')]:
        page.click('#'+button)
        assert expected in page.inner_text('#msg'),page.inner_text('#msg')
    page.click('#rune')
    page.click('#rune')
    assert '已启动' in page.inner_text('#msg')
    ev("Object.assign(now().robots[7],{last:-28,h:40});render()")
    page.click('#heal')
    assert '3.2' in page.inner_text('#msg')
    assert ev("""()=>{
      fresh(defaults,27)
      const f=now(),R=f.robots,r=R[3]
      for(const b of R)Object.assign(b,{auto:false,aim:'不射击',path:[]})
      Object.assign(r,{x:5,y:6,aim:'敌方所有机器人',ammo:100})
      const a=R[5],b=R[6]
      Object.assign(a,{x:7,y:6,h:200})
      Object.assign(b,{x:7.1,y:7,h:200})
      battle(f,10)
      if(r.target!==5)return false
      b.x=5.2
      battle(f,12)
      if(r.target!==5)return false
      b.x=6.5
      battle(f,26)
      if(r.target!==5)return false
      a.x=9;b.x=6.5
      battle(f,28)
      if(r.target!==6)return false
      b.inv=80
      battle(f,30)
      return r.shot===30&&r.target===5
    }""")
    assert ev("""()=>{
      fresh(defaults,27)
      const f=now(),r=f.robots[1]
      Object.assign(r,{x:9.35,y:1.45,h:75,xp:300})
      for(let i=0;i<3;i++){r.y=[1.45,2,2.76][i];cross(r,i+1,f.events)}
      if(r.h!==75||r.coolUntil!==1203||effects(r,1,3).regen!==0)return false
      robotTick(f,r,1,4)
      return r.h===100&&r.max===225&&r.level===2
    }""")
    assert ev("""()=>{
      for(const side of [0,1])for(const [x,y] of [[24.95,5.33],[24.95,5.7],[25.08,5.33],[25.34,5.33],[26.1,6]]){
        fresh(defaults,27)
        const i=side?3:7,R=now().robots,r=R[i]
        for(const b of R)Object.assign(b,{auto:false,path:[],aim:'不射击'})
        R[i-3].x=side?7:21
        ;[r.x,r.y]=pointAt(side,x,y)
        Object.assign(r,{auto:true,h:40,returning:true,path:route(r,...depot(i),i)||[]})
        seek(100)
        if(!F.some(f=>zone(f.robots[i],i)==='补给区'))return false
      }
      return true
    }""")
    print('OK')
    browser.close()
