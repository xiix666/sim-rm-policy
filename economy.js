// Rule 5.2. Local plate dimensions and dispersion are simulation parameters (mm).
const plate={w:130,h:60}
function median(a){
 a.sort((x,y)=>x-y)
 return (a[a.length>>1]+a[(a.length-1)>>1])/2
}
function accuracy(v){
 return v.points&&v.fired?v.points.length/v.fired/Math.max(.5,v.sigma):0
}
function radius(v,e){
 if(v.ax==null)return 0
 const a=accuracy(v),b=accuracy(e)
 return a?Math.sqrt(plate.w*plate.h/Math.PI*a*a/(2*b*b+a*a)):0
}
function reinforce(f,k,x,y){
 const v=f.teams[k]
 if(!v.tokens||v.points.length<10||f.ended||![x,y].every(Number.isInteger)||x<0||x>plate.w||y<0||y>plate.h)return false
 v.ax=x;v.ay=y;v.tokens--
 f.events.push(teamName[k]+'方加固装甲 ('+x+', '+y+') mm')
 return true
}
function armorTick(f,t){
 f.teams.forEach((v,k)=>{
  v.points??='';v.tokens??=0
  if(t>0&&t%600===0)v.tokens++
  const e=f.teams[1-k]
  if(v.tokens&&v.points.length>=10){
   const x=Math.round(e.mx??65),y=Math.round(e.my??30)
   if(v.ax==null||Math.hypot(x-v.ax,y-v.ay)>3)reinforce(f,k,x,y)
  }
 })
}
function plateHit(f,i,defender,point){
 const a=f.teams[i>>2],b=f.teams[defender],seed=f.robots[i].seed
 const seq=(a.points||'').length
 const u=k=>rand(seed,i,200000+8*seq+k)
 const x=point?.[0]??Math.round((u(0)+u(1)+u(2))*plate.w/3)
 const y=point?.[1]??Math.round((u(3)+u(4)+u(5))*plate.h/3)
 const factor=b.ax==null?1:Math.hypot(x-b.ax,y-b.ay)<=radius(b,a) ? .5 : 1.5
 // A packed immutable string keeps historical frames independent and JSON-safe.
 a.points=(a.points||'')+String.fromCharCode(256+x+131*y)
 const xs=[],ys=[]
 for(let p of a.points){
  const q=p.charCodeAt(0)-256
  xs.push(q%131);ys.push(Math.floor(q/131))
 }
 a.mx=median(xs.slice());a.my=median(ys.slice())
 a.sigma=median(xs.map((v,k)=>Math.hypot(v-a.mx,ys[k]-a.my)))
 b.impact={x,y,factor}
 return factor
}
function assemblyOrder(k){
 const input=$('order'+k)
 const s=input.value.replace(/[\s,，、→-]/g,'')||($('fourth').checked?'1234':'123')
 let highest=0
 for(const c of s){
  if(!'1234'.includes(c)||+c>highest+1||c==='4'&&highest===4){
   input.setCustomValidity('请从一级逐级解锁，可重复一至三级，四级仅一次')
   input.reportValidity();return
  }
  highest=Math.max(highest,+c)
 }
 input.setCustomValidity('')
 return s
}
function rates(v){return v.rates??[40,20,20,40].slice(0,v.payouts.length)}
function income(v,g){v.gold+=g;v.total+=g}
function payday(v,t){
 if(t>=10&&t<=3610&&(t-10)%600===0)income(v,t===10?800:t===3610?300:100)
 v.payouts.forEach((due,k)=>{
  if(t>=due){income(v,rates(v)[k]);v.payouts[k]+=100}
 })
}
function reward(v,d,t){
 const rate=d>v.level?[40,20,20,40][d-1]:[4,8,12][d-1]
 if(!rate||d>v.level+1||t<(d-1)*600)return false
 v.completed=(v.completed||'')+d;v.rates=[...rates(v),rate];v.payouts.push(t+100)
 v.level=Math.max(v.level,d)
 return rate
}

const timing=__TIMING__
function timingSample(key,u){
 const q=timing[key],x=u*(q.length-1),a=Math.floor(x)
 return q[a]+(x-a)*((q[a+1]??q[a])-q[a])
}
function assemblySeconds(r,i,v,d){
 const u=rand(r.seed,i,540000+v.payouts.length*5+d)
 if(d===4)return 30+Math.floor(u*16)
 return v.durations[d-1]||Math.round(timingSample('等级'+d,u))
}
