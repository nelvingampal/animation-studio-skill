import {voiceKey} from './suite-narration.js';
import {voiceOptions} from './google-voices.js';
import {soundDesk} from './transfer.js';
import {styles} from './catalog.js';
import {controls} from './storyboard.mjs';
import {connect} from './workspace.js';

const get=id=>document.getElementById(id);
const form=get('choices');
for(const [value,label] of voiceOptions)get('narrator').add(new Option(label,value));
get('narrator').value='Charon';
const label=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
const icons={
  studio:'M3 10h18v10H3z M3 10l-1-5 18-3 1 5-18 3 M7 4l4 4 M14 3l4 4 M10 13l4 2-4 2z',
  folder:'M3 5h7l2 2h9v13H3z M3 10h18',
  play:'M6 4l13 8-13 8z',sliders:'M3 6h9m4 0h5M3 12h3m4 0h11M3 18h10m4 0h4 M12 4v4h4V4z M6 10v4h4v-4z M13 16v4h4v-4z',
  mic:'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0z M5 10a7 7 0 0 0 14 0 M12 17v4M9 21h6',
  music:'M9 17V5l11-2v12 M9 9l11-2 M9 17a3 2.5 0 1 0 0 .1 M20 15a3 2.5 0 1 0 0 .1',
  sfx:'M3 11v2m4-6v10m5-14v18m5-14v10m4-6v2'
};
function icon(name){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const line=document.createElementNS(svg.namespaceURI,'path');
  for(const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linejoin':'round','stroke-linecap':'round','aria-hidden':'true'}))svg.setAttribute(k,v);
  line.setAttribute('d',icons[name]);
  if(name==='play')line.setAttribute('fill','currentColor');
  svg.append(line);
  return svg;
}
for(const host of document.querySelectorAll('[data-icon]'))host.append(icon(host.dataset.icon));

function radio(group,value,text,checked=false){
  const card=document.createElement('label');
  const input=Object.assign(document.createElement('input'),{type:'radio',name:group,value,checked});
  card.append(input,label('span',text));
  get(group).append(card);
  return card;
}
for(const [i,[key,style]] of Object.entries(styles).entries()){
  const card=radio('styles',key,style.label,i===3);
  const img=Object.assign(new Image(),{alt:'',src:'/src/styles/'+key+'.jpg'});
  card.querySelector('span').before(img);
}
for(const n of [0,15,30,45,60,120,180,'custom']){
  const text=n==='custom'?'Custom':n===0?'Match audio':n<60?n+' sec':n/60+' min';
  radio('lengths',String(n),text,n===0);
}

function menu(name,title,choices,defaultValue){
  const field=label('label',title);
  const select=document.createElement('select');
  select.name=name;
  for(const [key,text] of choices)select.add(new Option(text,key));
  if(defaultValue!==undefined)select.value=defaultValue;
  field.append(select);
  get('settings').append(field);
}
const auto=[['','Auto per scene']];
menu('format','Format',[['vertical','9:16 • Reels'],['horizontal','16:9 • Landscape'],['square','1:1 • Square']]);
menu('resolution','Resolution',[['270','270p • Draft'],['540','540p • Standard'],['720','720p • HD'],['1080','1080p • Full HD']],'540');
menu('fps','Frame rate',[12,24,30].map(n=>[String(n),n+' fps']),'24');
menu('move','Camera',[...auto,...controls.move.map(move=>[move,move.replaceAll('-',' ')])]);
menu('lighting','Lighting',[...auto,...controls.lighting.map((key,i)=>[key,['Daylight','Golden hour','Night','Interior','Dramatic'][i]])]);
menu('shadows','Shadows',[['draft','Draft'],['standard','Standard'],['high','High']],'standard');
menu('captions','Captions',[['on','On • with SRT'],['off','Off']]);

const tracks=new Map();
const script=get('script');
const voice=get('soundHint');
const issue=get('error');
function fail(error){
  issue.hidden=false;
  issue.textContent=error.message;
}
function update(){
  const words=script.value.trim().split(/\s+/).filter(Boolean).length;
  get('words').textContent=words+' words';
  get('estimate').textContent=words?'~'+Math.ceil(words/2.4)+'s reading time':'';
  get('styleName').textContent=styles[form.elements.styles.value].label;
  const length=form.elements.lengths.value;
  const exact=length==='custom';
  get('exact').hidden=!exact;
  const min=get('minutes'),sec=get('seconds');
  min.disabled=sec.disabled=!exact;
  const target=exact?min.valueAsNumber*60+sec.valueAsNumber:Number(length);
  const master=tracks.get('voice')?.[0];
  const tooShort=master?.duration>target+.01&&target>0;
  const problem=tooShort?'Mas mahaba ang boses kaysa sa target. Piliin ang Match audio o mas mahabang oras.':
    target>300||exact&&!target?'Pumili ng 1 segundo hanggang 5 minuto.':'';
  sec.setCustomValidity(exact?problem:'');
  get('timing').textContent=problem||(target?'Target: '+target+' seconds • buong narration ang gagamitin.':
    master?.duration?'Narration: '+master.duration.toFixed(2)+'s':'Susundan ang haba ng narration. Kung wala, gagamitin ang haba ng script.');
  get('timing').classList.toggle('bad',!!problem);
  get('produce').disabled=!!problem;
  return target;
}
function attach(kind,title,info,symbol){
  const wrap=label('div','');
  wrap.className='trackBox';
  const area=label('label','');
  area.className='track';
  const input=Object.assign(document.createElement('input'),{type:'file',className:'native',id:kind,multiple:kind!=='voice',accept:'audio/*,video/mp4,.m4a,.wav,.mp3'});
  const sign=label('span','');
  sign.className='icon';
  sign.append(icon(symbol));
  const descriptor=label('span',title);
  const note=label('small',info);
  descriptor.append(note);
  const add=label('b','+');
  const remove=label('button','×');
  Object.assign(remove,{type:'button',hidden:true,className:'remove'});
  remove.setAttribute('aria-label','Clear '+title);
  area.append(sign,descriptor,input,add);
  wrap.append(area,remove);
  get('tracks').append(wrap);
  const refresh=()=>{
    const files=tracks.get(kind)||[];
    area.classList.toggle('loaded',!!files.length);
    remove.hidden=!files.length;
    add.hidden=!!files.length;
    note.textContent=files.length?files.map(f=>f.file.name+(f.duration?' · '+f.duration.toFixed(1)+'s':'')).join(', '):info;
    voice.textContent=tracks.size?'Audio stays on this device. Tap × para alisin ang track.':'Drag, paste, or click to add audio • 96 MB total';
    update();
  };
  function accept(files){
    if(!files.length)return;
    const current=kind==='voice'?[]:tracks.get(kind)||[];
    for(const file of files){
      if(!/\.(wav|mp3|mp4|m4a|ogg|aac|flac|opus|webm)$/i.test(file.name))return fail(Error('Choose a WAV, MP3, MP4, M4A, OGG, AAC, FLAC, Opus or WebM recording.'));
      const entry={file};
      const audio=new Audio();
      const url=URL.createObjectURL(file);
      audio.onloadedmetadata=()=>{if(Number.isFinite(audio.duration))entry.duration=audio.duration;URL.revokeObjectURL(url);refresh();};
      audio.onerror=()=>URL.revokeObjectURL(url);
      audio.preload='metadata';
      audio.src=url;
      current.push(entry);
      if(kind==='voice')break;
    }
    tracks.set(kind,current);
    form.dispatchEvent(new Event('input',{bubbles:true}));
    refresh();
  }
  if(kind==='voice')receiveVoice=accept;
  if(kind==='music')receiveMusic=accept;
  input.onchange=()=>{accept([...input.files]);input.value='';};
  input.onpaste=e=>{if(e.clipboardData.files.length){e.preventDefault();accept([...e.clipboardData.files]);}};
  area.tabIndex=0;
  area.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();input.click();}};
  area.onpaste=input.onpaste;
  if(kind==='voice')document.addEventListener('paste',event=>{
    if(event.defaultPrevented||!event.clipboardData.files.length)return;
    const clips=[...event.clipboardData.files].filter(f=>f.type.startsWith('audio/'));
    if(!clips.length)return;
    event.preventDefault();
    if(tracks.has('voice'))return fail(Error('Select Sound effects or Music before pasting another recording.'));
    accept(clips);
  });
  area.ondragover=e=>{e.preventDefault();area.classList.add('drag');};
  area.ondragleave=()=>area.classList.remove('drag');
  area.ondrop=e=>{e.preventDefault();area.classList.remove('drag');accept([...e.dataTransfer.files]);};
  remove.onclick=()=>{tracks.delete(kind);refresh();form.dispatchEvent(new Event('input',{bubbles:true}));};
}
let receiveVoice,receiveMusic;
attach('voice','Narration / final mix','Upload or drop your voice recording','mic');
attach('sfx','Your SFX','Optional extra clips','sfx');
attach('music','Your music','Upload your own tracks','music');
form.oninput=form.onchange=update;
get('scriptFile').onchange=async e=>{
  const file=e.target.files[0];
  if(!file)return;
  if(file.size>120000)return fail(Error('Use a shorter text file.'));
  script.value=await file.text();
  script.dispatchEvent(new Event('input',{bubbles:true}));
  e.target.value='';
  update();
};
get('sample').onclick=()=>{
  if(script.value.trim()||tracks.size){
    fail(Error('May laman na ang project. Open a new project to try the sample.'));
    return;
  }
  script.value='Sa paaralan, kumaway si Milo.\nMilo: Ma, graduate na ako!\nNanay: Anak, proud ako sa iyo!';
  form.elements.title.value='Ang araw ng graduation';
  form.elements.resolution.value='270';
  form.elements.fps.value='12';
  form.elements.lengths.value='custom';
  get('minutes').value=0;
  get('seconds').value=6;
  update();
  script.dispatchEvent(new Event('input',{bubbles:true}));
  script.focus();
};
update();

