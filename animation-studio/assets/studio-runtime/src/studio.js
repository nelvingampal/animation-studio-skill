import * as THREE from 'three';

const params = new URLSearchParams(location.search);
const renderMode = params.has('render');
if (renderMode) document.body.classList.add('render');
const stage = document.querySelector('#stage');
const caption = document.querySelector('#caption');
let width = Number(params.get('w') || 432), height = Number(params.get('h') || 768);
const plan = await fetch(params.get('plan') || '/projects/demo/scene.json').then(r => {
  if (!r.ok) throw new Error('Cannot load scene plan');
  return r.json();
});
const actions = ['idle','wave','walk','point','celebrate'];
const expressions = ['happy','neutral','surprised'];
const cameras = ['medium','wide','close','orbit'];
const lightPresets = ['day','golden'];
function validatePlan(p) {
  const issues = [];
  if (!Number.isFinite(p.duration) || p.duration <= 0 || p.duration > 300) issues.push('Duration must be within 0–300 seconds.');
  if (!Number.isInteger(p.fps) || p.fps < 1 || p.fps > 60) issues.push('FPS must be an integer within 1–60.');
  if (p.world !== 'courtyard') issues.push(`Unknown world: ${p.world}`);
  if (p.character?.id !== 'pip') issues.push(`Unknown character: ${p.character?.id}`);
  if (!lightPresets.includes(p.lighting)) issues.push(`Unknown light: ${p.lighting}`);
  if (!['silent','voiceover'].includes(p.audioMode)) issues.push('Unknown audio mode.');
  if (typeof p.captions !== 'boolean') issues.push('Captions must be true or false.');
  let end = 0;
  if (!Array.isArray(p.shots) || !p.shots.length) issues.push('At least one shot is required.');
  const names = new Set();
  for (const s of Array.isArray(p.shots) ? p.shots : []) {
    if (!s.name || names.has(s.name)) issues.push('Shot names must be nonempty and unique.');
    names.add(s.name);
    if (s.start !== end || !Number.isFinite(s.end) || s.end <= s.start) issues.push(`Shot timeline has a gap, overlap or invalid time: ${s.name}`);
    if (!actions.includes(s.action)) issues.push(`Unknown action: ${s.action}`);
    if (!expressions.includes(s.expression)) issues.push(`Unknown expression: ${s.expression}`);
    if (!cameras.includes(s.camera)) issues.push(`Unknown camera: ${s.camera}`);
    if (!Number.isFinite(s.actorX)) issues.push(`Invalid actor position: ${s.name}`);
    if (!Number.isFinite(s.plantGrowth) || s.plantGrowth < 0 || s.plantGrowth > 1) issues.push(`Invalid growth: ${s.name}`);
    if (s.cameraDistance !== undefined && (!Number.isFinite(s.cameraDistance) || s.cameraDistance < 1)) issues.push(`Invalid camera distance: ${s.name}`);
    if (p.captions && !s.caption) issues.push(`Missing caption: ${s.name}`);
    end = s.end;
  }
  if (end !== p.duration) issues.push('Last shot must end at the planned duration.');
  return issues;
}
const validation = validatePlan(plan);
if (validation.length) throw new Error(validation.join('\n'));

