// Time in 100 ms ticks. State lives in frames so replay and forks are deterministic.
function initRobot(r,i){
 const role=i%4
 return Object.assign(r,{level:1,xp:0,buys:0,heals:0,orders:0,mark0:0,mark1:0,slope0:0,slope1:0,pose:3,used1:0,used2:0,used3:0,strong1:0,strong2:0,strong3:0,max:[400,200,200,400][role],h:[400,200,200,400][role],ammo:role===3?300:0,heat:0,last:-100,shot:-100,hit:-100,seq:0,free:0,bought:0,inv:0,weak:false,defUntil:0,coolUntil:0,combo:0,roadCD:0,rev:0,returning:false})
}
const economy=()=>({level:0,durations:[1,2,3].map(k=>$('randomJob').checked?0:Number($('duration'+k).value)),payouts:[],fired:0,hits:0,gold:0,total:0,points:"",tokens:0,quota:1000,large:100,damage:0})
function zone(r,i){
 const x=i<4?r.x:28-r.x,y=i<4?r.y:15-r.y
 if(inside(assemblyPads[0],x,y))return '装配区'
 if(x<3.45&&y<3.1)return '补给区'
 if(Math.hypot(x-2.45,y-7.5)<2.05)return '基地'
 if(x<2.7&&y>10.7)return '制高点'
 if(Math.hypot(x-10.9,y-3.6)<1.35)return '前哨'
 if(Math.hypot(x-6.57,y-7.5)<1.15)return '堡垒'
 if(x>11&&x<17&&y>3.8&&y<5.25)return '中央高地'
 return ''
}
function crossingSection(r){
 // Road pads straddle the step beside the bore. The ribs themselves have no pads.
 if(r.lane===1){
  const y=r.x<14?r.y:15-r.y,x=r.x<14?r.x:28-r.x
  if(x>7.65&&x<8.8&&y>1.3&&y<2.95)return [r.x<14?6:7,y>2.32?0:y<1.95?2:1]
  return null
 }
 for(let i=0;i<holes.length;i++){
  const p=holes[i]
  if(!inside(p,r.x,r.y))continue
  const axis=i<2?1:0,u=((axis?r.y:r.x)-p[0][axis])/(p[2][axis]-p[0][axis])
  return [i,u<.24?0:u>.76?2:1]
 }
 return null
}
function cross(r,t,events){
 let c=crossingSection(r)
 if(!c){r.scan=null;return}
 let [k,u]=c,s=r.scan
 if(!s||s.k!==k||t-s.t>(k>=8?50:30)){
  r.scan=u===0||u===2&&k<6?{k,u,t}:null;return
 }
 if(u===1){r.scan={...s,mid:true};return}
 if(s.u===u||!s.mid||s.done)return
 r.scan={...s,done:true}
 let kind=k<6?'穿洞':k<8?'公路':'高地'
 if(kind==='公路'&&r.roadCD>t)return
 let until=t+({穿洞:1200,高地:300,公路:50})[kind]
 if(kind==='公路')r.roadCD=t+150
 if(r.kind!==kind&&r.until>t)r.combo=Math.max(r.until,until,r.combo)
 r.kind=kind;r.until=until
 if(k<6)r.coolUntil=until
 else r.defUntil=Math.max(r.defUntil,until)
 events.push(r.id+' '+kind+'增益')
}
function effects(r,i,t){
 const z=zone(r,i),role=i%4,base=attributes(r,i,t).cool,peace=t-r.last>=60
 const moving=role===3&&r.pose===3,guard=role===3&&r.pose===2,attack=role===3&&r.pose===1
 const def=Math.max(r.teamBuff||0,!r.muted&&r.combo>t?50:0,!r.muted&&r.defUntil>t?25:0,
  guard?(r.enhanced?99:r.faded?25:50):0,z==='基地'&&!r.baseOff||z==='制高点'||r.guard||!role&&!r.tested&&t<1800?50:z==='中央高地'?25:0)
 const regen=(t>=2400&&peace?25:10)*(z==='补给区'?1:r.supplyPost?.5:0)*(r.lambda??1)
 const extra=Math.max(!r.muted&&r.coolUntil>t?base*.5:0,r.guard?r.boost:0,base*((r.coolMult||1)-1),attack?base*(r.faded?1:2):0)
 return {z,def:r.weak||!r.h?0:def,regen:r.weak||!r.h?0:regen,extra,base,peace,expose:Math.max(r.radar||0,r.vulnerable?100:(moving||attack)&&r.h?25:0)}
}
const baseDamage=heavy=>heavy?200:20
// Simulation tuning: settle over three 100 ms frames, with a continuous speed penalty.
function shotChance(r,distance){
 const speed=Math.min(3,Math.max(0,r.v))
 const settled=speed<.05?Math.min(1,(r.still||0)/3):0
 // Increase close-range accuracy continuously, retaining the 3 m+ baseline.
 const near=Math.max(0,(3-distance)/2.2)
 const base=.5-.019*distance+.44*near*near
 return Math.min(.93,Math.max(.3,base-.025*(1-settled)-.02*speed))
}
function battle(f,t){
 const {robots:R,teams:T,events:E}=f
 armorTick(f,t)
 for(const v of T)payday(v,t)
 for(const v of T)v.muted=t<v.mute
 equipmentTick(f,t)
 controlTick(f,t)
 // Resolve both assembly protections before either side selects a target.
 for(const i of [0,4])jobStep(R[i],i,t,T[i>>2],E,R)
 const shots=[]
 R.forEach((r,i)=>{
  const role=i%4,team=T[i>>2],heavy=!role,z=zone(r,i),home=z==='补给区'
  robotTick(f,r,i,t)
  r.baseOff=t<team.baseOff;r.muted=t<team.mute
  r.coolMult=r.muted?1:team.cooling;r.attack=r.muted?1:team.attack
  if(!r.h){
   if(!r.rev)r.rev=Math.round((10+t/100+20*r.buys)/logistics(team))
   if((t-r.deadAt)%10===0&&t>r.deadAt)r.rev-=home||team.base<4000?4:1
   if(r.rev>0)return
   r.h=Math.round(r.max*.1);r.weak=true;r.slope0=r.slope1=0;r.last=t;r.inv=t+300;r.rev=0;r.returning=false;E.push(r.id+' 读条复活')
  }

  r.teamBuff=Math.max(team.level>=4?50:team.level>=3?25:0,r.muted?0:team.energyDef)
  if(r.weak&&!r.paidUntil&&(T.some((v,k)=>v.front===(i>>2)&&!v.temp&&v.post&&t>=v.postOff&&zone(r,4*k)==='前哨')||z==='基地'&&!r.baseOff||home)){r.weak=false;r.inv=Math.max(t,r.inv-200)}
  if(!r.weak)cross(r,t,E)
  const e=effects(r,i,t)
  if(t%10===0&&e.regen&&r.h<r.max){
   const gain=Math.min(r.max-r.h,Math.round(r.max*e.regen/100))
   r.h+=gain;E.push(r.id+' '+(home?'补给区':'前哨站')+'回血 +'+gain)
  }
  r.heat=r.enhanced&&r.pose===1?0:Math.max(0,r.heat-actualCooling(r,i,e)/10)
  if(home&&!r.weak&&role===3){let m=Math.min(6,Math.floor(t/600));r.ammo+=(m-r.free)*100;r.free=m}
  const armed=!heavy||r.installed,cost=heavy?10:1,reserveShot=r.guard&&team.stock>=cost
  if(armed&&!r.weak&&!r.ammo&&(home||r.supplyPost||z==='基地'&&!r.baseOff&&!r.returning)){
   let a=Math.min(heavy?10:100,heavy?team.large:team.quota,Math.floor(team.gold/10)*(heavy?1:10))
   if(a){team.gold-=a*(heavy?10:1);team[heavy?'large':'quota']-=a;r.ammo=a;r.bought+=a;E.push(r.id+' 兑换 '+a+' 发')}
  }
  // A jump can be aborted when its landing is occupied. Restore the supply goal on landing.
  if(r.returning&&!home&&!r.path.length)r.path=route(r,...depot(i),i)||[]
  if(r.returning&&home&&r.h>=r.max*.85&&(r.ammo||!armed)){
   r.returning=false;r.path=[];r.wait=0;r.leg=0;E.push(r.id+' 补给完成')
  }
  if(t>=10&&r.auto&&!r.deck&&!r.returning&&(r.weak||r.h<r.max*.24||armed&&!r.ammo&&!reserveShot)&&!r.paidUntil){
   r.job=null;r.deck=false;r.returning=true;r.stage='回家补给';r.path=route(r,...depot(i),i)||[];r.wait=0
   E.push(r.id+' 回家补给')
  }
  if(r.plan&&(!r.aim||['不射击','能量机关'].includes(r.aim))||!r.plan&&r.stage==='高地下定点开符')return
  if(fireLocked(r)||!armed||!r.ammo&&!reserveShot||r.weak||home||t<r.respondAt||t-r.shot<(heavy?13:2)||r.heat+(heavy?100:10)>attributes(r,i,t).limit)return
  if(heavy&&!r.tested){r.tested=true;team.fired++;r.ammo--;E.push(r.id+' 42mm 安装试射');return}
  const range=heavy?7:5.8
  let best=Infinity,target=-1,lockedScore=Infinity
  R.forEach((b,k)=>{
   if(r.aim&&r.aim!=='自动交战'&&r.aim!=='敌方所有机器人'&&r.aim!=='敌方'+b.id[1]+'号')return
   if((i>>2)===(k>>2)||!b.h||immune(b,k,t))return
   // Do not camp an unarmed heavy waiting on its own pad. An explicit target
   // can still engage it outside the rulebook's active protection interval.
   if(k%4===0&&!b.installed&&zone(b,k)==='装配区'&&!b.progress&&(!r.aim||r.aim==='自动交战'))return
   let d=Math.hypot(b.x-r.x,b.y-r.y)
   // Defenders prioritize threats to the base. Finish weakened targets when ranges are similar.
   const threat=(i<4?b.x:28-b.x)<6
   const score=d-(threat?2:0)-(b.h<=baseDamage(heavy)?1:0)-(b.target===i&&t-b.shot<15?.7:0)
   if(d>range||!los(r,b,d))return
   if(k===r.target)lockedScore=score
   if(score<best){best=score;target=k}
  })
  const building=objectiveTarget(f,r,i,range)
  if(building>=0&&(readyToShoot(r)&&building<10||target<0||r.deployed||best>2||building>=10))target=building
  // Retain a legal target through brief score fluctuations. Explicit orders
  // and invalid targets bypass retention via the eligibility filters above.
  const recent=t-r.shot<=30,holding=recent&&t-r.lockSince<15
  if(recent&&Number.isFinite(lockedScore)&&(holding||target<8&&lockedScore-best<1.2))target=r.target
  if(target<0||!matchesOrder(r,i,target))return
  if(!recent||target!==r.target||r.lockSince==null)r.lockSince=t
  const aim=R[target]||structure(target),distance=Math.hypot(aim.x-r.x,aim.y-r.y)
  if(reserveShot){team.spent+=cost;team.stock-=cost;r.stock=team.stock}else r.ammo--
  earn(f,i,1);r.heat+=r.enhanced&&r.pose===1?0:heavy?100:10;r.shot=r.last=t;r.target=target
  team.fired++
  const chance=shotChance(r,distance)
  const hit=rand(r.seed,i,100000+t)<chance,damage=baseDamage(heavy)*r.attack
  if(r.deployed&&target>=10){
   const p=lob(r,target,t,damage,hit)
   if(p){team.lastLob={...p,i};team.flights.push(team.lastLob)}
  }else if(hit)shots.push([i,target,damage])
 })
 for(let [i,k,base] of shots){
  if(k>=8){if(hitStructure(f,i,k,base))R[i].confirmedShot=t;continue}
  let b=R[k],e=effects(b,k,t)
  if(!b.h||immune(b,k,t))continue
  const damage=Math.min(b.h,Math.round(base*plateHit(f,i,k>>2)*(100-e.def+e.expose)/100))
  // Given a visible target, sample the response lag conditional on firing within 3 s.
  // Incoming bursts must not keep restarting the delay.
  if(t-b.shot>20&&t-b.hit>30){
   const [first,second,total]=intent.response[k%4===0?0:k%4+1]
   const sample=rand(b.seed,k,90000+t)*total
   b.respondAt=t+(sample<first?0:sample<second?10:20)+1+Math.floor(rand(b.seed,k,95000+t)*9)
  }
  R[i].confirmedShot=t;T[i>>2].hits++;T[i>>2].damage+=damage;b.impact=T[k>>2].impact;b.h-=damage;b.hit=b.last=t;b.seq++
  E.push(ids[i]+' 命中 '+ids[k]+' −'+damage)
  const xp=damage*4+(b.h?0:50*b.level*(1+.2*Math.max(0,b.level-R[i].level)))
  if(infant(i))earn(f,i,xp)
  else if(i%4===3)share(f,i>>2,xp)
  if(!b.h){death(b,t);E.push(b.id+' 战亡')}
 }
}

