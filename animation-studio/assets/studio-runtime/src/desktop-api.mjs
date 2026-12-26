import {googleWindows,replicateVoice} from './voice-tools.mjs';
import {providerStatus,saveKey,narration} from './provider.mjs';
import {contentApi,codexWindows} from './content-api.mjs';
import {productionApi} from './production.mjs';
import {readdir,readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {spawn,execFile} from 'node:child_process';
import {styles} from './catalog.js';

const RESOLUTIONS={'270x480':[270,480],'540x960':[540,960],'720x1280':[720,1280],'1080x1920':[1080,1920]};
const TITLES={'story-demo':'Ang Munting Liham — story','direction-demo':'Camera & lighting demo',demo:'Original courtyard demo'};
const slash=s=>s.split(path.sep).join('/');
function json(res,status,value){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(value));}
async function readJson(req,max=4096){
  if(!String(req.headers['content-type']).startsWith('application/json'))throw new Error('Expected JSON.');
  let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>max)throw new Error('Request is too large.');}
  return JSON.parse(raw);
}
function inside(root,file){const rel=path.relative(root,file);return !(!rel||rel.startsWith('..')||path.isAbsolute(rel));}
async function accessible(file){try{return (await stat(file)).isFile();}catch{return false;}}

let encoderCheck;
function encoderStatus(){
  const check=bin=>new Promise(resolve=>execFile(bin,['-version'],{windowsHide:true,timeout:5000},err=>resolve(!err)));
  return encoderCheck||=(Promise.all(['ffmpeg','ffprobe'].map(check)).then(result=>({ready:result.every(Boolean)})));
}
export function createDesktopApi(root,version){
  const jobs=new Map();let running=null;
  const stories=productionApi(root,()=>Boolean(running));
  async function projects(){
    const result=[];
    const candidates=[...Object.keys(styles).map(id=>`projects/styles/${id}/scene.json`),'projects/story-demo/scene.json','projects/direction-demo/scene.json','projects/demo/scene.json'];
    for(const item of await readdir(path.join(root,'projects'),{withFileTypes:true})){
      if(item.isDirectory()&&!['styles','story-demo','direction-demo','demo'].includes(item.name))candidates.push(`projects/${item.name}/scene.json`);
    }
    for(const relative of candidates){
      const file=path.resolve(root,relative);if(!inside(root,file))continue;
      let plan;try{plan=JSON.parse(await readFile(file,'utf8'));}catch{continue;}
      if(!styles[plan.style]&&!(plan.world==='courtyard'&&plan.character?.id==='pip'))continue;
      const name=relative.split('/').at(-2),style=plan.style||'legacy';
      const demo=name==='story-demo'?'/docs/demos/ang-munting-liham.mp4':relative.startsWith('projects/styles/')?`/docs/demos/${style}.mp4`:null;
      result.push({plan:`/${relative}`,name,title:TITLES[name]||styles[style]?.label||name,style,duration:plan.duration,audioMode:plan.audioMode,example:demo&&await accessible(path.join(root,demo.slice(1)))?demo:null});
    }
    return result;
  }
  const publicJob=job=>({id:job.id,mode:job.mode,status:job.status,progress:job.progress,message:job.message,log:job.log.slice(-4500),outputs:job.outputs||null});
  async function startRender(request){
    if(running||stories.busy())throw new Error('A render is already running. Wait for it to finish.');
    const selected=(await projects()).find(p=>p.plan===request.plan);
    if(!selected)throw new Error('Select a supported local project.');
    if(!['preview','mp4'].includes(request.mode))throw new Error('Choose Preview or MP4.');
    const size=RESOLUTIONS[request.resolution];if(!size)throw new Error('Choose a supported resolution.');
    if(selected.audioMode==='voiceover'&&request.mode==='mp4')throw new Error('This project needs its narration file. Use the animation-studio skill to render the supplied audio.');
    const random=randomUUID().slice(0,8),id=`${selected.name.replace(/[^\w-]/g,'-')}-${Date.now()}-${random}`;
    const out=path.join(root,'output','desktop',id);
    const job={id,mode:request.mode,status:'running',progress:0,message:'Starting local renderer...',log:''};
    jobs.set(id,job);running=id;
    const args=[path.join(root,'src/render.mjs'),'--plan',selected.plan.slice(1),'--out',out,'--width',String(size[0]),'--height',String(size[1])];
    if(request.mode==='preview')args.push('--stills-only');
    // Only enumerated project paths, modes and dimensions are forwarded. No shell command is constructed.
    const child=spawn(process.execPath,args,{cwd:root,windowsHide:true,stdio:['ignore','pipe','pipe']});
    function collect(chunk){
      const text=chunk.toString();job.log=(job.log+text).slice(-6000);
      const progress=[...job.log.matchAll(/Rendering (\d+)\/(\d+) frames/g)].at(-1);
      if(progress){job.progress=Math.min(97,Math.round(100*Number(progress[1])/Number(progress[2])));job.message=`Rendering ${progress[1]} of ${progress[2]} frames`;}
      else if(job.log.includes('Preflight passed')){job.progress=15;job.message=request.mode==='preview'?'Preparing contact sheet...':'Preflight passed. Encoding video...';}
    }
    child.stdout.on('data',collect);child.stderr.on('data',collect);
    child.once('error',error=>{job.status='failed';job.message=error.message;running=null;});
    child.once('close',async code=>{
      try{
        if(code!==0){job.status='failed';job.message='Render stopped. Review the diagnostic details below.';return;}
        const outputs={};for(const [label,file] of [['preview','preview-sheet.jpg'],['video','video.mp4'],['captions','captions.srt'],['qa','qa.json'],['preflight','preflight.json']])if(await accessible(path.join(out,file)))outputs[label]='/'+slash(path.relative(root,path.join(out,file)));
        if(!outputs.preview||(request.mode==='mp4'&&!outputs.video))throw new Error('The renderer did not produce the expected output.');
        job.outputs=outputs;job.progress=100;job.status='done';job.message=request.mode==='preview'?'Preview ready.':'MP4 ready.';
      }catch(error){job.status='failed';job.message=error.message;}finally{running=null;}
    });
    return publicJob(job);
  }
  return async function api(req,res,route){
    if(!route.startsWith('/api/'))return false;
    const host=req.headers.host||'';
    if(!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)){json(res,403,{error:'Local host required.'});return true;}
    if(route.startsWith('/api/providers/')){
      try{
        if(req.headers.origin&&req.headers.origin!=='http://'+host)throw Error('Local origin required.');
        if(route==='/api/providers/status'&&req.method==='GET')json(res,200,await providerStatus());
        else if(route==='/api/providers/encoder'&&req.method==='GET')json(res,200,await encoderStatus());
        else if(route==='/api/providers/usage'&&req.method==='GET'){
          const [codex,google]=await Promise.all([codexWindows().catch(()=>[]),googleWindows().catch(()=>[])]);
          json(res,200,{codex,google,checked:new Date().toISOString()});
        }
        else{
          if(req.method!=='POST'||req.headers['x-animation-studio']!=='local')throw Error('Open the local Studio.');
          const body=await readJson(req,route==='/api/providers/replicate'?17000000:42000);
          if(route==='/api/providers/key'){await saveKey(body.key,body.free===true);json(res,200,{saved:true});}
          else if(route==='/api/providers/replicate')json(res,200,await replicateVoice(body));
          else if(route==='/api/providers/voice'&&body.free===true){
            const bytes=await narration(body.script,body);
            res.writeHead(200,{'Content-Type':'audio/wav','Cache-Control':'no-store'});res.end(bytes);
          }else throw Error('Confirm free-tier billing before generating narration.');
        }
      }catch(e){json(res,e.httpStatus||400,{error:e.message,retrySeconds:e.retrySeconds||0});}
      return true;
    }
    if(route.startsWith('/api/content/')){
      if(req.headers.origin&&req.headers.origin!=='http://'+host){json(res,403,{error:'Local origin required.'});return true;}
      try{json(res,200,await contentApi(req,route,root));}
      catch(e){json(res,400,{error:e.message});}
      return true;
    }
    if(/^\/api\/stories(?:\/[^/]+)?$/.test(route)){
      if(req.headers.origin && req.headers.origin!=='http://'+host){
        json(res,403,{error:'Open Animation Studio on this computer.'});
        return true;
      }
      try{
        const result=await stories.handle(req,route);
        json(res,req.method==='GET'?200:202,result);
      }catch(error){json(res,400,{error:error.message});}
      return true;
    }
    if(req.method==='GET'&&route==='/api/health'){json(res,200,{app:'animation-studio',version,root});return true;}
    if(req.method==='GET'&&route==='/api/projects'){json(res,200,await projects());return true;}
    if(req.method==='GET'&&route==='/api/current-job'){json(res,200,running?publicJob(jobs.get(running)):null);return true;}
    if(req.method==='GET'&&route.startsWith('/api/jobs/')){const job=jobs.get(route.slice('/api/jobs/'.length));json(res,job?200:404,job?publicJob(job):{error:'Render job not found.'});return true;}
    if(req.method==='POST'&&route==='/api/render'){
      if(req.headers.origin&&req.headers.origin!==`http://${host}`){json(res,403,{error:'Request must originate in the local studio.'});return true;}
      try{json(res,202,await startRender(await readJson(req)));}catch(error){json(res,400,{error:error.message});}return true;
    }
    json(res,404,{error:'Unknown local API route.'});return true;
  };
}
