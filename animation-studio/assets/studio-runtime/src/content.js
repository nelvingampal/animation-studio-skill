import {planFlow,fitDraft,writingBrief} from './flow.js';
import {template,styles,voices,formats,lengths,parseQuick,wordsFor,stamp,count,narration,chapterize,sampleDraft} from './content-core.js';

const by=id=>document.getElementById(id);
const el=(tag,text='',className='')=>Object.assign(document.createElement(tag),{textContent:text,className});
const button=(label,fn,cls='')=>Object.assign(el('button',label,cls),{type:'button',onclick:fn});
const plain=(v)=>String(v??'');
const fields={};
function make(id,title,items,initial,attributes={}){
  const wrap=el('label',title);
  const input=document.createElement(items?'select':'input');
  input.id=id;
  if(items)items.forEach((item,index)=>{
    const [value,text]=Array.isArray(item)?item:[index,item];
    input.add(new Option(text,value));
  });
  Object.assign(input,attributes);
  input.value=initial;
  fields[id]=wrap;
  wrap.append(input);
  return input;
}
const seconds=make('duration','Duration',[...lengths.map(v=>[v,stamp(v)]),['own','Custom']],'30');
const exact=make('custom','Seconds',null,'45',{type:'number',min:5,max:1800});
const language=make('language','Language',voices.map(v=>[v,v]),voices[0]);
const delivery=make('format','Story format',formats,'0');
const style=make('style','Narration style',styles.map(s=>[s,s]),styles[7]);
const platform=make('platform','Platform',['Reels','TikTok','Shorts','YouTube'].map(v=>[v,v]),'Reels');
const category=make('category','Category',[['','Auto from topic']],'');
const countField=make('count','Episode count',null,'3',{type:'number',min:2,max:30});
const batch=make('delivery','Delivery',[['one','One at a time'],['all','All episodes']],'one');
const current=()=>story.episodes[story.episode];
const length=()=>delivery.value==='1'?150:delivery.value==='2'?180:Number(seconds.value==='own'?exact.value:seconds.value);
const series=()=>delivery.value==='3';
const keep='kuwento.v34.';
const storage=window.localStorage;
const read=id=>{try{return JSON.parse(storage.getItem(keep+id)||'null');}catch{return null;}};
const signal=(id,msg)=>{by(id).hidden=!msg;by(id).textContent=msg||'';};
function clean(){
  return {key:crypto.randomUUID(),title:'',topic:'',episodes:[{title:'',lines:template(30),hashtags:[],sources:[],number:0}],outline:[],
    episode:0,refs:[],identity:'',category:'',duration:30,platform:'Reels',style:styles[7],format:0,language:voices[0],
    fiction:false,revision:0,delivery:'one',count:3,custom:45,requested:30};
}
let story=clean(),mode='own',step=0,busy=false,restoreSnapshot=null,activeTab='voice',operation=0;
let catalog=[],writer=false;
const phases=['Channel identity','Category','Duration','Language','Narration style','Topic ideas','Story format','Review brief'];
const identity=['Character or narrator','Personality','Tone','Vocabulary / catchphrase','Series format','Audience'];
const identityFields=identity.map((name,i)=>make('host'+i,name,null,'',{maxLength:180}));


function persist(){
  try{
    story.updated=Date.now();
    storage.setItem(keep+story.key,JSON.stringify(story));
    storage.setItem('kuwento.current',story.key);
    by('saveState').textContent='Saved on this device';
    return true;
  }catch{
    by('saveState').textContent='Save failed • download your draft';
    return false;
  }
}

function selectEpisode(index){
  if(!story.episodes[index])return;
  story.episode=index;
  renderEditor();
  persist();
}
function restore(value){
  operation++;
  busy=false;
  story={...clean(),...value};
  if(!story.key)story.key=crypto.randomUUID();
  activeTab='voice';
  by('topic').value=story.topic||'';
  by('sources').value=story.references||'';
  by('isFiction').checked=story.fiction||false;
  by('webResearch').checked=enabled()&&story.research||false;
  story.requested=story.requested||story.duration;
  by('revision').value='';
  seconds.value=lengths.includes(story.requested)?String(story.requested):'own';
  exact.value=story.requested;
  language.value=story.language;
  delivery.value=String(story.format||0);
  batch.value=story.delivery||'one';
  style.value=story.style;
  platform.value=story.platform;
  category.value=story.category||'';
  countField.value=story.count||3;
  identityFields.forEach((f,i)=>f.value=story.profile?.[i]||'');
  by('ideaList').replaceChildren();
  restoreSnapshot=null;
  by('restore').disabled=true;
  signal('writerStatus','');signal('deliveryError','');
  mode=story.mode||'own';
  by('flowKind').value=story.flow||'standard';
  by('direction').value=story.direction||'';
  by('order').value=story.order||'';
  by('backTiming').hidden=true;
  step=story.step||0;
  layout();
  renderEditor();
}

