"""Mix a preserved narration with multiple timed original music/SFX clips using FFmpeg."""
from argparse import ArgumentParser
from pathlib import Path
import wave
from array import array
import hashlib
import json
import math
import os
import subprocess
import tempfile

ROOT=Path(__file__).resolve().parent.parent

def sha256(path):
    h=hashlib.sha256()
    with path.open('rb') as stream:
        for block in iter(lambda:stream.read(1024*1024),b''):h.update(block)
    return h.hexdigest()

def number(value,name,low,high):
    if isinstance(value,bool) or not isinstance(value,(int,float)) or not math.isfinite(value) or not low<=value<=high:
        raise ValueError(f'{name} must be a number from {low} to {high}.')
    return float(value)

def source_file(project,relative,expected_hash):
    path=(project/relative).resolve(strict=True)
    if project not in path.parents:raise ValueError('Audio source must remain inside the prepared project.')
    if sha256(path)!=expected_hash:raise ValueError(f'Preserved audio input changed: {path.name}.')
    return path

def duration_of(path):
    result=subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',str(path)],capture_output=True,text=True,check=True)
    return float(result.stdout)

def stamp(v):return f'{v:.6f}'

def waveform(master, duration):
    # The UI needs peaks, not copies of the uploaded tracks.
    with wave.open(str(master),'rb') as src:
        frames=max(1,math.ceil(src.getframerate()*duration/2400))
        peaks=[]
        while True:
            block=src.readframes(frames)
            if not block:break
            samples=array('h',block)
            peaks.append(min(255,round(255*math.sqrt(max(abs(min(samples)),max(samples))/32768))))
    return peaks

