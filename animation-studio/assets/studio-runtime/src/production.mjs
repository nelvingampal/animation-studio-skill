import {directWithGoogle} from './provider.mjs';
import {reviewCut} from './content-api.mjs';
import {soundBrief,addEffects,editEffects} from './sound-design.mjs';
import path from 'node:path';
import {mkdir,readFile,writeFile,rename,rm,readdir,copyFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {randomUUID,createHash} from 'node:crypto';
import {styles} from './catalog.js';
import {castFor,controls,direct,placeSound,timedLines,revise,pick} from './storyboard.mjs';

const python=process.env.STUDIO_PYTHON||(process.platform==='win32'?'python':'python3');
const maxUpload=96*1024*1024;
const validId=/^web-[a-f0-9-]{36}$/;
const jsonFile=async file=>JSON.parse(await readFile(file,'utf8'));
const writeJson=(file,data)=>writeFile(file,JSON.stringify(data,null,2),'utf8');

function run(root,command,args,onLine=()=>{}){
  return new Promise((resolve,reject)=>{
    const child=spawn(command,args,{cwd:root,windowsHide:true,stdio:['ignore','pipe','pipe'],
      env:{...process.env,PYTHONUTF8:'1'}});
    let log='',partial='';
    const collect=chunk=>{
      const lines=(partial+chunk).split(/\r?\n/);
      partial=lines.pop();
      for(const line of lines)onLine(line);
      log=(log+chunk).slice(-5000);
    };
    for(const stream of [child.stdout,child.stderr]){
      stream.setEncoding('utf8');
      stream.on('data',collect);
    }
    child.on('error',reject);
    child.on('close',status=>{
      if(status===0)resolve(log.trim());
      else reject(new Error(log.trim().split('\n').filter(Boolean).slice(-5).join('\n')||'Process failed: '+command));
    });
  });
}

async function upload(req){
  if(!req.headers['content-type']?.startsWith('multipart/form-data;'))throw Error('Choose the story files again.');
  const size=Number(req.headers['content-length']);
  if(!size||size>maxUpload)throw Error('Upload up to 96 MB per project.');
  const data=await new Request('http://localhost/',{method:'POST',headers:{'Content-Type':req.headers['content-type']},body:req,duplex:'half'}).formData();
  const script=String(data.get('script')||'').replaceAll('\r\n','\n').trim();
  if(!script||script.length>30000||!/\p{L}|\d/u.test(script))throw Error('Paste a script with up to 30,000 characters.');
  const style=pick(Object.keys(styles),data.get('styles'));
  const target=Number(data.get('target')||0);
  if(!Number.isFinite(target)||target<0||target>300)throw Error('Use up to 5 minutes per production.');
  const choice=(name,values)=>pick(values,data.get(name));
  const dimensions=choice('resolution',['270','540','720','1080']);
  const side=Number(dimensions),long=side*16/9;
  const shape=choice('format',['vertical','horizontal','square']);
  const [width,height]=shape==='vertical'?[side,long]:shape==='horizontal'?[long,side]:[side,side];
  const brief={title:String(data.get('title')||'').trim().slice(0,70)||script.split(/\s+/).slice(0,6).join(' '),
    target,style,lighting:choice('lighting',['',...controls.lighting]),move:choice('move',['',...controls.move]),
    shadows:choice('shadows',['draft','standard','high']),captions:data.get('captions')==='on',
    fps:Number(choice('fps',['12','24','30'])),width,height};
  const authoring=JSON.parse(String(data.get('authorTiming')||'null'));
  if(authoring){
    if(!Array.isArray(authoring.lines)||!authoring.lines.length||authoring.lines.length>200)throw Error('Check the finalized narration segments.');
    let end=0;
    for(const line of authoring.lines){
      if(line.start!==end||typeof line.text!=='string'||!line.text.trim()||!Number.isFinite(line.end)||line.end<=end||line.end>300)
        throw Error('Check the finalized script timecodes.');
      end=line.end;
    }
    if((data.get('voice')||!target||Math.abs(end-target)<.01) &&
        authoring.lines.map(l=>l.text.trim()).join('\n')===script){
      if(!data.get('voice'))brief.target=end;
      brief.scriptCues=authoring.lines.map(({text,start,end,scene})=>({
        text,start,end,action:String(scene?.action??'').slice(0,550),setting:String(scene?.setting??'').slice(0,550)
      }));
    }
  }
  brief.narrationTimed=data.get('narrationTimed')==='on';
  brief.googleDirector=data.get('director')==='google';
  brief.codexReview=data.get('reviewCut')==='on';
  brief.sound=soundBrief(data);
  const files=[];
  for(const kind of ['voice','music','sfx']){
    if(kind==='sfx'&&brief.sound.mode==='off')continue;
    const uploads=data.getAll(kind).filter(f=>f.size);
    if(uploads.length>(kind==='voice'?1:12))throw Error('Use one voice recording and up to 12 files per additional track type.');
    for(const [i,file] of uploads.entries()){
      const ext=path.extname(file.name).toLowerCase();
      if(!['.wav','.mp3','.m4a','.mp4','.aac','.ogg','.flac','.opus','.webm'].includes(ext))throw Error('Unsupported audio file: '+file.name);
      files.push({kind,file,filename:kind+'-'+(i+1)+ext});
    }
  }
  brief.customDuration=brief.target>0;
  if(!files.some(f=>f.kind==='voice')&&!brief.target){
    brief.target=Math.max(3,Math.ceil(script.split(/\s+/).length/2.4));
    if(brief.target>300)throw Error('For script pacing, split stories longer than 5 minutes into separate projects.');
  }
  brief.audio=files.length>0;
  return {script,brief,files};
}

async function prepare(root,folder,id,{script,files,brief}){
  const stage=path.join(root,'output',id,'sources');
  await mkdir(stage,{recursive:true});
  const textFile=path.join(stage,'script.txt');
  await writeFile(textFile,script);
  const voice=files.find(f=>f.kind==='voice');
  const args=['scripts/prepare-brief.py','--script',textFile,'--slug',id,'--style',brief.style,'--fps',String(brief.fps)];
  if(brief.target)args.push('--duration',String(brief.target));
  const audioAssets=[];
  for(const source of files){
    const full=path.join(stage,source.filename);
    const bytes=Buffer.from(await source.file.arrayBuffer());
    await writeFile(full,bytes);
    const length=Number(await run(root,'ffprobe',['-v','error','-protocol_whitelist','file,pipe','-select_streams','a:0','-show_entries','stream=codec_type:format=duration','-of','csv=p=0',full]).then(s=>{
      if(!s.includes('audio'))throw Error('Missing audio stream: '+source.file.name);
      return s.split(/\r?\n/).at(-1);
    }));
    if(!Number.isFinite(length)||length<=0)throw Error('Cannot read audio duration. Try WAV or MP3.');
    if(source.kind==='voice'&&length>(brief.target||300)+.00001)
      throw Error('Your voice lasts '+length.toFixed(2)+'s. Choose Match audio or a longer timeline, up to 300s.');
    args.push(source.kind==='voice'?'--audio':'--'+source.kind,full);
    if(source!==voice)audioAssets.push({id:source.filename.split('.')[0],originalName:source.file.name,
      duration:length,kind:source.kind,path:'intake/'+source.filename,sha256:createHash('sha256').update(bytes).digest('hex')});
  }
  if(voice){
    await run(root,python,args);
    const intake=await jsonFile(path.join(folder,'intake.json'));
    const timing=await jsonFile(path.join(folder,intake.timing));
    for(const [index,asset] of intake.audioAssets.entries())asset.originalName=audioAssets[index].originalName;
    return {duration:intake.duration,assets:intake.audioAssets,cues:brief.narrationTimed&&brief.scriptCues?brief.scriptCues:timing.subtitles,method:brief.narrationTimed&&brief.scriptCues?'Measured narration per scene':timing.method,
      review:brief.narrationTimed&&brief.scriptCues?false:timing.reviewRequired,voice:voice.file.name};
  }
  await mkdir(path.join(folder,'intake'),{recursive:true});
  await copyFile(textFile,path.join(folder,'intake','script.txt'));
  for(const source of files)await copyFile(path.join(stage,source.filename),path.join(folder,'intake',source.filename));
  if(!brief.customDuration){
    brief.target=Math.max(brief.target,...audioAssets.map(a=>a.duration));
    if(brief.target>300)throw Error('Choose a target up to 5 minutes or supply a shorter mix.');
  }
  const duration=Math.ceil(brief.target*brief.fps)/brief.fps;
  await writeJson(path.join(folder,'intake.json'),{duration,audioAssets,measuredAudioDuration:0,narration:null,audioMode:'silent'});
  return {duration,assets:audioAssets,cues:brief.scriptCues,method:brief.scriptCues?'Content Studio timecodes':'Script pacing',review:false};
}

// Preserve the recorded timecodes and attach unspoken directions by relative word position.
function attachScenes(beats,lines){
  const size=cue=>cue.text.trim().split(/\s+/).length;
  const total=items=>items.reduce((sum,cue)=>sum+size(cue),0);
  const scripted=total(beats),recorded=total(lines);
  let index=0,cursor=0,offset=0;
  for(const cue of beats){
    while(index<lines.length-1&&(cursor+size(lines[index]))/recorded<=offset/scripted){
      cursor+=size(lines[index++]);
    }
    if(cue.action||cue.setting)Object.assign(lines[index],{action:cue.action,setting:cue.setting});
    offset+=size(cue);
  }
}

function publicPlan(plan,cues,assets,lines){
  const cast=plan.cast.map(({id,name,shirt,hairStyle,outfit,sequence})=>({id,name,shirt,hairStyle,outfit,drawn:!!sequence,clips:sequence?Object.keys(sequence):null}));
  const shots=plan.shots.map(s=>({name:s.name,start:s.start,end:s.end,world:s.world,lighting:s.lighting,
    camera:s.camera,move:s.move,focus:s.focus,action:s.actors[s.focus].action,expression:s.actors[s.focus].expression,caption:s.caption}));
  const audio=cues.map(c=>{
    const asset=assets.find(a=>a.id===c.asset);
    return {...c,name:asset.originalName,kind:asset.kind,effect:asset.effect};
  });
  return {cast,shots,audio,lines};
}

export function productionApi(root,legacyBusy){
  const jobs=new Map();
  let active=null;
  const folder=id=>path.join(root,'projects',id);
  const record=id=>path.join(folder(id),'workspace.json');
  async function lookup(id){
    if(!validId.test(id))throw Error('Invalid production ID.');
    if(jobs.has(id))return jobs.get(id);
    const job=await jsonFile(record(id));
    if(job.status==='running'){
      job.status='failed';
      job.error='Local server restarted before delivery. Start a new render from your saved shots.';
    }
    return job;
  }
  async function persist(job){
    const temp=record(job.id)+'.tmp';
    await writeJson(temp,job);
    await rename(temp,record(job.id));
  }
  function phase(job,index,message){
    job.step=index;
    job.message=message;
    job.events.push({time:Date.now(),message});
  }
  async function produce(job,source,patches){
    const dir=folder(job.id);
    const version='v'+job.revision;
    const out=path.join(root,'output',job.id,version);
    try{
      const {brief}=job;
      if(source){
        const result=await prepare(root,dir,job.id,source);
        await rm(path.join(root,'output',job.id,'sources'),{recursive:true,force:true});
        if(result.duration>300)throw Error('Use up to 5 minutes per production.');
        const template=await jsonFile(path.join(root,'projects','styles',brief.style,'scene.json'));
        const cast=castFor(source.script,template);
        job.duration=result.duration;
        job.voice=result.voice;
        job.method=result.method;
        job.review=result.review;
        job.total=Math.round(result.duration*brief.fps);
        phase(job,1,'Building '+cast.map(a=>a.name).join(', ')+' in '+styles[brief.style].label);
        job.cast=cast.map(a=>({id:a.id,name:a.name,shirt:a.shirt}));
        const lines=timedLines(source.script,job.duration,result.cues);
        if(!lines.length)throw Error('Add at least one spoken line.');
        if(result.voice&&brief.scriptCues)attachScenes(brief.scriptCues,lines);
        job.plan=direct(brief,cast,lines,job.duration);
        job.assets=result.assets;
        phase(job,2,'Timing: '+result.method+' / '+lines.length+' phrases in '+result.duration.toFixed(2)+'s');
        job.lines=lines;
        job.cues=placeSound(result.assets,job.plan.shots,job.duration);
        let directed;
        if(brief.googleDirector){
          phase(job,2,'Antigravity is directing shots, lighting and Smart FX');
          directed=await directWithGoogle(job);
        }
        await addEffects(root,dir,job,directed);
        phase(job,2,job.effects?job.effects+' auto effects matched to the story':'No auto effects added');
      }
      if(patches){
        await editEffects(root,dir,job.assets,job.cues,patches,job.duration);
        job.brief.audio=!!job.voice||job.cues.length>0;
        if(!job.brief.audio)job.plan.audioMode='silent';
      }
      const plan=job.plan;
      job.board=publicPlan(plan,job.cues,job.assets,job.lines);
      phase(job,2,plan.shots.length+' shots staged • '+job.cues.length+' audio cues');
      await mkdir(out,{recursive:true});
      const scene=path.join(dir,'scene.json');
      await writeJson(scene,plan);
      await writeJson(path.join(dir,'sound-plan.json'),{cues:job.cues});
      await writeJson(path.join(out,'scene.json'),plan);
      await writeJson(path.join(out,'sound-plan.json'),{cues:job.cues});
      await persist(job);
      const args=['src/render.mjs','--plan',scene,'--out',out,'--width',String(brief.width),'--height',String(brief.height),'--repair','--portraits'];
      if(brief.audio){
        phase(job,2,'Mixing voice, sound cues and supplied tracks');
        const master=path.join(out,'master.wav');
        await run(root,python,['scripts/mix-sound.py','--project',dir,'--out',master]);
        job.wave=await jsonFile(path.join(out,'peaks.json'));
        args.push('--voice',master);
      }
      phase(job,1,'Drawing character portraits');
      await run(root,process.execPath,args,line=>{
        if(line.startsWith('Portrait ')){
          job.portrait=Number(line.split(' ')[1]);
          phase(job,1,plan.cast[job.portrait].name+' • character ready');
          if(job.portrait===plan.cast.length-1)phase(job,3,'Checking the staged shots');
        }
        const frame=line.match(/Rendering (\d+)\/(\d+) frames/);
        if(frame){
          job.frame=Number(frame[1]);
          if(job.step!==4)phase(job,4,'Rendering animation');
        }
        if(line.startsWith('Still '))job.still=Number(line.split(' ')[1]);
        if(line.startsWith('Preflight passed'))phase(job,3,line);
        if(line==='Encoding video'){
          job.frame=job.total;
          phase(job,5,'Encoding MP4 and checking the final file');
        }
      });
      const qa=await jsonFile(path.join(out,'qa.json'));
      if(qa.technical_status!=='passed')throw Error('Video verification failed. Review the shot settings and retry.');
      job.exports=[...(job.exports||[]),job.revision];
      if(brief.codexReview){
        phase(job,5,'Codex is reviewing the contact sheet, captions and sound cues');
        try{phase(job,5,await reviewCut(job.board,qa,path.join(out,'preview-sheet.jpg')));}
        catch{phase(job,5,'Codex review unavailable. Technical QA passed. Review the export locally.');}
      }
      job.status='done';
      phase(job,6,'MP4 ready • '+qa.frame_count+' frames checked');
    }catch(error){
      job.error=error.message;
      job.status='failed';
      if(!job.plan){
        await rm(path.join(root,'output',job.id,'sources'),{recursive:true,force:true});
      }
    }finally{
      try{if(job.plan)await persist(job);}
      finally{active=null;}
    }
  }
  function start(job,source,patches){
    if(active||legacyBusy())throw Error('Another production is running. Wait for it to finish.');
    active=job.id;
    jobs.set(job.id,job);
    produce(job,source,patches).catch(e=>{job.status='failed';job.error=e.message;});
  }
  const expose=({plan,assets,lines,cues,...job})=>job;
  async function list(){
    const entries=await readdir(path.join(root,'projects'));
    const items=[];
    for(const id of entries.filter(id=>validId.test(id))){
      try{const {brief,status,created,revision}=await lookup(id);items.push({id,title:brief.title,status,created,revision});}catch{}
    }
    if(active&&!items.some(x=>x.id===active)){
      const {brief,status,created,revision}=jobs.get(active);
      items.push({id:active,title:brief.title,status,created,revision});
    }
    return items.sort((a,b)=>b.created-a.created);
  }
  async function handle(req,route){
    const id=route.split('/')[3];
    if(req.method==='GET')return id?expose(await lookup(id)):await list();
    if(req.method!=='POST'||req.headers['x-animation-studio']!=='local')throw Error('Open this production in the local studio.');
    if(id){
      const previous=await lookup(id);
      if(!previous.board||!previous.plan||previous.status==='running')throw Error('Wait for an editable storyboard.');
      let text='';
      req.setEncoding('utf8');
      for await(const chunk of req){text+=chunk;if(text.length>256000)throw Error('Too many edits.');}
      const edits=JSON.parse(text);
      if(edits.revision!==previous.revision)throw Error('Please reopen the latest edit.');
      const plan=structuredClone(previous.plan),cues=structuredClone(previous.cues);
      const lines=structuredClone(previous.lines);
      if(!Array.isArray(edits.lines)||edits.lines.length!==lines.length)throw Error('Reopen the latest caption track.');
      for(const [i,line] of lines.entries()){
        const change=edits.lines[i];
        if(typeof change.text!=='string'||!change.text.trim()||change.text.length>Math.max(500,line.text.length))
          throw Error('Caption '+(i+1)+' needs valid text.');
        line.text=change.text.trim();
      }
      if(plan.captions)plan.subtitles=lines;
      revise(plan,cues,edits);
      const assets=structuredClone(previous.assets);
      const next={...previous,brief:{...previous.brief,audio:!!previous.voice||cues.length>0},assets,wave:null,lines,exports:previous.exports||[previous.revision],step:2,portrait:null,plan,cues,status:'running',revision:previous.revision+1,frame:null,still:null,error:null,events:[]};
      next.board=publicPlan(next.plan,next.cues,next.assets,next.lines);
      phase(next,2,'Applying cast, camera and audio edits');
      start(next,null,edits.audio);
      return expose(next);
    }
    if(active||legacyBusy())throw Error("Wait for the running project to finish.");
    const source=await upload(req);
    const job={id:'web-'+randomUUID(),brief:source.brief,revision:1,created:Date.now(),status:'running',events:[],step:0,frame:null};
    phase(job,0,'Reading script and measuring audio');
    start(job,source);
    return expose(job);
  }
  return {busy:()=>!!active,handle};
}
