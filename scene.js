let placing=3
const defaultStarts=()=>ids.map((_,i)=>pointAt(i>>2,...[[2.22,9.02],[3.81,8.02],[2.22,5.98],[3.81,6.98]][i%4]))
// Fig. 4-9, metres from the short edge and field midline. Mirror for blue.
const launchZone=[[.770,-1.1925],[2.208,-2.0225],[4.245,-.846],
 [4.245,.846],[2.208,2.0225],[.770,1.1925]].map(([x,y])=>[x,7.5+y])
function insideLaunch(i,x,y){
 const [a,b]=pointAt(i>>2,x,y)
 return launchZone.every(([u,v],k)=>{
  const [s,t]=launchZone[(k+1)%6],dx=s-u,dy=t-v
  return dx*(b-v)-dy*(a-u)>=hullRadius*Math.hypot(dx,dy)-1e-9
 })
}
const selectors=ids.map((id,i)=>{
 const row=document.createElement('div'),role=i%4
 row.className='carRow'
 const check=(key,text)=>'<label><input type=checkbox id='+key+i+'>'+text+'</label>'
 const pick=(key,title,a,b)=>'<select id="'+key+i+'" aria-label="'+id+title+'"><option value="0">'+title+' · '+a+'</option><option value="1">'+title+' · '+b+'</option></select>'
 const options=role===0?'<select id=heavy'+(i>>2)+'><option>吊射型</option><option>进攻型</option></select>':
  role===3?check('semi','半自动哨兵'):pick('fast','底盘','血量优先','功率优先')+pick('burst','发射','冷却优先','爆发优先')
 row.innerHTML='<button>'+id+' '+['重装','步兵','步兵','哨兵'][role]+'</button><select aria-label="'+id+'路线"></select><section>'+options+'</section>'+
  ['X','Y'].map(k=>'<input type=number step=.01 id=start'+k+i+' aria-label="'+id+k+'">').join('')
 $('routes').append(row)
 const select=row.querySelector('select')
 lanes.forEach((v,k)=>{if(role!==3||k===0||k===3)select.add(new Option(v,k))})
 select.value=defaults[i]
 if(i===4)$('heavy1').selectedIndex=1
 row.onclick=row.onfocusin=row.oninput=()=>chooseStart(i)
 return select
})
function setStarts(points){
 points.forEach(([x,y],i)=>{$('startX'+i).value=round(x);$('startY'+i).value=round(y)})
}
function startPoints(){
 return ids.map((_,i)=>[$('startX'+i).valueAsNumber,$('startY'+i).valueAsNumber])
}
function chooseStart(i){
 placing=i
 const points=startPoints(),c=$('spawnMap').getContext('2d')
 $('placing').textContent=ids[i]
 c.clearRect(0,0,1120,600)
 if(bg.naturalWidth)c.drawImage(bg,46,62,1120,600,0,0,1120,600)
 for(const side of [0,1]){
  c.beginPath()
  for(const [x,y] of launchZone){
   const [a,b]=pointAt(side,x,y)
   c.lineTo(a*40,600-b*40)
  }
  c.closePath();c.lineWidth=3
  c.strokeStyle=side?'#86c5ff':'#ff9da3'
  c.fillStyle=side?'#318bff38':'#ff455538'
  c.fill();c.stroke()
 }
 c.textAlign='center';c.font='bold 21px sans-serif'
 let error=''
 points.forEach(([x,y],k)=>{
  const row=$('routes').children[k],lane=+selectors[k].value
  const other=points.findIndex(([a,b],m)=>m!==k&&Math.hypot(a-x,b-y)<spacing-1e-8)
  let reason=''
  if(!Number.isFinite(x+y)||x<0||x>=28||y<0||y>=15)reason='坐标超出场地或未填写'
  else if(!insideLaunch(k,x,y))reason='车体须完整位于己方六边形启动区内'
  else if(forbidden(k,x,y))reason='触及'+forbidden(k,x,y)
  else if(!valid(terrain(x,y),k,lane)||!valid(grid[ix(x,y)],k,lane))reason='地形不可达'
  else if(other>=0)reason='与'+ids[other]+'间距不足 0.8 m'
  row.classList.toggle('chosen',i===k)
  row.classList.toggle('invalid',!!reason)
  if(reason&&!error)error=ids[k]+' · '+reason
  if(!Number.isFinite(x+y))return
  c.beginPath();c.arc(x*40,600-y*40,16,0,Math.PI*2)
  c.fillStyle=k<4?'#e64859':'#267bf0';c.fill()
  c.strokeStyle=reason?'#ffb94e':i===k?'#74ffdc':'white';c.lineWidth=i===k?7:2;c.stroke()
  c.fillStyle='white';c.fillText(ids[k][1],x*40,607-y*40)
 })
 $('spawnError').textContent=error
 return !error
}
function spawnCoords(e){
 const rect=$('spawnMap').getBoundingClientRect()
 return [28*(e.clientX-rect.left)/rect.width,15*(rect.bottom-e.clientY)/rect.height].map(v=>v.toFixed(2))
}
$('spawnMap').onmousemove=e=>$('spawnXY').textContent=spawnCoords(e).join(' , ')+' m'
$('spawnMap').onclick=e=>{
 const [x,y]=spawnCoords(e)
 $('startX'+placing).value=x;$('startY'+placing).value=y;chooseStart(placing)
}
$('defaultSpawn').onclick=()=>{setStarts(defaultStarts());chooseStart(placing)}
$('mix').onclick=()=>{selectors.forEach((s,i)=>s.selectedIndex=i%4===3?0:Math.floor(Math.random()*3));chooseStart(placing)}
$('cancel').onclick=()=>$('config').close()
$('randomJob').onchange=()=>{$('fixedJob').style.display=$('randomJob').checked?'none':'flex'}
$('create').onclick=()=>{
 if(!chooseStart(placing)||!$('seed').reportValidity())return
 const details=$('assemblySetup'),wasOpen=details.open
 details.open=true
 if(!assemblyOrder(0)||!assemblyOrder(1)||!$('randomJob').checked&&[1,2,3].some(k=>!$('duration'+k).reportValidity()||!$('duration'+k).value))return
 details.open=wasOpen
 $('config').close()
 fresh(selectors.map(s=>+s.value),$('seed').value===''?undefined:Number($('seed').value)>>>0,startPoints())
 msg('已创建场景，点击播放开始。')
}
