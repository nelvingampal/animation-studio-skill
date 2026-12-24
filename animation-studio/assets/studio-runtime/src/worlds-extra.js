import * as THREE from 'three';
import {box,group,solid,paletteMaterial} from './actors.js';

function sign(parent,profile,text,w,h,x,y,z,bg='#55767b',fg='#fff1d4'){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;
  const c=canvas.getContext('2d');c.fillStyle=bg;c.fillRect(0,0,512,128);c.strokeStyle=fg;c.lineWidth=7;c.strokeRect(13,13,486,102);c.fillStyle=fg;c.font='bold 57px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(text,256,65,470);
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),paletteMaterial(profile,0xffffff,{map}));mesh.position.set(x,y,z);parent.add(mesh);
  return mesh;
}
function timber(parent,profile,x,y,z,w=1.6){
  const b=(a,h,d,c,xx,yy,zz)=>box(parent,profile,a,h,d,c,xx,yy,zz);
  b(w,.12,.65,'#a27c58',x,y,z);for(const dx of [-w*.41,w*.41])b(.11,y,.59,'#66594d',x+dx,y/2,z);
}
function windowPanel(root,profile,windows,x,y,z,w=1.5,h=1.0){
  box(root,profile,w+.12,h+.12,.11,'#796653',x,y,z);windows.push(box(root,profile,w,h,.12,'#9cbcc2',x,y,z+.07));
  box(root,profile,.07,h,.14,'#e4d5b8',x,y,z+.15);box(root,profile,w,.07,.14,'#e4d5b8',x,y,z+.15);
}
function bench(root,profile,x,z){
  timber(root,profile,x,.40,z,1.25);box(root,profile,1.25,.42,.07,'#9b7252',x,.69,z-.27);
}
function tricycle(parent,profile){
  const g=group(parent,2.17,.015,-2.1);const b=(w,h,d,c,x,y,z)=>box(g,profile,w,h,d,c,x,y,z);
  b(1.38,.24,.73,'#8f5643',.15,.48,0);b(1.12,.41,.67,'#ac7250',.20,.76,0);b(.92,.10,.62,'#f0d39d',.22,1.08,0);
  for(const x of [-.22,.66])b(.065,1.08,.065,'#63504b',x,.98,-.32);
  b(1.22,.15,.86,'#607d73',.20,1.57,0);b(.80,.11,.67,'#be9570',.22,1.42,0);
  b(.27,.50,.44,'#66808a',-.65,.77,.09);b(.33,.10,.49,'#42484e',-.54,1.07,.08);b(.12,.68,.095,'#5b5551',-.82,.63,.08);b(.27,.12,.15,'#f8db8b',-.90,.95,.10);
  for(const [x,z] of [[-.78,.10],[.65,.11],[.67,-.36]]){const tire=solid(g,profile,new THREE.CylinderGeometry(.30,.30,.15,20),'#343942',x,.32,z);tire.rotation.x=Math.PI/2;const hub=solid(g,profile,new THREE.CylinderGeometry(.13,.13,.17,14),'#b6ae98',x,.32,z);hub.rotation.x=Math.PI/2;}
  return g;
}
function shelf(root,profile,x,y,z){
  box(root,profile,1.65,1.30,.15,'#8f6d51',x,y+.60,z);for(const yy of [.10,.50,.90,1.3])box(root,profile,1.6,.09,.39,'#bd9363',x,y+yy,z+.15);
  for(let row=0;row<3;row++)for(let i=0;i<5;i++)box(root,profile,.21,.25+(i%2)*.08,.22,['#d09266','#7b9c85','#a9a26d','#b47872','#e2c589'][i],x-.60+.27*i,y+.26+.4*row,z+.26);
}
export function buildExtraWorld(scene,profile,name){
  const root=group(scene),windows=[],moving={};const b=(w,h,d,c,x,y,z)=>box(root,profile,w,h,d,c,x,y,z);
  b(40,.20,40,'#b6a68a',0,-.12,0);
  for(let i=-8;i<=8;i++){b(.014,.01,10,'#867865',i*.72,.004,-.7);b(12,.012,.014,'#a2967d',0,.005,i*.72);}
  if(name==='school'){
    b(13,4.8,.28,'#d9ce9d',0,2.4,-3.45);b(13,.51,.33,'#7e9b83',0,.25,-3.23);b(13.2,.19,.85,'#55766c',0,4.73,-3.2);
    for(const x of [-3.4,0,3.4]){windowPanel(root,profile,windows,x,2.55,-3.17,1.9,1.32);b(.18,4.5,.30,'#efe1ba',x-1.38,2.25,-2.95);}
    b(1.35,2.15,.16,'#785f4c',-1.6,1.075,-3.0);b(.95,.64,.18,'#a1bbc0',-1.6,1.53,-2.89);b(.07,.09,.15,'#e0bb69',-1.10,.95,-2.82);
    sign(root,profile,'PAARALAN',2.52,.65,1.8,3.70,-3.02);bench(root,profile,2.45,-1.85);b(1.5,.07,.32,'#a49c79',0,.04,-1.15);
  } else if(name==='market'){
    b(13,4.25,.17,'#b8a18a',0,2.12,-4.0);
    for(const x of [-2.6,0,2.6]){
      timber(root,profile,x,.8,-2.45,2.08);b(2.16,.15,1.38,'#e1b981',x,2.65,-2.45);for(let i=0;i<7;i++){const strip=b(.29,.025,1.42,i%2?'#bd6b59':'#eac99c',x-.88+i*.294,2.74,-2.45);strip.rotation.x=.12;}
      for(const dx of [-.96,.96])b(.065,2.6,.065,'#766557',x+dx,1.3,-3);
      for(let i=0;i<4;i++)for(let k=0;k<2;k++){const colors=['#c58159','#8ba26a','#d8b062','#a9665d'];solid(root,profile,new THREE.IcosahedronGeometry(.14,1),colors[(i+k)%4],x-.60+i*.39,1.0,-2.44+k*.27);}
      b(.72,.40,.36,'#9a7858',x+.55,.24,-2.16);
    }
    sign(root,profile,'PALENGKE',2.75,.68,0,3.4,-3.80,'#8f6154');bench(root,profile,-3.5,-1.4);
  } else if(name==='office'){
    b(13,5,.2,'#c8c5af',0,2.5,-3.58);b(13,.6,.25,'#849a8e',0,.3,-3.40);
    windowPanel(root,profile,windows,-2.3,2.63,-3.38,2.2,1.54);shelf(root,profile,2.55,.05,-3.1);
    timber(root,profile,-2.1,.89,-1.75,1.55);b(.63,.40,.075,'#3d5966',-2.1,1.22,-1.9);b(.56,.32,.08,'#a5c6c8',-2.1,1.22,-1.84);b(.5,.03,.23,'#656b68',-2.08,.97,-1.55);
    bench(root,profile,1.5,-1.8);sign(root,profile,'OFFICE',1.45,.43,.2,2.7,-3.38);
  } else if(name==='terminal'){
    b(26,.018,3.75,'#777f86',0,.006,1.30);b(26,.02,.1,'#ebd7a3',0,.02,-.54);
    b(13,3.4,.25,'#bda98b',0,1.7,-3.75);b(13,.26,.96,'#657c78',0,3.35,-3.45);
    for(const x of [-3.8,0,3.8])b(.17,3.24,.18,'#61716e',x,1.62,-3.22);windowPanel(root,profile,windows,-2.3,1.92,-3.48,1.8,1.12);
    sign(root,profile,'SAKAYAN',2.4,.65,1.7,2.75,-3.47);bench(root,profile,-1.9,-2.1);moving.vehicle=tricycle(root,profile);
  } else throw new Error(`Unknown detailed set: ${name}`);
  return {root,windows,moving};
}
export function animateWorld(set,motion,u){
  if(set.moving?.vehicle){const vehicle=set.moving.vehicle;vehicle.position.x=motion==='vehicle-pass'?-4+8*u:2.17;}
}
