import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const commandWorks=(file,args)=>{const r=spawnSync(file,args,{windowsHide:true,stdio:'ignore',timeout:10000});return r.status===0;};
export async function inspectDependencies(){
  const python=process.env.STUDIO_PYTHON||(process.platform==='win32'?'python':'python3');
  const checks=[{name:'Node.js',ok:Number(process.versions.node.split('.')[0])>=20,detail:process.version},{name:'FFmpeg',ok:commandWorks('ffmpeg',['-version']),detail:'Video encoder on PATH'},{name:'FFprobe',ok:commandWorks('ffprobe',['-version']),detail:'Video inspector on PATH'},{name:'Python with Pillow',ok:commandWorks(python,['-c','from PIL import Image; print(Image.__version__)']),detail:python}];
  let playwright=null;
  try{const module=await import('playwright');playwright=module.chromium;await import('three');checks.push({name:'Studio libraries',ok:true,detail:'Playwright and Three.js installed'});}catch(error){checks.push({name:'Studio libraries',ok:false,detail:error.message});}
  const browser=process.env.STUDIO_BROWSER||playwright?.executablePath();
  checks.push({name:'Chromium renderer',ok:!!browser&&existsSync(browser),detail:browser||'Browser unavailable'});
  return checks;
}
export async function writeHealth(){const checks=await inspectDependencies();const dir=path.join(ROOT,'output');mkdirSync(dir,{recursive:true});writeFileSync(path.join(dir,'local-health.json'),JSON.stringify({root:ROOT,checks},null,2));return checks;}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const checks=await writeHealth();for(const check of checks)console.log(`${check.ok?'PASS':'MISSING'} ${check.name}: ${check.detail}`);if(checks.some(c=>!c.ok))process.exitCode=1;
}
