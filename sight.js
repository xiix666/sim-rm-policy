// STEP coordinates in mm: field centre (0,1624), west central edge x=-3870.
// Deck top z=-1338 and floor z=-1639 at y=1624, lip up to 0.10 m.
const deckShape=[[10.13,5.12],[10.6,4.04],[10.6,2.65],[10.1,2.05],[15.55,2.05],[17.87,5.55],[17.87,9.88],[17.4,10.96],[17.4,12.35],[17.9,12.95],[12.45,12.95],[10.13,9.45]]
function groundZ(x,y){
 if(inside(deckShape,x,y))return .301
 if(x>14){x=28-x;y=15-y}
 if(x<3.1&&y>10.6)return .70
 if(y>10.85&&x>=3.1&&x<7.75+(y-10.85)*.68)return .19
 return 0
}
// Cache the height of solid cover separately from the driving grid.
const cover=Float32Array.from(baseGrid,(cell,index)=>{
 const x=(index%280+.5)/10,y=(Math.floor(index/280)+.5)/10
 const h=groundZ(x,y)
 if(cell===3)return 2
 // Keep the raised firing platform's open rim distinct from its driving boundary.
 const u=x>14?28-x:x,v=x>14?15-y:y
 if(u<=3.1&&v>=10.2&&v<14&&cell===1&&u>.42)return .78
 if(cell===4&&u<=3.5&&v>=11.65)return .7
 if(cell!==1)return h
 if(inside(walls[14],x,y)||inside(walls[15],x,y))return 2
 if(Math.hypot(x-10.9,y-3.6)<.65||Math.hypot(x-17.1,y-11.4)<.65)return 2
 if(x>=9.96&&x<=18.04&&y>=2&&y<=13&&[[-.2,0],[.2,0],[0,-.2],[0,.2]].some(([u,v])=>groundZ(x+u,y+v)===.301))return .401
 if(x>=3.1&&x<=7.8&&Math.abs(y-10.85)<.12||x>=20.2&&x<=24.9&&Math.abs(y-4.15)<.12)return .28
 return 2
})
function los(a,b,d){
 const za=groundZ(a.x,a.y),zb=groundZ(b.x,b.y)
 if(za!==zb&&Math.hypot(d,za-zb)>(a.id?.endsWith('1')?7:5.8))return false
 const start=za+(za<zb ? .21 : .46),end=zb+(zb>za ? .46 : .21)
 const steps=Math.ceil(d*25)
 for(let k=1;k<steps;k++){
  const u=k/steps,x=a.x+(b.x-a.x)*u,y=a.y+(b.y-a.y)*u
  if(cover[Math.floor(y*10)*280+Math.floor(x*10)]>=start+(end-start)*u)return false
 }
 return true
}
