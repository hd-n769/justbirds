// Keep the original drawings intact. Build a texture atlas in memory once at startup.
// Each view has its own bounds, foot pivot and scale, measured on the 2560px sheets.
const measures = [
 [[325,174,555,1110,605,1225],[980,171,807,1089,1254,1214],[1775,172,500,1239,2022,1220]],
 [[323,167,500,1070,573,1191],[987,174,700,1207,1245,1192],[1750,172,500,1228,2001,1191]],
 [[462,184,485,941,698,1075],[1038,190,622,1080,1244,1070],[1665,187,435,1192,1886,1065]]
]
const atlas = [], tau=Math.PI*2
// Offsets of the beak tips from the neck pivots in the three side views.
const beakTips=[[-14.6,6.5],[-12.9,5.3],[-11.3,3.8]]
function texture(img,[x,y,w,h,footX,footY]){
 const c=document.createElement('canvas'); c.width=w;c.height=h
 const p=c.getContext('2d'); p.drawImage(img,x,y,w,h,0,0,w,h)
 const pixels=p.getImageData(0,0,w,h), a=pixels.data, queue=new Int32Array(w*h)
 let n=0
 function visit(k){
   const i=k*4
   if(a[i+3] && a[i]>206 && a[i+1]>201 && a[i+2]>181 && a[i]-a[i+2]<43 && a[i+2]-a[i]<8){
     a[i+3]=0;queue[n++]=k
   }
 }
 for(let i=0;i<w;i++){visit(i);visit(w*(h-1)+i)}
 for(let i=0;i<h;i++){visit(i*w);visit(i*w+w-1)}
 for(let j=0;j<n;j++){const k=queue[j];visit(k-1);visit(k+1);visit(k-w);visit(k+w)}
 // Small enclosed gaps between the toes.
 for(let k=w*Math.round((footY-y)*.92);k<w*h;k++){
   const i=k*4
   if(a[i]>230 && a[i+1]>222 && a[i+2]>206 && a[i]-a[i+2]>6 && a[i]-a[i+2]<36)a[i+3]=0
 }
 p.putImageData(pixels,0,0)
 const s=100/(footY-y-19)
 const small=document.createElement('canvas');small.width=Math.round(w*s*4);small.height=Math.round(h*s*4)
 const g=small.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(c,0,0,small.width,small.height)
 return ctx=>ctx.drawImage(small,(x-footX)*s,(y-footY)*s,w*s,h*s)
}
async function loadBirds(){
 await Promise.all(originals.map(async(url,i)=>{
   const img=new Image();img.src=url;await img.decode()
   atlas[i]=measures[i].map(bounds=>texture(img,bounds))
 }))
 const icon=document.querySelector('#logo').getContext('2d')
 icon.translate(53,192);icon.scale(1.85,1.85);atlas[0][0](icon)
}
function path(c,d,fill,edge,width=1){
 const p=new Path2D(d)
 if(fill){c.fillStyle=fill;c.fill(p)}
 if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke(p)}
}
function oval(c,x,y,w,h,fill,edge,width=1){
 c.beginPath();c.ellipse(x,y,w,h,0,0,tau)
 if(fill){c.fillStyle=fill;c.fill()}
 if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke()}
}
function grad(c,x,y,u,v,...stops){
 const g=c.createLinearGradient(x,y,u,v)
 stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));return g
}
const plumage=[['#232721','#fff764','#99c742','#374938'],['#163259','#e4f8ff','#79bde8','#315d99'],['#32333b','#faf6ed','#c8c6c5','#566579']]
// Shoulder, wrist and primary fan in side projection. Far wing leads the near one.
function wing(c,id,phase,far,glide){
 const [ink,light,mid,deep]=plumage[id],beat=mix(Math.sin(phase),.15,glide)
 const span=.25+.73*Math.abs(beat)
 c.save();c.translate(-9,-50)
 c.rotate(-.28-1.04*beat-(far?.32:0))
 c.scale(far?.84:1,span*(beat>0?1:-1))
 const shade=grad(c,1,0,73,0,mid,light,deep)
 path(c,'M-6 1 Q0 -22 32 -21 Q60 -21 86 -11 L61 11 Q22 31 -6 1',shade,ink,1.5)
 for(let f=0;f<10;f++){
   const x=91-f*4.7-f*f*.25, y=-12+f*5-f*f*.16
   path(c,`M13 -6 Q${x*.75} ${y-6} ${x} ${y} Q${x-5} ${y+10} 17 11`,f<6?deep:mid,ink,1)
   path(c,`M22 4 Q${x*.77} ${y+6} ${x-5} ${y+1}`,null,light,1.45)
 }
 path(c,'M-9 0 Q-4 -26 42 -19 Q61 -14 48 -8 Q56 0 43 1 Q48 10 34 10 Q32 22 14 13 Q-6 9 -9 0',light,ink,1.25)
 for(let j=0;j<3;j++){
   c.save();c.translate(5+j*12,-11-j)
   for(let f=0;f<3;f++){
     path(c,'M0 0 Q8 4 16 -1 Q12 8 5 5 Z',ink)
     c.translate(-1,7)
   }
   c.restore()
 }

 c.restore()
}
// Per-view masks in foot space. Overlap the neck and shoulder so that rotation
// cannot reveal the rectangular edge of a texture.
const sideTail=[
 'M14 -24L26 -28L51 -8L52 7H17L16 -12Z',
 'M13 -23L24 -30L34 -18L46 21H19L14 -13Z',
 'M13 -25L24 -30L34 -18L49 26H19L14 -13Z'
]
const wingEdge=[
 'L20 -26 Q30 -19 50 -8',
 'L17 -29 Q25 -20 38 -9',
 'L15 -30 Q29 -20 38 -9'
]
const wingMask=[
 'M-7 -67 Q9 -75 22 -59 Q35 -45 50 -8 Q30 -16 11 -33 Q-10 -47 -7 -67',
 'M-6 -65 Q7 -76 20 -59 Q32 -48 38 -9 Q17 -28 9 -36 Q-10 -50 -6 -65',
 'M-7 -63 Q7 -74 18 -60 Q29 -51 38 -9 Q20 -26 8 -36 Q-11 -51 -7 -63'
]
const part=(ctx,tex,mask)=>{
 ctx.save();ctx.clip(mask);tex(ctx);ctx.restore()
}
function masks(id,v){
 const side=v===1
 const neck=new Path2D()
 neck.ellipse(side?-8:0,-84,side?17:15.4,17.9,0,0,tau)
 const end=side?'L14 -10 '+wingEdge[id]+' L51 -9V-70':'H32 V-70'
 return {
   body:new Path2D('M-31 -70 V-10.5 '+end+(side?' H14 Q6 -83 -18 -74 L-31 -70':' Q0 -92 -31 -70')),
   neck,
   tail:new Path2D(side?sideTail[id]:'M-5.6 -20 H5.6 V36 H-5.6Z'),
   feet:(side?[[0,-18,id===0?15:13]]:[[-8,-18,-5.7],[8,5.7,18]]).map(([x,l,r])=>
     ({x,mask:new Path2D(`M${l} -2.4H${r}V6H${l}Z`)})),
   wings:(side?[wingMask[id]]:[-1,1].map(d=>
     `M${d*15} -69 Q${d*20} -41 ${d*(v===2?3:14)} -12 L${d*31} -10V-60Z`)).map(p=>new Path2D(p))
 }
}
const parts=measures.map((views,id)=>views.map((_,v)=>masks(id,v)))
const eyes=[
 [[-8.86,8.7,-87.5],[-13.15,-88.7]],
 [[-8.24,7.4,-88.5],[-12.54,-89.1]],
 [[-8.6,7.95,-87.9],[-10.58,-90.5]]
]
function eyelids(c,id,v,blink){
 if(v===2||!(blink>.1))return
 const a=eyes[id][v],y=a.at(-1),w=v===1?2.8:1.85
 for(const x of a.slice(0,-1)){
   const lid=y-2.85+5.5*blink
   c.save();c.beginPath();c.rect(x-3,y-3,6,lid-y+3);c.clip()
   oval(c,x,y,w,2.85,id===0?'#fff267':'#fffdf4')
   if(blink>.63)path(c,`M${x-w} ${y}q${w} 2 ${w*2} 0`,null,'#282532',.84)
   c.restore()
 }
}
function feet(c,b,m,tex,rig,side){
 // Toes stay on the sill until lift-off. Each leg folds at a slightly different time.
 for(const {x,mask} of rig.feet){
   const lift=ease(m.tuck*(x<0?1.3:1)),dx=side?5:0
   if(x<0&&m.leg<-.65)continue
   const toeX=x+(dx-m.ankle)*lift+6*m.stride*Math.sin(m.walk)
   const toeY=-1.2-9.6*lift-7*m.stride*Math.max(0,Math.sin(m.walk))
   const hipX=x+(side?8.5:0)+m.shift,hipY=-16+m.bend
   const shin=`M${hipX} ${hipY} Q${(toeX+hipX)/2+lift*3} ${(toeY+hipY)/2} ${toeX} ${toeY}`
   path(c,shin,null,'#382731',side?3.42:2.97)
   path(c,shin,null,'#edb0a5',side?2.32:1.95)
   c.save();c.translate(toeX,toeY);c.rotate((side?-.75:-.3)*lift)
   c.scale(1-lift*.42,1-lift*.32);c.translate(-x,1.2)
   part(c,tex,mask);c.restore()
 }
}
function featherWing(c,tex,rig,side,m){
 if(m.wing<.01)return
 rig.wings.forEach((p,i)=>{
   const x=side?2:(i?15:-15),y=side?-57:-56
   c.save();c.translate(x,y)
   c.rotate(m.wing*(side?-.52:(i?-.33:.33)))
   c.translate(-x,-y);part(c,tex,p);c.restore()
 })
}
function bird(c,b,t){
 if(useModel){aviary.draw(c,b,t);return}
 const f=b.flight,m=pose(b,t),k=b.h/100
 const v=(f||b.peck||b.held)?1:b.view,side=v===1
 const rig=parts[b.id][v],tex=atlas[b.id][v]
 c.save();c.translate(b.x,b.y);c.scale(b.face*k,k);c.lineJoin='round';c.lineCap='round'
 if(!f&&!b.held){
   c.save();c.globalAlpha=1-.74*b.hop
   oval(c,0,1+100*b.hop*(b.jump?.height||0),22-7*b.hop,3.3,'#381e112f')
   c.restore()
 }
 if(f<.4)feet(c,b,m,tex,rig,side)
 if(side&&b.jump){
   const up=t-b.jump.start-b.jump.wind-b.jump.push
   const lift=ease((up+.018)/.06)*(1-ease((up-b.jump.air+.058)/.08))
   const x=4+(4-m.ankle*.6)*lift,y=-1-9*lift
   path(c,`M${8+m.shift} ${-16+m.bend} L${x} ${y} l-7 1`,null,'#74443c',2.4)
   path(c,`M${8+m.shift} ${-16+m.bend} L${x} ${y} l-7 1`,null,'#e7a29d',1.45)
 }
 if(m.leg>0){
   const x=7+30*m.leg,y=-3-3*m.leg
   path(c,`M6 -15 L${x} ${y}l5 -1`,null,'#7e463e',3.6)
   path(c,`M6 -15 L${x} ${y}l5 -1`,null,'#f1b4a1',2.2)
 }
 const px=side?7*(1-f):0,py=-13-32*f
 c.translate(px+m.shift,py+m.bend+1.9*f*Math.sin(m.phase-.72))
 c.rotate(m.lean);c.translate(-px,-py)
 function spread(far){
   c.save();c.translate(0,-56);c.rotate(-m.lean)
   const span=f||m.flap*.81
   c.scale(span,span);c.translate(9,50);wing(c,b.id,m.phase+(far?.27:0),far,f?b.glide||0:0);c.restore()
 }
 if(f>.12||m.flap>.1)spread(true)
 const tx=side?21:0,ty=side?-22:-16
 c.save();c.translate(tx,ty);c.rotate(m.tail);c.translate(-tx,-ty)
 part(c,tex,rig.tail);c.restore()
 c.save();c.scale(1+m.puff,1)
 part(c,tex,rig.body)
 featherWing(c,tex,rig,side,m)
 c.restore()
 const nx=side?-8:0
 c.save();c.translate(nx+m.neckX,-84-m.reach)
 if(m.turn>.5)c.scale(-1,1)
 c.rotate(m.tilt);c.translate(-nx,84)
 part(c,tex,rig.neck);eyelids(c,b.id,v,m.blink)
 if(b.seed>.06){
   const [x,y]=beakTips[b.id]
   c.save();c.globalAlpha=b.seed;oval(c,nx+x,-84+y,2.35,1.55,'#ffc552','#8f5929',.65);c.restore()
 }
 if(m.song>.14){
   c.fillStyle='#2a463e';c.strokeStyle='#fff7cf';c.lineWidth=2;c.font='bold 13px sans-serif'
   const x=-39-4*m.song,y=-80-6*m.song
   c.strokeText('♪',x,y);c.fillText('♪',x,y)
 }
 c.restore()
 if(m.scratch>.35){
   const s=m.scratch,y=-20-31*s+2*s*Math.sin(29*t),x=3-18*s
   c.save()
   c.translate(1,-22);c.rotate(-.85*s)
   oval(c,0,-7*s,7,8+10*s,plumage[b.id][2])
   c.restore()
   path(c,`M-9 -32 Q-20 -35 ${x} ${y}`,null,'#643f3d',3.5)
   path(c,`M-9 -32 Q-20 -35 ${x} ${y}`,null,'#edafa1',2.3)
   for(let n=-1;n<2;n++)path(c,`M${x} ${y}q${4*n} -2 ${3*n} -6`,null,'#b67972',1.65)
 }
 if(f>.12||m.flap>.1)spread(false)
 c.restore()
}
const walnut='#694326'
function stick(c,x,y,w,h){
 c.beginPath();c.roundRect(x,y,w,h,h*.48)
 c.fillStyle=grad(c,0,y,0,y+h,'#fff0bd','#e6ab5c','#ac6435','#8d5030');c.fill()
 c.strokeStyle=walnut;c.lineWidth=1.3;c.stroke()
 for(let i=0;i<9;i++)oval(c,x+(i+.6)*w/10,y+h*(.4+.19*Math.sin(i*32)),w*.036,.65,'#8c522559')
}
function swing(c,left,y,w){
 c.save();c.translate(left,y);c.scale(w/400,w/400)
 for(const x of [14,386]){
   c.save();c.translate(x,0)
   path(c,'M0 2V-1400',null,'#765736',7)
   path(c,'M0 1V-1400',null,'#edc781',4.5)
   for(let j=-10;j>=-1300;j-=6)path(c,`M-2 ${j}l4 -3`,null,'#9d692c',1.2)
   ;['#6e9d6e','#edb747','#db8768'].forEach((v,i)=>{
     const y=-24-i*17
     oval(c,0,y,9,8,grad(c,-6,y-6,3,y+8,'#fff5cf',v,v),'#755036',1.4)
   })
   c.restore()
 }
 stick(c,-5,-2,410,16)
 for(const x of [9,381])for(let i=0;i<3;i++){
   path(c,`M${x+5*i} -2l2 17`,null,walnut,6);path(c,`M${x+5*i} -2l2 17`,null,'#ffe1a8',3.7)
 }
 c.restore()
}
// Cage coordinates use the centre of the base as the origin, width 300.
function cageBack(c){
 oval(c,0,-4,164,17,'#5331182a')
 oval(c,0,-18,148,17,'#8d532e',walnut,2)
 path(c,'M-144 -30V-192 A144 114 0 0 1 144 -192V-30Z','#fff4d080',walnut,4)
 for(let i=-8;i<=8;i++){
   path(c,`M${i*16} -27V-192 Q${i*16} -286 0 -306`,null,'#82593162',1.6)
 }
 stick(c,-145,-150,290,10)
 stick(c,-144,-68,288,8)
 oval(c,0,-30,144,13,'#dbab68',walnut,2)
 oval(c,0,-30,134,10,'#ffe0a4')
}
function bowl(c,x,water,level,t){
 c.save();c.translate(x,-62)
 const edge=water?'#426878':'#8b5426'
 const glaze=grad(c,-36,0,38,0,...(water?['#568699','#d8f7fb','#9acedb','#68a2bc']:['#ce8146','#ffebad','#ffc675','#d88e47']))
 path(c,'M-38 0 Q-34 33 -18 33 Q0 38 18 33 Q34 33 38 0Z',glaze,edge,2)
 oval(c,0,0,38,9,'#fffae8',edge,2)
 oval(c,0,0,33,6,water?'#578a9e':'#bb7b42')
 if(water){
   oval(c,0,1,32*level,5*level,'#72dafa')
   oval(c,7+Math.sin(t*3)*6,-1,9,1.3,'white')
   path(c,'M0 8Q-13 24 0 25Q13 24 0 8','#f3ffff',edge,1.3)
 }else{
   for(let i=0;i<78*level;i++){
     const dx=Math.sin(i*13)*29*(1-i/115)
     oval(c,dx,1+Math.sin(i*47)*3.2-i*.16,3.8,2.7,['#eb9f32','#ffe28e','#eeb55a'][i%3],'#9d632d',.7)
   }
   path(c,'M-10 26L9 11M-5 22l-2 -7M0 19l7 2M1 16l-2 -5',null,'#fff9d2',2.9)
 }
 c.restore()
}
function cageFront(c,open,food,water,t,highlight){
 const wood=grad(c,-145,0,145,0,'#8f5631','#efb567','#ffe8a3','#d89148','#8c492a')
 const metal=grad(c,0,-300,0,-15,'#73441d','#dfaa5e','#996634','#69432a')
 oval(c,0,-327,19,20,null,walnut,7);oval(c,0,-327,19,20,null,'#f4bf6a',4)
 for(let i=-8;i<=8;i++){
   let x=i*16,end=Math.abs(i)<=3?-172:-29
   let d=`M${x} ${end}V-191 C${x} -267 ${x*.53} -295 0 -306`
   path(c,d,null,'#754217b0',3);path(c,d,null,'#ffda89',1.2)
 }
 for(const side of [-1,1]){
   c.save();c.scale(side,1)
   const arc='M0 -306 C77 -306 144 -264 144 -191V-21'
   path(c,arc,null,walnut,9);path(c,arc,null,wood,5)
   c.restore()
 }
 stick(c,-22,-312,44,13)
 for(const y of [-194,-39]){
   path(c,`M-148 ${y}Q0 ${y+16} 148 ${y}v8Q0 ${y+25} -148 ${y+8}Z`,wood,walnut,1.8)
 }
 path(c,'M-58 -32V-165Q-58 -173 -50 -173H50Q58 -173 58 -165V-32',null,walnut,6)
 path(c,'M-58 -32V-165Q-58 -173 -50 -173H50Q58 -173 58 -165V-32',null,'#ffcd73',3)
 c.save();c.translate(56,-171);c.scale(Math.cos(2.15*open),1)
 path(c,'M0 0H-112V134H0Z','#fef4c92a',walnut,4)
 for(let x=-96;x<0;x+=16)path(c,`M${x} 1V134`,null,metal,2.8)
 stick(c,-119,52,23,9);oval(c,-111,62,6,7,'#ffdb83',walnut,1.8)
 c.restore()
 path(c,'M-151 -31Q0 -6 151 -31V-14Q149 1 0 1Q-149 1 -151 -14Z',wood,walnut,2)
 path(c,'M-151 -30Q0 -5 151 -30',null,'#ffdd90',3)
 for(let i=-3;i<=3;i++)oval(c,i*42,-7-i*i*.97,2,2,'#865029')
 bowl(c,-88,false,food,t);bowl(c,88,true,water,t)
 if(highlight)path(c,'M-154 -9V-195 A154 120 0 0 1 154 -195V-9Q0 20 -154 -9Z','#ffffbb30','#fffbd9',5)
}
