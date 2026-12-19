const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try{
 const page=await browser.newPage({viewport:{width:1360,height:840}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 await page.addInitScript(()=>{
   window.requestAnimationFrame=()=>1
   window.webkit={messageHandlers:{host:{postMessage(){}}}}
 })
 await page.goto(pathToFileURL(process.cwd()+'/web/index.html').href)
 await page.waitForFunction(()=>ready,null,{polling:100,timeout:10000})
 const initial=await page.evaluate(()=>{
   pet.configure(true,false,false,1)
   pet.act('pick')
   window.ticks=n=>{
     for(let i=0;i<n;i++){
       now+=1/60
       for(const b of flock){update(b,1/60);rotateBird(b,1/60)}
     }
     draw(1/60)
   }
   return useModel
 })
 assert.equal(initial,true,'WebGL2 must be rendering')
 await page.locator('[data-id="1"]').click()
 await page.locator('[data-id="2"]').click()
 const result=await page.evaluate(()=>{
   const [green,blue,gray]=flock
   const initial=green.yaw
   let maxError=0,unique=new Set()
   for(let degrees=0;degrees<360;degrees+=15){
     const range=document.getElementById('angle')
     range.value=degrees;range.dispatchEvent(new Event('input'))
     ticks(60)
     for(const b of [blue,gray]){
       const error=Math.abs(shortest(b.yaw-degrees*Math.PI/180))
       maxError=Math.max(error,maxError)
     }
     const data=c.getImageData(blue.x-55,blue.y-70,110,84).data
     let sample=0
     for(let n=0;n<data.length;n+=4)sample+=data[n]*(n+1)
     unique.add(sample)
   }
   const base=blue.yaw
   document.getElementById('turn').click()
   let previous=base,maxStep=0
   for(let i=0;i<218;i++){
     now+=1/60
     for(const b of flock){update(b,1/60);rotateBird(b,1/60)}
     maxStep=Math.max(maxStep,Math.abs(blue.yaw-previous));previous=blue.yaw
   }
   const rotation=blue.yaw-base
   document.getElementById('freeAngle').click()
   return {unique:unique.size,maxError,rotation,maxStep,greenUnchanged:green.yaw===initial,
     unlocked:flock.every(b=>b.heading===null)}
 })
 console.log(result)
 assert.equal(result.unique,24)
 assert.ok(result.maxError<.002&&result.maxStep<.06&&Math.abs(result.rotation-2*Math.PI)<.01)
 assert.ok(result.greenUnchanged&&result.unlocked)
 assert.deepEqual(errors,[])
 await page.screenshot({path:'/tmp/justbirds-3d-picker.png',clip:{x:933,y:390,width:427,height:450}})
 const modes=await page.evaluate(()=>{
   const tools=document.querySelector('#rotateTools')
   pet.act('toggle')
   pet.setPainted(false)
   const flat=!useModel&&tools.hidden&&paused
   pet.setPainted(true)
   return [flat,useModel&&!tools.hidden&&paused,Array.from(chosen)]
 })
 assert.deepEqual(modes,[true,true,[1,2]])
 // The old renderer must still work on a Mac without WebGL 2.
 await page.addInitScript(()=>{
   const get=HTMLCanvasElement.prototype.getContext
   HTMLCanvasElement.prototype.getContext=function(type,...args){
     return type==='webgl2'?null:get.call(this,type,...args)
   }
 })
 await page.reload()
 await page.waitForFunction(()=>ready,null,{polling:100,timeout:10000})
 assert.equal(await page.evaluate(()=>{
   pet.act('pick')
   pet.act('do-hop',1)
   draw(0)
   return !useModel&&!!flock[1].jump&&document.querySelector('#rotateTools').hidden
 }),true)
 assert.deepEqual(errors,[])
 }finally{await browser.close()}
})()
