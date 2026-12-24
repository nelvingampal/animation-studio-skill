import * as THREE from 'three';
import {styles,directions,cameraPresets,cameraMoves,actions,expressions,worlds,propIds,hairStyles,outfits,mouthShapes,smooth,mix} from './catalog.js';
import {createActor,poseActor} from './actors.js';
import {resolvePose} from './acting.js';
import {createSequenceActor,poseSequenceActor} from './sequence-actor.js';
import {createProp,attachPropRack,showHeldProp,performTransfer} from './props.js';
import {buildWorld,contactShadow,colorWindows} from './worlds.js';
import {buildExtraWorld,animateWorld} from './worlds-extra.js';

const params=new URLSearchParams(location.search);
const renderMode=params.has('render');
if(renderMode)document.body.classList.add('render');
const plan=await fetch(params.get('plan')||'/projects/styles/illustrated-25d/scene.json').then(r=>{if(!r.ok)throw new Error('Cannot load scene');return r.json();});
// Apply temporary wardrobe edits before constructing the render rigs.
const costumes=window.frameElement?.dataset.costumes;
if(costumes&&params.has('render')){
  const edits=JSON.parse(costumes);
  for(const [i,actor] of plan.cast.entries()){
    if(actor.sequence)continue;
    const {shirt,hairStyle,outfit}=edits[i];
    Object.assign(actor,{shirt,hairStyle,outfit});
  }
}
const profile=styles[plan.style];
const allowedColor=c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c);
const finite=Number.isFinite;
const validRange=(n,a,b)=>finite(n)&&n>=a&&n<=b;
const sequenceFile=f=>typeof f==='string'&&/^projects\/[\w./-]+\.(png|webp|jpg)$/i.test(f)&&!f.split('/').includes('..');