function settings(){
  const duration=length();
  const selected=catalog.find(a=>a.number===Number(category.value));
  return {
    flow:by('flowKind').value,order:by('order').value.trim(),direction:by('direction').value.trim(),
    topic:by('topic').value.trim(),category:category.value,categoryName:selected?.label||'',
    style:style.value,language:language.value,platform:platform.value,
    duration,requested:Number(seconds.value==='own'?exact.value:seconds.value),format:Number(delivery.value),
    count:Number(countField.value),delivery:batch.value,fiction:by('isFiction').checked,
    research:by('webResearch').checked,profile:identityFields.map(f=>f.value.trim()),
    references:by('sources').value.trim(),mode,step
  };
}

const enabled=()=>by('aiOptIn').checked;
function draftGrid(){
  return planFlow(length(),by('flowKind').value,by('order').value);
}
function planPreview(){
  const list=by('flowSummary');
  by('ownPlan').hidden=by('flowKind').value!=='custom';
  list.replaceChildren();
  try{
    const grid=draftGrid();
    for(const beat of grid){
      const row=el('div','');
      row.append(el('time',stamp(beat.start)+' – '+stamp(beat.end)),el('span',beat.label));
      list.append(row);
    }
    const [lo,hi]=wordsFor(length());
    by('planNote').textContent=stamp(length())+' • '+lo+'–'+hi+' spoken words';
    return grid;
  }catch(e){by('planNote').textContent=e.message;}
}

function saveBrief(){
  Object.assign(story,settings());
  const grid=planPreview();
  if(!narration(current())&&story.duration>=5&&story.duration<=1800&&Number.isInteger(story.duration)){
    if(grid){
      current().lines=grid;
      if(activeTab==='voice')drawBeats();
    }
  }
  persist();
  report();
}
function remember(){
  const old=structuredClone(story);
  delete old.previous;
  restoreSnapshot=old;
  by('restore').disabled=false;
}
function report(){
  const ep=current(),sec=ep.lines.at(-1).end;
  const n=count(narration(ep));
  const [lo,hi]=wordsFor(sec);
  by('stats').textContent=stamp(sec)+'   /   '+n+' words   /   '+(ep.lines.length)+' beats';
  by('pacing').textContent=(n===0?'Target: ':n<lo?'Below target: ':n>hi?'Above target: ':'On pace: ')+lo+'–'+hi+' words';
  by('pacing').classList.toggle('warn',!!n&&(n<lo||n>hi));
  by('handoffNote').textContent=sec>300?'Send one segment at a time. Each cut is up to 5 minutes.':'Spoken lines only. Post details stay here.';
  by('send').textContent=sec>300?'Finalize & split →':'Finalize & animate →';
  by('send').disabled=busy||!n;
  by('nextEpisode').hidden=!series()||(ep.number||0)>=story.count-1;
  by('nextEpisode').textContent=enabled()?'Next episode →':'Write next episode →';
  if(n&&sec!==length())by('handoffNote').textContent='Draft '+stamp(sec)+' • Select Apply timing for your new duration.';
  by('postPanel').dataset.short=String(sec<=60);
  by('generate').textContent=series()&&batch.value==='all'?'✦  Generate series':'✦  Generate script';
}

