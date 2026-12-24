import { chromium } from 'playwright';
import { mkdir, readFile, writeFile, readdir, unlink } from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { serve, ROOT } from './server.mjs';
import { cameraPresets } from './catalog.js';
import { writeSrt } from './subtitles.js';
import { validateAudioFile,audioArguments } from './audio.js';

const argv=process.argv.slice(2);
const python=process.env.STUDIO_PYTHON || (process.platform==='win32'?'python':'python3');
function arg(name,fallback) {const i=argv.indexOf(name);return i<0?fallback:argv[i+1];}
const planPath=path.resolve(ROOT,arg('--plan','projects/demo/scene.json'));
const output=path.resolve(ROOT,arg('--out','output/demo'));
const width=Number(arg('--width','540')),height=Number(arg('--height','960'));
if(!Number.isInteger(width)||!Number.isInteger(height)||width<120||height<120||width>2160||height>3840||width%2||height%2) throw new Error('Use even dimensions within 120â€“2160 Ã— 120â€“3840.');
function withinRoot(p) {const r=path.relative(ROOT,p);return !r.startsWith('..')&&!path.isAbsolute(r);}
if(!withinRoot(planPath)||!withinRoot(output)) throw new Error('Plans and output must be inside the studio folder.');
const plan=JSON.parse(await readFile(planPath,'utf8'));
const stillsOnly=argv.includes('--stills-only');
const voice=arg('--voice',null),music=arg('--music',null),sfx=arg('--sfx',null);
if((music||sfx)&&!voice)throw new Error('Optional music/effects require a supplied voice master.');
const musicLevel=Number(arg('--music-level','0.16')),sfxLevel=Number(arg('--sfx-level','0.28'));
for(const file of [voice,music,sfx])validateAudioFile(file);
if(plan.audioMode==='voiceover'&&!voice&&!stillsOnly) throw new Error('Voiceover mode needs --voice with a real audio file.');
if(plan.audioMode==='silent'&&voice) throw new Error('Silent mode cannot include a voice file. Update the plan first.');
for(const tool of ['ffmpeg','ffprobe']) if(spawnSync(tool,['-version'],{windowsHide:true,stdio:'ignore'}).status!==0) throw new Error(`${tool} is missing.`);
if(voice) {
  const probe=spawnSync('ffprobe',['-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',path.resolve(voice)],{encoding:'utf8',windowsHide:true});
  const duration=Number(probe.stdout);
  if(probe.status!==0||!Number.isFinite(duration)||duration<=0) throw new Error('Cannot measure the supplied voice file.');
  if(!stillsOnly&&Math.abs(duration-Math.round(plan.duration*plan.fps)/plan.fps)>.1) throw new Error(`Voice duration is ${duration}s; match the scene timeline to it before rendering.`);
}
await mkdir(output,{recursive:true});
async function prepareFrames(directory){
  await mkdir(directory,{recursive:true});
  for(const entry of await readdir(directory,{withFileTypes:true}))if(entry.isFile()&&/^f\d{5}\.jpg$/.test(entry.name))await unlink(path.join(directory,entry.name));
}
const {server,url}=await serve();
let browser;
const pageErrors=[];
let page;
function planURL(p) {return url+'/?render=1&w='+width+'&h='+height+'&plan='+encodeURIComponent('/'+path.relative(ROOT,p).split(path.sep).join('/'));}
async function open(p) {await page.goto(planURL(p));await page.waitForFunction(()=>window.ready===true||!!window.studioError,null,{timeout:30000});const error=await page.evaluate(()=>window.studioError||null);if(error)throw new Error(error);}
async function preflight() {
  return page.evaluate(()=>{
    const s=window.studio,results=[];
    for(let f=0;f<s.totalFrames;f+=Math.max(1,Math.floor(s.plan.fps/4))) results.push(s.auditFrame(f));
    results.push(s.auditFrame(s.totalFrames-1));
    return {assets:s.assets,frames:results,failures:results.filter(r=>r.issues.length),validation:s.validatePlan(s.plan)};
  });
}
try {
  const launchOptions={headless:true,args:argv.includes('--gpu') ? ['--ignore-gpu-blocklist'] : ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']};
  if(process.env.STUDIO_BROWSER) launchOptions.executablePath=process.env.STUDIO_BROWSER;
  browser=await chromium.launch(launchOptions);
  page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
  page.on('pageerror',error=>pageErrors.push(String(error)));
  page.on('response',r=>{if(r.status()>=400)pageErrors.push(`HTTP ${r.status()} ${r.url()}`);});
  await open(planPath);
  if(argv.includes('--portraits')){
    for(const [index,actor] of plan.cast.entries()){
      await page.evaluate(id=>{
        const button=[...document.querySelectorAll('#assets button')].find(b=>b.textContent===id);
        if(!button)throw new Error('Actor preview unavailable: '+id);
        button.click();
        window.studio.renderFrame(0);
      },actor.id);
      await page.locator('#stage').screenshot({path:path.join(output,'actor-'+index+'.jpg'),type:'jpeg',quality:90});
      console.log('Portrait '+index);
    }
    await open(planPath);
  }
  let report=await preflight(),resolvedPath=planPath;
  const repairs=[];
  for(let attempt=0;argv.includes('--repair')&&report.failures.length&&attempt<2;attempt++) {
    const affected=new Set(report.failures.filter(f=>f.issues.includes('character-cropped')).map(f=>f.shot));
    if(!affected.size) break;
    for(const s of plan.shots) if(affected.has(s.name)) {
      const base=plan.style ? cameraPresets[s.camera].distance : {close:4.9,medium:6.5,wide:8.2,orbit:8.2}[s.camera];
      const before=s.cameraDistance||base;
      const extent=Math.max(...report.failures.filter(f=>f.shot===s.name).flatMap(f=>Object.values(f.bounds).map(Math.abs)));
      const factor=Math.max(1.15,Math.min(3,extent/.85));
      s.cameraDistance=Number((before*factor).toFixed(2));
      repairs.push({attempt:attempt+1,shot:s.name,change:'cameraDistance',before,after:s.cameraDistance});
    }
    resolvedPath=path.join(output,'resolved-scene.json');
    await writeFile(resolvedPath,JSON.stringify(plan,null,2));await open(resolvedPath);report=await preflight();
  }
  await writeFile(path.join(output,'preflight.json'),JSON.stringify({...report,pageErrors,repairs,planPath:resolvedPath,visualReview:'pending'},null,2));
  if(pageErrors.length||report.failures.length||report.validation.length) throw new Error(`Preflight failed. See ${output}/preflight.json`);
  const shots=plan.shots;
  const stillFrames=[...new Set(shots.flatMap(s=>[Math.round(s.start*plan.fps),Math.round((s.start+s.end)/2*plan.fps),Math.min(Math.round(s.end*plan.fps)-1,Math.round(plan.duration*plan.fps)-1)]))];
  const stillDir=path.join(output,'stills');await prepareFrames(stillDir);
  const samples=[];
  for(const f of stillFrames) {
    const state=await page.evaluate(f=>window.studio.renderFrame(f),f);
    const filename=`f${String(f).padStart(5,'0')}.jpg`;
    await page.locator('#stage').screenshot({path:path.join(stillDir,filename),type:'jpeg',quality:92});
    console.log('Still '+f);
    samples.push({...state,time:f/plan.fps,file:filename});
  }
  await writeFile(path.join(output,'stills.json'),JSON.stringify(samples,null,2));
  const sheet=spawnSync(python,[path.join(ROOT,'src/audit.py'),'--sheet',stillDir,'--out',path.join(output,'preview-sheet.jpg')],{encoding:'utf8',windowsHide:true});
  if(sheet.status!==0) throw new Error(sheet.stderr||sheet.stdout);
  console.log(`Preflight passed: ${report.frames.length} frame samples, ${report.assets.length} assets. Repairs: ${repairs.length}.`);
  console.log(`Preview sheet: ${output}/preview-sheet.jpg`);
  const captionFile=await writeSrt(plan,path.join(output,'captions.srt'));
  if(captionFile)console.log(`Caption file: ${output}/captions.srt`);
  if(!stillsOnly) {
    const frames=path.join(output,'frames');await prepareFrames(frames);
    const total=Math.round(plan.duration*plan.fps);
    for(let f=0;f<total;f++) {
      await page.evaluate(f=>window.studio.renderFrame(f),f);
      await page.locator('#stage').screenshot({path:path.join(frames,`f${String(f).padStart(5,'0')}.jpg`),type:'jpeg',quality:94});
      if(f%Math.max(1,Math.floor(plan.fps/3))===0) console.log(`Rendering ${f}/${total} frames`);
    }
    if(pageErrors.length) throw new Error(pageErrors.join('\n'));
    const mp4=path.join(output,'video.mp4');
    const args=['-hide_banner','-loglevel','error','-y','-framerate',String(plan.fps),'-i',path.join(frames,'f%05d.jpg')];
    args.push(...audioArguments({voice,music,sfx,duration:total/plan.fps,musicLevel,sfxLevel}));
    args.push('-frames:v',String(total),'-c:v','libx264','-preset','fast','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart',mp4);
    console.log('Encoding video');
    const encode=spawnSync('ffmpeg',args,{encoding:'utf8',windowsHide:true});
    if(encode.status!==0) throw new Error(encode.stderr);
    await writeFile(path.join(output,'render.json'),JSON.stringify({planPath:resolvedPath,width,height,fps:plan.fps,frames:total,duration:plan.duration,audioMode:plan.audioMode,captionMode:plan.captions?'visible':'off',captionFile:captionFile?'captions.srt':null,mix:{music:!!music,sfx:!!sfx},repairs,pageErrors,visualReview:'pending'},null,2));
    const qa=spawnSync(python,[path.join(ROOT,'src/audit.py'),'--video',mp4,'--plan',resolvedPath,'--width',String(width),'--height',String(height),'--out',path.join(output,'qa.json')],{encoding:'utf8',windowsHide:true});
    console.log(qa.stdout);
    if(qa.status!==0) throw new Error(qa.stderr||'Encoded video QA failed; inspect qa.json');
    console.log(`Finished: ${mp4}`);
  }
} finally {
  await browser?.close();
  await new Promise(resolve=>server.close(resolve));
}
