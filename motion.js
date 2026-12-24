// 10 Hz. Smooth grid corners without moving jump endpoints or cutting a wall.
function smoothRoute(r,path,i,map){
 const a=[[r.x,r.y],...path]
 const clear=(p,q)=>{
  if(!zoneClear(i,p[0],p[1],q[0],q[1]))return false
  const steps=Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/.035)
  for(let k=1;k<=steps;k++){
   const x=p[0]+(q[0]-p[0])*k/steps,y=p[1]+(q[1]-p[1])*k/steps
   const cell=ix(x,y)
   if(zoneMasks[i>>2][cell]||!valid(map[cell],i,r.lane))return false
  }
  return true
 }
 for(const radius of [7,5,3,2,1]){
  const src=a.slice()
  for(let k=1;k<a.length-1;k++){
   if(r.lane===2&&[src[k-1],src[k],src[k+1]].some(p=>grid[ix(...p)]===2))continue
   let d=Math.min(radius,k,a.length-1-k)
   while(d&&src.slice(k-d+1,k+d+1).some(p=>p[2]))d--
   if(!d)continue
   const p=src[k],l=src[k-d],h=src[k+d]
   const q=[(l[0]+2*p[0]+h[0])/4,(l[1]+2*p[1]+h[1])/4]
   if(clear(a[k-1],q)&&clear(a[k+1],q))a[k]=q
  }
 }
 return a.slice(1)
}
// Approximate grade along travel. Mirrored ramps, with the bore floor kept flat.
function grade(x,y,dx,dy){
 if(terrain(x,y)===3)return 0
 if(y>7.5){x=28-x;y=15-y;dx=-dx;dy=-dy}
 if(x>10.4&&x<17.9&&y>2.05&&y<3.5)return .19*dy
 if(x>17.3&&x<20.8&&y>.6&&y<4.25&&Math.abs(x-17.45-.7*(y-.6))<.78)return .2*(.82*dx-.57*dy)
 // Measured ramp edges rise ~200 mm over 1.27 m. The seams skew with y.
 const start=6.32-.5*(y-2.25)
 if(y>2.2&&y<3.8&&x>start&&x<start+1.27)return -.157*(dx+.5*dy)
 return 0
}
function speedLimit(r,i){
 let max=r.cap,x=r.x,y=r.y,s=0,ux=0,uy=0
 r.surface=''
 for(const [a,b,jump] of r.path){
  const d=Math.hypot(a-x,b-y)
  if(d<.001)continue
  const dx=(a-x)/d,dy=(b-y)/d,g=grade(x,y,dx,dy)
  const t=terrain(a,b),rough=t===2||terrain(x,y)===2
  let v=jump||t===4?1.05:rough?.72:g>.04?r.cap/(1+3.5*g):g<-.04?r.cap*.84:r.cap
  if(s===0)r.surface=jump||t===4?'台阶':rough?'起伏':g>.04?'上坡':g<-.04?'下坡':''
  if(ux||uy){
   const curvature=Math.hypot(dx-ux,dy-uy)/Math.max(.06,Math.min(.15,d))
   if(curvature>.01)v=Math.min(v,Math.sqrt(2.6/curvature))
  }
  max=Math.min(max,Math.sqrt(v*v+6*Math.max(0,s-.25)))
  s+=d;x=a;y=b;ux=dx;uy=dy
  if(s>2)break
 }
 // Let the integrator consume duplicate points and sub-millimetre residuals.
 return Math.min(max,Math.max(.02,Math.sqrt(5*s)))
}
// Project both vehicles along their paths. Check the next 1.25 s before moving.
function forecast(r,s){
 let x=r.x,y=r.y
 for(const [a,b] of r.path){
  const d=Math.hypot(a-x,b-y)
  if(d>s)return [x+(a-x)*s/d,y+(b-y)*s/d]
  s-=d;x=a;y=b
 }
 return [x,y]
}
// A reroute or reversal can leave a vehicle on the wrong track. Reverse
// straight to the entry apron before turning, retaining the original goal.
function clearRoughConflict(r,i,R,t){
 if(r.lane!==2||terrain(r.x,r.y)!==2||!r.path.length)return false
 const end=r.path.at(-1),[x,trackY]=forecast(r,.5),dir=Math.sign(x-r.x)
 if(!dir||grid[ix(...end)]===2)return false
 const west=r.x<14
 const laneY=west?(dir>0 ? .55 : 1.55):(dir>0?13.45:14.45)
 const offset=Math.abs(r.y-laneY)
 const obstruction=R.some((b,k)=>{
  if(k===i||(b.x-r.x)*dir<=0||Math.abs(b.x-r.x)>2.1||Math.abs(b.y-trackY)>=spacing-.00001)return false
  if(!b.h||!b.path.length||!b.cap)return true
  const [u]=forecast(b,.5)
  return (u-b.x)*dir<0&&offset>.45
 })
 if(!obstruction)return false
 const exit=west?(dir>0?4.55:7.75):(dir>0?20.25:23.45)
 const away=route(r,exit,r.y,i)
 if(!away)return false
 const origin={x:exit,y:r.y,lane:2}

 // A stopped vehicle requires using the other row even against traffic.
 const alternate=west?(r.y<1.05?1.55:.55):(r.y<13.95?14.45:13.45)
 const through=west?(dir>0?7.85:4.75):(dir>0?23.25:20.15)
 const cross=route(origin,through,alternate,i,grid,Math.round(alternate*10-.5))
 const back=route({x:through,y:alternate,lane:2},end[0],end[1],i)
 if(!cross||!back)return false
 r.path=away.concat(cross,back)
 r.avoiding=true;r.yieldUntil=t+5;r.avoidingSince=null
 return true
}
function anticipate(r,i,R,t){
 r.avoiding=false
 if(r.deck||!r.path.length||t<r.yieldUntil)return Infinity
 if(clearRoughConflict(r,i,R,t))return .72
 const pair=encounter(r,i,R,t)
 if(pair?.priority){
  const b=R[pair.peer]
  // Brake only for the remaining gap. reserve() still verifies swept distance.
  r.avoiding=true
  return Math.sqrt(4*Math.max(0,Math.hypot(b.x-r.x,b.y-r.y)-spacing-.07))
 }
 const rough=r.lane===2&&(grid[ix(r.x,r.y)]===2||r.path.slice(0,6).some(p=>grid[ix(...p)]===2))
 if(r.v<.05&&r.avoidingSince!=null&&t-r.avoidingSince>=3){
  r.avoidingSince=null
  if(yieldSpace(r,i,R,t))return .8
 }
 const nearby=R.filter((b,k)=>k!==i&&Math.hypot(r.x-b.x,r.y-b.y)<6)
 if(!nearby.length)return Infinity
 const speed=Math.min(rough ? .72 : r.cap,r.v+.8)
 for(let k=1;k<=10;k++){
  const dt=k*.125,s=dt*speed,[x,y]=forecast(r,s)
  for(const b of nearby){
   const [u,v]=forecast(b,b.h?dt*b.v:0),gap=Math.hypot(x-u,y-v)
   // A legal goal can be closer to a parked car than the cruising buffer.
   if(!b.path.length&&gap>=spacing&&Math.hypot(x-r.x,y-r.y)<.65&&
      Math.hypot(r.path.at(-1)[0]-r.x,r.path.at(-1)[1]-r.y)<.65)continue
   if(rough&&gap>=spacing+.035)continue
   if(gap>=1.01||gap>=Math.hypot(r.x-b.x,r.y-b.y)-.002)continue
   r.avoiding=true;r.avoidingSince??=t
   if(!rough&&t>=(r.replanAt??0)){
    r.replanAt=t+11
    const dx=x-r.x,dy=y-r.y,d=Math.hypot(dx,dy)||1
    const opposing=(u-b.x)*dx+(v-b.y)*dy<-.12
    // Bias opposite traffic to each vehicle's right, allowing a fallback by the wall.
    const bias=opposing?[u-.8*dy/d,v+.8*dx/d]:null
    if(divert(r,i,R,[u,v],bias,opposing?b:null))return Math.max(.6,r.v*.84)
   }
   return Math.sqrt(5*Math.max(0,s+gap-1.08))
  }
 }
 r.avoidingSince=null
 return Infinity
}
function divert(r,i,R,predicted,bias,moving){
 const end=r.path.at(-1)
 if(!end||r.deck)return false
 const map=grid.slice()
 for(const [x,y] of [...R.filter((b,k)=>i!==k&&b!==moving).map(b=>[b.x,b.y]),predicted,...(bias?[bias]:[])]){
  const radius=1.08
  for(let v=Math.max(0,Math.floor(y*10)-11);v<=Math.min(149,Math.floor(y*10)+11);v++)
   for(let u=Math.max(0,Math.floor(x*10)-11);u<=Math.min(279,Math.floor(x*10)+11);u++)
    {
     const dx=(u+.5)/10-r.x,dy=(v+.5)/10-r.y
     if(Math.hypot(dx,dy)<.36&&dx*(r.x-x)+dy*(r.y-y)>=0)continue
     if(Math.hypot(r.x+dx-x,r.y+dy-y)<radius)map[v*280+u]=1
    }
 }
 const p=route(r,end[0],end[1],i,map)
 if(p&&(p.length<r.path.length+85||R.some(b=>!b.h&&Math.hypot(r.x-b.x,r.y-b.y)<4))){
  r.path=p;return true
 }
 if(r.auto&&!r.job&&!r.returning&&r.stage!=='指定移动'&&map[ix(...end)]===1){
  r.path=[];return true
 }
 return false
}