def main():
    p=ArgumentParser(description=__doc__);p.add_argument('--project',required=True);p.add_argument('--out',required=True);p.add_argument('--sound-plan');args=p.parse_args()
    project=Path(args.project).resolve(strict=True);projects=(ROOT/'projects').resolve()
    if projects not in project.parents:raise ValueError('Project must be inside studio projects/.')
    out=Path(args.out).resolve();output_root=(ROOT/'output').resolve()
    if output_root not in out.parents or out.suffix.lower()!='.wav':raise ValueError('Mix output must be a WAV inside studio output/.')
    intake=json.loads((project/'intake.json').read_text(encoding='utf-8'))
    duration=number(intake['duration'],'target duration',.01,3600)
    lead=number(intake.get('leadSeconds',0),'narration start',0,duration)
    if lead+intake['measuredAudioDuration']>duration+.05:raise ValueError('The timeline would trim the original narration.')
    voice=source_file(project,intake['narration'],intake['audioSha256']) if intake['narration'] else None
    if not voice and intake.get('audioMode')!='silent':
        raise ValueError('The narration file is required for this voice project.')
    assets={a['id']:a for a in intake.get('audioAssets',[])}
    planpath=Path(args.sound_plan).resolve(strict=True) if args.sound_plan else project/'sound-plan.json'
    if planpath.exists():
        if project not in planpath.resolve().parents:raise ValueError('Sound plan must be inside the project.')
        plan=json.loads(planpath.read_text(encoding='utf-8-sig'))
    elif assets:raise ValueError('Audio assets are supplied. Author a sound-plan.json with their placement and gain before exporting.')
    else:plan={'cues':[]}
    cues=plan.get('cues',[])
    if not isinstance(cues,list) or len(cues)>120:raise ValueError('Sound cues must be a list with at most 120 entries.')
    voice_gain=number(plan.get('voiceGain',1),'voice gain',0.1,2.0)
    duck=plan.get('musicDucking',True)
    if not isinstance(duck,bool):raise ValueError('musicDucking must be boolean.')
    if not voice:
        if not cues:raise ValueError('Supply an audio cue before mixing an effects-only story.')
        duck=False
        voice_gain=0
        first=assets[cues[0]['asset']]
        voice=source_file(project,first['path'],first['sha256'])
    command=['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(voice)]
    d=stamp(duration);filters=[];music=[];effects=[];details=[];used=set()
    audio_format='aresample=48000,aformat=channel_layouts=stereo'
    filters.append(f'[0:a]{audio_format},volume={voice_gain},adelay={round(lead*1000)}:all=1,apad,atrim=duration={d}[narration]')
    for index,cue in enumerate(cues,1):
        asset=assets.get(cue.get('asset'))
        if not asset:raise ValueError(f'Unknown sound cue asset: {cue.get("asset")}')
        media=source_file(project,asset['path'],asset['sha256']);used.add(asset['id'])
        start=number(cue.get('start'),f'cue {index} start',0,duration);end=number(cue.get('end'),f'cue {index} end',0,duration)
        length=end-start
        if length<=0:raise ValueError(f'Sound cue {index} must end after start.')
        offset=number(cue.get('offset',0),f'cue {index} offset',0,asset['duration'])
        if offset >= asset['duration']:raise ValueError(f'Sound cue {index} starts beyond the source.')
        gain=number(cue.get('gain',.16 if asset['kind']=='music' else .25),f'cue {index} gain',0,1.0)
        loop=cue.get('loop',False)
        if not isinstance(loop,bool):raise ValueError('loop must be boolean.')
        if not loop and offset+length>asset['duration']+.03:raise ValueError(f'Sound cue {index} exceeds its source duration; shorten it or explicitly loop.')
        fade_in=number(cue.get('fadeIn',0),f'cue {index} fade-in',0,length)
        fade_out=number(cue.get('fadeOut',0),f'cue {index} fade-out',0,length)
        if fade_in+fade_out>length+1e-6:raise ValueError(f'Sound cue {index} has overlapping fades.')
        if loop:command.extend(['-stream_loop','-1'])
        command.extend(['-i',str(media)])
        label=f'cue{index}';chain=f'[{index}:a]{audio_format},atrim=start={stamp(offset)}:duration={stamp(length)},asetpts=PTS-STARTPTS,volume={gain}'
        if fade_in:chain+=f',afade=t=in:st=0:d={stamp(fade_in)}'
        if fade_out:chain+=f',afade=t=out:st={stamp(length-fade_out)}:d={stamp(fade_out)}'
        chain+=f',adelay={round(start*1000)}:all=1,apad,atrim=duration={d}[{label}]'
        filters.append(chain);(music if asset['kind']=='music' else effects).append(label)
        details.append({'asset':asset['id'],'kind':asset['kind'],'start':start,'end':end,'gain':gain,'loop':loop,'fadeIn':fade_in,'fadeOut':fade_out})
    def bus(labels,name):
        if not labels:return None
        if len(labels)==1:return labels[0]
        filters.append(''.join(f'[{label}]' for label in labels)+f'amix=inputs={len(labels)}:duration=longest:normalize=0[{name}]');return name
    music_bus=bus(music,'musicbus');fx_bus=bus(effects,'effectsbus')
    main_voice='narration'
    if music_bus and duck:
        filters.append('[narration]asplit=2[voice_main][sidechain]');main_voice='voice_main'
        filters.append(f'[{music_bus}][sidechain]sidechaincompress=threshold=0.018:ratio=4:attack=20:release=240[ducked]');music_bus='ducked'
    labels=[main_voice]+[x for x in [music_bus,fx_bus] if x]
    if len(labels)>1:filters.append(''.join(f'[{label}]' for label in labels)+f'amix=inputs={len(labels)}:duration=first:normalize=0[premix]');last='premix'
    else:last=main_voice
    filters.append(f'[{last}]alimiter=limit=0.89:level=false:latency=1,apad,atrim=duration={d}[final]')
    out.parent.mkdir(parents=True,exist_ok=True)
    fd,temp=tempfile.mkstemp(prefix='mix-',suffix='.wav',dir=out.parent);os.close(fd)
    try:
        subprocess.run(command+['-filter_complex',';'.join(filters),'-map','[final]','-c:a','pcm_s16le',temp],check=True)
        measured=duration_of(temp)
        if abs(measured-duration)>.035:raise ValueError(f'Mixed soundtrack duration is {measured}, expected {duration}.')
        os.replace(temp,out)
    finally:
        if os.path.exists(temp):os.unlink(temp)
    out.with_name('peaks.json').write_text(json.dumps(waveform(out,duration)),encoding='utf8')
    report={'status':'mixed','targetSeconds':duration,'actualSeconds':measured,'voiceLeadSeconds':lead,'voiceGain':voice_gain,
            'musicDucking':bool(music_bus and duck),'cues':details,'unusedAssets':sorted(set(assets)-used),'output':out.name}
    out.with_name('sound-mix.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8');print(json.dumps(report))

if __name__=='__main__':main()
