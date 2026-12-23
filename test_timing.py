from browser_config import edge_path
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=edge_path)
    page=b.new_page()
    page.goto(Path('RM27.html').resolve().as_uri())
    ev=page.evaluate
    assert ev("!$('mask').checked&&!$('armorMap')")
    result=ev("""()=>{
      let out=[]
      for(const mirror of [false,true]){
       const point=x=>({x:mirror?28-x:x,y:7.5})
       const high=point(12-0.4)
       for(const x of [9.84,9.6,9,8.5,8,7,5]){
        const low=point(x),d=Math.abs(high.x-low.x)
        out.push([mirror,x,los(high,low,d),los(low,high,d)])
       }
      }
      return out
    }""")
    for mirror,x,forward,back in result:
        assert forward==back==(7<=x<=9), (mirror,x,forward,back)
    assert ev("""()=>{
      for(const [x,y,near,far] of [[1.4,12.35,10,6.7],[5,12.5,10.6,9.1]]){
        const high={x,y},wall={x,y:near},low={x,y:far}
        if(los(high,wall,y-near)||los(wall,high,y-near))return false
        if(!los(high,low,y-far)||!los(low,high,y-far))return false
      }
      return true
    }""")
    assert ev("""()=>{
      for(const [avg,atk,def,cool] of [[3,1.5,25,1],[3.1,1.5,25,2],[7,1.5,25,2],[7.1,2,25,2],[8,2,25,2],[8.1,2,25,3],[9,2,25,3],[9.1,3,50,5]]){
       fresh(defaults,30)
       const f=now(),v=f.teams[0]
       Object.assign(v,{groups:4,arms:10,rings:avg*10,larger:true})
       runeGroup(f,0,1900)
       if(v.attack!==atk||v.energyDef!==def||v.cooling!==cool||v.energyEnd!==2500)return false
      }
      return true
    }""")
    ev("fresh(defaults,27); j=0;render()")
    page.click('#planNew')
    page.fill('#planText','红1 经济：装配一级；二级装配；装配一级')
    page.click('#planParse')
    print(ev("[$('planError').textContent,...document.querySelectorAll('[data-k=action]')].map(x=>x.value||x)"))
    page.click('#planGo')
    print(ev("now().robots[0].plan"))
    ev("seek(1200)")
    print(ev("F.filter((f,i)=>i%100===0).map(f=>[f.robots[0].stage,f.robots[0].step,f.teams[0].completed])"))
    print(ev("F.flatMap(f=>f.events.filter(x=>x.includes('激活')||x.includes('超时')))"))
    assert ev("now().teams[0].completed.startsWith('121')")
    b.close()
