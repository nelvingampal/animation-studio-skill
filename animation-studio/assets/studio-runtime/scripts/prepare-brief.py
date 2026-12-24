"""Prepare a script + narration job for the animation agent; preserve the exact inputs."""
from argparse import ArgumentParser
from pathlib import Path
import difflib
import hashlib
import json
import math
import re
import shutil
import subprocess
import unicodedata

ROOT = Path(__file__).resolve().parent.parent
SLUG = re.compile(r'^[a-z0-9][a-z0-9-]{1,63}$')


def digest(path):
    h = hashlib.sha256()
    with Path(path).open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()


def audio_duration(path):
    result = subprocess.run(['ffprobe', '-v', 'error', '-show_streams', '-show_format',
                             '-of', 'json', str(path)], capture_output=True, text=True, check=True)
    meta = json.loads(result.stdout)
    if not any(stream['codec_type'] == 'audio' for stream in meta['streams']):
        raise ValueError('The supplied file does not contain audio.')
    duration = float(meta['format']['duration'])
    if not math.isfinite(duration) or duration <= 0:
        raise ValueError('Cannot measure the supplied audio duration.')
    return duration


def local_transcript(audio, language, model_name, hint):
    from faster_whisper import WhisperModel
    # Reuse installed models only. This tool neither uploads narration nor downloads a model.
    model = WhisperModel(model_name, device='cpu', compute_type='int8', local_files_only=True, cpu_threads=4)
    segments, info = model.transcribe(str(audio), language=None if language == 'auto' else language,
                                      word_timestamps=True, beam_size=3, vad_filter=True,
                                      initial_prompt=hint[:240] if hint else None)
    return [{'start': float(s.start), 'end': float(s.end), 'text': s.text,
             'words': [{'word': w.word, 'start': float(w.start), 'end': float(w.end),
                        'probability': float(w.probability)} for w in (s.words or [])]}
            for s in segments], info.language


def norm(text):
    return re.sub(r'[^\w]+', '', unicodedata.normalize('NFKC', text).casefold())


def align_tokens(tokens, transcript, duration):
    # Match the original script tokens to ASR words, then interpolate missing intervals.
    words = []
    for segment in transcript:
        for word in segment.get('words', []):
            if word.get('start') is None or word.get('end') is None or not norm(word.get('word', '')):
                continue
            start = max(0.0, min(duration, float(word['start'])))
            end = max(start, min(duration, float(word['end'])))
            words.append((word['word'], start, end))
    script_terms = [norm(t) for t in tokens]
    spoken_terms = [norm(w[0]) for w in words]
    matches = difflib.SequenceMatcher(a=script_terms,b=spoken_terms,autojunk=False).get_matching_blocks()
    anchors = {}
    for block in matches:
        for k in range(block.size):
            index = block.a + k
            if script_terms[index]:
                anchors[index] = words[block.b + k][1:]
    intervals = [None] * len(tokens)
    cursor = 0.0
    for i in range(len(tokens)):
        if i in anchors:
            start,end = anchors[i]
            intervals[i] = (max(cursor,start),max(cursor,start,end))
            cursor = intervals[i][1]
        else:
            j = i
            while j < len(tokens) and j not in anchors: j += 1
            # Fill each missing word between measured anchors; leading/trailing gaps are bounded by audio.
            upper = max(cursor, anchors[j][0] if j < len(tokens) else duration)
            width = (upper - cursor) / (j-i)
            # Only the first word of this run is assigned here; following iterations continue from cursor.
            intervals[i] = (cursor,cursor+width)
            cursor += width
    coverage = len(anchors)/max(1,sum(bool(t) for t in script_terms))
    return intervals,coverage,len(anchors),len(words)


def phrase_groups(tokens):
    ranges=[];start=0
    for i,token in enumerate(tokens):
        phrase=' '.join(tokens[start:i+1]); count=i-start+1
        if count>=9 or len(phrase)>=60 or (count>=2 and re.search(r'[.!?;:]$',token)) or (count>=5 and token.endswith(',')) or i==len(tokens)-1:
            ranges.append((start,i+1));start=i+1
    return ranges


