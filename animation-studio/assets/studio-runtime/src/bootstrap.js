import {styles} from './catalog.js';
const params=new URLSearchParams(location.search);
const defaultPlan='/projects/styles/illustrated-25d/scene.json';
const planPath=params.get('plan')||defaultPlan;
const status=document.querySelector('#status');
function showError(error){window.studioError=String(error?.message||error);status.textContent='Could not load this scene: '+window.studioError+'\nChoose a different project or ask the animation-studio skill to repair its scene plan.';const shot=document.querySelector('#shot');if(shot)shot.textContent='Could not load scene';}
window.addEventListener('error',e=>showError(e.error||e.message));window.addEventListener('unhandledrejection',e=>showError(e.reason));
try{
  const plan=await fetch(planPath).then(r=>{if(!r.ok)throw new Error('Cannot load scene');return r.json();});
  const costumes=window.frameElement?.dataset.costumes;
  if(costumes&&params.has('render')){
    const edits=JSON.parse(costumes);
    for(const [i,actor] of plan.cast.entries()){
      if(actor.sequence)continue;
      const {shirt,hairStyle,outfit}=edits[i];
      Object.assign(actor,{shirt,hairStyle,outfit});
    }
  }
  const select=document.querySelector('#styles');
  for(const [value,label] of [['legacy','Original demo'],...Object.entries(styles).map(([id,s])=>[id,s.label])]){
    const option=document.createElement('option');option.value=value;option.textContent=label;select.append(option);
  }
  select.value=plan.style||'legacy';
  select.onchange=()=>{const next=select.value==='legacy'?'/projects/demo/scene.json':`/projects/styles/${select.value}/scene.json`;location.search=new URLSearchParams({plan:next}).toString();};
  if(plan.style)await import('./cartoon-studio.js');else await import('./studio.js');
  if(!params.has('render')){const {setupDesktop}=await import('./desktop.js');await setupDesktop(planPath,plan);}
}catch(error){showError(error);throw error;}
