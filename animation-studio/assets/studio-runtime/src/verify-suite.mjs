import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdtemp,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {serve} from './server.mjs';
const {server,url}=await serve(0,{control:true}),browser=await chromium.launch(),out=await mkdtemp(path.join(tmpdir(),'studio-layout-'));
try{
  const page=await browser.newPage({viewport:{width:1440,height:810}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);await page.waitForSelector('.card');await page.screenshot({path:path.join(out,'projects.png')});
  await page.click('#new');await page.fill('#newTitle','Timeline test');await page.selectOption('#template','Blank scene');await page.click('#newForm button');
  await page.fill('[data-k=text]','Kumusta, kaibigan.');await page.fill('[data-k=visual]','Morning at the market');
  await page.click('#editScene');await page.fill('#sec','2');await page.click('#modify button');await page.click('#bold');
  await page.screenshot({path:path.join(out,'content.png')});
  await page.click('#send');await page.waitForSelector('#canvas');assert.equal(await page.inputValue('#prompt'),'Morning at the market');
  await page.reload();await page.waitForSelector('#canvas');await page.screenshot({path:path.join(out,'video.png')});
  await page.click('[data-tool=Audio]');await page.selectOption('#speaker','Puck');await page.fill('#delivery','Relaxed Filipino storytelling');
  await page.route('**/api/providers/voice',async route=>{const b=route.request().postDataJSON();assert.equal(b.voice,'Puck');assert.equal(b.style,'Relaxed Filipino storytelling');await route.fulfill({status:429,json:{error:'Quota test'}});});
  await page.check('#free');await page.click('#sampleVoice');await page.waitForFunction(()=>document.querySelector('#voiceMsg')?.textContent==='Quota test');
  const download=page.waitForEvent('download',{timeout:20000});await page.click('#export');const file=await download;await file.saveAs(path.join(out,file.suggestedFilename()));assert((await stat(path.join(out,file.suggestedFilename()))).size>1000);
  await page.getByRole('link',{name:'Projects',exact:true}).click();await page.fill('#search','Timeline test');assert.match(await page.textContent('#rows'),/Completed/);
  await page.getByRole('link',{name:'Usage',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#checked')?.textContent.startsWith('Last checked'),{},{timeout:25000});
  await page.screenshot({path:path.join(out,'usage.png')});assert.deepEqual(errors,[]);
  console.log('Passed navigation, shared scenes, persistence, voice settings, local video export, project status and usage. Screens: '+out);
}finally{await browser.close();server.close();}