function validateTimedCues(cues,duration,validate){
  let previous=0;
  if(!Array.isArray(cues))return false;
  for(const cue of cues){
    if(!cue||!finite(cue.start)||!finite(cue.end)||cue.start<previous||cue.end<=cue.start||cue.end>duration||!validate(cue))return false;
    previous=cue.end;
  }
  return true;
}
function validatePose(a,definition,duration,isSequence){
  if(!a||!actions.includes(a.action)||!expressions.includes(a.expression)||!finite(a.x)||!finite(a.z??0))return false;
  for(const key of ['travel','yaw','direction','seatHeight','look'])if(a[key]!==undefined&&!finite(a[key]))return false;
  if(a.direction!==undefined&&![-1,1].includes(a.direction))return false;
  if(a.look!==undefined&&!validRange(a.look,-1,1))return false;
  if(a.seatHeight!==undefined&&!validRange(a.seatHeight,.15,.85))return false;
  if(a.prop!==undefined&&a.prop!==null&&!propIds.includes(a.prop))return false;
  if(a.hand!==undefined&&!['left','right'].includes(a.hand))return false;
  if(a.mouth!==undefined&&!mouthShapes.includes(a.mouth))return false;
  if(isSequence&&(!definition.sequence?.[a.action]||a.prop||a.mouthCues||a.mouth))return false;
  if(a.mouthCues!==undefined&&!validateTimedCues(a.mouthCues,duration,c=>mouthShapes.includes(c.shape)))return false;
  if(a.beats!==undefined){
    if(!Array.isArray(a.beats))return false;
    let previous=-1, merged={...a,beats:undefined};
    for(const beat of a.beats){
      if(!beat||!finite(beat.at)||beat.at<=previous||beat.at<0||beat.at>=duration)return false;
      const {at,...patch}=beat;
      if(Object.keys(patch).some(key=>!['action','expression','x','z','travel','direction','yaw','look','seatHeight','prop','hand','mouth'].includes(key)))return false;
      merged={...merged,...patch};if(!validatePose(merged,definition,duration,isSequence))return false;previous=at;
    }
  }
  return true;
}
function validatePlan(p){
  const issues=[];
  const isSequence=styles[p.style]?.sequence;
  if(!styles[p.style])issues.push(`Unknown cartoon style: ${p.style}`);
  if(!finite(p.duration)||p.duration<=0||p.duration>300)issues.push('Duration must be within 0–300 seconds.');
  if(!Number.isInteger(p.fps)||p.fps<1||p.fps>60)issues.push('FPS must be an integer within 1–60.');
  if(!directions[p.lighting])issues.push(`Unknown lighting: ${p.lighting}`);
  if(!['silent','voiceover'].includes(p.audioMode))issues.push('Unknown audio mode.');
  if(typeof p.captions!=='boolean')issues.push('Captions must be boolean.');
  if(p.shadowQuality&&!['draft','standard','high'].includes(p.shadowQuality))issues.push('Unknown shadow quality.');
  if(p.subtitles!==undefined&&(!p.captions||!validateTimedCues(p.subtitles,p.duration,c=>typeof c.text==='string'&&c.text.trim())))issues.push('Invalid subtitle cues.');
  const ids=new Map();
  if(!Array.isArray(p.cast)||p.cast.length<1||p.cast.length>4)issues.push('Cast must contain 1–4 actors.');
  for(const c of Array.isArray(p.cast)?p.cast:[]){
    if(!c||typeof c.id!=='string'||!c.id||ids.has(c.id)){issues.push('Actor IDs must be unique.');continue;}
    ids.set(c.id,c);
    for(const key of ['skin','hair','shirt','trousers'])if(c[key]!==undefined&&!allowedColor(c[key]))issues.push(`Invalid ${key} color.`);
    if(c.scale!==undefined&&!validRange(c.scale,.65,1.3))issues.push('Actor scale must be 0.65–1.3.');
    if(c.hairStyle&&!hairStyles.includes(c.hairStyle))issues.push(`Unknown hairstyle: ${c.hairStyle}`);
    if(c.outfit&&!outfits.includes(c.outfit))issues.push(`Unknown outfit: ${c.outfit}`);
    if(c.accessories&&(!Array.isArray(c.accessories)||c.accessories.some(id=>!['glasses','backpack'].includes(id))))issues.push('Unknown accessory.');
    if(isSequence){
      if(!c.sequence?.idle)issues.push(`Sequence actor ${c.id} requires idle drawings.`);
      for(const [action,clip] of Object.entries(c.sequence||{}))if(!actions.includes(action)||!Array.isArray(clip?.frames)||!clip.frames.length||!validRange(clip.fps,1,60)||clip.frames.some(f=>!sequenceFile(f)))issues.push(`Invalid frame sequence: ${c.id}/${action}`);
    }
  }
  let end=0;const names=new Set();
  if(!Array.isArray(p.shots)||!p.shots.length)issues.push('At least one shot is required.');
  for(const s of Array.isArray(p.shots)?p.shots:[]){
    if(!s.name||names.has(s.name))issues.push('Shot names must be unique.');names.add(s.name);
    if(!finite(s.start)||s.start!==end||!finite(s.end)||s.end<=s.start)issues.push(`Invalid timeline in ${s.name}`);end=s.end;
    if(!worlds.includes(s.world))issues.push(`Unknown world: ${s.world}`);
    if(s.worldMotion&&(s.world!=='terminal'||s.worldMotion!=='vehicle-pass'))issues.push('Vehicle motion requires terminal set.');
    if(s.lighting&&!directions[s.lighting])issues.push(`Unknown lighting: ${s.lighting}`);
    if(!cameraPresets[s.camera])issues.push(`Unknown camera: ${s.camera}`);
    if(s.move&&!cameraMoves.includes(s.move))issues.push(`Unknown camera move: ${s.move}`);
    if(s.cameraDistance!==undefined&&(!finite(s.cameraDistance)||s.cameraDistance<1))issues.push(`Invalid camera distance: ${s.name}`);
    if(s.cameraTargetY!==undefined&&!validRange(s.cameraTargetY,.1,5))issues.push(`Invalid camera target height: ${s.name}`);
    if(s.cameraAngle!==undefined&&!validRange(s.cameraAngle,-1.25,1.25))issues.push(`Invalid camera angle: ${s.name}`);
    const positions=s.actors&&typeof s.actors==='object'?Object.entries(s.actors):[];
    if(!positions.length||!ids.has(s.focus)||!s.actors?.[s.focus])issues.push(`Shot focus must be a visible actor: ${s.name}`);
    for(const [id,a] of positions)if(!ids.has(id)||!validatePose(a,ids.get(id),s.end-s.start,isSequence))issues.push(`Invalid actor pose: ${id} in ${s.name}`);
    if(s.frameActors&&(!Array.isArray(s.frameActors)||!s.frameActors.length||s.frameActors.some(id=>!s.actors?.[id])))issues.push(`Invalid frameActors: ${s.name}`);
    if(s.transfer){const q=s.transfer;if(isSequence||!s.actors?.[q.from]||!s.actors?.[q.to]||q.from===q.to||!propIds.includes(q.prop)||!validRange(q.at,.2,.8))issues.push(`Invalid transfer: ${s.name}`);}
    if(s.camera==='insert'&&(isSequence||(!s.transfer&&!s.actors?.[s.focus]?.prop&&s.actors?.[s.focus]?.action!=='offer')))issues.push(`Insert requires a visible carried prop: ${s.name}`);
    if(p.captions&&!p.subtitles&&typeof s.caption!=='string')issues.push(`Missing caption: ${s.name}`);
    if(s.captionPosition&&!['top','middle','bottom'].includes(s.captionPosition))issues.push(`Unknown caption position: ${s.name}`);
    if(s.captionStyle&&!['outline','card'].includes(s.captionStyle))issues.push(`Unknown caption style: ${s.name}`);
  }
  if(end!==p.duration)issues.push('Final shot must end at the planned duration.');
  return issues;
}
const errors=validatePlan(plan);
if(errors.length)throw new Error(errors.join('\n'));
const scene=new THREE.Scene();
const stage=document.querySelector('#stage'),caption=document.querySelector('#caption');
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(1);renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.shadowMap.enabled=profile.family!=='flat';renderer.shadowMap.type=THREE.PCFSoftShadowMap;
stage.prepend(renderer.domElement);
const flat=profile.family==='flat';
let width=Number(params.get('w')||360),height=Number(params.get('h')||640);
const camera=flat?new THREE.OrthographicCamera(-2,2,3,-3,.1,80):new THREE.PerspectiveCamera(38,width/height,.1,80);
const sky=new THREE.HemisphereLight('#d7ecf2','#876c5d',1.3);scene.add(sky);
const key=new THREE.DirectionalLight('#ffe8bc',2);key.castShadow=true;
const shadowSize={draft:512,standard:1024,high:2048}[plan.shadowQuality||'standard'];
key.shadow.mapSize.set(shadowSize,shadowSize);
Object.assign(key.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:.2,far:32});
key.shadow.normalBias=.018;key.shadow.bias=-.0002;key.shadow.radius=2;scene.add(key,key.target);
const rim=new THREE.DirectionalLight('#b4c9fa',.4);rim.position.set(3,4,-4);scene.add(rim);
const sets=new Map();
function getSet(name){
  if(!sets.has(name))sets.set(name,['street','room','court'].includes(name)?buildWorld(scene,profile,name):buildExtraWorld(scene,profile,name));
  const active=sets.get(name);
  for(const [id,set] of sets)set.root.visible=id===name;
  return active;
}
const cast={};
for(const c of plan.cast){cast[c.id]=profile.sequence?await createSequenceActor(scene,c):createActor(scene,profile,c);if(!profile.sequence)attachPropRack(cast[c.id],profile);}
const shadows=Object.fromEntries(plan.cast.map(c=>[c.id,contactShadow(scene)]));
const transferProps=new Map();
function worldProp(id){if(!transferProps.has(id))transferProps.set(id,createProp(scene,profile,id));return transferProps.get(id);}
const assets=[...Object.keys(cast),...worlds,...(profile.sequence?[]:['paper-prop',...propIds.filter(p=>p!=='paper').map(p=>`prop:${p}`)])];
let distance=7.5,frame=0,playing=!renderMode,previousTime=performance.now(),override={},preview=null,activeDetail=null,transferState=null;
const totalFrames=Math.round(plan.duration*plan.fps);document.querySelector('#timeline').max=totalFrames-1;
function projection(){if(flat){const h=distance*Math.tan(THREE.MathUtils.degToRad(19));Object.assign(camera,{top:h,bottom:-h,left:-h*width/height,right:h*width/height});}else camera.aspect=width/height;camera.updateProjectionMatrix();}
function resize(w,h){width=w;height=h;stage.style.width=w+'px';stage.style.height=h+'px';stage.style.maxWidth=renderMode?'none':'100%';renderer.setSize(w,h);caption.style.fontSize=Math.max(14,w*.054)+'px';projection();}
resize(width,height);
function applyLight(name,set){const p=directions[name];scene.background=new THREE.Color(p.sky);sky.color.set(p.fill);sky.groundColor.set(p.ground);sky.intensity=p.ambient;key.color.set(p.key);key.intensity=p.strength;key.position.set(...p.position);rim.intensity=name==='night'?.8:.36;rim.color.set(name==='night'?'#e6ba7d':'#afc5ef');colorWindows(set.windows,name==='night');}
const shotAt=t=>plan.shots.find(s=>t>=s.start&&t<s.end)||plan.shots.at(-1);
function selectShot(f){const t=f/plan.fps,original=shotAt(t),s={...original,...override};const phase=THREE.MathUtils.clamp((t-s.start)/(s.end-s.start),0,1);return {t,s,u:smooth(phase),phase,local:t-s.start};}
function currentCaption(t,s){return plan.subtitles?plan.subtitles.find(c=>t>=c.start&&t<c.end)?.text||'':s.caption||'';}
function renderFrame(f){
  frame=Math.min(totalFrames-1,Math.max(0,Number(f)));
  const {t,s,u,phase,local}=selectShot(frame);
  const world=preview&&worlds.includes(preview)?preview:s.world;
  const set=getSet(world);animateWorld(set,s.worldMotion,u);applyLight(s.lighting||plan.lighting,set);
  const isPropPreview=preview==='paper-prop'||preview?.startsWith('prop:');
  for(const p of transferProps.values())p.visible=false;
  activeDetail=null;transferState=null;
  for(const [id,a] of Object.entries(cast)){
    const pose=s.actors[id];
    const visible=preview?preview===id||isPropPreview&&id===s.focus:!!pose;
    a.root.visible=visible;shadows[id].visible=visible;if(!visible)continue;
    const current={...(pose||{x:0,z:0,action:'idle',expression:'neutral'})};
    if(id===s.focus){if(override.action)current.action=override.action;if(override.expression)current.expression=override.expression;}
    if(isPropPreview){current.action='hold';current.prop=preview==='paper-prop'?'paper':preview.slice(5);}
    const resolved=resolvePose(current,local,s.end-s.start);
    // The viewpoint is shared but action time remains local to this actor's selected beat.
    if(profile.sequence)poseSequenceActor(a,resolved.pose,resolved.local,resolved.phase);
    else{poseActor(a,resolved.pose,t,resolved.local,resolved.phase,Math.floor(frame));showHeldProp(a,resolved.pose);}
    shadows[id].position.set(a.root.position.x,.037,a.root.position.z);shadows[id].scale.setScalar(a.scale);
    if(id===s.focus&&!profile.sequence)activeDetail=resolved.pose.prop?a.props[resolved.pose.prop]:a.envelope;
  }
  const focus=cast[preview&&cast[preview]?preview:s.focus];
  const preset=cameraPresets[s.camera];
  const members=(s.frameActors?.length?s.frameActors:[focus.id]).map(id=>cast[id]);
  const move=s.move||(s.camera==='orbit'?'orbit':'static');
  const target=new THREE.Vector3();
  for(const a of members){if(move==='follow')target.add(a.root.position);else{const p=s.actors[a.id];target.add(new THREE.Vector3(p?.x??a.root.position.x,0,p?.z??a.root.position.z));}}
  target.divideScalar(members.length);
  target.y=s.cameraTargetY??preset.y*members.reduce((sum,a)=>sum+a.scale,0)/members.length;
  distance=s.cameraDistance||preset.distance;let angle=s.cameraAngle??preset.angle,rise=preset.height;
  if(move==='push')distance*=mix(1.09,.94,u);if(move==='pull')distance*=mix(.96,1.12,u);
  if(!flat){if(move==='slide-left')angle+=mix(.15,-.16,u);if(move==='slide-right')angle+=mix(-.16,.15,u);if(move==='orbit')angle+=mix(-.28,.30,u);}
  else{angle=0;rise=0;if(move==='slide-left')target.x+=mix(.2,-.2,u);if(move==='slide-right')target.x+=mix(-.2,.2,u);}
  if(preview){target.set(focus.root.position.x,1.2*focus.scale,focus.root.position.z);distance=7;angle=0;rise=0;}
  if(profile.family==='puppet')angle=THREE.MathUtils.clamp(angle,-.36,.36);
  if(profile.family==='puppet')for(const a of Object.values(cast))a.root.rotation.y=angle*.55;
  if(s.transfer&&!preview){const q=s.transfer;activeDetail=worldProp(q.prop);transferState=performTransfer(activeDetail,cast[q.from],cast[q.to],phase,q.at);}
  if(s.camera==='insert'&&activeDetail){activeDetail.updateWorldMatrix(true,false);activeDetail.getWorldPosition(target);}
  projection();camera.position.set(target.x+Math.sin(angle)*distance,target.y+rise,target.z+Math.cos(angle)*distance);camera.lookAt(target);camera.updateMatrixWorld();scene.updateMatrixWorld(true);renderer.render(scene,camera);
  caption.replaceChildren();caption.className='modern-caption '+(s.captionStyle||'outline')+' '+(s.captionPosition||'bottom');
  const text=currentCaption(t,s);if(plan.captions&&text&&!preview){const sp=document.createElement('span');sp.textContent=text;caption.append(sp);}
  document.querySelector('#shot').textContent=s.name;document.querySelector('#timeline').value=frame;document.querySelector('#time').textContent=t.toFixed(1)+'s';
  return {frame,shot:s.name,style:plan.style,transfer:transferState};
}
function geometryBounds(object,explicit=false){
  const bounds=new THREE.Box3();
  function visit(o){
    if(!o.visible&&!explicit)return;
    if(o.isMesh&&o.geometry&&(explicit||o.material.visible!==false)){
      if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
      if(o.geometry.boundingBox)bounds.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
    }
    for(const child of o.children)visit(child);
  }
  if(object)visit(object);return bounds;
}
function auditFrame(f){
  renderFrame(f);const {s}=selectShot(frame),preset=cameraPresets[s.camera];const actor=cast[s.focus];
  const targets=preset.framing==='detail'?[activeDetail]:preset.framing==='face'?[actor.faceMesh]:preset.framing==='portrait'?[actor.head]:(s.frameActors||[s.focus]).map(id=>cast[id].root);
  const points=[];
  for(const a of targets){const b=geometryBounds(a,preset.framing==='face'||preset.framing==='portrait');if(b.isEmpty())continue;for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])points.push(new THREE.Vector3(x,y,z).project(camera));}
  const bounds={minX:Math.min(...points.map(p=>p.x)),maxX:Math.max(...points.map(p=>p.x)),minY:Math.min(...points.map(p=>p.y)),maxY:Math.max(...points.map(p=>p.y))};
  const issues=[];
  if(!points.length||points.some(p=>!finite(p.x)||!finite(p.y)||p.z< -1||p.z>1))issues.push('character-outside-depth');
  if(bounds.minX<-.94||bounds.maxX>.94||bounds.minY<-.94||bounds.maxY>.94)issues.push('character-cropped');
  if(transferState?.contact&&transferState.gap>.15)issues.push('transfer-out-of-reach');
  return {frame:Math.round(frame),time:frame/plan.fps,shot:s.name,framing:preset.framing,bounds,issues,transfer:transferState};
}
function reset(){override={};preview=null;document.querySelectorAll('button.active').forEach(b=>b.classList.remove('active'));renderFrame(frame);}
function buttons(id,values,fn){const container=document.querySelector('#'+id);if(!container)return;for(const value of values){const b=document.createElement('button');b.textContent=value;b.onclick=()=>{for(const c of container.children)c.classList.remove('active');b.classList.add('active');fn(value);renderFrame(frame);};container.append(b);}}
buttons('assets',assets,v=>preview=v);
buttons('actions',profile.sequence?Object.keys(plan.cast[0].sequence):actions,v=>{preview=null;override.action=v;});
buttons('expressions',profile.sequence?[]:expressions,v=>override.expression=v);
buttons('cameras',Object.keys(cameraPresets).filter(c=>!profile.sequence||c!=='insert'),v=>{override.camera=v;if(v==='insert')override.action='offer';});
buttons('lights',Object.keys(directions),v=>override.lighting=v);buttons('moves',cameraMoves,v=>override.move=v);
document.querySelector('#story').onclick=reset;document.querySelector('#vertical').onclick=()=>{resize(432,768);renderFrame(frame);};document.querySelector('#horizontal').onclick=()=>{resize(768,432);renderFrame(frame);};
document.querySelector('#play').onclick=()=>{playing=!playing;document.querySelector('#play').textContent=playing?'Pause':'Play';};
document.querySelector('#timeline').oninput=e=>{playing=false;renderFrame(e.target.value);document.querySelector('#play').textContent='Play';};
document.querySelector('#audit').onclick=()=>{const current=frame;reset();const results=[];for(let f=0;f<totalFrames;f+=Math.max(1,Math.floor(plan.fps/4)))results.push(auditFrame(f));results.push(auditFrame(totalFrames-1));const failed=results.filter(r=>r.issues.length);document.querySelector('#status').textContent=(failed.length?'NEEDS FIX':'PASS')+' · '+results.length+' frame samples\n'+failed.slice(0,5).map(r=>r.shot+': '+r.issues.join(', ')).join('\n');renderFrame(current);};
function inspectRig(id){
  const actor=cast[id];if(!actor)throw new Error(`Unknown actor: ${id}`);
  const pos=o=>o.getWorldPosition(new THREE.Vector3()).toArray();
  return {root:pos(actor.root),feet:actor.legs?.map(l=>pos(l.shoe))||[],grips:actor.arms?.map(a=>pos(a.grip))||[],spriteTexture:actor.sprite?.material.map?.uuid||null,visibleTransferProps:[...transferProps.values()].filter(p=>p.visible).length,caption:caption.textContent};
}
function pausePreview(){playing=false;document.querySelector('#play').textContent='Play';}
window.studio={pause:pausePreview,plan,renderFrame,auditFrame,validatePlan,assets,totalFrames,resize,inspectRig};renderFrame(0);window.ready=true;
document.querySelector('#status').textContent=profile.label+' · '+plan.shots.length+' shots · '+plan.duration+'s\nAudio: '+plan.audioMode+'\nCaptions: '+(plan.captions?'on':'off');
function tick(now){if(playing)renderFrame((frame+(now-previousTime)/1000*plan.fps)%totalFrames);previousTime=now;requestAnimationFrame(tick);}
if(!renderMode)requestAnimationFrame(tick);
