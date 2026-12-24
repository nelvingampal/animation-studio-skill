import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { serve, ROOT } from './server.mjs';

const output=path.join(ROOT,'output/verification');
await mkdir(output,{recursive:true});
const {server,url}=await serve();
let browser;
const evidence=[];
try {
  browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:1440,height:1080}});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(url+'/?plan=/projects/demo/scene.json');await page.waitForFunction(()=>window.ready);
  await page.locator('#play').click();
  const sameFrame=await page.evaluate(()=>{
    window.studio.renderFrame(30);
    const a=document.querySelector('canvas').toDataURL();
    window.studio.renderFrame(30);
    return a===document.querySelector('canvas').toDataURL();
  });
  assert(sameFrame,'The same frame should render identically');evidence.push('Deterministic rendering at frame 30');
  await page.locator('#assets button').filter({hasText:/^desk$/}).click();
  await page.locator('#story').click();
  await page.locator('#actions button').filter({hasText:/^walk$/}).click();
  await page.locator('#expressions button').filter({hasText:/^surprised$/}).click();
  await page.locator('#cameras button').filter({hasText:/^close$/}).click();
  await page.locator('#lights button').filter({hasText:/^day$/}).click();
  await page.locator('#horizontal').click();
  assert.equal(await page.locator('canvas').getAttribute('width'),'768');
  await page.locator('#vertical').click();
  await page.locator('#story').click();
  await page.locator('#audit').click();
  assert.match(await page.locator('#status').innerText(),/^PASS/);
  await page.screenshot({path:path.join(output,'studio.jpg'),type:'jpeg',quality:90});
  evidence.push('Asset, action, expression, camera, light, aspect and scene audit controls work');
  const invalid=await page.evaluate(()=>{
    const p=structuredClone(window.studio.plan);p.shots[0].action='missing-action';
    return window.studio.validatePlan(p);
  });
  assert(invalid.some(i=>i.includes('Unknown action')));evidence.push('Unknown action is rejected');
  assert.deepEqual(errors,[]);
} finally {
  await browser?.close();await new Promise(resolve=>server.close(resolve));
}

const original=await readFile(path.join(ROOT,'projects/demo/scene.json'),'utf8');
const cropped=JSON.parse(original);cropped.shots[0].cameraDistance=3;
const fixture=path.join(output,'cropped-scene.json');await writeFile(fixture,JSON.stringify(cropped,null,2));
function render(args) {return spawnSync(process.execPath,[path.join(ROOT,'src/render.mjs'),'--plan',fixture,'--out',path.join(output,'repair'),'--width','270','--height','480','--stills-only',...args],{encoding:'utf8',windowsHide:true,timeout:120000});}
const rejected=render([]);
assert.notEqual(rejected.status,0,'A cropped character should block rendering');
const before=JSON.parse(await readFile(path.join(output,'repair/preflight.json'),'utf8'));
assert(before.failures.some(f=>f.issues.includes('character-cropped')));
evidence.push('Deliberately cropped character blocks the pipeline');
const repaired=render(['--repair']);
assert.equal(repaired.status,0,repaired.stderr||repaired.stdout);
const after=JSON.parse(await readFile(path.join(output,'repair/preflight.json'),'utf8'));
assert.equal(after.failures.length,0);assert(after.repairs.length>0&&after.repairs.length<=2);
assert.equal(await readFile(path.join(ROOT,'projects/demo/scene.json'),'utf8'),original);
assert.equal(await readFile(fixture,'utf8'),JSON.stringify(cropped,null,2));
evidence.push('Camera repair succeeds within two attempts and preserves both source plans');
await writeFile(path.join(output,'results.json'),JSON.stringify({status:'passed',evidence},null,2));
console.log(JSON.stringify({status:'passed',evidence},null,2));
