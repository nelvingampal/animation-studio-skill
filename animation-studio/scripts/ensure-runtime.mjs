import {cpSync,existsSync,mkdirSync,readFileSync,readdirSync,statSync,writeFileSync} from 'node:fs';
import {homedir} from 'node:os';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';

const skill=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const args=process.argv.slice(2);
const arg=(flag,fallback)=>{const i=args.indexOf(flag);return i===-1?fallback:args[i+1];};
const explicit=arg('--workspace',null);
const locator=path.join(skill,'studio-root.txt');
const bundle=path.join(skill,'assets','studio-runtime');
const defaultPath=path.join(homedir(),...(process.platform==='win32'?['Documents','Animation Studio']:['Animation Studio']));

function isStudio(root){
  if(!root)return false;
  try{
    const p=JSON.parse(readFileSync(path.join(root,'package.json'),'utf8'));
    return p.name==='codex-animation-studio'&&existsSync(path.join(root,'src','render.mjs'));
  }catch{return false;}
}
function valid(root){
  if(!isStudio(root))return false;
  const manifest=JSON.parse(readFileSync(path.join(root,'package.json'),'utf8'));
  const [major,minor,patch=0]=manifest.version.split('.').map(Number);
  return (major>0||minor>14||minor===14&&patch>=3)&&['content.html','flow.js','cut.js','provider.mjs','projects.html','suite.js','suite-production.js','google-voices.js','suite-writer.js','suite-narration.js','google-error.mjs'].every(name=>existsSync(path.join(root,'src',name)))&&existsSync(path.join(root,'.agents','skills','ai-content-studio','SKILL.md'))&&['prepare-brief.py','render-project.mjs','mix-sound.py'].every(f=>existsSync(path.join(root,'scripts',f)));
}
function findAncestor(start){let dir=path.resolve(start);while(true){if(isStudio(dir))return dir;const parent=path.dirname(dir);if(parent===dir)return null;dir=parent;}}
function existing(){
  let saved=null;try{saved=readFileSync(locator,'utf8').trim();}catch{}
  const candidates=[process.env.STUDIO_ROOT,saved,findAncestor(process.cwd()),defaultPath];
  for(const candidate of candidates)if(isStudio(candidate))return path.resolve(candidate);
  return null;
}
function setup(target){
  if(!valid(bundle))throw new Error('No bundled runtime found. Use the complete portable skill archive or set STUDIO_ROOT to the installed Animation Studio folder.');
  if(isStudio(target)){
    // Upgrade only known runtime components. Existing custom projects and outputs are preserved.
    const managed=['src','scripts','.agents','.claude','docs','node_modules','index.html','package.json','package-lock.json','README.md','AGENTS.md','CLAUDE.md','START HERE.txt','Start Animation Studio.cmd','Repair Animation Studio.cmd','Install Animation Studio.cmd'];
    for(const entry of managed){const from=path.join(bundle,entry);if(existsSync(from))cpSync(from,path.join(target,entry),{recursive:true,force:true});}
    for(const sample of ['demo','direction-demo','story-demo','styles']){const dest=path.join(target,'projects',sample);if(!existsSync(dest))cpSync(path.join(bundle,'projects',sample),dest,{recursive:true});}
  }else{
    if(existsSync(target)&&(!statSync(target).isDirectory()||readdirSync(target).length))throw new Error(`Runtime target is not a recognized studio or an empty directory: ${target}`);
    mkdirSync(target,{recursive:true});cpSync(bundle,target,{recursive:true,force:false});
  }
  if(!valid(target))throw new Error('The bundled runtime did not install correctly.');
  return target;
}
function check(root){
  const result=spawnSync(process.execPath,[path.join(root,'scripts','start-local.mjs'),'--repair','--check-only'],{cwd:root,stdio:'inherit',windowsHide:true});
  if(result.status!==0)throw new Error('Runtime dependency check failed. Complete the reported prerequisite and run again.');
}
try{
  let root=explicit?path.resolve(explicit):existing();
  if(root&&!valid(root))root=setup(root);else if(!root)root=setup(defaultPath);
  // This is optional local metadata; the portable manifest itself stays path-independent.
  try{writeFileSync(locator,root+'\n','utf8');}catch{}
  if(!args.includes('--status'))check(root);
  const c=await import(pathToFileURL(path.join(root,'src/catalog.js')).href);
  console.log(JSON.stringify({studioRoot:root,version:JSON.parse(readFileSync(path.join(root,'package.json'),'utf8')).version,styles:Object.keys(c.styles),lighting:Object.keys(c.directions),cameras:Object.keys(c.cameraPresets),moves:c.cameraMoves,actions:c.actions,worlds:c.worlds,props:c.propIds,expressions:c.expressions},null,2));
}catch(error){console.error(error.message);process.exitCode=1;}
