import {api,esc} from './suite-store.js';
export function settings({dialog,notice}){
  dialog('<h2>Gemini connection</h2><form id="connectKey"><label>Gemini API key<input type="password" id="vault" required autocomplete="off"></label><label><input type="checkbox" required> My Google project has billing disabled.</label><button class="primary">Save key on this laptop</button><p id="keyResult" role="status"></p></form>');
  document.querySelector('#connectKey').onsubmit=async e=>{e.preventDefault();const f=e.target,b=f.querySelector('button');b.disabled=true;try{await api('providers/key',{free:true,key:f.querySelector('#vault').value.trim()});f.querySelector('#vault').value='';f.querySelector('#keyResult').textContent='Key saved with Windows encryption.';}catch(err){f.querySelector('#keyResult').textContent=err.message;}finally{b.disabled=false;}};
}
export function usage(){
  const app=document.querySelector('#app');
  app.innerHTML='<section class="work usage"><div class="between"><h1>AI usage</h1><button id="refreshQuota">Refresh limits</button></div><small id="checked" role="status"></small><div id="limits"></div><article class="box"><h2>Gemini Developer API</h2><p>Narration and personal voice requests use the API project attached to your key. Open Google AI Studio to see model-specific usage and limits.</p><a target="_blank" rel="noreferrer" href="https://aistudio.google.com/rate-limit">View my Gemini API limits ↗</a></article></section>';
  const out=document.querySelector('#limits'),b=document.querySelector('#refreshQuota'),status=document.querySelector('#checked');
  b.onclick=async()=>{b.disabled=true;status.textContent='Reading account limits…';try{
    const v=await (await api('providers/usage')).json();
    out.innerHTML=[['ChatGPT · Codex',v.codex],['Google · Antigravity',v.google]].map(([title,list])=>'<article class="box"><h2>'+title+'</h2>'+(list.length?list.map(w=>'<p class="between"><span>'+esc(w.label)+'</span><strong>'+esc(w.remaining)+'% remaining</strong></p><div class="meter"><i style="width:'+Number(w.remaining)+'%"></i></div><p><small>'+ (w.reset?'Resets '+esc(new Date(w.reset).toLocaleString()):'Reset time unavailable')+'</small></p>').join(''):'<p>Quota unavailable. Check the signed-in provider account.</p>')+'</article>').join('');
    status.textContent='Last checked '+new Date(v.checked).toLocaleTimeString();
  }catch(err){status.textContent=err.message;}finally{b.disabled=false;}};b.click();
}