import {serve,ROOT} from './server.mjs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {requestFor,present} from './content-api.mjs';
import {template,chapterize} from './content-core.js';
import {library,scoreEffects} from './foley.js';
import {soundBrief} from './sound-design.mjs';

const {server,url}=await serve(0,{control:true});
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width:1366,height:900}});
page.setDefaultTimeout(9000);

async function go(p){
  await page.goto(url+'/src/'+p+'.html');
  await page.waitForSelector(p==='content'?'#beats textarea':'#styles img');
}

try{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const {catalog}=await (await fetch(url+'/api/content/settings')).json();
  assert.equal(catalog.length,160);
  assert.equal(soundBrief(new Map([['fxMode','manual']])).mode,'manual');
  assert.equal(soundBrief(new Map([['fxMode','off']])).manual.length,0);
  for(const t of [5,15,30,60,150,180,300,600,900,1800]){
    const parts=chapterize({lines:template(t)});
    assert.equal(parts.reduce((sum,p)=>sum+p.lines.at(-1).end,0),t);
    assert(parts.every(p=>p.lines.at(-1).end<=300));
  }
  for(const key of Object.keys(library)){
    const r=await fetch(url+'/src/foley/'+key+'.wav');
    assert.equal(r.status,200);
    const wav=Buffer.from(await r.arrayBuffer());
    assert.equal(wav.toString('ascii',0,4),'RIFF');
  }
  assert.equal(scoreEffects([{start:0,end:3,text:'Walang kumatok.'}],3).length,0);
  assert.equal(scoreEffects([{start:0,end:3,text:'Nandito ka na.',action:'Kumatok.'}],3)[0].effect,'knock');
  assert.throws(()=>soundBrief(new Map([['fxCues','[{"effect":"../x","start":0}]']])));
  let reply;

  // Exercise the production prompt and schema validation with a local fixture. Never contact a writer in CI.
  await page.route('**/api/content/settings',r=>r.fulfill({json:{catalog,writer:true,version:'v34'}}));
  await page.route('**/api/content/generate',async r=>{
    const input=r.request().postDataJSON();
    const {config,schema,prompt}=await requestFor(ROOT,input);
    assert.equal(schema.additionalProperties,false);
    assert(prompt.includes(input.topic));
    if(input.op==='ideas'){
      assert.equal(input.topic,'');
      assert(!input.category);
      assert(!input.current&&!input.revision&&!input.continuity&&!input.sources&&!input.direction);
      assert(!prompt.includes('PRIVATE NARRATION'));
      assert(!prompt.includes('PRIVATE NOTES'));
      assert(!prompt.includes('Paksa ng creator'));
      assert.match(prompt,/10/);
      const ideas=Array.from({length:10},(_,n)=>({title:'Paksa '+(n+1),premise:'Isang pangyayari sa gabi '+n,share:'Kuwento para sa kaibigan',evidence:''}));
      reply=present({ideas},config);
      return r.fulfill({json:{id:'fixture'}});
    }
    const data=input.op==='scenes'?{scenes:JSON.parse(input.current).map(()=>({action:'Naglakad',characters:'Ana',setting:'School',screen:''}))}:
      {title:'Story',outline:['Kuwento'],episodes:[{title:'Test',spoken:config.lines.map((_,n)=>n===0?'May kumatok sa pinto.':'Tahimik ang gabi.'),hashtags:['a','b','c','d','e'],caption:'Post copy'}]};
    reply=present(data,config);
    await r.fulfill({json:{id:'fixture'}});
  });
  await page.route('**/api/content/fixture',r=>r.fulfill({json:{state:'done',data:reply}}));
  await go('content');
  assert(!await page.isVisible('#generate'));
  let autoRequests=0;
  page.on('request',r=>{if(r.url().endsWith('/generate'))autoRequests++;});
  await page.click('#pickAngles');
  await page.waitForSelector('#writerStatus');
  await page.selectOption('#category','111');
  await page.click('#pickAngles');
  assert.equal(await page.locator('#ideaList section').count(),10);


  assert.equal(await page.locator('#category option').count(),161);
  assert.equal(await page.locator('[data-mode=own]').getAttribute('aria-pressed'),'true');
  await page.selectOption('#duration','180');
  await page.selectOption('#flowKind','custom');
  await page.fill('#order','00:04 Setup');
  assert.match(await page.innerText('#planNote'),/00:00/);
  await page.fill('#order','00:00 Hook\n00:04 Simula\n01:32 Big reveal\n02:46 Ending');
  await page.fill('#direction','Pabalik ang salaysay.');
  await page.click('#retime');await page.fill('#topic','Ang aparador');
  await page.click('#paste');await page.fill('#bulk','Naririnig mo ba?\nTahimik sa bahay.\nMay gumagalaw sa silid.\nPusa lang pala.');await page.click('#applyPaste');
  assert.match(await page.innerText('#stats'),/03:00/);await page.reload();await page.waitForSelector('#beats textarea');
  assert.equal(await page.inputValue('#direction'),'Pabalik ang salaysay.');
  assert.equal(await page.inputValue('#category'),'111');
  assert.equal(await page.locator('#beats textarea').count(),4);
  await page.click('#showBrief');
  assert.match(await page.inputValue('#briefOutput'),/Big reveal/);
  await page.click('#closeBrief');
  await page.click('#send');
  await page.waitForSelector('#handoff');
  assert.match(await page.innerText('#scriptTiming'),/3:00/);
  assert.match(await page.inputValue('#script'),/Pusa lang pala/);
  assert(!(await page.inputValue('#script')).includes('Pabalik'));
  assert.equal(autoRequests,0);
  await go('content');
  await page.click('#reset');
  await page.selectOption('#format','3');
  assert.equal(await page.inputValue('#duration'),'60');
  await page.click('#nextEpisode');
  assert.equal(await page.inputValue('#episodeSelect'),'1');
  assert.equal(autoRequests,0);
  await page.click('#reset');
  // Discovery is independent of writing. A blank prompt must work.
  await page.fill('#topic','Paksa ng creator');
  await page.fill('#sources','PRIVATE NOTES');
  await page.locator('#beats textarea').first().fill('PRIVATE NARRATION');
  await page.click('#aiTopic');
  assert.equal(autoRequests,0);
  assert.equal(await page.isVisible('#topic'),false);
  assert.equal(await page.isVisible('#ideas'),true);
  assert.equal(await page.isVisible('#generate'),false);
  await page.click('#myTopic');
  assert.equal(await page.inputValue('#topic'),'Paksa ng creator');
  await page.click('#aiTopic');
  await page.click('#ideas');
  await page.waitForSelector('#ideaList .pickTopic',{timeout:6800});
  assert.equal(await page.locator('#ideaList .pickTopic').count(),10);
  await page.locator('#ideaList .pickTopic').nth(2).click();
  assert.match(await page.inputValue('#topic'),/^Paksa 3/);
  assert.equal(await page.locator('#beats textarea').first().inputValue(),'PRIVATE NARRATION');
  assert.equal(await page.isChecked('#aiOptIn'),false);
  assert.equal(autoRequests,1);
  await page.reload();
  await page.waitForSelector('#beats textarea');
  assert.match(await page.inputValue('#topic'),/^Paksa 3/);
  await page.click('#aiTopic');
  assert.equal(await page.locator('#ideaList .pickTopic').count(),10);
  assert.equal(autoRequests,1);
  await page.click('#reset');
  await page.click('[data-mode=full]');
  await page.click('#forward');
  await page.click('#forward');
  for(let i=0;i<3;i++)await page.click('#forward');
  assert(await page.isVisible('#ideas'));
  assert(!await page.isVisible('#generate'));
  await page.click('[data-mode=own]');
  await page.click('#myTopic');
  assert.equal(autoRequests,1);
  await page.click('#reset');
  await page.check('#aiOptIn');
  await page.click('[data-mode=full]');
  await page.click('#forward');
  assert.equal(await page.locator('.categories button').count(),160);
  await page.click('.categories button:first-of-type');
  for(let i=0;i<4;i++)await page.click('#forward');
  await page.click('#aiTopic');
  assert(await page.isVisible('#ideas'));
  await page.click('#myTopic');
  await page.fill('#topic','Isang liham');
  await page.click('#forward');
  await page.click('#forward');
  await page.click('#generate');
  await page.waitForFunction(()=>document.getElementById('writerStatus').textContent.includes('Ready'),null,{timeout:6000});
  await page.click('[data-panel=scene]');
  await page.click('#scenePanel button');
  await page.waitForSelector('#scenePanel section');
  await page.click('#send');
  await page.waitForSelector('#handoff');
  assert.equal(await page.locator('[name=lengths]:checked').inputValue(),'30');
  assert(!(await page.inputValue('#script')).includes('Post copy'));
  assert(!(await page.inputValue('#script')).includes('Naglakad'));
  await page.click('#fxMore summary');
  assert((await page.innerText('#fxList')).includes('Footsteps'));
  await page.click('#fxList button:has-text("Mute")');
  assert(await page.locator('#fxList button:has-text("Restore")').count());
  await page.click('#fxList button:has-text("Restore")');
  await page.locator('#fxModes label').nth(1).click();
  assert.equal(await page.locator('#fxList time').count(),0);
  await page.click('#addCue');
  assert.equal(await page.locator('#fxList time').count(),1);
  await page.locator('#fxModes label').last().click();
  assert.equal(await page.locator('#fxTools').isVisible(),false);
  assert.equal(await page.locator('#music').evaluate(el=>el.files.length),0);
  await page.click('#editScript');
  await page.waitForSelector('#beats textarea');
  assert.match(await page.locator('#beats textarea').first().inputValue(),/kumatok/);
  await page.click('#reset');
  await page.click('#example');
  await page.click('#send');
  await page.waitForSelector('#handoff');
  assert.match(await page.inputValue('#script'),/katok/);
  await page.setViewportSize({width:375,height:812});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  console.log('Passed: manual entry, independent topic suggestions, saved cards, v34, writer fixture, scene handoff, timed narration, all effects, manual, mute, off, mobile, saved draft.');
}finally{
  await browser.close();
  server.closeAllConnections();
  server.close();
}
