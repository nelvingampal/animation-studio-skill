export const colors=['#3d507f','#70503e','#315e51','#604268'];
const prefix='aiStudio.project.';
export const scene=(name='New scene',seconds=6,text='',visual='')=>({id:crypto.randomUUID(),name,seconds,text,visual,scale:100,x:0,rotate:0,opacity:100});
export function create(title,scenes=[scene('Hook',8),scene('Problem',8),scene('Explanation',6),scene('Closing',5)],color=0){
  const p={id:crypto.randomUUID(),title,scenes,color,stage:0,updated:Date.now(),voice:'Charon',language:'Filipino',style:'Warm, conversational storytelling with natural pauses',format:'16:9',versions:[]};
  const custom=localStorage.getItem('aiStudio.myVoice');if(custom)p.customVoice=custom;
  save(p);return p;
}
export function save(p){p.updated=Date.now();localStorage.setItem(prefix+p.id,JSON.stringify(p));}
export function projects(){return Object.keys(localStorage).filter(k=>k.startsWith(prefix)).map(k=>JSON.parse(localStorage.getItem(k))).sort((a,b)=>b.updated-a.updated||a.color-b.color);}
export function bootstrap(){
  if(projects().length||localStorage.getItem('aiStudio.initialized'))return;
  create('Sample Project C',[scene('Opening',6,'Sumilip ang araw sa likod ng bundok.','Wide shot of a mountain village at sunrise.')],2);
  create('Sample Project B',[scene('Opening',6,'','')],1);
  create('My AI Video 01',[scene('Hook',8,'Magandang tanong na pupukaw ng interes.','Busy market at sunrise, slow dolly-in.'),scene('Problem',8,'Ipakilala ang sitwasyon o problema.','Close-up of a vendor arranging goods.'),scene('Explanation',6,'Ipaliwanag ang pangunahing ideya.','Simple animated diagram, clean background.'),scene('Closing',5,'Buod at tawag sa pagkilos.','Wide shot of the market, golden light.')]);
  localStorage.setItem('aiStudio.initialized','1');
}
const db=new Promise((resolve,reject)=>{const r=indexedDB.open('aiStudio.media',1);r.onupgradeneeded=()=>r.result.createObjectStore('tracks');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
export async function media(id,kind,blob){
  const database=await db;
  return new Promise((resolve,reject)=>{const tx=database.transaction('tracks',blob===undefined?'readonly':'readwrite'),store=tx.objectStore('tracks'),key=id+'/'+kind;
    const req=blob===undefined?store.get(key):blob===null?store.delete(key):store.put(blob,key);
    tx.oncomplete=()=>resolve(req.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('Media storage interrupted.'));
  });
}
export const duration=p=>p.scenes.reduce((t,s)=>t+s.seconds,0);
export const stamp=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const opts=(list,value)=>list.map(item=>{const [v,label]=Array.isArray(item)?item:[item,item];return '<option value="'+esc(v)+'" '+(value===v?'selected':'')+'>'+esc(label)+'</option>';}).join('');
export async function api(route,body){const res=await fetch('/api/'+route,body?{method:'POST',headers:{'Content-Type':'application/json','x-animation-studio':'local'},body:JSON.stringify(body)}:{});if(!res.ok){const data=await res.json();const error=Error(data.error||'Request failed.');error.httpStatus=res.status;error.retrySeconds=Number(data.retrySeconds)||0;throw error;}return res;}
