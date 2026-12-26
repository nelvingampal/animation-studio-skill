import {api,esc,opts,save,scene} from './suite-store.js';

let catalog;
function loadCatalog(){
  if(!catalog)catalog=api('content/settings').then(r=>r.json()).catch(e=>{catalog=null;throw e;});
  return catalog;
}
const progress={ideas:'Finding ten topics',angles:'Analyzing the topic',draft:'Writing narration and visual directions'};
export function writer(p,host,onReady){
  const w=p.writerFlow||={mode:'ideas',seconds:30};
  let submitting=false;
  const q=id=>host.querySelector('#'+id);
  function keep(){save(p);}
  function resetChoices(){delete w.angles;delete w.chosenTopic;delete w.error;}
  function paint(){
    if(!host.isConnected)return;
    const busy=submitting||!!w.task,ideas=w.ideas||[],angles=w.angles||[];
    const active=w.task?.op;
    host.innerHTML='<div class="between"><h2>Content Studio</h2><small>Topic → Treatment → Script</small></div>'+
      '<fieldset '+(busy?'disabled':'')+'><div class="tools"><button id="ideaMode" aria-pressed="'+(w.mode==='ideas')+'">Suggest topics</button><button id="ownMode" aria-pressed="'+(w.mode==='own')+'">My own topic</button></div>'+
      '<div class="briefFields"><label>Language<select id="writerLang">'+opts(['Filipino','Taglish','English','Bisaya'],p.language)+'</select></label><label>Duration<select id="writerTime">'+opts([15,30,45,60,120,150,180,300].map(n=>[String(n),n>=60?(n/60)+' min':n+' sec']),String(w.seconds))+'</select></label></div>'+
      (w.mode==='ideas'?'<label>Category<select id="writerCat"><option value="">Any category</option></select></label><label>Theme (optional)<input id="theme" placeholder="Hal. mga kuwento sa probinsya" value="'+esc(w.theme)+'"></label>':'<label>Your topic<input id="ownTopic" maxlength="600" placeholder="Anong gusto mong ikuwento?" value="'+esc(w.ownTopic)+'"></label>')+
      '<details><summary>Creative brief</summary><label>Audience, story flow or recurring character<textarea id="writerNote" maxlength="1100">'+esc(w.note)+'</textarea></label><label><input type="checkbox" id="research" '+(w.research?'checked':'')+'> Verify timely ideas and facts with web search</label></details>'+
      (w.mode==='ideas'?'<button id="getIdeas" class="primary">'+(ideas.length?'Refresh topic suggestions':'Suggest 10 topics')+'</button>':'<button id="analyze" class="primary">Analyze my topic</button>')+
      (w.mode==='ideas'&&ideas.length?'<details '+(!angles.length?'open':'')+'><summary>Suggested topics ('+ideas.length+')</summary><div class="ideaList">'+ideas.map((v,i)=>'<div><button data-idea="'+i+'"><b>'+esc(v.title)+'</b><span>'+esc(v.premise)+'</span><small>'+esc(v.share)+'</small></button>'+(v.evidence?'<a href="'+esc(v.evidence)+'" target="_blank" rel="noreferrer">Verified source ↗</a>':'')+'</div>').join('')+'</div></details>':'')+
      (angles.length?'<h3>Choose a treatment for '+esc(w.chosenTopic)+'</h3><p class="hint">Select one to generate the timed script and scene directions.</p><div class="treatments">'+angles.map((v,i)=>'<button data-angle="'+i+'"><small>'+esc(v.style)+(v.fiction?' · Fiction':' · Factual')+'</small><b>'+esc(v.title)+'</b><span>'+esc(v.hook)+'</span><small>'+esc(v.reason)+'</small><strong>Write this script →</strong></button>').join('')+'</div>':'')+
      '</fieldset><p role="status" id="writerProgress">'+esc(w.error|| (active?progress[active]+'…':submitting?'Sending request…':w.completed?'Script saved below. Review it, then choose Send to Video Studio.':''))+'</p>'+
      (w.completed&&w.review?'<details><summary>Editorial review and sources</summary><p>'+esc(w.review)+'</p>'+(w.sources||[]).map(url=>'<p><a href="'+esc(url)+'" target="_blank" rel="noreferrer">'+esc(url)+'</a></p>').join('')+'</details>':'');
    if(q('writerCat')){
      const select=q('writerCat');loadCatalog().then(({catalog})=>{if(!select.isConnected)return;for(const row of catalog)select.add(new Option(row.number+'. '+row.label,String(row.number)));select.value=w.category||'';}).catch(()=>{});
      select.onchange=()=>{w.category=select.value;w.ideas=[];resetChoices();keep();paint();};
    }
    function mode(next){if(w.mode===next)return;w.mode=next;resetChoices();keep();paint();}
    q('ideaMode').onclick=()=>mode('ideas');q('ownMode').onclick=()=>mode('own');
    q('writerLang').onchange=e=>{p.language=e.target.value;resetChoices();w.ideas=[];keep();paint();};
    q('writerTime').onchange=e=>{w.seconds=+e.target.value;resetChoices();keep();paint();};
    for(const [id,key] of [['theme','theme'],['ownTopic','ownTopic'],['writerNote','note']])if(q(id))q(id).oninput=e=>{w[key]=e.target.value;keep();};
    if(q('ownTopic'))q('ownTopic').oninput=e=>{w.ownTopic=e.target.value;if(w.angles?.length){resetChoices();host.querySelector('.treatments')?.replaceChildren();}keep();};
    q('research').onchange=e=>{w.research=e.target.checked;keep();};
    if(q('getIdeas'))q('getIdeas').onclick=()=>launch('ideas',{topic:w.theme});
    if(q('analyze'))q('analyze').onclick=()=>analyze(w.ownTopic||'');
    host.querySelectorAll('[data-idea]').forEach(b=>b.onclick=()=>{const idea=ideas[+b.dataset.idea];analyze(idea.title,idea.premise);});
    host.querySelectorAll('[data-angle]').forEach(b=>b.onclick=()=>{const a=angles[+b.dataset.angle];launch('draft',{topic:w.chosenTopic,style:a.style,fiction:a.fiction,direction:[w.note,w.premise,a.title,a.hook,a.reason].filter(Boolean).join('\n')});});
    const send=document.querySelector('#send');if(send)send.disabled=busy||p.scenes.some(s=>!s.text.trim());
  }
  function analyze(topic,premise=''){
    if(!topic.trim()){q('writerProgress').textContent='Enter a topic first.';q('ownTopic')?.focus();return;}
    w.chosenTopic=topic.trim();w.premise=premise;w.angles=[];launch('angles',{topic:w.chosenTopic,direction:[w.note,premise].filter(Boolean).join('\n')});
  }
  async function launch(op,fields){
    if(w.task||submitting)return;
    submitting=true;w.error='';paint();
    try{
      const language=({'Filipino':'Filipino / Tagalog',Bisaya:'Bisaya / Cebuano'})[p.language]||p.language;
      const r=await (await api('content/generate',{op,authorize:true,language,category:w.category||'',duration:w.seconds,flow:'standard',research:!!w.research,direction:w.note||'',...fields})).json();
      w.task={id:r.id,op};keep();
    }catch(e){w.error=e.message;keep();}finally{submitting=false;paint();}
    if(w.task&&host.isConnected)poll();
  }
  async function poll(){
    const task=w.task;if(!task)return;
    try{
      while(host.isConnected&&w.task?.id===task.id){
        const r=await (await api('content/'+encodeURIComponent(task.id))).json();
        if(!host.isConnected||w.task?.id!==task.id)return;
        if(r.state==='failed')throw Error(r.error);
        if(r.state==='done'){
          delete w.task;
          if(task.op==='ideas'){w.ideas=r.data.ideas;resetChoices();}
          if(task.op==='angles')w.angles=r.data.angles;
          if(task.op==='draft'){
            p.versions.unshift({date:Date.now(),scenes:structuredClone(p.scenes)});p.versions=p.versions.slice(0,12);
            p.scenes=r.data.lines.map(l=>scene(l.label,l.end-l.start,l.text,l.visual));
            p.title=r.data.title||w.chosenTopic;p.topic=w.chosenTopic;p.stage=1;
            w.completed=true;w.review=r.data.review;w.sources=r.data.sources;
          }
          keep();if(task.op==='draft')onReady();else paint();return;
        }
        await new Promise(r=>setTimeout(r,1100));
      }
    }catch(e){if(!host.isConnected)return;delete w.task;w.error=e.message;keep();paint();}
  }
  paint();if(w.task)poll();
}