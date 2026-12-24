import * as THREE from 'three';
import {box,group,solid} from './actors.js';
import {smooth} from './catalog.js';
import {reachHand} from './acting.js';

export function createProp(parent,profile,id){
  const root=group(parent);root.name=id;
  const b=(w,h,d,c,x=0,y=0,z=0)=>box(root,profile,w,h,d,c,x,y,z);
  if(id==='paper'){
    b(.31,.21,.025,'#eed5a1');b(.23,.015,.028,'#ac8d6e',0,.03,.02);b(.17,.012,.028,'#ac8d6e',-.03,-.025,.02);
  } else if(id==='book'){
    b(.26,.32,.065,'#4d7580');b(.235,.285,.04,'#f5e4b7',.006,0,.012);b(.26,.32,.018,'#729e9c',0,0,.035);b(.06,.32,.032,'#3d5865',-.105,0,.035);
  } else if(id==='bag'){
    b(.29,.33,.16,'#a97758',0,-.03);b(.21,.05,.17,'#d9aa71',0,.10);const handle=solid(root,profile,new THREE.TorusGeometry(.075,.015,6,16),'#6d4e40',0,.19,0);handle.scale.x=1.25;
  } else if(id==='phone'){
    b(.115,.22,.035,'#39434d');b(.095,.18,.01,'#b6d5d5',0,.006,.023);b(.035,.009,.013,'#34434c',0,-.095,.024);
  } else if(id==='basket'){
    b(.36,.23,.25,'#a57b50',0,-.05);for(let i=-2;i<=2;i++)b(.014,.21,.012,'#d8b278',i*.057,-.05,.13);for(const y of [-.12,-.06,0])b(.36,.015,.018,'#d8b278',0,y,.14);const handle=solid(root,profile,new THREE.TorusGeometry(.13,.017,6,18),'#7b5739',0,.08,0);handle.scale.y=.8;
  } else if(id==='cup'){
    solid(root,profile,new THREE.CylinderGeometry(.075,.06,.16,16),'#e8d2b7');solid(root,profile,new THREE.TorusGeometry(.041,.013,6,16),'#dba679',.084,0,0);solid(root,profile,new THREE.CylinderGeometry(.068,.068,.007,16),'#6f5446',0,.083,0);
  } else if(id==='ball'){
    solid(root,profile,new THREE.SphereGeometry(.13,16,12),'#d68b49');for(const angle of [0,Math.PI/2]){const ring=solid(root,profile,new THREE.TorusGeometry(.13,.007,6,28),'#764d42');ring.rotation.y=angle;}
  } else if(id==='umbrella'){
    b(.025,.60,.025,'#71625a',0,.27);const canopy=solid(root,profile,new THREE.ConeGeometry(.38,.22,8),'#c66858',0,.60,0);canopy.rotation.y=Math.PI/8;
  } else throw new Error(`Unknown prop: ${id}`);
  root.visible=false;return root;
}

export function attachPropRack(actor,profile){
  actor.props={};actor.propProfile=profile;
}
export function showHeldProp(actor,pose){
  if(!actor.props)return;
  for(const p of Object.values(actor.props))p.visible=false;
  if(!pose.prop)return;
  if(!actor.props[pose.prop])actor.props[pose.prop]=createProp(actor.arms[1].grip,actor.propProfile,pose.prop);
  const p=actor.props[pose.prop];
  const left=pose.hand==='left'||(pose.action==='receive'&&pose.hand!=='right');
  actor.arms[left?0:1].grip.add(p);p.position.set(0,0,.02);p.rotation.set(0,0,0);p.visible=true;
}

// A single visible object is carried by the giver, shared at contact, then carried by receiver.
export function performTransfer(prop,from,to,u,at=.5){
  const handA=from.arms[1].grip, handB=to.arms[0].grip;
  from.root.updateWorldMatrix(true,true);to.root.updateWorldMatrix(true,true);
  const fromShoulder=from.arms[1].joint.getWorldPosition(new THREE.Vector3());
  const toShoulder=to.arms[0].joint.getWorldPosition(new THREE.Vector3());
  const contact=fromShoulder.clone().lerp(toShoulder,.5);contact.y-=.25*Math.min(from.scale,to.scale);contact.z+=.04;
  const window=.23;
  const aProgress=smooth((u-(at-window))/window), bProgress=smooth((u-(at-window))/window);
  const returnProgress=smooth((u-at)/window);
  const initialA=handA.getWorldPosition(new THREE.Vector3()),initialB=handB.getWorldPosition(new THREE.Vector3());
  const restA=from.root.localToWorld(new THREE.Vector3(from.arms[1].joint.position.x+.08,.82,.05));
  const restB=to.root.localToWorld(new THREE.Vector3(-.08,1.12,.06));
  // At contact, both hands meet; the recipient then settles into a centered hold.
  const targetA=initialA.clone().lerp(contact,aProgress).lerp(restA,returnProgress);
  const targetB=initialB.clone().lerp(contact,bProgress).lerp(restB,returnProgress);
  const actualA=reachHand(from,1,targetA);
  const actualB=reachHand(to,0,targetB);
  from.envelope.visible=false;to.envelope.visible=false;
  for(const actor of [from,to])for(const p of Object.values(actor.props||{}))p.visible=false;
  if(u<at-.04)prop.position.copy(actualA);
  else if(u>at+.04)prop.position.copy(actualB);
  else prop.position.copy(actualA).lerp(actualB,smooth((u-at+.04)/.08));
  prop.rotation.set(0,0,-.09);prop.visible=true;
  return {gap:actualA.distanceTo(actualB),contact:Math.abs(u-at)<.06,holder:u<at-.04?from.id:u>at+.04?to.id:'contact'};
}
