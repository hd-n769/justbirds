// Voluntary visits are short. An explicit capture overrides the scheduled departure.
function planVisit(b){
 b.visitAt=now+rng(26,63)+b.id*3
 b.leaveAt=Infinity
}
function visit(b){
 b.inside=true;b.locked=false
 b.leaveAt=now+rng(11,25)
 b.visitAt=Infinity
 fly(b,{kind:'home'},.15)
 b.trip.doorway=true
 b.restChoice=Math.random()
 label()
}
function routine(b){
 if(b.spin||b.locked||b.held||b.trip||b.jump||b===diner||b.manual||b.activity!=='idle')return false
 if(b.inside){
   if(now>b.leaveAt){
     b.inside=false;planVisit(b)
     fly(b,choose(b),.18);b.trip.doorway=true
     label();return true
   }
   if(b.restChoice!==undefined&&now>b.landed+.75){
     const r=b.restChoice
     delete b.restChoice
     if(r<.31&&food>.2)meals.push({kind:'food',b})
     else if(r<.53&&water>.2)meals.push({kind:'water',b})
     else gesture(b,r<.77?'preen':'nap')
     return true
   }
 }else if(now>b.visitAt&&!follow&&!flock.some(o=>o.trip?.doorway)){
   visit(b);return true
 }
 return false
}
const durations={
 look:.92,nod:.69,ruffle:.59,tail:.74,peek:.77,preen:2.34,stretch:1.68,
 scratch:1.58,nap:4.85,sing:1.15,flap:1.24,peck:1.46,step:1.08
}
function gesture(b,kind,manual=false){
 const length=durations[kind]*rng(.84,1.17)
 b.gesture={kind,start:now,length,dir:Math.random()<.5?-1:1}
 b.nextGesture=now+length+rng(.52,1.86)
 b.idle=Math.max(b.idle,now+length+.2)
 b.manual=manual
 if(['preen','scratch','stretch','peck','flap','sing','step'].includes(kind))b.view=1
 if(kind==='nap')b.view=0
 if(kind==='sing')chirp(b.id,manual)
}
function randomGesture(b){
 const pool=['look','look','nod','tail','ruffle','peek','preen','stretch','sing','scratch','step']
 if(!b.inside)pool.push('flap','peck')
 else pool.push('nap')
 pool.push(['peek','stretch','nod'][b.id])
 const options=pool.filter(k=>k!==b.lastGesture)
 const kind=options[Math.floor(Math.random()*options.length)]
 gesture(b,kind);b.lastGesture=kind
}
function perform(b,action){
 if(!b||b.held)return
 if(b.trip||b.jump||b===diner){b.afterLanding=action;return}
 if(action==='turn'){spinBird(b);return}
 if(action==='hop'){b.repeat=2;hop(b);return}
 if(action==='fly'){
   if(b.inside){moveBirds([b.id],false);return}
   fly(b,choose(b));return
 }
 if(Object.hasOwn(durations,action))gesture(b,action,true)
}

// Each meal has one stable crouch. Short neck strikes, a closed-beak hold,
// and longer pauses to swallow are timed independently of the body.
function beginMeal(b){
 const water=b.meal==='water'
 let at=.28
 const bites=[]
 for(let i=0;i<(water?2:4);i++){
   const dip=water?.26:rng(.105,.187)
   const hold=water?.155:rng(.037,.074)
   const up=water?.32:rng(.15,.195)
   const hit=at+dip,end=hit+hold+up
   bites.push({at,hit,hold,end,grain:rng(-6,6)})
   at=end+(water?.31:i===1?.27:rng(.012,.073))
 }
 b.bout={bites,duration:at+.36}
 b.weight=b.balance=b.seed=0
 b.bite=-1
}
// Sample one continuous strike at three different delays. The head starts
// the strike, the chest shifts over the feet, then the tail counterbalances.
function strike(t,p){
 return ease((t-p.at)/(p.hit-p.at))*(1-ease((t-p.hit-p.hold)/(p.end-p.hit-p.hold)))
}
function eat(b){
 const t=now-b.landed,{bites,duration}=b.bout
 const sipping=b.meal==='water'
 b.stance=ease(t/.32)*(1-ease((t-duration+.32)/.32))
 b.peck=0;b.swallow=0;b.grain=0;b.weight=0;b.balance=0;b.seed=0
 for(const [i,p] of bites.entries()){
   b.weight+=strike(t-.028,p)
   b.balance+=strike(t-.082,p)
   if(t>=p.at&&t<p.end){
     b.peck=strike(t,p)
     b.grain=p.grain*b.peck
     if(!sipping)b.seed=pulse(t,p.hit,p.hit+p.hold,p.end)
   }
   if(t>=p.hit&&b.bite<i){
     b.bite=i;crumbs(b)
     if(sipping)water=Math.max(0,water-.061)
     else food=Math.max(0,food-.034)
   }
   if(sipping||i===1||i===3){
     b.swallow+=pulse(t,p.end-.11,p.end+.095,p.end+.315)
   }
 }
 if(t>=duration){
   diner=null
   fly(b,b.inside?{kind:'home'}:choose(b));b.trip.doorway=!b.inside
 }
}
