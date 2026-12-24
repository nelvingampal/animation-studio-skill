import * as THREE from 'three';
import { smooth } from './catalog.js';

const DOWN = new THREE.Vector3(0,-1,0);
const X = new THREE.Vector3(1,0,0);

// Two-link chain in an actor's local space. The bend hint selects the elbow/knee side.
export function solveChain(joint, lower, target, upperLength, lowerLength, bendHint) {
  const origin = joint.position;
  const offset = target.clone().sub(origin);
  const rawDistance = offset.length();
  if(rawDistance < .0001) return;
  const direction = offset.normalize();
  const distance = THREE.MathUtils.clamp(rawDistance,Math.abs(upperLength-lowerLength)+.001,upperLength+lowerLength-.001);
  const bend=bendHint.clone().addScaledVector(direction,-bendHint.dot(direction));
  if(bend.lengthSq()<.0001) bend.copy(X).addScaledVector(direction,-X.dot(direction));
  if(bend.lengthSq()<.0001) bend.set(0,0,1);
  bend.normalize();
  const along=(upperLength*upperLength-lowerLength*lowerLength+distance*distance)/(2*distance);
  const elbow=origin.clone().addScaledVector(direction,along).addScaledVector(bend,Math.sqrt(Math.max(0,upperLength*upperLength-along*along)));
  const endPoint=origin.clone().addScaledVector(direction,distance);
  const upperDirection=elbow.clone().sub(origin).normalize();
  const lowerDirection=endPoint.sub(elbow).normalize();
  joint.quaternion.setFromUnitVectors(DOWN,upperDirection);
  lower.quaternion.setFromUnitVectors(DOWN,lowerDirection.applyQuaternion(joint.quaternion.clone().invert()));
}

// Alternating planted feet on a moving actor. The planted contact stays in world space
// while the other foot makes a short arc to its next contact.
export function plantWalk(actor,pose,phase,action) {
  const travel=(pose.travel??(action==='run'?1.5:.85))*(pose.direction??1);
  if(Math.abs(travel)<.001)return;
  const {root,legs,flat}=actor;
  const startX=pose.x??0, z=pose.z??0;
  const length=Math.abs(travel),sign=Math.sign(travel),stride=action==='run'?.44:.30;
  const cycles=Math.max(1,Math.ceil(length/stride));
  const strideLength=length/cycles;
  const pace=THREE.MathUtils.clamp(phase,0,1);
  root.updateWorldMatrix(true,false);
  for(const [index,leg] of legs.entries()){
    const side=index?1:-1;
    const p=pace*cycles+index*.5;
    const number=Math.floor(p), fractional=p-number;
    const contact=(number-index*.5)*strideLength;
    const stance=action==='run'?.42:.58;
    const arc=fractional<=stance?0:(fractional-stance)/(1-stance);
    const footBase=contact+strideLength*smooth(arc);
    const lift=Math.sin(Math.PI*arc)*(action==='run'?.13:.09);
    const lateral=leg.joint.position.x*actor.scale;
    const ankleWorld=new THREE.Vector3(startX+lateral+sign*footBase,(flat?.055:.105)*actor.scale+lift,z+(flat?0:.025));
    const target=root.worldToLocal(ankleWorld);
    const bend=flat?new THREE.Vector3(side,0,0):new THREE.Vector3(.08*sign,0,1);
    solveChain(leg.joint,leg.end,target,leg.upper,leg.lower,bend);
    // Align the sole with the actor's ground plane, independent of articulated knee.
    leg.shoe.quaternion.copy(leg.joint.quaternion).multiply(leg.end.quaternion).invert();
  }
}

export function reachHand(actor,index,worldTarget) {
  actor.root.updateWorldMatrix(true,false);
  const arm=actor.arms[index], side=index?1:-1;
  const target=actor.root.worldToLocal(worldTarget.clone());
  if(actor.flat)target.z=arm.joint.position.z;
  solveChain(arm.joint,arm.end,target,.36,.34,new THREE.Vector3(0,-1,actor.flat?0:.2));
  arm.grip.updateWorldMatrix(true,false);
  return arm.grip.getWorldPosition(new THREE.Vector3());
}

export function resolvePose(pose,local,duration) {
  const beats=pose.beats||[];
  let current={...pose}, begin=0, end=duration;
  for(const beat of beats){
    if(beat.at>local){end=beat.at;break;}
    const {at,...patch}=beat;current={...current,...patch};begin=at;
  }
  if(pose.mouthCues){
    const cue=pose.mouthCues.find(c=>local>=c.start&&local<c.end);
    current.mouth=cue?.shape||'closed';
  }
  const segment=Math.max(.001,end-begin);
  return {pose:current,local:Math.max(0,local-begin),phase:THREE.MathUtils.clamp((local-begin)/segment,0,1)};
}
