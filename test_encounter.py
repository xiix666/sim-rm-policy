from browser_config import edge_path
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=edge_path)
    page = browser.new_page()
    page.goto(Path("RM27.html").resolve().as_uri())
    for side in (0, 1):
        for y in (5.5, 7.5, 9.5):
            result = page.evaluate("""([side,y])=>{
                fresh(defaults,27)
                const R=now().robots, ids=[1,5], goals=[]
                R.forEach(r=>Object.assign(r,{auto:false,path:[],aim:'不射击',ammo:0}))
                ids.forEach((i,k)=>{
                    const r=R[i],dir=k?-1:1
                    const [x,b]=pointAt(side,7-dir*.43,y)
                    const goal=pointAt(side,7+dir*2.4,y)
                    goals.push(goal)
                    Object.assign(r,{x,y:b,cap:2.5,v:0,lane:0,avoidingSince:-5,blocked:1})
                    r.path=route(r,...goal,i)
                })
                seek(70)
                const both=F.filter((f,t)=>ids.every(i=>f.robots[i].yieldUntil>t)).length
                const arrival=ids.map((i,k)=>F.findIndex(f=>Math.hypot(f.robots[i].x-goals[k][0],f.robots[i].y-goals[k][1])<.05))
                return [both,arrival,F.every(f=>separated(f.robots))]
            }""",[side,y])
            print(side,y,result)
            both, arrival, separated = result
            assert separated and both == 0 and min(arrival) > 0
    browser.close()
