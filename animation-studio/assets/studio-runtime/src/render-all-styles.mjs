import {spawnSync} from 'node:child_process';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {ROOT} from './server.mjs';
import {styles} from './catalog.js';

const argv=process.argv.slice(2);
function arg(name,defaultValue){const i=argv.indexOf(name);return i===-1?defaultValue:argv[i+1];}
const width=arg('--width','270'),height=arg('--height','480');
const selected=arg('--styles',Object.keys(styles).join(',')).split(',');
const root=path.resolve(ROOT,arg('--out','output/style-suite'));
if(!root.startsWith(ROOT+path.sep))throw new Error('Suite output must remain inside studio.');
mkdirSync(root,{recursive:true});
const results=[];
for(const id of selected){
  if(!styles[id])throw new Error(`Unknown style: ${id}`);
  const out=path.join(root,id);const start=performance.now();
  const args=[path.join(ROOT,'src/render.mjs'),'--plan',`projects/styles/${id}/scene.json`,'--out',out,'--width',width,'--height',height];
  if(argv.includes('--gpu'))args.push('--gpu');
  console.log(`\nRendering ${id}`);
  const r=spawnSync(process.execPath,args,{stdio:'inherit',windowsHide:true});
  let qa=null;
  try{qa=JSON.parse(readFileSync(path.join(out,'qa.json'),'utf8'));}catch{}
  const passed=r.status===0&&qa?.technical_status==='passed';
  results.push({style:id,passed,seconds:Math.round((performance.now()-start)/100)/10,frames:qa?.frame_count??null,dimensions:qa?.dimensions??null});
  writeFileSync(path.join(root,'suite-results.json'),JSON.stringify(results,null,2));
}
if(results.some(r=>!r.passed))process.exitCode=1;
