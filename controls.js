let pending=null
function cancelPoint(){
 pending=null;$('confirmMove').hidden=true;$('cancelMove').hidden=true
 msg('已取消选点，原路线保留。');draw()
}
function previewPoint(r,x,y,path){
 pending={frame:now(),i:j,x,y,path}
 $('confirmMove').hidden=false;$('cancelMove').hidden=false
 msg(r.id+' 预选 ('+x+', '+y+') m · Enter 确认，Esc 或右键取消')
 draw()
}
$('cancelMove').onclick=cancelPoint
$('confirmMove').onclick=()=>{
 if(!pending||pending.frame!==now()||pending.i!==j)return cancelPoint()
 const {x,y,path}=pending,r=now().robots[j]
 pending=null
 edit(r.id+' 前往 '+x+', '+y,f=>Object.assign(f.robots[j],{path,plan:null,poseOrder:null,posePending:false,aim:null,auto:r.plan?r.priorAuto:r.auto,job:null,deck:false,returning:false,stage:'指定移动',wait:0,dwell:4}))
}
cv.oncontextmenu=e=>{e.preventDefault();if(pending)cancelPoint()}
document.addEventListener('keydown',e=>{
 if(!pending)return
 if(e.key==='Escape')cancelPoint()
 if(e.key==='Enter'&&!e.target.matches('input,select')){e.preventDefault();$('confirmMove').click()}
})
$('mode').onchange=()=>{if(pending)cancelPoint()}
$('cancelOrder').onclick=()=>{
 const r=now().robots[j]
 if(r.deck)return msg('落地后可以撤销移动指令。')
 edit(r.id+' 取消移动',f=>Object.assign(f.robots[j],{path:[],v:0,wait:0,stage:'已撤销'}))
}
function order(fn){
 pause()
 if(now().ended)return msg('本局已结束。')
 const f=structuredClone(now());f.manual=true
 if(!fn(f,j,n))return msg(ids[j]+' · '+(f.denied||'当前操作不可用'))
 delete f.manual
 edit(ids[j]+' · 手动操作',a=>Object.assign(a,f))
}
$('buyLife').onclick=()=>order(buyLife)
$('heal').onclick=()=>order((f,i,t)=>remote(f,i,t,true))
$('refill').onclick=()=>order((f,i,t)=>remote(f,i,t,false))
$('stance').onclick=()=>order((f,i,t)=>{
 if(i%4!==3)return deny(f,'仅哨兵可切换姿态')
 const r=f.robots[i],pose=+$('pose').value,enhanced=$('enhance').checked
 if(!posture(r,pose,enhanced,t,f))return false
 r.poseOrder={pose,enhanced};r.posePending=false;return true
})
$('toggleAuto').onclick=()=>order((f,i)=>{const v=f.teams[i>>2];v.automatic=!v.automatic;return true})
$('autoRev').onclick=()=>order((f,i)=>{const v=f.teams[i>>2];v.autoBuy=!v.autoBuy;return true})
$('rune').onclick=()=>order((f,i,t)=>startRune(f,i>>2,t))
$('openGate').onclick=()=>order((f,i,t)=>{
 const k=i>>2,v=f.teams[k],mode=$('dartAim').selectedIndex
 if(v.switchable&&t<v.gateAt+370&&mode>0){v.gateTarget=mode;v.switchable=false;return true}
 return gate(f,k,t,mode)
})
$('launch').onclick=()=>order((f,i,t)=>launch(f,i>>2,t))
function systemPanel(f,r){
 if(pending&&(pending.frame!==f||pending.i!==j))pending=null
 $('confirmMove').hidden=$('cancelMove').hidden=!pending
 $('cancelOrder').hidden=r.stage!=='指定移动'||!r.path.length
 const a=attributes(r,j,n),v=f.teams[j>>2],age=n-v.gateAt,sec=t=>Math.max(0,(t-n)/10).toFixed(1)
 const nextRune=[900,1800,2550,3300].find(t=>t>n)
 const remaining=n<1800?v.small:v.big
 $('rune').textContent=v.attemptEnd>n?'击打剩余 '+sec(v.attemptEnd)+' 秒':v.energyEnd>n?'增益剩余 '+sec(v.energyEnd)+' 秒':
  remaining?'启动'+(n<1800?'小符':'大符')+'（余 '+remaining+' 次）':nextRune?sec(nextRune)+' 秒后刷新'+(nextRune<1800?'小符':'大符'):'开符机会已用完'
 $('rune').disabled=!!f.ended
 const buff=$('runeBuff')
 buff.textContent=robotRuneBuff(v,r,j,n);buff.hidden=!buff.textContent
 $('spec').textContent='Lv.'+r.level+' · '+r.h+'/'+r.max+' HP · '+a.power+' W · 弹 '+r.ammo+' · 热 '+Math.ceil(r.heat)+'/'+a.limit+(infant(j)?' · 经验 '+r.xp:'')+(r.h?'':' · 复活读条 '+r.rev)
 if(j%4===3){
  const e=effects(r,j,n)
  $('spec').textContent+=' · '+(r.pose===1&&r.enhanced?'零热量':'冷却 '+actualCooling(r,j,e)+'/秒')+' · 防御 '+e.def+'% · 易伤 '+e.expose+'%'
 }
 if(j%4===0&&r.h&&zone(r,j)==='装配区'){
  const remaining=Math.max(0,450-(r.assemblyTicks||0))/10
  $('spec').textContent+=r.shieldAt===n?' · 装配无敌'+(r.progress?' 剩 '+remaining.toFixed(1)+' 秒':''):
   r.inv>n?' · 复活无敌':remaining===0?' · 装配无敌已用完':' · 未触发装配无敌'
 }
 $('buyLife').textContent='买活 '+buyPrice(r,n)+' 金';$('buyLife').disabled=!!r.h
 $('heal').textContent=r.healAt?'回血 '+sec(r.healAt)+'s':'回血 '+(50+Math.ceil(n/30))+' 金'
 $('refill').textContent=r.ammoAt?'补弹 '+sec(r.ammoAt)+'s':'补弹 150 金'
 $('stances').hidden=j%4!==3
 $('stance').textContent=['','进攻','防御','移动'][r.pose]+(r.enhanced?'强化':r.faded?'衰减':'')+(r.switchAt>n?' · '+sec(r.switchAt)+'s':' · 切换')
 $('stance').classList.toggle('active',!!r.enhanced)
 $('stance').disabled=!r.h||r.switchAt>n
 $('autoRev').textContent='策略买活 '+(v.autoBuy?'开':'关')
 $('toggleAuto').textContent='自动飞镖 / 机关 '+(v.automatic?'开':'关')
 $('openGate').textContent=v.switchable&&age<370?'切换基地目标':'开启闸门'
 const arrow=v.flights.find(p=>!p.dart)
 drawProfile(v.lastLob)
 $('special').innerText=teamName[j>>2]+'方 · 飞镖 '+v.dartCount+'/4 · '+(age<70?'开闸中 '+sec(v.gateAt+70)+'s':age<370?'发射剩 '+sec(v.gateAt+370)+'s':age<520?'冷却 '+sec(v.gateAt+520)+'s':gateReady(v,n)?'可开闸':'待解锁')+
 '\n'+dartNames[v.gateTarget]+' · 偏移 '+Math.round((v.offset||0)*1000)+' mm · 命中 '+v.dartHits+
 (v.blind>n?'\n操作手遮挡 '+sec(v.blind)+'s':'')+(v.lobResult?'\n上次吊射 · '+v.lobResult:'')+(arrow?'\n吊射 '+(arrow.angle*180/Math.PI).toFixed(1)+'° · 落点倒计时 '+sec(arrow.end)+'s':'')
}
function drawProfile(p){
 let el=$('arcProfile')
 if(!el){el=document.createElement('div');el.id='arcProfile';$('special').after(el)}
 if(!p){el.replaceChildren();return}
 const height=u=>p.z+p.vz*u*p.seconds-4.905*(u*p.seconds)**2
 const pos=u=>[12+242*u,108-6.6*height(u)]
 const path=Array.from({length:41},(_,i)=>pos(i/40).join(',')).join(' ')
 const u=Math.min(1,(n-p.start)/(p.end-p.start)),[x,y]=pos(u)
 el.innerHTML=`<svg viewBox="0 0 270 133" role="img" aria-label="最近一发吊射的侧视弹道" style="width:100%;display:block">
 <path d="M12 10V108H256 M12 42H256 M12 75H256" fill="none" stroke="#354b61"/>
 <polyline points="${path}" stroke="#f7c15a" stroke-width="2" fill="none"/>
 <circle cx="${x}" cy="${y}" r="4" fill="#fff"/>
 <g fill="#d2deee" font-size="11"><text x="14" y="16">吊射 · 侧视</text><text x="256" y="16" text-anchor="end">峰值 ${(p.z+p.vz*p.vz/19.62).toFixed(1)} m</text>
 <text x="12" y="125">${u===1?'上次飞行':'飞行中'} ${(u*p.seconds).toFixed(2)} s</text><text x="256" y="125" text-anchor="end">水平距离 ${(p.vx*p.seconds).toFixed(1)} m</text></g></svg>`
}
