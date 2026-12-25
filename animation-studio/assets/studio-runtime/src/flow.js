import {template,stamp,wordsFor,narration} from './content-core.js';

export function planFlow(duration,pattern='standard',custom=''){
  const base=template(duration);
  if(pattern==='standard')return base;
  let phases;
  if(pattern==='custom'){
    // Either one named beat per line or a chronological list of timecodes.
    const raw=custom.split(/\n|→|->|\|/).map(x=>x.trim()).filter(Boolean);
    if(!raw.length)throw Error('Add a section name or choose the standard v34 flow.');
    phases=raw.map(row=>{
      const match=row.match(/^(?:(\d{1,2}):([0-5]\d)|(\d+)\s*s)\s+(.+)$/i);
      return match?[match[4],Number(match[3]||Number(match[1])*60+Number(match[2]))]:[row,null];
    });
  }else if(pattern==='twist')phases=['Cold open','Flashback','Clues','Reveal','Last question'].map(x=>[x,null]);
  else if(pattern==='lesson')phases=['Question','Context','Example','Explanation','Takeaway'].map(x=>[x,null]);
  else if(pattern==='family')phases=['Hook','Character','Conflict','Turning point','Resolution'].map(x=>[x,null]);
  else return base;
  if(phases.length>Math.min(duration,100))throw Error('Allow one second per section, up to 100 sections.');
  if(phases.some(([,start])=>start!==null)){
    if(phases[0][1]!==0||phases.some(([,t],i)=>t===null||t>=duration||i>0&&t<=phases[i-1][1])){
      throw Error('Start at 00:00. Use increasing times before the last second, or enter names only.');
    }
  }else{
    const hook=Math.min(duration-phases.length+1,duration>=105?3:2);
    for(const [i,phase] of phases.entries()){
      phase[1]=i?hook+Math.round((duration-hook)*(i-1)/(phases.length-1)):0;
    }
  }
  const lines=[];
  for(const [i,[label,start]] of phases.entries()){
    const end=phases[i+1]?.[1]??duration;
    // A segment must fit into one animation cut, even for a single long section.
    for(let t=start;t<end;t+=300)lines.push({label:label.slice(0,120),start:t,end:Math.min(t+300,end),text:''});
  }
  return lines;
}

export function fitDraft(raw,lines){
  const text=raw.trim();
  if(!text)return lines;
  const paragraphs=text.split(/\r?\n+/).map(p=>p.trim()).filter(Boolean);
  const words=text.split(/\s+/);
  const total=lines.at(-1).end;
  let first=0;
  for(const [i,line] of lines.entries()){
    const end=Math.round(words.length*line.end/total);
    line.text=paragraphs.length===lines.length?paragraphs[i]:words.slice(first,end).join(' ');
    first=end;
  }
  const used=lines.filter(c=>c.text);
  for(const [i,item] of used.entries())item.start=i===0?0:used[i-1].end;
  used.at(-1).end=total;
  return used;
}

export function writingBrief(settings,episode){
  const [low,high]=wordsFor(settings.duration);
  const lines=planFlow(settings.duration,settings.flow,settings.order);
  const brief=[
    'Use AI Content Studio v34. Write only the spoken narration for this brief.',
    'Topic: '+settings.topic,'Category: '+settings.categoryName,
    'Language: '+settings.language,'Platform: '+settings.platform,'Style: '+settings.style,
    'Duration: '+stamp(settings.duration)+' • '+low+'–'+high+' words',
    settings.format===3?'Episode '+((episode.number||0)+1)+' of '+settings.count:'',
    settings.fiction?'Original fictional story.':'Use verified facts. Flag claims that still need checking.',
    settings.direction?'My story flow: '+settings.direction:'',
    settings.references?'Reference notes: '+settings.references:'',
    ...lines.map(c=>stamp(c.start)+'–'+stamp(c.end)+'  '+c.label),
    'Keep the spoken lines free of timecodes, production notes, tags and camera instructions.',
    narration(episode)?'My draft:\n'+narration(episode):''
  ];
  return brief.filter(Boolean).join('\n');
}
