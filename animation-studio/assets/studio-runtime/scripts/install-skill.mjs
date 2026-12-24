import {cpSync,mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {homedir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const source=path.join(root,'.agents','skills','animation-studio');
const home=homedir();
const targets={codex:path.join(process.env.CODEX_HOME||path.join(home,'.codex'),'skills'),agents:path.join(home,'.agents','skills'),claude:path.join(home,'.claude','skills')};
const choice=process.argv[2]||'all';
if(choice!=='all'&&!targets[choice])throw new Error('Usage: node scripts/install-skill.mjs [all|codex|agents|claude]');
if(!existsSync(path.join(source,'SKILL.md')))throw new Error('Canonical skill not found. Run from the complete checkout.');
for(const [agent,directory] of Object.entries(targets)){
  if(choice!=='all'&&choice!==agent)continue;
  const target=path.join(directory,'animation-studio');
  mkdirSync(target,{recursive:true});
  cpSync(source,target,{recursive:true,force:true});
  writeFileSync(path.join(target,'studio-root.txt'),root+'\n','utf8');
  console.log(`${agent}: ${target}`);
}