// Calibrate moving windows against SentryWeave benchmarks/rmuc2026-navigation.json.
// A 5 s proxy for their variable horizon, with low-discrepancy phase offsets.
const intent=__INTENT__
const profile=__PROFILE__
const motionModel=__PACE__
function rest(r,i,t){
 if(t%10===0){
  const state=(((i%4)*3+Math.min(2,Math.floor(t/1400)))*2+Number(r.h<.4*r.max))*3+(r.v<.15?0:r.v<1.2?1:2)
  const p=motionModel.policy[state],u=rand(r.seed,i,1000+t/10)
  r.pace=u<p[0]?0:u<p[0]+p[1]?1:2
 }
 return r.auto&&!r.job&&!r.deck&&!r.returning&&!r.blocked&&['驻守微调','区域巡行','侧向换位'].includes(r.stage)&&terrain(r.x,r.y)===0&&r.pace===0&&t%10<2
}
function motionPace(r,i,t){
 if(r.deck||r.returning||r.blocked||!r.auto)return 1
 return [.65,.86,1.15][r.pace??1]
}
function liveValues(f,t){
 const R=f.robots,T=f.teams,s=R[3],d={},e=effects(s,3,t)
 function set(code,values){G['0x'+code][3].forEach(([key],i)=>{if(values[i]!=null)d['0x'+code+'/'+key]=values[i]})}
 set('0001',[1,f.ended?5:4,Math.ceil((K-t)/10)])
 set('0002',[f.winner||0])
 set('0003',[T[0].post,T[1].post,T[0].base,T[1].base,T[0].control,T[1].control,T[0].damage-T[1].damage])
 const attr=attributes(s,3,t)
 set('0201',[7,1,s.max,attr.cool,attr.limit,attr.power,25,1,1,+!!(s.h&&!s.weak)])
 set('0202',[null,Math.round(s.heat),0])
 set('0203',[s.angle])
 set('0204',[e.regen,e.extra,e.def,e.expose,(s.attack||1)*100])
 if(s.hit===t)set('0206',[null,0,s.seq,s.impact?.x,s.impact?.y])
 if(s.shot===t)set('0207',[1,1,5,25])
 set('0208',[s.ammo,0,T[0].gold,s.stock||0])
 const v=T[0],price=buyPrice(s,t)
 set('020C',[...R.slice(4).map(r=>+(r.mark0>=100)),...R.slice(0,4).map(r=>+(r.mark0>=50))])
 set('020E',[Math.min(2-v.doubles,Math.floor(v.markTime/600)),+(T[1].doubleUntil>t),1,null,+(v.ax!=null),v.tokens||0,v.ax??0,v.ay??0,Math.round(radius(v,T[1]))])
 set('020D',[s.bought,s.orders,s.heals,+(!s.h&&!s.rev),+(!s.h&&v.gold>=price),price,+(!!s.h&&e.peace),v.quota,s.pose,
  +((t<1800?v.small:v.big)>0&&v.attemptEnd<=t&&v.energyEnd<=t),+!!s.enhanced,...[1,2,3].map(k=>Math.ceil(Math.max(0,1800-s['used'+k])/10)),...[1,2,3].map(k=>Math.ceil((150-s['strong'+k])/10))])
 set('0105',[t<v.gateAt+70?0:Math.max(0,Math.ceil((v.gateAt+370-t)/10)),v.lastMode??0,v["count"+v.lastMode]||0,v.gateTarget])
 set('0A03',R.slice(4).map(r=>r.ammo))
 set('0A04',[T[1].gold,T[1].total])
 set('0A05',[...R.slice(4).flatMap((r,k)=>{let b=effects(r,k+4,t);return [b.regen,b.extra,b.def,b.expose,(r.attack||1)*100]}),R[7].pose+(R[7].enhanced?3:0),...R.slice(4).map((r,k)=>!r.h?1:immune(r,k+4,t)?r.weak?3:2:0),T[1].ax??0,T[1].ay??0,Math.round(radius(T[1],v))])
 const cards=R.map(crossingSection)
 function detect(key,i){
  const c=cards[i]
  if(key.includes('隧道')){
   if(!c||c[0]>=6)return 0
   let type=['公路侧','远离','近中央'][c[0]>>1],pos=['下中上','远中近','低中高'][c[0]>>1][c[1]]
   return +(key.startsWith(c[0]%2?'对方':'己方')&&key.includes(type)&&key.endsWith(pos))
  }
  if(/(高地|公路)[上下]$/.test(key))return +(!!c&&c[0]===(key.includes('公路')?6:8)+Number(key.startsWith('对方'))&&c[1]===(key.endsWith('下')?0:2))
  return 0
 }
 const zones=R.map((r,i)=>zone(r,i))
 function active(key,i){
  if(key.startsWith('R ')||key.startsWith('B ')){
   let x=key.startsWith('R ')?R[i].x:28-R[i].x,y=key.startsWith('R ')?R[i].y:15-R[i].y
   return zone({x,y},0)===key.slice(2).replace('增益点','')
  }
  return zones[i]===key.slice(2)
 }
 for(let side of [0,1]){
  const code=side?'0A04':'0101'
  set(code,G['0x'+code][3].map(([key])=>{
   if(key.includes('隧道')||/(高地|公路)上$/.test(key))return +R.some((r,i)=>i>=4&&detect(key,i))
   if(key.includes('阵地')&&!key.includes('·')){
    const k=Number(key[0]==='B'),v=T[k],front=key.includes('前哨')
    return (front?v.front:v.home)!==side?2:(front?v.temp:v.home!==k)?1:0
   }
   if(key==='己方制高点'||key==='对方制高点'||key.endsWith('补给区'))return +R.some((r,i)=>(i>>2)===side&&r.h&&zones[i]===key.slice(2))
   if(!key.endsWith('增益点'))return null
   const k=Number(key[0]==='B'),vTeam=T[k]
   if(key.includes('增益点')&&(key.includes('中央')||key.includes('前哨')?vTeam.front:vTeam.home)!==side)return key.includes('中央')?3:4
   if(key.includes('堡垒'))return (vTeam.defender>=0?(side===k?1:2):0)+(vTeam.attackingFort?(side===k?2:1):0)
   let v=0;R.forEach((r,i)=>{if(r.h&&active(key,i))v|=(i>>2)===side?1:2})
   return key.includes('增益点')?v:v&1
  }))
 }
 set('0101',[null,...[false,true].map(big=>!!v.larger!==big?0:v.attemptEnd>t?2:v.energyEnd>t?1:0)])
 d['0x0101/对方飞镖最近命中时间']=Math.floor((T[1].lastDart||0)/10)
 d['0x0101/最近命中对象']=T[1].lastMode??0
 // 0x0A04 carries the decoded values in two packed words too.
 const words=G['0x0A04'][3].map(([key])=>d['0x0A04/'+key]||0)
 const pack=(start,offsets)=>offsets.reduce((value,bit,j)=>value+words[start+j]*2**bit,0)
 set('0A04',[null,null,pack(4,[0,1,4,7,10,13,14,16,18,21]),
   pack(14,[...Array(22).keys(),22,24,26,28])])
 return d
}
function row(t,withPose=false){
 let values={},cache=new Map()
 for(let a of fields){
  let hz=parseInt(G[a.code][1]),i=[1,3,10].includes(hz)?Math.ceil(Math.floor(t*hz/10)*10/hz):t
  if(!cache.has(i))cache.set(i,liveValues(F[i],i))
  values[a.id]=read(F[i],i,a,cache.get(i))
 }
 const sample={fields:values,decision:F[t].decision}
 if(withPose){
  const order=sample.decision?F[t].labelPose:null
  sample.pose=order?.pose??null
  sample.enhanced=order?Number(order.enhanced):null
 }
 return sample
}
function exportSet(){
 pause()
 let format=$('format').value,parts=[],csv=format==='csv'
 const withPose=$('poseLabels').checked
 const quote=v=>v==null?'':'"'+String(v).replaceAll('"','""')+'"'
 if(csv)parts.push('\ufeff'+[...fields.map(a=>a.id),'decision',...(withPose?['pose','enhanced']:[])].map(quote).join(',')+'\r\n')
 if(format==='json')parts.push('[')
 for(let t=0;t<F.length;t++){
  let obj=row(t,withPose)
  parts.push(csv?[...Object.values(obj.fields),obj.decision,...(withPose?[obj.pose,obj.enhanced]:[])].map(quote).join(',')+'\r\n':JSON.stringify(obj)+(format==='jsonl'?'\n':t<F.length-1?',':''))
 }
 if(format==='json')parts.push(']')
 download('模型数据.'+format,parts)
}
// Reserve complete swept segments, including the positions of units yet to move.
const spacing=.8
function safeStep(a,b,c,d){
 const x=a.x-c.x,y=a.y-c.y,u=b.x-d.x-x,v=b.y-d.y-y
 const t=Math.max(0,Math.min(1,-(x*u+y*v)/(u*u+v*v||1)))
 return Math.hypot(x+t*u,y+t*v)>=spacing
}
function separated(R){
 return R.every((a,i)=>R.every((b,k)=>k<=i||safeStep(a,a,b,b)))
}
function reserve(old,plans,t){
 const chosen=old.slice()
 const order=Array.from(old.keys()).sort((i,k)=>(old[k].blocked||0)-(old[i].blocked||0)||((i+t)%8-(k+t)%8))
 for(const i of order){
  const a=old[i],b=plans[i]
  if(a.x===b.x&&a.y===b.y){chosen[i]=b;continue}
  if(zoneClear(i,a.x,a.y,b.x,b.y)&&chosen.every((d,k)=>k===i||safeStep(a,b,old[k],d))){
   b.blocked=0;chosen[i]=b;continue
  }
  const r={...a,blocked:(a.blocked||0)+1,v:0}
  if(!r.path.length&&a.auto)nextLeg(r,i)
  if(r.deck&&r.blocked>=3&&r.jumpFrom){
   const goal=r.path[0];r.path=[[...r.jumpFrom,'跳跃']];r.jumpFrom=goal.slice(0,2);r.blocked=0
  }else if(!r.deck&&r.blocked%4===1)yieldSpace(r,i,old,t)
  chosen[i]=r
 }
 return chosen
}
function worksite(i){return pointAt(i>>2,13.18,8.1)}
function terrainTransit(a,b){
 if(a.deck||b.deck||(a.jumps||0)!==(b.jumps||0))return true
 const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)
 const steps=Math.max(1,Math.ceil(d/.05))
 for(let k=0;k<=steps;k++){
  const x=a.x+dx*k/steps,y=a.y+dy*k/steps
  if(terrain(x,y)>=2||d>.001&&Math.abs(grade(x,y,dx/d,dy/d))>.04)return true
 }
 return false
}
function fireLocked(r){return !!(r.crossing||r.deck||terrain(r.x,r.y)>=2)}
function immune(r,i,t){
 return r.inv>t||i%4===0&&(zone(r,i)==='补给区'||r.shieldAt===t&&zone(r,i)==='装配区')
}
function actualCooling(r,i,e){
 return Math.floor((e.base+e.extra)/(i%4===3&&r.pose!==1?3:1))
}
function depot(i){
 const [x,y]=[[1.6,1.2],[2.75,1.2],[1.6,2.4],[2.75,2.4]][i%4]
 return i<4?[x,y]:[28-x,15-y]
}
function jobStep(r,i,t,team,E,R){
 const step=r.plan?.steps[r.step]
 const requested=i%4===0&&step&&r.arrived!=null&&!r.actionDone?assemblyLevel(step):0
 if(!r.auto&&!requested||!r.h||r.weak||r.deck||r.returning||r.installed||r.stage==='指定移动'&&r.path.length)return
 const order=team.order||(team.fourth?'1234':'123')
 const next=Number(order[team.payouts.length]||0)
 // A custom sequence can finish at a different level than the scenario schedule.
 const d=requested||(team.level<3&&(!next&&team.payouts.length>=3||next>team.level+1)?team.level+1:next===4&&team.level===4?0:next)
 if(requested&&(d>team.level+1||d===4&&team.level===4||t<(d-1)*600)){
  r.stage=d>team.level+1?'请先完成前一级装配':d===4&&team.level===4?'四级已完成':'等待 '+(d-1)*60+' 秒解锁';return
 }
 const unlocked=team.level>=3||t>=10*(300-team.deficit/50-2*team.lag/3)
 const install=!requested&&unlocked&&(!d||team.level<3&&!r.progress)
 if(!install&&(!d||t<(d-1)*600))return
 const goal=install?depot(i):worksite(i)
 const job=install?'安装发射机构':'装配 '+d+' 级'
 if(r.job!==job){
  r.path=route(r,...goal,i)||[];r.job=job;r.stage=job;r.progress=0;r.wait=0
 }
 if(Math.hypot(r.x-goal[0],r.y-goal[1])>.28||!install&&zone(r,i)!=='装配区'){
  if(!r.path.length)r.path=route(r,...goal,i)||[]
  if(r.progress&&++r.absent>=150){r.progress=0;E.push(r.id+' 离区装配失败')}
  return
 }
 r.path=[];r.v=0;r.absent=0
 const other=R[i?0:4]
 if(!install&&other.progress&&other.job?.startsWith('装配')&&(d===4||other.job==='装配 4 级')){
  r.stage='等待科技核心';return
 }
 r.stage=job;r.progress++
 const duration=install?8:assemblySeconds(r,i,team,d)
 r.stage=job+' · '+(r.progress/10).toFixed(1)+' / '+duration+' 秒'
 if(!install){r.assemblyTicks=(r.assemblyTicks||0)+1;if(r.assemblyTicks<=450)r.shieldAt=t}
 if(r.progress<duration*10)return
 if(install)r.installed=true
 else{
  if(d>team.level)r.assemblyTicks=0
  const rate=reward(team,d,t)
  if(requested)r.actionDone=true
  E.push(r.id+' 装配收益 +'+rate+' 金币 / 10 秒')
 }
 const max=install?600:[400,450,500,600,600][team.level]
 r.h+=max-r.max;r.max=max;upgrade(r,i,team)
 E.push(r.id+' '+job+'完成')
 r.job=null;r.progress=0;r.leg=0
}
