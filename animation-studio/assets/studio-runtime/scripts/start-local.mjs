import {openSync,closeSync,mkdirSync,readFileSync,existsSync} from 'node:fs';
import {spawn,spawnSync} from 'node:child_process';
import path from 'node:path';
import {ROOT,inspectDependencies,writeHealth} from './doctor.mjs';

const repair=process.argv.includes('--repair'),noBrowser=process.argv.includes('--no-browser'),checkOnly=process.argv.includes('--check-only');
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const pkg=JSON.parse(readFileSync(path.join(ROOT,'package.json'),'utf8'));
function install(args){
  const cmd=process.platform==='win32'?'npm.cmd':'npm';
  const result=spawnSync(cmd,args,{cwd:ROOT,stdio:'inherit',shell:process.platform==='win32',windowsHide:true,env:{...process.env,PLAYWRIGHT_SKIP_BROWSER_GC:'1'}});
  if(result.status!==0)throw new Error(`npm ${args.join(' ')} did not complete.`);
}
async function health(port){try{const response=await fetch(`http://127.0.0.1:${port}/api/health`,{signal:AbortSignal.timeout(1500)});if(!response.ok)return null;return await response.json();}catch{return null;}}
function launchBrowser(url){
  if(process.platform==='win32'){
    const chrome=[process.env.ProgramFiles,process.env['ProgramFiles(x86)'],process.env.LOCALAPPDATA].filter(Boolean).map(base=>path.join(base,'Google','Chrome','Application','chrome.exe')).find(existsSync);
    const child=chrome?spawn(chrome,[url],{detached:true,stdio:'ignore',windowsHide:false}):spawn('cmd.exe',['/c','start','',url],{detached:true,stdio:'ignore',windowsHide:true});
    child.on('error',()=>console.log(`Open this address manually: ${url}`));child.unref();
  }else {const child=spawn(process.platform==='darwin'?'open':'xdg-open',[url],{stdio:'ignore',detached:true});child.on('error',()=>console.log(`Open this address manually: ${url}`));child.unref();}
}
try{
  let checks=await inspectDependencies();
  if(repair){
    if(!checks.find(c=>c.name==='Studio libraries').ok)install(['ci']);
    checks=await inspectDependencies();
    if(!checks.find(c=>c.name==='Chromium renderer').ok)install(['exec','--','playwright','install','chromium']);
    if(!checks.find(c=>c.name==='Python with Pillow').ok){const python=process.env.STUDIO_PYTHON||(process.platform==='win32'?'python':'python3');const r=spawnSync(python,['-m','pip','install','Pillow'],{cwd:ROOT,stdio:'inherit',windowsHide:true});if(r.status!==0)console.log('Python/Pillow repair could not finish.');}
  }
  checks=await writeHealth();for(const check of checks)console.log(`${check.ok?'PASS':'MISSING'} ${check.name}`);
  if(checks.some(c=>!c.ok))throw new Error(`Missing dependencies: ${checks.filter(c=>!c.ok).map(c=>c.name).join(', ')}. Try Repair Animation Studio or see output/local-health.json.`);
  if(checkOnly){console.log('Local engine ready for script + audio production through the AI skill.');}
  else {
  let port=null;
  for(let candidate=5200;candidate<=5209;candidate++){
    const state=await health(candidate);
    if(state?.app==='animation-studio'&&path.resolve(state.root)===path.resolve(ROOT)&&state.version===pkg.version){port=candidate;break;}
    const logDir=path.join(ROOT,'output','launcher');mkdirSync(logDir,{recursive:true});
    const fd=openSync(path.join(logDir,`server-${candidate}.log`),'a');
    const child=spawn(process.execPath,[path.join(ROOT,'src/server.mjs'),String(candidate)],{cwd:ROOT,detached:true,windowsHide:true,stdio:['ignore',fd,fd]});closeSync(fd);
    child.on('error',()=>{});child.unref();
    for(let i=0;i<12;i++){
      if(child.exitCode!==null)break;
      const ready=await health(candidate);
      if(ready?.app==='animation-studio'&&path.resolve(ready.root)===path.resolve(ROOT)&&ready.version===pkg.version){port=candidate;break;}
      await sleep(200);
    }
    if(port!==null)break;
  }
  if(port===null)throw new Error('Unable to start the studio on ports 5200–5209. See output/launcher/server logs.');
  const url=`http://127.0.0.1:${port}/?plan=/projects/story-demo/scene.json`;
  console.log(`Studio ready: ${url}`);if(!noBrowser)launchBrowser(url);
  }
}catch(error){console.error(error.message);process.exitCode=1;}