function layout(){
  const guided=mode==='full';
  for(const btn of by('mode').children){
    btn.classList.toggle('active',btn.dataset.mode===mode);
    btn.setAttribute('aria-pressed',String(btn.dataset.mode===mode));
  }
  const ai=enabled();
  by('quick').hidden=guided;
  by('flowBox').hidden=guided&&step!==7;
  by('topic').rows=2;
  by('forward').setAttribute('aria-label','Next phase');
  by('reviseBox').hidden=!ai;
  by('webOption').hidden=!ai;
  by('provider').hidden=!ai;
  if(!ai)batch.value='one';
  by('costInfo').textContent=ai?'AI runs only when you request it. Account usage may apply.':'Manual • Ikaw ang writer. Walang AI request.';
  by('nextEpisode').disabled=busy;
  by('topic').placeholder=mode==='own'?'Ano ang paksa ng kuwento mo?':'Halimbawa: Isang anak na nakatanggap ng sulat mula sa tatay niyang OFW.';
  by('topic').parentElement.firstChild.textContent='Topic or story idea';
  if(!ai)by('webResearch').checked=false;
  if(!ai)by('ideaList').querySelectorAll('a').forEach(link=>link.remove());

  by('full').hidden=!guided;
  by('series').hidden=!series()||guided&&step!==6;
  by('researchSettings').hidden=guided&&step!==7&&step!==5;
  by('aiControls').hidden=!ai||guided&&step!==7;
  by('ideas').hidden=guided;
  by('generate').disabled=busy;
  by('forward').disabled=busy;
  by('pickAngles').hidden=guided;
  by('topic').parentElement.hidden=guided&&step!==5;
  by('aiOptIn').disabled=busy;
  by('generate').hidden=false;
  fields.custom.hidden=seconds.value!=='own';
  fields.duration.hidden=delivery.value==='1'||delivery.value==='2';
  fields.count.hidden=fields.delivery.hidden=!series();
  by('quickFields').append(fields.duration,fields.custom,fields.language,fields.platform,fields.format);
  by('briefExtras').append(fields.category,fields.style,...identity.map((_,i)=>fields['host'+i]));
  by('series').append(fields.count,fields.delivery);
  fields.delivery.hidden=!series()||!ai;
  by('quick').prepend(by('topic').parentElement);
  by('quick').prepend(by('mainCategory'));
  by('quick').append(by('pickAngles'));
  if(mode==='own')by('quick').insertBefore(by('pickAngles'),by('quickFields'));
  by('mainCategory').append(fields.category);
  by('quickFields').append(fields.style);
  by('more').open=!!identityFields.some(f=>f.value);
  planPreview();
  const box=by('phaseInputs');
  box.replaceChildren();
  if(guided){
    by('phase').textContent='Step '+(step+1)+' of '+phases.length;
    by('question').textContent=phases[step];
    by('back').hidden=!step;
    by('forward').hidden=step===7;
    by('forward').textContent='Continue →';
    switch(step){
      case 0:
        box.append(el('p','May recurring character o channel ka ba? Puwede mong laktawan.'));
        box.append(...identity.map((_,i)=>fields['host'+i]));
        by('forward').textContent=identityFields.some(f=>f.value)?'Use this identity →':'Skip for now →';
        break;
      case 1: {
        const input=document.createElement('input');
        input.type='search';
        input.placeholder='Hanapin sa 160 categories';
        input.setAttribute('aria-label','Find category');
        const list=el('div','','categories');
        const label=el('p','');
        function filter(){
          list.replaceChildren();
          let previous='';
          for(const row of catalog){
            if(!(row.number+'. '+row.label).toLowerCase().includes(input.value.toLowerCase().trim()))continue;
            if(row.group!==previous){list.append(el('small',row.group));previous=row.group;}
            const btn=button(row.number+'. '+row.label,()=>{
              category.value=String(row.number);
              by('isFiction').checked=row.number>=111&&row.number<=120;
              filter();saveBrief();
            },row.number===Number(category.value)?'chosen':'');
            list.append(btn);
          }
          label.textContent=catalog.find(row=>row.number===Number(category.value))?.label||'Piliin ang category o magbigay ng topic.';
        }
        input.oninput=filter;
        filter();
        box.append(label,input,list);
        break;
      }
      case 2:fields.duration.hidden=false;box.append(fields.duration,fields.custom);break;
      case 3:box.append(fields.language);break;
      case 4:box.append(fields.style,fields.platform);break;
      case 5:
        box.append(by('topic').parentElement);
        if(ai)box.append(button('Suggest 10 topics',()=>ask('ideas')));
        else box.append(button('10 story angles • offline',localAngles));
        if(!ai&&!by('ideaList').children.length&&category.value&&!by('topic').value.trim())localAngles();
        by('forward').textContent='Use this topic →';
        break;
      case 6:box.append(fields.format);if(series())box.append(fields.duration,fields.custom);break;
      case 7:
        box.append(el('p',by('topic').value||'Your story'),el('p',[stamp(length()),language.value,style.value,platform.value,formats[Number(delivery.value)]].join(' • ')),
          button('Change topic',()=>advance(5)));
        break;
    }
  }
  const visible=by('ideaList');
  visible.hidden=guided&&step!==5;
  report();
}
function advance(target){
  signal('writerStatus','');
  step=target;
  layout();
  saveBrief();
}
by('forward').onclick=()=>{
  if(step===0)story.identityAnswered=true;
  if(step===1&&!category.value&&!by('topic').value.trim())return signal('writerStatus','Pick a category or enter a topic in Quick Mode.');
  if(step===2&&(!Number.isInteger(length())||length()<5||length()>1800))return signal('writerStatus','Enter a duration from 5 to 1,800 seconds.');
  if(step===5&&!by('topic').value.trim())return signal('writerStatus','Pumili o maglagay ng topic.');
  if(step===6&&series()&&(!Number.isInteger(+countField.value)||+countField.value<2||+countField.value>30))return signal('writerStatus','Choose 2–30 episodes.');
  if(step===6&&series()&&!story.episodeDurationChosen&&!narration(current())){
    seconds.value='60';
    story.episodeDurationChosen=true;
  }
  const jump=step===0&&by('topic').value.trim()?2:step===4&&by('topic').value.trim()?6:step+1;
  advance(jump);
};
by('back').onclick=()=>advance(Math.max(0,step-1));
by('mode').onclick=e=>{
  if(!e.target.dataset.mode)return;
  mode=e.target.dataset.mode;
  if(mode==='own'){by('aiOptIn').checked=false;if(activeTab==='scene')scenes();}
  if(mode==='full')step=story.identityAnswered?1:0;
  layout();saveBrief();
};
for(const element of [seconds,delivery,language,category,style,countField,batch,platform,exact]){
  element.onchange=()=>{
    if([seconds,exact].includes(element))story.episodeDurationChosen=true;
    if(element===category)by('ideaList').replaceChildren();
    if(element===category)by('isFiction').checked=+category.value>=111&&+category.value<=120;
    if(element===delivery&&series()&&!story.episodeDurationChosen&&!narration(current()))seconds.value='60';
    if([seconds,delivery].includes(element))layout();
    saveBrief();
    if([delivery,batch,countField].includes(element))renderEditor();
  };
}
by('topic').addEventListener('change',()=>{
  if(!by('topic').value.includes('|'))return;
  const parts=parseQuick(by('topic').value);
  if(parts.language)language.value=parts.language;
  if(parts.duration){seconds.value=lengths.includes(parts.duration)?String(parts.duration):'own';exact.value=parts.duration;}
  if(parts.style)style.value=parts.style;
  if(parts.category){
    const found=catalog.find(c=>c.label.toLowerCase()===parts.category.toLowerCase()||String(c.number)===parts.category);
    category.value=found?String(found.number):'';
    if(found)by('isFiction').checked=found.number>=111&&found.number<=120;
    else parts.topic=parts.category+' • '+parts.topic;
  }
  by('topic').value=parts.topic;
  layout();saveBrief();
});
for(const field of [by('topic'),by('sources'),by('headline'),by('isFiction'),by('webResearch'),...identityFields]){
  field.oninput=()=>{
    if(field===by('headline'))current().title=story.title=field.value;
    saveBrief();
  };
}

