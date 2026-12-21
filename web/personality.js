// These behaviours run locally and never synthesize input into another app.
let quiet=false,follow=false,sound=true,size=1,cursor=null,nextFuss=4.1,nextVoice=0
let audio
function chirp(id,force=false){
 if(!desktop||quiet||!sound||paused||!ready||(!force&&now<nextVoice))return
 nextVoice=now+rng(9,20)
 try{
   audio??=new AudioContext()
   if(audio.state==='suspended')audio.resume().catch(()=>{})
   const hz=[2380,2780,1960][id]
   for(let i=0;i<2+(id===1);i++){
     const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime+.115*i
     osc.frequency.setValueAtTime(hz*rng(.8,.96),t)
     osc.frequency.exponentialRampToValueAtTime(hz*rng(1.16,1.33),t+.042)
     osc.frequency.exponentialRampToValueAtTime(hz*.71,t+.096)
     gain.gain.setValueAtTime(.0001,t)
     gain.gain.exponentialRampToValueAtTime(.024,t+.019)
     gain.gain.exponentialRampToValueAtTime(.0001,t+.098)
     osc.connect(gain).connect(audio.destination);osc.start(t);osc.stop(t+.103)
   }
 }catch{}
}
function say(b,s){
 if(desktop){b.bubble=s;b.until=now+1.42}
 else toast(b.name)
}
function bubbles(){
 if(!desktop)return
 for(const b of flock)if(b.until>now&&!b.held){
   if(b.x<viewport.x||b.x>=viewport.x+W||b.y-b.h*.45<viewport.y||b.y-b.h*.45>=viewport.y+H)continue
   c.save();c.font='600 13px "PingFang SC",sans-serif'
   const w=c.measureText(b.bubble).width+24
   const a=viewer?viewport.area:birdScreen(b).area
   const x=clamp(b.x,a.x+w/2+4,a.x+a.w-w/2-4),y=Math.max(a.y+18,b.y-b.h*(b.flight?1.52:1)-27)
   c.globalAlpha=clamp((b.until-now)*4,0,1)
   c.shadowBlur=8;c.shadowColor='#503d2530';c.shadowOffsetY=2
   c.beginPath();c.roundRect(x-w/2,y-15,w,29,14);c.fillStyle='#fffdf0';c.fill()
   c.shadowBlur=0;path(c,`M${x-6} ${y+12}l6 8 6 -8`,'#fffdf0')
   c.fillStyle='#39553f';c.textAlign='center';c.textBaseline='middle';c.fillText(b.bubble,x,y)
   c.restore()
 }
}
function configure(q,f,s,k){
 quiet=q;follow=f;sound=s;size=k
 layout()
 if(q||!f)for(const b of flock)if(!b.held&&b.target?.kind==='mouse')fly(b,choose(b))
 if(f)nextFuss=now
 if(ready)draw(0)
}
function nearMouse(b){
 const s=screenAt(cursor.x,cursor.y),a=s.area
 const sign=cursor.x>a.x+.78*a.w?-1:1
 return {kind:'mouse',screen:s.id,u:clamp(cursor.x-a.x+sign*(.64+b.id*.86)*base,base*.58,a.w-base*.6)/a.w,
         v:clamp(cursor.y-a.y+base*.49,base*1.16,a.h-base*.23)/a.h}
}
function returnFromMouse(b){
 if(b.target.kind==='mouse'&&!b.held&&!b.trip&&now>b.landed+2.3)fly(b,choose(b))
}
function fuss(){
 if(!desktop||drag||quiet||paused)return
 for(const b of flock)returnFromMouse(b)
 if(now<nextFuss)return
 const freeBirds=flock.filter(b=>!b.inside&&!b.held&&!b.spin&&b!==diner&&!b.trip&&!b.manual&&b.activity==='idle')
 if(!freeBirds.length)return
 nextFuss=now+(follow?1.7:rng(6,12))
 const chase=cursor&&(follow||now-cursor.time<11&&Math.random()<.59)&&!inHouse(cursor.x,cursor.y)
 if(chase){
   for(const b of freeBirds){
     if(!follow&&b.id!==0&&Math.random()<.63)continue
     const p=nearMouse(b)
     const end=dest({...b,target:p})
     if(Math.hypot(end.x-b.x,end.y-b.y)>35)fly(b,p,b.id*.09)
     else {b.peck=0;hop(b)}
   }
 }else{
   const lead=freeBirds.find(b=>b.id===1)||freeBirds[0]
   const goal=choose(lead)
   fly(lead,goal)
   for(const b of freeBirds)if(b!==lead){
     if(goal.kind==='rim'){fly(b,choose(b),rng(.2,.45));continue}
     const dir=goal.u>.53?-1:1
     const next={...goal,u:goal.u+dir*(b.id===0?1:2)*base*.96/(goal.kind==='ledge'?windows.find(w=>w.id===goal.id).w:screenBy(goal.screen).area.w)}
     fly(b,next.u>.08&&next.u<.89?next:choose(b),rng(.18,.58))
   }
   if(Math.random()<.42)say(lead,'啾啾！')
   chirp(lead.id)
 }
}
function single(action,b){
 if(!b)return
 if(action==='oneHome'){
   moveBirds([b.id],!b.inside)
 }else{
   const kind=action==='oneFood'?'food':'water'
   if(kind==='food')food=1;else water=1
   meals=meals.filter(m=>m.b!==b||m.kind!==kind)
   meals.unshift({kind,b})
   say(b,kind==='food'?'开饭啦！':'咕嘟～')
 }
}
