import {serve,ROOT} from './server.mjs';
import {styles} from './catalog.js';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import path from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';

const {server,url}=await serve(0,{control:true});
try{
  const form=new FormData();
  const script="Milo: Mama, may sulat ako.\nMama: Para sa akin?\nMilo: Graduate na ako!";
  const brief={script,title:'Sulat ni Milo',styles:Object.keys(styles)[4],resolution:'270',format:'vertical',shadows:'draft',
    lighting:'',move:'',captions:'on',target:'3',fps:'12'};
  if(process.argv[2]&&!process.argv[2].startsWith('--')){
    const file=process.argv[2];
    brief.script=await readFile(path.join(path.dirname(file),'script.txt'),'utf8');
    brief.target='0';
    form.append('voice',new Blob([await readFile(file)]),'voice.wav');
  }
  if(process.argv[3]){
    form.append('sfx',new Blob([await readFile(process.argv[3])]),'test-cue.wav');
    form.append('music',new Blob([await readFile(process.argv[3])]),'test-bed.wav');
  }
  for(const [key,value] of Object.entries(brief))form.set(key,value);
  const smart=process.argv.includes('--smart-review');
  if(smart){
    form.set('script','Kumatok si Milo. Tumahol ang aso.');
    form.set('fxMode','auto');
  }
  const endpoint=url+'/api/stories';
  const headers={'x-animation-studio':'local',origin:url};
  const denied=await fetch(endpoint,{method:'POST',headers:{...headers,origin:'https://example.invalid'},body:form});
  assert.equal(denied.status,403);
  const post=await fetch(endpoint,{method:'POST',body:form,headers});
  let state=await post.json();
  console.log(state.id||state.error);
  assert.equal(post.status,202);
  const id=state.id;
  let progress='';
  const deadline=Date.now()+420000;
  while(state.status==='running'){
    assert(Date.now()<deadline,'Test render exceeded seven minutes.');
    await wait(700);
    state=await (await fetch(endpoint+'/'+id)).json();
    if(progress!==state.message){progress=state.message;console.log(progress);}
  }
  if(state.error)console.log(state.error);
  assert.equal(state.status,'done');
  const output=path.join(ROOT,'output',id,'v1');
  assert.equal((await readFile(path.join(output,'video.mp4'))).length>1000,true);
  if(process.argv[3]){
    assert.equal(state.board.audio.length,2);
    const report=JSON.parse(await readFile(path.join(output,'qa.json'),'utf8'));
    assert.equal(report.audio_streams,1);
  }
  assert.equal(state.portrait,state.board.cast.length-1);
  const edit=structuredClone(state.board);
  if(smart){
    assert(edit.audio.length>=2);
    edit.audio[0].effect='rain';
    edit.audio[0].start=.25;
    edit.audio[1].remove=true;
  }
  edit.revision=state.revision;
  edit.cast[0].shirt='#9b3744';
  edit.shots[0].lighting=Object.keys((await import('./catalog.js')).directions)[2];
  edit.lines[0].text='Revised line.';
  const res=await fetch(endpoint+'/'+id,{method:'POST',headers,body:JSON.stringify(edit)});
  const next=await res.json();
  assert.equal(next.revision,2,next.error);
  let current=next;
  while(current.status==='running'){
    assert(Date.now()<deadline,'Test revision exceeded seven minutes.');
    await wait(800);
    current=await (await fetch(endpoint+'/'+id)).json();
  }
  assert.equal(current.status,'done',current.error);
  assert.equal(current.board.cast[0].shirt,edit.cast[0].shirt);
  if(smart){
    assert.equal(current.board.audio.length,edit.audio.length-1);
    assert.equal(current.board.audio[0].effect,'rain');
    assert.equal(current.board.audio[0].start,.25);
  }
  const nxt=path.join(ROOT,'output',id,'v2');
  const second=JSON.parse(await readFile(path.join(nxt,'scene.json'),'utf8'));
  assert.equal(second.shots[0].lighting,edit.shots[0].lighting);
  assert.equal(second.cast[0].shirt,edit.cast[0].shirt);
  assert((await readFile(path.join(nxt,'captions.srt'),'utf8')).includes('Revised line.'));
  assert.equal((await fetch(url+'/output/'+id+'/v2/actor-0.jpg')).status,200);
  assert.equal((await fetch(url+'/projects/'+id+'/intake/script.txt')).status,404);
  assert.equal((await fetch(url+'/output/'+id+'/v1/video.mp4',{headers:{Range:'bytes=0-50'}})).status,206);
  console.log('Ready',output,state.board.cast.length,state.board.shots.length);
}finally{
  server.close();
}
