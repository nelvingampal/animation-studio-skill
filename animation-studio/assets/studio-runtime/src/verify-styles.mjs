import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {serve,ROOT} from './server.mjs';
import {styles} from './catalog.js';
const out=path.join(ROOT,'output/style-verification');await mkdir(out,{recursive:true});
const {server,url}=await serve();let browser;const reports=[];
try{
 browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const page=await browser.newPage({viewport:{width:270,height:480},deviceScaleFactor:1});
 let errors=[];page.on('pageerror',e=>{errors.push(String(e));console.error(String(e));});
 for(const [id,style] of Object.entries(styles)){
   errors=[];const start=performance.now();await page.goto(`${url}/?render=1&w=270&h=480&plan=/projects/styles/${id}/scene.json`);await page.waitForFunction(()=>window.ready===true,null,{timeout:10000});
   const result=await page.evaluate(()=>{const s=window.studio;const checks=[0,8,16,23,24,32,40,47,48,56,64,71].map(f=>s.auditFrame(f));return {checks,issues:s.validatePlan(s.plan),frames:s.totalFrames};});
   await page.evaluate(()=>window.studio.renderFrame(12));await page.locator('#stage').screenshot({path:path.join(out,`${id}-wide.jpg`),type:'jpeg'});
   await page.evaluate(()=>window.studio.renderFrame(36));await page.locator('#stage').screenshot({path:path.join(out,`${id}-medium.jpg`),type:'jpeg'});
   await page.evaluate(()=>window.studio.renderFrame(60));await page.locator('#stage').screenshot({path:path.join(out,`${id}-close.jpg`),type:'jpeg'});
   const report={style:id,label:style.label,seconds:Math.round((performance.now()-start)/100)/10,...result,errors};reports.push(report);console.log(id,report.seconds,'s',result.checks.filter(c=>c.issues.length).length,'framing failures',errors.length,'page errors');
 }
 await writeFile(path.join(out,'results.json'),JSON.stringify(reports,null,2));
 for(const r of reports){assert.equal(r.errors.length,0,`${r.style} browser errors`);assert.equal(r.issues.length,0,`${r.style} plan issues`);assert.equal(r.checks.filter(c=>c.issues.length).length,0,`${r.style} framing failures`);}
}finally{await browser?.close();await new Promise(r=>server.close(r));}
