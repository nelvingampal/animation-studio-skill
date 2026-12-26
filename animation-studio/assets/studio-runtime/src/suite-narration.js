import {media,save,esc} from './suite-store.js';
import {voicePanel} from './suite-audio.js';

export const scriptKey=p=>JSON.stringify(p.scenes.map(s=>[s.id,s.text.trim()]));
export const voiceKey=p=>p.narration?.mediaKey||'voice';
export function narrationCurrent(p){return !!p.narration&&p.narration.script===scriptKey(p);}
export async function requireNarration(p){
  if(!narrationCurrent(p))throw Error('Prepare narration for the current script before continuing.');
  if(!await media(p.id,voiceKey(p)))throw Error('The narration recording is missing. Upload or generate it again.');
}
export async function measure(blob){
  const url=URL.createObjectURL(blob);
  const audio=new Audio();
  try{return await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Audio metadata timed out. Choose a WAV or MP3 recording.')),15000);
    audio.onloadedmetadata=()=>{clearTimeout(timer);Number.isFinite(audio.duration)&&audio.duration>0?resolve(audio.duration):reject(Error('Cannot measure this recording. Choose WAV or MP3.'));};
    audio.onerror=()=>{clearTimeout(timer);reject(Error('Cannot decode this recording.'));};
    audio.src=url;
  });}finally{audio.removeAttribute('src');audio.load();URL.revokeObjectURL(url);}
}
export async function attachNarration(p,blob,lengths,method,name,expected=scriptKey(p)){
  const current=JSON.parse(localStorage.getItem('aiStudio.project.'+p.id));
  if(expected!==scriptKey(p)||!current||expected!==scriptKey(current))throw Error('The script changed during narration. Generate it again for the latest script.');
  if(lengths.length!==p.scenes.length||lengths.some(n=>!Number.isFinite(n)||n<=0))throw Error('Invalid narration timing.');
  const key='voice/'+crypto.randomUUID();
  await media(p.id,key,blob);
  const seconds=lengths.reduce((a,b)=>a+b,0);
  if(scriptKey(JSON.parse(localStorage.getItem('aiStudio.project.'+p.id)))!==expected)throw Error('The script changed while saving narration. Prepare it again.');
  p.scenes.forEach((s,i)=>{s.seconds=lengths[i];});
  p.narration={mediaKey:key,script:expected,duration:seconds,method};
  p.voiceName=name;p.stage=1;
  save(p);
}
export async function joinSpeech(blobs){
  const parts=[];
  let format;
  for(const blob of blobs){
    const buffer=await blob.arrayBuffer(),v=new DataView(buffer);
    if(v.byteLength<44||v.getUint32(0,false)!==0x52494646)throw Error('Gemini returned an unsupported speech recording.');
    let data,fmt;
    for(let i=12;i+8<=v.byteLength;){
      const size=v.getUint32(i+4,true),tag=v.getUint32(i,false);
      if(i+8+size>v.byteLength)throw Error('Incomplete WAV response.');
      if(tag===0x666d7420)fmt=new Uint8Array(buffer,i+8,size);
      if(tag===0x64617461)data=new Uint8Array(buffer,i+8,size);
      i+=8+size+(size%2);
    }
    if(!fmt||fmt.length<16||!data)throw Error('Speech is missing PCM samples.');
    if(new DataView(fmt.buffer,fmt.byteOffset).getUint16(0,true)!==1)throw Error('Expected PCM speech.');
    const signature=Array.from(fmt.slice(0,16)).join(',');
    if(format&&signature!==format.signature)throw Error('Narration parts use different formats. Retry the recording.');
    format={fmt,signature};parts.push(data);
  }
  const rate=new DataView(format.fmt.buffer,format.fmt.byteOffset).getUint32(8,true);
  const count=parts.reduce((n,b)=>n+b.length,0),h=new ArrayBuffer(44),v=new DataView(h);
  v.setUint32(0,0x52494646);v.setUint32(4,count+36,true);v.setUint32(8,0x57415645);v.setUint32(12,0x666d7420);v.setUint32(16,16,true);
  new Uint8Array(h,20,16).set(format.fmt.slice(0,16));v.setUint32(36,0x64617461);v.setUint32(40,count,true);
  return {blob:new Blob([h,...parts],{type:'audio/wav'}),lengths:parts.map(b=>b.length/rate)};
}
export function narrationPage(p,ui){
  const host=document.getElementById('app');
  document.getElementById('actions').innerHTML='<button id="backScript">← Script</button><button class="primary" id="continueVideo">Continue to Video Studio →</button>';
  host.innerHTML='<section class="narrationLayout"><aside id="leftpane" class="panel"></aside><section class="work"><h1>Narration before animation</h1><p>Choose a voice or upload your recording. Generated narration follows each script scene. Listen, then continue to the editor.</p><div id="narrationReady"></div><h2>Script and scene guide</h2>'+p.scenes.map((s,i)=>'<article class="scene"><h3>Scene '+(i+1)+' · '+esc(s.name)+'</h3><p>'+esc(s.text)+'</p><small>'+esc(s.visual)+'</small></article>').join('')+'</section></section>';
  document.getElementById('backScript').onclick=()=>ui.go('content',p.id);
  let url,disposed=false,stopPanel=()=>{};
  async function refresh(){
    if(disposed)return;
    stopPanel();stopPanel=voicePanel(p,ui,refresh);
    const box=document.getElementById('narrationReady'),button=document.getElementById('continueVideo');
    button.disabled=true;
    try{
      await requireNarration(p);const blob=await media(p.id,voiceKey(p));if(disposed)return;
      if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(blob);
      box.innerHTML='<div class="box"><h3>'+esc(p.voiceName)+'</h3><p>'+p.narration.duration.toFixed(2)+' seconds · '+esc(p.narration.method)+'</p><audio controls src="'+url+'"></audio><p>'+p.scenes.map((s,i)=>'Scene '+(i+1)+' · '+s.seconds.toFixed(2)+'s').join(' / ')+'</p></div>';
      button.disabled=false;
    }catch(e){
      if(disposed)return;
      box.innerHTML='<p class="hint">'+esc(e.message)+'</p>';
      const existing=await media(p.id,voiceKey(p));
      if(disposed||!existing)return;
      if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(existing);
      box.innerHTML+='<div class="box"><h3>Previously saved narration</h3><audio controls src="'+url+'"></audio><p>Listen and confirm that this recording matches the current script.</p><button id="reuseVoice">Use this recording for the current script</button></div>';
      document.getElementById('reuseVoice').onclick=async()=>{
        try{
          const signature=scriptKey(p),seconds=await measure(existing);
          const weights=p.scenes.map(s=>Math.max(1,s.text.trim().split(/\\s+/).length)),sum=weights.reduce((a,b)=>a+b,0);
          await attachNarration(p,existing,weights.map(n=>seconds*n/sum),'Uploaded audio · estimated scene timing',p.voiceName||'Saved narration',signature);
          refresh();
        }catch(err){ui.notice(err.message);}
      };
    }
  }
  document.getElementById('continueVideo').onclick=async()=>{try{await requireNarration(p);p.stage=2;save(p);ui.go('video',p.id);}catch(e){ui.notice(e.message);}};
  refresh();
  return ()=>{disposed=true;stopPanel();if(url)URL.revokeObjectURL(url);};
}
