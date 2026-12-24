from browser_config import edge_path
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=edge_path,args=['--disable-gpu'])
    p=browser.new_page(viewport={'width':1360,'height':950})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(Path('RM27.html').resolve().as_uri())
    ev=p.evaluate
    ev('fresh(defaults,27)')
    original=ev('JSON.stringify(now())')
    for key in ['Escape','button','right']:
        p.locator('#map').click(position={'x':200,'y':230})
        assert ev('!!pending') and ev('JSON.stringify(now())')==original
        if key=='Escape':p.keyboard.press(key)
        elif key=='button':p.click('#cancelMove')
        else:p.locator('#map').click(position={'x':200,'y':230},button='right')
        assert ev('!pending') and ev('JSON.stringify(now())')==original
    p.locator('#map').click(position={'x':200,'y':230})
    p.click('#confirmMove')
    assert ev('now().robots[3].stage==="指定移动"')
    p.click('#cancelOrder')
    assert ev('now().robots[3].path.length===0')
    assert ev("""()=>{
      fresh(defaults,27)
      const f=now(),r=f.robots[1],v=f.teams[0]
      payday(v,10)
      earn(f,1,5000)
      if(r.level!==5||r.max!==300)return false
      v.level=3;upgrade(r,1,v)
      if(r.max!==400||attributes(r,1,10).limit!==120)return false
      death(r,610)
      if(!buyLife(f,1,610)||v.gold!==440||r.h!==400||r.inv!==640||attributes(r,1,610).power!==200)return false
      robotTick(f,r,1,640)
      if(r.weak||attributes(r,1,650).power!==100)return false
      death(r,700)
      return r.rev===37
    }""")
    assert ev("""()=>{
      fresh(defaults,27)
      const f=now(),v=f.teams[0],b=f.teams[1]
      v.automatic=false
      if(gate(f,0,299,4)||!gate(f,0,300,4)||launch(f,0,369)||!launch(f,0,370))return false
      v.flights[0].hit=true
      for(let t=371;t<=393;t++)flightTick(f,0,t)
      if(b.base!==8750||!b.open||v.dartCount!==3||v.dartHits!==1)return false
      if(!startRune(f,0,400))return false
      for(let j=0;j<5;j++){v.arms++;runeGroup(f,0,410+j)}
      if(!v.smallActive||v.energyEnd!==864)return false
      v.big=1
      if(!startRune(f,0,1800))return false
      v.groups=4;v.rings=98;v.arms=10;runeGroup(f,0,1850)
      return v.attack===3&&v.cooling===5&&v.energyEnd===2450
    }""")
    assert ev("""()=>{
      fresh(defaults,27)
      const f=now(),v=f.teams[0],b=f.teams[1],r=f.robots[0]
      Object.assign(r,{x:1.6,y:12.35,h:600,installed:true,deployed:true,ammo:5})
      if(objectiveTarget(f,r,0,7)===11)return false
      b.temp=true
      if(b.open||objectiveTarget(f,r,0,7)!==11)return false
      const p=lob(r,11,10,200,true)
      v.automatic=false;v.flights=[{...p,i:0}]
      flightTick(f,0,p.end-1)
      if(b.base!==10000)return false
      flightTick(f,0,p.end)
      return b.base===9800&&Math.abs(p.z+p.vz*p.seconds-4.905*p.seconds**2-.86)<.001
    }""")
    p.click('#reset')
    ev("document.getElementById('loadouts').parentElement.open=true")
    assert p.input_value('#fast1')==p.input_value('#burst1')=='0'
    p.select_option('#fast1','1')
    p.select_option('#burst1','1')
    p.check('#semi3')
    p.click('#create')
    assert ev("""()=>{
      const f=now(),r=f.robots[1],s=f.robots[3],a=attributes(r,1,0)
      return r.max===150&&a.power===60&&a.cool===5&&a.limit===170&&s.max===200&&attributes(s,3,0).power===90
    }""")
    ev("""()=>{
      const f=now(),r=f.robots[0]
      Object.assign(r,{x:1.6,y:12.35,installed:true,deployed:true})
      f.teams[0].lastLob=lob(r,11,0,200,true)
      render()
    }""")
    assert p.locator('#arcProfile svg').count()==1
    assert not errors,errors
    print('OK')
    browser.close()

