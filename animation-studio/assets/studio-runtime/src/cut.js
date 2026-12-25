// Shared clock for the render monitor, the editable scene and the encoded MP4.
const make=(tag,cls,label='')=>Object.assign(document.createElement(tag),{className:cls,textContent:label});
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const pad=n=>String(n).padStart(2,'0');
const stamp=t=>pad(Math.floor(t/60))+':'+pad(Math.floor(t%60));
const clock=(t,fps)=>stamp(t)+':'+pad(Math.floor((t%1)*fps+.0001));
const laneName={shots:'Shots',lines:'Script',audio:'SFX',music:'Music',voice:'Narration'};

export function connectTimeline(get,actions){
  const strip=get('cutStrip'),lanes=get('cutLanes'),needle=get('needle');
  const scrub=get('scrubber'),video=get('final'),timeline=get('timelineDesk');
  let board,duration,fps,version,position=0,zoom=1,selection,clips=[],wave,drag;
  const ratio=s=>100*clamp(s/duration,0,1)+'%';
  const locate=(node,item)=>{
    node.style.left=ratio(item.start);
    node.style.width=ratio(Math.max(.01,item.end-item.start));
  };
  function highlight(){
    for(const {node,type,i,item} of clips){
      node.classList.toggle('selected',selection?.type===type&&selection.index===i);
      node.classList.toggle('atTime',position>=item.start&&position<item.end);
    }
  }
  function tick(seconds,auto=false){
    if(!board||drag||!Number.isFinite(seconds))return;
    position=clamp(seconds,0,duration);
    scrub.value=position;
    needle.style.left='calc('+ratio(position)+' - 1px)';
    get('clock').textContent=clock(position,fps);
    get('clock').title=Math.min(Math.round(duration*fps),1+Math.floor(position*fps))+' frames';
    const caption=board.lines.find(c=>position>=c.start&&position<c.end);
    get('spokenNow').textContent=caption?.text||'';
    highlight();
    if(auto&&zoom>1){
      const x=position/duration*lanes.clientWidth;
      if(x<strip.scrollLeft||x>strip.scrollLeft+strip.clientWidth-8)strip.scrollLeft=Math.max(0,x-strip.clientWidth*.12);
    }
  }
  function seek(t,type='shots',index){
    if(!board)return;
    const end=Math.max(0,duration-1/fps);
    const at=clamp(t,0,end);
    const shot=board.shots.findIndex(c=>at<c.end);
    const hit=shot<0?board.shots.length-1:shot;
    selection={type,index:index??hit};
    tick(at);
    actions.jump(at,hit,type,selection.index);
  }
  function peaks(values){
    if(!wave||!values?.length)return;
    const canvas=wave;
    canvas.width=values.length*2;canvas.height=42;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#93efdc';
    for(const [i,v] of values.entries()){
      const h=Math.max(1,Math.round(40*v/255));
      ctx.fillRect(i*2,21-h/2,1.5,h);
    }
  }
  function ruler(){
    const box=get('ruler');
    box.replaceChildren(get("built"));
    const min=duration*67/Math.max(260,lanes.clientWidth);
    const interval=[.25,.5,1,2,5,10,15,30,60,120,180].find(n=>n>=min)||300;
    for(let t=0;t<duration-interval*.22;t+=interval){
      const label=make('span','',stamp(t)+(t%1?'.'+Math.round(t%1*100):''));
      label.style.left=ratio(t);
      box.append(label);
    }
  }
  function scale(){
    lanes.style.width=zoom*100+'%';
    get('zoomValue').textContent=zoom+'×';
    get('zoomOut').disabled=zoom===1;
    get('zoomIn').disabled=zoom===16;
    ruler();
  }
  function lane(type,height=30){
    const band=make('div','trackLane '+type);
    const label=make('div','trackName',laneName[type]);
    band.style.height=label.style.height=height+'px';
    get('cutLabels').append(label);lanes.append(band);
    return band;
  }
  function clip(track,type,item,i,label){
    const node=make('button','clip',label);
    node.type='button';node.title=stamp(item.start)+' • '+label;
    node.dataset.index=i;
    node.setAttribute('aria-label',laneName[type]+' '+(i+1)+' '+label);
    node.classList.toggle('quiet',item.gain===0);
    locate(node,item);
    const audio=type==='audio'||type==='music';
    if(audio){
      node.onpointerdown=e=>{
        if(e.button!==0)return;
        e.stopPropagation();
        node.setPointerCapture(e.pointerId);
        if(drag)return;
        drag={x:e.clientX,initial:item.start,span:item.sourceLength??item.end-item.start,moved:false};
      };
      node.onpointermove=e=>{
        if(!drag||!node.hasPointerCapture(e.pointerId))return;
        const diff=e.clientX-drag.x;
        if(!drag.moved&&Math.abs(diff)<3)return;
        drag.moved=true;
        const next=clamp(drag.initial+duration*diff/lanes.clientWidth,0,duration-1/fps);
        item.start=+next.toFixed(3);
        item.end=Math.min(duration,item.start+drag.span);
        locate(node,item);
        get('cutMode').textContent='Move • '+item.start.toFixed(2)+'s';
      };
      node.onpointercancel=()=>{
        if(drag){item.start=drag.initial;item.end=Math.min(duration,item.start+drag.span);locate(node,item);drag=null;}
      };
      node.onpointerup=()=>{
        if(!drag)return;
        const changed=drag.moved;
        drag=null;
        if(changed){
          actions.changed();
          seek(item.start,type,i);
        }
      };
    }
    node.onclick=()=>seek(item.start,type,i);
    track.append(node);
    clips.push({node,type,i,item});
  }
  function arrange(){
    clips=[];wave=null;
    get('cutLabels').replaceChildren(make('div','trackName rulerLabel','Time'));
    lanes.replaceChildren(get('ruler'),needle);
    const shots=lane('shots',42);
    board.shots.forEach((s,i)=>{
      clip(shots,'shots',s,i,pad(i+1)+'  '+String(s.world||'Scene').replaceAll('-',' ')+' • '+s.camera);
      const image=get('tape').children[i]?.querySelector('img');
      if(image?.getAttribute('src'))shots.lastChild.style.backgroundImage='linear-gradient(90deg,#4f38836b,#261a48c2),url("'+image.getAttribute('src')+'")';
    });
    const lines=lane('lines');
    board.lines.forEach((c,i)=>clip(lines,'lines',c,i,c.text));
    if(actions.job().voice){
      const voice=lane('voice');
      voice.append(make('span','recording',actions.job().voice));
    }
    for(const type of ['audio','music']){
      const tracks=[];
      const sorted=[...board.audio.entries()].filter(([,cue])=>!cue.remove).sort((a,b)=>a[1].start-b[1].start);
      for(const [i,item] of sorted){
        if((item.kind==='music')!==(type==='music'))continue;
        let track=tracks.find(t=>t.end<=item.start);
        if(!track){track={node:lane(type)};tracks.push(track);}
        clip(track.node,type,item,i,item.name);
        track.end=item.end;
      }
      if(!tracks.length&&type==='audio')lane(type).append(make('small','emptyTrack','No separate effects'));
    }
    if(actions.job().brief.audio){
      const mix=lane('audio',32);
      get('cutLabels').lastChild.textContent='Mix';
      wave=make('canvas','waveform');
      mix.append(wave);
      peaks(actions.job().wave);
    }
    scale();tick(position);
  }
  function update(job,plan){
    const id=job.id+'/'+job.revision;
    if(version!==id){
      version=id;board=null;wave=null;zoom=1;position=0;selection=null;drag=null;
      timeline.hidden=true;delete lanes.dataset.thumbs;
      strip.scrollLeft=0;
    }
    if(!plan)return;
    if(!board){
      board=plan;duration=job.duration;fps=job.brief.fps;
      scrub.max=duration;scrub.step=1/fps;
      get('endClock').textContent=stamp(duration);
      timeline.hidden=false;
      arrange();
    }
    if(wave&&!wave.dataset.loaded&&job.wave?.length){peaks(job.wave);wave.dataset.loaded='yes';}
    const complete=job.status==='done';
    get('playCut').disabled=!complete;
    if(job.step>=4&&!lanes.dataset.thumbs&&clips.length){
      for(const {node,type,i} of clips){
        if(type!=='shots')continue;
        const thumb=get('tape').children[i]?.querySelector('img');
        const src=thumb?.dataset.source||thumb?.getAttribute('src');
        if(src)node.style.backgroundImage='linear-gradient(90deg,#4f388365,#261a48dc),url("'+src+'")';
      }
      lanes.dataset.thumbs='ready';
    }
    get('cutMode').textContent=actions.dirty()?'Pending edits':complete?'Export • v'+job.revision:job.status==='running'?'Live production':'Review';
    const progress=complete?1:Math.min(1,(job.frame||0)/(job.total||1));
    get('built').style.width=100*progress+'%';
    if(actions.follow()&&!complete&&Number.isFinite(job.frame??job.still))tick((job.frame??job.still)/fps,true);
  }
  function point(e){const box=lanes.getBoundingClientRect();return (e.clientX-box.left)*duration/box.width;}
  get('ruler').onpointerdown=e=>{
    if(!board||e.button!==0)return;
    e.currentTarget.setPointerCapture(e.pointerId);
    seek(point(e));
  };
  get('ruler').onpointermove=e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))seek(point(e));};
  scrub.oninput=()=>seek(scrub.valueAsNumber);
  get('beforeShot').onclick=()=>seek([...board.shots].reverse().find(c=>c.start<position-.05)?.start??0);
  get('afterShot').onclick=()=>seek(board.shots.find(c=>c.start>position+.05)?.start??duration-1/fps);
  get('zoomIn').onclick=()=>{zoom=Math.min(16,zoom*2);scale();tick(position,true);};
  get('zoomOut').onclick=()=>{zoom=Math.max(1,zoom/2);scale();tick(position,true);};
  get('playCut').onclick=()=>{
    if(!video.paused)return video.pause();
    actions.play(position>duration-.06?0:position);
  };
  function followMovie(){
    if(!video.paused&&!video.hidden&&board){
      tick(video.currentTime,true);
      requestAnimationFrame(followMovie);
    }
  }
  video.addEventListener('play',()=>{get('playCut').textContent='Ⅱ Pause';followMovie();});
  video.addEventListener('pause',()=>{get('playCut').textContent='▶ Play cut';});
  video.addEventListener('seeked',()=>{if(!video.hidden&&board)tick(video.currentTime,true);});
  strip.onscroll=()=>get('cutLabels').style.transform='translateY('+-strip.scrollTop+'px)';
  new ResizeObserver(()=>{if(board)ruler();}).observe(strip);
  return {tick,update,arrange,position:()=>position};
}
