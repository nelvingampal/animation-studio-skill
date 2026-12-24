import * as THREE from 'three';
import { smooth } from './catalog.js';
import { plantWalk,reachHand } from './acting.js';

const ink='#29303d';
export function group(parent,x=0,y=0,z=0) {const g=new THREE.Group();g.position.set(x,y,z);parent.add(g);return g;}
function texture(w,h,draw) {const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;draw(canvas.getContext('2d'));const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;return map;}
export function paletteMaterial(profile,color,extra={}) {
  if(profile.material==='flat') return new THREE.MeshBasicMaterial({color,...extra});
  if(profile.material==='toon') return new THREE.MeshToonMaterial({color,...extra});
  return new THREE.MeshStandardMaterial({color,roughness:profile.material==='clay'?.99:profile.material==='matte'?.53:.78,flatShading:profile.material==='faceted',...extra});
}
export function solid(parent,profile,geometry,color,x=0,y=0,z=0,outline=false) {
  const obj=new THREE.Mesh(geometry,paletteMaterial(profile,color));obj.position.set(x,y,z);obj.castShadow=true;obj.receiveShadow=true;parent.add(obj);
  if(outline&&profile.material==='toon') {const edge=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({color:ink,side:THREE.BackSide}));edge.scale.setScalar(1.025);obj.add(edge);}
  return obj;
}
export function box(parent,profile,w,h,d,color,x=0,y=0,z=0,outline=false) {return solid(parent,profile,new THREE.BoxGeometry(w,h,d),color,x,y,z,outline);}
function plate(parent,profile,w,h,map,x=0,y=0,z=0,lit=true) {
  const C=lit&&profile.family!=='flat'?THREE.MeshLambertMaterial:THREE.MeshBasicMaterial;
  const material=new C({map,transparent:true,alphaTest:.32,side:THREE.DoubleSide});
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),material);m.position.set(x,y,z);m.castShadow=lit;m.receiveShadow=false;
  if(lit) m.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map,alphaTest:.32,side:THREE.DoubleSide});
  parent.add(m);return m;
}
function rounded(c,x,y,w,h,r,fill,line=ink) {c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();if(line){c.strokeStyle=line;c.lineWidth=9;c.stroke();}}
function oval(c,x,y,rx,ry,fill,line=ink) {c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=fill;c.fill();if(line){c.strokeStyle=line;c.lineWidth=8;c.stroke();}}
function faceArt(c,expression,blink,flat,skin,hair,frame,action,look,style,mouthShape) {
  c.clearRect(0,0,512,512);c.lineCap='round';c.lineJoin='round';
  if(flat) {
    if(style==='long') {rounded(c,72,115,368,355,110,hair);}
    if(style==='bun') {oval(c,256,74,75,62,hair);}
    oval(c,256,266,185,192,skin);oval(c,90,283,27,39,skin);oval(c,422,283,27,39,skin);
    c.beginPath();c.moveTo(74,240);c.bezierCurveTo(40,45,300,12,389,120);c.quadraticCurveTo(438,162,429,242);c.quadraticCurveTo(350,185,270,187);c.quadraticCurveTo(193,235,133,203);c.closePath();c.fillStyle=hair;c.fill();c.strokeStyle=ink;c.lineWidth=9;c.stroke();
    if(style==='side-part'){c.beginPath();c.moveTo(128,225);c.quadraticCurveTo(270,82,390,182);c.lineTo(410,231);c.quadraticCurveTo(310,214,270,175);c.closePath();c.fillStyle=hair;c.fill();c.stroke();}
    if(style==='cap'){rounded(c,78,83,354,124,63,hair);rounded(c,140,192,325,34,17,'#d9b574');}
    c.strokeStyle='#ffffff32';c.lineWidth=10;c.beginPath();c.moveTo(135,131);c.quadraticCurveTo(215,58,298,99);c.stroke();
  }
  const sad=expression==='sad'||expression==='worried'||expression==='tired', angry=expression==='angry'||expression==='determined', shocked=expression==='surprised', joy=expression==='happy'||expression==='laughing';
  const eyeY=flat?288:192, browY=eyeY-50, mouthY=flat?370:328;
  const eyeOffset=(look??0)*(flat?12:24);
  const centers=flat?[184,326]:[159,353];
  for(let i=0;i<2;i++) {const x=centers[i], side=i?1:-1;
    c.strokeStyle=ink;c.lineWidth=flat?12:16;c.beginPath();c.moveTo(x-28,browY+(sad?-side*9:angry?side*12:0));c.quadraticCurveTo(x,browY-(shocked?24:11),x+28,browY+(sad?side*9:angry?-side*12:0));c.stroke();
    if(blink) {c.beginPath();c.moveTo(x-19,eyeY);c.lineTo(x+19,eyeY);c.stroke();}
    else {oval(c,x+eyeOffset,eyeY,flat?13:26,expression==='tired'?10:shocked?40:22,ink,null);oval(c,x+eyeOffset-5,eyeY-7,4,5,'#fff',null);}
  }
  c.strokeStyle='#995b53';c.lineWidth=8;c.beginPath();c.moveTo(255,eyeY+23);c.lineTo(247,eyeY+39);c.lineTo(260,eyeY+42);c.stroke();
  c.strokeStyle=ink;c.lineWidth=flat?12:20;c.beginPath();
  if(mouthShape==='wide'||mouthShape==='teeth'||expression==='laughing'){c.ellipse(256,mouthY,44,mouthShape==='teeth'?16:29,0,0,Math.PI*2);c.fillStyle=ink;c.fill();if(mouthShape==='teeth'){rounded(c,228,mouthY-8,56,11,4,'#fff',null);}}
  else if(mouthShape==='round'||mouthShape==='open'||(mouthShape==='neutral'&&(shocked||(action==='talk'&&Math.floor(frame/4)%3===1)))){c.ellipse(256,mouthY,mouthShape==='open'?32:25,21,0,0,Math.PI*2);c.fillStyle=ink;c.fill();}
  else {c.moveTo(flat?222:207,mouthY);c.quadraticCurveTo(256,mouthY+(sad?-35:joy?48:3),flat?290:305,mouthY);c.stroke();}
  if(expression==='sad'||action==='cry') {oval(c,centers[0]+8,eyeY+33+(action==='cry'?Math.floor(frame/4)%5*5:0),8,16,'#b6e5f3',null);if(action==='cry')oval(c,centers[1]-7,eyeY+46,7,14,'#b6e5f3',null);}
  if(flat&&style==='elder'){c.strokeStyle='#7b6356';c.lineWidth=5;for(const x of [140,328]){c.beginPath();c.moveTo(x,eyeY+27);c.lineTo(x+19,eyeY+22);c.stroke();}}
  if(flat){oval(c,138,329,23,9,'#d9836a',null);oval(c,374,329,23,9,'#d9836a',null);}
}
function sphereGeometry(profile,radius) {return profile.material==='faceted'?new THREE.IcosahedronGeometry(radius,1):new THREE.SphereGeometry(radius,24,16);}
function limb(parent,profile,length,width,color) {return solid(parent,profile,new THREE.CapsuleGeometry(width/2,Math.max(.01,length-width),4,profile.material==='faceted'?6:12),color,0,-length/2,0,true);}
function squared(profile){return ['block','voxel'].includes(profile.shape);}
export function createActor(parent,profile,{id,name=id,shirt='#518a86',trousers='#39536a',skin='#d7a16d',hair='#3c3441',hairStyle='short',outfit='casual',scale=1,accessories=[]}={}) {
  const root=group(parent), head=group(root,0,1.87,0), arms=[],legs=[];root.scale.setScalar(scale);
  const flat=profile.family!=='volume';
  let faceTexture,faceMesh;
  if(flat) {
    const faceCanvas=document.createElement('canvas');faceCanvas.width=512;faceCanvas.height=512;faceTexture=new THREE.CanvasTexture(faceCanvas);faceTexture.colorSpace=THREE.SRGBColorSpace;
    faceMesh=plate(head,profile,.92,.92,faceTexture,0,0,.04);
    const body=texture(256,384,c=>{if(profile.stick){rounded(c,104,12,48,346,22,shirt);}else{rounded(c,12,8,232,362,62,shirt);if(outfit==='school'){rounded(c,32,48,192,305,45,'#f2e6cb',null);c.fillStyle=trousers;c.beginPath();c.moveTo(110,48);c.lineTo(145,48);c.lineTo(157,182);c.lineTo(128,207);c.lineTo(99,182);c.fill();rounded(c,165,111,38,47,5,shirt,null);}else if(outfit==='apron'){rounded(c,52,91,152,270,30,trousers);rounded(c,83,224,90,65,10,'#e3bf8c',null);}else if(outfit==='hoodie'){rounded(c,38,19,180,90,32,'#ffffff38',null);rounded(c,53,220,150,68,24,'#ffffff45',null);}else{rounded(c,88,100,105,96,18,'#ffffff45',null);if(outfit==='work')rounded(c,43,149,170,20,4,'#e2c069',null);}}});
    plate(root,profile,.64,.86,body,0,1.09,0);
    for(const side of [-1,1]) {
      const arm=group(root,side*.29,1.43,.05), hand=group(arm,0,-.36,.01), leg=group(root,side*.16,.69,.01), foot=group(leg,0,-.46,.01);
      const armMap=texture(108,256,c=>rounded(c,33,0,42,256,15,profile.stick?ink:shirt));
      const handMap=texture(108,256,c=>{rounded(c,37,0,34,224,15,profile.stick?ink:skin);oval(c,54,220,25,28,skin);});
      const legMap=texture(108,256,c=>rounded(c,37,4,34,248,17,profile.stick?ink:trousers));
      const lowerMap=texture(108,256,c=>rounded(c,39,4,30,248,14,profile.stick?ink:trousers));
      plate(arm,profile,.19,.42,armMap,0,-.18,0);plate(hand,profile,.19,.38,handMap,0,-.17,0);
      plate(leg,profile,.16,.47,legMap,0,-.23,0);plate(foot,profile,.16,.20,lowerMap,0,-.10,0);
      const shoeMap=texture(160,80,c=>rounded(c,8,6,143,65,25,ink));const shoe=group(foot,0,-.19,.01);plate(shoe,profile,.22,.11,shoeMap);
      arms.push({joint:arm,end:hand,grip:group(hand,0,-.34,.06)});legs.push({joint:leg,end:foot,shoe,upper:.46,lower:.19});
    }
  } else {
    const square=squared(profile), voxel=profile.shape==='voxel';
    if(square) {box(root,profile,.69,.72,.37,shirt,0,1.09,0);box(root,profile,.58,.15,.39,trousers,0,.67,0);box(head,profile,voxel?.78:.82,.75,.65,skin);box(head,profile,.85,.22,.70,hair,0,.35,-.03);if(voxel){for(const [i,y] of [[-1,.43],[0,.54],[1,.39]])box(head,profile,.27,.26,.68,hair,i*.25,y,-.03);for(const x of [-.25,.25])box(head,profile,.12,.23,.68,hair,x,.16,-.03);}}
    else {const body=solid(root,profile,new THREE.CapsuleGeometry(.33,.38,5,profile.material==='faceted'?8:20),shirt,0,1.09,0,true);const skull=solid(head,profile,sphereGeometry(profile,.47),skin,0,0,0,true);const h=solid(head,profile,sphereGeometry(profile,.445),hair,0,.20,-.095,true);h.scale.set(1,.68,.97);if(profile.material==='clay'){body.scale.set(.91,1.04,1.02);skull.scale.set(1.05,.92,1);for(const x of [-.35,.35]){const ear=solid(head,profile,sphereGeometry(profile,.096),skin,x,-.045,.05);ear.scale.set(.8,1.15,.8);}}}
    const faceCanvas=document.createElement('canvas');faceCanvas.width=512;faceCanvas.height=512;faceTexture=new THREE.CanvasTexture(faceCanvas);faceTexture.colorSpace=THREE.SRGBColorSpace;
    faceMesh=plate(head,profile,square?.66:.61,.63,faceTexture,0,-.03,square?.331:.468,false);
    if(hairStyle==='bun')solid(head,profile,sphereGeometry(profile,.18),hair,0,.47,-.12,true);
    if(hairStyle==='long'){for(const x of [-.34,.34])solid(head,profile,new THREE.CapsuleGeometry(.15,.43,4,10),hair,x,-.14,-.12,true);}
    if(hairStyle==='cap'){box(head,profile,.82,.17,.70,hair,0,.38,0);box(head,profile,.55,.07,.41,'#d9b574',0,.33,.36);}
    if(outfit==='school'){box(root,profile,.43,.49,.045,'#f4e9d4',0,1.13,square?.205:.335);box(root,profile,.09,.31,.048,trousers,0,1.17,square?.234:.357);}
    if(outfit==='apron')box(root,profile,.42,.54,.048,trousers,0,1.05,square?.205:.335);
    if(outfit==='hoodie')box(root,profile,.34,.16,.05,'#ffffff',0,.99,square?.205:.335);
    if(outfit==='work')box(root,profile,.46,.08,.05,'#e4bf6e',0,1.08,square?.205:.335);
    for(const side of [-1,1]) {
      const arm=group(root,side*.40,1.43,0), hand=group(arm,0,-.36,0), leg=group(root,side*.18,.72,0), foot=group(leg,0,-.38,0);
      const shoe=group(foot,0,-.28,0);
      if(square) {box(arm,profile,.24,.36,.29,shirt,0,-.18,0);box(hand,profile,.21,.31,.24,skin,0,-.155,0);box(leg,profile,.27,.39,.30,trousers,0,-.195,0);box(foot,profile,.27,.29,.30,trousers,0,-.145,0);box(shoe,profile,.29,.11,.42,ink,0,0,.07);}
      else {limb(arm,profile,.36,.19,shirt);limb(hand,profile,.30,.14,skin);solid(hand,profile,sphereGeometry(profile,.088),skin,0,-.31,0,true);limb(leg,profile,.40,.19,trousers);limb(foot,profile,.29,.16,trousers);solid(shoe,profile,new THREE.CapsuleGeometry(.11,.14,4,12),ink,0,0,.055,true).rotation.x=Math.PI/2;}
      arms.push({joint:arm,end:hand,grip:group(hand,0,-.34,.06)});legs.push({joint:leg,end:foot,shoe,upper:.38,lower:.28});
    }
  }
  if(accessories.includes('glasses')){const z=flat?.087:squared(profile)?.347:.484;for(const x of [-.17,.17]){const ring=solid(head,profile,new THREE.TorusGeometry(.115,.012,6,20),ink,x,-.025,z);ring.castShadow=false;}box(head,profile,.13,.022,.02,ink,0,-.025,z);}
  if(accessories.includes('backpack')){box(root,profile,.39,.59,.21,trousers,0,1.14,-.21,true);for(const x of [-.19,.19])box(root,profile,.047,.61,.05,trousers,x,1.13,flat?.07:.34);}
  const envelope=box(arms[1].grip,profile,.28,.18,.035,'#f5dc9a',0,0,.015);envelope.visible=false;
  return {id,name,root,head,arms,legs,envelope,skin,hair,hairStyle,outfit,scale,flat,faceTexture,faceMesh,profile,faceKey:''};
}
export function poseActor(actor,pose,t,local,u,frame) {
  const {root,head,arms,legs,flat,faceTexture}=actor;
  const action=pose.action||'idle',expression=pose.expression||'neutral', dir=pose.direction||1;
  const progress=smooth(u), walk=action==='walk'||action==='run', cycle=local*(action==='run'?13:8), anticipation=Math.sin(Math.PI*Math.min(1,u*2));
  const x=pose.x??0,z=pose.z??0;
  root.position.set(x+(walk?(pose.travel??(action==='run'?1.5:.85))*dir*progress:0),walk?Math.abs(Math.sin(cycle))*.018:0,z);
  root.rotation.set(0, flat?0:((pose.yaw??.10)+ (walk?.22*dir:0)),0);
  head.position.y=1.87;head.rotation.set(0,flat?0:(pose.look??0)*.10,action==='sad'||action==='cry'?.13*dir:Math.sin(local*2)*.025);
  for(const [i,{joint,end}] of arms.entries()){const side=i?1:-1;joint.rotation.set(0,0,side*.10);end.rotation.set(0,0,side*-.09);}
  for(const [i,{joint,end,shoe}] of legs.entries()){const side=i?1:-1;joint.rotation.set(0,0,side*.025);end.rotation.set(0,0,0);shoe.rotation.set(0,0,0);}
  if(walk){plantWalk(actor,pose,progress,action);for(let i=0;i<2;i++){const a=Math.sin(cycle+i*Math.PI);if(flat){const side=i?1:-1;arms[i].joint.rotation.z=side*(.10+.27*Math.max(0,-a));}else arms[i].joint.rotation.x=-a*.41;}}
  if(action==='wave'){arms[1].joint.rotation.z=2.12-.20*anticipation;arms[1].end.rotation.z=.38+Math.sin(local*10)*.22;}
  if(action==='point'||action==='offer'){arms[1].joint.rotation.z=1.35*progress;arms[1].end.rotation.z=.16;head.rotation.z=-.08;}
  if(action==='talk'){arms[1].joint.rotation.z=.35+Math.sin(local*4)*.20;arms[1].end.rotation.z=.24;}
  if(action==='react'){arms[0].joint.rotation.z=-1.24*anticipation;arms[1].joint.rotation.z=1.24*anticipation;head.rotation.z=-.14*anticipation;}
  if(action==='celebrate'){arms[0].joint.rotation.z=-2.2;arms[1].joint.rotation.z=2.2;root.position.y=Math.abs(Math.sin(local*5))*.09;}
  if(action==='sad'||action==='cry'){arms[0].joint.rotation.z=-.36;arms[1].joint.rotation.z=action==='cry'?1.55:.36;arms[1].end.rotation.z=action==='cry'?.85:0;}
  if(action==='receive'){arms[0].joint.rotation.z=-1.25*progress;arms[0].end.rotation.z=-.18;}
  if(action==='hold'||action==='read'||(action==='cry'&&pose.prop)){const left=pose.hand==='left',i=left?0:1,side=left?-1:1;arms[i].joint.rotation.z=side*.18;arms[i].end.rotation.z=-side*1.35;if(action==='read'){arms[1-i].joint.rotation.z=-side*.18;arms[1-i].end.rotation.z=side*1.35;head.rotation.z=.08;}}
  if(action==='cry'){root.updateWorldMatrix(true,false);reachHand(actor,1,root.localToWorld(new THREE.Vector3(.24,1.74+Math.sin(local*4)*.02,.04)));}
  if(action==='nod'){if(flat){head.position.y=1.87-.035*(1+Math.sin(local*5));head.rotation.z=.035*Math.sin(local*5);}else head.rotation.x=.16*Math.sin(local*5);}
  if(action==='listen')head.rotation.z=.09+Math.sin(local*2)*.03;
  if(action==='think'){arms[1].joint.rotation.z=.82;arms[1].end.rotation.z=1.30;head.rotation.z=-.09;}
  if(action==='sit'){root.position.y=(pose.seatHeight??.40)-.69*actor.scale;for(const [i,leg] of legs.entries()){if(flat){leg.joint.rotation.z=(i?1:-1)*1.1;leg.end.rotation.z=(i?1:-1)*-1.1;}else{leg.joint.rotation.x=-1.35;leg.end.rotation.x=1.35;} leg.shoe.quaternion.copy(leg.joint.quaternion).multiply(leg.end.quaternion).invert();}}
  actor.envelope.visible=action==='offer'&&!pose.prop;
  const blink=(Math.floor(frame)+(actor.id.length*23))%101<3;
  const mouth=action==='talk'?Math.floor(frame/4)%3:0;
  const look=pose.look??0,mouthShape=pose.mouth||'neutral';const key=[expression,blink,mouth,look,mouthShape,action==='cry'?Math.floor(frame/4)%5:0].join(':');
  if(key!==actor.faceKey){faceArt(faceTexture.image.getContext('2d'),expression,blink,flat,actor.skin,actor.hair,frame,action,look,actor.hairStyle,mouthShape);if(actor.profile.shape==='voxel'){const c=faceTexture.image.getContext('2d');const mini=document.createElement('canvas');mini.width=mini.height=32;mini.getContext('2d').drawImage(faceTexture.image,0,0,32,32);c.clearRect(0,0,512,512);c.imageSmoothingEnabled=false;c.drawImage(mini,0,0,512,512);}
  faceTexture.needsUpdate=true;actor.faceKey=key;}
}
