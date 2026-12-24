import {cpSync,existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {homedir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

const source=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const openViewer=process.argv.includes('--open-viewer');
const destination=path.resolve(process.env.ANIMATION_STUDIO_HOME||path.join(homedir(),'Documents','Animation Studio'));
const packageInfo=JSON.parse(readFileSync(path.join(source,'package.json'),'utf8'));
const entries=['.agents','.claude','docs','scripts','src','AGENTS.md','CLAUDE.md','README.md','index.html','package.json','package-lock.json','Start Animation Studio.cmd','Repair Animation Studio.cmd','Install Animation Studio.cmd','START HERE.txt'];
const bundledProjects=['demo','direction-demo','story-demo','styles'];
function runNode(script,options=[]){const r=spawnSync(process.execPath,[path.join(destination,script),...options],{cwd:destination,stdio:'inherit',windowsHide:true});if(r.status!==0)throw new Error(`${script} did not finish successfully.`);}
function copyEntry(relative){const from=path.resolve(source,relative),to=path.resolve(destination,relative);if(existsSync(from))cpSync(from,to,{recursive:true,force:true});}
function desktopShortcut(){
  if(process.platform!=='win32')return;
  const script='$s=New-Object -ComObject WScript.Shell; $desktop=$s.SpecialFolders.Item("Desktop"); $link=$s.CreateShortcut((Join-Path $desktop "Animation Studio.lnk")); $link.TargetPath=(Join-Path $env:ART_STUDIO_INSTALL "Start Animation Studio.cmd"); $link.WorkingDirectory=$env:ART_STUDIO_INSTALL; $link.Description="Open the local Cartoon Animation Studio"; $link.Save(); Write-Output (Join-Path $desktop "Animation Studio.lnk")';
  const result=spawnSync('powershell.exe',['-NoProfile','-Command',script],{env:{...process.env,ART_STUDIO_INSTALL:destination},stdio:'inherit',windowsHide:true});
  if(result.status!==0)console.log('Desktop shortcut could not be created. Use Start Animation Studio.cmd in the installed folder.');
}
try{
  mkdirSync(destination,{recursive:true});
  if(source!==destination){
    if(destination.startsWith(source+path.sep)||source.startsWith(destination+path.sep))throw new Error('Choose an installation folder separate from the extracted installer.');
    console.log(`Installing Animation Studio ${packageInfo.version} to ${destination}`);
    for(const entry of entries)copyEntry(entry);
    for(const project of bundledProjects)copyEntry(path.join('projects',project));
    // Bundled runtime libraries avoid a network download on this Windows PC.
    if(existsSync(path.join(source,'node_modules')))copyEntry('node_modules');
  }
  runNode('scripts/install-skill.mjs',['all']);
  desktopShortcut();
  writeFileSync(path.join(destination,'INSTALLATION.txt'),`Animation Studio ${packageInfo.version}\nInstalled folder: ${destination}\nStart: Double-click Start Animation Studio.cmd or the Animation Studio desktop shortcut.\nCustom projects: projects/\nGenerated videos: output/\nThe local skill is installed for Codex, shared Agent Skills, and Claude.\n`, 'utf8');
  runNode('scripts/start-local.mjs',['--repair',...(openViewer?[]:['--check-only'])]);
  console.log(`Installation successful: ${destination}`);
}catch(error){console.error(`Installation could not finish: ${error.message}`);process.exitCode=1;}
