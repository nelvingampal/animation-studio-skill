import {directorBinary,googleKey} from './provider.mjs';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
export async function googleWindows(){
  const binary=await directorBinary();
  if(!binary)return [];
  const {stdout}=await promisify(execFile)(binary,['usage','--json'],{windowsHide:true,timeout:15000});
  return String(JSON.parse(stdout).response||'').split(/\r?\n/).map(l=>l.split('\t')).filter(([m,l,p])=>m==='Gemini Models'&&/^\d+(\.\d+)?%$/.test(p)).map(([,label,p,reset])=>({label,remaining:parseFloat(p),reset}));
}
async function googlePost(endpoint,body){
  const res=await fetch('https://generativelanguage.googleapis.com/v1beta/'+endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(150000),headers:{'Content-Type':'application/json','x-goog-api-key':await googleKey()},body:JSON.stringify(body)});
  if(!res.ok)throw Error('Google declined this request (HTTP '+res.status+'). Check project access and free-tier limits.');
  return res.json();
}
export async function replicateVoice(body){
  if(body.own!==true||body.free!==true)throw Error('Confirm ownership, consent and free-tier billing.');
  const audio=data=>{
    if(typeof data!=='string'||data.length>8000000||Buffer.from(data,'base64').toString('ascii',0,4)!=='RIFF')throw Error('Choose a WAV recording under 6 MB.');
    return {mime_type:'audio/wav',data};
  };
  const result=await googlePost('voices',{store:true,voice:{type:'replicated',model:'gemini-3.8-flash-tts',display_name:'My studio narrator',replicated:{source_audio:audio(body.sample),consent_audio:audio(body.consent)}}});
  if(!/^voice_[\w-]+$/.test(result.id))throw Error('Google did not return a voice ID.');
  return {id:result.id};
}
export async function customSpeech(text,voice,style){
  const result=await googlePost('interactions',{model:'gemini-3.8-flash-tts',input:[{type:'user_input',content:[{type:'text',text,annotations:[{type:'speech_metadata',style}]}]}],response_format:{type:'audio',mime_type:'audio/wav'},generation_config:{speech_config:[{voice}]}});
  const part=result.steps?.filter(s=>s.type==='model_output').flatMap(s=>s.content||[]).findLast(c=>c.type==='audio');
  const wav=Buffer.from(part?.data||'','base64');
  if(wav.toString('ascii',0,4)!=='RIFF')throw Error('Google did not return WAV speech.');
  return wav;
}