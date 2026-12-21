// All movement uses desktop points measured from the top left of screen 1.
// A view paints only the rectangle it owns. The browser preview keeps its own space.
const viewer=window.justBirdsViewer===true
let displays=[],viewport={x:0,y:0},lastSaved='',replicaFrame=0,revision=0
function primary(){
 return displays[0]||{id:'main',x:0,y:0,w:W,h:H,area:{x:0,y:0,w:W,h:H}}
}
function screenBy(id){return displays.find(s=>s.id===id)||primary()}
function screenAt(x,y){
 let best=primary(),distance=Infinity
 for(const s of displays){
   if(x>=s.x&&x<s.x+s.w&&y>=s.y&&y<s.y+s.h)return s
   const d=Math.hypot(x-clamp(x,s.x,s.x+s.w),y-clamp(y,s.y,s.y+s.h))
   if(d<distance){distance=d;best=s}
 }
 return best
}
function birdScreen(b){return screenAt(b.x,b.y-b.h*.45)}
function pointOnScreen(p,h){
 const a=screenBy(p.screen).area
 return {x:a.x+p.u*a.w,y:a.y+p.v*a.h,h}
}
function screenName(s){
 const i=displays.indexOf(s)
 return i<=0?'主屏':'屏幕 '+(i+1)
}
function randomScreen(b){
 const origin=birdScreen(b),others=displays.filter(s=>s!==origin)
 if(!others.length||quiet||Math.random()>[.32,.52,.21][b.id])return origin
 return others[Math.floor(Math.random()*others.length)]
}
function sendBirds(ids,id){
 const s=displays.find(s=>s.id===id)
 if(!ready||viewer||!s||drag)return
 const chosen=flock.filter(b=>ids.includes(b.id)&&!b.locked&&!b.held)
 if(!chosen.length){toast('请先放飞笼内的小鸟');return}
 if(paused)toggle()
 meals=meals.filter(m=>!chosen.includes(m.b))
 chosen.forEach((b,i)=>{
   if(b===diner)diner=null
   const leaving=b.inside
   b.inside=false;b.spin=null;delete b.restChoice;delete b.afterLanding
   planVisit(b)
   fly(b,choose(b,s),.21*i)
   b.trip.doorway=leaving
 })
 label();sendRegions()
 toast(chosen.map(b=>b.name).join('、')+'飞往'+screenName(s))
}

// Cross only shared screen edges. Control points on the edge normal keep
// the tangent continuous and the Bézier hull inside each physical display.
function portal(a,b,start,end){
 const dx=Math.abs(a.x+a.w-b.x)<1?1:Math.abs(b.x+b.w-a.x)<1?-1:0
 const dy=Math.abs(a.y+a.h-b.y)<1?1:Math.abs(b.y+b.h-a.y)<1?-1:0
 const l=Math.max(a.x,b.x),r=Math.min(a.x+a.w,b.x+b.w)
 const t=Math.max(a.y,b.y),bottom=Math.min(a.y+a.h,b.y+b.h)
 if(dx&&bottom>t){
   const pad=Math.min((bottom-t)*.35,base*1.6)
   return {x:dx>0?b.x:a.x,y:clamp((start.y+end.y)*.5-Math.min(a.h,b.h)*.23,t+pad,bottom-pad),dx,dy:0}
 }
 if(dy&&r>l){
   const pad=Math.min((r-l)*.35,base*1.6)
   return {x:clamp((start.x+end.x)*.5,l+pad,r-pad),y:dy>0?b.y:a.y,dx:0,dy}
 }
}
function flightPath(b,end){
 if(displays.length<2)return
 const start={x:b.x,y:b.y-b.h*.45},stop={x:end.x,y:end.y-end.h*.45}
 const from=birdScreen(b),to=screenAt(stop.x,stop.y)
 if(from===to)return
 const queue=[from],seen=new Map([[from,[]]])
 for(const s of queue){
   if(s===to)break
   for(const next of displays){
     if(seen.has(next))continue
     const gate=portal(s,next,start,stop)
     if(gate){queue.push(next);seen.set(next,[...seen.get(s),gate])}
   }
 }
 // A corner-only arrangement has no shared segment. Pass through the
 // closest pair of edges instead of landing on an invisible desktop gap.
 const gates=seen.get(to)||[from,to].map((s,i)=>{
   const other=i?start:stop
   return {x:clamp(other.x,s.x,s.x+s.w),y:clamp(other.y,s.y,s.y+s.h),dx:0,dy:0}
 })
 const points=[start,...gates,stop]
 let length=0
 const legs=[]
 for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i]
   const span=Math.max(1,Math.hypot(b.x-a.x,b.y-a.y))
   const curve=(p,q,d)=>{
     if(p.dx!==undefined)return {x:p.x+p.dx*span*.26*d,y:p.y+p.dy*span*.26*d}
     const screen=d===1?from:to
     return {x:mix(p.x,q.x,.3),y:Math.max(screen.y+base*.9,mix(p.y,q.y,.3)-Math.min(span*.26,screen.h*.26))}
   }
   legs.push({a,b,c:curve(a,b,1),d:curve(b,a,-1),start:length,span})
   length+=span
 }
 return {length,legs}
}
function followPath(b,route,end,f){
 const distance=f*route.length
 const leg=route.legs.find(l=>l.start+l.span>=distance)||route.legs.at(-1)
 const {a,b:stop,c,d}=leg
 const t=clamp((distance-leg.start)/leg.span,0,1),u=1-t
 function coord(key){
   const last=leg===route.legs.at(-1)
   const v=last?(key==='x'?end.x:end.y-.45*end.h):stop[key]
   return u*u*u*a[key]+3*u*u*t*c[key]+3*u*t*t*d[key]+t*t*t*v
 }
 b.x=coord('x');b.y=coord('y')+.45*b.h
 const dx=u*u*(c.x-a.x)+2*u*t*(d.x-c.x)+t*t*(stop.x-d.x)
 if(Math.abs(dx)>1)b.trip.direction=Math.sign(dx)
}

