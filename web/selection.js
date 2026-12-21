// One selection panel for both the native menu and the browser preview.
const chosen=new Set()
function togglePicker(show=$('#picker').hidden){
 const panel=$('#picker')
 panel.hidden=!show
 if(show){
   chosen.clear()
   refreshPicker()
   positionPicker()
 }
 if(desktop)sendRegions()
}
function positionPicker(){
 const panel=$('#picker')
 if(panel.hidden)return
 const r=primary().area
 panel.style.maxHeight=(r.h-16)+'px'
 const w=panel.offsetWidth,h=panel.offsetHeight
 const left=house.x-166*S-10-w
 const x=left>=8?left:house.x+166*S+10
 const above=desk=>desk?house.y-h:house.y-256*S-h*.5
 const away=desktop&&house.screen!==primary().id
 panel.style.left=clamp(away?r.x+r.w-w-16:x,r.x+8,r.x+r.w-w-8)+'px'
 panel.style.top=clamp(away?r.y+r.h-h-16:above(desktop),r.y+8,r.y+r.h-h-8)+'px'
}
function updateDisplayControls(){
 const group=$('#sendTo')
 group.hidden=displays.length<2
 group.replaceChildren()
 if(group.hidden)return
 const title=document.createElement('b')
 title.textContent='飞往显示器'
 group.append(title)
 for(const s of displays){
   const button=document.createElement('button')
   button.textContent=screenName(s)+' · '+s.name
   button.title=button.textContent
   button.onclick=()=>{sendBirds([...chosen],s.id);togglePicker(false)}
   group.append(button)
 }
}
function refreshPicker(){
 const panel=$('#picker')
 if(panel.hidden)return
 refreshAngle()
 for(const b of flock){
   const row=panel.querySelector('[data-id="'+b.id+'"]')
   row.setAttribute('aria-pressed',chosen.has(b.id))
   row.querySelector('small').textContent=b.locked?'笼内':b.inside?'歇脚':displays.length<2?'在外':screenName(birdScreen(b))
 }
 for(const button of $('#sendTo').querySelectorAll('button')){
   button.disabled=!flock.some(b=>chosen.has(b.id)&&!b.locked)
 }
 panel.querySelector('#all').textContent=chosen.size===flock.length?'清空':'全选'
 panel.querySelector('#return').disabled=!flock.some(b=>chosen.has(b.id)&&!b.locked)
 panel.querySelector('#release').disabled=!flock.some(b=>chosen.has(b.id)&&b.inside)
}
function setupPicker(){
 const panel=$('#picker')
 for(const b of flock){
   const row=document.createElement('button')
   row.dataset.id=b.id
   row.innerHTML='<canvas width="80" height="80"></canvas><strong>'+b.name+'</strong><small></small><i></i>'
   const face=row.querySelector('canvas').getContext('2d')
   face.translate(40,197);face.scale(1.92,1.92);atlas[b.id][0](face)
   row.onclick=()=>{
     if(chosen.has(b.id))chosen.delete(b.id)
     else chosen.add(b.id)
     refreshPicker()
   }
   panel.querySelector('section').appendChild(row)
 }
 $('#closePicker').onclick=()=>togglePicker(false)
 $('#all').onclick=()=>{
   if(chosen.size===flock.length)chosen.clear()
   else flock.forEach(b=>chosen.add(b.id))
   refreshPicker()
 }
 for(const id of ['return','release']){
   $('#'+id).onclick=()=>{
     moveBirds([...chosen],id==='return')
     togglePicker(false)
   }
 }
 document.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&!panel.hidden)togglePicker(false)
 })
}
function moveBirds(ids,inside){
 if(!ready||drag)return
 const moving=flock.filter(b=>ids.includes(b.id)&&(inside?!b.locked:b.inside))
 if(!moving.length)return
 if(paused)toggle()
 meals=meals.filter(m=>!moving.includes(m.b))
 if(moving.includes(diner))diner=null
 moving.forEach((b,i)=>{
   delete b.restChoice;delete b.afterLanding
   planVisit(b)
   b.locked=inside
   if(b.inside&&inside&&b!==diner&&b.target.kind==='home')return
   b.inside=inside
   const perch=start(b)
   const end=dest({...b,target:perch})
   const taken=flock.some(o=>o!==b&&!o.inside&&Math.hypot(dest(o).x-end.x,dest(o).y-end.y)<base*.85)
   fly(b,inside?{kind:'home'}:taken?choose(b):perch,.19+i*.22)
   b.trip.doorway=true
 })
 label()
 const who=moving.length===flock.length?'大家':moving.map(b=>b.name).join('、')
 toast(who+(inside?'，回家啦！':'，出来玩啦！'))
}
