import {library,scoreEffects} from './foley.js';
import {timedLines} from './storyboard.mjs';

const get=id=>document.getElementById(id);
const node=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
const btn=(title,click)=>Object.assign(node('button',title),{type:'button',onclick:click});
const time=s=>Math.floor(s/60)+':'+(s%60).toFixed(1).padStart(4,'0');

export function soundDesk(form,tracks,refresh){
  const script=get('script'),panel=get('fxList'),mode=form.elements.fxMode;
  const manual=[];
  const muted=new Set();
  let active;
  function play(id){
    active?.pause();
    active=new Audio('/src/foley/'+id+'.wav');
    active.volume=get('fxVolume').valueAsNumber/100;
    active.play().catch(err=>get('fxStatus').textContent=err.message);
  }
  const bank=get('effectType');
  for(const [key,name] of Object.entries(library))bank.add(new Option(name,key));
  get('listenEffect').onclick=()=>play(bank.value);
  get('addCue').onclick=()=>{
    const at=get('cueSeconds');
    if(manual.length>=32)return get('fxStatus').textContent='Maximum of 32 manually placed effects.';
    if(!at.checkValidity()||!Number.isFinite(at.valueAsNumber))return at.reportValidity();
    manual.push({effect:bank.value,start:at.valueAsNumber});
    preview();
  };
  let handoff=null;
  function timeline(){
    const input=script.value.trim();
    const target=refresh();
    const master=tracks.get('voice')?.[0];
    if(!master&&(!target||target===handoff?.duration)&&handoff&&handoff.script===input)return handoff;
    const duration=target||master?.duration||Math.max(3,Math.ceil(input.split(/\s+/).length/2.4));
    return {duration,lines:input?timedLines(input,duration):[]};
  }
  function preview(){
    const {lines,duration}=timeline();
    const disabled=mode.value==='off';
    const auto=mode.value==='auto';
    const planned=auto?scoreEffects(lines,duration).filter(cue=>!muted.has(cue.effect)):[];
    get('fxTools').hidden=disabled;
    const box=get('sfx').closest('.trackBox');
    if(box)box.hidden=disabled;
    get('fxVolumeLabel').textContent=get('fxVolume').value+'%';
    const rows=disabled?[]:[...manual,...planned.filter(item=>!manual.some(m=>m.effect===item.effect&&Math.abs(m.start-item.start)<1.5))].sort((a,b)=>a.start-b.start);
    get('fxHint').textContent=disabled?'All separate effects are muted. Voice and your music stay on their own tracks.':
      auto?(form.elements.director?.value==='google'?'Local estimates below. Antigravity chooses the final cues during production.':'Local direction matches action words to 12 built-in effects.'):'Only effects you upload or place will play.';
    get('fxCount').textContent=rows.length?rows.length+' cue'+(rows.length>1?'s':''):'';
    panel.replaceChildren();
    get('fxStatus').textContent=auto?'Estimates • final cues follow the measured voice timing.':'';
    for(const item of rows){
      const row=node('div','');
      const detail=node('span',library[item.effect]);
      detail.append(node('small',item.word?'Auto • '+item.word:'Custom cue'));
      row.append(node('time',time(item.start)),detail,btn('Listen',()=>play(item.effect)));
      if(item.word){
        const mute=btn('Mute',()=>{muted.add(item.effect);preview();});
        mute.title='Mute all automatic uses of '+library[item.effect];
        row.append(mute);
      }else{
        const remove=btn('×',()=>{manual.splice(manual.indexOf(item),1);preview();});
        remove.setAttribute('aria-label','Remove '+library[item.effect]);
        row.append(remove);
      }
      panel.append(row);
    }
    if(auto&&muted.size)panel.append(btn('Restore muted effects ('+muted.size+')',()=>{muted.clear();preview();}));
  }
  function importScript(){
    if(!new URLSearchParams(location.search).has('from'))return;
    let story;
    try{story=JSON.parse(sessionStorage.getItem('studio.handoff'));}catch{}
    if(!story?.parts?.length)return;
    const message=get('handoff');
    message.hidden=false;
    const parts=get('storyPart');
    parts.hidden=story.parts.length===1;
    for(const [n,entry] of story.parts.entries()){
      parts.add(new Option('Part '+(n+1)+' • '+time(entry.origin)+' to '+time(entry.origin+entry.lines.at(-1).end),n));
    }
    function fill(i){
      const part=story.parts[i];
      manual.length=0;
      muted.clear();
      const total=part.lines.at(-1).end;
      const title=story.title+(story.parts.length>1?' • Part '+(i+1):'');
      form.elements.title.value=title.slice(0,70);
      script.value=part.lines.map(l=>l.text).join('\n');
      handoff={duration:total,lines:part.lines,script:script.value.trim()};
      get('editScript').href='/src/content.html?draft='+encodeURIComponent(story.key);
      get('scriptTiming').textContent=time(total)+' • '+part.lines.length+' timed lines • '+story.language;
      const target=form.elements.lengths;
      target.value=String(total);
      if(!target.value){
        target.value='custom';
        get('minutes').value=Math.floor(total/60);
        get('seconds').value=total%60;
      }
      if(story.platform==='YouTube')form.elements.format.value='horizontal';
      if(story.parts.length>1)get('cutWarning').hidden=false;
      refresh();
    }
    parts.onchange=()=>{fill(+parts.value);preview();};
    fill(0);
  }
  importScript();
  let scheduled;
  form.addEventListener('input',()=>{
    clearTimeout(scheduled);
    scheduled=setTimeout(preview,200);
  });
  get('fxModes').onchange=preview;
  form.elements.director.addEventListener('change',preview);
  get('fxVolume').oninput=()=>get('fxVolumeLabel').textContent=get('fxVolume').value+'%';
  get('sample').addEventListener('click',preview);
  get('scriptFile').addEventListener('change',()=>setTimeout(preview,500));
  for(const host of form.querySelectorAll('[data-audio]'))host.onchange=preview;
  preview();
  return body=>{
    const {duration}=timeline();
    if(handoff&&handoff.script===script.value.trim()&&(handoff.duration===duration||tracks.has('voice'))){
      body.set('authorTiming',JSON.stringify({lines:handoff.lines}));
    }
    if(mode.value!=='off'&&manual.some(c=>c.start>=duration))throw Error('Adjust effect timing to fit the story.');
    body.set('fxCues',JSON.stringify(manual));
    body.set('fxMuted',JSON.stringify([...muted]));
    if(mode.value==='off')body.delete('sfx');
    active?.pause();
  };
}
