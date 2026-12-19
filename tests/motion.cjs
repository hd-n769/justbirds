// Deterministic, accelerated desktop simulation. No live pointer or screen data.
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try{
 const p=await browser.newPage({viewport:{width:1440,height:900}})
 const errors=[]
 p.on('pageerror',err=>errors.push(err.message))
 await p.addInitScript(()=>{
   let seed=530
   Math.random=()=>((seed=seed*16807%2147483647)/2147483647)
   window.requestAnimationFrame=()=>1
   window.webkit={messageHandlers:{host:{postMessage(){}}}}
 })
 await p.goto(pathToFileURL(process.cwd()+'/web/index.html').href)
 await p.waitForFunction(()=>ready,null,{polling:50,timeout:5000})
 await p.evaluate(()=>{
   pet.configure(true,false,false,1)
   window.step=n=>{
     for(let i=0;i<n;i++){
       now+=1/60;serve();fuss()
       for(const b of flock){update(b,1/60);rotateBird(b,1/60)}
       if(i%60===0)draw(1)
     }
     draw(0)
   }
   pet.act('pick')
 })
 const rows=p.locator('#picker section button')
 assert.deepEqual(await rows.locator('strong').allTextContents(),['小绿','小蓝','小灰'])
 assert.ok(await p.locator('#return').isDisabled())
 await rows.nth(0).click();await rows.nth(2).click()
 await p.screenshot({path:'/tmp/budgie-picker.png',clip:{x:1020,y:550,width:420,height:350}})
 await p.evaluate(()=>{pet.act('oneFood',1);step(5)})
 await p.locator('#return').click()
 assert.ok(await p.evaluate(()=>diner===flock[1]&&flock[0].locked&&flock[2].locked&&!flock[1].inside))
 await p.evaluate(()=>{step(590);pet.act('pick')})
 await rows.nth(0).click()
 await p.locator('#release').click()
 assert.ok(await p.evaluate(()=>{step(330);return door===0&&!flock[0].inside&&!flock[1].inside&&flock[2].inside}))
 const checks=await p.evaluate(()=>{
   const result={}
   const [green,blue,gray]=flock
   result.small=base<60&&300*S<130
   const original=blue.target
   blue.target=free(.09,.975);blue.face=1;blue.view=1;place(blue)
   hop(blue)
   result.noFlip=blue.face===1&&blue.jump.shift===0
   step(48)
   blue.target=original;place(blue)
   for(const b of flock){
     b.view=1
     const x=b.x,y=b.y
     hop(b)
     const j=b.jump
     step(4)
     result['anchor'+b.id]=Math.abs(b.x-x)<.01&&b.y===y&&pose(b,now).bend>0
     step(Math.round((j.wind+j.push+j.air/2)*60)-4)
     result['apex'+b.id]=b.hop>.94&&b.y<y&&pose(b,now).tuck>.7
     step(30)
     result['landing'+b.id]=b.y===y&&!b.jump&&b.hop===0
   }
   for(const k of Object.keys(durations)){
     pet.act('do-'+k,0)
     result[k]=green.gesture?.kind===k
     step(12)
     result[k]&&=Object.values(pose(green,now)).every(Number.isFinite)
   }
   step(130)
   pet.moveBirds([1],true);step(240)
   pet.act('oneFood',1)
   for(let i=0;i<260&&blue.activity!=='eat';i++)step(1)
   const perch=blue.x
   const hits=[]
   let stable=true,rests=0,followThrough=false
   for(let i=0;i<250&&blue.activity==='eat';i++){
     const {lean,tilt,neckX,reach,shift,bend}=pose(blue,now)
     stable&&=blue.x===perch&&blue.view===1
     if(blue.peck>blue.weight&&blue.weight>blue.balance)followThrough=true
     if(blue.peck===1&&!hits.includes(blue.bite)){
       const tipY=-13+bend+(-15+neckX)*Math.sin(lean)+(-71-reach)*Math.cos(lean)
         -(aviary?18.5:12.9)*Math.sin(lean+tilt)+(aviary?7:5.3)*Math.cos(lean+tilt)
       const tipX=7+shift+(-15+neckX)*Math.cos(lean)-(-71-reach)*Math.sin(lean)
         -(aviary?18.5:12.9)*Math.cos(lean+tilt)-(aviary?7:5.3)*Math.sin(lean+tilt)
       stable&&=Math.abs(tipY+5)<.2&&Math.abs(tipX+67-blue.grain)<.2
       hits.push(blue.bite)
     }
     if(blue.bite>=0&&blue.bite<3&&blue.peck===0&&blue.stance>.98)rests++
     step(1)
   }
   result.feeding=hits.length===4&&stable&&rests>3&&followThrough
   pet.moveBirds([1],false)
   step(240);pet.configure(false,false,false,1)
   green.visitAt=now-1;blue.visitAt=Infinity;nextFuss=Infinity
   step(260)
   result.visit=green.inside&&!green.locked&&gray.locked
   step(1700)
   result.autoRelease=!green.inside&&gray.inside&&gray.locked
   green.visitAt=now-1
   step(450);pet.moveBirds([0],true)
   step(1900)
   result.lock=green.inside&&green.locked&&gray.locked
   pet.moveBirds([0,2],false);step(300)
   result.release=flock.every(b=>!b.locked&&!b.inside)
   nextFuss=now
   for(let i=0;i<120;i++){
     pet.mouse(90+Math.random()*1230,180+Math.random()*640)
     step(60)
     if(!flock.every(b=>Number.isFinite(b.x+b.y+b.h)&&(!b.locked||b.inside)))throw Error('invalid placement')
   }
   return result
 })
 console.log(checks)
 assert.ok(Object.values(checks).every(Boolean))
 assert.deepEqual(errors,[])
 }finally{await browser.close()}
})()
