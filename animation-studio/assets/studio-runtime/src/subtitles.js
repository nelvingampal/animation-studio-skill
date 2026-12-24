import {writeFile} from 'node:fs/promises';

export function subtitleCues(plan){
  if(!plan.captions)return [];
  const cues=plan.subtitles??plan.shots.map(s=>({start:s.start,end:s.end,text:s.caption||''}));
  return cues.filter(c=>typeof c.text==='string'&&c.text.trim());
}
function timecode(seconds){
  const ms=Math.round(seconds*1000),hours=Math.floor(ms/3600000),minutes=Math.floor(ms%3600000/60000),secs=Math.floor(ms%60000/1000);
  const pad=(n,w=2)=>String(n).padStart(w,'0');
  return `${pad(hours)}:${pad(minutes)}:${pad(secs)},${pad(ms%1000,3)}`;
}
export async function writeSrt(plan,filename){
  const cues=subtitleCues(plan);
  if(!cues.length)return false;
  const contents=cues.map((c,i)=>`${i+1}\n${timecode(c.start)} --> ${timecode(c.end)}\n${c.text.trim()}\n`).join('\n');
  await writeFile(filename,contents,'utf8');return true;
}