const scene = new THREE.Scene();
scene.background = new THREE.Color('#bbd9db');
const camera = new THREE.PerspectiveCamera(38, width / height, .1, 80);
const renderer = new THREE.WebGLRenderer({antialias:true, preserveDrawingBuffer:true});
renderer.setPixelRatio(1);
renderer.setSize(width, height);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setClearColor('#bbd9db');
stage.prepend(renderer.domElement);
function resize(w, h) {
  width = w; height = h;
  stage.style.width = w + 'px'; stage.style.height = h + 'px';
  stage.style.maxWidth = renderMode ? 'none' : '100%';
  renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
  caption.style.fontSize = Math.max(16, width * .055) + 'px';
}
resize(width, height);
scene.add(new THREE.HemisphereLight('#e7f5ff', '#b9a17b', 2.1));
const sun = new THREE.DirectionalLight('#fff2d3', 3.1);
sun.position.set(-3, 7, 6); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, {left:-6,right:6,top:6,bottom:-6,near:.5,far:25});
sun.shadow.normalBias = .035;
scene.add(sun);
const ink = new THREE.MeshBasicMaterial({color:'#26302c',side:THREE.BackSide});
const matCache = new Map();
function material(color) {
  if (!matCache.has(color)) matCache.set(color,new THREE.MeshToonMaterial({color}));
  return matCache.get(color);
}
function mesh(geometry, color, parent, x=0,y=0,z=0, outline=true) {
  const obj = new THREE.Mesh(geometry, material(color));
  obj.position.set(x,y,z); obj.castShadow=true; obj.receiveShadow=true;
  if (outline) { const edge=new THREE.Mesh(geometry,ink);edge.scale.setScalar(1.035);obj.add(edge); }
  parent.add(obj); return obj;
}
function box(parent,x,y,z,w,h,d,color) {return mesh(new THREE.BoxGeometry(w,h,d),color,parent,x,y,z);}
function sphere(parent,x,y,z,r,color) {return mesh(new THREE.SphereGeometry(r,24,16),color,parent,x,y,z);}
function cylinder(parent,x,y,z,top,bottom,h,color) {return mesh(new THREE.CylinderGeometry(top,bottom,h,20),color,parent,x,y,z);}

const world = new THREE.Group(); scene.add(world);
box(world,0,-.12,0,12,.2,12,'#c8c2a4');
for (let i=-4;i<=4;i++) {
  const vertical=mesh(new THREE.BoxGeometry(.012,.008,6),'#aaa88f',world,i*.65,-.008,1,false);
  const horizontal=mesh(new THREE.BoxGeometry(6,.008,.012),'#aaa88f',world,0,-.008,i*.65,false);
  for(const line of [vertical,horizontal]) {line.castShadow=false;line.receiveShadow=false;}
}
box(world,0,1.4,-3.5,7,2.8,.3,'#f0dba8');
box(world,0,.2,-3.3,7,.4,.25,'#679c8f');
const roof = box(world,0,2.95,-3.35,7.5,.18,2.1,'#b46049'); roof.rotation.x=.12;
box(world,-1.6,1.1,-3.29,1.05,2.2,.12,'#5f8279');
sphere(world,-1.24,1.08,-3.18,.06,'#e5b957');
box(world,1.1,1.65,-3.28,1.7,1.1,.1,'#608a92');
box(world,1.1,1.65,-3.18,.07,1.15,.08,'#f8ebc6');
box(world,1.1,1.65,-3.18,1.75,.07,.08,'#f8ebc6');
const bench = new THREE.Group(); world.add(bench); bench.position.set(1.8,0,-1.85);
box(bench,0,.5,0,1.5,.13,.5,'#af704c');
for(const x of [-.6,.6]) box(bench,x,.23,0,.12,.5,.38,'#725846');
box(bench,0,.85,-.23,1.5,.55,.1,'#c58b59');
for (const x of [-3.5,3.5]) {
  cylinder(world,x,.7,-2,.12,.16,1.4,'#8d6846');
  for(let j=0;j<3;j++) sphere(world,x+(j-1)*.3,1.8+j*.2,-2,.7,'#7a9a57');
}
const desk = new THREE.Group(); scene.add(desk); desk.position.set(-1.3,0,.1); desk.visible=false;
box(desk,0,.85,0,1.25,.12,.7,'#ce9b5e');
for(const x of [-.5,.5]) for(const z of [-.25,.25]) box(desk,x,.4,z,.08,.8,.08,'#6d756b');
box(desk,0,1.2,-.15,.65,.42,.05,'#334644');
box(desk,0,1.2,-.115,.57,.34,.02,'#92c6ba');

