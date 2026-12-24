"""Create a local installable Windows ZIP from the studio, with bundled JavaScript dependencies."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json
import argparse

root=Path(__file__).resolve().parent.parent
parser=argparse.ArgumentParser()
parser.add_argument('--out',required=True)
parser.add_argument('--without-node-modules',action='store_true')
args=parser.parse_args()
version=json.loads((root/'package.json').read_text(encoding='utf-8'))['version']
out=Path(args.out).resolve();out.parent.mkdir(parents=True,exist_ok=True)
entries=['.agents','.claude','docs','scripts','src','projects/demo','projects/direction-demo','projects/story-demo','projects/styles','AGENTS.md','CLAUDE.md','README.md','index.html','package.json','package-lock.json','Start Animation Studio.cmd','Repair Animation Studio.cmd','Install Animation Studio.cmd','START HERE.txt']
if not args.without_node_modules:
    if not (root/'node_modules/playwright/package.json').is_file(): raise SystemExit('Run npm ci before bundling runtime libraries.')
    entries.append('node_modules')
written=set()
with ZipFile(out,'w',compression=ZIP_DEFLATED,compresslevel=6) as archive:
    for entry in entries:
        p=root/entry
        if not p.exists(): raise SystemExit(f'Missing release file: {entry}')
        files=p.rglob('*') if p.is_dir() else [p]
        for f in files:
            if not f.is_file() or f.is_symlink() or '__pycache__' in f.parts:continue
            relative=f.relative_to(root).as_posix()
            if relative in written:continue
            written.add(relative)
            archive.write(f, f'Animation Studio Installer/{relative}')
print(f'Created {out} ({out.stat().st_size/1024/1024:.1f} MiB), {len(written)} files, version {version}')