def make_cues(tokens, intervals, duration):
    cues=[]
    for start,end in phrase_groups(tokens):
        text=' '.join(tokens[start:end]);begin=min(duration,round(intervals[start][0],3));finish=min(duration,round(min(duration,intervals[end-1][1]),3))
        begin=max(begin,cues[-1]['end'] if cues else 0)
        if finish<=begin:
            if cues: cues[-1]['text']+=' '+text
            else: cues.append({'start':0,'end':duration,'text':text})
        else: cues.append({'start':begin,'end':finish,'text':text})
    # Preserve every word. Merge abnormally short phrases when the result stays legible.
    i=0
    while i < len(cues)-1:
        c,n=cues[i:i+2]
        if c['end']-c['start']<.65 and len(c['text'])+len(n['text'])+1<=84:
            cues[i:i+2]=[{'start':c['start'],'end':n['end'],'text':c['text']+' '+n['text']}]
        else: i+=1
    if len(cues)>1 and cues[-1]['end']-cues[-1]['start']<.65 and len(cues[-1]['text'])+len(cues[-2]['text'])+1<=84:
        a,b=cues[-2:];cues[-2:]=[{'start':a['start'],'end':b['end'],'text':a['text']+' '+b['text']}]
    assert ' '.join(c['text'] for c in cues).split()==tokens, 'Caption source words were lost.'
    return cues


