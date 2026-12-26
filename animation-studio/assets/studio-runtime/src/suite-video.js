import {voiceKey,requireNarration} from './suite-narration.js';
import {productionControls,createRunMonitor} from './suite-production.js';
import {colors,save,media,stamp,duration,esc,opts} from './suite-store.js';
import {voicePanel} from './suite-audio.js';
let cleanup=()=>{};
export function disposeVideo(){cleanup();cleanup=()=>{};}
export function videoStudio(p,ui){
  const $=id=>document.getElementById(id);
  const app=$('app'),total=()=>duration(p),history=[],future=[],urls=[],images=new Map(),sounds={};
  let stopAudio=()=>{};
  let t=0,chosen=0,tool='AI Gen',tab='Video',playing=false,last=0,frame=0,disposed=false,recording=false,ctxAudio,destination,recorder,zoom=1;
  const tools=['AI Gen','Media','Script','Audio','Text','Effects'];
  $('actions').innerHTML='<small>'+esc(p.title)+' · Saved</small><button id="undo">Undo</button><button id="redo">Redo</button><select id="shape" aria-label="Aspect ratio">'+opts(['16:9','9:16','1:1'],p.format)+'</select><button id="export" class="primary">Export</button>';
  app.innerHTML='<section class="videogrid"><aside class="rail">'+tools.map((v,i)=>'<button data-tool="'+v+'">'+['✦','▧','≡','♫','T','✧'][i]+'<br>'+v+'</button>').join('')+'</aside><aside class="panel" id="leftpane"></aside><section class="preview"><div class="between wide"><b>Preview</b><small>Storyboard preview</small></div><canvas id="canvas" aria-label="Current storyboard scene"></canvas><div class="row"><time id="clock"></time><button id="prev" aria-label="Previous scene">⏮</button><button id="play" aria-label="Play timeline">▶</button><button id="next" aria-label="Next scene">⏭</button><time id="end"></time></div></section><aside class="panel"><div id="tabs" class="tools"></div><hr><div id="inspector"></div></aside></section><section class="strip"><div class="between"><div class="tools"><button id="split">✂ Split</button><button id="trim">Trim</button><button id="del">Delete</button><button id="marker">+ Marker</button></div><label>Zoom <input type="range" id="zoom" min="1" max="4" step=".25" value="1"></label></div><div style="overflow-x:auto"><div id="tracks"></div></div></section><section id="runMonitor" class="runMonitor"></section>';
  const run=createRunMonitor(p,ui);
  const canvas=$('canvas'),ctx=canvas.getContext('2d'),left=$('leftpane');
  const at=i=>p.scenes.slice(0,i).reduce((sum,s)=>sum+s.seconds,0);
  const indexAt=time=>{let end=0;const i=p.scenes.findIndex(s=>(end+=s.seconds)>time);return i<0?p.scenes.length-1:i;};
  const url=blob=>{const u=URL.createObjectURL(blob);urls.push(u);return u;};
  function checkpoint(){history.push(structuredClone(p.scenes));if(history.length>30)history.shift();future.length=0;}
  function saveEdit(){p.stage=2;save(p);}
  function edited(){saveEdit();chosen=Math.min(chosen,p.scenes.length-1);t=Math.min(t,total());refresh();}
  function canvasSize(){const dims=p.format==='9:16'?[540,960]:p.format==='1:1'?[720,720]:[960,540];[canvas.width,canvas.height]=dims;}
  function polygon(pts,color){ctx.fillStyle=color;ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();}
  function draw(){
    const s=p.scenes[indexAt(t)],w=canvas.width,h=canvas.height;
    ctx.fillStyle='#15131b';ctx.fillRect(0,0,w,h);ctx.save();ctx.translate(w*(.5+(s.x||0)/100),h/2);ctx.rotate((s.rotate||0)*Math.PI/180);const sc=(s.scale??100)/100;ctx.scale(sc,sc);ctx.translate(-w/2,-h/2);ctx.globalAlpha=(s.opacity??100)/100;
    const img=images.get(s.id);
    if(img){const scale=Math.max(w/img.width,h/img.height);ctx.drawImage(img,(w-img.width*scale)/2,(h-img.height*scale)/2,img.width*scale,img.height*scale);}
    else{
      ctx.save();ctx.scale(w/960,h/540);ctx.fillStyle=s.sky||'#f0a655';ctx.fillRect(0,0,960,540);
      ctx.fillStyle='#ffe49f';ctx.beginPath();ctx.arc(700,178,81,0,Math.PI*2);ctx.fill();
      polygon([[0,303],[220,190],[420,310],[640,220],[960,320],[960,410],[0,410]],'#785064');
      ctx.fillStyle='#382c36';ctx.fillRect(0,400,960,140);
      for(const [x,y,roof] of [[80,329,'#d75753'],[380,320,'#308e81']]){ctx.fillStyle='#895c41';ctx.fillRect(x+10,y+25,180,96);polygon([[x-25,y+40],[x,y],[x+200,y],[x+225,y+40]],roof);}
      ctx.restore();
    }
    ctx.restore();
    if(p.captions!==false&&s.text.trim()){
      const size=Math.max(16,Math.round(w*.022));ctx.font=(s.bold?'bold ':'')+(s.italic?'italic ':'')+size+'px Segoe UI, sans-serif';ctx.textAlign='center';
      const lines=[];let line='';
      for(const word of s.text.trim().split(/\s+/)){if(line&&ctx.measureText(line+' '+word).width>w*.84){lines.push(line);line=word;}else line+=(line?' ':'')+word;}if(line)lines.push(line);
      const span=Math.max(1,Math.ceil(lines.length/2)),part=Math.min(span-1,Math.floor((t-at(indexAt(t)))/s.seconds*span));
      const visible=lines.slice(part*2,part*2+2),bottom=h*.94,lh=size*1.22;
      const width=Math.min(w*.96,Math.max(...visible.map(l=>ctx.measureText(l).width))+size*2);
      ctx.fillStyle='#0b0a0ee6';ctx.fillRect((w-width)/2,bottom-visible.length*lh-7,width,visible.length*lh+12);
      ctx.fillStyle='white';visible.forEach((l,i)=>ctx.fillText(l,w/2,bottom-(visible.length-1-i)*lh));
    }
    $('clock').textContent=stamp(t);$('end').textContent=stamp(total());const seek=$('seek');if(seek)seek.value=t;
  }
  function seek(time){t=Math.max(0,Math.min(time,total()));chosen=indexAt(t);for(const a of Object.values(sounds))if(Number.isFinite(a.duration))a.currentTime=Math.min(t,a.duration);draw();}
  function pause(){playing=false;cancelAnimationFrame(frame);for(const a of Object.values(sounds))a.pause();if($('play'))$('play').textContent='▶';}
  function play(){
    if(t>=total())seek(0);
    playing=true;$('play').textContent='Ⅱ';last=performance.now();
    for(const a of Object.values(sounds))if(t<a.duration){a.currentTime=t;a.play().catch(()=>{});}
    function tick(now){if(!playing||disposed)return;t=Math.min(total(),t+(now-last)/1000);last=now;draw();if(t>=total()){pause();if(recorder?.state==='recording')recorder.stop();return;}frame=requestAnimationFrame(tick);}
    frame=requestAnimationFrame(tick);
  }
  function select(i){pause();chosen=Math.max(0,Math.min(i,p.scenes.length-1));seek(at(chosen));refresh();}
  function timeline(){
    const track=$('tracks');track.style.width=(zoom*100)+'%';
    track.innerHTML='<div class="track"><small>Time</small><input aria-label="Playhead" id="seek" class="range" type="range" min="0" max="'+total()+'" value="'+t+'" step=".05"></div>'+[['T1 · Text','captions'],['V1 · Video','scenes']].map(([label,key])=>'<div class="track"><small>'+label+'</small>'+p.scenes.map((s,i)=>'<button class="clip '+(i===chosen?'chosen':'')+'" style="flex:'+s.seconds+' 1 0;background:'+(key==='scenes'?colors[i%4]:'#796326')+'" data-pick="'+i+'">'+esc(key==='scenes'?'Scene '+(i+1):s.text||'Caption')+'</button>').join('')+'</div>').join('')+[['A1 · Voice',p.voiceName,'#295d53'],['A2 · Music',p.musicName,'#324e73']].map(([label,name,color])=>'<div class="track"><small>'+label+'</small><button style="flex:1;background:'+(name?color:'#22252c')+'" data-audio>'+esc(name||'＋ Add track')+'</button></div>').join('')+(p.markers?.length?'<div class="tools"><small>Markers</small>'+p.markers.map(m=>'<button data-mark="'+m+'">'+stamp(m)+'</button>').join('')+'</div>':'');
    $('seek').oninput=e=>{pause();seek(+e.target.value);inspector();};
    track.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>select(+b.dataset.pick));track.querySelectorAll('[data-mark]').forEach(b=>b.onclick=()=>{seek(+b.dataset.mark);refresh();});
    track.querySelectorAll('[data-audio]').forEach(b=>b.onclick=()=>setTool('Audio'));
  }
  function inspector(){
    const s=p.scenes[chosen];
    $('tabs').innerHTML=['Video','Audio','Color','Speed'].map(k=>'<button class="'+(tab===k?'chosen':'')+'" data-tab="'+k+'">'+k+'</button>').join('');
    $('tabs').querySelectorAll('button').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;inspector();});
    const box=$('inspector');
    if(tab==='Video'){box.innerHTML='<h3>Transform</h3>'+[['scale','Scale',50,160],['x','Position X',-50,50],['rotate','Rotation',-90,90],['opacity','Opacity',0,100]].map(([k,name,min,max])=>'<label>'+name+' · <span>'+s[k]+'</span><input class="range" data-prop="'+k+'" type="range" min="'+min+'" max="'+max+'" value="'+s[k]+'"></label>').join('')+'<hr><h3>Scene</h3><p>'+esc(s.visual||'Add a visual prompt in Content Studio.')+'</p><button id="gotoScript">Edit script</button>';box.querySelectorAll('[data-prop]').forEach(r=>{r.onpointerdown=checkpoint;r.oninput=()=>{s[r.dataset.prop]=+r.value;r.previousElementSibling.textContent=r.value;saveEdit();draw();};});$('gotoScript').onclick=()=>ui.go('content',p.id);}
    if(tab==='Audio'){box.innerHTML='<h3>Audio tracks</h3><button id="configure">Choose narrator & music</button>'; $('configure').onclick=()=>setTool('Audio');}
    if(tab==='Color'){box.innerHTML='<label>Storyboard sky<input id="sky" type="color" value="'+(s.sky||'#f0a655')+'"></label>'; $('sky').onchange=e=>{checkpoint();s.sky=e.target.value;edited();};}
    if(tab==='Speed'){box.innerHTML='<label>Scene length (seconds)<input type="number" min="1" max="300" id="seconds" value="'+s.seconds+'"></label>'; $('seconds').onchange=e=>{if(!e.target.reportValidity())return;checkpoint();s.seconds=+e.target.value;edited();};}
  }
  async function loadImage(s){const b=await media(p.id,'image/'+(s.imageId||s.id));if(!b||disposed)return;const img=new Image();img.src=url(b);await img.decode();if(!disposed){images.set(s.id,img);draw();}}
  async function loadSound(key){const b=await media(p.id,key==='voice'?voiceKey(p):key);if(disposed)return;sounds[key]?.pause();delete sounds[key];if(b){const a=new Audio(url(b));a.preload='auto';a.volume=key==='music'?.2:1;sounds[key]=a;if(ctxAudio)connectSound(a);}}
  function connectSound(a){const node=ctxAudio.createMediaElementSource(a);node.connect(ctxAudio.destination);node.connect(destination);}
  function setTool(k){tool=k;refresh();}
  function panel(){
    stopAudio();stopAudio=()=>{};
    if(tool==='Audio'){stopAudio=voicePanel(p,ui,()=>{Promise.all(['voice','music'].map(loadSound)).catch(e=>ui.notice(e.message));refresh();});return;}
    const s=p.scenes[chosen];
    if(tool==='AI Gen'){left.innerHTML='<h3>AI director</h3><label>Scene direction<textarea id="prompt" placeholder="Describe your scene…">'+esc(s.visual)+'</textarea></label>'+productionControls(p)+'<hr><h3>Scene clips</h3><div class="clips">'+p.scenes.map((s,i)=>'<button data-clip="'+i+'" style="background:'+colors[i%4]+'">Scene '+(i+1)+' · '+stamp(s.seconds)+'</button>').join('')+'</div>';
      run.bind();$('prompt').oninput=e=>{s.visual=e.target.value;saveEdit();};left.querySelectorAll('[data-clip]').forEach(b=>b.onclick=()=>select(+b.dataset.clip));}
    if(tool==='Media'){left.innerHTML='<h3>Scene media</h3><label>Import a still image<input type="file" id="picture" accept="image/png,image/jpeg,image/webp"></label><small>'+esc(s.imageName||'Using the storyboard landscape.')+'</small>'; $('picture').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const imageId=crypto.randomUUID();await media(p.id,'image/'+imageId,f);s.imageId=imageId;s.imageName=f.name;saveEdit();await loadImage(s);refresh();}catch(err){ui.notice(err.message);}};}
    if(tool==='Script'||tool==='Text'){left.innerHTML='<h3>'+tool+'</h3><label>Scene narration<textarea id="line">'+esc(s.text)+'</textarea></label><label><input type="checkbox" id="captions" '+(p.captions===false?'':'checked')+'> Show captions</label><button id="contentLink">Open Content Studio</button>'; $('line').oninput=e=>{s.text=e.target.value;saveEdit();draw();timeline();};$('captions').onchange=e=>{p.captions=e.target.checked;saveEdit();draw();};$('contentLink').onclick=()=>ui.go('content',p.id);}
    if(tool==='Effects'){left.innerHTML='<h3>Cartoon production</h3><p>Send the timed script and visual prompts to the local animation engine for cartoon styles, lighting and editable Smart FX.</p><button id="engine">Open cartoon renderer →</button>'; $('engine').onclick=()=>{if(total()>300)return ui.notice('Use a cut of up to five minutes in the cartoon renderer.');sessionStorage.setItem('studio.handoff',JSON.stringify({key:p.id,title:p.title,language:p.language,platform:p.format==='16:9'?'YouTube':'Reels',parts:[{origin:0,lines:p.scenes.map((s,i)=>({start:at(i),end:at(i+1),text:s.text,scene:{action:s.visual}}))}]}));location.href='/src/start.html?from=suite';};}
  }
  function refresh(){document.querySelectorAll('[data-tool]').forEach(b=>b.classList.toggle('chosen',b.dataset.tool===tool));panel();inspector();timeline();draw();$('undo').disabled=!history.length;$('redo').disabled=!future.length;}
  document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>setTool(b.dataset.tool));
  $('play').onclick=()=>playing?pause():play();$('prev').onclick=()=>select(indexAt(t)-1);$('next').onclick=()=>select(indexAt(t)+1);
  $('shape').onchange=e=>{p.format=e.target.value;saveEdit();canvasSize();draw();};$('zoom').oninput=e=>{zoom=+e.target.value;timeline();};
  $('marker').onclick=()=>{p.markers=[...new Set([...(p.markers||[]),+t.toFixed(2)])].sort((a,b)=>a-b);save(p);timeline();};
  $('trim').onclick=()=>{tab='Speed';inspector();$('seconds').focus();};$('del').onclick=()=>{if(p.scenes.length<2)return ui.notice('Keep at least one scene.');checkpoint();p.scenes.splice(chosen,1);edited();select(chosen);};
  $('split').onclick=()=>{const i=indexAt(t),s=p.scenes[i],offset=Math.round(t-at(i));if(offset<1||s.seconds-offset<1)return ui.notice('Place the playhead at least one second inside a scene.');checkpoint();const copy={...s,id:crypto.randomUUID(),seconds:s.seconds-offset};if(s.imageName)copy.imageId=s.imageId||s.id;if(images.has(s.id))images.set(copy.id,images.get(s.id));s.seconds=offset;p.scenes.splice(i+1,0,copy);edited();};
  for(const [id,a,b] of [['undo',history,future],['redo',future,history]])$(id).onclick=()=>{if(a.length){b.push(structuredClone(p.scenes));p.scenes=a.pop();edited();}};
  const ready=Promise.all([...p.scenes.filter(s=>s.imageName).map(loadImage),...['voice','music'].map(loadSound)]).catch(err=>ui.notice(err.message));
  $('export').onclick=async()=>{
    if(recording)return;
    try{await requireNarration(p);}catch(e){ui.notice(e.message);ui.go('narration',p.id);return;}
    pause();await ready;
    if(!window.MediaRecorder||!canvas.captureStream)return ui.notice('Use Chrome or Edge to export this timeline.');
    try{
      for(const a of Object.values(sounds))if(!Number.isFinite(a.duration))await new Promise((ok,no)=>{a.addEventListener('loadedmetadata',ok,{once:true});a.addEventListener('error',()=>no(Error('An audio file cannot be decoded.')),{once:true});});
      if(sounds.voice&&sounds.voice.duration>total()+.1)return ui.notice('Extend scene durations to fit the full narration before export.');
      if(!ctxAudio){ctxAudio=new AudioContext();destination=ctxAudio.createMediaStreamDestination();Object.values(sounds).forEach(connectSound);}
      await ctxAudio.resume();const stream=canvas.captureStream(24);if(Object.keys(sounds).length)stream.addTrack(destination.stream.getAudioTracks()[0]);
      const mime=['video/mp4','video/webm;codecs=vp9,opus','video/webm'].find(m=>MediaRecorder.isTypeSupported(m));if(!mime)throw Error('No supported video encoder.');
      recorder=new MediaRecorder(stream,{mimeType:mime});const chunks=[];recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      ui.dialog('<h2>Exporting timeline</h2><p>Keep this tab active during the '+stamp(total())+' export.</p><button id="cancelExport">Cancel export</button>');$('closeModal').hidden=true;
      let cancelled=false;const modal=$('modal');modal.oncancel=e=>e.preventDefault();
      $('cancelExport').onclick=()=>{cancelled=true;pause();if(recorder.state!=='inactive')recorder.stop();};
      recorder.onstop=()=>{recording=false;stream.getVideoTracks().forEach(v=>v.stop());modal.oncancel=null;$('closeModal').hidden=false;ui.close();if(cancelled||disposed)return;
        const a=document.createElement('a');a.href=url(new Blob(chunks,{type:mime}));a.download=p.title+(mime.includes('mp4')?'.mp4':'.webm');a.click();p.stage=3;save(p);ui.notice('Timeline exported.');};
      recording=true;seek(0);recorder.start();play();
    }catch(e){recording=false;$('closeModal').hidden=false;ui.close();ui.notice(e.message);}
  };
  canvasSize();refresh();
  cleanup=()=>{disposed=true;stopAudio();run.dispose();pause();if(recorder?.state==='recording')recorder.stop();ctxAudio?.close();urls.forEach(URL.revokeObjectURL);};
}