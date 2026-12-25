import path from 'node:path';
import {readFile,copyFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {library,scoreEffects} from './foley.js';

export function soundBrief(form){
  const mode=String(form.get('fxMode')||'manual');
  if(!['auto','manual','off'].includes(mode))throw Error('Select a sound effects mode.');
  const gain=Number(form.get('fxVolume')??25)/100;
  if(!Number.isFinite(gain)||gain<0||gain>1)throw Error('Use a sound level between 0 and 100%.');
  const manual=JSON.parse(String(form.get('fxCues')||'[]'));
  if(!Array.isArray(manual)||manual.length>32)throw Error('Use up to 32 custom effects.');
  if(mode==='off')return {mode,gain,manual:[]};
  for(const cue of manual){
    if(!Object.hasOwn(library,cue?.effect)||!Number.isFinite(cue.start)||cue.start<0||cue.start>=300)throw Error('Select an effect and a valid start time.');
  }
  const muted=JSON.parse(String(form.get('fxMuted')||'[]'));
  if(!Array.isArray(muted)||muted.length>Object.keys(library).length||muted.some(id=>!Object.hasOwn(library,id)))throw Error('Invalid muted effects.');
  return {mode,gain,muted,manual:manual.map(({effect,start})=>({effect,start}))};
}

export async function addEffects(root,project,job,directed){
  const options=job.brief.sound;
  if(!options||options.mode==='off')return;
  const manual=options.manual;
  if(manual.some(c=>c.start>=job.duration))throw Error('A custom cue is past the last frame. Move it earlier.');
  const automatic=options.mode==='auto'?(directed??scoreEffects(job.lines,job.duration)):[];
  const selected=automatic.filter(auto=>!options.muted?.includes(auto.effect)&&!manual.some(m=>m.effect===auto.effect&&Math.abs(m.start-auto.start)<1.5));
  const files=new Map();
  for(const cue of [...manual,...selected]){
    if(!files.has(cue.effect)){
      const asset=await copyEffect(root,project,cue.effect);
      files.set(cue.effect,asset);
    }
    const asset=files.get(cue.effect);
    const start=cue.start,end=Math.min(job.duration,start+asset.duration);
    job.cues.push({asset:asset.id,start,end,sourceLength:asset.duration,gain:options.gain,origin:cue.word?'smart':'custom',
      match:cue.word||'',fadeOut:Math.min(.04,(end-start)/2)});
  }
  job.effects=selected.length;
  if(!files.size)return;
  job.assets.push(...files.values());
  job.brief.audio=true;
  job.plan.audioMode='voiceover';
  const intake=path.join(project,'intake.json');
  const doc=JSON.parse(await readFile(intake,'utf8'));
  doc.audioAssets.push(...files.values());
  await writeFile(intake,JSON.stringify(doc,null,2));
}

async function copyEffect(root,project,effect){
  const id='foley-'+effect;
  const source=path.join(root,'src','foley',effect+'.wav');
  const bytes=await readFile(source);
  const asset={id,originalName:library[effect],kind:'sfx',path:'intake/'+id+'.wav',
    duration:bytes.readUInt32LE(bytes.indexOf('data')+4)/bytes.readUInt32LE(28),sha256:createHash('sha256').update(bytes).digest('hex'),effect:effect};
  await copyFile(source,path.join(project,asset.path));
  return asset;
}

export async function editEffects(root,project,assets,cues,patches,duration){
  let added=false;
  for(let i=cues.length-1;i>=0;i--){
    const cue=cues[i],patch=patches[i],old=assets.find(a=>a.id===cue.asset);
    if(!old?.effect)continue;
    if(patch.remove===true){cues.splice(i,1);continue;}
    if(!patch.effect||old.effect===patch.effect)continue;
    if(!Object.hasOwn(library,patch.effect))throw Error('Choose a built-in effect.');
    let asset=assets.find(a=>a.effect===patch.effect);
    if(!asset){
      asset=await copyEffect(root,project,patch.effect);
      assets.push(asset);
      added=true;
    }
    Object.assign(cue,{asset:asset.id,sourceLength:asset.duration,end:Math.min(duration,cue.start+asset.duration),origin:'custom',match:''});
  }
  if(!added)return;
  const intake=path.join(project,'intake.json');
  const doc=JSON.parse(await readFile(intake,'utf8'));
  doc.audioAssets=assets;
  await writeFile(intake,JSON.stringify(doc,null,2));
}
