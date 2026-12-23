// Rulebook Fig. 7-1, table 7-4. No-entry volumes do not block projectiles.
const exclusionZones=[]
function zonePair(name,red,shared=false){
 for(const side of [0,1]){
  const polygon=side?red.map(([x,y])=>[28-x,15-y]):red
  exclusionZones.push({name:(side?'蓝':'红')+'方'+name,polygon,side,shared})
 }
}
zonePair('补给禁区',[[0,0],[3.5,0],[3.5,2.7],[2.65,3.2],[0,3.2]])
zonePair('装配禁区',assemblyPads[0])
zonePair('基地禁区',[[1.65,7.95],[2.45,8.45],[3.3,7.95],[3.3,7.05],[2.45,6.55],[1.65,7.05]],true)
zonePair('飞镖发射站禁区',[[0,13.55],[2.85,13.55],[2.85,15],[0,15]],true)
function touchesZone(p,x,y,radius){
 if(inside(p,x,y))return true
 for(let k=0;k<p.length;k++){
  const [u,v]=p[k],[a,b]=p[(k+1)%p.length],dx=a-u,dy=b-v
  const t=Math.max(0,Math.min(1,((x-u)*dx+(y-v)*dy)/(dx*dx+dy*dy)))
  if((x-u-t*dx)**2+(y-v-t*dy)**2<=radius**2)return true
 }
 return false
}
// Half a 10 cm cell diagonal plus half the segment sampling interval (rounded up).
const zoneMasks=[new Uint8Array(grid.length),new Uint8Array(grid.length)]
const hullRadius=.4,clearanceRadius=hullRadius+Math.SQRT2*.05+.02
exclusionZones.forEach(({polygon,side,shared},index)=>{
 const xs=polygon.map(p=>p[0]),ys=polygon.map(p=>p[1])
 const left=Math.max(0,Math.floor((Math.min(...xs)-clearanceRadius)*10))
 const right=Math.min(280,Math.ceil((Math.max(...xs)+clearanceRadius)*10))
 const bottom=Math.max(0,Math.floor((Math.min(...ys)-clearanceRadius)*10))
 const top=Math.min(150,Math.ceil((Math.max(...ys)+clearanceRadius)*10))
 for(let y=bottom;y<top;y++)for(let x=left;x<right;x++){
  if(!touchesZone(polygon,(x+.5)/10,(y+.5)/10,clearanceRadius))continue
  zoneMasks[1-side][280*y+x]=index+1
  if(shared)zoneMasks[side][280*y+x]=index+1
 }
})
function forbidden(i,x,y){
 return exclusionZones[zoneMasks[i>>2][ix(x,y)]-1]?.name
}
// Check all crossed cells even when the segment clips only a corner.
function zoneClear(i,x,y,u,v){
 if(!Number.isFinite(x+y+u+v)||Math.min(x,u)<0||Math.min(y,v)<0||Math.max(x,u)>=28||Math.max(y,v)>=15)return false
 const mask=zoneMasks[i>>2]
 let col=Math.floor(x*10),row=Math.floor(y*10)
 const endX=Math.floor(u*10),endY=Math.floor(v*10)
 const sx=Math.sign(endX-col),sy=Math.sign(endY-row)
 const dx=sx?1/Math.abs((u-x)*10):Infinity,dy=sy?1/Math.abs((v-y)*10):Infinity
 let tx=sx?Math.abs(col+(sx>0?1:0)-x*10)*dx:Infinity
 let ty=sy?Math.abs(row+(sy>0?1:0)-y*10)*dy:Infinity
 if(mask[row*280+col])return false
 while(col!==endX||row!==endY){
  if(row===endY||col!==endX&&tx<=ty){col+=sx;tx+=dx}
  else{row+=sy;ty+=dy}
  if(mask[row*280+col])return false
 }
 return true
}
function paintZones(c,i,line){
 $('zoneKey').textContent=ids[i]+' · 斜纹禁入 · 青色己方可通行'
 c.save()
 for(const {polygon,side,shared} of exclusionZones){
  const blocked=shared||side!==(i>>2)
  line(polygon);c.closePath()
  if(blocked){
   c.lineJoin='round';c.lineWidth=2*clearanceRadius*40
   c.strokeStyle='#ff645533';c.stroke()
  }
  c.fillStyle=blocked?'#eb54449c':'#3bd6ba4a'
  c.strokeStyle=blocked?'#ffb49f':'#6cedda'
  c.lineWidth=1.5;c.fill();c.stroke()
  if(!blocked)continue
  c.save();c.clip();c.beginPath()
  for(let x=-600;x<1120;x+=10){c.moveTo(x,600);c.lineTo(x+600,0)}
  c.stroke();c.restore()
 }
 c.restore()
}
