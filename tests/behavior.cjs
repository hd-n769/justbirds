const {chromium}=require('playwright'),{pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try {
 const p=await browser.newPage({viewport:{width:1400,height:850}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e))
 await p.addInitScript(()=>{
   window.requestAnimationFrame=()=>1
   window.events=[]
   window.webkit={messageHandlers:{host:{postMessage:m=>events.push(m)}}}
 })
 await p.goto(pathToFileURL(process.cwd()+'/web/index.html').href)
 await p.waitForFunction(()=>ready,null,{polling:50})
 const result=await p.evaluate(()=>{
   function step(n){for(let i=0;i<n;i++){serve();fuss();now+=.05;flock.forEach(b=>update(b,.05))}draw(.5)}
   const checks={}
   pet.configure(false,true,false,1)
   pet.mouse(700,400);step(37)
   checks.chase=flock.every(b=>b.target.kind==='mouse')
   sendRegions();checks.passthrough=events.at(-1).data.group.length===2
   pet.act('door');step(100)
   checks.closed=door===0&&flock.every(b=>b.inside&&b.target.kind==='home')
   pet.act('water');step(270)
   checks.drink=water<.7&&door===0&&flock.every(b=>b.inside&&b.target.kind==='home')
   pet.act('oneHome',0);step(90)
   checks.single=!flock[0].inside&&flock[1].inside&&flock[2].inside
   pet.configure(true,false,false,1.24);step(110)
   const o=flock[0]
   pet.setWindows([{id:1,x:100,y:350,w:700}])
   fly(o,{kind:'ledge',id:1,u:.5,v:.9});step(90)
   checks.perch=o.x===450&&o.y===350
   pet.setWindows([{id:1,x:120,y:320,w:700}]);step(1)
   checks.move=o.x===470&&o.y===320
   pet.setWindows([]);step(90)
   checks.leave=['free','rim'].includes(o.target.kind)
   pet.configure(false,false,false,1);pet.act('oneHome',0);step(100)
   const g=flock[2];g.repeat=2;hop(g)
   for(let n=0;g.repeat&&n<40;n++)step(1)
   checks.jump=g.repeat===0&&g.activity==='jump'
   pet.act('door');step(100);pet.configure(true,false,false,1);step(150)
   return checks
 })
 console.log(result)
 assert.ok(Object.values(result).every(Boolean))
 const [x,y]=await p.evaluate(()=>[flock[0].x,flock[0].y-23])
 await p.mouse.click(x,y,{button:'right'})
 assert.ok(await p.evaluate(()=>events.some(m=>m.type==='menu'&&m.data===0)))
 assert.deepEqual(errors,[])
 }finally{await browser.close()}
})()
