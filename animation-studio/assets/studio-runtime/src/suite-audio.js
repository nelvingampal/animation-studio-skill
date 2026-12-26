import {api,esc,opts,media,save} from './suite-store.js';
import {settings} from './suite-usage.js';
import {voiceOptions as voices} from './google-voices.js';
export function voicePanel(p,ui,refresh){
  p.customVoice||=localStorage.getItem('aiStudio.myVoice')||'';
  const el=document.querySelector('#leftpane');
  el.innerHTML='<h3>Google narration</h3><small>30 Gemini voices · <a href="https://aistudio.google.com/generate-speech" target="_blank" rel="noreferrer">Google voice studio ↗</a></small><label>Find a voice<input id="voiceSearch" type="search" placeholder="Name or tone, e.g. warm"></label><label>Narrator<select id="speaker">'+opts([...voices,...(p.customVoice?[[p.customVoice,'My own voice']]:[])],p.voice)+'</select></label><label>Language<select id="vlang">'+opts(['Filipino','Taglish','English','Bisaya'],p.language)+'</select></label><label>Storytelling style<select id="preset"><option value="">Choose delivery…</option><option>Warm Filipino storyteller, like talking to a friend</option><option>Calm documentary narrator with measured pauses</option><option>Expressive bedtime storyteller, soft and unhurried</option><option>Lively Taglish conversation with subtle emphasis</option></select></label><label>Voice direction<textarea id="delivery" maxlength="200">'+esc(p.style)+'</textarea></label><label><input type="checkbox" id="free"> My API project has billing disabled.</label><button id="sampleVoice">Hear voice sample</button><button class="primary" id="makeVoice">Generate narration</button><audio controls id="listen" hidden style="width:100%"></audio><p id="voiceMsg" role="status"></p><button id="openKey">Gemini key settings</button><details><summary>Use my own voice</summary><p>Upload two WAV files. Google checks the same speaker in both and stores the verified voice profile in your Google project.</p><label>Natural speech · 10–30 seconds<input type="file" id="reference" accept=".wav"></label><label>Spoken consent<input type="file" id="permission" accept=".wav"></label><p><small>Read Google’s exact consent phrase in your own voice. <a href="https://aistudio.google.com/docs/voice-replication#consent-phrases-by-language" target="_blank" rel="noreferrer">View consent phrases ↗</a></small></p><label><input type="checkbox" id="own"> These recordings are of me. I authorize sending both to Google to create my reusable voice.</label><button id="replicate">Create my narrator</button></details><hr><label>Use my recorded narration<input id="importVoice" type="file" accept="audio/*"></label><label>My music<input id="importMusic" type="file" accept="audio/*"></label>';
  const q=s=>el.querySelector(s);
  for(const [id,key] of [['speaker','voice'],['vlang','language'],['delivery','style']])q('#'+id).oninput=e=>{p[key]=e.target.value;save(p);};
  q('#preset').onchange=e=>{if(e.target.value){p.style=q('#delivery').value=e.target.value;save(p);}};
  q('#voiceSearch').oninput=e=>{
    const query=e.target.value.trim().toLowerCase();
    const choices=[...voices,...(p.customVoice?[[p.customVoice,'My own voice']]:[])];
    q('#speaker').innerHTML=opts(choices.filter(([id,label])=>id===p.voice||label.toLowerCase().includes(query)),p.voice);
  };
  q('#openKey').onclick=()=>settings(ui);
  for(const [id,key] of [['importVoice','voice'],['importMusic','music']])q('#'+id).onchange=async e=>{const file=e.target.files[0];if(!file)return;try{await media(p.id,key,file);p[key+'Name']=file.name;p.stage=2;save(p);refresh();}catch(err){ui.notice(err.message);}};
  function busy(val){for(const id of ['#sampleVoice','#makeVoice','#replicate'])q(id).disabled=val;}
  const message=q('#voiceMsg'),player=q('#listen');
  async function make(preview){
    if(!q('#free').checked)return message.textContent='Verify the API project billing setting first.';
    const lines=p.scenes.map(s=>s.text.trim()).filter(Boolean);if(!preview&&!lines.length)return message.textContent='Write the narration in Content Studio first.';
    const narrator=p.voice===p.customVoice?'My own voice':p.voice;
    busy(true);message.textContent='Requesting '+narrator+' from Google Gemini…';
    try{const blob=await (await api('providers/voice',{free:true,script:preview?(lines[0]||(p.language==='English'?'Every story starts with a small moment.':'May mga kuwentong nagsisimula sa isang simpleng tanong.')):lines.join('\n'),voice:p.voice,language:p.language,style:p.style})).blob();
      if(!preview){await media(p.id,'voice',blob);p.voiceName='Gemini · '+(p.voice===p.customVoice?'My own voice':p.voice);p.stage=2;save(p);refresh();ui.notice('Narration attached to the timeline.');}
      else{if(player.src)URL.revokeObjectURL(player.src);player.src=URL.createObjectURL(blob);player.hidden=false;message.textContent='Voice sample ready · '+narrator;}
    }catch(e){message.textContent=e.message;}finally{if(el.contains(message))busy(false);}
  }
  q('#sampleVoice').onclick=()=>make(true);q('#makeVoice').onclick=()=>make(false);
  q('#replicate').onclick=async()=>{
    if(!q('#own').checked||!q('#free').checked)return message.textContent='Confirm ownership and free-tier billing.';
    const files=[q('#reference').files[0],q('#permission').files[0]];
    if(files.some(f=>!f||f.size>6000000))return message.textContent='Choose both WAV recordings, up to 6 MB each.';
    const encode=f=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.onerror=()=>no(Error('Cannot read recording.'));r.readAsDataURL(f);});
    busy(true);message.textContent='Google is verifying your recordings…';
    try{const [sample,consent]=await Promise.all(files.map(encode));const v=await (await api('providers/replicate',{free:true,own:true,sample,consent})).json();p.customVoice=p.voice=v.id;localStorage.setItem('aiStudio.myVoice',v.id);save(p);refresh();ui.notice('My own voice is selected. Preview a line to hear it.');}catch(e){message.textContent=e.message;}finally{if(el.contains(message))busy(false);}
  };
}