// Keep persistent state independent of transient window IDs and animation data.
function snapshot(){
 const cage=screenBy(house.screen),rect=cage.area
 const unit=v=>Math.round(clamp(v,0,1)*10000)/10000
 return {version:1,food,water,house:{screen:cage.id,u:unit((house.x-rect.x)/rect.w),v:unit((house.y-rect.y)/rect.h)},
   birds:flock.map(b=>{
     const p=b.target,loc=dest(b),s=screenAt(loc.x,loc.y-.45*loc.h)
     const u=p.kind==='free'?p.u:(loc.x-s.area.x)/s.area.w
     return {id:b.id,screen:s.id,u:unit(u),locked:b.locked,inside:b.inside,heading:b.heading}
   })}
}
function saveScene(){
 if(!displays.length||viewer||drag)return
 const next=JSON.stringify(snapshot())
 if(next!==lastSaved){lastSaved=next;send('save',next)}
}
// Two birds on different windows can have the same horizontal position.
// Give them separate perches when a display is removed or the app restarts.
function restoredPerch(b,prev,occupied){
 const s=screenBy(prev?.screen),a=s.area
 const u=prev?.screen===s.id&&Number.isFinite(prev.u)?clamp(prev.u,.08,.92):start(b,s).u
 const step=base*1.15/a.w
 for(let i=0;i<=Math.ceil(1/step);i++){
   for(const x of [u-i*step,u+i*step]){
     if(x<.06||x>.94)continue
     const p=free(x,.975,s),end=dest({...b,target:p})
     if(Math.abs(end.x-house.x)<166*S+base*.5&&end.y>house.y-355*S&&end.y<house.y+base*1.2)continue
     if(occupied.some(o=>Math.hypot(o.x-end.x,o.y-end.y)<base))continue
     return p
   }
 }
 return start(b,s)
}
function setDisplays(list,saved,generation=0){
 if(!list?.length||viewer)return
 revision=generation
 const old=displays.length?snapshot():saved
 const state=old?.version===1&&old.house&&Array.isArray(old.birds)?old:null
 const interrupted=diner
 drag=null;turningDial=false;cursor=null;windows=[];particles=[];diner=null
 displays=list
 layout()
 const cage=state?.house,s=screenBy(cage?.screen)
 if(cage&&Number.isFinite(cage.u)&&Number.isFinite(cage.v)&&cage.screen===s.id){
   house.user=true
   setHouse(s.area.x+s.area.w*cage.u,s.area.y+s.area.h*cage.v,s)
 }else{
   house.user=false;layout()
 }
 if(Number.isFinite(state?.food))food=clamp(state.food,0,1)
 if(Number.isFinite(state?.water))water=clamp(state.water,0,1)
 const occupied=[]
 for(const b of flock){
   const prev=state?.birds.find(o=>o?.id===b.id)
   b.locked=prev?.locked===true;b.inside=b.locked||prev?.inside===true
   b.heading=Number.isFinite(prev?.heading)?prev.heading:null
   if(b.heading!==null)b.yaw=b.heading
   b.jump=b.trip=b.spin=b.gesture=b.bout=null
   delete b.afterLanding;delete b.restChoice
   b.manual=b.held=false;b.activity='idle'
   b.flight=b.stance=b.peck=b.swallow=b.hop=b.repeat=b.seed=b.glide=b.pitch=0
   b.idle=now+3+b.id*1.6
   planVisit(b)
   if(b.inside){
     b.target={kind:'home'}
     if(!b.locked)b.leaveAt=now+rng(11,25)
   }else{
     b.target=restoredPerch(b,prev,occupied)
   }
   place(b)
   if(!b.inside)occupied.push(b)
 }
 if(interrupted)meals.unshift({kind:interrupted.meal,b:interrupted})
 door=flock.some(b=>b.inside)?0:1
 updateDisplayControls()
 label();positionPicker();draw(0);sendRegions()
}

function intersectsBird(b,s){
 return b.x+2*b.h>s.x&&b.x-2*b.h<s.x+s.w&&b.y+2*b.h>s.y&&b.y-2*b.h<s.y+s.h
}
// One animation clock, even with several WKWebViews. No stepping, audio or
// randomness in the other views. Only send a snapshot when the screen is in use.
function publishViews(){
 if(viewer||displays.length<2)return
 const active=displays.slice(1).filter(s=>
   (house.x+166*S>s.x&&house.x-166*S<s.x+s.w&&house.y+20*S>s.y&&house.y-355*S<s.y+s.h)||
   flock.some(b=>intersectsBird(b,s)))
 const frame=active.length?JSON.stringify({now,base,S,house,door,food,water,painted,particles,flock,over:!!drag?.over}):''
 send('paint',{ids:active.map(s=>s.id),frame,revision})
}
function showFrame(screen,frame){
 if(!viewer||!ready)return
 replicaFrame++
 viewport=screen
 if(!frame){
   c.setTransform(D,0,0,D,0,0);c.clearRect(0,0,W,H)
   return
 }
 ;({now,base,S,house,door,food,water,painted,particles}=frame)
 for(const b of frame.flock)flock[b.id]=b
 drag=frame.over?{over:true}:null
 draw(0)
}
