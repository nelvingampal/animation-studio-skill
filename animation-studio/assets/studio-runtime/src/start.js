import {styles} from './catalog.js';

const get=id=>document.getElementById(id);
const form=get('choices');
const custom=get('exact');
const minutes=get('minutes'),seconds=get('seconds');

function choice(group,value,label,selected=false){
  const card=document.createElement('label');
  const input=document.createElement('input');
  input.type='radio';
  input.name=group;
  input.value=value;
  input.checked=selected;
  const title=document.createElement('span');
  title.textContent=label;
  card.append(input,title);
  get(group).append(card);
  return card;
}

for(const [key,style] of Object.entries(styles)){
  const card=choice('styles',key,style.label,key==='illustrated-25d');
  const image=document.createElement('img');
  image.alt='';
  image.src='/src/styles/'+key+'.jpg';
  card.querySelector('span').before(image);
}

for(const [value,label] of Object.entries({
  audio:'Sundan ang audio',15:'15 sec',30:'30 sec',45:'45 sec',60:'1 min',120:'2 min',180:'3 min',custom:'Custom'
}))choice('lengths',value,label,value==='audio');

const options={
  Direction:['Emotional','Comedy','Suspense','Explainer','Base sa reference'],
  Camera:['Static','Slow push-in','Pull back','Slide left','Slide right','Follow','Orbit'],
  Lighting:['Day','Golden hour','Night','Interior','Drama'],
  Shadows:['Draft','Standard','High'],
  Audio:['Finished mix','Voice + music at SFX','Voice only','Silent demo'],
  Format:['9:16 vertical','16:9 horizontal','1:1 square'],
  Captions:['On','Off'],
  Resolution:['720p','1080p'],
  FPS:['24','30']
};
for(const [title,values] of Object.entries(options)){
  const label=document.createElement('label');
  label.append(title);
  const select=document.createElement('select');
  select.name=title;
  select.add(new Option('Ikaw na bahala',''));
  for(const value of values)select.add(new Option(value,value));
  label.append(select);
  get('settings').append(label);
}

function update(){
  const isCustom=form.elements.lengths.value==='custom';
  custom.hidden=!isCustom;
  minutes.disabled=seconds.disabled=!isCustom;
  seconds.setCustomValidity(isCustom && minutes.valueAsNumber===0 && seconds.valueAsNumber===0
    ? 'Maglagay ng haba na lampas sa zero.' : '');
  get('feedback').textContent='';
  get('handoff').hidden=true;
}
form.addEventListener('input',update);
form.addEventListener('change',update);
update();

form.onsubmit=async event=>{
  event.preventDefault();
  const data=new FormData(form);
  const style=data.get('styles');
  const duration=data.get('lengths');
  const total=duration==='custom'?minutes.valueAsNumber*60+seconds.valueAsNumber:Number(duration);
  const target=duration==='audio'?'Sundan ang audio':total+' seconds';
  const lines=['Gamitin ang animation-studio. Ito ang pinili ko:',
    'Style: '+styles[style].label+' ('+style+')','Duration: '+target];
  for(const title of Object.keys(options)){
    if(data.get(title))lines.push(title+': '+data.get(title));
  }
  if(get('notes').value.trim())lines.push('Reference / notes: '+get('notes').value.trim());
  lines.push('Ikaw na bahala sa iba. Panatilihin ang script at boses. Kung kulang ang oras para sa narration, tanungin muna ako. Hingin lang ang kulang na files.');
  const message=get('message');
  message.value=lines.join('\n');
  get('handoff').hidden=false;
  try{
    await navigator.clipboard.writeText(message.value);
    get('feedback').textContent='Copied! I-paste sa Antigravity, Codex o Claude Code.';
  }catch{
    message.focus();
    message.select();
    get('feedback').textContent='Pindutin ang Ctrl+C para kopyahin ang napili mo.';
  }
};