const addSound=soundDesk(form,tracks,update);
const workspace=connect(get,form);
form.onsubmit=async e=>{
  e.preventDefault();
  if(script.value.length>30000||!script.value.trim())return fail(Error('Paste 1 to 30,000 characters of script.'));
  const body=new FormData(form);
  body.set('target',String(update()));
  for(const [kind,files] of tracks)for(const {file} of files)body.append(kind,file);
  issue.hidden=true;
  try{addSound(body);get('produce').disabled=true;await workspace.submit(body);}
  catch(err){fail(err);update();}
};

const director=get('director');
let providerChosen=false;
director.addEventListener('input',()=>{providerChosen=true;});
form.elements.reviewCut.addEventListener('input',()=>{providerChosen=true;});
fetch('/api/providers/status').then(r=>r.json()).then(state=>{
  if(state.director&&!providerChosen){
    director.value='google';
    form.elements.reviewCut.checked=true;
    director.dispatchEvent(new Event('change',{bubbles:true}));
  }
  get('directorState').textContent=state.director?'Antigravity CLI installed. Google direction sends timed story text on Start.':'Antigravity CLI is missing. Local direction is ready.';
  get('voiceState').textContent=state.voice?'A Gemini key is saved on this laptop.':'Connect a free-tier Gemini key or upload your own narration.';
}).catch(()=>get('directorState').textContent='Provider status unavailable.');
async function voiceAction(save){
  const state=get('voiceState'), field=get('geminiKey');
  if(!get('freeVoice').checked){state.textContent='Confirm Free Tier and disabled billing above first.';return;}
  if(!save&&(tracks.has('voice')||!script.value.trim())){state.textContent='Add your script and clear any existing narration first.';return;}
  const send=async(route,data)=>{
    const response=await fetch('/api/providers/'+route,{method:'POST',headers:{'Content-Type':'application/json','x-animation-studio':'local'},body:JSON.stringify({...data,free:true})});
    if(!response.ok)throw Error((await response.json()).error);
    return response;
  };
  get('saveVoiceKey').disabled=get('generateVoice').disabled=true;
  try{
    if(save||field.value.trim()){
      state.textContent='Saving key on this laptop…';
      await send('key',{key:field.value.trim()});
      field.value='';
      state.textContent='Key saved with Windows encryption.';
    }
    if(!save){
      state.textContent='Generating narration…';
      const response=await send('voice',{script:script.value.trim(),voice:get('narrator').value,style:get('narratorStyle').value});
      const file=new File([await response.blob()],'Gemini narration.wav',{type:'audio/wav'});
      receiveVoice([file]);
      const player=get('voicePreview');
      if(player.src)URL.revokeObjectURL(player.src);
      player.src=URL.createObjectURL(file);player.hidden=false;
      state.textContent='Narration attached. Listen before starting production.';
    }
  }catch(e){state.textContent=e.message;}finally{get('saveVoiceKey').disabled=get('generateVoice').disabled=false;}
}
get('saveVoiceKey').onclick=()=>voiceAction(true);
get('generateVoice').onclick=()=>voiceAction(false);

if(new URLSearchParams(location.search).get('from')==='suite'){
  try{
    const {media}=await import('./suite-store.js');
    const {key}=JSON.parse(sessionStorage.getItem('studio.handoff'));
    for(const [track,receive] of [['voice',receiveVoice],['music',receiveMusic]]){
      const project=JSON.parse(localStorage.getItem('aiStudio.project.'+key));
      const blob=await media(key,track==='voice'&&project?voiceKey(project):track);
      if(blob)receive([blob instanceof File?blob:new File([blob],'Narration.wav',{type:blob.type})]);
    }
    get('editScript').href='/src/projects.html#content/'+encodeURIComponent(key);
  }catch(err){fail(err);}
}
