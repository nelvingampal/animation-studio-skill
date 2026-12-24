import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {serve,ROOT} from './server.mjs';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
const {server,url}=await serve(0,{control:true});let browser;
const evidence=[];const testOut=path.join(ROOT,'output/desktop-verification');await mkdir(testOut,{recursive:true});
try{
  browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:1366,height:900}});const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(url);await page.waitForFunction(()=>window.ready===true&&!document.querySelector('#project').disabled,null,{timeout:30000});
  assert.equal(await page.evaluate(()=>window.studio.plan.style),'illustrated-25d');
  assert(await page.locator('#project option').count()>=13);evidence.push('Modern cartoon viewer opens and lists projects');
  const sample=await page.locator('#watch-sample').getAttribute('href');assert(sample?.endsWith('illustrated-25d.mp4'));
  await page.locator('#project').selectOption('/projects/styles/frame-sequence-2d/scene.json');await page.waitForFunction(()=>window.ready===true&&window.studio.plan.style==='frame-sequence-2d'&&!document.querySelector('#project').disabled,null,{timeout:30000});
  await page.locator('#resolution').selectOption('270x480');await page.locator('#render-video').click();
  await page.waitForFunction(()=>document.querySelector('#render-status').textContent==='MP4 ready.'||document.querySelector('#render-status').textContent.startsWith('Render stopped'),null,{timeout:150000});
  assert.equal(await page.locator('#render-status').textContent(),'MP4 ready.',await page.locator('#render-log').textContent());
  const video=await page.locator('#render-result').getAttribute('src');assert(video?.endsWith('/video.mp4'));
  const qa=JSON.parse(await readFile(path.join(ROOT,video.slice(1).replace(/video\.mp4$/,'qa.json')),'utf8'));assert.equal(qa.technical_status,'passed');assert.equal(qa.frame_count,72);
  const range=await page.evaluate(async src=>{const r=await fetch(src,{headers:{Range:'bytes=0-99'}});return {status:r.status,length:(await r.arrayBuffer()).byteLength};},video);assert.deepEqual(range,{status:206,length:100});
  evidence.push('A real click exported the selected MP4 with passed encoded QA and browser-range playback support');
  assert.equal(errors.length,0,errors.join('\n'));
  await page.screenshot({path:path.join(testOut,'desktop.jpg'),fullPage:true});
  await writeFile(path.join(testOut,'results.json'),JSON.stringify({passed:true,evidence,video},null,2));console.log(JSON.stringify({passed:true,evidence,video},null,2));
}finally{await browser?.close();await new Promise(r=>server.close(r));}
