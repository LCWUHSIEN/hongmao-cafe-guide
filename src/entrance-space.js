import * as T from './vendor/three/package/build/three.module.min.js'

const W=941,H=1672,scale=2.2/740,ground=1261;
const px=x=>(x-W/2)*scale, py=y=>(ground-y)*scale;
const left=px(553), right=px(825), center=(left+right)/2, top=py(521), eye=py(H/2);
const distance=4.2, width=right-left, depth=.045;
const link=n=>new URL('../assets/'+n,document.baseURI).href;
const files=[
 'door/door-front.png','door/door-back.png','door/door-edge.png','interior/interior-background.webp',
 'textures/interior-floor.webp','textures/interior-ceiling.webp','textures/interior-wall-left.webp',
 'textures/interior-wall-right.webp','textures/exterior-ground.webp','textures/counter-left-front.webp',
 'textures/counter-left-side.webp','textures/counter-left-top.webp','textures/counter-right-front.webp',
 'textures/counter-right-side.webp','textures/counter-right-top.webp','entrance/entrance-threshold.png',
 'interior/interior-left-counter.png','interior/interior-right-counter.png'
];
export async function makeEntranceSpace(host,closedUrl,onFailure,signal){
 const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'low-power'});
 renderer.outputColorSpace=T.SRGBColorSpace;
 const canvas=renderer.domElement;canvas.setAttribute('aria-hidden','true');canvas.dataset.entranceCanvas='v2';
 const scene=new T.Scene();scene.background=new T.Color('#ac8765');
 const camera=new T.PerspectiveCamera(T.MathUtils.radToDeg(2*Math.atan(H*scale/(2*distance))),W/H,.045,35);
 const loader=new T.TextureLoader(),textures=new Set(),geometry=new Set(),materials=new Set();
 const hinge=new T.Group();hinge.position.set(right,0,0);scene.add(hinge);
 let dead=false,contextLost=false,obs,hidden=document.hidden;
 function render(){if(!dead&&!hidden&&!contextLost)renderer.render(scene,camera);}
 function dispose(){
  if(dead)return;dead=true;obs?.disconnect();canvas.removeEventListener('webglcontextlost',lost);
  document.removeEventListener('visibilitychange',visibility);signal.removeEventListener('abort',dispose);
  canvas.remove();geometry.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());
  renderer.dispose();if(!contextLost)renderer.forceContextLoss();
 }
 function lost(event){event.preventDefault();contextLost=true;onFailure();}
 function visibility(){hidden=document.hidden;render();}
 canvas.addEventListener('webglcontextlost',lost);
 document.addEventListener('visibilitychange',visibility);
 signal.addEventListener('abort',dispose,{once:true});
 async function load(url){
  const t=await loader.loadAsync(url);
  if(dead||signal.aborted){t.dispose();throw new Error('Disposed');}
  t.colorSpace=T.SRGBColorSpace;textures.add(t);return t;
 }
 function slice(t,x0,y0,x1,y1,w=W,h=H){
  const n=t.clone();n.repeat.set((x1-x0)/w,(y1-y0)/h);n.offset.set(x0/w,1-y1/h);
  n.needsUpdate=true;textures.add(n);return n;
 }
 function trim(t){
  const im=t.image,c=document.createElement('canvas');c.width=im.width;c.height=im.height;
  const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0);
  const a=ctx.getImageData(0,0,im.width,im.height).data;
  let x0=im.width,x1=0,y0=im.height,y1=0;
  for(let y=0;y<im.height;y++)for(let x=0;x<im.width;x++)if(a[4*(y*im.width+x)+3]>150){
   x0=Math.min(x0,x);x1=Math.max(x1,x+1);y0=Math.min(y0,y);y1=Math.max(y1,y+1);
  }
  if(x1<=x0||y1<=y0)throw new Error('Empty alpha texture');
  return slice(t,x0,y0,x1,y1,im.width,im.height);
 }
 function mat(map,alphaTest=0){
  const m=new T.MeshBasicMaterial({map,alphaTest});materials.add(m);return m;
 }
 function mesh(g,m,x,y,z,parent=scene){
  geometry.add(g);const p=new T.Mesh(g,m);p.position.set(x,y,z);parent.add(p);return p;
 }
 const plane=(w,h,m,x,y,z,parent)=>mesh(new T.PlaneGeometry(w,h),m,x,y,z,parent);
 const smooth=t=>t*t*(3-2*t),mix=(a,b,t)=>a+(b-a)*t;
 function tick(value,zoom=3.45,focusX=72.5,focusY=55){
  camera.clearViewOffset();
  const p=Math.max(0,Math.min(1,value)),angle=1.75*smooth(Math.min(1,p/.32));
  hinge.rotation.y=-angle;
  const a=Math.max(0,(p-.34)/.66),travel=smooth(a),lateral=smooth(Math.min(1,a/.75));
  // Match the shared indoor still at rest; tuning only affects the approach.
  const tuning=Math.sin(Math.PI*travel);
  const endZ=-1.17-tuning*Math.max(-.2,Math.min(.2,(zoom-3.45)*.1));
  const shift=Math.max(-.22,Math.min(.22,(focusX-72.5)*.006));
  camera.position.set(mix(0,center,lateral),eye,mix(distance,endZ,travel));
  const pitch=Math.max(-.22,Math.min(.22,(focusY-55)*.006));
  camera.fov=mix(T.MathUtils.radToDeg(2*Math.atan(H*scale/(2*distance))),68,travel);
  camera.updateProjectionMatrix();
  camera.lookAt(camera.position.x+(-.32+shift*tuning)*travel,eye+(-.13-pitch*tuning)*travel,camera.position.z-4);
  canvas.dataset.doorAngle=(angle*180/Math.PI).toFixed(2);
  canvas.dataset.cameraZ=camera.position.z.toFixed(3);render();
 }
 function tickBrew(progress){
  // Leave the entrance viewpoint through the aisle between the two counters.
  hinge.rotation.y=-1.75;
  camera.fov=68;
  camera.position.set(mix(center,.85,progress),eye,mix(-1.17,-1.82,progress));
  camera.lookAt(camera.position.x+mix(-.32,1.58,progress),
   eye+mix(-.13,-.62,progress),camera.position.z-4);
  // At the exact start, reproduce the shelf still's crop without moving the camera.
  const crop=1/mix(1.45,1,progress);
  camera.setViewOffset(W,H,W*(1-crop)*.50,H*(1-crop)*.42,W*crop,H*crop);
  canvas.dataset.brewProgress=progress.toFixed(4);
  canvas.dataset.cameraX=camera.position.x.toFixed(3);
  canvas.dataset.cameraZ=camera.position.z.toFixed(3);
  render();
 }
 try{
  const [facade,front,back,edge,rear,floor,ceiling,lw,rw,street,lf,ls,lt,rf,rs,rt,threshold,la,equipmentArt]=
   await Promise.all([closedUrl,...files.map(link)].map(load));
  if(signal.aborted||dead)throw new Error('Disposed');
  // Four fixed crops of the approved illustration leave the measured doorway empty.
  for(const [a,b,c,d] of [[0,0,W,521],[0,521,553,1396],[825,521,W,1396],[553,1261,825,1396]])
   plane((c-a)*scale,(d-b)*scale,mat(slice(facade,a,b,c,d)),px((a+c)/2),py((b+d)/2),0);
  for(const [a,b,c,d] of [[552,521,560,1261],[818,521,826,1261],[553,520,825,528]])
   plane((c-a)*scale,(d-b)*scale,mat(slice(facade,a,b,c,d)),px((a+c)/2),py((b+d)/2),.031);
  plane(width,top,mat(trim(front),.36),-width/2,top/2,depth/2,hinge);
  plane(width,top,mat(trim(back),.36),-width/2,top/2,-depth/2,hinge).rotation.y=Math.PI;
  const edgeMat=mat(edge);
  plane(depth,top,edgeMat,0,top/2,0,hinge).rotation.y=Math.PI/2;
  plane(depth,top,edgeMat,-width,top/2,0,hinge).rotation.y=-Math.PI/2;
  plane(width,depth,edgeMat,-width/2,top,0,hinge).rotation.x=-Math.PI/2;
  plane(width,depth,edgeMat,-width/2,0,0,hinge).rotation.x=Math.PI/2;
  const repeat=(t,x,y)=>{t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(x,y);return t;};
  const roomL=-1.48,roomR=2.34,roomW=roomR-roomL,roomX=(roomR+roomL)/2,roomH=2.78,len=6.5,mid=-len/2;
  plane(roomW,len,mat(repeat(floor,2,3)),roomX,-.008,mid).rotation.x=-Math.PI/2;
  plane(roomW,len,mat(repeat(ceiling,2,3)),roomX,roomH,mid).rotation.x=Math.PI/2;
  plane(len,roomH,mat(lw),roomL,roomH/2,mid).rotation.y=Math.PI/2;
  plane(len,roomH,mat(rw),roomR,roomH/2,mid).rotation.y=-Math.PI/2;
  plane(roomW,roomH,mat(rear),roomX,roomH/2,-len);
  plane(18,20,mat(repeat(street,7,8)),0,-.28,10).rotation.x=-Math.PI/2;
  plane(width+.08,.25,mat(trim(threshold),.36),center,-.07,.23);
  const skin=(f,s,t)=>[mat(s),mat(s),mat(t),mat(t),mat(f),mat(f)];
  mesh(new T.BoxGeometry(1.05,1.04,1.58),skin(lf,ls,lt),-.64,.52,-3.02);
  const counterTop=1.04;
  mesh(new T.BoxGeometry(1.05,counterTop,2.72),skin(rf,rs,rt),1.77,counterTop/2,-3.76);
  const leftArt=trim(la);
  leftArt.offset.y+=leftArt.repeat.y*.52;leftArt.repeat.y*=.48;
  plane(.95,.44,mat(leftArt,.36),-.64,1.255,-2.97);
  // Use the painted finishes from the reference on solid, depth-tested objects.
  const finish=(color,map,options)=>{
   const m=new T.MeshStandardMaterial({color,map,roughness:.84,...options});
   materials.add(m);return m;
  };
  const swatch=(x0,y0,x1,y1)=>{
   const {width:w,height:h}=equipmentArt.image;
   return slice(equipmentArt,x0*w/360,y0*h/640,x1*w/360,y1*h/640,w,h);
  };
  const enamel=finish('#eee0ca',swatch(177,88,214,106));
  const controls=finish('#e5c294',swatch(147,105,169,111));
  const steel=finish('#d1bfaa',swatch(154,171,164,188));
  const brass=finish('#dbb27b',swatch(169,85,176,104));
  const feet=finish('#554333',null);
  const beanArt=swatch(270,193,290,236);
  const beans=finish('#e6c5a4',beanArt);
  const glassTint=finish('#cfad83',null);
  const glass=finish('#d4a56f',null,{transparent:true,opacity:.56,depthWrite:false,roughness:.52});
  scene.add(new T.HemisphereLight('#fff3e4','#9a7859',2.05));
  const workLight=new T.DirectionalLight('#ffe6bd',1.6);
  workLight.position.set(-2,5,-.25);scene.add(workLight);

  const shadowArt=document.createElement('canvas');shadowArt.width=shadowArt.height=64;
  const ink=shadowArt.getContext('2d');
  const shadow=ink.createRadialGradient(32,32,6,32,32,31);
  shadow.addColorStop(0,'#301d129a');shadow.addColorStop(.54,'#301d1248');shadow.addColorStop(1,'#301d1200');
  ink.fillStyle=shadow;ink.fillRect(0,0,64,64);
  const shadowMap=new T.CanvasTexture(shadowArt);shadowMap.colorSpace=T.SRGBColorSpace;textures.add(shadowMap);
  const shadowMat=new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false});materials.add(shadowMat);
  function seat(x,z,angle,span,reach){
   const group=new T.Group();group.position.set(x,counterTop,z);group.rotation.y=angle;scene.add(group);
   plane(span,reach,shadowMat,0,.0015,0,group).rotation.x=-Math.PI/2;
   return group;
  }
  const box=(w,h,d,m,x,y,z,group)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,group);
  const round=(upper,lower,h,m,x,y,z,group)=>mesh(new T.CylinderGeometry(upper,lower,h,24),m,x,y,z,group);
  const profile=(points,m,group)=>mesh(new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),24),m,0,0,0,group);
  const machine=seat(1.76,-3.69,.12,.60,.47);
  for(const x of [-.174,.174])for(const z of [-.104,.104])round(.025,.028,.022,feet,x,.011,z,machine);
  box(.444,.038,.301,enamel,0,.04,.015,machine);
  box(.444,.254,.116,enamel,0,.182,-.076,machine);
  box(.042,.255,.232,enamel,-.202,.177,-.019,machine);
  box(.042,.255,.232,enamel,.202,.177,-.019,machine);
  box(.452,.086,.286,[enamel,enamel,steel,enamel,controls,enamel],0,.312,.011,machine);
  box(.456,.010,.289,brass,0,.355,.011,machine);
  box(.443,.005,.013,steel,0,.274,.159,machine);
  box(.348,.012,.182,steel,0,.062,.079,machine);
  for(const x of [-.111,0,.111])box(.008,.004,.151,feet,x,.07,.08,machine);
  for(const x of [-.103,.103]){
   round(.052,.039,.024,brass,x,.256,.118,machine);
   round(.011,.011,.110,feet,x,.244,.177,machine).rotation.x=Math.PI/2;
  }
  for(const x of [-.14,-.094,-.048])round(.008,.008,.008,brass,x,.317,.155,machine).rotation.x=Math.PI/2;
  round(.022,.022,.005,steel,.134,.317,.154,machine).rotation.x=Math.PI/2;
  round(.015,.015,.004,enamel,.134,.317,.157,machine).rotation.x=Math.PI/2;
  round(.007,.005,.126,steel,.166,.19,.118,machine).rotation.z=-.18;

  const grinder=seat(1.42,-3.98,0,.27,.25);
  round(.088,.101,.027,feet,0,.0135,0,grinder);
  round(.083,.087,.185,enamel,0,.117,0,grinder);
  round(.074,.039,.103,beans,0,.258,0,grinder);
  profile([[.046,.206],[.05,.225],[.075,.302],[.085,.347]],glass,grinder);
  profile([[.078,.326],[.086,.342],[.085,.349]],glassTint,grinder);
  round(.09,.085,.017,brass,0,.354,0,grinder);
  round(.031,.033,.013,feet,0,.369,0,grinder);

  for(const [x,z,r,h] of [[1.64,-3.29,.057,.168],[1.72,-3.07,.049,.134],[1.86,-3.21,.048,.146]]){
   const jar=seat(x,z,0,r*3.1,r*3.1);
   profile([[r*.82,0],[r*.96,.004],[r,.014],[r,.024]],glassTint,jar);
   round(r*.88,r*.9,h*.62,beans,0,.014+h*.31,0,jar);
   profile([[r,.014],[r,h*.76],[r*.91,h*.83],[r*.73,h*.91],[r*.73,h]],glass,jar);
   profile([[r*.85,h*.85],[r*.75,h*.92],[r*.75,h]],glassTint,jar);
   profile([[0,h],[r*.82,h],[r*.85,h+.01],[r*.78,h+.017],[0,h+.017]],brass,jar);
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));host.appendChild(canvas);
  const resize=()=>{if(dead)return;const w=host.clientWidth,h=host.clientHeight;
   if(!w||!h)return;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);render();};
  obs=new ResizeObserver(resize);obs.observe(host);resize();tick(0);
  return {tick,tickBrew,dispose};
 }catch(error){dispose();throw error;}
}