const actor = new THREE.Group(); scene.add(actor);
const torso = mesh(new THREE.CapsuleGeometry(.25,.42,6,16),plan.character.shirt,actor,0,1.12,0);
const head = new THREE.Group(); head.position.set(0,1.94,0); actor.add(head);
sphere(head,0,0,0,.46,'#f3c479');
const hair = sphere(head,0,.24,-.06,.405,'#293d3a'); hair.scale.set(1,.64,1);
for (const x of [-.46,.46]) sphere(head,x,-.01,0,.085,'#edb66c');
const faceCanvas=document.createElement('canvas');faceCanvas.width=256;faceCanvas.height=256;
const faceTexture=new THREE.CanvasTexture(faceCanvas);faceTexture.colorSpace=THREE.SRGBColorSpace;
const face=new THREE.Mesh(new THREE.PlaneGeometry(.72,.72),new THREE.MeshBasicMaterial({map:faceTexture,transparent:true,depthWrite:false}));
face.position.set(0,-.01,.475);head.add(face);
function drawFace(expression,t) {
  const c=faceCanvas.getContext('2d');c.clearRect(0,0,256,256);c.globalAlpha=1;c.strokeStyle='#283733';c.fillStyle='#283733';c.lineWidth=8;c.lineCap='round';
  const blink = Math.sin(t*2.5)> .996;
  for(const x of [83,173]) {
    c.beginPath();
    if(blink) {c.moveTo(x-9,107);c.lineTo(x+9,107);c.stroke();}
    else {c.ellipse(x,106,7,expression==='surprised'?14:10,0,0,Math.PI*2);c.fill();}
    c.beginPath();c.moveTo(x-12,80);c.quadraticCurveTo(x,expression==='surprised'?63:73,x+12,78);c.stroke();
  }
  c.beginPath();
  if(expression==='surprised') {c.ellipse(128,157,13,18,0,0,Math.PI*2);c.stroke();}
  else {c.moveTo(105,149);c.quadraticCurveTo(128,expression==='happy'?180:155,151,149);c.stroke();}
  c.fillStyle='#d68764';c.globalAlpha=.32;
  for(const x of [61,195]) {c.beginPath();c.ellipse(x,143,15,8,0,0,Math.PI*2);c.fill();}
  faceTexture.needsUpdate=true;
}
const arms=[], legs=[];
for(const side of [-1,1]) {
  const arm=new THREE.Group();arm.position.set(side*.29,1.4,0);actor.add(arm);
  cylinder(arm,0,-.22,0,.055,.05,.44,plan.character.shirt);
  cylinder(arm,0,-.48,0,.045,.045,.2,'#f3c479');
  sphere(arm,0,-.61,0,.075,'#f3c479');arms.push(arm);
  const leg=new THREE.Group();leg.position.set(side*.13,.8,0);actor.add(leg);
  cylinder(leg,0,-.34,0,.075,.065,.67,plan.character.trousers);
  box(leg,0,-.72,.055,.17,.13,.27,'#334642');legs.push(leg);
}
const plant = new THREE.Group(); plant.position.set(.85,0,.05);scene.add(plant);
cylinder(plant,0,.24,0,.26,.19,.46,'#c77b56');
cylinder(plant,0,.45,0,.275,.275,.1,'#d89164');
cylinder(plant,0,.49,0,.23,.23,.035,'#6b5c42');
const stalk=new THREE.Group();plant.add(stalk);stalk.position.y=.5;
cylinder(stalk,0,.5,0,.035,.045,1,'#5c8545');
for(let i=0;i<6;i++) {
  const side=i%2?1:-1;
  const leaf=sphere(stalk,side*.18,.2+i*.13,0,.2,i%2?'#7ba954':'#649249');
  leaf.scale.set(1.1,.42,.55);leaf.rotation.z=side*.4;
}
const flower=sphere(stalk,0,1.08,0,.12,'#edb84e');
for(let i=0;i<6;i++) sphere(stalk,Math.cos(i*Math.PI/3)*.16,1.08+Math.sin(i*Math.PI/3)*.16,0,.1,'#efcf73');
const coin=cylinder(scene,-.1,.08,.7,.18,.18,.06,'#e5b64d');

