// The feet define the perch. Only the airborne portion of a hop moves that anchor.
const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}
const pulse=(x,start,peak,end)=>ease((x-start)/(peak-start))*(1-ease((x-peak)/(end-peak)))

function hop(b,chain=false){
 if(b.trip||b===diner||b.held||b.activity==='jump')return
 const p=b.target
 const area=screenBy(p.screen??house.screen).area
 const span=p.kind==='swing'?rail[2]:p.kind==='ledge'?windows.find(w=>w.id===p.id)?.w:area.w
 let shift=0
 let strength=rng(.72,1.12)*(b.repeat>0?.82:1)
 if(!b.inside && p.kind!=='mouse' && p.kind!=='rim' && span){
   const distance=b.h*rng(.46,.95)*strength
   // Shorten the stride when crowded. Turning around mid-bounce used to
   // mirror the entire bird while its toes were still on the perch.
   const dir=-b.face
   for(const fraction of [1,.65,.42]){
     const u=clamp(p.u+dir*distance*fraction/span,.09,.91)
     if((u-p.u)*dir*span<b.h*.24)continue
     const next=dest({...b,target:{...p,u}})
     if(next.x<area.x+b.h*.6||next.x>area.x+area.w-b.h*.6||inHouse(next.x,next.y-10))continue
     if(flock.some(o=>o!==b&&Math.hypot(dest(o).x-next.x,dest(o).y-next.y)<b.h*.78))continue
     shift=u-p.u
     strength*=Math.sqrt(fraction)
     break
   }
 }
 // Travel in perch coordinates, so a moving window cannot pull a foot off its edge.
 if(!shift&&!b.inside)strength*=.72
 const height=Math.min((b.inside?.14:.32)*strength,Math.max(0,(b.y-area.y)/b.h-1.05))
 const wind=chain?rng(.047,.076):rng(.088,.129)
 const push=.061,air=Math.sqrt(8*height/rng(35,44))
 const settle=b.repeat>0?rng(.098,.121):rng(.15,.204)
 b.jump={from:p.u,shift,wind,push,air,settle,height,strength,start:now,
         end:now+wind+push+air+settle}
 if(shift)p.u+=shift
 b.activity='jump';b.peck=0;b.manual=false;b.gesture=null
}
function jumping(b){
 const j=b.jump,t=now-j.start
 const a=clamp((t-j.wind-j.push)/Math.max(.001,j.air),0,1)
 if(j.shift){
   const from=dest({...b,target:{...b.target,u:j.from}})
   b.x=mix(from.x,b.x,a)
 }
 b.hop=4*a*(1-a)
 b.y-=b.hop*b.h*j.height
 if(now<j.end)return
 b.activity='idle';b.jump=null;b.hop=0;b.idle=now+rng(1.5,3.8)
 b.nextGesture=now+rng(.1,.6)
 if(b.repeat>0&&!quiet){b.repeat--;hop(b,true)}
}
function attention(b,dt){
 if(b.blinkAt===undefined){
   b.blinkAt=now+rng(.8,3.5)
   b.nextGesture=now+.4+b.id*.51
   b.watch=0
 }
 if(now>b.blinkAt+.14)b.blinkAt=now+rng(2.2,5.6)
 const perched=b.activity==='idle'&&!b.held
 const near=perched&&!quiet&&cursor&&now-cursor.time<2.7&&
   Math.hypot(cursor.x-b.x,cursor.y-b.y+.65*b.h)<3.4*b.h
 const watch=near?clamp((b.y-.8*b.h-cursor.y)/b.h,-1,1):0
 b.watch=mix(b.watch,watch,1-Math.exp(-dt*12))
 if(!perched||quiet&&!b.manual){b.gesture=null;return}
 if(b.gesture&&now>=b.gesture.start+b.gesture.length){
   b.manual=false;b.gesture=null
 }
 if(!quiet&&now>=b.nextGesture&&b.target.kind!=='mouse'&&now>(b.landed??-1)+.3)randomGesture(b)

}

