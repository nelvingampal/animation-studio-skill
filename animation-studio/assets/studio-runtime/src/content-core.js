const regular=[['Hook',0],['Setup / tension',2],['Payoff',10],['Loop + share',25]];
export const voices=['Taglish','Filipino / Tagalog','English','Bisaya / Cebuano'];
export const styles=['Cinematic Documentary','Suspenseful Mystery','Professional Educational Explainer','Investigative Documentary','Dramatic Historical Story','Science Explained Simply','Dark & Atmospheric Storytelling','Fast-Paced Viral Story','Emotional Human-Interest Story','Relatable & Hugot Comedy','Storytime / POV','Calm Informative Narration','News-Style Explanation','Let the AI Choose the Best Style'];
export const lengths=[15,30,60,180,300,600,900];
export const formats=['Standard','One story · 2:30','One story · 3:00','Episodic series'];
export const stamp=n=>Math.floor(n/60).toString().padStart(2,'0')+':'+String(Math.floor(n%60)).padStart(2,'0');
export const count=text=>text.trim().split(/\s+/u).filter(Boolean).length;
export const narration=episode=>episode.lines.map(line=>line.text.trim()).filter(Boolean).join('\n');
export const wordsFor=seconds=>[Math.ceil(seconds*2),Math.floor(seconds*(seconds===15?2.67:2.5))];

export function parseQuick(text){
  const brief={topic:text.trim()},rest=[];
  const chunks=text.split('|').map(x=>x.trim()).filter(Boolean);
  for(const val of chunks){
    const clock=val.match(/^(\d{1,2}):([0-5]\d)$/);
    if(clock){brief.duration=+clock[1]*60+Number(clock[2]);continue;}
    const duration=val.match(/^(\d+)(?:\s*)(s|sec|seconds?|segundo|m|min|minutes?|minuto)$/i);
    const language=voices.find(l=>l.toLowerCase().split(' / ').includes(val.toLowerCase()));
    const style=styles.find(s=>s.toLowerCase()===val.toLowerCase());
    if(duration)brief.duration=Number(duration[1])*(duration[2][0].toLowerCase()==='m'?60:1);
    else if(language)brief.language=language;
    else if(style)brief.style=style;
    else rest.push(val);
  }
  if(rest.length>1)brief.category=rest.shift();
  brief.topic=rest.join(' | ');
  return brief;
}

export function template(seconds){
  if(!Number.isInteger(seconds)||seconds<5||seconds>1800)throw Error('Choose a length from 5 seconds to 30 minutes.');
  let beats;
  if(seconds===15)beats=[['Hook',0],['Payoff',2],['Loop + share',12]];
  else if(seconds===30)beats=regular;
  else if(seconds===60)beats=[['Hook',0],['Setup / tension',2],['Build',12],['Payoff',40],['Loop + share',55]];
  else if(seconds<=9)beats=[['Hook',0],['Payoff',2]];
  else if(seconds<105){
    beats=[['Hook',0],['Setup / tension',2],['Payoff',Math.max(4,Math.round(seconds*.4))],['Ending',seconds-Math.max(2,Math.round(seconds*.13))]];
  }else{
    beats=[['Hook',0],['Introduction',3],['Main story',15]];
    const last=seconds-20;
    for(let t=30;t<last-7;t+=28)beats.push([t===30?'Context':'Story beat '+(beats.length-2),t]);
    beats.push(['Conclusion',last]);
  }
  return beats.map(([label,start],i)=>({label,start,end:beats[i+1]?.[1]??seconds,text:''}));
}

export function chapterize(episode){
  const groups=[];
  for(const [index,cue] of episode.lines.entries()){
    const previous=groups.at(-1);
    if(!previous||cue.end-previous.origin>300)groups.push({origin:cue.start,lines:[]});
    const {origin,lines}=groups.at(-1);
    lines.push({start:cue.start-origin,end:cue.end-origin,text:cue.text.trim(),scene:episode.scenes?.[index]});
  }
  return groups;
}

export function sampleDraft(){
  const parts=template(30);
  const narration=[
    'Bakit may tatlong katok?',
    'Gabi-gabi, pag-uwi ko, tatlong beses kumakatok si Papa sa pinto. Kahit may susi naman siya.',
    'Nang magtrabaho siya sa malayo, biglang tumahimik ang bahay. Kagabi, nag-vibrate ang phone ko. May ipinadala siyang video. Kumatok siya sa mesa, tapos ngumiti. Sa likod niya, nakasabit ang drawing ko ng bahay namin.',
    'Kaya kumatok din ako. Ipadala mo ito sa nami-miss mo.'
  ];
  for(const [i,cue] of parts.entries())cue.text=narration[i];
  return {title:'Tatlong katok',topic:'Ang tatlong katok ni Papa',requested:30,duration:30,language:'Taglish',style:styles[8],platform:'Reels',
    format:0,category:'144',fiction:true,identity:{},source:'Example • original fiction',episode:0,
    episodes:[{title:'Tatlong katok',lines:parts,caption:'May tunog bang nagpapaalala sa iyo ng bahay?',
      question:'Ano ang tawag sa iyo ng tatay mo?',disclosure:'Orihinal na kathang-isip. Halimbawang script na isinulat sa tulong ng AI.',
      hashtags:['#PinoyReels','#MaiklingKuwento','#PamilyangPinoy','#OFWStories','#TatlongKatok'],sources:[]}],
    outline:[],refs:[],factual:false,revision:0};
}
