import {requireNarration,voiceKey} from './suite-narration.js';
import {media,save,duration,esc,opts} from './suite-store.js';
import {styles,directions,cameraMoves} from './catalog.js';

export function productionControls(p){
  const style=p.runStyle||'low-poly';
  const stylesMenu=Object.entries(styles).map(([k,v])=>'<button type="button" class="styleTile" data-style="'+k+'" aria-pressed="'+(k===style)+'"><img src="/src/styles/'+k+'.jpg" alt=""><span>'+esc(v.label)+'</span></button>').join('');
  const dimensions=n=>{const long=n*16/9;return p.format==='1:1'?n+' × '+n:p.format==='9:16'?n+' × '+long:long+' × '+n;};
  return '<div class="productionControls"><h3>Cartoon production</h3><details open><summary>Cartoon style · <span id="styleLabel">'+esc(styles[style].label)+'</span></summary><div class="styleGallery">'+stylesMenu+'</div></details>'+
    '<label>Director<select id="runDirector">'+opts([['google','Google · Antigravity'],['local','Local · offline']],p.runDirector||'google')+'</select></label>'+
    '<label>Camera movement<select id="runMove">'+opts([['','Automatic per shot'],...cameraMoves.map(k=>[k,k])],p.runMove||'')+'</select></label>'+
    '<label>Lighting<select id="runLight">'+opts([['','Automatic per shot'],...Object.keys(directions).map(k=>[k,k])],p.runLight||'')+'</select></label>'+
    '<label>Render quality<select id="runQuality">'+opts([270,540,720,1080].map((n,i)=>[String(n),['Draft','Standard','HD','Full HD'][i]+' · '+dimensions(n)+' · '+(n===270?12:24)+' fps']),p.runQuality||'270')+'</select></label>'+
    '<small>Higher resolution adds detail and takes longer to render on this laptop.</small><small id="encoderState">Checking local encoder…</small>'+
    '<label><input type="checkbox" id="runReview" '+(p.runReview===false?'':'checked')+'> Codex review after render</label><button class="primary" id="startRun">Start production</button></div>';
}
export function createRunMonitor(p,ui){
  const host=document.getElementById('runMonitor');
  let timer,disposed=false,pending=false,job;
  function setEnabled(){
    const b=document.getElementById('startRun');
    if(b)b.disabled=pending||job?.status==='running'||!!(p.productionId&&!job);
  }
  function show(data){
    job=data;setEnabled();
    const base='/output/'+encodeURIComponent(data.id)+'/v'+Number(data.revision)+'/';
    const board=data.board,done=data.status==='done';
    const stamp=t=>new Date(t).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',second:'2-digit'});
    const events=(data.events||[]).map(e=>'<li><time>'+esc(stamp(e.time))+'</time><span>'+esc(e.message)+'</span></li>').join('');
    const shots=(board?.shots||[]).map((s,i)=>'<li><b>Shot '+(i+1)+' · '+Number(s.start).toFixed(1)+'s</b> '+[s.world,s.camera,s.move,s.lighting,s.action].map(esc).join(' · ')+'</li>').join('');
    const cues=(board?.audio||[]).filter(c=>c.effect).map(c=>'<li><b>'+esc(c.name)+' · '+Number(c.start).toFixed(1)+'s</b> '+esc(c.match||'')+'</li>').join('');
    const frame=Number.isFinite(data.frame)&&data.frame>0?Math.max(0,data.frame-1):null;
    const src=done?base+'preview-sheet.jpg':frame!==null?base+'frames/f'+String(frame).padStart(5,'0')+'.jpg':Number.isInteger(data.portrait)?base+'actor-'+data.portrait+'.jpg':'';
    const expanded=[...host.querySelectorAll('details')].map(item=>item.open);
    const open=expanded[0]??true;
    host.innerHTML='<div class="between"><h3>Production activity</h3><small>'+esc(data.brief.googleDirector?'Antigravity direction':'Local direction')+' · '+esc(data.status)+'</small></div><p role="status">'+esc(data.error||data.message)+'</p>'+
      (Number.isFinite(data.frame)&&data.total?'<label>Rendered frames · '+Math.min(data.frame,data.total)+' / '+data.total+'<progress max="'+data.total+'" value="'+Math.min(data.frame,data.total)+'"></progress></label>':'')+
      '<div class="runGrid">'+(src?'<img src="'+src+'" alt="Latest production preview">':'')+'<details '+(open?'open':'')+'><summary>Activity log</summary><ol class="runEvents">'+events+'</ol></details></div>'+
      (shots?'<details><summary>Shot decisions ('+board.shots.length+')</summary><ol>'+shots+'</ol></details>':'')+
      (cues?'<details><summary>Smart FX placements</summary><ul>'+cues+'</ul></details>':'')+
      '<div class="tools"><a href="/src/start.html?project='+encodeURIComponent(data.id)+'">Open shot and audio editor →</a>'+(done?'<a download href="'+base+'video.mp4">Download cartoon MP4</a>':'')+'</div>';
    host.querySelectorAll('details').forEach((item,i)=>{if(expanded[i]!==undefined)item.open=expanded[i];});
    const list=host.querySelector('.runEvents');list.scrollTop=list.scrollHeight;
  }
  async function poll(){
    if(disposed||!p.productionId)return;
    try{
      const r=await fetch('/api/stories/'+encodeURIComponent(p.productionId),{cache:'no-store'});
      const d=await r.json();if(!r.ok)throw Error(d.error||'Unable to load this run.');
      if(disposed)return;show(d);if(d.status==='running')timer=setTimeout(poll,1500);
    }catch(e){if(disposed)return;host.textContent=e.message+' Reconnecting…';timer=setTimeout(poll,4500);}
  }
  async function start(){
    if(pending||job?.status==='running')return;
    pending=true;setEnabled();
    try{
      await requireNarration(p);
      if(!p.scenes.length||p.scenes.some(s=>!s.text.trim())||duration(p)>300)throw Error('Fill every narration line and use up to five minutes per cartoon.');
      const form=new FormData();let end=0;
      const lines=p.scenes.map(s=>{const start=end;end+=s.seconds;return {text:s.text.trim(),start,end,scene:{action:s.visual}};});
      for(const [key,val] of Object.entries({title:p.title,script:lines.map(l=>l.text).join('\n'),authorTiming:JSON.stringify({lines}),narrationTimed:p.narration.method==='Measured narration per scene'?'on':'off',styles:p.runStyle||'low-poly',director:p.runDirector||'google',resolution:p.runQuality||'270',fps:(p.runQuality||'270')==='270'?'12':'24',format:p.format==='16:9'?'horizontal':p.format==='1:1'?'square':'vertical',shadows:'standard',captions:p.captions===false?'off':'on',lighting:p.runLight||'',move:p.runMove||'',target:String(end),reviewCut:p.runReview===false?'off':'on',fxMode:'auto'}))form.set(key,val);
      for(const kind of ['voice','music']){const file=await media(p.id,kind==='voice'?voiceKey(p):kind);if(file)form.append(kind,file,file.name||'Narration.wav');}
      const response=await fetch('/api/stories',{method:'POST',headers:{'x-animation-studio':'local'},body:form});
      const data=await response.json();if(!response.ok)throw Error(data.error||'Production could not start.');
      p.productionId=data.id;save(p);
      if(!disposed){show(data);host.scrollIntoView({block:'nearest'});timer=setTimeout(poll,500);}
    }catch(e){if(!disposed)ui.notice(e.message);}finally{pending=false;if(!disposed)setEnabled();}
  }
  function bind(){
    document.querySelectorAll('[data-style]').forEach(button=>button.onclick=()=>{
      p.runStyle=button.dataset.style;save(p);document.getElementById('styleLabel').textContent=styles[p.runStyle].label;
      document.querySelectorAll('[data-style]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
    });
    const encoder=document.getElementById('encoderState');
    fetch('/api/providers/encoder').then(r=>r.json()).then(data=>encoder.textContent=data.ready?'FFmpeg and FFprobe ready on this laptop.':(data.error||'Encoder unavailable. Run the Studio repair launcher.')).catch(()=>encoder.textContent='Encoder status unavailable.');
    for(const k of ['runMove','runLight','runDirector','runQuality','runReview']){
      const input=document.getElementById(k);input.onchange=()=>{p[k]=input.type==='checkbox'?input.checked:input.value;save(p);};
    }
    document.getElementById('startRun').onclick=start;setEnabled();
  }
  host.innerHTML='<h3>Production activity</h3><p class="hint">Start production to follow the director, see shot and sound choices, and watch the render.</p>';
  if(p.productionId)poll();
  return {bind,dispose(){disposed=true;clearTimeout(timer);}};
}