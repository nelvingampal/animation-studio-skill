import * as catalog from './catalog.js';

const {styles,actions,expressions,worlds,cameraPresets,directions,cameraMoves,hairStyles,outfits}=catalog;
const cameras=Object.keys(cameraPresets).filter(k=>k!=='insert');
const lights=Object.keys(directions);
const colors=['#379c9a','#df794b','#7962be','#e6ac4a'];
const locales=[
  /street|daan|kalsada|kalye|labas/i,/bahay|kwarto|kuwarto|room|kusina|home/i,
  /basketbol|basketball|court/i,/school|paaralan|classroom|eskwela/i,
  /market|palengke|tindahan/i,/opisina|office|workplace/i,/terminal|bus stop|sakayan/i
];
const gestures=[
  [/tumakbo|takbo|ran\b|running/i,13,7],[/lakad|walk|naglakbay/i,1,0],
  [/kaway|kuma?way|wave|kumusta|hello/i,2,1],[/turo|pointed/i,3,7],[/iyak|luha|umiyak|cried|tears/i,16,3],
  [/tawa|tumawa|laughed|ngiti|smil|graduate|panalo|won\b/i,7,1],
  [/lungkot|malungkot|sad|bigo/i,6,3],[/gulat|surpris|bigla|[?!]/i,5,2],
  [/isip|taka|thought|wonder/i,17,5],[/sabi|wika|said|sagot|:/i,4,0]
];

export const controls={world:worlds,camera:cameras,move:cameraMoves,lighting:lights,
  action:actions,expression:expressions,hairStyle:hairStyles,outfit:outfits};
export function pick(values,value){
  if(!values.includes(value))throw new Error('Unsupported choice: '+String(value).slice(0,50));
  return value;
}

