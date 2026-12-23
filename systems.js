// RMUC 2027 V1 tables 5-7, 5-12, 5-14 to 5-18, 5-28. Time is in 100 ms ticks.
const infant=i=>i%4===1||i%4===2
// Table 5-29. Synthetic observations at 2 Hz, with occlusion in tunnels.
function radarTick(f,t){
 for(let k=0;k<2;k++){
  const v=f.teams[k]
  let marked=false
  for(const [i,r] of f.robots.entries()){
   const key='mark'+k,x='slope'+k
   if(t%5===0&&r.h){
    const u=rand(r.seed,i,t+91000+k),hidden=terrain(r.x,r.y)===3
    const step=hidden||u<.14?-.8:u<.29?.5:1
    r[x]=(step*r[x]>0?r[x]:0)+step
    r[key]=Math.min(150,Math.max(0,r[key]+r[x]))
   }
   if((i>>2)===k)continue
   r.radar=!r.h||r[key]<100?0:(r[key]<120?15:20)*(v.doubleUntil>t?2:1)
   if(r.radar)marked=true
  }
  if(marked)v.markTime++
  if(marked&&v.automatic&&v.doubles<2&&v.markTime>=600&&t>=v.doubleUntil){
   v.markTime-=600;v.doubles++;v.doubleUntil=t+300
   f.events.push(teamName[k]+'方 雷达双倍易伤')
  }
 }
}
const thresholds=[0,550,1100,1650,2200,2750,3300,3850,4400,5000]
function attributes(r,i,t){
 const k=(r.level||1)-1,role=i%4
 let power=50,limit=r.installed||k===9?300:0,cool=limit?100:0
 if(infant(i)){
  power=(r.fast?[60,65,70,75,80,85,90,95,100,100]:[45,50,55,60,65,70,75,80,90,100])[k]
  limit=r.burst?170+10*k:[40,48,56,64,72,80,88,96,104,120][k]
  cool=(r.burst?[5,7,9,11,12,13,14,16,18,20]:[12,14,16,18,20,22,24,26,28,30])[k]
 }
 if(role===3){
  limit=r.semi?100:260;cool=r.semi?10:30
  power=(r.semi?60:100)*(r.pose===3?(r.enhanced?200/(r.semi?60:100):r.faded?1.2:1.5):.5)
 }
 if(t<r.boostUntil)power*=2
 return {power:Math.min(200,Math.floor(power)),limit,cool}
}
function upgrade(r,i,v){
 let level=i%4===0?[1,5,7,10,10][v.level]:1
 if(infant(i)){
  level=Math.min(v.level>=3?10:v.level===2?7:5,thresholds.filter(x=>x<=r.xp).length)
  const hp=(r.fast?[150,175,200,225,250,275,300,325,350,400]:[200,225,250,275,300,325,350,375,400,400])[level-1]
  if(r.h)r.h+=hp-r.max
  r.max=hp
 }
 r.level=level
}
function earn(f,i,amount){
 if(!infant(i))return
 const r=f.robots[i],v=f.teams[i>>2]
 const bonus=v.smallActive?Math.min(amount,1200-v.bonusXP):0
 v.bonusXP+=bonus;r.xp+=amount+bonus;upgrade(r,i,v)
}
function share(f,k,amount){
 const alive=[4*k+1,4*k+2].filter(i=>f.robots[i].h)
 for(const i of alive)earn(f,i,Math.round(10*amount/alive.length)/10)
}
function buyPrice(r,t){return Math.ceil(t/600)*80+(r.level||1)*20}
function death(r,t){
 Object.assign(r,{h:0,job:null,progress:0,heat:0,v:0,defUntil:0,coolUntil:0,until:0,combo:0,scan:null,healAt:0,deadAt:t,
  rev:Math.round((10+t/100+20*r.buys)/(r.lambda||1))})
}
function deny(f,reason){
 // Manual commands use a transient copy; automated retries must not pollute frames.
 if(f?.manual)f.denied=reason
 return false
}
function buyLife(f,i,t){
 const r=f.robots[i],team=f.teams[i>>2],price=buyPrice(r,t)
 if(r.h)return deny(f,'车辆存活，无需买活')
 if(team.gold<price)return deny(f,'买活需 '+price+' 金币，当前 '+team.gold)
 if(f.ended)return false
 team.gold-=price;r.buys++;r.slope0=r.slope1=0
 Object.assign(r,{h:r.max,weak:true,paidUntil:t+30,inv:t+30,boostUntil:t+40,rev:0,returning:false,path:r.deck?r.path:[],last:t})
 f.events.push(r.id+' 立即复活 −'+price+' 金币')
 return true
}
function remote(f,i,t,heal){
 const r=f.robots[i],v=f.teams[i>>2],price=heal?50+Math.ceil(t/30):150
 const key=i%4?'quota':'large',qty=i%4?100:10
 if(f.ended)return false
 if(!r.h)return deny(f,'战亡中，复活后才能远程兑换')
 if(r.weak)return deny(f,'虚弱中，解除虚弱后才能远程兑换')
 const pending=heal?r.healAt:r.ammoAt
 if(pending)return deny(f,(heal?'回血':'补弹')+'已下单，'+((pending-t)/10).toFixed(1)+' 秒后生效')
 if(heal&&r.h>=r.max)return deny(f,'当前已满血')
 if(!heal&&i%4===0&&!r.installed)return deny(f,'请先安装 42 mm 发射机构')
 if(!heal&&v[key]<qty)return deny(f,'剩余兑换额度 '+v[key]+' 发，远程补弹至少需要 '+qty+' 发')
 if(t-r.last<60)return deny(f,'尚未脱战，停止射击且不再受击 '+((60-t+r.last)/10).toFixed(1)+' 秒后可兑换')
 if(v.gold<price)return deny(f,'远程兑换需 '+price+' 金币，当前 '+v.gold)
 if(heal){
  r.healAt=t+60;r.heals++
 }else{
  v[key]-=qty;r.ammoAt=t+60;r.orders++
 }
 v.gold-=price;f.events.push(r.id+' 远程兑换 −'+price+' 金币');return true
}
function posture(r,pose,enhanced,t,f){
 if(!r.h)return deny(f,'战亡中，不能切换姿态')
 if(t<r.switchAt)return deny(f,'姿态冷却剩余 '+((r.switchAt-t)/10).toFixed(1)+' 秒')
 if(enhanced&&r['strong'+pose]>=150)return deny(f,'该姿态的 15 秒强化额度已用完')
 if(enhanced&&pose===1)r.heat=0
 r.pose=pose;r.enhanced=enhanced;r.switchAt=t+50;r.faded=r['used'+pose]>=1800;return true
}
function robotTick(f,r,i,t){
 const v=f.teams[i>>2]
 upgrade(r,i,v)
 if(r.ammoAt&&t>=r.ammoAt){r.ammo+=i%4?100:10;r.ammoAt=0}
 if(r.healAt&&t>=r.healAt){
  const gain=r.h?Math.min(r.max-r.h,Math.round(.6*r.max*logistics(v))):0
  r.h+=gain;r.healAt=0;f.events.push(r.id+' 远程回血 +'+gain)
 }
 if(!r.h){
  if(r.deadAt==null)r.deadAt=t
  if(v.autoBuy&&t-r.deadAt>=10&&r.rev>10&&v.gold>=buyPrice(r,t)+150&&(t>=3000||v.base<6000||r.fort>0))buyLife(f,i,t)
 }
 if(r.paidUntil&&t>=r.paidUntil){r.paidUntil=0;r.weak=false}
 if(i%4===3&&r.h){
  r.faded=++r['used'+r.pose]>1800
  if(r.enhanced&&++r['strong'+r.pose]>150){r.enhanced=false;r['strong'+r.pose]=150}
  if(r.pose===1&&r.enhanced)r.heat=0
 }
 if(infant(i)&&r.h&&!r.weak){
  const event=zone(r,i)==='制高点'?'制高点':r.until>t?r.kind:null
  if(event&&!r['xp'+event]){
   r['xp'+event]=true
   const before=r.xp
   earn(f,i,300)
   f.events.push(r.id+' 首次'+event+' · 经验 +'+(r.xp-before))
  }
 }
}
function specialState(){
 return {autoBuy:true,automatic:true,bonusXP:0,flights:[],dartCount:4,gates:0,gateAt:-1000,gateTarget:0,
  markTime:0,doubles:0,doubleUntil:0,dartHits:0,fixedHits:0,blind:0,mute:0,baseOff:0,postOff:0,windowLock:0,small:1,big:0,bigWins:0,
  phase:0,arms:0,groups:0,energyEnd:0,attemptEnd:0,attack:1,energyDef:0,cooling:1}
}
// Ballistic flight is resolved against the target state at arrival.
function lob(r,target,t,damage,hit){
 const a=structure(target),d=Math.hypot(a.x-r.x,a.y-r.y),speed=16.5,g=9.81
 const z=zone(r,r.id[0]==='红'?0:4)==='制高点'?1.35:.85,dh=.86-z
 const disc=speed**4-g*(g*d*d+2*dh*speed*speed)
 if(disc<0)return null
 const angle=Math.atan((speed*speed+Math.sqrt(disc))/(g*d)),seconds=d/(speed*Math.cos(angle))
 const vz=speed*Math.sin(angle),vx=speed*Math.cos(angle)
 // Fig. 4-11. Approximate the near closed panel by its inclined plane.
 const normalSpeed=vx*Math.cos(.48)+(g*seconds-vz)*Math.sin(.48)
 return {x:r.x,y:r.y,target,start:t,end:t+Math.ceil(seconds*10),seconds,z,vz,vx,angle,damage,hit:hit&&normalSpeed>8}
}
const dartNames=['前哨站','固定','随机固定','随机移动','末端移动']
function gateReady(v,t){return v.dartCount>0&&v.gates<Number(t>=300)+Number(t>=2400)&&t>=v.gateAt+520}
function gate(f,k,t,target){
 const v=f.teams[k]
 if(f.ended)return false
 if(!gateReady(v,t)){
  if(!v.dartCount)return deny(f,'飞镖已用完')
  if(v.gates>=2)return deny(f,'两次开闸机会均已使用')
  const due=Math.max(v.gates?2400:300,v.gateAt+520)
  if(t<v.gateAt+370)return deny(f,'本轮已开闸，请使用发射按钮')
  return deny(f,'下一次可开闸还需 '+((due-t)/10).toFixed(1)+' 秒')
 }
 v.gates++;v.gateTarget=target;v.gateAt=t;v.firedGate=0;v.switchable=false;v.windowLock=0
 v.offset=target>=2?rand(f.robots[k*4].seed,k,6000+t)*.56-.28:0
 f.events.push(teamName[k]+'方 飞镖开闸 · '+dartNames[target]);return true
}
function launch(f,k,t){
 const v=f.teams[k],age=t-v.gateAt,mode=v.gateTarget
 if(f.ended)return false
 if(!v.dartCount)return deny(f,'飞镖已用完')
 if(age<70)return deny(f,'闸门开启中，还需 '+((70-age)/10).toFixed(1)+' 秒')
 if(age>=370)return deny(f,'当前没有发射窗口，请先开闸')
 const random=m=>rand(f.robots[k*4].seed,k,8000+t*7+m+v.dartCount)
 v.dartCount--;v.firedGate++;v.lastLaunch=t
 const target=(mode?10:8)+1-k
 if(mode>=3){v.moveAt=t+(mode===4?12:0);v.moveEnd=v.moveAt+6;v.nextOffset=random(2)*.56-.28;v.oldOffset=v.offset;v.stationaryUntil=t+100}
 v.flights.push({dart:true,mode,target,start:t,end:t+23,x:k?27:1,y:k?5:10,hit:random(1)<[.5,.5,.43,.36,.3][mode]})
 f.events.push(teamName[k]+'方 发射飞镖 · '+dartNames[mode]);return true
}
function dartHit(f,k,t,p){
 const v=f.teams[k],enemy=1-k,b=f.teams[enemy],mode=p.mode
 if(!mode&&(b.owner===k||!b.post))return
 if(t>=v.gateAt+470||t<v.windowLock||!p.hit||mode!==v.gateTarget||mode>=3&&(t<v.moveEnd||t>=v.stationaryUntil)||mode===2&&t<v.moveEnd)return
 v.windowLock=t+20;v.dartHits++;v.lastDart=t;v.lastMode=mode?mode+1:k?1:6;v["count"+v.lastMode]=(v["count"+v.lastMode]||0)+1;v.switchable=!mode
 if(mode===2){v.moveEnd=t+6;v.offset=rand(f.robots[4*k].seed,k,t)*.56-.28}
 if(mode>=3)v.stationaryUntil=t
 const blind=mode>=3?100:[100,50,30,20][v.dartHits-1]
 b.blind=Math.max(b.blind,t)+blind
 if(mode===2)b.mute=Math.max(t,b.mute)+blind
 if(mode>=3){
  b.attack=b.cooling=1;b.energyEnd=0;b.energyDef=0;b.smallActive=false
  for(const r of f.robots.slice(enemy*4,enemy*4+4)){
   r.defUntil=r.combo=r.coolUntil=r.until=0
   if(!r.h)continue
   const damage=Math.min(r.h,Math.round(r.max*(mode===3?.2:.5)))
   v.damage+=damage;r.h-=damage;r.last=t
   if(!r.h)death(r,t)
  }
 }
 if(mode)share(f,k,[0,200,600,2500,2500][mode])
 if(mode&&(mode>=3||++v.fixedHits>=4))b.open=true
 b[mode?'baseOff':'postOff']=t+300
 hitStructure(f,4*k,p.target,[1000,200,300,800,1250][mode],true)
 f.events.push(teamName[k]+'方 飞镖命中 · '+dartNames[mode])
}
function flightTick(f,k,t){
 const v=f.teams[k],b=f.teams[1-k],age=t-v.gateAt
 const planned=f.robots.slice(4*k,4*k+4).some(r=>r.plan?.steps.some(s=>/开镖|发射飞镖/.test(s.action)))
 if(!planned&&v.automatic&&gateReady(v,t)&&age>520)gate(f,k,t,b.post&&b.owner!==k?0:3)
  if(!planned&&v.automatic&&v.switchable&&age<370){v.gateTarget=1;v.switchable=false}
 if(!planned&&v.automatic&&v.firedGate<(v.gates===1?2:4)&&age>=70&&t>=(v.lastLaunch??-100)+55)launch(f,k,t)
 if(v.gateTarget>=3)v.offset=t>=v.moveAt&&t<v.stationaryUntil?v.oldOffset+(v.nextOffset-v.oldOffset)*Math.min(1,(t-v.moveAt)/6):.28*Math.sin(t*.22)
 if(age>=470)v.offset=0
 v.flights=v.flights.filter(p=>{
  if(t<p.end)return true
  if(p.dart)dartHit(f,k,t,p)
  else{
   const b=f.teams[p.target%2],before=b.base
   if(p.hit&&(f.robots[p.i].h||t-f.robots[p.i].deadAt<30))hitStructure(f,p.i,p.target,p.damage)
   v.lobResult=!p.hit?'未命中':before>b.base?'基地 −'+(before-b.base):protectedBase(b,p.target%2)?'落地时基地免伤':'未生效'
   f.events.push(ids[p.i]+' 吊射 · '+v.lobResult)
  }
  return false
 })
}
