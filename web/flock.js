'use strict'
const $=s=>document.querySelector(s), canvas=$('#scene'), c=canvas.getContext('2d')
const native=window.webkit?.messageHandlers?.host
function send(type,data){native?.postMessage({type,data})}
let desktop=!!native, W,H,D,base,S,rail,house={x:0,y:0},windows=[],now=0,last=0
let paused=false,drag=null,door=1,food=.72,water=.8,toastTimer,ready=false
let meals=[],diner=null,particles=[]
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),mix=(a,b,f)=>a+(b-a)*f
const rng=(a,b)=>mix(a,b,Math.random())
const flock=['小绿','小蓝','小灰'].map((name,id)=>({
 name,id,x:0,y:0,h:0,view:[0,1,1][id],face:id===2?-1:1,flight:0,pitch:0,jump:null,hop:0,peck:0,
 inside:false,locked:false,held:false,trip:null,target:null,idle:5+id*2.7,activity:'idle'
}))
function toast(message){
 clearTimeout(toastTimer);$('#notice').textContent=message;$('#notice').classList.add('show')
 toastTimer=setTimeout(()=>$('#notice').classList.remove('show'),2100)
}
function layout(){
 W=innerWidth;H=innerHeight;D=Math.min(devicePixelRatio,2)
 canvas.width=W*D;canvas.height=H*D;c.setTransform(D,0,0,D,0,0)
 const narrow=W<H
 base=desktop?clamp(Math.min(H*.104,W*.068),55,93)*.64*size:.73*Math.min(H*.202,W*(narrow?.213:.126))
 S=desktop?clamp(H/1310,.55,.74)*.6*size:.72*Math.min(H*(narrow?.0011:.00156),W*(narrow?.00165:.00106))
 rail=narrow?[W*.08,H*.36,W*.66]:[W*.122,H*.595,W*.357]
 if(desktop){
   if(!house.user)house={x:W-165*S-9,y:H-12}
   setHouse(house.x,house.y)
 }else house={x:W*(narrow?.684:.771),y:H*.875}
 for(const b of flock)if(b.target&&!b.trip&&!b.held&&!b.jump)place(b)
 positionPicker()
}
function setHouse(x,y){
 const a=160*S+4
 house.x=clamp(x,a,W-a);house.y=clamp(y,360*S,H-10)

}
function local(x,y){return {x:house.x+x*S,y:house.y+y*S}}
function dest(b){
 const p=b.target,i=b.id,h=base*[1,.96,.92][i]
 if(p.kind==='rim')return {...local(0,-346),h}
 if(p.kind==='home')return {...local((i-1)*89,-148),h:93*S}
 if(p.kind==='meal')return {...local(0,-66),h:94*S}
 if(p.kind==='swing')return {x:rail[0]+rail[2]*p.u,y:rail[1],h}
 if(p.kind==='ledge'){
   const w=windows.find(w=>w.id===p.id)
   if(w)return {x:w.x+w.w*p.u,y:w.y,h}
 }
 return {x:W*p.u,y:H*p.v,h}
}
function place(b){const p=dest(b);Object.assign(b,p)}
function free(u,v){return {kind:'free',u,v}}
function start(b){
 if(desktop)return free([.24,.44,.64][b.id],.975)
 if(b.id<2)return {kind:'swing',u:[.276,.692][b.id]}
 return free(W<H?.17:.504,.869)
}
function choose(b){
 if(desktop&&Math.random()<.14&&house.y-350*S>base*1.3&&
    !flock.some(o=>o!==b&&o.target?.kind==='rim'))return {kind:'rim'}
 for(let i=0;i<20;i++){
   let p=free(rng(.085,.91),desktop?.978:.868)
   if(!desktop && Math.random()<.55)p={kind:'swing',u:rng(.14,.85)}
   if(desktop&&windows.length&&Math.random()<.82){
     const w=windows[Math.floor(Math.random()*windows.length)]
     p={kind:'ledge',id:w.id,u:rng(.13,.87),v:.965}
   }
   const end=dest({...b,target:p})
   if(end.y<base+14||end.x<base*.65||end.x>W-base*.65)continue
   if(Math.abs(end.x-house.x)<165*S+base*.45 && end.y>house.y-345*S && end.y<house.y+base+50)continue
   if(flock.some(o=>o!==b && !o.inside && Math.hypot(dest(o).x-end.x,dest(o).y-end.y)<base*.88))continue
   return p
 }
 return start(b)
}
function fly(b,p,delay=0){
 b.target=p
 const end=dest(b),dx=end.x-b.x,dy=end.y-b.y
 const internal=b.inside&&Math.abs(b.x-house.x)<132*S&&b.y>house.y-240*S&&b.y<house.y
 const grounded=!b.flight&&!b.held&&!b.jump
 b.trip={internal,x:b.x,y:b.y,h:b.h,start:now+delay+(grounded?.105:0),duration:clamp(Math.hypot(dx,dy)/(desktop?495:415)+.54,.68,3.2),
         lift:internal?15*S:Math.min(Math.max(0,Math.min(end.y,b.y)-b.h*1.35),rng(.15,.37)*H)}
 b.swallow=0;b.manual=false;b.jump=null;b.gesture=null;b.peck=b.hop=b.repeat=0;b.activity='flying';b.held=false
}
function crumbs(b){
 const p=local(b.face===1?-87:87,-67)
 for(let k=0;k<5;k++)particles.push({...p,vx:rng(-42,42),vy:rng(-90,-47),life:.44,color:b.meal==='food'?'#f3b64c':'#6ed4fd'})
}
function feed(kind){
 if(kind==='food')food=1;else water=1
 meals=meals.filter(m=>m.kind!==kind)
 for(const b of flock)if(b!==diner||b.meal!==kind)meals.push({kind,b})
 toast(kind==='food'?'鸟粮添好啦，排队开饭':'清水添好啦，轮流喝水')
}
function serve(){
 if(!meals.length||diner||drag)return
 const {kind,b}=meals.shift()
 diner=b;b.meal=kind;fly(b,{kind:'meal'});b.trip.doorway=!b.inside
}
function update(b,dt){
 attention(b,dt)
 if(b.held)return
 if(b.activity==='idle'){
   if(b.afterLanding){
     const action=b.afterLanding;delete b.afterLanding;perform(b,action)
   }else if(!quiet&&!drag&&routine(b))return
 }
 const end=dest(b)
 if(b.trip){
   const a=b.trip,z=clamp((now-a.start)/a.duration,0,1)
   if(now<a.start)return
   const f=z*z*(3-2*z)
   b.x=mix(a.x,end.x,f);b.y=mix(a.y,end.y,f)-a.lift*Math.sin(z*Math.PI)
   b.h=mix(a.h,end.h,f);b.flight=Math.min(a.internal?.28:1,Math.sin(z*Math.PI)*2.6)
   b.glide=!a.internal&&a.duration>1.2?pulse(z,.24,.48,.68):0
   b.pitch=-.26*Math.cos(Math.PI*z)-.45*ease((z-.73)/.24)
   b.y+=a.internal?0:b.flight*4*Math.sin(z*tau*1.5+b.id)
   b.face=end.x>a.x?-1:1
   if(z>=1){
     b.trip=null;b.flight=0;b.view=b.inside?0:1;b.activity='idle';b.idle=now+rng(2.4,5.8)
     b.landed=now
     if(b.target.kind==="mouse"){b.idle=now+3;b.face=cursor.x<b.x?1:-1;b.view=1;chirp(b.id);if(Math.random()<.6)say(b,["啄一下！","啾？","在干嘛？"][b.id])}
     if(b===diner){b.activity='eat';b.face=b.meal==='food'?1:-1;b.bite=-1}
   }
   return
 }
 place(b)
 if(b.activity==='eat'){
   const drinking=b.meal==='water'
   const phase=(now-b.landed)*(drinking?1.03:1.6)
   const u=phase%1
   b.peck=drinking?pulse(u,0,.36,.7):pulse(u,.04,.47,.91)
   b.swallow=drinking?pulse(u,.56,.8,1):0
   if(phase%1>.42 && b.bite<Math.floor(phase)){
     b.bite=Math.floor(phase);crumbs(b)
     if(b.meal==='food')food=Math.max(0,food-.045);else water=Math.max(0,water-.061)
   }
   if(phase>=(b.meal==='food'?3:2)){
     b.peck=0;diner=null;fly(b,b.inside?{kind:'home'}:choose(b));b.trip.doorway=!b.inside
   }
 }else if(b.activity==='jump'){
   jumping(b)
 }else{
   if(b.target.kind==='mouse'&&!b.manual){
      const dt=now-b.landed
      b.face=cursor.x<b.x?1:-1
      b.peck=dt<1.4?.54*Math.pow(Math.sin(dt*7),4):0
   }
   if(now>b.idle && !quiet&&!b.manual){
     b.idle=now+rng(2.4,5.3)
     if(!b.inside && (b.mustFly!==false||Math.random()<[.46,.68,.38][b.id])){
       b.mustFly=false;fly(b,choose(b))
     }else if(Math.random()<.57){b.repeat=b.id===2?2:1;hop(b)}
     else {b.view=(b.view+1)%3;b.face*= -1}
   }
 }
}
function label(){
 refreshPicker()
 const n=flock.filter(b=>!b.inside).length,recallable=flock.some(b=>!b.locked)
 $('#count').textContent=n?n+' 只在外':'全员在笼'
 $('#door span').textContent=recallable?'召回入笼':'开笼放飞'
 $('#door use').setAttribute('href',recallable?'#home':'#fly')
 $('#door').title=recallable?'召回全部小鸟':'开笼放飞'
 $('#door').setAttribute('aria-label',$('#door').title)
}
function recall(release=flock.every(b=>b.locked)){
 moveBirds(flock.map(b=>b.id),!release)
}
function tease(){
 if(drag)return
 for(const b of flock){
   if(b===diner)continue
   if(b.inside)hop(b)
   else fly(b,choose(b),b.id*.22)
 }
}
function draw(dt){
 c.clearRect(0,0,W,H)
 if(!desktop)swing(c,...rail)
 const opening=flock.every(b=>!b.inside)||flock.some(b=>b.held||b.trip?.doorway)
 door=clamp(door+(opening?1:-1)*dt*3.6,0,1)
 function cage(fn){c.save();c.translate(house.x,house.y);c.scale(S,S);fn(c);c.restore()}
 cage(cageBack)
 const behind=b=>b.inside&&!b.held&&(!b.trip||Math.abs(b.x-house.x)<116*S&&b.y>house.y-219*S&&b.y<house.y)
 for(const b of flock)if(behind(b))bird(c,b,now)
 cage(ctx=>cageFront(ctx,door,food,water,now,drag?.over))
 for(const b of flock)if(!behind(b))bird(c,b,now)
 for(const p of particles){
   p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=270*dt;p.life-=dt
   oval(c,p.x,p.y,2.5,2.5,p.color,'#ffffffb0')
 }
 particles=particles.filter(p=>p.life>0);bubbles()
}
function frame(ms){
 const active=flock.some(b=>b.jump||b.trip||b.held||b.manual||b.activity==='eat'||b.gesture?.kind==='flap')
 const fps=!desktop||active?60:quiet?16:30
 if(ms-last>=1000/fps-1){
   const dt=paused?0:Math.min(.1,(ms-last)/1000);last=ms;now+=dt
   if(!paused){serve();fuss();flock.forEach(b=>update(b,dt));draw(dt)}
   if(desktop&&!paused)sendRegions()
 }
 requestAnimationFrame(frame)
}
function box(b){
 return [b.x-b.h*(b.flight?.97:.39),b.y-b.h*1.07,b.h*(b.flight?1.94:.8),b.h*1.2]
}
function sendRegions(){

 const group=flock.filter(b=>b.target.kind!=="mouse").map(box)
 group.push([house.x-155*S,house.y-315*S,310*S,322*S],[house.x-28*S,house.y-355*S,56*S,44*S])
 if(!$('#picker').hidden){
   const r=$('#picker').getBoundingClientRect()
   group.push([r.x,r.y,r.width,r.height])
 }
 send('regions',{group,busy:!!drag||!!$('dialog').open})
}
function inHouse(x,y){
 const u=(x-house.x)/S,v=(y-house.y)/S
 return (Math.abs(u)<155&&v>=-315&&v<7)||(Math.abs(u)<28&&v>=-355&&v<-310)
}
function hit(x,y){
 return [...flock].reverse().find(b=>{
   const [l,t,w,h]=box(b);return x>=l&&x<l+w&&y>=t&&y<t+h
 })
}
canvas.onpointerdown=e=>{
 if(!$('#picker').hidden)togglePicker(false)
 if(drag||paused||e.button!==0||!ready)return
 const x=e.clientX,y=e.clientY,b=hit(x,y)
 if(!b&&!inHouse(x,y))return
 drag={b,x,y,hx:house.x,hy:house.y,id:e.pointerId}
 canvas.setPointerCapture(e.pointerId)
 if(desktop)sendRegions()
}
canvas.onpointermove=e=>{
 const x=e.clientX,y=e.clientY
 if(!drag){canvas.style.cursor=hit(x,y)?'grab':inHouse(x,y)?'pointer':'default';return}
 if(e.pointerId!==drag.id)return
 const dx=x-drag.x,dy=y-drag.y
 if(Math.hypot(dx,dy)<5&&!drag.moved)return
 drag.moved=true
 const b=drag.b
 if(!b){
   if(desktop){house.user=true;setHouse(drag.hx+dx,drag.hy+dy)}
   return
 }
 if(b===diner)diner=null
 b.held=true;b.jump=null;b.swallow=b.flight=b.peck=b.repeat=b.hop=0;b.trip=null;b.activity='held'
 b.x=clamp(x,.4*b.h,W-.4*b.h);b.y=clamp(y+b.h*.5,b.h,H);drag.over=inHouse(x,y);canvas.style.cursor='grabbing'
}
function drop(e){
 if(!drag||drag.id!==e.pointerId)return
 const {b,moved,over}=drag;drag=null;canvas.style.cursor='default'
 if(moved&&b){
   b.inside=b.locked=!!over;b.held=false;planVisit(b);delete b.restChoice;delete b.afterLanding
   fly(b,over?{kind:'home'}:choose(b));b.trip.doorway=true;label()
   toast(b.name+(over?' 回笼了':' 出来玩啦'))
 }else if(!moved){
   if(b){if(b.trip&&!b.inside&&b!==diner)fly(b,choose(b));else hop(b);chirp(b.id,true);say(b,[b.name+" · 啾！","啾啾啾～","再摸一下？"][b.id])}
   else if(Math.abs(e.clientX-house.x)>48*S && Math.abs(e.clientY-house.y+54*S)<31*S)feed(e.clientX<house.x?'food':'water')
   else recall()
 }
}
canvas.onpointerup=canvas.onpointercancel=drop
function toggle(){
 if(drag)return
 paused=!paused
 $('#toggle use').setAttribute('href',paused?'#play':'#pause')
 $('#toggle').title=paused?'继续':'暂停';$('#toggle').setAttribute('aria-label',$('#toggle').title)
 toast(paused?'已暂停':'继续活动')
 if(desktop)sendRegions();send('paused',paused)
}
function act(action,index){
 if(!ready||drag)return
 if(action==='pick'){togglePicker();return}
 if(action==='toggle'){toggle();return}
 if(action==='guide'||action==='mode'){
   const guide=action==='guide'
   $('h2').textContent=guide?'和小鸟一起玩':'在其他 App 上放飞'
   $('#copy').innerHTML=guide?
    '<p>小绿是绿色的，小蓝是蓝色的，小灰是灰色的。点一下小鸟让它跳跃，按住拖进笼子可以单独捕捉，拖出来就能放飞。</p><p>点「选鸟」可勾选一只或多只回笼、放飞。点击笼门召回全部，再点一次放飞。点碗或使用下方按钮添粮、加水，小鸟会轮流来吃喝。</p><p>桌面模式下拖动笼顶可以搬家。用 Mac 菜单栏的小鸟图标暂停、隐藏或退出。</p>':
    '<p>在项目文件夹中双击「啾啾小院.app」。小鸟会出现在浏览器、微信等普通窗口上方。当前网页仅用于预览。</p>'
   $('dialog').showModal();return
 }
 if(paused)toggle()
 if(action.startsWith('do-'))perform(flock[index],action.slice(3))
 if(action.startsWith('one'))single(action,flock[index])
 if(action==='door')recall()
 if(action==='food'||action==='water')feed(action)
 if(action==='call')tease()
}
for(const button of document.querySelectorAll('header button,nav button')){
 if(!button.title)button.title=button.textContent.trim()
 button.onclick=()=>act(button.id)
}
$('#ok').onclick=()=>$('dialog').close()
function setWindows(next){
 windows=next.filter(w=>w.y>base+4 && w.y<H-10&&w.w>base*2)
 for(const b of flock){
   if(b.target?.kind!=='ledge'||b.held||paused)continue
   const w=windows.find(w=>w.id===b.target.id)
   if(!w||dest(b).x<base*.5||dest(b).x>W-base*.5)fly(b,choose(b))
 }
}
canvas.oncontextmenu=e=>{
 if(!desktop)return
 e.preventDefault()
 const b=hit(e.clientX,e.clientY)
 send('menu',b?b.id:-1)
}
window.pet={act,setWindows,recall,moveBirds,configure,mouse(x,y){cursor={x,y,time:now}}}
window.onresize=()=>{layout();if(ready)draw(0)}
document.body.classList.toggle('desktop',desktop)
layout()
loadBirds().then(()=>{
 for(const b of flock){b.target=start(b);place(b);planVisit(b)}
 setupPicker();ready=true;label();draw(0);send('ready',true);requestAnimationFrame(frame)
}).catch(error=>{toast('小鸟素材读取失败');send('error',String(error));console.error(error)})
