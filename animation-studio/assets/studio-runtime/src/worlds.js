import * as THREE from 'three';
import {box,group,solid,paletteMaterial} from './actors.js';

export function buildWorld(scene,profile,name) {
  const root=group(scene), windows=[];
  const b=(w,h,d,c,x,y,z)=>box(root,profile,w,h,d,c,x,y,z);
  b(26,.20,21,'#a99a83',0,-.12,-3);
  if(name==='room') {
    b(13,5,.2,'#e8cc9d',0,2.5,-3.4);b(13,.70,.25,'#876d55',0,.35,-3.22);
    for(let i=-6;i<=6;i++) b(.014,.012,10,'#85745d',i*.85,.004,0);
    b(2.15,1.65,.1,'#72584f',-2.6,2.25,-3.20);windows.push(b(1.95,1.45,.11,'#a1c7cf',-2.6,2.25,-3.13));
    b(.08,1.5,.15,'#f3ddae',-2.6,2.25,-3.05);b(2,.08,.15,'#f3ddae',-2.6,2.25,-3.05);
    b(1.8,.13,.75,'#845b3f',2.5,.91,-1.75);for(const x of [1.75,3.25])b(.12,.90,.72,'#5f5148',x,.45,-1.75);
    b(1.33,.78,.16,'#37475b',2.5,1.37,-1.9);b(1.13,.58,.17,'#7793a7',2.5,1.37,-1.80);
    b(2.5,.022,1.3,'#bb7b5a',0,.012,-.3);for(let i=0;i<8;i++)b(.065,.024,1.27,'#eac48d',-.95+i*.27,.014,-.3);
    b(.75,.52,.4,'#c5905d',-3.8,.26,-2.25);
    b(.65,.8,.10,'#93664f',.94,2.70,-3.23);b(.55,.70,.11,'#e0ceaa',.94,2.70,-3.16);b(.38,.30,.12,'#aab98e',.94,2.68,-3.10);
    b(.07,1.65,.08,'#6d5c55',-1.23,.825,-2.12);b(.43,.25,.39,'#efd0a8',-1.23,1.63,-2.12);windows.push(b(.28,.14,.27,'#f6ddab',-1.23,1.63,-1.91));
    for(const x of [-4,-2,0,2,4])b(.018,.70,.012,'#6e5747',x,.35,-3.08);return {root,windows};
  }
  if(name==='court') {
    b(16,.02,16,'#687e91',0,.004,-1);
    b(2.7,.03,5,'#be8061',0,.02,-2.4);
    const ring=solid(root,profile,new THREE.TorusGeometry(3,.025,6,72),'#e7e3cd',0,.036,-1);ring.rotation.x=-Math.PI/2;
    b(9,.022,.045,'#e7e3cd',0,.025,2.5);
    b(.13,3.4,.13,'#445267',0,1.7,-2.95);b(1.65,1.05,.12,'#f1e5c8',0,3.4,-2.95);
    b(.70,.43,.025,'#b77f5a',0,3.38,-2.87);
    const hoop=solid(root,profile,new THREE.TorusGeometry(.28,.024,8,28),'#de7849',0,3.06,-2.57);hoop.rotation.x=-Math.PI/2;
    for(let i=-8;i<=8;i++)b(.08,2,.08,'#667172',i*.65,1,-4.8);
    for(const y of [.45,1.30,1.95])b(11.3,.07,.08,'#53646a',0,y,-4.8);
  } else {
    b(22,.018,3.8,'#7f858b',0,.005,1.3);b(22,.022,.12,'#e9d8ac',0,.016,-.4);
    for(let i=-6;i<=6;i++)b(.78,.025,1.5,'#c9b59a',i*.94,.015,-1.1);
  }
  // Reusable local storefronts with silhouette, trim and recesses rather than a flat backdrop.
  for(const [i,color] of ['#b58469','#a6a87d','#dec093','#8ba1a3'].entries()) {
    const x=(i-1.5)*3.5;
    const h=3.5+i%2*.44,z=name==='court'?-7:-4.2;
    b(3.22,h,1.8,color,x,h/2,z);b(3.55,.20,2.1,'#574e57',x,h+.04,z);
    b(.76,1.65,.15,'#665749',x-.77,.82,z+.96);b(.08,.08,.19,'#e4bf85',x-.48,.84,z+1.04);
    b(1.35,1.06,.15,'#635963',x+.68,2.05,z+.96);windows.push(b(1.19,.91,.16,'#9dc6cd',x+.68,2.05,z+1.03));
    b(.065,.98,.18,'#ede0bf',x+.68,2.05,z+1.10);b(1.22,.065,.18,'#ede0bf',x+.68,2.05,z+1.10);
    for(const y of [.18,1.18,2.85])b(3.18,.04,.04,'#7d7064',x,y,z+.925);
  }
  for(const x of [-3.1,3.2]) {
    b(.68,.40,.58,'#ab745b',x,.2,-2.05);b(.12,.91,.12,'#746454',x,.79,-2.05);
    for(let i=0;i<3;i++)solid(root,profile,profile.material==='faceted'?new THREE.IcosahedronGeometry(.45,0):new THREE.SphereGeometry(.44,12,8),'#72936b',x+(i-1)*.27,1.36+i%2*.28,-2.05);
    b(.09,2.9,.10,'#53616b',x+1.05,1.45,-2.9);windows.push(b(.36,.20,.28,'#ffedc0',x+1.05,2.93,-2.9));
  }
  b(1.4,.12,.48,'#987052',2.2,.49,-1.7);for(const x of [1.65,2.75])b(.12,.49,.34,'#665749',x,.25,-1.7);b(1.4,.43,.12,'#b18b68',2.2,.76,-1.9);
  if(name==='court')solid(root,profile,new THREE.SphereGeometry(.21,16,10),'#d68346',1.5,.23,-.4);
  return {root,windows};
}
export function contactShadow(scene) {
  const c=document.createElement('canvas');c.width=128;c.height=128;const ctx=c.getContext('2d');const g=ctx.createRadialGradient(64,64,3,64,64,61);g.addColorStop(0,'#201f2c80');g.addColorStop(1,'#201f2c00');ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  const map=new THREE.CanvasTexture(c),material=new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false});const shadow=new THREE.Mesh(new THREE.PlaneGeometry(1.05,.62),material);shadow.rotation.x=-Math.PI/2;shadow.position.y=.035;scene.add(shadow);return shadow;
}
export function colorWindows(windows,night) {for(const m of windows) {m.material.color.set(night?'#f1cc80':'#8dbec2');if(m.material.emissive){m.material.emissive.set(night?'#bd742e':'#000000');m.material.emissiveIntensity=night?.45:0;}}}
