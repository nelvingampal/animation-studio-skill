// Nearest-example classifier for short, code-switched phrases. A weak match means silence.
const samples={
  knock:['Door knock','tok tok|tuktok|knock|kumakatok|kumakatok sa pinto|kumatok|kinatok|katok|kumotok|nanuktok|knocking|knocked|nanuktok sa pultahan'],
  steps:['Footsteps','footsteps|footstep|walked|walks|running|walking|naglakad|hakbang|yapak|tumakbo|takbo|naglakaw|nagdagan|nagmadali'],
  paper:['Paper rustle','sulat|binuklat|binaligtad ang pahina|inabot ang sobre|binasa ang sulat|envelope|paper|papel|liham|nagbukas ng kuwaderno|unfolded the letter|gibuklad|sulat sa papel'],
  phone:['Phone vibration','nag-vibrate|vibrate|phone buzzes|buzzed|notification|umilaw ang cellphone|tumunog ang phone|nagtext|nag-text|text message|nag-ring|ringtone|nitingog ang cellphone|tumunog ang telepono'],
  whoosh:['Air swoosh','whoosh|swoosh|biglang lumipad|lumipad|sumugod|humarurot|rushed past|flew|kusog nga hangin|dumaan ang hangin|quick cut'],
  door:['Door closing','sinara|isinara|pagsara|bumagsak ang pinto|bumukas ang pinto|binuksan ang pinto|door shut|door closed|slammed|sinarado|gisira|giablihan ang pultahan'],
  applause:['Applause','nagpalakpakan|pumalakpak|palakpakan|applause|applauded|cheered|clapping|nagpalakpak|graduation|graduate|nagtapos|nalipay ug namakpak|pakpak'],
  splash:['Water splash','tumalsik|tilamsik|splash|splashed|natapon|nahulog sa tubig|lumusong|tubig|naligo|swimming|nitilamsik|lublob'],
  thud:['Impact','bumagsak|kalabog|nabagsak|lagapak|bigat|thump|thud|dropped|fell down|napatid|natumba|natagak|nahulog|bumangga'],
  rain:['Rain on roof','umuulan|ulan|umulan|ambon|umuambon|rain|rained|raining|downpour|storm|bagyo|nag-ulan|nagsugod ang ulan|ulan sa bubong'],
  bark:['Dog bark','tumahol|tahol|tumatahol|bark|barked|dog barks|salakay ng aso|nagtahol|mitaghoy ang iro'],
  shutter:['Camera shutter','shutter|picture|photograph|nagpicture|nag-selfie|selfie|kuha ng litrato|kinunan|pitik ng kamera|photo|snapped a picture|litrato']
};
export const library=Object.fromEntries(Object.entries(samples).map(([id,[name]])=>[id,name]));
function tokens(text){
  return text.toLowerCase().normalize('NFC').match(/[\p{L}\d-]+/gu)||[];
}
const common=new Set(tokens('ang mga na si ng sa ng ang ito ni isang ako iyong ang kay isa tayo naman the it an of a in on his her as at he she to and is i for you nga ug'));
const documents=[];
const frequency=new Map();
for(const [id,[,texts]] of Object.entries(samples)){
  for(const phrase of texts.split('|')){
    const words=new Set(tokens(phrase).filter(w=>!common.has(w)));
    documents.push({id,words});
    for(const word of words)frequency.set(word,(frequency.get(word)||0)+1);
  }
}
const weight=w=>Math.log((documents.length+1)/(1+(frequency.get(w)||0)));
for(const item of documents)item.length=Math.hypot(...[...item.words].map(weight));

export function scoreEffects(lines,duration){
  const proposals=[];
  for(const line of lines){
    const words=tokens(line.text);
    const scores=new Map();
    for(const sample of documents){
      const matched=[...sample.words].filter(w=>words.includes(w));
      if(!matched.length)continue;
      const word=matched.sort((a,b)=>words.indexOf(a)-words.indexOf(b))[0];
      const index=words.indexOf(word);
      if(words.slice(Math.max(0,index-3),index).some(w=>['walang','wala','hindi','di','never','no','not','without','ayaw','dili','huwag'].includes(w)))continue;
      const score=matched.reduce((sum,w)=>sum+weight(w)**2,0)/(sample.length*Math.hypot(...words.filter(w=>!common.has(w)).map(weight)));
      if(!Number.isFinite(score)||score<.15||scores.get(sample.id)?.score>=score)continue;
      const at=line.start+(line.end-line.start)*index/words.length;
      scores.set(sample.id,{effect:sample.id,score,word,start:Math.min(at,duration-.09),line:line.text});
    }
    proposals.push(...scores.values());
  }
  const directions=lines.filter(line=>line.action||line.scene?.action)
    .map(line=>({text:line.action||line.scene.action,start:line.start,end:line.end}));
  if(directions.length)proposals.push(...scoreEffects(directions,duration).map(cue=>({...cue,score:1})));
  const events=[];
  for(const event of proposals.sort((a,b)=>b.score-a.score)){
    if(events.length>=Math.min(48,Math.ceil(duration/2)))break;
    if(event.start<0||events.some(other=>Math.abs(event.start-other.start)<(event.effect===other.effect?5:1.05)))continue;
    events.push(event);
  }
  return events.sort((a,b)=>a.start-b.start).map(({effect,start,word,line})=>({effect,start:+start.toFixed(3),word,line}));
}
