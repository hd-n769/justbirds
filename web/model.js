// An orthographic, jointed 3D character. Local +Z points toward the beak,
// +Y points up. One unit is 1% of the standing height of the bird.
function createAviary(){
 const T=THREE
 const surface=document.createElement('canvas')
 const gl=surface.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true})
 if(!gl)return null
 const renderer=new T.WebGLRenderer({canvas:surface,context:gl,alpha:true,antialias:true})
 const world=new T.Scene()
 const camera=new T.OrthographicCamera(-312,312,145,-63,1,600)
 camera.position.set(0,0,280)

 const palette=[
   {head:'#ffef51',back:'#ffef48',body:'#a7d344',chest:'#b4de57',rump:'#40a66c',tail:'#164845',ink:'#202629',cheek:'#429474',cere:'#899fc4',foot:'#efa39a'},
   {head:'#fffefa',back:'#c9eeff',body:'#77c6f2',chest:'#91d4ff',rump:'#2d82ca',tail:'#183f82',ink:'#163979',cheek:'#2254b9',cere:'#aac3df',foot:'#ffbdbe'},
   {head:'#fffdf7',back:'#e6e5e1',body:'#dbd9d4',chest:'#efebe6',rump:'#798998',tail:'#42566c',ink:'#30323b',cheek:'#8295ab',cere:'#b7b6bd',foot:'#efb6ab'}
 ]
 const unitSphere=new T.SphereGeometry(1,20,14)
 function group(p,x=0,y=0,z=0){
   const g=new T.Group();g.position.set(x,y,z);p.add(g);return g
 }
 // Store a part index in the otherwise unused alpha channel of the ink buffer.
 function region(mat,tag){
   mat=paint(mat).clone()
   mat.onBeforeCompile=shader=>{
     shader.fragmentShader=shader.fragmentShader.replace('#include <dithering_fragment>',
       'gl_FragColor.a = '+tag.toFixed(3)+';')
   }
   mat.customProgramCacheKey=()=>'ink-'+tag
   return mat
 }
 const colors=new Map()
 function paint(color){
   if(typeof color!=='string')return color
   if(!colors.has(color))colors.set(color,new T.MeshBasicMaterial({color}))
   return colors.get(color)
 }
 function mesh(p,geo,material,x=0,y=0,z=0){
   const item=new T.Mesh(geo,paint(material));item.position.set(x,y,z);p.add(item);return item
 }
 function ball(p,color,x,y,z,w,h,d){
   const m=mesh(p,unitSphere,color,x,y,z);m.scale.set(w,h,d);return m
 }
 function curve(p,color,r,points){
   const spine=new T.CatmullRomCurve3(points.map(q=>new T.Vector3(...q)))
   return mesh(p,new T.TubeGeometry(spine,7,r,6,false),color)
 }
 function texture(draw){
   const el=document.createElement('canvas')
   el.width=1024;el.height=512
   draw(el.getContext('2d'))
   const map=new T.CanvasTexture(el)
   map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
   map.wrapS=1000 // Repeat at the longitude seam.
   map.colorSpace=T.SRGBColorSpace
   return new T.MeshBasicMaterial({map})
 }
 // Build one continuous painted UV map for each bird from the supplied
 // drawings. Face and nape markings are sampled once, in object space.
 function swatches(id){
   return atlas[id].map(tex=>{
     const el=document.createElement('canvas');el.width=420;el.height=568
     const c=el.getContext('2d')
     c.translate(156,410);c.scale(4,4);tex(c)
     const a=c.getImageData(0,0,el.width,el.height).data
     return (x,y,fallback)=>{
       const i=(Math.round(156+4*x)+420*Math.round(410-4*y))*4
       return a[i+3]>160?(a[i]*65536+a[i+1]*256+a[i+2]):fallback
     }
   })
 }
 function wash(a,b,t){
   return (mix(a>>16,b>>16,t)<<16)+(mix(a>>8&255,b>>8&255,t)<<8)+Math.round(mix(a&255,b&255,t))
 }
 function wrap(sample){
   return texture(c=>{
     const im=c.createImageData(1024,512),a=im.data
     for(let i=0;i<1024;i++){
       const theta=Math.abs((i+.5)/1024-.5)*tau
       for(let row=0;row<512;row++){
         const color=sample(theta,row/511,i<512?-1:1),n=(row*1024+i)*4
         a[n]=color>>16;a[n+1]=color>>8&255;a[n+2]=color&255;a[n+3]=255
       }
     }
     c.putImageData(im,0,0)
   })
 }
 function plumageMaps(p,id){
   const [front,side,back]=swatches(id)
   const mask=front(0,94,parseInt(p.head.slice(1),16))
   const chest=front(0,53,parseInt(p.body.slice(1),16))
   const head=wrap((a,v,s)=>{
     const y=99.1-32.6*v
     const radius=15.7*Math.sqrt(clamp(1-Math.max(0,(y-84)/16)**2,0,1))
     const x=s*radius*Math.sin(a)
     let face=front(x*(.81-.17*ease((y-84)/9)),y,mask)
     // The bill and pupil are independently articulated on top of the drawing.
     if(y>74&&y<91&&Math.abs(x)<5.6)face=mask
     if(y>83&&y<92&&Math.abs(x)>5.7&&Math.abs(x)<13.7)face=mask
     const nape=back(-x*.73,y,mask)
     // Keep the outline and eye from the side view out of the feather texture.
     const eyeX=[-13,-12.5,-10.5][id]
     const featherX=eyeX+7-radius*.89*Math.cos(a)
     const temple=side(Math.max(eyeX+3.55,featherX),y,mask)
     const lateral=wash(temple,nape,ease((a-1.81)/.59))
     const edge=1.08+.11*Math.cos(v*10)
     const color=wash(face,lateral,ease((a-edge)/.36))
     return wash(color,mask,ease((y-96)/3))
   })
   const torso=wrap((a,v,s)=>{
     const y=83-73*v
     const radius=19.5*Math.sqrt(clamp(1-((y-46)/39)**2,0,1))
     const x=radius*Math.sin(a)
     const belly=front(s*x*.85,clamp(y,23,68),chest)
     const flank=side(-12+Math.max(0,52-y)*.31,clamp(y,37,70),belly)
     const mantle=back(-s*x*.89,Math.max(22,y),chest)
     const border=1.58+.62*(1-ease((y-21)/18))
     return wash(wash(belly,flank,ease((a-1.03)/.45)),mantle,ease((a-border)/.26))
   })
   return {head,torso,chest:'#'+chest.toString(16).padStart(6,'0')}
 }
 // Cross sections: y, lateral radius, depth radius, depth offset, lateral offset.
 // The wing UV coordinates project the actual side view onto a curved surface.
 function shell(parent,rings,mat,uv,segments=36){
   const coords=[],tex=[],index=[]
   const bottom=rings[0][0],top=rings.at(-1)[0]
   for(const [row,[y,rx,rz,cz=0,cx=0]] of rings.entries()){
     for(let i=0;i<=segments;i++){
       const u=i/segments,a=tau*(u-.5),x=cx+rx*Math.sin(a),z=cz+rz*Math.cos(a)
       coords.push(x,y,z)
       tex.push(...(uv?uv(x,y,z):[u,(y-bottom)/(top-bottom)]))
       const k=row*(segments+1)+i
       if(i>0&&row>0)index.push(k-segments-2,k-segments-1,k,k-segments-2,k,k-1)
     }
   }
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(coords,3))
   geo.setAttribute('uv',new T.Float32BufferAttribute(tex,2));geo.setIndex(index)
   geo.computeVertexNormals()
   // Smooth the longitude seam at the back of the bird.
   const normals=geo.attributes.normal
   for(let i=0;i<coords.length/3;i+=segments+1){
     const v=new T.Vector3().fromBufferAttribute(normals,i)
     v.add(new T.Vector3().fromBufferAttribute(normals,i+segments)).normalize()
     normals.setXYZ(i,v.x,v.y,v.z);normals.setXYZ(i+segments,v.x,v.y,v.z)
   }
   return mesh(parent,geo,mat)
 }
 function makeHead(body,p,id,maps){
   const neck=group(body,0,84,8)
   // The forehead overhangs the cere. The nape slopes back into the mantle
   // while the cheek feathers curve under the beak toward the throat.
   const skull=shell(neck,[[-18,.1,.1,-4],[-16,10.8,11.6,-5],[-13,14.3,16.38,-3.78],
     [-10,15.5,17.95,-3],[-7,15.64,18.3,-2.37],[-4,15.61,18.1,-1.65],
     [-1,15.34,17.88,-1],[2,15.02,17.65,-.37],[4.6,14.74,17.46,.39],
     [6.2,14.32,16.8,.97],[8.1,13.66,15.89,1.11],[10.1,12.66,14.42,1.2],
     [12,11.08,12.31,1.36],[13.6,8.88,9.71,1.52],[14.82,6.14,6.51,1.68],
     [15.63,3.11,3.43,1.76],[15.91,.02,.02,1.8]],maps.head,undefined,56)
   // Shallow orbital hollows put the eyes in the face instead of projecting
   // beyond the silhouette when the bird turns to three-quarter profile.
   const {position,uv}=skull.geometry.attributes
   for(let i=0;i<position.count;i++){
     const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
     const angle=Math.abs(uv.getX(i)-.5)*tau
     const w=Math.exp(-(((angle-.83)/.52)**2+((y-3.72)/8.6)**2))
     position.setXYZ(i,x-.63*Math.sign(x)*w,y,z-1.58*w)
   }
   const eyes=[]
   for(const s of [-1,1]){
     const eye=group(neck,s*10.19,3.72,9.82)
     eye.rotation.set(-.10,s*.92,0,'YXZ')
     ball(eye,'#594e45',0,0,0,2.68,2.67,.52)
     ball(eye,'#cfc6b2',0,0,.21,2.59,2.53,.58)
     ball(eye,'#15131a',0,0,.42,2.31,2.28,.8)
     ball(eye,'#ffffff',-.51,.88,1.12,.48,.51,.19)
     eyes.push(eye)
   }
   // Keep the curved tip in the same local coordinates as the feeding solver.
   const horn=texture(c=>{
     c.fillStyle=grad(c,0,90,0,503,'#858e91',id===0?'#c7be92':'#e6dbc5','#efe2c4')
     c.fillRect(0,0,1024,512)
   })
   shell(neck,[[-7,.12,.1,18.5],[-6.2,.89,.55,18.94],[-5.1,1.65,1.06,19.02],
     [-3.6,2.59,1.85,18.59],[-2,3.42,2.19,18.25],[-.2,3.94,2.47,17.69],
     [1.45,3.92,2.25,17.2],[3,.1,.1,16.1]],region(horn,.43))
   shell(neck,[[-5.9,.2,.1,16.72],[-4.1,2.15,1.51,16.86],[-1,3.54,2.07,16.2],
     [.3,.4,.25,15.7]],region('#8a7964',.49))
   for(const s of [-1,1]){
     ball(neck,region(p.cere,.61),s*1.93,1.55,17.71,2.51,1.92,2.18)
     ball(neck,region('#3b3840',.61),s*2.15,2.13,19.73,.58,.45,.21)
   }
   const seed=ball(neck,region('#f5bb55',.3),0,-6.22,18.05,2.28,1.47,1.42)
   return {neck,eyes,seed}
 }
 function foldedPaint(p,id){
   return texture(c=>{
     c.fillStyle=p.ink;c.fillRect(0,0,1024,512)
     c.save();c.scale(16,7.76);c.translate(9,72)
     atlas[id][1](c)
     c.restore()
   })
 }
 function wingPair(body,p,id){
   const mat=region(foldedPaint(p,id),.78)
   const wings=[]
   for(const s of [-1,1]){
     const pivot=group(body,s*15,58,0)
     const folded=group(pivot,-s*15,-58,0)
     const end=id===0?-47:-36
     shell(folded,[
       [10,.15,.2,end,4*s],[18,2.4,5.2,end+8,8*s],[28,4.6,10.5,-23,12*s],
       [38,6.1,13.6,-16,15*s],[49,6.9,15,-9.6,17*s],[56,6.4,14,-7.5,17*s],
       [62,4.7,11,-5.7,16*s],[67,3.2,7.2,-4,15*s],[69,.1,.1,-3,14*s]
     ],mat,(x,y,z)=>[(9-z)/64,(y-6)/66])
     const arm=group(pivot)
     const wrist=group(arm,s*30,0,0)
     for(let j=0;j<10;j++){
       const len=48-1.7*j
       const quill=group(wrist,s*(2-j*1.54),-.18*j,-j*1.76+6)
       quill.rotation.y=s*(.063+j*.115)
       const feather=group(quill)
       feather.rotation.z=-s*Math.PI/2
       shell(feather,[[-2,.3,1],[len*.22,1.42,4.6],[len*.69,1.1,3.6],
         [len*.94,.62,1.72],[len,.07,.14]],j<5?p.tail:p.ink,undefined,12)
       for(const side of [-1,1]){
         curve(quill,p.back,.48,[[s*7,side*1.42,1.4],[s*len*.56,side*1.24,1.45],[s*len*.92,side*.59,.6]])
       }
     }
     // Both sides of the moving wing carry the original scalloped coverts.
     const coverts=group(arm)
     coverts.rotation.z=-s*Math.PI/2
     shell(coverts,[[-7,.3,1],[-1,4,9],[9,5.2,13,-1],[21,4.7,14,-2],
       [31,3.8,12,-4],[38,2.4,9,-5],[44,.1,1,-6]],mat,
       (x,y,z)=>[(16+.34*y-.79*z)/64,(56-.66*y)/66])
     wings.push({s,pivot,folded,arm,wrist})
   }
   return wings
 }
 function feet(pivot,p){
   const legs=[]
   for(const s of [-1,1]){
     const foot=group(pivot,s*8,1,1)
     for(const [u,v] of [[-6,8],[0,12],[6,8],[3,-6]]){
       curve(foot,p.foot,1,[[0,0,0],[u*.55,-.25,v*.48],[u,-.31-v*.16,v]])
       curve(foot,'#644640',.48,[[u,-.31-v*.16,v],[u*1.1,-.67-v*.2,v+Math.sign(v)],[u*1.23,-1.84-v*.2,v+1.8*Math.sign(v)]])
     }
     const shin=ball(pivot,p.foot,0,0,0,1.5,7,1.5)
     legs.push({s,shin,foot})
   }
   return legs
 }
 function model(id){
   const p=palette[id],maps=plumageMaps(p,id),root=group(world,208*(id-1),0,0)
   const pivot=group(root),body=group(pivot)
   const torso=shell(body,[[10,.1,.1,-11],[12,8,7,-11],[19,13.8,12,-10],
     [30,18.5,17.3,-7],[43,21.2,21,-3.4],[53,21,21.7,-1.1],
     [60,19.81,20.93,.8],[65,18.8,20.32,2.26],[70,17.82,18.98,3.91],
     [74,16.5,17.84,5.24],[78,14.74,15.76,6.63],[82,11,11.1,7.1],[85,.1,.1,7.8]],maps.torso)
   // Bias only the upper rings of the breast toward the neck pivot. The
   // shoulder stays anchored while the tucked head clears the breast feathers.
   const position=torso.geometry.attributes.position
   function collar(dx,dy,dz){
     const shape=position.clone()
     for(let i=0;i<position.count;i++){
       const y=position.getY(i),w=ease((y-55)/29)
       shape.setXYZ(i,position.getX(i)*(1-.29*w)+dx*w,y+dy*w,position.getZ(i)*(1-.18*w)+dz*w)
     }
     return shape
   }
   torso.geometry.morphAttributes.position=[collar(6,-5,-3),collar(-5,-6,4),collar(0,-4,0)]
   torso.updateMorphTargets()
   for(const s of [-1,1]){
     shell(body,[[10,1.1,1.8,-7,s*8],[11,3.9,3.7,-7,s*8],
       [14,5,5.1,-8,s*8],[21,6,7,-9,s*7],[29,6,6,-8,s*5]],maps.chest,undefined,16)
   }
   const head=makeHead(body,p,id,maps)
   const tail=group(body,0,24,-14)
   for(let i=-1;i<=1;i++){
     const segment=group(tail,i*2.25,0,0)
     segment.rotation.x=.87;segment.rotation.z=.026*i
     const len=(id===0?46:59)-Math.abs(i)*2
     shell(segment,[[-len,.08,.1],[-len*.91,1.24,.78],[-len*.51,2.4,2.04],[-len*.15,3.6,3.7],[4,2.25,2.7]],i===0?p.ink:p.tail,undefined,16)
   }
   const wings=wingPair(body,p,id),legs=feet(root,p)
   return {root,pivot,body,torso,...head,tail,wings,legs}
 }
 const models=flock.map(b=>model(b.id))
 const vertical=new T.Vector3(0,1,0)
 function rig(b,t){
   const m=pose(b,t),r=models[b.id],f=b.flight
   const height=13+32*f,z=-7*(1-f)
   const pitch=-m.lean
   r.root.rotation.y=b.yaw
   r.pivot.position.set(0,height-m.bend-1.9*f*Math.sin(m.phase-.72),z-m.shift)
   r.pivot.rotation.x=pitch
   r.body.position.set(0,-height,-z)
   r.torso.scale.x=1+m.puff
   r.torso.scale.z=1+m.puff*.73
   const perch=(1-f)*(1-m.turn)*(1-m.scratch)*(1-ease(Math.abs(pitch)/.7))
   const tuck=Math.max(0,-m.leg)
   r.torso.morphTargetInfluences[0]=m.turn
   r.torso.morphTargetInfluences[1]=m.scratch
   r.torso.morphTargetInfluences[2]=tuck
   r.neck.position.set(12*m.turn-7*m.scratch,
     84+m.reach+9*m.turn-1.34*perch+3*m.scratch,
     8-m.neckX+2.71*perch+6*m.scratch+2.2*tuck)
   r.body.scale.x=1+.03*m.puff
   r.neck.rotation.order='YXZ'
   r.neck.rotation.set(-m.tilt-.41*m.scratch,b.gaze+m.turn*2.27-.38*m.scratch,m.tilt*.22+.73*m.scratch,'YXZ')
   r.seed.visible=b.seed>.06
   if(r.seed.visible)r.seed.scale.set(2.28*b.seed,1.47*b.seed,1.42*b.seed)
   for(const e of r.eyes)e.scale.y=1-.93*m.blink
   r.tail.rotation.x=-.87*m.tail-.11*pitch
   for(const {s,pivot,arm,folded,wrist} of r.wings){
     const open=Math.max(f,m.flap)
     pivot.rotation.x=m.wing*.45
     arm.visible=open>.08
     const fold=1-ease((open-.35)/.58)
     folded.visible=fold>0
     // Scale around the shoulder so the folded feathers disappear into the body.
     folded.scale.setScalar(fold)
     folded.position.set(-s*15*fold,-58*fold,0)
     if(arm.visible){
       const phase=m.phase+s*.095
       arm.scale.setScalar(open)
       arm.rotation.set(-pitch*.8,0,s*(Math.sin(phase)*(1-b.glideMode)*1.04+.13),'XYZ')
       wrist.rotation.z=s*.34*Math.sin(phase-.82)*(1-b.glideMode)
       wrist.rotation.y=s*(.14+.17*Math.cos(phase))
     }
   }
   for(const {s,foot,shin} of r.legs){
     const gait=m.walk+(s<0?Math.PI:0)
     const lift=m.tuck*10+m.stride*Math.max(0,Math.sin(gait))*6
     const scratch=s<0?m.scratch:0,rest=s<0?Math.max(0,-m.leg):0
     const stretch=s>0?Math.max(m.leg,0):0
     foot.position.set(s*(9.5+10*scratch),1+lift+12*rest+(54+1.6*Math.sin(t*29))*scratch+4*stretch+b.turnStep*(s===b.turnFoot?5:0),
       1-m.ankle*m.tuck-5*m.tuck+7*m.stride*Math.cos(gait)-27*stretch+15*scratch)
     foot.rotation.x=m.tuck*.74-scratch*1.35
     const hip=new T.Vector3(s*8,15,-7).add(r.body.position).applyQuaternion(r.pivot.quaternion).add(r.pivot.position)
     const delta=hip.sub(foot.position)
     shin.position.copy(foot.position).addScaledVector(delta,.5)
     shin.scale.y=delta.length()/2+1
     shin.quaternion.setFromUnitVectors(vertical,delta.normalize())
     shin.visible=foot.visible=f<.43
   }
 }
 // Contours are based on visible silhouettes and gaps in depth. A flat
 // albedo pass keeps the original watercolor shading and pen marks intact.
 const target=new T.WebGLRenderTarget(1,1,{depthBuffer:true})
 target.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
 const brush=new T.Vector2()
 const inkPass=new T.Scene()
 const flatCamera=new T.OrthographicCamera(-1,1,1,-1,0,2)
 flatCamera.position.z=1
 mesh(inkPass,new T.PlaneGeometry(2,2),new T.ShaderMaterial({
   uniforms:{paper:{value:target.texture},depths:{value:target.depthTexture},brush:{value:brush}},
   vertexShader:`varying vec2 st; void main(){st=uv; gl_Position=vec4(position.xy,0.,1.);}`,
   fragmentShader:`
   varying vec2 st;
   uniform sampler2D paper, depths;
   uniform vec2 brush;
   void main(){
     vec4 color=texture2D(paper,st);
     float z=texture2D(depths,st).x;
     float line=0.;
     for(int i=0; i<8; ++i){
       float a=float(i)*0.785398;
       vec2 delta=vec2(cos(a),sin(a))*brush;
       float other=texture2D(depths,st+delta).x;
       float edge=z-other;
       float group=texture2D(paper,st+delta).a;
       if(group>.2&&color.a>.2&&color.a>group+.10)line=max(line,.86);
       line=max(line,smoothstep(0.006,0.015,edge));
     }
     if(color.a<.01&&line<.01)discard;
     vec3 pen=vec3(.014,.011,.016);
     color.rgb=mix(color.rgb,pen,line*(color.a>.01?.91:1.));
     gl_FragColor=vec4(color.rgb,max(step(.20,color.a),line));
     #include <colorspace_fragment>
   }`
 }))
 let pixels=0
 function render(t){
   if(gl.isContextLost())return false
   const side=clamp(Math.ceil(base*2.08*D/32)*32,352,800)
   if(pixels!==side){renderer.setSize(side*3,side,false);target.setSize(side*3,side);brush.set(.44/624,.44/208);pixels=side}
   for(const b of flock)rig(b,t)
   renderer.setRenderTarget(target);renderer.render(world,camera)
   renderer.setRenderTarget(null);renderer.render(inkPass,flatCamera)
   return true
 }
 function draw(ctx,b,t){
   const k=b.h/100
   if(!b.flight&&!b.held){
     ctx.save();ctx.globalAlpha=1-.74*b.hop
     oval(ctx,b.x,b.y+b.hop*b.h*(b.jump?.height||0),k*(22-7*b.hop),3.3*k,'#35190e33')
     ctx.restore()
   }
   ctx.drawImage(surface,b.id*pixels,0,pixels,pixels,b.x-104*k,b.y-145*k,208*k,208*k)
   if(b.gesture?.kind==='sing'&&pose(b,t).song>.32){
     ctx.save();ctx.font='bold 14px sans-serif';ctx.fillStyle='#365734'
     ctx.fillText('♪',b.x+Math.sin(b.yaw)*.37*b.h,b.y-b.h);ctx.restore()
   }
 }
 return {render,draw}
}
