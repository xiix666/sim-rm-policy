// Rulebook 5.6.1, 5.6.2 and 5.6.4.9. State is flat so forks don't share counters.
const teamName=['红','蓝']
const initialField=side=>({...specialState(),base:10000,post:1000,owner:side,front:side,home:side,temp:false,open:false,
 capture:0,incursion:0,control:0,stock:100,spent:0,defender:-1,deficit:0,lag:0,rotating:true})
function pointAt(side,x,y){return side?[28-x,15-y]:[x,y]}
function structure(k){
 const [x,y]=pointAt(k%2,...(k<10?[10.9,3.6]:[2.45,7.5]))
 return {x,y,name:teamName[k%2]+(k<10?'前哨站':'基地')}
}
const protectedBase=(v,k)=>v.front===k&&!v.temp
const logistics=v=>.5+v.base/20000
function rebuild(v,side,E){
 v.owner=v.front;v.temp=false;v.post=500;v.capture=0
 E.push(teamName[side]+'前哨站 重建归'+teamName[v.owner]+'方')
}
function controlTick(f,t){
 const {teams:T,robots:R,events:E}=f
 for(const r of R){r.guard=false;r.vulnerable=false;r.stock=0;r.supplyPost=false}
 for(let k=0;k<2;k++){
  const v=T[k],enemy=1-k
  const occupants=(side,...names)=>R.flatMap((r,i)=>i>>2===side&&r.h&&!r.weak&&names.some(name=>name===zone(r,4*k)&&!(name==='前哨'&&t<v.postOff||name==='基地'&&t<v.baseOff))?[i]:[])
  const present=[0,1].map(s=>occupants(s,'前哨','中央高地').length>0)
  if(!(present[0]&&present[1])){
   if(v.temp&&!v.post&&v.owner===v.front&&present[1-v.owner]){
    if(++v.capture>=50){v.front=1-v.owner;rebuild(v,k,E)}
   }else if(v.temp){
    v.capture=present[v.front]?0:v.capture+1
    if(v.capture>=50){v.front=v.owner;v.temp=false;v.capture=0}
   }else{
    v.capture=Math.max(0,v.capture+(present[1-v.owner]?1:-1))
    if(v.capture>=50){
     v.front=1-v.owner;v.temp=true;v.capture=0
     E.push(teamName[v.front]+'方 临时控制'+teamName[k]+'前哨阵地')
     if(!v.post)rebuild(v,k,E)
    }
   }
  }
  if(!v.temp&&v.post)for(const i of occupants(v.front,'前哨'))R[i].supplyPost=true
  const enabled=v.front!==k
  const guards=enabled?occupants(k,'堡垒'):[]
  v.defender=guards.includes(v.defender)?v.defender:guards[0]??-1
  v.stock=Math.max(0,Math.min(500,100+Math.floor((10000-v.base)/15))-v.spent)
  if(v.defender>=0)Object.assign(R[v.defender],{guard:true,stock:v.stock,boost:Math.min(75,Math.floor((10000-v.base)/80))})
  const attackers=enabled&&t>=1800?occupants(enemy,'堡垒'):[]
  for(let i=enemy*4;i<enemy*4+4;i++){
   const r=R[i]
   if(attackers.includes(i)&&!v.open){
    r.fort=(r.fort||0)+1;r.fortLast=t;r.vulnerable=true
    if(r.fort>=100){v.open=true;E.push(r.id+' 展开'+teamName[k]+'方基地护甲')}
   }else if(t-(r.fortLast??-100)>30)r.fort=0
  }
  if(v.open)for(let i=enemy*4;i<enemy*4+4;i++)R[i].vulnerable=false
  v.attackingFort=attackers.length>0
  const attack=attackers.length||occupants(enemy,'基地').length,defend=guards.length||occupants(k,'基地').length
  if(!(attack&&defend)){
   v.incursion=v.home===k?Math.max(0,v.incursion+(attack?1:-1)):attack?0:v.incursion+1
   if(v.incursion>=50){v.home=1-v.home;v.incursion=0}
  }
  if(t>=1800||T[enemy].open)v.rotating=false
 }
 T.forEach((v,k)=>{
  if(t%10===0)v.control+=Number(T.every(w=>w.front===k))+3*Number(T.every(w=>w.home===k))
  v.deficit=Math.max(v.deficit,T[1-k].base-v.base);v.lag=Math.max(v.lag,T[1-k].control-v.control)
 })
 R.forEach((r,i)=>r.lambda=logistics(T[i>>2]))
}
function hitStructure(f,i,id,damage,dart=false){
 const k=id%2,v=f.teams[k],attacker=i>>2,post=id<10
 if(post?v.owner===attacker||!v.post:k===attacker||!dart&&protectedBase(v,k)||!v.base)return
 const owner=f.teams[post?v.owner:k]
 if(!dart)damage*=plateHit(f,i,post?v.owner:k)
 const def=dart?0:Math.max(owner.level>=4?50:owner.level>=3?25:0,owner.muted?0:owner.energyDef)
 const field=post?'post':'base',loss=Math.min(v[field],Math.round(damage*(1-def/100)))
 if(!dart)earn(f,i,post?loss*2:Math.ceil(loss/2))
 v[field]-=loss;if(!dart)f.teams[attacker].hits++;f.teams[attacker].damage+=loss
 f.events.push((dart?'飞镖':ids[i])+' 命中'+structure(id).name+' −'+loss)
 if(post&&!v.post)destroyPost(f,k,attacker)
 return true
}
function destroyPost(f,k,attacker){
 const v=f.teams[k]
 v.post=0
  v.rotating=false
  if(v.temp&&v.front===attacker)rebuild(v,k,f.events)
  else{v.temp=true;v.front=v.owner;v.capture=0}
}
function settle(f,t){
 const [a,b]=f.teams,dead=!a.base||!b.base
 if(!dead&&t<K)return
 const diff=dead?a.base-b.base:a.control-b.control||a.damage-b.damage||
  f.robots.reduce((sum,r,i)=>sum+(i<4?r.h:-r.h),0)
 f.winner=diff>0?1:diff<0?2:0
 f.ended=true
 f.events.push(diff?teamName[f.winner-1]+'方获胜':'平局')
}
function objectiveTarget(f,r,i,range){
 const side=i>>2,k=1-side,v=f.teams[k]
 const clear=(id)=>{
  const b=structure(id),d=Math.hypot(r.x-b.x,r.y-b.y)
  if(d>range)return false
  for(let s=.1;s<d-(id<10?.58:1.05);s+=.08)
   if(terrain(r.x+(b.x-r.x)*s/d,r.y+(b.y-r.y)*s/d)===1)return false
  return true
 }
 const aim=r.aim
 if((!aim||['自动交战','基地','吊射基地'].includes(aim))&&!protectedBase(v,k)&&v.base&&(r.deployed||v.open&&clear(10+k)))return 10+k
 if(!readyToShoot(r)||aim&&!['前哨站','自动交战'].includes(aim))return -1
 // Crossing midfield is reserved for capture or an explicit operator order.
 if(pointAt(side,r.x,r.y)[0]>14&&aim!=='前哨站')return -1
 for(const a of aim==='前哨站'?[k]:[side,k])if(f.teams[a].owner!==side&&f.teams[a].post&&clear(8+a))return 8+a
 return -1
}
function siegeGoal(r,i,t){
 const side=i>>2,k=1-side,role=i%4,v=now().teams[k]
 const own=now().teams[side]
 if(role===2&&r.ammo&&!r.weak&&r.h>=r.max*.4&&(own.attemptEnd>t||own.automatic&&own.energyEnd<=t&&(t<1800?own.small:own.big)))return [[9,7.55],'高地下定点开符']
 if(!role&&r.installed&&r.artillery)return r.lane===1?[[1.6,12.35],'制高点吊射']:[[5.35,12.55],'梯形高地吊射']
 if(!role&&!r.installed||r.h<r.max*.4)return
 if(t>=1800&&v.front===side&&!v.open&&role===1)return [[21.43,7.5],'占领堡垒']
 if(v.open&&!protectedBase(v,k)&&role!==3)return [[21.8,6.2+role*1.1],'攻击基地']
 if((role===2||!role)&&v.owner===k){
  if(!v.post)return [[16.65,10.8],'争夺前哨']
  return [role===2?[13.35,10.6]:[12,11],'压制前哨']
 }
 if(role===1&&t>300&&v.owner===k&&v.post)return [[13.6,11.65],'压制前哨']
}
function station(r,i){
 if(!r.auto||r.returning||r.job||r.path.length||!r.h)return false
 const goal=siegeGoal(r,i,n)
 if(!goal)return false
 const [x,y]=pointAt(i>>2,...goal[0])
 return Math.hypot(r.x-x,r.y-y)<.18
}
