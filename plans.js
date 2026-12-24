const poseNames=['保持当前','进攻','防御','移动']
function posePicker(el,order){
 el.innerHTML='哨兵姿态 <select aria-label="哨兵姿态"><option value="0">保持当前</option><option value="3">移动</option><option value="1">进攻</option><option value="2">防御</option></select><label class="boost"><input type="checkbox">强化</label>'
 const select=el.querySelector('select')
 select.onchange=()=>{
  const box=el.querySelector('input')
  box.disabled=!+select.value
  if(box.disabled)box.checked=false
  box.parentElement.title=box.disabled?'先选择移动、进攻或防御':'强化该姿态'
 }
 showPose(el,order)
}
function showPose(el,order){
 const select=el.querySelector('select')
 select.value=order?.pose||0
 el.querySelector('input').checked=!!order?.enhanced
 select.onchange()
}
function readPose(el){
 const pose=+el.querySelector('select').value
 return pose&&!el.hidden?{pose,enhanced:el.querySelector('input').checked}:null
}
function poseLabel(order){return order?poseNames[order.pose]+(order.enhanced?' · 强化':''):'保持当前'}
function poseStatus(r,t){
 const status=r.posePending?' · 待切换 '+poseLabel(r.poseOrder)+' '+(Math.max(0,r.switchAt-t)/10||0).toFixed(1)+'s':
  r.poseOrder?.enhanced&&r['strong'+r.poseOrder.pose]>=150?' · 强化额度已用完':''
 return '当前 '+poseLabel(r)+status
}
function requestPose(r,order,t,f){
 r.poseOrder=order||null;r.posePending=!!order
 applyPose(r,t,f)
}
function applyPose(r,t,f){
 if(!r.posePending||!r.h)return
 const {pose,enhanced}=r.poseOrder
 const boost=enhanced&&r['strong'+pose]<150
 if(r.pose===pose&&!!r.enhanced===boost)r.posePending=false
 else if(!(t<r.switchAt)&&posture(r,pose,boost,t,f))r.posePending=false
}
posePicker($('quickPose'))
// Stored definitions are data only. Each run keeps an immutable snapshot in the frame.
const places={'当前位置':null,'装配区':null,'高地下开符点':[9,7.55],'高地下备用点':[9,8.8],'高地上打前哨':[13.35,10.6],'高地下打前哨':[18.8,10.7],'敌方堡垒':[21.43,7.5],'己方堡垒':[6.57,7.5],'敌方基地外围':[21.8,7.5],'己方基地外围':[4.1,7.5],'制高点':[1.6,12.35],'梯形高地':[5.35,12.55],'补给区':null,'地图坐标':null}
const aims=['不射击','自动交战','能量机关','前哨站','基地','吊射基地','敌方所有机器人','敌方1号','敌方3号','敌方4号','敌方7号']
const checks=['到达','持续执行','能量机关激活','机关增益结束','敌方基地开甲','敌方基地可受伤','我方基地开甲','占领敌方前哨','前哨被摧毁或易主','需要补给','补给完成','己方开镖','敌方开镖','飞镖命中','成功买活','等待秒数','比赛已过秒数','血量低于百分比','弹量不超过','金币至少','击毁目标','己方控制度领先','装配完成']
const actions=['无','开镖打前哨','开镖打固定','开镖打随机固定','开镖打随机移动','开镖打末端移动','发射飞镖','远程补弹','远程回血','买活','装配一级','装配二级','装配三级','装配四级']
function assemblyLevel(s){return Math.max(0,actions.indexOf(s.action)-9)}
let library=[],picking=null
try{library=JSON.parse(localStorage.rm27plans||'[]')}catch{}
// Seed only once. Edited or deleted presets belong to the user's library.
const sentryDefaults=[
 ['进攻','敌方基地外围','自动交战',1],
 ['回家防御','己方基地外围','自动交战',2],
 ['原地等待','当前位置','不射击',null]
]
function seedSentryPlans(){
 for(const [name,place,aim,pose] of sentryDefaults){
  if(library.some(p=>p.i===3&&p.name===name))continue
  const stance=quickOrders.get(name)||(pose?{pose,enhanced:false}:null)
  library.push({name,i:3,preset:true,end:'停车',steps:[{place,aim,stance,action:'无',
   until:'持续执行',value:5,timeout:0,supply:pose?'优先补给':'按步骤执行'}]})
 }
}
try{
 if(!localStorage.rm27seeded){
  seedSentryPlans()
  localStorage.rm27plans=JSON.stringify(library)
  localStorage.rm27seeded='1'
 }
}catch{seedSentryPlans()}
opts=opts.filter(name=>!sentryDefaults.some(([key])=>key===name))
function planPoint(s,i,r){
 if(assemblyLevel(s)||s.place==='装配区')return worksite(i)
 if(s.place==='当前位置')return [r.x,r.y]
 if(s.place==='补给区')return depot(i)
 if(s.place==='地图坐标')return [s.x,s.y]
 return pointAt(i>>2,...places[s.place])
}
function planCondition(s,f,r,i,t){
 const k=i>>2,v=f.teams[k],e=f.teams[1-k]
 switch(s.until){
 case '装配完成':return r.actionDone
 case '到达':return true
 case '能量机关激活':return v.energyEnd>t
 case '机关增益结束':return v.energyEnd>0&&v.energyEnd<=t
 case '敌方基地开甲':return e.open
 case '敌方基地可受伤':return !protectedBase(e,1-k)
 case '我方基地开甲':return v.open
 case '占领敌方前哨':return e.front===k
 case '前哨被摧毁或易主':return !e.post||e.owner===k
 case '需要补给':return !r.ammo||r.h<.3*r.max
 case '补给完成':return zone(r,i)==='补给区'&&r.h>=.85*r.max&&r.ammo>0
 case '己方开镖':return t-v.gateAt>=70&&t-v.gateAt<370
 case '敌方开镖':return t-e.gateAt>=70&&t-e.gateAt<370
 case '飞镖命中':return v.lastDart>=r.arrived
 case '成功买活':return r.buys>r.startBuys
 case '等待秒数':return t-r.arrived>=s.value*10
 case '比赛已过秒数':return t>=s.value*10
 case '血量低于百分比':return r.h*100<r.max*s.value
 case '弹量不超过':return r.ammo<=s.value
 case '金币至少':return v.gold>=s.value
 case '己方控制度领先':return v.control>e.control
 case '击毁目标':return s.aim==='前哨站'?e.owner===k||!e.post:s.aim.includes('基地')?!e.base:
   f.robots.every((b,h)=>(h>>2)===k||!b.h||(s.aim!=='敌方所有机器人'&&!s.aim.includes(b.id[1])))
 }
 return false
}
// Check the active step again after target retention and building selection.
function matchesOrder(r,i,target){
 if(!r.plan)return r.aim!=='不射击'
 const aim=r.plan.steps[r.step]?.aim
 if(!aim||aim!==r.aim||r.arrived==null)return false
 const enemy=1-(i>>2)
 if(target===12)return aim==='能量机关'
 if(aim==='自动交战')return true
 if(target<8)return target>>2===enemy&&(aim==='敌方所有机器人'||aim==='敌方'+ids[target][1]+'号')
 if(target<10)return aim==='前哨站'&&target===8+enemy
 return target===10+enemy&&(aim==='基地'||aim==='吊射基地'&&r.deployed)
}
function stepReady(s,f,r,i,t){
 const conditions=[s,...(s.extra||[])]
 return conditions[s.mode==='全部满足'?'every':'some'](c=>planCondition({...c,aim:s.aim},f,r,i,t))
}
function clearPlan(r){
 if(!r.plan)return
 if(r.job?.startsWith('装配')){r.job=null;r.progress=0}
 r.posePending=false;r.poseOrder=null;r.refilling=false;r.auto=r.priorAuto;r.plan=null;r.aim=null;r.deployed=false;r.arrived=null;r.planGoal=null;r.wait=0;r.path=[]
}
function advancePlan(r,i,f,t){
 const p=r.plan,s=p.steps[r.step],v=f.teams[i>>2]
 if(!r.h)return true
 if(assemblyLevel(s)&&r.installed){clearPlan(r);r.stage='已安装发射机构，停止装配决策';return true}
 if(i%4===0&&!r.installed&&s.aim!=='不射击'){
  r.auto=true;r.aim='不射击'
  return false
 }
 r.auto=false
 r.planGoal??=planPoint(s,i,r)
 // Interrupt before evaluating actions or completion, even while approaching.
 if(s.supply==='优先补给'&&!r.deck&&!r.crossing&&!r.refilling&&s.place!=='补给区'&&!assemblyLevel(s)&&
    (r.h<.3*r.max||(!r.ammo&&(i%4||r.installed)))){
  r.refilling=true;r.path=[];r.arrived=null;r.retryAt=0;r.deployed=false
 }
 if(r.refilling){
  r.aim='不射击'
  if(r.deck)return false
  if(zone(r,i)==='补给区'){
   r.path=[]
   if(r.h<.85*r.max||(!r.ammo&&(i%4||r.installed))||r.weak){
    r.stage=r.h<.85*r.max||r.weak?'补给中 · 等待恢复':'补给中 · 等待弹量或金币'
    return true
   }
   r.refilling=false;r.retryAt=0
  }else{
   if(!r.path.length&&t>=r.retryAt){r.path=route(r,...depot(i),i)||[];r.retryAt=t+10}
   r.stage=r.path.length?'优先补给 · 返回补给区':'补给区不可达 · 重试中'
   return !r.path.length
  }
 }
 const [x,y]=r.planGoal
 if(!r.deck&&Math.hypot(x-r.x,y-r.y)>.045){
  if(!r.path.length&&t>=(r.retryAt||0)){
   r.path=route(r,x,y,i)||[];r.retryAt=t+10
   r.stage=r.path.length?'前往 '+s.place:'目标不可达'
  }
  r.aim='不射击';r.deployed=false;return !r.path.length
 }
 if(r.deck)return false
 r.path=[];r.v=0;r.aim=s.aim;r.arrived??=t
 r.deployed=s.aim==='吊射基地'&&r.installed&&atArtillery(r,i)
 r.stage=s.aim+' · 等待'+[s,...(s.extra||[])].map(c=>c.until).join(s.mode==='全部满足'?' 且 ':' 或 ')
 if(s.aim==='能量机关'&&!atRune(r,i))r.stage='看不到己方符面 · 请调整站位'
 if(s.aim==='吊射基地'&&!r.deployed)r.stage='需安装发射机构并到达己方高地'
 const expired=s.timeout>0&&t-r.arrived>=s.timeout*10
 if(!expired&&r.posePending){r.stage='等待姿态切换';return true}
 if(!expired&&s.action!=='无'&&!r.actionDone){r.stage='等待'+s.action;return true}
 if(expired||stepReady(s,f,r,i,t)){
  if(assemblyLevel(s)){r.job=null;r.progress=0}
  r.step++;r.planGoal=null;r.arrived=null;r.aim=null;r.actionDone=false;r.retryAt=0
  if(r.step>=p.steps.length){
   if(p.end==='循环')r.step=0
   else{clearPlan(r);if(p.end==='停车'){r.auto=false;r.aim='不射击'}r.stage='执行完毕 · '+p.end}
  }
  if(r.plan&&i%4===3){
   r.poseOrder=p.steps[r.step].stance||null;r.posePending=!!r.poseOrder
  }
 }
 return true
}
function planActions(f,t){
 f.robots.forEach((r,i)=>{
  if(i%4===3)applyPose(r,t,f)
  if(!r.plan||r.actionDone||r.refilling&&r.h)return
  const s=r.plan.steps[r.step],a=actions.indexOf(s.action),k=i>>2
  if(a>=10)return
  if(a===9&&!r.h){r.actionDone=buyLife(f,i,t);return}
  if(r.arrived==null||!r.h||a<=0)return
  r.actionDone=a<=5?gate(f,k,t,a-1):a===6?launch(f,k,t):a===7||a===8?remote(f,i,t,a===8):false
  if(!r.actionDone)r.stage='等待'+s.action
 })
}
function atArtillery(r,i){
 const [x,y]=pointAt(i>>2,r.x,r.y)
 return zone(r,i)==='制高点'||x>3.3&&x<8&&y>11&&y<14.8
}
function atRune(r,i){
 const [x,y]=pointAt(i>>2,r.x,r.y)
 // Fig. 4-29 and 4-31. Face normal follows the diagonal assembly pad.
 if((14-x)*.68+(y-7.5)*.73<=0)return false
 const d=Math.hypot(r.x-14,r.y-7.5),start=groundZ(r.x,r.y)+.46
 // Approximate visibility to the hub, 2.1 m above the raised deck.
 for(let j=1;j<Math.ceil(d*25);j++){
  const u=j/(d*25),a=r.x+(14-r.x)*u,b=r.y+(7.5-r.y)*u
  if(inside(walls[16],a,b)||inside(walls[17],a,b))continue
  if(cover[Math.floor(b*10)*280+Math.floor(a*10)]>=start+(2.401-start)*u)return false
 }
 return true
}
function readyToShoot(r){return r.still>=3&&!r.path.length&&!r.deck&&r.v===0}
function planOptions(el){
 el.querySelector('.posePicker').hidden=+$('planCar').value%4!==3
 const heavy=+$('planCar').value%4===0
 for(const [k,list] of Object.entries({place:Object.keys(places),aim:aims,action:actions,until:checks})){
  const select=el.querySelector('[data-k="'+k+'"]'),previous=select.value
  const names=list.filter(name=>heavy?name!=='能量机关':!name.startsWith('装配')&&name!=='吊射基地')
  select.replaceChildren(...names.map(name=>new Option(name,name)))
  if(names.includes(previous))select.value=previous
 }
}
$('planCar').onchange=()=>{
 for(const el of $('steps').children){
  planOptions(el)
  for(const row of el.querySelectorAll('.extra'))row.refresh()
  el.querySelector('[data-k=place]').onchange()
 }
}
function planRow(s={}){
 const el=document.createElement('div');el.className='planRow'
 el.innerHTML='<section><b></b><select aria-label="目的地" data-k="place"></select><button class="pick">地图选点</button><input aria-label="x" type="number" step=".05" data-k="x" placeholder="X"><input aria-label="y" type="number" step=".05" data-k="y" placeholder="Y"><button class="up">↑</button><button class="remove">删除</button></section><section>攻击<select data-k="aim"></select>操作<select data-k="action"></select></section><section>转下一步<select data-k="mode"><option>任一满足</option><option>全部满足</option></select><select data-k="until"></select><input data-k="value" type="number" min="0" title="条件数值">超时跳过 / 秒<input data-k="timeout" type="number" min="0" title="0 为无限等待"></section><div class="extras"></div><section><button class="more">＋ 条件</button><select data-k="supply"><option>按步骤执行</option><option>优先补给</option></select><small class="supplyNote">血量低于 30% 或空弹回家，补完返回原点重新计时</small></section>'
 const picker=document.createElement('section');picker.className='posePicker'
 posePicker(picker,s.stance);el.children[1].after(picker)
 const node=k=>el.querySelector('[data-k="'+k+'"]')
 planOptions(el)
 function addCondition(c={}){
  const row=document.createElement('section');row.className='extra'
  row.innerHTML='<select aria-label="附加条件"></select><input type="number" min="0" aria-label="附加数值"><button>移除条件</button>'
  const [select,value,remove]=row.children
  row.refresh=()=>{
   const old=select.value||c.until
   const list=checks.filter(x=>!['持续执行','到达'].includes(x)&&(x!=='装配完成'||+$('planCar').value%4===0))
   select.replaceChildren(...list.map(x=>new Option(x,x)))
   select.value=list.includes(old)?old:list[0];select.onchange()
  }
  value.value=c.value??5
  select.onchange=()=>value.hidden=!checks.slice(15,20).includes(select.value)
  remove.onclick=()=>row.remove()
  row.refresh();el.querySelector('.extras').append(row)
 }
 el.querySelector('.more').onclick=()=>{
  addCondition({until:'需要补给'});update()
 }
 for(const c of s.extra||[])addCondition(c)
 for(const k of ['mode','supply','place','aim','action','until','x','y','value','timeout'])if(s[k]!=null)node(k).value=s[k]
 node('timeout').value=s.timeout||0;node('value').value=s.value??5
 const update=()=>{
  const supply=node('supply')
  supply.disabled=node('place').value==='补给区'||node('place').value==='装配区'||actions.indexOf(node('action').value)>=10
  if(supply.disabled)supply.selectedIndex=0
  el.querySelector('.supplyNote').hidden=supply.selectedIndex!==1
  node('x').hidden=node('y').hidden=node('place').value!=='地图坐标';node('value').hidden=!checks.slice(15,20).includes(node('until').value)}
 node('supply').onchange=node('place').onchange=node('until').onchange=update;update()
 node('action').onchange=()=>{
  if(actions.indexOf(node('action').value)>=10){
   node('place').value='装配区';node('aim').value='不射击';node('until').value='装配完成'
  }
  update()
 }
 node('aim').onchange=()=>{
  if(node('until').value==='到达')node('until').value=({'能量机关':'能量机关激活','前哨站':'前哨被摧毁或易主','不射击':'到达'})[node('aim').value]||'持续执行'
  update()
 }
 el.querySelector('.pick').onclick=()=>{picking=(x,y)=>{node('place').value='地图坐标';node('x').value=x;node('y').value=y;update()};$('planner').close();draw();msg('点击地图选择步骤坐标，Esc 取消。');cv.scrollIntoView({block:'center'})}
 el.querySelector('.remove').onclick=()=>{el.remove();renumber()}
 el.querySelector('.up').onclick=()=>{if(el.previousElementSibling)el.parentNode.insertBefore(el,el.previousElementSibling);renumber()}
 $('steps').append(el);renumber()
}
function renumber(){[...$('steps').children].forEach((el,i)=>el.querySelector('b').textContent=i+1)}
function parsePlan(text){
 return text.split(/[；;。\n]|然后|接着/).map(s=>s.trim()).filter(Boolean).map(line=>{
  line=line.replace(/([一二三四])级装配/g,'装配$1级').replace(/装配([1234])级/g,(_,d)=>'装配'+'一二三四'[d-1]+'级').replace(/能量机关被激活|开符成功/g,'能量机关激活').replace(/(攻击|打)敌方(基地|前哨)/g,'打$2').replace(/敌方全部机器人/g,'敌方所有机器人')
  const coord=line.match(/(\d+(?:\.\d+)?)\s*[,，]\s*(\d+(?:\.\d+)?)/)
  const rune=/开符|打符|打能量机关|攻击能量机关/.test(line)
  const aim=aims.slice().reverse().find(x=>line.includes(x)&&!['基地','前哨站','能量机关'].includes(x))||
   (rune?'能量机关':/吊射/.test(line)?'吊射基地':/(打|攻击)基地/.test(line)?'基地':/(打|攻击)前哨/.test(line)?'前哨站':/敌车|打人/.test(line)?'敌方所有机器人':'不射击')
  const place=coord?'地图坐标':Object.keys(places).find(x=>line.includes(x))||(rune?'高地下开符点':/回家|补给$|回补/.test(line)?'补给区':/占堡垒/.test(line)?'敌方堡垒':aim==='前哨站'?(/下面|高地下/.test(line)?'高地下打前哨':'高地上打前哨'):aim==='吊射基地'?'梯形高地':aim==='基地'?'敌方基地外围':'当前位置')
  const action=actions.slice(1).find(x=>line.includes(x))||(/开镖/.test(line)?'开镖打前哨':'无')
  const seconds=line.match(/(\d+)\s*秒/),hp=line.match(/血量低于\s*(\d+)/)
  const until=checks.slice(1).find(x=>line.includes(x))||(hp?'血量低于百分比':seconds?'等待秒数':/开甲|占堡垒/.test(line)?'敌方基地开甲':rune?'能量机关激活':aim==='前哨站'?'前哨被摧毁或易主':aim!=='不射击'?'持续执行':place==='补给区'?'补给完成':'到达')
  if(place==='当前位置'&&aim==='不射击'&&action==='无'&&until==='到达')throw Error('未识别「'+line+'」，请手动添加步骤')
  return {place:action.startsWith('装配')?'装配区':place,aim,action,until:action.startsWith('装配')&&until==='到达'?'装配完成':until,value:Number(hp?.[1]||seconds?.[1]||5),x:coord?.[1],y:coord?.[2]}
 })
}
function refreshPlans(){
 choices()
 const box=$('planList'),old=box.value
 box.replaceChildren(new Option('选择全局决策',''))
 library.forEach((p,k)=>box.add(new Option(ids[p.i]+' · '+p.name,k)))
 if([...box.options].some(o=>o.value===old))box.value=old
}
function openPlan(p){
 pause();pending=null;$('planCar').value=p?.i??j;$('planName').value=p?.name||'';$('planText').value=''
 $('finishPlan').value=p?.end||'恢复巡行';$('steps').replaceChildren();$('planError').textContent=''
 for(const s of p?.steps||[{}])planRow(s)
 $('planner').showModal()
}
function runPlan(p){
 if(p&&p.i%4&&p.steps.some(assemblyLevel))return msg('只有 1 号重装可以装配')
 if(!p)return msg('请先选择决策。')
 const i=p.i,r=now().robots[i],bounds=selectionBounds()
 if(i===3&&!bounds)return msg('请检查标注起止帧')
 if(r.deck||now().ended)return msg('请在落地后或未结束的场景中执行。')
 j=i
 edit(ids[i]+' 执行 '+p.name,f=>{
  const b=f.robots[i];clearPlan(b)
  Object.assign(b,{priorAuto:b.auto,auto:false,plan:p,step:0,path:[],job:null,returning:false,arrived:null,planGoal:null,aim:'不射击',startBuys:b.buys,actionDone:false,retryAt:0,stage:'准备执行'})
  if(i%4===3)requestPose(b,p.steps[0].stance,n,f)
  if(i===3)writeLabels(p.name,p.steps[0].stance,bounds,true)
 })
}
function savePlan(run){
 try{
  const name=$('planName').value.trim(),i=+$('planCar').value
  const steps=[...$('steps').children].map(el=>({stance:readPose(el.querySelector('.posePicker')),extra:[...el.querySelectorAll('.extra')].map(row=>({until:row.children[0].value,value:row.children[1].valueAsNumber})),...Object.fromEntries([...el.querySelectorAll('[data-k]')].map(x=>[x.dataset.k,x.type==='number'?x.valueAsNumber:x.value]))}))
  if(!name||!steps.length)throw Error('请输入名称并至少添加一步')
  for(const [idx,s] of steps.entries()){
   if(assemblyLevel(s)){
    if(i%4!==0)throw Error('只有 1 号重装可以装配')
    if(s.aim!=='不射击')throw Error('装配期间请选择不射击')
    s.place='装配区'
   }
   if(s.place==='地图坐标'&&forbidden(i,s.x,s.y))throw Error('第 '+(idx+1)+' 步会触及'+forbidden(i,s.x,s.y))
   if(s.place==='地图坐标'&&(!Number.isFinite(s.x+s.y)||!valid(terrain(s.x,s.y),i,now().robots[i].lane)))throw Error('第 '+(idx+1)+' 步坐标无效或地形不可达')
   if(s.aim==='能量机关'&&i%4===0)throw Error('重装不能打符')
   if(s.aim==='吊射基地'&&i%4!==0)throw Error('吊射仅限重装')
   if(s.extra.length&&['持续执行','到达'].includes(s.until))throw Error('组合条件请将首项改为具体条件')
   if(s.extra.some(c=>!(c.value>=0)))throw Error('请填写非负的附加条件数值')
   if(!(s.value>=0&&s.timeout>=0))throw Error('请填写非负数值')
   if(idx<steps.length-1&&s.until==='持续执行'&&!s.timeout)throw Error('持续执行需设置超时才能进入下一步')
  }
  const p={name,i,steps,end:$('finishPlan').value},next=library.filter(x=>x.i!==i||x.name!==name).concat(p)
  localStorage.rm27plans=JSON.stringify(next);library=next;refreshPlans();$('planList').value=library.length-1
  $('planner').close();if(run)runPlan(p);else msg('已保存 '+ids[i]+' · '+name)
 }catch(e){$('planError').textContent=e.message}
}
ids.forEach((id,i)=>$('planCar').add(new Option(id,i)))
$('planDelete').onclick=()=>{
 const item=library[$('planList').value]
 if(!item||!confirm('删除 '+ids[item.i]+' · '+item.name+'？'))return
 library=library.filter(p=>p!==item);localStorage.rm27plans=JSON.stringify(library);$('planList').value='';refreshPlans()
}
$('planNew').onclick=()=>openPlan()
$('planEdit').onclick=()=>openPlan(library[$('planList').value])
$('planRun').onclick=()=>runPlan(library[$('planList').value])
$('planStop').onclick=()=>{if(now().robots[j].deck)return msg('请落地后停止');edit(ids[j]+' 停止决策',f=>clearPlan(f.robots[j]))}
$('planParse').onclick=()=>{try{
 let text=$('planText').value.trim()
 const who=text.match(/^(?:给|让)?([蓝红])\s*([1347])号?\s*[，,:：]?/)
 const car=who?ids.indexOf(who[1]+who[2]):+$('planCar').value
 if(who)text=text.slice(who[0].length)
 const title=text.match(/^([^，。；:：]{1,18})[：:]/)
 if(title){$('planName').value=title[1];text=text.slice(title[0].length)}
 const rows=parsePlan(text);if(!rows.length)throw Error('请填写指令')
 if(car%4&&rows.some(s=>assemblyLevel(s)||s.until==='装配完成'||s.place==='装配区'))throw Error('只有 1 号重装可以装配')
 if(car%4&&rows.some(s=>s.aim==='吊射基地'))throw Error('吊射仅限重装')
 if(car%4===0&&rows.some(s=>s.aim==='能量机关'))throw Error('重装不能打符')
 $('planCar').value=car
 $('steps').replaceChildren();rows.forEach(planRow);$('planError').textContent='已解析，核对步骤后再保存。'
}catch(e){$('planError').textContent=e.message}}
$('planAdd').onclick=()=>planRow()
$('planSave').onclick=()=>savePlan(false)
$('planGo').onclick=()=>savePlan(true)
$('planClose').onclick=()=>$('planner').close()
document.addEventListener('keydown',e=>{if(picking&&e.key==='Escape'){e.preventDefault();picking=null;draw();$('planner').showModal()}})
refreshPlans()
