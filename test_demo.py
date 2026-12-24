from browser_config import edge_path
from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=edge_path,args=['--disable-gpu'])
 p=b.new_page(viewport={'width':1360,'height':950})
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(Path('RM27.html').resolve().as_uri())
 print(errors)
 ev=p.evaluate
 print(errors,ev('[bg.naturalWidth,fields.length,new Set(fields.map(a=>a.id)).size,now().robots.map(r=>r.path.length)]'))
 assert ev('''()=>{
  const closed=grid.map(t=>t===0?0:1)
  if(route({x:4,y:7,lane:0},11.55,8.1,3,closed))return false
  for(const side of [0,1]){
   const xy=(x,y)=>side?[28-x,15-y]:[x,y]
   const [x,y]=xy(4.1,6.8)
   for(const reverse of [false,true]){
    const [a,b]=xy(...(reverse?[8.4,1]:[6.4,3]))
    const p=route({x:a,y:b,lane:2},...xy(...(reverse?[6.4,3]:[8.4,1])),2+side*4)
    if(!p)return false
    const local=p.map(v=>xy(...v))
    if(new Set(local.filter(([x])=>x>=5.1&&x<=7.5).filter(([,y])=>y<2.09).map(([,y])=>y.toFixed(4))).size!==1)return false
    if(!local.some(([x,y])=>x<4.7&&Math.abs(y-2.175)<.2))return false
    if(local.some(([x,y])=>x>5.1&&Math.abs(y-2.175)<.1))return false
    if(![5.2,6.3,7.4].every(u=>local.some(([x,y])=>Math.abs(x-u)<.1&&y<1.8)))return false
   }
   for(const lane of [0,1,2]){
    const r={x,y,lane},i=1+side*4
    for(const [k,h] of holes.entries()){
     const path=route(r,(h[0][0]+h[2][0])/2,(h[0][1]+h[2][1])/2,i)
     if(Boolean(path)!==(lane===0))return false
    }
    if(Boolean(route(r,...xy(6,1),i))!==(lane===2))return false
    const path=route(r,...xy(11.55,8.1),i)
    if(!path||!path.some(([a,b,z])=>lane===1?z==='跳跃':terrain(a,b)===(lane===0?3:2)))return false
    if(lane!==0)continue
    for(const [idx,d] of [[2,[15.95,.55]],[4,[16.65,1.55]]]){
     const path=route(r,...xy(...d),i)
     if(!path||path.length>155||!path.some(v=>inside(holes[side],...v))||!path.some(v=>inside(holes[idx+side],...v)))return false
    }
    const [a,b]=xy(15.95,.55)
    const down=route({x:a,y:b,lane},...xy(20.85,4.6),i)
    if(!down||down.length>65||down.some(v=>terrain(...v)===3))return false
   }
  }
  return true
 }''')
 p.screenshot(path='check.png')
 print(ev("""()=>{$('labelMode').value='run';decide('进攻');$('labelMode').value='label';let r=now().robots[3];return [r.path.length,r.path.filter(([x,y])=>terrain(x,y)==3).length,r.path.filter(([x,y])=>terrain(x,y)==2).length]}"""))
 for lane in [None,0,1,2]:
  if lane is not None:
   p.click('#reset')
   ev('k=>selectors.forEach((s,i)=>s.value=i%4===3?0:k)',lane)
   p.fill('#seed',str(2700+lane))
   p.click('#create')
  stats=ev("""()=>{seek(4200);return ids.map((id,i)=>{
    let rs=F.map(f=>f.robots[i]),types=rs.map(r=>terrain(r.x,r.y))
    return [rs.slice(-600).filter(r=>r.v>0).length,types.filter((t,k)=>!rs[k].deck&&!valid(t,i,rs[k].lane)).length,Math.max(...rs.map(r=>r.v)),rs[0].lane===1?rs.some(r=>r.jumps):types.includes(rs[0].lane===0?3:2)]
  })}""")
  assert ev("F.every(f=>f.robots.every((r,i)=>!r.h||!r.returning||r.path.length||zone(r,i)==='补给区'))")
  assert ev('F.every((f,t)=>f.robots.every(r=>r.shot!==t||!fireLocked(r)))')
  assert ev('F.every((f,t)=>[0,4].every(i=>f.robots[i].shieldAt!==t||inside(assemblyPads[i>>2],f.robots[i].x,f.robots[i].y)))')
  assert ev('F.every((f,t)=>f.robots.every((r,i)=>{const a=F[Math.max(0,t-1)].robots[i];return zoneClear(i,a.x,a.y,r.x,r.y)}))')
  assert ev('F.every((f,t)=>f.robots.every((r,i)=>r.shot!==t||![8,9].includes(r.target)||pointAt(i>>2,r.x,r.y)[0]<=14))')
  if lane==1:
   assert ev("F.every(f=>f.robots.every(r=>r.lane===0||terrain(r.x,r.y)!==3))")
   assert ev("route({x:4,y:6,lane:1},8.25,.75,1).some(v=>v[2]==='跳跃')&&F.some(f=>f.robots.some(r=>r.deck==='跳跃'&&Math.abs(r.y-7.5)<1.2))")
  assert ev("F.every(f=>f.robots.every(r=>terrain(r.x,r.y)!==2||r.v<=.72))")
  if lane==2:assert ev("!F.some(f=>f.events.some(e=>e.includes('公路增益')))")
  print(lane,stats,ev("F.map(f=>f.robots[3]).filter(r=>terrain(r.x,r.y)==1).slice(0,3).map(r=>[r.x,r.y])"))
  assert all(bad==0 and v<=3 for m,bad,v,crossed in stats)
  assert ev("F.every((f,t)=>separated(f.robots)&&(!t||f.robots.every((r,i)=>f.robots.every((b,k)=>i===k||safeStep(F[t-1].robots[i],r,F[t-1].robots[k],b)))))")
  print(ev("[now().teams,now().robots.map(r=>[r.id,r.blocked,r.job,r.installed]),Math.min(...F.map(f=>Math.min(...f.robots.flatMap((a,i)=>f.robots.slice(i+1).map(b=>Math.hypot(a.x-b.x,a.y-b.y))))))]"))
  print(ev("F.flatMap(f=>f.events).reduce((a,v)=>{let k=v.split(' ')[1];a[k]=(a[k]||0)+1;return a},{})"))
  assert ev("F.some(f=>f.teams[0].damage>0)&&F.some(f=>f.robots.some(r=>r.returning))")
 ev('seek(20)')
 p.fill('#h','315');p.click('#apply')
 assert ev('B.length===5&&now().robots[3].h===315&&B[0][20].robots[3].h===400')
 p.fill('#custom','观察');p.click('#add');p.fill('#query','剩余金币');p.fill('#value','72');p.click('#set')
 print(ev('[now().decision,now().data]'))
 with p.expect_download() as dl:p.click('#project')
 p.reload();assert ev("opts.includes('观察')")
 p.set_input_files('#file',dl.value.path());p.wait_for_function('n===20')
 assert ev('now().robots[3].h===315')
 import json
 p.uncheck('#poseLabels')  # Legacy dataset schema
 with p.expect_download() as export:p.click('#save')
 records=[json.loads(line) for line in export.value.path().read_text(encoding='utf8').splitlines()]
 assert len(records)==21 and records[-1]['fields']['0x0208/己方剩余金币']==72
 assert records[-1]['decision']=='观察' and records[-1]['fields']['0x0003/红7血量']==315
 assert set(records[-1])=={'decision','fields'} and len(records[-1]['fields'])==211
 assert ev("route(now().robots[3],6,1,3)===null")
 import csv,io
 for fmt in ['json','csv']:
  p.select_option('#format',fmt)
  with p.expect_download() as dl:p.click('#save')
  data=dl.value.path().read_text(encoding='utf-8-sig')
  if fmt=='json':assert json.loads(data)==records
  else:
   rows=list(csv.DictReader(io.StringIO(data)))
   assert len(rows)==21 and len(rows[-1])==212 and rows[-1]['decision']=='观察'
 assert ev("route({x:14,y:.5},14,1.5,3).some(([x])=>x<13.3||x>15.5)")
 assert ev("(()=>{fresh();Object.assign(now().robots[3],{x:5,y:5,path:[],ammo:0});seek(120);return F.some(f=>f.robots[3].returning)&&now().robots[3].ammo>0})()")
 assert ev("(()=>{let r=now().robots[0],s=now().robots[3];change(3,r.x,r.y,s.h,s.cap);return separated(now().robots)&&!G['0x0209']})()")
 assert ev("""()=>{function sampleRun(seed){fresh(defaults,seed);seek(50);return JSON.stringify(now().robots.map(r=>[r.x,r.y]))}
 return sampleRun(2027)===sampleRun(2027)&&sampleRun()!==sampleRun()}""")
 assert ev('''()=>{
  fresh(defaults,27);const R=now().robots;for(const b of R)Object.assign(b,{path:[],auto:false});let r=R[4];Object.assign(r,{x:21.4,y:10.2,lane:1,cap:2.1});Object.assign(R[7],{x:21.4,y:7.5,h:0,rev:300});r.path=route(r,21.4,5,4);seek(65);
  return terrain(6,3)===0&&terrain(22,12)===0&&terrain(6,1)===2&&grade(12,2.6,0,1)>grade(12,2.6,0,-1)
   &&F.every(f=>separated(f.robots)&&!f.robots[4].blocked)
   &&F.some(f=>f.robots[4].avoiding&&f.robots[4].y>9)
   &&now().robots[4].y===5
 }''')
 assert ev('''()=>{
  fresh(defaults,27);let R=now().robots;for(const b of R)Object.assign(b,{path:[],auto:false});for(let [i,y] of [[4,10.2],[7,5]]){let r=R[i];Object.assign(r,{x:21.4,y});r.path=route(r,21.4,15.2-y,i)}seek(65)
  return F.every(f=>separated(f.robots))&&now().robots[4].y===5&&now().robots[7].y===10.2
 }''')
 assert ev('''()=>{
  fresh(defaults,27);let R=now().robots;for(let r of R)Object.assign(r,{path:[],auto:false});Object.assign(R[5],{x:11.65,y:1.45,h:0,rev:300});Object.assign(R[6],{x:11.65,y:2.35,h:0,rev:300});let r=R[3];Object.assign(r,{x:13.9,y:1.5,h:80});r.path=route(r,9.4,3.1,3);seek(150);
  return now().robots[3].x===9.4&&F.every(f=>separated(f.robots))&&F.some(f=>f.robots[3].y<.8)
 }''')
 assert ev('''()=>{
  fresh(defaults,27)
  const f=now(),r=f.robots[1],v=f.teams[1]
  hitStructure(f,1,11,20)
  if(v.base!==10000)return false
  Object.assign(r,{x:16.65,y:10.8})
  for(let t=1;t<=50;t++)controlTick(f,t)
  if(v.front!==0||!v.temp)return false
  hitStructure(f,1,9,1000)
  if(v.owner!==0||v.post!==500||v.temp)return false
  Object.assign(r,{x:21.43,y:7.5})
  controlTick(f,1799)
  if(r.vulnerable)return false
  for(let t=1800;t<1850;t++)controlTick(f,t)
  if(!r.vulnerable||effects(r,1,1849).expose!==100||v.open)return false
  r.x=19
  for(let t=1850;t<1870;t++)controlTick(f,t)
  r.x=21.43
  for(let t=1870;t<1920;t++)controlTick(f,t)
  if(!v.open||r.vulnerable||objectiveTarget(f,r,1,5.8)!==11)return false
  hitStructure(f,1,11,20)
  const data=row(0).fields
  return data['0x0003/对方基地血量']===9980&&data['0x0003/B前哨血量']===500&&data['0x0101/B 前哨阵地']===0
 }''')
 assert not errors,errors
 b.close()
