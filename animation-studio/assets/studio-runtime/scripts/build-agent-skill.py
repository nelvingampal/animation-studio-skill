"""Build a standard Agent Skill ZIP with the runnable portable animation studio as a skill asset."""
from argparse import ArgumentParser
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
import json

root=Path(__file__).resolve().parent.parent
skill=root/'.agents/skills/animation-studio'
parser=ArgumentParser();parser.add_argument('--out',required=True);parser.add_argument('--without-node-modules',action='store_true')
args=parser.parse_args();out=Path(args.out).resolve();out.parent.mkdir(parents=True,exist_ok=True)
entries=['.agents','.claude','docs','scripts','src','projects/demo','projects/direction-demo','projects/story-demo','projects/styles','AGENTS.md','CLAUDE.md','README.md','RESEARCH.md','index.html','package.json','package-lock.json','Start Animation Studio.cmd','Repair Animation Studio.cmd','Install Animation Studio.cmd','START HERE.txt']
if not args.without_node_modules:
    if not (root/'node_modules/playwright/package.json').is_file():raise SystemExit('Run npm ci before bundling the runtime libraries.')
    entries.append('node_modules')
seen=set()
def add_tree(archive,source,base,prefix):
    if not source.exists():raise SystemExit(f'Missing package resource: {source}')
    for f in source.rglob('*') if source.is_dir() else [source]:
        if not f.is_file() or f.is_symlink() or '__pycache__' in f.parts:continue
        relative=f.relative_to(base).as_posix();name=prefix+relative
        if name in seen or relative.endswith('studio-root.txt'):continue
        seen.add(name);archive.write(f,name)
with ZipFile(out,'w',compression=ZIP_DEFLATED,compresslevel=6) as archive:
    add_tree(archive,skill,skill,'animation-studio/')
    for entry in entries:add_tree(archive,root/entry,root,'animation-studio/assets/studio-runtime/')
print(f'Portable Agent Skill: {out} ({out.stat().st_size/1024/1024:.1f} MiB, {len(seen)} files)')
