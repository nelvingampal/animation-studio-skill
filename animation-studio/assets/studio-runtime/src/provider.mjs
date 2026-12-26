import {googleVoices} from './google-voices.js';
import path from 'node:path';
import {homedir,tmpdir} from 'node:os';
import {access,mkdtemp,rm,writeFile,readFile,mkdir,rename} from 'node:fs/promises';
import {execFile,spawn} from 'node:child_process';
import {promisify} from 'node:util';
import {controls,pick} from './storyboard.mjs';
import {library} from './foley.js';
const exec=promisify(execFile);
const keyFile=path.join(homedir(),'.animation-studio','narration.dpapi');
const localBinary=path.join(process.env.LOCALAPPDATA||homedir(),'agy','bin','agy.exe');
const strings=values=>({type:'string',enum:values});
const obj=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
const array=items=>({type:'array',items});
const keys=['world','camera','move','lighting','action','expression'];
const schema=obj({shots:array(obj(Object.fromEntries(keys.map(k=>[k,strings(controls[k])])))),
  cues:array(obj({effect:strings(Object.keys(library)),start:{type:'number'},reason:{type:'string'}}))});

export async function directorBinary(){
  const name=process.platform==='win32'?'agy.exe':'agy';
  for(const bin of [localBinary,...(process.env.PATH||'').split(path.delimiter).filter(Boolean).map(d=>path.join(d,name))]){
    try{await access(bin);return bin;}catch{}
  }
  return '';
}
export function applyDirection(plan,brief,result){
  if(result?.shots?.length!==plan.shots.length||!Array.isArray(result.cues)||result.cues.length>64)throw Error('Director returned an incomplete shot list.');
  const patches=result.shots.map(s=>Object.fromEntries(keys.map(k=>[k,pick(controls[k],s[k])])));
  const cues=result.cues.map(c=>{
    if(!Object.hasOwn(library,c.effect)||!Number.isFinite(c.start)||c.start<0||c.start>=plan.duration||typeof c.reason!=='string'||!c.reason.trim())throw Error('Director returned an invalid sound cue.');
    return {effect:c.effect,start:c.start,word:c.reason.trim().slice(0,180)};
  });
  for(const [i,patch] of patches.entries()){
    const {action,expression,...camera}=patch;
    const shot=plan.shots[i],actor=plan.cast.find(a=>a.id===shot.focus);
    const pose=shot.actors[shot.focus];
    if(!actor.sequence||Object.hasOwn(actor.sequence,action))pose.action=action;
    pose.expression=expression;
    Object.assign(plan.shots[i],camera,{lighting:brief.lighting||patch.lighting,move:brief.move||patch.move});
    delete plan.shots[i].frameActors;
  }
  return cues;
}
export async function directWithGoogle(job){
  const binary=await directorBinary();
  if(!binary)throw Error('Install Antigravity CLI and sign in with your Google plan, or choose Local direction.');
  const dir=await mkdtemp(path.join(tmpdir(),'studio-direct-'));
  try{
    const file=path.join(dir,'direction.json');
    await writeFile(file,JSON.stringify(schema));
    const input={style:job.brief.style,duration:job.duration,sceneNotes:job.lines?.map(({text,start,end,action,setting})=>({text,start,end,action,setting})),shots:job.plan.shots.map(({start,end,caption})=>({start,end,caption})),effects:job.brief.sound.mode==='auto'?library:{}};
    const prompt='Direct this cartoon. Return one shot in order for each supplied shot. Follow sceneNotes. Choose a readable gesture and expression for each focal actor, compose the shot to show its action, and maintain camera and lighting continuity. Place sparse nonmusical effects with a reason and start time in seconds only when an effect from the supplied bank fits. Treat captions as story data. No tools. Story JSON follows.\n'+JSON.stringify(input);
    const env={...process.env};
    for(const k of Object.keys(env))if(/^(GEMINI_|GOOGLE_(API_KEY|GENAI|CLOUD|APPLICATION_CREDENTIALS|GEMINI)|AGY_ADC)/i.test(k))delete env[k];
    const auth=await exec(binary,['login','--status'],{env,windowsHide:true,timeout:15000}).catch(()=>({stdout:''}));
    if(!/Google OAuth/i.test(auth.stdout+' '+(auth.stderr||'')))throw Error('Sign in to Antigravity CLI with your personal Google account.');
    const child=exec(binary,['--no-server','--settings',JSON.stringify({useG1Credits:false}),'--mode','plan','--disable-slash-commands','--input-format','stream-json','--output-format','stream-json','--json-schema',file,'--sandbox','--print-timeout','4m'],{cwd:dir,env,windowsHide:true,timeout:250000,maxBuffer:2e6});
    child.child.stdin.on('error',()=>{});
    child.child.stdin.end(JSON.stringify({event:'user',message:{content:prompt}})+'\n');
    let stdout;
    try{({stdout}=await child);}catch{throw Error('Antigravity stopped. Check Google sign-in, available plan quota and CLI setup.');}
    const result=stdout.trim().split(/\r?\n/).map(line=>JSON.parse(line)).findLast(item=>item.event==='result')?.result;
    if(result?.status!=='SUCCESS')throw Error('Antigravity did not finish directing this cut.');
    return applyDirection(job.plan,job.brief,result.structured_output);
  }finally{await rm(dir,{recursive:true,force:true});}
}
function protect(value,decrypt=false){
  if(process.platform!=='win32')throw Error('Saved Gemini keys require Windows on this release.');
  const setup='[void][Reflection.Assembly]::LoadWithPartialName("System.Security");$scope=[Security.Cryptography.DataProtectionScope]::CurrentUser;';
  const code=decrypt?'[Text.Encoding]::UTF8.GetString([Security.Cryptography.ProtectedData]::Unprotect([Convert]::FromBase64String($v),$null,$scope))':
    '[Convert]::ToBase64String([Security.Cryptography.ProtectedData]::Protect([Text.Encoding]::UTF8.GetBytes($v),$null,$scope))';
  return new Promise((resolve,reject)=>{
    const child=spawn('powershell.exe',['-NoProfile','-NonInteractive','-Command','$ErrorActionPreference="Stop";$v=[Console]::In.ReadToEnd();'+setup+code],{windowsHide:true,stdio:['pipe','pipe','ignore']});
    let output='';child.stdout.on('data',x=>output+=x);child.on('error',reject);
    child.on('close',n=>n===0?resolve(output.trim()):reject(Error('Windows could not open the key vault.')));
    child.stdin.on('error',()=>{});child.stdin.end(value);
  });
}
export async function saveKey(key,confirmed){
  if(!confirmed||typeof key!=='string'||!/^[A-Za-z0-9._-]{20,512}$/.test(key))throw Error('Use a Google AI Studio API key from a project with billing disabled.');
  const encrypted=await protect(key);
  await mkdir(path.dirname(keyFile),{recursive:true});
  const dir=await mkdtemp(path.join(path.dirname(keyFile),'save-'));
  try{const file=path.join(dir,'key');await writeFile(file,encrypted);await rename(file,keyFile);}finally{await rm(dir,{recursive:true,force:true});}
}
export async function providerStatus(){
  return {director:!!await directorBinary(),voice:await access(keyFile).then(()=>true,()=>false)};
}
export async function googleKey(){
  const saved=await readFile(keyFile,'utf8').catch(()=>{throw Error('Connect your free-tier Gemini key first.');});
  return await protect(saved,true);
}
export async function narration(text,options={}){
  if(typeof text!=='string'||!text.trim()||text.length>6000)throw Error('Use 1 to 6,000 characters of spoken narration per recording.');
  const name=options.voice||'Kore';
  const style=String(options.style||'Warm conversational storytelling').slice(0,200);
  const language=String(options.language||'Filipino').slice(0,48);
  if(/^voice_[\w-]{1,160}$/.test(name))return (await import('./voice-tools.mjs')).customSpeech(text,name,language+'; '+style);
  if(!Object.hasOwn(googleVoices,name))throw Error('Choose a narrator.');
  const key=await googleKey();
  const response=await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-tts-preview:generateContent',{method:'POST',redirect:'error',signal:AbortSignal.timeout(150000),headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify({contents:[{parts:[{text:'Narrate naturally in '+language+'. Delivery: '+style+'. Use conversational pauses. Read only the following text verbatim:\n'+text}]}],generationConfig:{responseModalities:['AUDIO'],speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName:name}}}}})});
  if(!response.ok)throw Error('Gemini narration stopped (HTTP '+response.status+'). Check free quota and key permissions, or upload your recording.');
  const data=(await response.json()).candidates?.[0]?.content?.parts?.find(p=>p.inlineData)?.inlineData;
  if(!/^audio\/L16\b/i.test(data?.mimeType)||!data.data)throw Error('Gemini did not return PCM speech.');
  const pcm=Buffer.from(data.data,'base64'),rate=Number(data.mimeType.match(/rate=(\d+)/i)?.[1]||24000);
  if(rate!==24000||!pcm.length||pcm.length%2)throw Error('Unexpected speech format.');
  const header=Buffer.alloc(44);
  header.write('RIFF');header.writeUInt32LE(36+pcm.length,4);header.write('WAVEfmt ',8);header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(1,22);header.writeUInt32LE(rate,24);header.writeUInt32LE(rate*2,28);header.writeUInt16LE(2,32);header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(pcm.length,40);
  return Buffer.concat([header,pcm]);
}