// Distances are hundredths of a standing bird. Angles are relative to the parent
// joint. Keep the head comparatively level while the trunk tips under it.
function pose(b,t){
 const f=b.flight,phase=t*(29+b.id*1.6)+b.id*2
 const side=painted&&!!aviary||f>0||b.peck>0||b.held||b.view===1
 const breath=Math.sin(t*(3.2+b.id*.33)+b.id*2.4)
 let bend=0,lean=0,tilt=0,tail=0,wing=0,tuck=0,reach=0,puff=0
 let shift=0,ankle=0,turn=0,neckX=0,close=0,leg=0,scratch=0,song=0,flap=0,walk=0,stride=0
 const j=b.jump
 const floor=b.gesture?.kind==='peck'
 const u=floor?(t-b.gesture.start)/b.gesture.length:0
 const forage=floor?pulse(u,.13,.27,.47)+pulse(u,.49,.61,.77):0
 const crouch=floor?ease(u/.19)*(1-ease((u-.76)/.24)):b.stance||0
 if(j){
   const elapsed=t-j.start,launch=j.wind+j.push
   const up=elapsed-launch,land=up-j.air
   const load=pulse(elapsed,0,j.wind,launch+.018)
   const drive=pulse(up,-.052,.021,.105)
   const contact=pulse(land,-.022,.049,j.settle)
   const air=pulse(up,-.068,j.air*.44,j.air+.11)
   const stretch=pulse(up,-.01,j.air*.29,j.air*.9)
   const look=pulse(land,-.142,-.004,.11)
   const rebound=pulse(land,.052,j.settle*.73,j.settle)
   const advance=ease(elapsed/(launch+.018))*(1-ease((land+.074)/.14))
   const sign=j.shift?Math.sign(j.shift)*b.face:-1
   const push=sign*j.strength*(j.shift?1:.46)
   // Hips travel over the planted toes before takeoff. Keep forward momentum
   // through launch instead of reversing the body's pitch at the apex.
   shift=push*(3.2*advance+2.3*contact-1.8*load)
   bend=(7.7*load-2.2*drive+7.4*contact-1.18*rebound)*Math.sqrt(j.strength)
   lean=push*(side?.16*load+.235*advance+.115*air+.23*contact-.029*rebound:
                    .043*load+.088*advance+.048*contact-.016*rebound)
   tilt=-lean*.8+(side?.12*drive-.23*look:-.086*push*look)
   const aim=pulse(elapsed,0,j.wind*.68,launch+.058)
   const headDip=pulse(land,0,.076,j.settle)
   neckX=push*(3.3*aim+2.3*drive-1.85*headDip)
   reach=1.5*drive-2.6*headDip-2.1*load+1.25*air
   tuck=ease((up+.005)/.072)*(1-ease((land+.1)/.088))
   ankle=push*(10*stretch-8*look)
   const sweep=pulse(up,-.014,.069,j.air+.02)
   const brake=pulse(land,-.064,.025,j.settle*.78)
   tail=j.strength*(-.08*load+.23*sweep+.09*air-.23*brake+.14*rebound)
   wing=j.strength*(.66*pulse(up,-.044,.045,.156)+.39*look)
   puff=.059*(load+contact)-.027*drive
 }else if(f>0){
   lean=-f*(1.1+b.pitch)
   tilt=.76*f
   tail=.11*f*Math.sin(phase-.7)
   tuck=ease(f*2)
   reach=f*1.3
 }else if(crouch||b.peck||b.swallow){
   // Aim the tip of the beak, not the centre of the head. Transform the
   // remaining reach back into the tilted trunk's local coordinate system.
   const tap=forage||b.peck,swallow=b.swallow||0
   const dip=tap*tap
   const tip=painted&&aviary?[-18.5,7]:beakTips[b.id]
   const support=b.bout?b.weight:tap
   const counter=b.bout?b.balance:tap
   bend=3*crouch+1.35*support-2*swallow
   shift=-3.8*crouch-2*support
   lean=-.76*crouch-(crouch?.25:.82)*support+.25*swallow
   tilt=.23*crouch-.28*tap+.64*swallow
   tail=.29*crouch+.12*counter-.08*swallow
   const ca=Math.cos(lean),sa=Math.sin(lean)
   const angle=lean+tilt
   const baseX=7+shift-15*ca+71*sa,baseY=-13+bend-15*sa-71*ca
   const tipX=baseX+tip[0]*Math.cos(angle)-tip[1]*Math.sin(angle)
   const tipY=baseY+tip[0]*Math.sin(angle)+tip[1]*Math.cos(angle)
   const dx=(-67+(b.grain||0)-tipX)*dip-2.8*tap*(1-dip)
   const dy=((floor?0:b.meal==='water'?3:-5)-tipY)*dip
   neckX=ca*dx+sa*dy
   reach=sa*dx-ca*dy+1.66*swallow
   close=swallow*.8
 }else if(b.held){
   lean=.09*Math.sin(8*t);tilt=-.22;wing=.35+.2*Math.sin(22*t);tuck=.58
 }else{
   const contact=pulse(t-(b.landed??-1),0,.055,.19)
   bend=5*contact;lean=(side?-.19:.045)*contact;tail=-.16*contact
   tilt=.31*(b.watch||0)
   const g=b.gesture
   if(g){
     const u=(t-g.start)/g.length
     const focus=pulse(u,0,.18,.53)+.68*pulse(u,.38,.52,1)
     switch(g.kind){
       case 'preen': {
         const settle=pulse(u,0,.18,.98)
         const work=ease(u/.17)*(1-ease((u-.82)/.18))
         const comb=work*(.5+.5*Math.sin(8*Math.PI*u))
         // Rotate around the neck, looking backward, then work along the scapulars.
         turn=work;neckX=9*work;reach=-9*work-5*comb
         tilt=-.88*work-.39*comb;wing=.29*work+.17*comb
         lean=-.13*settle;tail=-.14*comb;puff=.043*work
         close=comb*.98
         break
       }
       case 'stretch': {
         const stretch=ease(u/.32)*(1-ease((u-.67)/.33))
         lean=-.39*stretch;tilt=.48*stretch;reach=2.7*stretch
         tail=.35*stretch;wing=1.44*stretch;leg=stretch;break
       }
       case 'scratch': {
         const hold=ease(u/.23)*(1-ease((u-.77)/.23))
         scratch=hold;tilt=-.76*hold+.08*hold*Math.cos(10*Math.PI*u)
         reach=-12*hold;lean=-.2*hold;bend=3*hold
         close=hold;wing=.13*hold;break
       }
       case 'nap': {
         const sleep=ease(u/.16)*(1-ease((u-.85)/.15))
         lean=.095*sleep;tilt=-.31*sleep;bend=4.1*sleep
         puff=.098*sleep;reach=-5.6*sleep;close=sleep;leg=-sleep;break
       }
       case 'sing': {
         song=(pulse(u,0,.13,.27)+pulse(u,.27,.38,.54)+pulse(u,.57,.72,.97))
         tilt=.39*song;reach=1.9*song;puff=.041*song;tail=-.13*song
         break
       }
       case 'flap':
         flap=ease(u/.16)*(1-ease((u-.78)/.22))
         lean=-.24*flap;tilt=.26*flap;tail=.19*flap
         bend=flap*1.9*Math.sin(phase);break
       case 'step':
         walk=tau*2*u;stride=Math.sin(u*Math.PI)
         reach=2.1*stride*Math.sin(walk*2)
         lean=-.19*stride;bend=2.8*stride*Math.cos(walk*2)
         tilt=.12*stride;tail=.14*stride*Math.sin(walk*2)
         break
       case 'look': // A quick look, hold, then a second smaller look.
         tilt+=g.dir*.38*focus;lean=.05*g.dir*focus;reach=1.55*focus;break
       case 'nod': {
         const nod=pulse(u,0,.19,.48)+.75*pulse(u,.45,.63,.99)
         bend=2.5*nod;tilt-=.23*nod;lean=(side?-.1:.026)*nod;tail=-.08*nod;break
       }
       case 'ruffle': {
         const shake=pulse(u,0,.29,1)*Math.sin(5*Math.PI*u)
         puff=.065*Math.abs(shake);tilt=.16*shake;tail=-.18*shake;wing=.26*Math.abs(shake);break
       }
       case 'tail':
         tail=.29*pulse(u,0,.24,.72)-.12*pulse(u,.38,.62,1)
         wing=.44*pulse(u,.11,.38,.96);lean=side?-.065*focus:0;break
       case 'peek':
         lean=(side?-.21:g.dir*.07)*focus;tilt+=.23*focus
         reach=2*focus;tail=-.14*focus;break
     }
   }
 }
 if(b.trip&&t<b.trip.start){
   const wind=pulse(t-b.trip.start,-.15,-.047,0)
   bend=5*wind;lean=side?-.2*wind:0;tilt=.13*wind
 }
 const resting=!j&&!f&&!b.held&&!crouch
 if(resting){bend+=.6*breath;puff+=.012*breath;tail+=.035*Math.sin(3*t+b.id)}
 const blink=Math.max(close,pulse(t-(b.blinkAt??-1),0,.052,.137))
 return {shift,ankle,lean,bend,tilt,reach,tail,wing,tuck,puff,phase,blink,turn,neckX,leg,scratch,song,flap,walk,stride}
}
