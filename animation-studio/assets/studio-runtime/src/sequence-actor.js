import * as THREE from 'three';
import {group} from './actors.js';
import {smooth} from './catalog.js';

function marker(parent,w,h,y){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({visible:false}));m.position.y=y;parent.add(m);return m;}
export async function createSequenceActor(parent,definition){
  const {id,name=id,scale=1,sequence}=definition;
  const root=group(parent);root.scale.setScalar(scale);
  const loader=new THREE.TextureLoader();
  const loaded={};const textures=new Map();
  for(const [action,clip] of Object.entries(sequence)){
    const frames=[];
    for(const file of clip.frames){
      if(!textures.has(file)){const t=await loader.loadAsync('/'+file);t.colorSpace=THREE.SRGBColorSpace;textures.set(file,t);}
      frames.push(textures.get(file));
    }
    loaded[action]={...clip,frames};
  }
  const sprite=new THREE.Mesh(new THREE.PlaneGeometry(1.55,2.4),new THREE.MeshBasicMaterial({map:loaded.idle.frames[0],transparent:true,alphaTest:.1,side:THREE.DoubleSide}));
  sprite.position.y=1.2;root.add(sprite);
  const head=group(root,0,1.80,0);const faceMesh=marker(head,.92,.85,0);const envelope=marker(root,.1,.1,1.2);envelope.visible=false;
  return {id,name,root,head,faceMesh,envelope,sprite,sequence:loaded,scale,flat:true};
}
export function poseSequenceActor(actor,pose,local,phase){
  const action=pose.action,clip=actor.sequence[action]||actor.sequence.idle;
  const index=Math.max(0,Math.floor(local*clip.fps));
  actor.sprite.material.map=clip.frames[clip.loop===false?Math.min(index,clip.frames.length-1):index%clip.frames.length];
  actor.root.position.set((pose.x??0)+(['walk','run'].includes(action)?(pose.travel??.8)*(pose.direction??1)*smooth(phase):0),0,pose.z??0);
  actor.root.rotation.set(0,0,0);
}
