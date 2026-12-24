function startRune(f,k,t){
 const v=f.teams[k],key=t<1800?'small':'big'
 if(f.ended)return false
 if(v.energyEnd>t)return deny(f,'能量增益还剩 '+((v.energyEnd-t)/10).toFixed(1)+' 秒')
 if(v.attemptEnd>t)return deny(f,'机关已启动，击打窗口还剩 '+((v.attemptEnd-t)/10).toFixed(1)+' 秒')
 if(!v[key]){
  const due=[900,1800,2550,3300].find(x=>x>t)
  return deny(f,due?'可用次数为 0，'+((due-t)/10).toFixed(1)+' 秒后获得新机会':'本局开符机会已用完')
 }
 v[key]--;v.larger=t>=1800;v.attemptEnd=t+200;v.attempt=t;v.arms=v.groups=v.rings=v.used=0
 v.a=.78+.265*rand(f.robots[4*k].seed,k,t);v.omega=1.884+.116*rand(f.robots[4*k].seed,k,t+1)
 light(f,k,t);f.events.push(teamName[k]+'方 启动'+(v.larger?'大':'小')+'能量机关');return true
}
function light(f,k,t){
 const v=f.teams[k],list=[0,1,2,3,4].filter(a=>v.larger||!(v.used>>a&1))
 const pick=m=>list.splice(Math.floor(rand(f.robots[4*k].seed,k,17000+t*3+m)*list.length),1)[0]
 v.lit=1<<pick(0);if(v.larger)v.lit|=1<<pick(1)
 // Align the interval between accepted hits with 2026 consecutive arm spans.
 const span=timingSample(v.larger?'bigSpan':'smallSpan',rand(f.robots[4*k].seed,k,t+34000))
 v.ready=t+Math.max(5,Math.round(span*2.5)-3)
 v.due=t+25;v.second=false
}
function runeGroup(f,k,t){
 const v=f.teams[k]
 if(++v.groups<5)return light(f,k,t)
 const avg=v.rings/v.arms
 if(!v.larger)v.smallWins=(v.smallWins||0)+1
 v.duration=v.larger?[30,35,40,45,50,60][v.arms-5]:45
 v.attemptEnd=0;v.energyEnd=t+10*v.duration
 v.energyDef=v.larger&&avg>9?50:25
 v.cooling=!v.larger||avg<=3?1:avg<=8?2:avg<=9?3:5
 v.attack=!v.larger?1:avg<=7?1.5:avg<=9?2:3
 v.smallActive=!v.larger;v.bonusXP=0
 if(v.larger){v.lastBigAverage=avg;v.bigWins++;share(f,k,750)}
 f.events.push(teamName[k]+'方 激活'+(v.larger?'大':'小')+'能量机关 · '+v.arms+' 臂 · '+v.duration+' 秒'+(v.larger?' · 平均 '+avg.toFixed(2)+' 环':''))
}
function runeTick(f,k,t){
 const v=f.teams[k]
 if(t===900)v.small++
 if([1800,2550,3300].includes(t))v.big++
 if(t>=v.energyEnd){v.attack=v.cooling=1;v.energyDef=0;v.smallActive=false}
 const candidates=[4*k+2,4*k+1,4*k+3]
 const specified=candidates.filter(i=>f.robots[i].plan?.steps[f.robots[i].step]?.aim==='能量机关')
 const shooters=(specified.length?specified:candidates).filter(i=>{
  const r=f.robots[i]
  return r.h&&!r.weak&&!fireLocked(r)&&r.ammo&&readyToShoot(r)&&atRune(r,i)&&(r.plan?matchesOrder(r,i,12):r.stage==='高地下定点开符')
 })
 if(shooters.length&&(v.automatic||shooters.some(i=>f.robots[i].plan))&&t%5===0)startRune(f,k,t)
 const speed=t<v.attemptEnd&&v.larger?v.a*Math.sin(v.omega*(t-v.attempt)/10)+2.09-v.a:Math.PI/3
 v.phase=(v.phase+speed*.1*(k?1:-1)*(f.robots[0].seed%2?1:-1))%(2*Math.PI)
 if(t===v.attemptEnd&&t>0){
  f.events.push(teamName[k]+'方开符超时 · '+v.arms+' 臂')
  v.arms=v.groups=v.rings=v.used=0;v.second=false
 }
 if(t>=v.attemptEnd)return
 if(t>v.due){
  if(v.second)return runeGroup(f,k,t)
  v.groups=v.rings=v.used=v.arms=0;light(f,k,t)
 }
 if(t<v.ready)return
 for(const i of shooters){
  const r=f.robots[i]
  if(t-r.shot<3||r.heat+10>attributes(r,i,t).limit)continue
  if(r.guard&&v.stock){v.stock--;v.spent++}else r.ammo--
  r.shot=r.last=t;r.target=12;r.heat+=r.enhanced&&r.pose===1?0:10;v.fired++;earn(f,i,1)
  const roll=m=>rand(r.seed,i,t*5+20000+m)
  if(roll(0)>.45)break
  if(roll(1)<.035){v.groups=v.rings=v.used=v.arms=0;light(f,k,t);break}
  const ring=timing.ringCDF.findIndex(p=>p>=roll(2))+1
  if(v.larger&&ring<1+3*v.bigWins)break
  r.confirmedShot=t;v.hits++;v.rings+=ring;v.arms++
  const hit=v.lit&-v.lit;v.used|=hit;v.lit^=hit
  if(v.larger&&!v.second){v.second=true;v.ready=t+3;v.due=t+10}
  else runeGroup(f,k,t)
  break
 }
}
function equipmentTick(f,t){
 radarTick(f,t)
 for(let k=0;k<2;k++){flightTick(f,k,t);runeTick(f,k,t)}
}
function drawSystems(c,f){
 for(const [k,v] of f.teams.entries()){
  for(const p of v.flights||[]){
   const a=structure(p.target),u=Math.min(1,(n-p.start)/(p.end-p.start))
   const dx=(a.x-p.x)*40,dy=(p.y-a.y)*40,x=p.x*40+u*dx,y=600-p.y*40+u*dy
   const color=p.dart?'#8cf6ff':'#ffbf5f'
   c.save();c.translate(x,y);c.rotate(Math.atan2(dy,dx))
   const len=Math.min(u*Math.hypot(dx,dy),p.dart?68:42)
   if(len>0){
    const trail=c.createLinearGradient(-len,0,0,0)
    trail.addColorStop(0,color+'00');trail.addColorStop(1,color)
    c.fillStyle=trail;c.beginPath();c.moveTo(-len,0);c.lineTo(0,-2.4);c.lineTo(0,2.4);c.fill()
   }
   c.shadowBlur=14;c.shadowColor=color;c.fillStyle=color;c.beginPath()
   if(p.dart){c.moveTo(10,0);c.lineTo(-7,-5);c.lineTo(-3,0);c.lineTo(-7,5);c.closePath()}
   else c.arc(0,0,4.8,0,7)
   c.fill();c.fillStyle='#fff';c.beginPath();c.arc(0,0,2,0,7);c.fill();c.restore()
  }
  for(let a=0;a<5;a++){
   const theta=v.phase+a*Math.PI*.4
   c.beginPath();c.arc(560+Math.cos(theta)*(k?29:18),300+Math.sin(theta)*(k?29:18),4,0,7)
   c.fillStyle=v.energyEnd>n||v.attemptEnd>n&&(v.lit|(!v.larger?v.used:0))>>a&1?(k?'#53cbff':'#ff5959'):'#677184';c.fill()
  }
 }
}

