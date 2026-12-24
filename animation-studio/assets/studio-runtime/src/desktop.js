const $=selector=>document.querySelector(selector);
async function api(route,options){const response=await fetch(route,options);const result=await response.json();if(!response.ok)throw new Error(result.error||`Local request failed (${response.status})`);return result;}
function link(label,url){const a=document.createElement('a');a.textContent=label;a.href=url;a.target='_blank';a.rel='noopener';return a;}
export async function setupDesktop(planPath,plan){
  const project=$('#project'),status=$('#render-status'),progress=$('#render-progress'),log=$('#render-log'),links=$('#render-links'),watch=$('#watch-sample'),preview=$('#render-preview'),render=$('#render-video');
  async function updateProjects(){
    const projects=await api('/api/projects');
    for(const entry of projects){const opt=document.createElement('option');opt.value=entry.plan;opt.textContent=entry.title;project.append(opt);}
    if(!projects.some(p=>p.plan===planPath)){const opt=document.createElement('option');opt.value=planPath;opt.textContent='Current custom scene';project.append(opt);}
    project.value=planPath;project.disabled=false;
    const selected=projects.find(p=>p.plan===planPath);
    $('#project-duration').textContent=`${plan.duration}s · ${plan.fps} fps · ${plan.audioMode==='silent'?'Silent':'Voiceover required'}`;
    if(selected?.example){watch.hidden=false;watch.href=selected.example;}
    project.onchange=()=>{location.search=new URLSearchParams({plan:project.value}).toString();};
  }
  try{await updateProjects();}catch{status.textContent='Preview-only mode. Start the local Studio launcher to enable one-click rendering.';preview.disabled=true;render.disabled=true;return;}
  const requiresVoice=plan.audioMode!=='silent';if(requiresVoice){render.disabled=true;status.textContent='Voiceover project: Preview stills available. For final audio and MP4 use the Animation Studio skill.';}
  let busy=false,timer=null;
  function disable(value){busy=value;preview.disabled=value;render.disabled=value||requiresVoice;}
  function display(job){
    status.textContent=job.message;progress.hidden=false;progress.value=job.progress;log.textContent=job.log;
    links.replaceChildren();for(const [key,label] of [['preview','Contact sheet'],['video','Open MP4'],['captions','Download captions'],['qa','Technical QA']])if(job.outputs?.[key])links.append(link(label,job.outputs[key]));
    if(job.status==='done'&&job.outputs?.video){const video=$('#render-result');video.src=job.outputs.video;video.hidden=false;}
    if(job.status==='running'){disable(true);timer=setTimeout(()=>poll(job.id),800);}else{disable(false);timer=null;}
  }
  async function poll(id){try{display(await api(`/api/jobs/${encodeURIComponent(id)}`));}catch(error){disable(false);status.textContent=error.message;}}
  async function launch(mode){
    if(busy)return;window.studio?.pause();clearTimeout(timer);disable(true);links.replaceChildren();$('#render-result').hidden=true;
    status.textContent='Starting renderer. You can leave this tab open.';log.textContent='';progress.hidden=false;progress.value=0;
    try{display(await api('/api/render',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({plan:planPath,mode,resolution:$('#resolution').value})}));}
    catch(error){disable(false);status.textContent=error.message;}
  }
  preview.onclick=()=>launch('preview');render.onclick=()=>launch('mp4');
  try{const existing=await api('/api/current-job');if(existing)display(existing);}catch{}
}