function drawBeats(){
  const box=by('beats');
  box.replaceChildren();
  const direction=by('direction').value.trim();
  by('myFlowNote').textContent=direction;
  by('myFlowNote').hidden=!direction;
  for(const cue of current().lines){
    const row=el('label','','beat');
    const legend=el('span','','beatText');
    legend.append(el('b',stamp(cue.start)+' – '+stamp(cue.end)),el('span',cue.label));
    const area=document.createElement('textarea');
    const [min,max]=wordsFor(cue.end-cue.start);
    legend.append(el('small',min+'–'+max+' words'));
    area.placeholder=cue.start===0?'Isang tanong o unang linyang mapapalingon ka…':'Write the spoken line…';
    area.value=cue.text;
    area.rows=1;
    area.maxLength=5000;
    const resize=()=>{area.style.height='auto';area.style.height=Math.max(53,area.scrollHeight+3)+'px';};
    area.oninput=()=>{
      cue.text=area.value;
      if(current().scenes&&story.source?.includes('Codex'))delete current().scenes;
      resize();persist();report();
    };
    row.append(legend,area);
    box.append(row);
    resize();
  }
}

function posting(){
  const ep=current(),panel=by('postPanel');
  panel.replaceChildren();
  for(const [field,title] of Object.entries({caption:'Caption',question:'Comment question',hashtags:'Five hashtags',disclosure:'Disclosure',sources:'Sources • one per line',review:'Facts to check'})){
    const wrap=el('label',title);
    const input=document.createElement('textarea');
    input.value=Array.isArray(ep[field])?ep[field].join(field==='hashtags'?' ':'\n'):ep[field]||'';
    input.rows=2;
    input.oninput=()=>{
      ep[field]=['hashtags','sources'].includes(field)?input.value.trim().split(field==='hashtags'?/\s+/:/\n/).filter(Boolean):input.value;
      persist();
    };
    wrap.append(input);panel.append(wrap);
  }
  if(!story.fiction)panel.append(el('p','Check names, dates and real-world claims before publishing.','muted'));
}