function runeAvailability(v,t){
 const phase=t<1800?'小符':'大符',left=t<1800?v.small:v.big
 if(v.attemptEnd>t)return (v.larger?'大符':'小符')+'击打中 '+Math.ceil((v.attemptEnd-t)/10)+'s'
 if(v.energyEnd>t)return (v.larger?'大符':'小符')+'增益中'
 return phase+'可用 '+left
}
function runeStatus(v,k,t){
 const avg=v.larger&&v.arms&&(v.attemptEnd>t||v.energyEnd>t)?v.rings/v.arms:v.lastBigAverage
 return teamName[k]+'方 · '+runeAvailability(v,t)+' · 已开小符 '+(v.smallWins||0)+' 次 · 大符 '+v.bigWins+' 次 · 平均 '+(avg==null?'—':avg.toFixed(1))+' 环'
}
function robotRuneBuff(v,r,i,t){
 if(!r.h||v.energyEnd<=t)return ''
 const label=v.larger?'大符':'小符'
 const bonus=v.larger?['攻击 ×'+v.attack,'防御 +'+v.energyDef+'%',...(v.cooling>1?['冷却 ×'+v.cooling]:[])]:
  ['防御 +25%',...(infant(i)&&v.bonusXP<1200?['经验 ×2']:[])]
 return [label,...(v.muted?['增益受限']:bonus),'剩余 '+Math.ceil((v.energyEnd-t)/10)+' 秒'].join(' · ')
}
