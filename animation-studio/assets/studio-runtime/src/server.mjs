import http from 'node:http';
import {readFile,realpath,stat} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createDesktopApi} from './desktop-api.mjs';

export const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const ALLOWED=['/index.html','/src/','/node_modules/three/','/projects/','/output/','/docs/'];
export async function serve(port=0,{control=false}={}){
  const actualRoot=await realpath(ROOT);
  const pkg=JSON.parse(await readFile(path.join(ROOT,'package.json'),'utf8'));
  const api=control?createDesktopApi(actualRoot,pkg.version):null;
  const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.jpeg':'image/jpeg','.mp4':'video/mp4','.srt':'text/plain; charset=utf-8','.md':'text/plain; charset=utf-8','.wav':'audio/wav','.mp3':'audio/mpeg'};
  const server=http.createServer(async(req,res)=>{
    try{
      const route=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
      if(api&&await api(req,res,route))return;
      if(route.startsWith('/projects/web-') && !/^\/projects\/web-[0-9a-f-]{36}\/scene\.json$/.test(route)){
        res.writeHead(404).end();return;
      }
      if(control&&route==='/'&&!req.url.includes('?')){
        res.writeHead(302,{Location:'/src/projects.html','Cache-Control':'no-store'}).end();
        return;
      }
      const safe=route==='/'?'/index.html':route;
      if(!['GET','HEAD'].includes(req.method)||!ALLOWED.some(prefix=>prefix.endsWith('/')?safe.startsWith(prefix):safe===prefix)){res.writeHead(404).end('Not found');return;}
      const filename=await realpath(path.resolve(ROOT,'.'+safe));
      const relative=path.relative(actualRoot,filename);
      const normalized=relative.split(path.sep).join('/').toLowerCase();
      if((normalized.startsWith('output/web-')&& !/^output\/web-[a-f0-9-]{36}\/v[0-9]+\/(?:actor-[0-3]\.jpg|scene\.json|captions\.srt|video\.mp4|qa\.json|preview-sheet\.jpg|(?:frames|stills)\/f[0-9]{5}\.jpg)$/.test(normalized))||
         (normalized.startsWith('projects/web-')&&!/^projects\/web-[a-f0-9-]{36}\/scene\.json$/.test(normalized))){
        res.writeHead(404).end();return;
      }
      if(relative.startsWith('..')||path.isAbsolute(relative)){res.writeHead(403).end();return;}
      const info=await stat(filename);if(!info.isFile()){res.writeHead(404).end('Not found');return;}
      const headers={'Content-Type':types[path.extname(filename).toLowerCase()]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};
      let start=0,end=info.size-1,status=200;
      if(req.headers.range){
        const match=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
        if(!match||(!match[1]&&!match[2])){res.writeHead(416,{'Content-Range':`bytes */${info.size}`}).end();return;}
        if(match[1]){start=Number(match[1]);end=match[2]?Math.min(Number(match[2]),end):end;}else start=Math.max(0,info.size-Number(match[2]));
        if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>end||start>=info.size){res.writeHead(416,{'Content-Range':`bytes */${info.size}`}).end();return;}
        status=206;headers['Content-Range']=`bytes ${start}-${end}/${info.size}`;
      }
      headers['Content-Length']=info.size?end-start+1:0;res.writeHead(status,headers);
      if(req.method==='HEAD'||!info.size){res.end();return;}
      const stream=createReadStream(filename,{start,end});stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res);
    }catch(error){if(!res.headersSent)res.writeHead(404).end('Not found');else res.destroy();}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
  return {server,url:`http://127.0.0.1:${server.address().port}`};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const app=await serve(Number(process.argv[2]||5200),{control:true});console.log(`Animation Studio: ${app.url}`);
}
