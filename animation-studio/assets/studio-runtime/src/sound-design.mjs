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

export async function addEffects(root,project,job){
  const options=job.brief.sound;
  if(!options||options.mode==='off')return;
  const manual=options.manual;
  if(manual.some(c=>c.start>=job.duration))throw Error('A custom cue is past the last frame. Move it earlier.');
  const automatic=options.mode==='auto'?scoreEffects(job.lines,job.duration):[];
  const selected=automatic.filter(auto=>!options.muted?.includes(auto.effect)&&!manual.some(m=>m.effect===auto.effect&&Math.abs(m.start-auto.start)<1.5));
  const files=new Map();
  for(const cue of [...manual,...selected]){
    if(!files.has(cue.effect)){
      const id='foley-'+cue.effect;
      const source=path.join(root,'src','foley',cue.effect+'.wav');
      const bytes=await readFile(source);
      const asset={id,originalName:library[cue.effect],kind:'sfx',path:'intake/'+id+'.wav',
        duration:bytes.readUInt32LE(bytes.indexOf('data')+4)/bytes.readUInt32LE(28),sha256:createHash('sha256').update(bytes).digest('hex'),effect:cue.effect};
      await copyFile(source,path.join(project,asset.path));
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