function castNames(script){
  const names=new Set();
  const speakers=script.matchAll(/(?:^|\n)\s*([\p{L}][\p{L} .'-]{0,22})\s*:/gu);
  for(const match of speakers)names.add(match[1].trim());
  for(const match of script.matchAll(/\b(?:si|ni|kay|sina|kina|ako si)\s+(\p{Lu}[\p{L}-]+)|\b(Nanay|Tatay|Lola|Lolo|Mama|Papa|Kuya|Ate|Anak|Milo|Mara|Ina)\b/gu)){
    names.add(match[1]||match[2]);
  }
  if(!names.size)names.add('Bida');
  return [...names].slice(0,4);
}

export function castFor(script,template){
  const names=castNames(script);
  if(styles[template.style].sequence){
    return template.cast.slice(0,names.length).map((actor,i)=>({...actor,name:names[i]}));
  }
  return names.map((name,i)=>{
    const elder=/lola|lolo|grand/i.test(name);
    return {id:'lead'+i,name,shirt:colors[i],trousers:'#344064',skin:['#d89b68','#c28460','#e5b17e','#ad7254'][i],
      hair:'#352334',hairStyle:elder?hairStyles[4]:/mama|ina|nanay/i.test(name)?hairStyles[2]:hairStyles[i],
      outfit:/school|paaralan|estudyante/i.test(script)&&i===0?outfits[1]:outfits[0],scale:elder?1:i===0?.93:1};
  });
}

// Group aligned phrases into shots. Keep cue boundaries and text separate from camera edits.
export function timedLines(script,duration,cues){
  if(cues?.length)return cues;
  const phrases=script.match(/[^\n.!?]+[.!?]*|[.!?]+/g)?.flatMap(line=>{
    const words=line.trim().split(/\s+/).filter(Boolean),parts=[];
    for(let i=0;i<words.length;i+=8)parts.push(words.slice(i,i+8).join(' '));
    return parts;
  })||[];
  const weight=phrases.reduce((n,line)=>n+line.length,0);
  let cursor=0;
  return phrases.map((text,index)=>{
    const start=duration*cursor/weight;
    cursor+=text.length;
    return {text,start,end:index===phrases.length-1?duration:duration*cursor/weight};
  });
}

export function direct(brief,cast,cues,duration){
  const shots=[];
  let world=worlds[0],lighting=brief.lighting||lights[0];
  const groups=[];
  for(const cue of cues){
    const last=groups.at(-1);
    if(last&&cue.start-last.start<1.2&&!/^[\p{L} .'-]{1,23}\s*:/u.test(cue.text))last.text+=' '+cue.text;
    else groups.push({...cue});
  }
  for(const [index,group] of groups.entries()){
    const spoken=group.text;
    const text=[spoken,group.action,group.setting].filter(Boolean).join(' ');
    const found=locales.findIndex(pattern=>pattern.test(text));
    if(found>=0)world=worlds[found];
    if(!brief.lighting){
      if(/gabi|night|madilim/i.test(text))lighting=lights[2];
      else if(/hapon|sunset|takipsilim/i.test(text))lighting=lights[1];
      else if(found>=0)lighting=[1,3,5].includes(found)?lights[3]:lights[0];
    }
    const speaker=cast.find(a=>text.toLowerCase().startsWith(a.name.toLowerCase()+':'));
    const actor=speaker||cast.find(a=>text.toLowerCase().includes(a.name.toLowerCase()))||cast[index%cast.length];
    const [,act,mood]=gestures.find(([pattern])=>pattern.test(text))||[null,4,0];
    const wide=index===0||act===1||act===13;
    const actors={[actor.id]:{x:0,z:0,action:actions[act],expression:expressions[mood]}};
    if(wide&&cast.length>1){
      const other=cast.find(a=>a.id!==actor.id);
      actors[actor.id].x=-.55;
      actors[other.id]={x:.63,z:-.2,action:actions[15],expression:expressions[0]};
    }
    for(const [id,pose] of Object.entries(actors)){
      const sprites=cast.find(a=>a.id===id).sequence;
      if(sprites&&!sprites[pose.action]){
        pose.action=sprites[actions[4]]?actions[4]:actions[0];
      }
    }
    const camera=wide?cameras[1]:mood||index===groups.length-1?cameras[3]:cameras[2];
    const move=brief.move||cameraMoves[index%2?1:2];
    const first=index===0?0:group.start;
    const last=groups[index+1]?.start??duration;
    const beats=Math.max(1,Math.ceil((last-first)/6));
    for(let n=0;n<beats;n++){
      const shot={name:'shot-'+(shots.length+1),start:shots.at(-1)?.end||0,end:n===beats-1?last:first+(last-first)*(n+1)/beats,
        world,lighting,camera:n%2?cameras[2]:camera,move,actors:structuredClone(actors),focus:actor.id,caption:spoken};
      if(wide)shot.frameActors=Object.keys(actors);
      shots.push(shot);
    }
  }
  return {style:brief.style,lighting:shots[0].lighting,shadowQuality:brief.shadows,fps:brief.fps,
    duration,cast,shots,captions:brief.captions,audioMode:brief.audio?'voiceover':'silent',
    ...(brief.captions?{subtitles:cues}:{})};
}

export function placeSound(assets,shots,duration){
  let effect=0;
  return assets.map(asset=>{
    const music=asset.kind==='music';
    const start=music?0:shots[effect++%shots.length].start;
    return {asset:asset.id,start,end:Math.min(duration,start+asset.duration),gain:music?.14:.32};
  });
}

export function revise(plan,cues,edits){
  if(!edits||edits.cast?.length!==plan.cast.length||edits.shots?.length!==plan.shots.length||edits.audio?.length!==cues.length)
    throw new Error('The storyboard changed. Open the latest version.');
  for(const [i,actor] of plan.cast.entries()){
    const patch=edits.cast[i];
    if(!actor.sequence){
      if(!/^#[a-f0-9]{6}$/i.test(patch.shirt))throw new Error('Choose a shirt color.');
      actor.shirt=patch.shirt;
      actor.hairStyle=pick(hairStyles,patch.hairStyle);
      actor.outfit=pick(outfits,patch.outfit);
    }
  }
  for(const [i,shot] of plan.shots.entries()){
    const patch=edits.shots[i];
    for(const key of ['world','camera','move','lighting'])shot[key]=pick(controls[key],patch[key]);
    const pose=shot.actors[shot.focus];
    const frames=plan.cast.find(a=>a.id===shot.focus).sequence;
    pose.action=pick(frames?Object.keys(frames):actions,patch.action);
    pose.expression=pick(expressions,patch.expression);
    if(cameraPresets[shot.camera].framing!=='full')delete shot.frameActors;
  }
  for(const [i,cue] of cues.entries()){
    const {start,gain}=edits.audio[i];
    if(!Number.isFinite(start)||start<0||start>=plan.duration||!Number.isFinite(gain)||gain<0||gain>1)
      throw new Error('Check sound timing and volume.');
    cue.end=Math.min(plan.duration,start+(cue.sourceLength??(cue.end-cue.start)));
    if(cue.fadeOut)cue.fadeOut=Math.min(.04,(cue.end-start)/2);
    cue.start=start;
    cue.gain=gain;
  }
}