function scenes(){
  const panel=by('scenePanel');
  panel.replaceChildren();
  const ep=current();
  if(!ep.scenes&&!enabled()){
    panel.append(el('p','Write visual directions here. They stay out of the narration.'),
      button('Add scene notes',()=>{
        ep.scenes=ep.lines.map(()=>({action:'',characters:'',setting:'',screen:''}));
        scenes();persist();
      }));
    return;
  }
  if(!ep.scenes){
    panel.append(el('p','Get visual directions for these exact lines, separately from the voice-over.'),
      button('Create scene breakdown',()=>ask('scenes'),'primary'));
    return;
  }
  ep.scenes.forEach((s,i)=>{
    const line=ep.lines[i];
    const card=el('section','');
    card.append(el('small',stamp(line.start)+' – '+stamp(line.end)),el('h3',line.text));
    for(const key of ['action','characters','setting','screen']){
      const row=el('label',key==='screen'?'On-screen words':key.charAt(0).toUpperCase()+key.slice(1));
      const input=document.createElement('textarea');
      input.rows=2;input.maxLength=550;input.value=s[key]||'';
      input.oninput=()=>{s[key]=input.value;persist();};
      row.append(input);card.append(row);
    }
    panel.append(card);
  });
}
function panel(name){
  activeTab=name;
  for(const f of ['voice','post','scene'])by(f+'Panel').hidden=f!==name;
  for(const b of by('editorTabs').children)b.classList.toggle('active',b.dataset.panel===name);
  if(name==='voice')drawBeats();
  if(name==='post')posting();
  if(name==='scene')scenes();
}
by('editorTabs').onclick=e=>{if(e.target.dataset.panel)panel(e.target.dataset.panel);};
function renderEditor(){
  const ep=current();
  by('headline').value=ep.title||story.title||'';
  const multi=story.count>1&&story.format===3;
  by('episodeBar').hidden=!multi;
  const select=by('episodeSelect');
  select.replaceChildren();
  for(const [i,episode] of story.episodes.entries())select.add(new Option('EP '+((episode.number??i)+1)+' • '+(episode.title||'Untitled'),i));
  select.value=story.episode;
  const outline=story.outline||[];
  by('episodeBar').querySelector('details')?.remove();
  if(multi&&outline.length){
    const details=el('details','');
    details.append(el('summary','Episode list'));
    outline.forEach((s,i)=>details.append(el('p',(i+1)+'. '+s)));
    by('episodeBar').append(details);
  }
  panel(activeTab);
  report();
}
by('episodeSelect').onchange=e=>selectEpisode(Number(e.target.value));
by('aiOptIn').onchange=()=>{
  signal('writerStatus','');
  layout();saveBrief();
  if(activeTab==='scene')scenes();
};
by('flowKind').onchange=saveBrief;
by('order').oninput=saveBrief;
by('direction').oninput=()=>{
  saveBrief();
  by('myFlowNote').textContent=by('direction').value.trim();
  by('myFlowNote').hidden=!by('myFlowNote').textContent;
};
by('jumpFlow').onclick=()=>by('quickFields').scrollIntoView({behavior:'smooth',block:'start'});
by('begin').onclick=()=>{
  if(!planPreview())return;
  panel('voice');
  by('beats').querySelector('textarea')?.focus();
};
by('retime').onclick=()=>{
  const grid=planPreview();
  if(!grid)return;
  remember();
  const ep=current();
  const lines=ep.lines;
  if(lines.length===grid.length){
    grid.forEach((beat,i)=>beat.text=lines[i].text);
    ep.lines=grid;
  }else{
    const mapped=fitDraft(narration(ep),grid);
    if(ep.scenes){
      const notes=ep.scenes;
      ep.scenes=mapped.map(beat=>{
        const hits=lines.flatMap((line,index)=>{
          const at=line.start*length()/lines.at(-1).end;
          return at>=beat.start&&at<beat.end&&notes[index]?[notes[index]]:[];
        });
        return Object.fromEntries(['action','characters','setting','screen'].map(k=>[k,hits.map(note=>note[k]).filter(Boolean).join(' ')]));
      });
    }
    ep.lines=mapped;
  }
  by('backTiming').hidden=false;
  activeTab='voice';
  renderEditor();persist();
  by('planNote').textContent='Applied • '+stamp(length())+' • '+ep.lines.length+' sections';
};
by('backTiming').onclick=()=>by('restore').click();
by('showBrief').onclick=()=>{
  if(!planPreview())return;
  by('briefOutput').value=writingBrief(settings(),current());
  by('briefDialog').showModal();
};
by('closeBrief').onclick=()=>by('briefDialog').close();
by('copyBrief').onclick=async()=>{
  const area=by('briefOutput');
  try{await navigator.clipboard.writeText(area.value);by('briefDialog').close();by('planNote').textContent='Brief copied.';}
  catch{area.focus();area.select();}
};
by('copyVO').onclick=async()=>{
  try{await navigator.clipboard.writeText(narration(current()));by('saveState').textContent='Narration copied';}
  catch{by('paste').click();by('bulk').select();}
};
by('importNarration').onclick=()=>by('sourceFile').click();
by('sourceFile').onchange=async e=>{
  const file=e.target.files[0];
  if(!file)return;
  try{
    if(file.size>120000)throw Error('Use a text file up to 120 KB.');
    const text=await file.text();
    if(text.length>30000)throw Error('Split stories longer than 30,000 characters first.');
    by('bulk').value=text;
    by('composer').showModal();
  }catch(error){signal('deliveryError',error.message);}
  finally{e.target.value='';}
};
function splitDraft(){
  if(!Number.isInteger(length())||length()<5||length()>1800){
    by('composer').close();
    return signal('writerStatus','Choose a duration from 5 to 1,800 seconds before pasting.');
  }
  const text=by('bulk').value.trim();
  if(!text)return;
  remember();
  const cues=planPreview();
  if(!cues)return;
  current().lines=fitDraft(text,cues);
  current().scenes=undefined;
  by('composer').close();
  renderEditor();persist();
}
by('paste').onclick=()=>{by('bulk').value=narration(current());by('composer').showModal();};
by('cancelPaste').onclick=()=>by('composer').close();
by('applyPaste').onclick=splitDraft;

