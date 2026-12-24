import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import path from 'node:path';
import {serve,ROOT} from './server.mjs';
import {writeSrt} from './subtitles.js';

const {server,url}=await serve();let browser;
const output=path.join(ROOT,'output/production-verification');await mkdir(output,{recursive:true});
const evidence={};
try{
  browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:270,height:480}});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  const open=async plan=>{await page.goto(`${url}/?render=1&w=270&h=480&plan=/${plan}`);await page.waitForFunction(()=>window.ready===true,null,{timeout:20000});};
  await open('projects/story-demo/scene.json');
  const story=await page.evaluate(()=>{
    const studio=window.studio;
    const before=studio.renderFrame(114);const from=studio.inspectRig('mara');
    const contact=studio.renderFrame(126);const middle=studio.inspectRig('mara');
    const after=studio.renderFrame(140);const to=studio.inspectRig('tomas');
    studio.renderFrame(37);const footA=studio.inspectRig('mara').feet[0];
    studio.renderFrame(42);const footB=studio.inspectRig('mara').feet[0];
    const invalid=structuredClone(studio.plan);invalid.shots[0].actors.mara.prop='missing-prop';
    const invalidCues=structuredClone(studio.plan);invalidCues.subtitles[1].start=0;
    return {before,contact,after,from,middle,to,footA,footB,invalid:studio.validatePlan(invalid),invalidCues:studio.validatePlan(invalidCues)};
  });
  assert.equal(story.before.transfer.holder,'mara');assert.equal(story.contact.transfer.holder,'contact');assert.equal(story.after.transfer.holder,'tomas');
  assert(story.contact.transfer.gap<.15,`Transfer contact gap ${story.contact.transfer.gap}`);
  for(const s of [story.from,story.middle,story.to])assert.equal(s.visibleTransferProps,1);
  const footDrift=Math.hypot(...story.footA.map((x,i)=>x-story.footB[i]));
  assert(footDrift<.04,`Planted foot exceeded drift tolerance: ${footDrift}`);
  assert.equal(story.middle.caption,'Para po sa iyo, Papa.');assert(story.invalid.length&&story.invalidCues.length);
  evidence.story={transferContactGap:story.contact.transfer.gap,footDrift,oneTransferObject:true,subtitle:story.middle.caption,invalidPlansRejected:true};
  await open('projects/styles/frame-sequence-2d/scene.json');
  const sequence=await page.evaluate(()=>{const s=window.studio;s.renderFrame(0);const a=s.inspectRig('milo').spriteTexture;s.renderFrame(3);const b=s.inspectRig('milo').spriteTexture;const invalid=structuredClone(s.plan);invalid.cast[0].sequence.walk.frames=['../outside.png'];return {distinct:a&&b&&a!==b,invalid:s.validatePlan(invalid)};});
  assert(sequence.distinct&&sequence.invalid.length,'Frame-sequence drawing change and path validation required');evidence.sequence=sequence;
  assert.deepEqual(errors,[]);
  const original=JSON.parse(await readFile(path.join(ROOT,'projects/story-demo/scene.json'),'utf8'));const captions=path.join(output,'captions.srt');await writeSrt(original,captions);
  const srt=await readFile(captions,'utf8');assert(srt.includes('00:00:10,500 --> 00:00:12,000\nPara po sa iyo, Papa.'));evidence.srt='Timing and phrase confirmed';
  await writeFile(path.join(output,'results.json'),JSON.stringify(evidence,null,2));console.log(JSON.stringify(evidence,null,2));
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
