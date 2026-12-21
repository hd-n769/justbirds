let aviary=null,useModel=false,turningDial=false,painted=true
function setPainted(enabled){
 painted=!!aviary&&enabled
 $('#rotateTools').hidden=!painted
 if(!painted)for(const b of flock){
   b.spin=null
   if(b.afterLanding==='turn')delete b.afterLanding
 }
 refreshAngle();positionPicker();draw(0)
 if(desktop)sendRegions()
}
const shortest=a=>Math.atan2(Math.sin(a),Math.cos(a))
function startOrientation(b){
 b.yaw=[.58,-1.22,2.41][b.id]
 b.idleYaw=b.yaw;b.gaze=0;b.turnFoot=1;b.turnStep=0;b.glideMode=0
 b.nextTurn=now+rng(1.3,3.5)
 b.heading=null;b.spin=null
}
function spinBird(b){
 if(!useModel)return
 b.spin={start:now,from:b.yaw}
 b.gesture=null;b.manual=false
 b.nextGesture=now+4
 b.idle=now+4.3
 b.nextTurn=now+4.2
}
function rotateBird(b,dt){
 if(!useModel)return
 const moving=b.trip||b.jump||b.held||b===diner
 const face=-b.face*Math.PI/2
 if(moving)b.spin=null
 if(b.spin){
   const z=clamp((now-b.spin.start)/3.6,0,1)
   b.yaw=b.spin.from+tau*ease(z)
   b.gaze=.34*Math.sin(z*tau)
   b.turnStep=Math.sin(z*Math.PI*10)**2
   b.turnFoot=Math.floor(z*10)%2===0?1:-1
   if(z>=1){b.idleYaw=b.yaw;b.spin=null}
   return
 }
 const pecking=b.gesture?.kind==='peck'
 const meal=b===diner
 const directional=meal||b.trip||b.target.kind==='mouse'||(b.jump||pecking)&&b.heading===null
 if(now>b.nextTurn&&!directional&&!quiet&&!b.manual&&!b.held){
   b.idleYaw=b.yaw+rng(.48,2.26)*(Math.random()<.5?1:-1)
   b.nextTurn=now+rng(1.6,5.4)
 }
 let goal=b.heading??b.idleYaw
 if(directional){
   goal=face
   if(b.trip){
     const end=dest(b)
     const remaining=b.trip.start+b.trip.duration-now
     if(meal&&remaining<.36)goal=b.meal==='food'?-Math.PI/2:Math.PI/2
     else if(b.trip.direction)goal=b.trip.direction*Math.PI/2
     else if(Math.abs(end.x-b.trip.x)>2)goal=Math.sign(end.x-b.trip.x)*Math.PI/2
     const bank=b.trip.duration>1?Math.sin(Math.PI*clamp((now-b.trip.start)/b.trip.duration,0,1))*.39:0
     goal+=(b.id===1?-1:1)*bank
   }

   b.idleYaw=goal
   b.nextTurn=now+1.8
 }
 const delta=shortest(goal-b.yaw)
 const limit=(moving?11:5.7)*dt
 const advance=Math.abs(delta)<.004?delta:
   clamp(delta*(1-Math.exp(-(directional?15:8)*dt)),-limit,limit)
 b.yaw+=advance
 b.glideMode=b.glide||0
 const stride=Math.abs(advance)/Math.max(dt,.001)
 const phase=b.yaw*7
 b.turnStep=moving?0:clamp(stride*.31,0,1)*Math.sin(phase)**2
 b.turnFoot=Math.sin(phase)>0?1:-1
 const look=meal||pecking?0:clamp(delta*.61,-.79,.79)
 b.gaze=mix(b.gaze,look,1-Math.exp(-dt*16))
 if(!directional&&!b.held)b.face=Math.sin(b.yaw)>0?-1:1
}
function setupOrientation(){
 const group=$('#rotateTools'),range=$('#angle')
 group.hidden=!aviary
 if(!aviary)return
 range.onpointerdown=e=>{
   turningDial=true;range.setPointerCapture(e.pointerId)
   if(desktop)sendRegions()
 }
 range.onlostpointercapture=()=>{turningDial=false;if(desktop)sendRegions()}
 range.oninput=()=>{
   const degrees=Number(range.value)
   $('#degree').textContent=degrees+'°'
   for(const i of chosen){
     const b=flock[i]
     b.spin=null;b.heading=degrees*Math.PI/180
     if(paused){b.yaw=b.heading;b.gaze=0}
   }
   if(paused)redraw()
 }
 $('#turn').onclick=()=>{
   if(paused)toggle()
   for(const i of chosen)perform(flock[i],'turn')
 }
 $('#freeAngle').onclick=()=>{
   for(const i of chosen){
     const b=flock[i];b.heading=null;b.idleYaw=b.yaw;b.spin=null;b.nextTurn=now+.4
   }
   refreshAngle()
   if(paused)saveScene()
 }
}
function refreshAngle(){
 if(!aviary)return
 for(const element of $('#rotateTools').querySelectorAll('input,button'))element.disabled=!chosen.size
 const b=flock[chosen.values().next().value]
 if(!b){$('#degree').textContent='选鸟后调整';return}
 const degrees=(Math.round(((b.heading??b.yaw)/tau)*360)%360+360)%360
 $('#angle').value=degrees
 $('#degree').textContent=b.heading===null?'自由':degrees+'°'
}
