import path from 'node:path';
import {spawnSync} from 'node:child_process';

export function validateAudioFile(filename){
  if(!filename)return;
  const probe=spawnSync('ffprobe',['-v','error','-select_streams','a:0','-show_entries','stream=codec_type','-of','default=noprint_wrappers=1:nokey=1',path.resolve(filename)],{encoding:'utf8',windowsHide:true});
  if(probe.status!==0||!probe.stdout.includes('audio'))throw new Error(`Cannot read an audio track in ${filename}.`);
}
export function audioArguments({voice,music,sfx,duration,musicLevel=.16,sfxLevel=.28}){
  if(!voice)return ['-an'];
  const args=['-i',path.resolve(voice)];
  if(!music&&!sfx)return [...args,'-map','0:v:0','-map','1:a:0','-c:a','aac','-b:a','192k'];
  if(!Number.isFinite(musicLevel)||musicLevel<0||musicLevel>1||!Number.isFinite(sfxLevel)||sfxLevel<0||sfxLevel>1)throw new Error('Audio mix levels must be between 0 and 1.');
  const tracks=[{index:1,name:'voice',gain:1}];
  let index=2;
  if(music){args.push('-stream_loop','-1','-i',path.resolve(music));tracks.push({index:index++,name:'music',gain:musicLevel});}
  if(sfx){args.push('-i',path.resolve(sfx));tracks.push({index:index++,name:'effects',gain:sfxLevel});}
  const filters=tracks.map(t=>`[${t.index}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${t.gain},apad,atrim=duration=${duration}[${t.name}]`);
  filters.push(`${tracks.map(t=>`[${t.name}]`).join('')}amix=inputs=${tracks.length}:duration=first:normalize=0,alimiter=limit=0.89:level=false:latency=1,atrim=duration=${duration}[mixed]`);
  args.push('-filter_complex',filters.join(';'),'-map','0:v:0','-map','[mixed]','-c:a','aac','-b:a','192k');return args;
}
