// Deterministic multi-display simulation. Two actual canvas contexts at
// independent pixel ratios, plus a third screen around an L-shaped corner.
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const display=(id,x,y,w,h)=>({id,name:'Display '+id,x,y,w,h,area:{x:x+5,y:y+25,w:w-10,h:h-55}})
const main=display('A',0,0,1200,790),left=display('B',-900,-230,900,700)
const upper=display('C',-900,-870,780,640),lower=display('D',170,790,720,1000)
const screens=[main,left,upper,lower]
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 const errors=[]
 async function scene(screen,viewer){
   const p=await browser.newPage({viewport:{width:screen.w,height:screen.h},deviceScaleFactor:viewer?2:1})
   p.on('pageerror',e=>errors.push(e.message))
   await p.addInitScript(viewer=>{
     window.justBirdsViewer=viewer;window.requestAnimationFrame=()=>1
     let seed=219;Math.random=()=>((seed=seed*16807%2147483647)/2147483647)
     window.bridge={}
     window.webkit={messageHandlers:{host:{postMessage({type,data}){bridge[type]=data}}}}
   },viewer)
   await p.goto(pathToFileURL(process.cwd()+'/web/index.html').href)
   await p.waitForFunction(()=>ready,null,{polling:80,timeout:12000})
   return p
 }
 try{
 const p=await scene(main,false),satellite=await scene(left,true)
 await p.evaluate(list=>{
   window.panels=list
   pet.setDisplays(list,null,8)
   pet.configure(true,false,false,1)
   window.tick=n=>{
     for(let i=0;i<n;i++){
       now+=1/60;serve()
       for(const b of flock){update(b,1/60);rotateBird(b,1/60)}
     }
   }
   pet.act('pick')
 },screens)
 const routes=p.locator('#sendTo button')
 assert.equal(await routes.count(),4)
 assert.ok(await routes.first().isDisabled())
 await p.locator('[data-id="1"]').click()
 await p.screenshot({path:'/tmp/budgie-displays.png',clip:{x:790,y:120,width:410,height:670}})
 await routes.nth(1).click()
 const crossing=await p.evaluate(()=>{
   const b=flock[1]
   for(let i=0;i<360&&b.x>2;i++)tick(1)
   pet.redraw()
   const opaque=c.getImageData(0,b.y-b.h*2,50,b.h*3).data.some((v,i)=>i%4===3&&v>100)
   return {opaque,near:Math.abs(b.x)<24,data:bridge.paint}
 })
 assert.ok(crossing.opaque&&crossing.near&&crossing.data.ids.includes('B')&&crossing.data.revision===8)
 const continuation=await satellite.evaluate(({s,frame})=>{
   pet.showFrame(s,frame)
   const b=flock[1],y=b.y-s.y
   const visible=c.getImageData((s.w-50)*D,(y-b.h*2)*D,50*D,b.h*3*D).data.some((v,i)=>i%4===3&&v>100)
   return visible&&D===2&&viewer&&replicaFrame===1&&!bridge.regions&&!bridge.save
 },{s:left,frame:JSON.parse(crossing.data.frame)})
 assert.ok(continuation,'bird spans the seam on two displays at 1x and 2x')
 const landed=await p.evaluate(()=>{
   tick(400);pet.redraw()
   const b=flock[1]
   return {id:birdScreen(b).id,others:[birdScreen(flock[0]).id,birdScreen(flock[2]).id],
     hit:bridge.regions.group[1][0]<0,frame:bridge.paint.frame,x:b.x,y:b.y,h:b.h}
 })
 assert.equal(landed.id,'B');assert.deepEqual(landed.others,['A','A']);assert.ok(landed.hit)
 await satellite.evaluate(({s,frame})=>pet.showFrame(s,frame),{s:left,frame:JSON.parse(landed.frame)})
 await satellite.mouse.click(landed.x-left.x,landed.y-left.y-landed.h*.5,{button:'right'})
 const input=await satellite.evaluate(()=>bridge.input)
 assert.equal(input.kind,'menu')
 assert.equal(await p.evaluate(e=>{pet.input(e);return bridge.menu},input),1)
 const result=await p.evaluate(()=>{
   const ok={},[g,b,d]=flock
   pet.setWindows([{id:'B:12',x:-800,y:40,w:430}])
   fly(b,{kind:'ledge',screen:'B',u:.5,id:'B:12',v:.95});tick(260)
   ok.window=b.x===-585&&b.y===40
   pet.setWindows([{id:'B:12',window:12,x:-765,y:-45,w:430}]);tick(2)
   ok.negative=b.x===-550&&b.y===-45
   pet.setWindows([{id:'A:12',window:12,x:130,y:230,w:430}])
   ok.movingLedge=!!b.trip?.path
   tick(360)
   ok.movingLedge&&=b.x===345&&b.y===230&&b.target.id==='A:12'
   pet.mouse(-440,-100)
   const chase=nearMouse(b),aim=dest({...b,target:chase})
   ok.mouse=chase.screen==='B'&&aim.x<0&&aim.y<0
   pet.moveBirds([0],true);tick(330)
   pet.sendBirds([0,1,2],'C')
   ok.locked=g.locked&&!g.trip&&d.trip.path.legs.length===3
   let safe=true,order=[]
   for(let i=0;i<650;i++){
     tick(1)
     const x=d.x,y=d.y-d.h*.45
     const s=birdScreen(d)
     if(order.at(-1)!==s.id)order.push(s.id)
     safe&&=x>=s.x&&x<=s.x+s.w&&y>=s.y&&y<=s.y+s.h
   }
   ok.corner=safe&&order.join('')==='ABC'&&birdScreen(b).id==='C'
   pet.sendBirds([1,2],'D');tick(650)
   ok.below=birdScreen(d).id==='D'&&birdScreen(b).id==='D'&&d.y>H
   const id=7
   pet.input({kind:'down',x:d.x,y:d.y-d.h/2,button:0,id})
   pet.track(-400,80,true);pet.track(-400,80,false);tick(280)
   ok.drag=!drag&&birdScreen(d).id==='B'
   pet.input({kind:'down',x:house.x,y:house.y-327*S,button:0,id})
   pet.track(-630,120,true);pet.track(-630,120,false);tick(4)
   ok.cage=house.screen==='B'&&birdScreen(g).id==='B'&&g.locked
   pet.act('oneWater',1);tick(600)
   ok.water=Math.abs(water-(1-2*.061))<1e-6&&diner===null
   pet.sendBirds([1],'D');tick(550)
   d.heading=1.9;pet.redraw()
   const state=JSON.parse(bridge.save)
   ok.saved=state.house.screen==='B'&&state.birds[0].locked&&state.birds[2].heading===1.9&&!bridge.save.includes('B:12')
   return {ok,state}
 })
 console.log(result.ok)
 assert.ok(Object.values(result.ok).every(Boolean))
 await p.reload()
 await p.waitForFunction(()=>ready,null,{polling:80,timeout:12000})
 const restore=await p.evaluate(({list,state})=>{
   pet.setDisplays(list,state)
   const [g,b,d]=flock
   const recovered=g.locked&&g.inside&&house.screen==='B'&&birdScreen(b).id==='D'&&d.heading===1.9&&water===state.water
   pet.sendBirds([1],'C')
   const flying=!!b.trip.path
   pet.setDisplays(list.slice(0,1))
   const unplug=house.screen==='A'&&$('#sendTo').hidden&&g.locked&&flock.every(o=>!o.trip&&o.x>0&&o.x<W&&o.y>0&&o.y<H)
   pet.setDisplays(list)
   const autonomous=Array.from({length:80},()=>randomScreen(b)).some(s=>s.id!=='A')
   pet.act('toggle')
   pet.setDisplays([list[0],list[1]])
   return {recovered,flying,unplug,autonomous,paused,unique:flock.length===3&&new Set(flock.map(o=>o.id)).size===3}
 },{list:screens,state:result.state})
 console.log(restore)
 assert.ok(Object.values(restore).every(Boolean))
 const spacing=await p.evaluate(()=>{
   for(const b of flock){
     b.inside=b.locked=false
     b.target=free(.44,.975,displays[b.id%2]);place(b)
   }
   pet.setDisplays([displays[0]])
   return flock.every(b=>birdScreen(b)===primary()&&!inHouse(b.x,b.y-b.h*.5)&&
     flock.every(o=>o===b||Math.abs(b.x-o.x)>=base))
 })
 assert.ok(spacing,'same horizontal position on disconnected displays gets separate perches')
 assert.deepEqual(errors,[])
 }finally{await browser.close()}
})()