async function call(op,data){
  if(!enabled())throw Error('Enable AI assistance first.');
  const response=await fetch('/api/content/generate',{method:'POST',headers:{'x-animation-studio':'local','Content-Type':'application/json'},body:JSON.stringify({...data,op,authorize:true})});
  const task=await response.json();
  if(!response.ok)throw Error(task.error);
  const until=Date.now()+330000;
  while(Date.now()<until){
    await new Promise(resolve=>setTimeout(resolve,1300));
    const r=await fetch('/api/content/'+task.id);
    const result=await r.json();
    if(!r.ok||result.state==='failed')throw Error(result.error||'The writer stopped. Your draft is saved.');
    if(result.state==='done')return result.data;
  }
  throw Error('Writing took too long. Your draft is still here.');
}
function localAngles(){
  const topic=by('topic').value.trim()||catalog.find(c=>String(c.number)===category.value)?.label;
  if(!topic)return signal('writerStatus','Pili muna ng category o maglagay ng topic.');
  const options=[
    ['Ang unang beses','Ikuwento ang unang karanasan ng isang baguhan.','May kaibigang makaka-relate.'],
    ['Akala ko noon','Magsimula sa maling akala at ipakita kung ano ang nagpabago sa isip mo.','May bagong pananaw.'],
    ['Isang araw sa buhay','Sundan ang isang tao mula umaga hanggang sa pinakamahirap na desisyon niya.','May makakakilala sa sarili nila.'],
    ['Paano kung baligtad?','Baliktarin ang karaniwang sitwasyon at sundan ang epekto.','Magandang simula ng usapan.'],
    ['Tatlong detalyeng nalampasan','Pumili ng tatlong detalyeng puwedeng patunayan at ipakita kung paano sila konektado.','Madaling balikan ang listahan.'],
    ['Bago at pagkatapos','Pagtapatin ang magkaparehong sandali sa dalawang panahon.','Makikita ang pagbabago.'],
    ['Sa kabilang panig','Isalaysay ang nangyari mula sa pananaw ng bihirang marinig.','Makakatulong sa pag-unawa.'],
    ['Ang desisyon','Ipakita ang dalawang pagpipilian at ang magiging kapalit ng bawat isa.','May mapagdedebatehan.'],
    ['Mula sa isang bagay','Gawing simula ang isang gamit na may kuwento o ebidensiya.','May konkretong detalyeng matatandaan.'],
    ['Balik sa umpisa','Unahin ang huling eksena at ipakita kung paano humantong doon.','Mag-iiba ang kahulugan kapag inulit.']
  ];
  showIdeas(options.map(([title,premise,share])=>({title:topic+' • '+title,premise,share})));
  signal('writerStatus','10 prompt templates • local, walang AI o live trend lookup.');
}
by('pickAngles').onclick=localAngles;
function showIdeas(ideas){
  const box=by('ideaList');
  box.replaceChildren(el('h3','Choose an angle'));
  for(const [i,idea] of ideas.entries()){
    const row=el('section','');
    const link=button((i+1)+'. '+idea.title,()=>{
      by('topic').value=idea.title+' — '+idea.premise;
      if(idea.evidence)by('sources').value+='\n'+idea.evidence;
      box.replaceChildren();
      if(mode==='full')advance(6);
      else saveBrief();
    },'link');
    row.append(link,el('p',idea.premise),el('small',idea.share));
    if(idea.evidence){
      const a=el('a','Research link ↗');
      a.href=idea.evidence;a.target='_blank';a.rel='noopener noreferrer';row.append(a);
    }
    box.append(row);
  }
}
async function ask(op,action='fresh'){
  if(busy||!enabled())return;
  if(!planPreview())return;
  saveBrief();
  const meta=settings(),ep=current();
  if(!writer)return signal('writerStatus','Sign in to Codex CLI on this computer, or start with the manual editor.');
  if(op==='script'&&action==='revise'&&!meta.topic)meta.topic=ep.title||narration(ep).slice(0,230);
  if(op==='script'&&action==='next'&&!meta.topic)meta.topic=story.title||ep.title;
  if(op==='scenes'&&ep.lines.some(line=>!line.text.trim()))return signal('writerStatus','Complete the spoken lines first.');
  if(!meta.topic&&op==='script'&&action==='fresh')return signal('writerStatus','Ano ang topic? Add a specific story or choose a topic idea.');
  if(!Number.isInteger(meta.duration)||meta.duration<5||meta.duration>1800)return signal('writerStatus','Choose 5 to 1,800 seconds.');
  if(op==='script'&&meta.format===3&&(!Number.isInteger(meta.count)||meta.count<2||meta.count>30))return signal('writerStatus','Piliin ang bilang ng episodes.');
  const id=++operation;
  busy=true;
  const lock=[...document.querySelectorAll('#drafts,#example,.writer button,.writer textarea,.writer input,.writer select')].filter(x=>!x.disabled);
  for(const b of lock)b.disabled=true;
  signal('writerStatus',op==='ideas'?'Finding 10 story angles…':op==='scenes'?'Mapping the scenes…':'Writing your '+stamp(meta.duration)+' script…');
  try{
    const data={...meta,identity:meta.profile.map((v,i)=>v?identity[i]+': '+v:'').filter(Boolean).join('\n'),
      current:op==='scenes'?JSON.stringify(ep.lines):action==='revise'?JSON.stringify(ep):'',
      episode:action==='next'?(ep.number||0)+1:action==='revise'?(ep.number||0):0,
      delivery:action==='fresh'?meta.delivery:'one',revision:action==='revise'?by('revision').value:'',
      continuity:action==='fresh'?'':JSON.stringify({outline:story.outline,previous:story.episodes.slice(0,story.episode+1).map(narration).join('\n').slice(-4100)})};
    const result=await call(op,data);
    if(operation!==id)return;
    if(op==='ideas'){
      showIdeas(result.ideas);
      signal('writerStatus',meta.research?'Check the linked sources before calling an idea trending.':'No live research. These are unranked suggestions.');
      return;
    }
    remember();
    if(op==='scenes'){ep.scenes=result.scenes;panel('scene');}
    else{
      if(action==='fresh'){
        story.episodes=result.episodes;
        story.episode=0;
      }else if(action==='next'){
        const previous=story.episodes.findIndex(e=>e.number===result.episodes[0].number);
        if(previous>=0)story.episode=previous;
        else story.episode=story.episodes.push(result.episodes[0])-1;
      }else story.episodes[story.episode]=result.episodes[0];
      story.outline=result.outline;
      story.source='AI-assisted with Codex';
      story.title=result.title;
      story.revision++;
      activeTab='voice';
      renderEditor();
    }
    persist();
    signal('writerStatus','Ready. Basahin ang draft at i-edit ang bawat linya.');
  }catch(e){signal('writerStatus',e.message);}
  finally{
    busy=false;
    for(const b of lock)b.disabled=false;
    by('restore').disabled=!restoreSnapshot;
    report();
  }
}
by('ideas').onclick=()=>ask('ideas');
by('generate').onclick=()=>ask('script');
by('revise').onclick=()=>{if(by('revision').value.trim())ask('script','revise');else by('revision').focus();};
by('nextEpisode').onclick=()=>{
  const index=(current().number||0)+1;
  const found=story.episodes.findIndex(e=>e.number===index);
  if(found>=0)return selectEpisode(found);
  if(enabled())return ask('script','next');
  const grid=planPreview();
  if(!grid||index>=story.count)return;
  remember();
  story.episodes.push({title:'',lines:grid,number:index,hashtags:[],sources:[]});
  activeTab='voice';
  selectEpisode(story.episodes.length-1);
};
by('restore').onclick=()=>{
  if(!restoreSnapshot)return;
  const before=restoreSnapshot;
  restore(before);persist();
  by('backTiming').hidden=true;
};
by('reset').onclick=()=>{by('aiOptIn').checked=false;restore(clean());persist();by('topic').focus();};
by('example').onclick=()=>{restore({...sampleDraft(),fiction:true,category:'144'});persist();};
by('drafts').onclick=()=>{
  const box=by('draftList');
  box.replaceChildren();
  const all=Object.keys(storage).filter(k=>k.startsWith(keep)).map(k=>read(k.slice(keep.length))).filter(Boolean);
  for(const draft of all.sort((a,b)=>b.updated-a.updated)){
    const row=el('div','','bar');
    const item=button(draft.title||draft.topic||'Untitled',()=>{restore(draft);persist();by('draftDialog').close();},'link');
    const remove=button('Delete',()=>{
      if(!confirm('Delete this saved script from the browser?'))return;
      storage.removeItem(keep+draft.key);
      row.remove();
      if(story.key===draft.key){storage.removeItem('kuwento.current');restore(clean());}
    });
    row.append(item,remove);
    box.append(row);
  }
  if(!all.length)box.append(el('p','No saved drafts yet.'));
  by('draftDialog').showModal();
};
by('exportText').onclick=()=>{
  const episode=current();
  const body=[episode.title||story.title,...episode.lines.map(c=>'['+stamp(c.start)+'–'+stamp(c.end)+'] '+c.label+'\n'+c.text),
    '',episode.caption,episode.question,(episode.hashtags||[]).join(' '),episode.disclosure,episode.review,...episode.sources||[]].join('\n');
  const url=URL.createObjectURL(new Blob([body],{type:'text/plain;charset=utf-8'}));
  const a=el('a','');a.download='script.txt';a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
};
by('send').onclick=()=>{
  signal('deliveryError','');
  const ep=current();
  const pending=planPreview();
  if(!pending)return signal('deliveryError',by('planNote').textContent);
  if(ep.lines.length===pending.length&&ep.lines.some((cue,i)=>cue.label!==pending[i].label||cue.start!==pending[i].start)&&by('flowKind').value!=='standard')
    return signal('deliveryError','Select Apply timing to update your flow first.');
  if(length()!==ep.lines.at(-1).end)return signal('deliveryError','Click Apply timing to match the duration before animating.');
  if(ep.lines.some(line=>!line.text.trim()))return signal('deliveryError','Complete each spoken section first, or paste the full script.');
  if(narration(ep).length>30000)return signal('deliveryError','Split the script into shorter sections first.');
  const parts=chapterize(ep);
  const title=ep.title||story.title||story.topic.slice(0,70)||'Untitled';
  const cut={title:story.format===3?'EP '+((ep.number||0)+1)+' • '+title:title,parts,key:story.key,language:story.language,platform:story.platform,episode:story.episode};
  try{
    if(!persist())throw Error('Save a local copy before handing off this story.');
    sessionStorage.setItem('studio.handoff',JSON.stringify(cut));
    location.href='/src/start.html?from=content';
  }catch(e){signal('deliveryError',e.message);}
};
async function bootstrap(){
  try{
    const r=await fetch('/api/content/settings');
    const settings=await r.json();
    if(!r.ok)throw Error(settings.error);
    catalog=settings.catalog;
    writer=settings.writer;
    const groups=new Map();
    for(const item of catalog){
      if(!groups.has(item.group)){
        const group=document.createElement('optgroup');group.label=item.group;
        groups.set(item.group,group);category.append(group);
      }
      groups.get(item.group).append(new Option(item.number+' • '+item.label,String(item.number)));
    }
    by('provider').textContent=writer?'AI requests send the brief and selected draft to OpenAI via Codex CLI. Drafts are saved in this browser.':'Codex CLI unavailable. You can write, save and animate manually.';
  }catch(e){by('provider').textContent=e.message;}
  const id=new URLSearchParams(location.search).get('draft')||storage.getItem('kuwento.current');
  restore(id&&read(id)||clean());
}
bootstrap();