// Both controllers read the same previous frame. Only the yielding car
// changes course; its peer keeps the corridor until the encounter clears.
function encounter(r,i,R,t){
 if(!r.path.length||r.deck||terrain(r.x,r.y)===2)return null
 const [x,y]=forecast(r,1)
 let closest=1.65,peer=-1
 R.forEach((b,k)=>{
  if(i===k||!b.h||!b.cap||!b.path.length||b.deck||terrain(b.x,b.y)===2)return
  const dx=b.x-r.x,dy=b.y-r.y,d=Math.hypot(dx,dy)
  if(d>=closest)return
  const [u,v]=forecast(b,1)
  const committed=b.yieldPeer===i&&b.yieldUntil>t
  if(!committed&&((x-r.x)*dx+(y-r.y)*dy<=0||(u-b.x)*dx+(v-b.y)*dy>=0))return
  peer=k;closest=d
 })
 if(peer<0)return null
 const b=R[peer]
 const active=b.yieldPeer===i&&b.yieldUntil>t
 const swap=b.stuckPeer===i&&b.stuckUntil>t||r.stuckPeer===peer&&r.stuckUntil>t
 return {peer,priority:active||(swap?i>peer:i<peer)}
}

// Commit to a free side or back-out corridor long enough to resolve close encounters.
function yieldSpace(r,i,R,t){
 if(r.deck||!r.path.length)return false
 if(t<r.yieldUntil)return false
 const pair=encounter(r,i,R,t)
 if(pair?.priority)return false
 const peer=pair&&R[pair.peer],corridor=peer?[.5,1,1.5,2].map(s=>forecast(peer,s)):[]
 const goal=r.path.at(-1),near=R.filter((b,k)=>k!==i&&Math.hypot(b.x-r.x,b.y-r.y)<2.7)
 if(!near.length)return false
 // Never step sideways into the ribs or oscillate against a stationary wreck.
 if(near.every(b=>!b.h||!b.path.length)){
  const b=near.reduce((a,b)=>Math.hypot(a.x-r.x,a.y-r.y)<Math.hypot(b.x-r.x,b.y-r.y)?a:b)
  if(divert(r,i,R,[b.x,b.y],null,null))return true
  return false
 }
 let best=-Infinity,way
 const [gx,gy]=forecast(r,1)
 for(let k=0;k<24;k++){
  const dx=Math.cos(k*Math.PI/12)*.1,dy=Math.sin(k*Math.PI/12)*.1
  const path=[]
  for(let h=1;h<=14;h++){
   const x=r.x+dx*h,y=r.y+dy*h
   if(grid[ix(x,y)]===2||grid[ix(r.x,r.y)]===2)break
   if(!zoneClear(i,x-dx,y-dy,x,y)||!valid(grid[ix(x,y)],i,r.lane)||!valid(terrain(x,y),i,r.lane)||near.some(b=>Math.hypot(x-b.x,y-b.y)<.81))break
   path.push([x,y])
   if(h<4)continue
   const space=Math.min(...near.map(b=>Math.hypot(x-b.x,y-b.y)))
   const clearance=Math.min(1.1,...corridor.map(([a,b])=>Math.hypot(x-a,y-b)))
   const score=2.5*clearance+space+.055*h-.48*Math.hypot(x-gx,y-gy)+.12*Math.sin(k+i)
   if(score>best){way=path.slice();best=score}
  }
 }
 const [x,y]=way?.at(-1)||[]
 const back=way&&route({x,y,lane:r.lane},goal[0],goal[1],i)
 if(!back){
  if(pair){r.stuckPeer=pair.peer;r.stuckUntil=t+12}
  return false
 }
 r.path=way.concat(back);r.yieldPeer=pair?.peer;r.yieldUntil=t+Math.min(9,way.length);r.blocked=0;r.avoiding=true
 return true
}


