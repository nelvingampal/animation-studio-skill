import {library} from './foley.js';
import {connectTimeline} from './cut.js';
import {styles} from './catalog.js';
import {controls} from './storyboard.mjs';

const endpoint='/api/stories';
const stages=['Script','Characters','Storyboard','Previews','Render','Export','Ready'];
const el=(tag,text,cls)=>Object.assign(document.createElement(tag),{textContent:text,className:cls||''});
const pretty=s=>s.replaceAll('-',' ').replace(/^\w/,c=>c.toUpperCase());
const stamp=s=>Math.floor(s/60)+':'+(s%60).toFixed(1).padStart(4,'0');
const frameName=n=>'f'+String(n).padStart(5,'0')+'.jpg';

async function api(url,body){
  const response=await fetch(url,body?{method:'POST',headers:{'x-animation-studio':'local'},body}:{});
  const result=await response.json();
  if(!response.ok)throw Error(result.error||'Could not open the project.');
  return result;
}

export function connect(get,form){
  const editor=get('inspector'),image=get('renderImage'),video=get('final'),tape=get('tape');
  const screen=get('screen'),waiting=get('waiting');
  const tabs=['Shots','Cast','Audio','Script'];
  let job,board,tab=0,selected=0,follow=true,dirty=false,preview=null,stopAt=null;
  let previewObserver=null;
  let base='',timer,lastFrame,version='',liveScene;
  let seekTime=null;
  const timeline=connectTimeline(get,{
    job:()=>job,follow:()=>follow,dirty:()=>dirty,
    play(t){
      get('live').click();
      video.currentTime=t;
      video.play().catch(e=>issue(e.message));
    },
    changed(){setDirty();},
    jump(t,index,type,which){
      selected=index;
      tab=type==='lines'?3:type==='shots'?0:2;
      markShot(index);
      inspect();
      const control=tab===2?editor.querySelectorAll('.asset')[which]:tab===3?editor.querySelectorAll('label')[which]:null;
      if(control){
        control.classList.add('picked');
        editor.scrollTop=control.offsetTop-editor.offsetTop-12;
      }
      stopAt=null;
      video.pause();
      if(job.status==='done'&&!dirty){
        if(!follow||video.getAttribute('src')!==base+'video.mp4')get('live').click();
        video.currentTime=t;
        get('screenTitle').textContent='Cut • Shot '+(index+1);
      }else{
        seekTime=t;
        if(liveScene||preview)focusView();
        else previewShot();
      }
    }
  });
  const url=id=>'/src/start.html?project='+encodeURIComponent(id);
  get('library').onclick=async ()=>{
    get('history').textContent='Opening projects…';
    get('saved').showModal();
    try{
      const items=await api(endpoint);
      get('history').textContent=items.length?'':'No productions yet. Start with a script.';
      for(const item of items){
        const link=el('a',item.title);
        link.href=url(item.id);
        link.append(el('small',item.status+' · v'+item.revision));
        get('history').append(link);
      }
    }catch(e){get('history').textContent=e.message;}
  };
  get('dismiss').onclick=()=>get('saved').close();
  const steps=stages.map((name,index)=>{
    const li=el('li','');
    li.append(el('span',index+1),name);
    get('steps').append(li);
    return li;
  });
  for(const [i,title] of tabs.entries()){
    const btn=el('button',title);
    btn.onclick=()=>{tab=i;inspect();};
    get('tabs').append(btn);
  }
  const issue=error=>{
    get('issue').hidden=!error;
    get('issue').textContent=error||'';
  };
  function drawFrame(src){
    if(src===lastFrame)return;
    lastFrame=src;
    const thumb=new Image();
    thumb.onload=()=>{
      if(lastFrame!==src||!follow||job.status==='done')return;
      image.src=src;
      image.hidden=false;
      waiting.hidden=true;
    };
    thumb.onerror=()=>{if(lastFrame===src)lastFrame=null;};
    thumb.src=src;
  }
  function clearPreview(){
    preview?.remove();
    preview=null;
    previewObserver?.disconnect();previewObserver=null;
    liveScene=null;
    video.pause();
    stopAt=null;
  }
  function monitor(){
    const done=job.status==='done';
    get('live').hidden=follow;
    get('live').textContent=done?'Back to MP4':'Follow render';
    get('watch').hidden=!done||!board||follow;
    if(!follow)return;
    get('screenTitle').textContent=done?'Final cut':job.step===4?'Live render':'Scene preview';
    if(done){
      waiting.hidden=image.hidden=true;
      video.hidden=false;
      if(video.getAttribute('src')!==base+'video.mp4'){
        video.src=base+'video.mp4';
        markShot(0);
        timeline.tick(0);
      }
      return;
    }
    const frame=job.frame??job.still;
    if(Number.isFinite(frame)){
      const folder=job.frame===null?'stills':'frames';
      const n=Math.min(frame,job.total-1);
      if(board){
        const hit=board.shots.findIndex(s=>s.end>n/job.brief.fps);
        markShot(hit<0?board.shots.length-1:hit);
      }
      drawFrame(base+folder+'/'+frameName(n));
    }else if(job.board){
      if(Number.isInteger(job.portrait)){
        drawFrame(base+'actor-'+job.portrait+'.jpg');
        get('screenTitle').textContent='Character • '+board.cast[job.portrait].name;
      }
      waiting.textContent='Drawing '+board.cast.map(a=>a.name).join(' & ')+'…';
    }
  }
  function focusView(){
    if(!liveScene)return;
    const shot=board.shots[selected];
    const current=liveScene.plan.shots[selected];
    for(const key of ['world','camera','move','lighting'])current[key]=shot[key];
    if(!['wide','medium','establishing'].includes(shot.camera))delete current.frameActors;
    const pose=current.actors[current.focus];
    Object.assign(pose,{action:shot.action,expression:shot.expression});
    if(liveScene.plan.subtitles)liveScene.plan.subtitles=board.lines;
    const at=seekTime!==null&&seekTime>=shot.start&&seekTime<shot.end?seekTime:(shot.start+shot.end)/2;
    liveScene.renderFrame(Math.floor(at*job.brief.fps));
    timeline.tick(at);
    get('screenTitle').textContent='Shot '+(selected+1)+' • Live preview';
  }
  function previewShot(){
    if(liveScene&&preview&&tab!==1){focusView();return;}
    clearPreview();
    follow=false;
    lastFrame=null;
    image.hidden=video.hidden=true;
    waiting.hidden=false;
    waiting.textContent='Opening interactive preview…';
    get('screenTitle').textContent='Shot '+(selected+1)+' • Live preview';
    get('live').hidden=false;
    get('watch').hidden=job.status!=='done';
    const view=document.createElement('iframe');
    preview=view;
    view.title='Interactive shot';
    const width=job.brief.width,height=job.brief.height;
    const scale=480/Math.max(width,height);
    const w=Math.round(width*scale),h=Math.round(height*scale);
    view.width=w;view.height=h;
    const updateScale=()=>{
      view.style.transform='scale('+Math.min(screen.clientWidth/w,screen.clientHeight/h)+')';
    };
    view.style.position='absolute';
    view.style.left='50%';
    view.style.top='50%';
    view.style.marginLeft=(-w/2)+'px';
    view.style.marginTop=(-h/2)+'px';
    updateScale();
    view.onload=()=>{
      let checks=0;
      function ready(){
      if(preview!==view)return;
      const win=view.contentWindow;
      if(!win.studio && !win.studioError && ++checks<220){
        setTimeout(ready,80);
        return;
      }
      if(!win.studio){waiting.textContent=win.studioError||'Could not load the scene.';view.hidden=true;return;}
      waiting.hidden=true;
      liveScene=win.studio;
      focusView();
      }
      ready();
    };
    view.dataset.costumes=JSON.stringify(board.cast);
    view.src='/?render=1&w='+w+'&h='+h+'&plan='+encodeURIComponent(base+'scene.json');
    screen.append(view);
    previewObserver=new ResizeObserver(updateScale);
    previewObserver.observe(screen);
  }
  function markShot(i){
    if(!board)return;
    if(follow&&selected!==i&&!dirty&&tab===0&&!editor.contains(document.activeElement)){
      selected=i;inspect();
    }
    [...tape.children].forEach((b,n)=>b.classList.toggle('on',i===n));
    const s=board.shots[i];
    get('shotInfo').textContent='Shot '+(i+1)+' / '+board.shots.length+'   •   '+stamp(s.start)+' – '+stamp(s.end);
  }
  function selectShot(index){
    seekTime=null;
    selected=index;
    markShot(index);
    tab=0;
    inspect();
    previewShot();
  }
  function redrawTape(){
    tape.replaceChildren();
    for(const [i,s] of board.shots.entries()){
      const btn=el('button','');
      const mid=Math.round((s.start+s.end)*job.brief.fps/2);
      const thumb=Object.assign(new Image(),{alt:'',loading:'lazy'});
      thumb.dataset.source=base+'stills/'+frameName(mid);
      thumb.dataset.frame=String(mid);
      btn.append(thumb,el('span',String(i+1).padStart(2,'0')+'   '+stamp(s.start)));
      btn.onclick=()=>selectShot(i);
      tape.append(btn);
    }
    markShot(0);
  }
  function updateImages(){
    for(const img of editor.querySelectorAll('img[data-portrait]')){
      if(Number.isInteger(job.portrait)&&Number(img.dataset.portrait)<=job.portrait){
        img.src=base+'actor-'+img.dataset.portrait+'.jpg';
        delete img.dataset.portrait;
      }else if(job.status==='done'&&!Number.isInteger(job.portrait)){
        img.hidden=true;
      }
    }
    for(const img of tape.querySelectorAll('img[data-source]')){
      if(job.status==='done'||job.step>=4||Number.isFinite(job.still)&&job.still>=Number(img.dataset.frame)){
        img.src=img.dataset.source;
        img.removeAttribute('data-source');
      }
    }
  }
  function setDirty(){
    dirty=true;
    get('editNote').textContent='Edits are staged. Render a new version to apply them and keep this cut.';
    get('again').disabled=job.status==='running';
    timeline.arrange();
    get('cutMode').textContent='Pending edits';
    focusView();
  }
  function field(box,object,key,name,options){
    const label=el('label',name);
    let input;
    if(options){
      input=document.createElement('select');
      for(const value of options)input.add(new Option(pretty(value),value));
    }else{
      input=document.createElement('input');
      input.type=key==='shirt'?'color':'number';
      if(input.type==='number'){input.min=0;input.max=key==='gain'?1:job.duration;input.step='any';}
    }
    input.value=object[key];
    input.onchange=()=>{
      if(!input.checkValidity()||input.type==='number'&&!Number.isFinite(input.valueAsNumber)){
        input.value=object[key];return;
      }
      if(key==='start'){
        const span=object.sourceLength??object.end-object.start;
        object.sourceLength=span;
        object.start=Math.min(input.valueAsNumber,job.duration-1/job.brief.fps);
        input.value=object.start;
        object.end=Math.min(job.duration,object.start+span);
      }else object[key]=input.type==='number'?input.valueAsNumber:input.value;
      setDirty();
      if(tab===1){
        const index=board.shots.findIndex(s=>s.focus===object.id);
        selected=Math.max(0,index);
        markShot(selected);
        previewShot();
      }else if(tab===0&&!liveScene)previewShot();
    };
    label.append(input);
    box.append(label);
  }
  function inspect(){
    editor.replaceChildren();
    editor.scrollTop=0;
    [...get('tabs').children].forEach((b,i)=>b.classList.toggle('on',i===tab));
    if(!board){editor.append(el('p','Reading your script to find the cast and story beats…'));return;}
    const {shots,cast,lines,audio}=board;
    if(tab===0){
      const shot=shots[selected],person=cast.find(c=>c.id===shot.focus);
      editor.append(el('h3','Shot '+(selected+1)+'   •   '+person.name),el('p',shot.caption,'script'));
      const box=el('div','','fields');
      for(const key of ['world','camera','move','lighting','action','expression']){
        field(box,shot,key,key==='move'?'Movement':key==='world'?'Location':pretty(key),key==='action'&&person.clips?person.clips:controls[key]);
      }
      editor.append(box);
    }
    if(tab===1)for(const actor of cast){
      const title=el('h3',actor.name);
      const button=el('button','View character');
      const index=shots.findIndex(s=>s.focus===actor.id);
      button.onclick=()=>{selected=Math.max(index,0);markShot(selected);previewShot();};
      const row=el('div','','bar');row.append(title,button);
      const portrait=Object.assign(new Image(),{alt:actor.name,className:'portrait'});
      portrait.dataset.portrait=String(cast.indexOf(actor));
      row.prepend(portrait);
      editor.append(row);
      if(!actor.drawn){
        const box=el('div','','fields');
        field(box,actor,'hairStyle','Hair',controls.hairStyle);
        field(box,actor,'outfit','Outfit',controls.outfit);
        field(box,actor,'shirt','Shirt color');
        editor.append(box);
      }else editor.append(el('p','Frame animation uses pre-drawn costumes.'));
      editor.append(el('hr',''));
    }
    if(tab===2){
      editor.append(el('h3',job.voice?'Master • '+job.voice:'No narration'));
      if(job.brief.sound?.mode==='auto'&&!job.effects)editor.append(el('p','No matching action found. The original mix is preserved.'));
      editor.append(el('p',audio.length?'Cue start in seconds • volume from 0 to 1.':'No separate sound cues.'));
      for(const cue of audio){
        const row=el('div','','asset');
        row.append(el('h3',cue.name),el('small',cue.kind+' • '+stamp(cue.start)+' – '+stamp(cue.end)));
        if(cue.effect){
          const btn=el('button','Listen');
          btn.type='button';
          btn.onclick=()=>new Audio('/src/foley/'+cue.effect+'.wav').play().catch(e=>issue(e.message));
          const mute=el('button',cue.gain?'Mute':'Unmute');
          mute.type='button';
          mute.onclick=()=>{
            cue.gain=cue.gain?0:.25;
            setDirty();
            inspect();
          };
          const replacement=el('select');
          replacement.setAttribute('aria-label','Replace '+cue.name);
          for(const [key,title] of Object.entries(library))replacement.add(new Option(title,key));
          replacement.value=cue.effect;
          replacement.onchange=()=>{cue.effect=replacement.value;cue.name=library[cue.effect];cue.origin='custom';setDirty();inspect();};
          const remove=el('button',cue.remove?'Restore cue':'Remove cue');
          remove.type='button';
          remove.onclick=()=>{cue.remove=!cue.remove;setDirty();inspect();};
          row.append(replacement,remove);
          row.append(el('p',cue.origin==='smart'?'Auto: '+cue.match:'Manually placed'),btn,mute);
        }
        const box=el('div','','fields');
        field(box,cue,'start','Start (s)');
        field(box,cue,'gain','Gain');
        row.append(box);
        editor.append(row);
      }
    }
    if(tab===3){
      editor.append(el('h3',job.method||'Script timing'));
      if(job.review)editor.append(el('p','Estimated alignment. Review caption timing against the master before publishing.','bad'));
      for(const line of lines){
        const time=el('small',stamp(line.start)+' to '+stamp(line.end));
        if(!job.brief.captions){editor.append(time,el('p',line.text));continue;}
        const field=el('label','');
        const input=document.createElement('textarea');
        input.rows=2;
        input.maxLength=Math.max(500,line.text.length);
        input.value=line.text;
        input.oninput=()=>{
          line.text=input.value;
          setDirty();
          if(!liveScene&&!preview){
            selected=Math.max(0,board.shots.findIndex(s=>s.end>line.start));
            seekTime=line.start;markShot(selected);previewShot();
          }
        };
        field.append(time,input);
        editor.append(field);
      }
      if(job.brief.captions)editor.append(el('small','Caption edits apply to the next MP4 and SRT. Original script and audio stay intact.'));

    }
    updateImages();
    if(!dirty)get('editNote').textContent='Click a shot to preview changes. Render a new version to save your edits.';
  }
  get('live').onclick=()=>{
    clearPreview();follow=true;lastFrame=null;seekTime=null;
    monitor();
    if(job.status==='done')video.currentTime=timeline.position();
  };
  get('watch').onclick=()=>{
    get('live').click();
    const shot=board.shots[selected];
    video.currentTime=shot.start;
    stopAt=shot.end;
    video.play().catch(e=>issue(e.message));
  };
  video.ontimeupdate=()=>{
    if(stopAt!==null&&video.currentTime>=stopAt){video.pause();stopAt=null;}
    if(follow&&board&&!video.hidden)timeline.tick(video.currentTime);
    if(follow&&board&&!video.hidden){
      const next=board.shots.findIndex(s=>s.end>video.currentTime);
      markShot(next<0?board.shots.length-1:next);
    }
  };
  function resultLinks(){
    get('downloads').replaceChildren();
    const links=[['video.mp4','Download MP4'],['preview-sheet.jpg','Storyboard'],['qa.json','Video checks']];
    if(job.brief.captions)links.splice(1,0,['captions.srt','Captions .srt']);
    for(const [file,title] of links){
      const a=el('a',title);
      a.href=base+file;
      a.download=job.brief.title+' v'+job.revision+'.'+file.split('.').at(-1);
      get('downloads').append(a);
    }
    if(job.revision>1){
      const select=document.createElement('select');
      select.add(new Option('Previous exports',''));
      for(let i=job.revision-1;i>=1;i--)if(!job.exports||job.exports.includes(i))select.add(new Option('Watch version '+i,'/output/'+job.id+'/v'+i+'/video.mp4'));
      select.onchange=()=>{if(select.value){get('live').click();video.src=select.value;get('screenTitle').textContent=select.selectedOptions[0].text;}};
      get('downloads').append(select);
    }
  }
  function paint(data){
    job=data;
    const {brief,step,frame,total,status,events}=job;
    const active=status==='running',done=status==='done';
    const ident=job.id+'/'+job.revision;
    if(version!==ident){
      version=ident;
      clearPreview();
      seekTime=null;
      follow=true;lastFrame=null;board=null;selected=0;dirty=false;tab=0;
      base='/output/'+job.id+'/v'+job.revision+'/';
      image.hidden=video.hidden=true;
      video.removeAttribute('src');video.load();
      waiting.hidden=false;
      waiting.textContent='Preparing your story…';
      tape.replaceChildren();
      form.hidden=true;
      document.querySelector('a.new').hidden=false;
      get('production').hidden=false;
      get('title').textContent=brief.title;
      get('version').textContent='Version '+job.revision;
      get('spec').textContent=styles[brief.style].label+' • '+brief.width+' × '+brief.height+' • '+brief.fps+' fps';
      inspect();
      window.scrollTo(0,0);
    }
    if(!board&&job.board){
      board=structuredClone(job.board);
      redrawTape();
      inspect();
      get('spec').textContent+=' • '+job.duration.toFixed(2)+'s • '+board.shots.length+' shots';
    }
    timeline.update(job,board);
    if(board)updateImages();
    get('state').className=status;
    get('state').textContent=done?'Ready to watch':active?'In production':'Needs attention';
    get('activity').textContent=job.message;
    get('frames').textContent=total&&frame!==null?Math.min(frame,total)+' / '+total+' frames':'';
    steps.forEach((node,i)=>{
      const complete=i<step||done;
      node.className=complete?'complete':i===step?'current':'';
      node.firstChild.textContent=complete?'✓':i+1;
    });
    get('progress').value=[3,10,18,24,32+60*(frame||0)/(total||1),95,100][step];
    const progress=Math.round(get('progress').value);
    get('renderPercent').textContent=progress+'%';
    const origin=events[0]?.time||job.created;
    const elapsed=Math.max(0,((active?Date.now():events.at(-1)?.time||origin)-origin)/1000);
    get('elapsedStatus').textContent=(done?'Finished in ':'Elapsed ')+stamp(elapsed);
    get('renderBadge').hidden=!active;
    get('renderBadge').textContent=step===4?'●  Rendering '+Math.min(total,frame||0)+' / '+total:stages[step];
    get('activityList').replaceChildren(...events.map(e=>el('li',new Date(e.time).toLocaleTimeString()+'  '+e.message)));
    get('again').hidden=!board||active;
    get('again').disabled=false;
    if(dirty)get('editNote').textContent='Pending edits • export a new version to update picture and sound.';
    get('downloads').hidden=!done;
    if(done)resultLinks();
    get('watch').hidden=!done||follow;
    issue(job.error||(job.review?'Estimated voice alignment. Review the captions in the video.':''));
    monitor();
    if(!active&&!board){
      form.hidden=false;
      get('produce').disabled=false;
      get('error').hidden=false;
      get('error').textContent=job.error;
      get('production').hidden=true;
      history.replaceState(null,'',location.pathname);
    }
  }
  async function poll(id){
    try{
      const response=await api(endpoint+'/'+id);
      paint(response);
      if(response.status==='running')timer=setTimeout(()=>poll(id),650);
    }catch(e){
      issue('Reconnecting to local renderer… '+e.message);
      if(job?.id===id)timer=setTimeout(()=>poll(id),2500);
      else{form.hidden=false;get('error').hidden=false;get('error').textContent=e.message;}
    }
  }
  async function submit(body){
    clearTimeout(timer);
    const data=await api(endpoint,body);
    history.replaceState(null,'',url(data.id));
    paint(data);
    timer=setTimeout(()=>poll(data.id),300);
  }
  get('again').onclick=async ()=>{
    get('again').disabled=true;
    video.pause();
    try{
      const next=await api(endpoint+'/'+job.id,JSON.stringify({...board,revision:job.revision}));
      paint(next);
      timer=setTimeout(()=>poll(job.id),300);
    }catch(e){issue(e.message);get('again').disabled=false;}
  };
  const current=new URLSearchParams(location.search).get('project');
  if(current&&/^web-[a-f0-9-]{36}$/.test(current)){form.hidden=true;poll(current);}
  return {submit};
}