def main():
    p=ArgumentParser(description=__doc__)
    p.add_argument('--script',required=True);p.add_argument('--audio',required=True);p.add_argument('--slug')
    p.add_argument('--inspect',action='store_true',help='Measure inputs and present a duration menu without writing a project.')
    p.add_argument('--music',action='append',default=[]);p.add_argument('--sfx',action='append',default=[])
    p.add_argument('--duration',type=float);p.add_argument('--lead',type=float,default=0);p.add_argument('--tail',type=float,default=0)
    p.add_argument('--brief',help='Optional user-selected production choices in a JSON file.')
    p.add_argument('--fps',type=int,default=24);p.add_argument('--style',default='illustrated-25d');p.add_argument('--language',default='auto')
    p.add_argument('--model',default='base');p.add_argument('--transcript');p.add_argument('--skip-asr',action='store_true')
    args=p.parse_args()
    if not args.inspect and (not args.slug or not SLUG.fullmatch(args.slug)):p.error('Slug must be 2–64 lowercase letters, digits or hyphens.')
    if not 1<=args.fps<=60:p.error('FPS must be 1–60.')
    script=Path(args.script).resolve(strict=True);audio=Path(args.audio).resolve(strict=True)
    text=script.read_text(encoding='utf-8-sig').strip();tokens=text.split()
    if not tokens:p.error('The script is empty.')
    duration=audio_duration(audio)
    assets=[]
    for kind,files in [('music',args.music),('sfx',args.sfx)]:
        for i,filename in enumerate(files,1):
            source=Path(filename).resolve(strict=True);assets.append({'id':f'{kind}-{i:02d}','kind':kind,'originalName':source.name,'duration':audio_duration(source),'source':source})
    if args.inspect:
        native=math.ceil(duration*args.fps)/args.fps
        print(json.dumps({'narrationSeconds':duration,'fps':args.fps,'durationOptions':[{'id':'match','seconds':native},{'id':'breathing-room','seconds':math.ceil((duration+2)*args.fps)/args.fps},{'id':'intro-outro','seconds':math.ceil((duration+5)*args.fps)/args.fps}], 'shorterRequiresEditedNarration':True,'audioAssets':[{k:v for k,v in a.items() if k!='source'} for a in assets]},ensure_ascii=False,indent=2));return
    for name,value in [('lead',args.lead),('tail',args.tail)]:
        if not math.isfinite(value) or value<0:p.error(f'{name} must be nonnegative and finite.')
    minimum=duration+args.lead+args.tail
    desired=args.duration if args.duration is not None else minimum
    if not math.isfinite(desired) or desired+1e-7<minimum:p.error('Target duration is shorter than the preserved narration plus requested intro/outro. Use edited narration or a longer target.')
    frames=math.ceil(desired*args.fps-1e-9);quantized=frames/args.fps
    if not frames:p.error('Audio is too short for the selected FPS.')
    brief=json.loads(Path(args.brief).read_text(encoding='utf-8-sig')) if args.brief else {}
    if not isinstance(brief,dict):raise ValueError('Production brief must be a JSON object.')
    if 'style' in brief and brief['style']!=args.style:p.error('The selected style in the brief must match --style.')
    if 'targetSeconds' in brief and abs(float(brief['targetSeconds'])-desired)>.05:p.error('Selected duration in the brief must match --duration.')
    delivery=brief.get('delivery',{})
    if not isinstance(delivery,dict):p.error('Delivery must be an object.')
    if 'fps' in delivery and delivery['fps']!=args.fps:p.error('The brief delivery FPS must match --fps.')
    for key,limit in [('width',2160),('height',3840)]:
        if key in delivery and (not isinstance(delivery[key],int) or not 120<=delivery[key]<=limit or delivery[key]%2):p.error('Delivery dimensions must be supported even integers.')
    project=(ROOT/'projects'/args.slug).resolve();projects=(ROOT/'projects').resolve()
    if projects not in project.parents:raise ValueError('Project must be inside the studio.')
    if project.exists():raise FileExistsError(f'Project already exists: {project}. Use a new slug to preserve it.')
    project.mkdir(parents=True);intake=project/'intake';intake.mkdir()
    saved_script=intake/'script.txt';saved_audio=intake/('narration'+(audio.suffix.lower() or '.audio'))
    shutil.copyfile(script,saved_script);shutil.copyfile(audio,saved_audio)
    audio_assets=[]
    for asset in assets:
        source=asset.pop('source');extension=source.suffix.lower() or '.audio';filename=asset['id']+extension;saved=intake/filename;shutil.copyfile(source,saved)
        audio_assets.append({**asset,'path':f'intake/{filename}','sha256':digest(saved)})
    transcript=[];method='estimated';language=args.language;issues=[]
    if args.transcript:
        transcript=json.loads(Path(args.transcript).read_text(encoding='utf-8-sig'))
        if isinstance(transcript,dict):transcript=transcript.get('segments',[])
        method='supplied-timestamps'
    elif not args.skip_asr:
        try:
            transcript,language=local_transcript(saved_audio,args.language,args.model,text);method='local-asr'
        except Exception as error:
            issues.append(f'Local ASR could not run: {error.__class__.__name__}. Timing is provisional; inspect the actual audio or use a supplied transcript.')
    else:issues.append('ASR skipped. Timing is provisional.')
    (intake/'transcription.json').write_text(json.dumps(transcript,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    intervals,coverage,matched,spoken=align_tokens(tokens,transcript,duration)
    intervals=[(a+args.lead,b+args.lead) for a,b in intervals]
    if matched==0:method='estimated'
    if coverage<.80:issues.append('Script/audio word match below 80%; manually review alignment before export.')
    cues=make_cues(tokens,intervals,quantized)
    if any(c['end']-c['start']<.65 for c in cues):issues.append('Some short captions require timing or phrase grouping review.')
    if quantized>300:issues.append('Narration exceeds the single-scene limit; split into contiguous production sections.')
    timing={'method':method,'coverage':round(coverage,3),'matchedScriptWords':matched,'recognizedWords':spoken,
            'reviewRequired':bool(issues) or method=='estimated','reviewNotes':issues,'subtitles':cues}
    (intake/'timing.json').write_text(json.dumps(timing,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    meta={'slug':args.slug,'style':args.style,'fps':args.fps,'duration':quantized,'measuredAudioDuration':duration,'frames':frames,
          'audioMode':'voiceover','language':language,'leadSeconds':args.lead,'tailSeconds':max(0,quantized-duration-args.lead),'requestedDuration':desired,'audioAssets':audio_assets,
          'script':'intake/script.txt','narration':f'intake/{saved_audio.name}',
          'scriptSha256':digest(saved_script),'audioSha256':digest(saved_audio),'timing':'intake/timing.json','sourceMethod':method}
    (project/'intake.json').write_text(json.dumps(meta,indent=2)+'\n',encoding='utf-8')
    brief.update({'style':args.style,'narrationSeconds':duration,'targetSeconds':quantized,'fps':args.fps,'leadSeconds':args.lead,'tailSeconds':meta['tailSeconds'],'audioAssets':[{'id':a['id'],'kind':a['kind'],'name':a['originalName']} for a in audio_assets]})
    (project/'production-brief.json').write_text(json.dumps(brief,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps({'project':project.relative_to(ROOT).as_posix(),'duration':quantized,'frames':frames,'timing':method,
                      'alignmentCoverage':timing['coverage'],'subtitleCues':len(cues),'audioAssets':len(audio_assets),'lead':args.lead,'tail':meta['tailSeconds'],'reviewNotes':issues},ensure_ascii=False))

if __name__=='__main__': main()