const registry = {pip:actor,courtyard:world,plant,coin,desk};
let frame=0,playing=!renderMode,override={},previewAsset=null,previousTime=performance.now();
const totalFrames=Math.round(plan.duration*plan.fps);
document.querySelector('#timeline').max=totalFrames-1;
function shotAt(t) {return plan.shots.find(s=>t>=s.start&&t<s.end) || plan.shots.at(-1);}
function applyLight(name) {
  sun.color.set(name==='golden'?'#ffe1ad':'#fff7e5');
  sun.position.set(name==='golden'?-4:-2,name==='golden'?5:8,6);
  scene.background.set(name==='golden'?'#c6d9d1':'#b7dfe9');
}
function renderFrame(f) {
  frame=Math.min(totalFrames-1,Math.max(0,Number(f)));
  const t=frame/plan.fps;
  const s={...shotAt(t),...override};
  const local=t-s.start;
  actor.position.set(s.actorX,Math.sin(t*3)*.012,0);
  actor.rotation.set(0,Math.sin(t*.8)*.035,0);
  head.rotation.z=Math.sin(t*2)*.025;
  arms[0].rotation.set(0,0,-.1);arms[1].rotation.set(0,0,.1);
  legs.forEach(l=>l.rotation.set(0,0,0));
  if(s.action==='wave') arms[1].rotation.z=2.35+Math.sin(t*8)*.24;
  if(s.action==='point') arms[1].rotation.z=1.45+Math.sin(t*3)*.04;
  if(s.action==='celebrate') {
    arms[0].rotation.z=-2.4;arms[1].rotation.z=2.4;
    actor.position.y+=Math.abs(Math.sin(t*5))*.09;
  }
  if(s.action==='walk') {
    legs.forEach((l,i)=>l.rotation.x=Math.sin(t*7+i*Math.PI)*.4);
    arms.forEach((a,i)=>a.rotation.x=Math.sin(t*7+i*Math.PI+Math.PI)*.3);
    actor.position.x+=Math.sin(local)*.25;
  }
  drawFace(s.expression,t);
  const growth=.18+.82*s.plantGrowth;
  stalk.scale.set(.8+.2*s.plantGrowth,growth,.8+.2*s.plantGrowth);
  stalk.rotation.z=Math.sin(t*2)*.035;
  coin.rotation.y=t*.5;
  for(const [id,obj] of Object.entries(registry)) obj.visible=previewAsset ? (id===previewAsset||id==='courtyard') : id!=='desk';
  applyLight(override.lighting||plan.lighting);
  const distances={close:4.9,medium:6.5,wide:8.2,orbit:8.2};
  let targetX=s.camera==='wide'?s.actorX+.45:s.actorX;
  let targetY=s.camera==='close'?1.55:1.25;
  let distance=s.cameraDistance||distances[s.camera];
  if(previewAsset && previewAsset!=='pip') {targetX=previewAsset==='plant'?.85:previewAsset==='desk'?-1.3:0;targetY=previewAsset==='coin'?.25:1;distance=previewAsset==='coin'?2.8:7.5;}
  const drift=Math.sin(t*.6)*.12;
  camera.position.set(targetX+drift+(s.camera==='orbit'?Math.sin(t*.4)*1.5:0),targetY+.4,distance);
  camera.lookAt(targetX,targetY,0);
  camera.updateMatrixWorld();scene.updateMatrixWorld(true);renderer.render(scene,camera);
  caption.replaceChildren();
  if(plan.captions && s.caption && !previewAsset) {const span=document.createElement('span');span.textContent=s.caption;caption.append(span);}
  document.querySelector('#shot').textContent=s.name;
  document.querySelector('#timeline').value=frame;
  document.querySelector('#time').textContent=t.toFixed(1)+'s';
  return {frame,shot:s.name};
}
function auditFrame(f) {
  renderFrame(f);
  const bounds=new THREE.Box3().setFromObject(actor);
  const points=[];
  for(const x of [bounds.min.x,bounds.max.x]) for(const y of [bounds.min.y,bounds.max.y]) for(const z of [bounds.min.z,bounds.max.z]) points.push(new THREE.Vector3(x,y,z).project(camera));
  const minX=Math.min(...points.map(p=>p.x)), maxX=Math.max(...points.map(p=>p.x));
  const minY=Math.min(...points.map(p=>p.y)), maxY=Math.max(...points.map(p=>p.y));
  const issues=[];
  if(points.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.z < -1||p.z>1)) issues.push('character-outside-depth');
  if(minX<-.94||maxX>.94||minY<-.94||maxY>.94) issues.push('character-cropped');
  return {frame:Math.round(frame),time:Number((frame/plan.fps).toFixed(3)),shot:shotAt(frame/plan.fps).name,issues,bounds:{minX,maxX,minY,maxY}};
}
function reset() {override={};previewAsset=null;document.querySelectorAll('button.active').forEach(b=>b.classList.remove('active'));renderFrame(frame);}
function buttons(container,values,fn) {
  for(const value of values) {
    const b=document.createElement('button');b.textContent=value;
    b.onclick=()=>{for(const c of container.children)c.classList.remove('active');b.classList.add('active');fn(value);renderFrame(frame);};
    container.append(b);
  }
}
buttons(document.querySelector('#assets'),Object.keys(registry),v=>previewAsset=v);
buttons(document.querySelector('#actions'),actions,v=>{previewAsset=null;override.action=v;});
buttons(document.querySelector('#expressions'),expressions,v=>override.expression=v);
buttons(document.querySelector('#cameras'),cameras,v=>override.camera=v);
buttons(document.querySelector('#lights'),lightPresets,v=>override.lighting=v);
document.querySelector('#story').onclick=reset;
document.querySelector('#vertical').onclick=()=>resize(432,768);
document.querySelector('#horizontal').onclick=()=>resize(768,432);
document.querySelector('#play').onclick=()=>{playing=!playing;document.querySelector('#play').textContent=playing?'Pause':'Play';};
document.querySelector('#timeline').oninput=e=>{playing=false;renderFrame(e.target.value);document.querySelector('#play').textContent='Play';};
document.querySelector('#audit').onclick=()=>{
  const current=frame;reset();const results=[];
  for(let f=0;f<totalFrames;f+=Math.max(1,Math.floor(plan.fps/4))) results.push(auditFrame(f));
  results.push(auditFrame(totalFrames-1));
  const failed=results.filter(r=>r.issues.length);
  document.querySelector('#status').textContent=`${failed.length?'NEEDS FIX':'PASS'} · scene checks\n${results.length} sampled frames\n${Object.keys(registry).length} registered assets\n${failed.slice(0,5).map(r=>r.time+'s: '+r.issues.join(', ')).join('\n')}\nOcclusion and style need AI review.`;
  renderFrame(current);
};
function pausePreview(){playing=false;document.querySelector('#play').textContent='Play';}
window.studio={pause:pausePreview,plan,renderFrame,auditFrame,validatePlan,assets:Object.keys(registry),totalFrames,resize};
renderFrame(0);window.ready=true;
document.querySelector('#status').textContent=`Ready · ${Object.keys(registry).length} assets\n${plan.shots.length} shots · ${plan.duration}s\nAudio: ${plan.audioMode}\nCaptions: ${plan.captions?'on':'off'}`;
function tick(now) {
  if(playing) renderFrame((frame+(now-previousTime)/1000*plan.fps)%totalFrames);
  previousTime=now;requestAnimationFrame(tick);
}
if(!renderMode) requestAnimationFrame(tick);
