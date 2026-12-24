from browser_config import edge_path
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=edge_path,args=['--disable-gpu'])
 p=b.new_page(viewport={'width':1440,'height':1050})
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(Path('RM27.html').resolve().as_uri())
 ev=p.evaluate
 ev('fresh(defaults,27)')
 p.click('#planNew')
 p.fill('#planText','蓝3 开符：到高地下开符，等能量机关被激活；去高地上打前哨；回补给区')
 p.click('#planParse')
 print(ev("[$('planCar').value,$('planName').value,$('planError').textContent]"))
 assert p.locator('.planRow').count()==3
 p.click('#planGo')
 print(ev('library'))
 assert ev('now().robots[5].plan.name==="开符"')
 p.reload()
 assert ev('library[0].i===5')
 ev('fresh(defaults,27)')
 p.select_option('#planList','0')
 p.click('#planRun')
 ev('seek(350)')
 print(ev('''F.filter((f,k)=>k%50===0).map(f=>{let r=f.robots[5];return [r.stage,r.step,round(r.x),round(r.y),r.ammo,f.teams[1].groups]})'''))
 assert ev("F.some(f=>f.events.some(e=>e.includes('蓝方开符超时')))&&now().robots[5].step===0")
 ev('fresh(defaults,30);runPlan(library[0]);seek(350)')
 assert ev("F.some(f=>f.robots[5].target===12)&&F.some(f=>f.robots[5].step===1&&f.teams[1].energyEnd>0)")
 assert ev("F.every((f,k)=>f.robots.every((r,i)=>r.shot!==k||![8,9,12].includes(r.target)||r.still>=3&&r.v===0))")
 p.click('#planEdit')
 p.locator('.pick').first.click()
 p.locator('#map').click(position={'x':400,'y':230})
 assert p.locator('[data-k=place]').first.input_value()=='地图坐标'
 p.click('#planClose')
 ev('fresh(defaults,27)')
 assert ev("""[0,1].every(k=>{
   const f=now(),v=f.teams[k],b=f.teams[1-k],i=k*4,r=f.robots[i],target=11-k
   const [x,y]=pointAt(k,1.6,12.35)
   Object.assign(r,{x,y,installed:true,deployed:true,aim:'吊射基地'})
   if(objectiveTarget(f,r,i,7)===target)return false
   b.temp=true
   if(b.open||objectiveTarget(f,r,i,7)!==target)return false
   const p=lob(r,target,10,200,true)
   v.automatic=false;v.flights=[{...p,i}]
   flightTick(f,k,p.end)
   return b.base===9800
 })""")
 ev("""fresh(defaults,27);runPlan({name:'重装开局',i:0,steps:parsePlan('去梯形高地吊射基地')});seek(100)""")
 assert ev("now().robots[0].job&&now().robots[0].plan.name==='重装开局'")
 assert ev("""['敌方3号','敌方所有机器人','前哨站','基地','吊射基地','能量机关','不射击'].every((aim,j)=>{
   const r={plan:{steps:[{aim}]},step:0,aim,arrived:0,deployed:true}
   return ids.concat([8,9,10,11,12]).every((_,k)=>matchesOrder(r,1,k)===[[5],[4,5,6,7],[9],[11],[11],[12],[]][j].includes(k))
 })""")
 assert ev("""[1,5].every(i=>{
   const visible=(x,y)=>{const [a,b]=pointAt(i>>2,x,y);return atRune({x:a,y:b},i)}
   return visible(9,7.55)&&visible(8,10.3)&&visible(12,11)&&!visible(19,7.5)&&!visible(1,7.5)
 })""")
 assert not errors,errors
 print('OK')
