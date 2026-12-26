import {narrationPage,requireNarration} from './suite-narration.js';
import {writer} from './suite-writer.js';
import {createRunMonitor} from './suite-production.js';
import {bootstrap,projects,create,scene,save,colors,duration,stamp,esc,opts,api} from './suite-store.js';
import {videoStudio,disposeVideo} from './suite-video.js';
import {usage,settings} from './suite-usage.js';
const $=s=>document.querySelector(s);
const on=(id,fn)=>{const node=document.getElementById(id);if(node)node.onclick=fn;};
const screens={projects:'Projects',content:'Content Studio',narration:'Narration',video:'Video Studio',usage:'Usage'};
const stages=['Script','Narration','Video','Export'];
let stopMonitor=()=>{};
let project,page,selected=0,filter='All projects',search='',noticeTimer;
bootstrap();
export function notice(msg){$('#notice').textContent=msg;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('#notice').textContent='',4500);}
export function dialog(html){$('#dialogBody').innerHTML=html;const d=$('#modal');if(!d.open)d.showModal();}
export function close(){if($('#modal').open)$('#modal').close();}
on('closeModal',close);
export function go(screen,id=project?.id){location.hash=screen+(id&&['content','narration','video'].includes(screen)?'/'+id:'');}
function route(){
  disposeVideo();stopMonitor();stopMonitor=()=>{};close();
  const [name,id]=location.hash.slice(1).split('/');
  page=screens[name]?name:'projects';
  const list=projects();project=list.find(p=>p.id===id)||list.find(p=>p.id===sessionStorage.getItem('aiStudio.active'))||list[0];
  if(project)sessionStorage.setItem('aiStudio.active',project.id);
  if(!project&&['content','narration','video'].includes(page)){go('projects');return;}
  selected=Math.min(selected,(project?.scenes.length||1)-1);
  document.title=screens[page]+' · AI Studio';
  $('nav').innerHTML=Object.entries(screens).map(([k,v])=>'<a class="'+(k===page?'current':'')+'" href="#'+k+(['video','narration','content'].includes(k)&&project?'/'+project.id:'')+'">'+v+'</a>').join('');
  $('#actions').innerHTML='';
  if(name==='production'&&/^web-[a-f0-9-]{36}$/.test(id||'')){
    document.title='Production activity · AI Studio';
    $('#app').innerHTML='<section class="work"><h1>Production activity</h1><section id="runMonitor" class="runMonitor"></section></section>';
    const monitor=createRunMonitor({productionId:id},{notice});stopMonitor=monitor.dispose;return;
  }
  if(page==='projects')dashboard();
  if(page==='content')content();
  if(page==='narration')stopMonitor=narrationPage(project,{dialog,close,notice,go});
  if(page==='video'){
    $('#app').innerHTML='<p class="work">Checking narration…</p>';
    const active=project;
    requireNarration(active).then(()=>{if(page==='video'&&project===active)videoStudio(active,{dialog,close,notice,go});}).catch(e=>{if(page==='video'&&project===active){notice(e.message);go('narration',active.id);}});
  }
  if(page==='usage')usage();
}
function fresh(){
  dialog('<h2>New project</h2><form id="newForm"><label>Project title<input id="newTitle" required maxlength="90" value="Untitled project"></label><label>Scene outline<select id="template">'+opts(['Four-part story','Blank scene'],'Four-part story')+'</select></label><button class="primary">Create project</button></form>');
  $('#newTitle').select();$('#newForm').onsubmit=e=>{e.preventDefault();const title=$('#newTitle').value.trim();if(!title)return;const p=create(title,$('#template').value==='Blank scene'?[scene('Opening')]:undefined,projects().length%4);selected=0;close();go('content',p.id);};
}
function status(p){return p.stage===3?'Completed':p.stage===0?'Draft':'Ongoing';}
function dashboard(){
  $('#actions').innerHTML='<input id="search" aria-label="Search projects" placeholder="Search projects…"><button class="primary" id="new">+ New project</button>';on('new',fresh);
  $('#app').innerHTML='<div class="layout projects"><aside class="side">'+['All projects','Ongoing','Drafts','Completed','Templates','Media library','Settings'].map(f=>'<button data-filter="'+f+'" class="'+(f===filter?'current':'')+'">'+f+'</button>').join('')+'</aside><section class="work"><h1>My projects</h1><div class="cards" id="cards"></div><h2>'+esc(filter)+'</h2><div class="box"><table><thead><tr><th>Project</th><th>Stage</th><th>Status</th><th>Last edited</th><th></th></tr></thead><tbody id="rows"></tbody></table></div><details style="margin-top:18px"><summary>Existing cartoon productions</summary><div id="legacy"></div></details></section></div>';
  api('stories').then(r=>r.json()).then(jobs=>{if($('#legacy'))$('#legacy').innerHTML=jobs.length?jobs.map(j=>'<p><a href="#production/'+encodeURIComponent(j.id)+'">'+esc(j.title)+'</a> · '+esc(j.status)+'</p>').join(''):'No rendered cartoons yet.';}).catch(()=>{});
  document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{
    const f=b.dataset.filter;if(f==='Settings')return settings({dialog,notice});
    if(f==='Templates')return fresh();
    if(f==='Media library'){dialog('<h2>Project media</h2>'+projects().map(p=>'<p>'+esc(p.title)+' · '+esc([p.voiceName,p.musicName,...p.scenes.map(s=>s.imageName)].filter(Boolean).join(', ')||'No imported media')+'</p>').join(''));return;}
    filter=f;dashboard();
  });
  function draw(){
    const list=projects().filter(p=>p.title.toLowerCase().includes(search.toLowerCase())&&(filter==='All projects'||filter===(status(p)==='Draft'?'Drafts':status(p))));
    $('#cards').innerHTML=list.slice(0,3).map(p=>'<article class="card"><div class="cover" style="background:'+colors[p.color%4]+'"></div><h3>'+esc(p.title)+'</h3><small>'+esc(p.stage===0?'Script draft in progress':p.stage===3?'Export completed':'Scene timeline ready')+'</small><div class="stagebar">'+stages.map((s,i)=>'<small class="'+(i<p.stage?'past':i===p.stage?'now':'')+'">'+(i<p.stage?'✓ ':i===p.stage?'● ':'○ ')+s+'</small>').join('')+'</div><button class="secondary" data-open="'+p.id+'">Open in '+(p.stage>=2?'Video':'Content')+' Studio</button></article>').join('');
    $('#rows').innerHTML=list.map(p=>'<tr><td>'+esc(p.title)+'</td><td>'+stages[p.stage]+'</td><td>'+status(p)+'</td><td>'+new Date(p.updated).toLocaleDateString()+'</td><td><button data-open="'+p.id+'" aria-label="Open '+esc(p.title)+'">Open</button></td></tr>').join('')||'<tr><td colspan="5">No matching projects.</td></tr>';
    document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{const p=list.find(x=>x.id===b.dataset.open);selected=0;go(p.stage>=2?'video':'content',p.id);});
  }
  $('#search').value=search;$('#search').oninput=e=>{search=e.target.value;draw();};draw();
}
function content(){
  const p=project;
  $('#actions').innerHTML='<small id="saved">'+esc(p.title)+' · Saved</small><button id="history">Version history</button><button class="primary" id="send">Prepare narration →</button>';
  $('#app').innerHTML='<div class="layout content"><aside class="side"><h3>Scene outline</h3>'+p.scenes.map((s,i)=>'<button class="outline '+(selected===i?'chosen':'')+'" data-jump="'+i+'"><b>Scene '+(i+1)+'</b> · '+esc(s.name)+'<br><small>'+stamp(s.seconds)+'</small></button>').join('')+'<button id="add">+ Add scene</button></aside><section class="work"><section id="writerFlow" class="writerFlow"></section><div class="between"><h1>Script: '+esc(p.title)+'</h1><small id="total">'+p.scenes.length+' scenes · '+stamp(duration(p))+'</small></div><div class="tools toolbar"><button id="bold" aria-pressed="'+!!p.scenes[selected].bold+'">Bold</button><button id="italic">Italic</button><button id="rename">Rename</button><button id="editScene">Scene settings</button><button id="comment">Comment</button><button id="read">Read aloud</button></div>'+p.scenes.map((s,i)=>'<article class="scene" id="scene'+i+'"><div class="between"><h3>Scene '+(i+1)+' · '+esc(s.name)+'</h3><small>'+stamp(s.seconds)+'</small></div><div class="fields">'+[['text','Narration'],['visual','Visual prompt']].map(([k,label])=>'<label>'+label+'<textarea style="font-weight:'+(k==='text'&&s.bold?'700':'400')+';font-style:'+(k==='text'&&s.italic?'italic':'normal')+'" data-i="'+i+'" data-k="'+k+'" placeholder="'+(k==='text'?'Write the spoken line…':'Describe the shot…')+'">'+esc(s[k])+'</textarea></label>').join('')+'</div>'+(s.comment?'<small>Comment · '+esc(s.comment)+'</small>':'')+'</article>').join('')+'</section><aside class="panel"><h3>Quick actions</h3><button id="duplicate">Duplicate selected scene</button><button id="up">Move scene earlier</button><button id="down">Move scene later</button></aside></div>';
  function changed(){$('#send').disabled=!!p.writerFlow?.task||p.scenes.some(s=>!s.text.trim());if(p.stage>=2)p.stage=1;save(p);$('#saved').textContent=p.title+' · Saved';}
  document.querySelectorAll('[data-i]').forEach(t=>{t.onfocus=()=>{selected=+t.dataset.i;document.querySelectorAll('[data-jump]').forEach(b=>b.classList.toggle('chosen',+b.dataset.jump===selected));};t.oninput=()=>{p.scenes[+t.dataset.i][t.dataset.k]=t.value;changed();};});
  document.querySelectorAll('[data-jump]').forEach(b=>b.onclick=()=>$('#scene'+b.dataset.jump+' textarea').focus());
  writer(p,$('#writerFlow'),()=>{selected=0;content();});
  function edit(fn){fn();changed();content();}
  for(const prop of ['bold','italic'])on(prop,()=>edit(()=>{p.scenes[selected][prop]=!p.scenes[selected][prop];}));
  on('add',()=>edit(()=>{selected=p.scenes.push(scene())-1;}));on('duplicate',()=>edit(()=>{p.scenes.splice(selected+1,0,{...p.scenes[selected],id:crypto.randomUUID()});selected++;}));
  for(const [key,delta] of [['up',-1],['down',1]])on(key,()=>{const n=selected+delta;if(n>=0&&n<p.scenes.length)edit(()=>{[p.scenes[n],p.scenes[selected]]=[p.scenes[selected],p.scenes[n]];selected=n;});});
  function field(title,value,apply,seconds=false){dialog('<h2>'+title+'</h2><form id="modify"><input id="val" required maxlength="300" value="'+esc(value)+'">'+(seconds?'<label>Duration in seconds<input id="sec" type="number" min="1" max="300" required value="'+p.scenes[selected].seconds+'"></label>':'')+'<p></p><button class="primary">Save</button></form>');$('#modify').onsubmit=e=>{e.preventDefault();edit(()=>apply($('#val').value.trim(),Number($('#sec')?.value)));close();};}
  on('rename',()=>field('Project title',p.title,v=>p.title=v||p.title));on('editScene',()=>field('Scene name',p.scenes[selected].name,(v,sec)=>Object.assign(p.scenes[selected],{name:v,seconds:sec}),true));on('comment',()=>field('Scene comment',p.scenes[selected].comment||'',v=>p.scenes[selected].comment=v));
  on('read',()=>{if(!window.speechSynthesis)return notice('Browser read-aloud is unavailable.');speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(p.scenes[selected].text);u.lang=p.language==='English'?'en-US':'fil-PH';speechSynthesis.speak(u);});
  on('history',()=>{dialog('<h2>Version history</h2>'+p.versions.map((v,i)=>'<p>'+new Date(v.date).toLocaleString()+' · '+v.scenes.length+' scenes <button data-restore="'+i+'">Restore copy</button></p>').join('')+'<button id="snapshot">Save checkpoint</button>');on('snapshot',()=>{checkpoint();save(p);close();notice('Checkpoint saved.');});document.querySelectorAll('[data-restore]').forEach(b=>b.onclick=()=>{const q=create(p.title+' · restored',structuredClone(p.versions[+b.dataset.restore].scenes),p.color);go('content',q.id);});});
  function checkpoint(){p.versions.unshift({date:Date.now(),scenes:structuredClone(p.scenes)});p.versions=p.versions.slice(0,12);}
  on('send',()=>{if(p.scenes.some(s=>!s.text.trim()))return notice('Add narration to each scene before sending.');checkpoint();p.stage=1;save(p);go('narration',p.id);});
}
window.addEventListener('hashchange',route);window.addEventListener('storage',e=>{if(page==='projects'&&e.key?.startsWith('aiStudio.project.'))dashboard();});route();