import {readFile,realpath,access} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {ROOT} from '../src/server.mjs';

const argv=process.argv.slice(2);
function option(name,fallback){const i=argv.indexOf(name);return i===-1?fallback:argv[i+1];}
function within(root,target){const rel=path.relative(root,target);return !!rel&&!rel.startsWith('..')&&!path.isAbsolute(rel);}
async function hash(filename){const out=createHash('sha256');for await(const block of createReadStream(filename))out.update(block);return out.digest('hex');}
const words=s=>s.trim().split(/\s+/u).join(' ');
try{
  const requested=option('--project',null);
  if(!requested)throw new Error('Usage: node scripts/render-project.mjs --project projects/<slug> [--preview|--final]');
  const root=await realpath(ROOT),project=await realpath(path.resolve(root,requested));
  if(!within(path.join(root,'projects'),project))throw new Error('The project must be inside the local studio projects directory.');
  const intake=JSON.parse(await readFile(path.join(project,'intake.json'),'utf8'));
  const planPath=path.join(project,'scene.json'),plan=JSON.parse(await readFile(planPath,'utf8'));
  const voice=await realpath(path.resolve(project,intake.narration));const script=await realpath(path.resolve(project,intake.script));
  if(!within(project,voice)||!within(project,script))throw new Error('Intake paths must remain inside this project.');
  if(await hash(voice)!==intake.audioSha256||await hash(script)!==intake.scriptSha256)throw new Error('The preserved narration or script changed after intake. Re-prepare the new input in a new project.');
  if(plan.style!==intake.style)throw new Error('Scene style differs from the selected production style. Honor the creative brief.');
  if(plan.audioMode!=='voiceover'||plan.fps!==intake.fps||Math.abs(plan.duration-intake.duration)>.001)throw new Error('Scene timeline must use the prepared narration master and FPS.');
  if(plan.captions&&!argv.includes('--allow-caption-edit')){
    const transcript=plan.subtitles?.map(c=>c.text).join(' ')??plan.shots.map(s=>s.caption||'').join(' ');
    const original=(await readFile(script,'utf8')).replace(/^\uFEFF/,'');
    if(words(transcript)!==words(original))throw new Error('Caption text differs from the supplied script. Align or intentionally authorize edited captions before rendering.');
  }
  const preview=argv.includes('--preview');
  const timingPath=await realpath(path.resolve(project,intake.timing));
  if(!within(project,timingPath))throw new Error('Timing report must remain inside the project.');
  const timing=JSON.parse(await readFile(timingPath,'utf8'));
  if(!preview&&timing.reviewRequired&&!argv.includes('--timing-reviewed'))throw new Error('Prepared timing is provisional. Inspect audio and correct phrase boundaries, then run with --timing-reviewed.');
  const out=path.join(root,'output',intake.slug);
  let brief={};try{brief=JSON.parse(await readFile(path.join(project,'production-brief.json'),'utf8'));}catch{}
  const delivery=brief.delivery||{};const finalW=Number(delivery.width||720),finalH=Number(delivery.height||1280);
  const scale=480/Math.max(finalW,finalH),even=n=>Math.max(120,Math.round(n/2)*2);
  const width=option('--width',String(preview?even(finalW*scale):finalW)),height=option('--height',String(preview?even(finalH*scale):finalH));
  const args=[path.join(root,'src/render.mjs'),'--plan',planPath,'--out',out,'--width',width,'--height',height];
  if(preview)args.push('--stills-only');
  else {
    const soundPlan=path.resolve(project,option('--sound-plan','sound-plan.json'));
    let hasSoundPlan=false;try{await access(soundPlan);hasSoundPlan=true;}catch{}
    const needsMix=hasSoundPlan||(intake.audioAssets||[]).length>0||(intake.leadSeconds||0)>0||(intake.tailSeconds||0)>.05;
    let master=voice;
    if(needsMix){
      if(argv.includes('--music')||argv.includes('--sfx'))throw new Error('Use the project sound-plan for prepared multi-track audio assets; do not mix both workflows.');
      const python=process.env.STUDIO_PYTHON||(process.platform==='win32'?'python':'python3');master=path.join(out,'mixed-audio.wav');
      const mixArgs=[path.join(root,'scripts/mix-sound.py'),'--project',project,'--out',master];if(hasSoundPlan)mixArgs.push('--sound-plan',soundPlan);
      const mixed=spawnSync(python,mixArgs,{cwd:root,stdio:'inherit',windowsHide:true});if(mixed.status!==0)throw new Error('Sound mix failed. Correct the project sound plan.');
    }
    args.push('--voice',master);
  }
  for(const flag of ['--repair','--gpu'])if(argv.includes(flag))args.push(flag);
  if(!preview) for(const flag of ['--music','--sfx','--music-level','--sfx-level']){const value=option(flag,null);if(value!==null)args.push(flag,value);}
  const result=spawnSync(process.execPath,args,{cwd:root,stdio:'inherit',windowsHide:true});
  if(result.status!==0)throw new Error('Renderer failed. Inspect its preflight/render report, repair the actual plan or asset issue, and retry.');
  console.log(`${preview?'Preview':'Final render'}: ${out}`);
}catch(error){console.error(error.message);process.exitCode=1;}
