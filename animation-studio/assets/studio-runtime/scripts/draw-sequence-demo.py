"""Generate original, registered demonstration drawings; replace with authored PNG sequences for production."""
from pathlib import Path
from PIL import Image,ImageDraw
import math,json

ROOT=Path(__file__).resolve().parent.parent
OUT=ROOT/'projects/styles/frame-sequence-2d'
ART=OUT/'frames'
ART.mkdir(parents=True,exist_ok=True)
S=2
INK='#303540'

def paint(character, action, frame):
    im=Image.new('RGBA',(310*S,480*S))
    d=ImageDraw.Draw(im)
    def path(points,fill,width): d.line([(round(x*S),round(y*S)) for x,y in points],fill=fill,width=round(width*S),joint='curve')
    def ell(bound,fill,outline=INK,width=3):d.ellipse(tuple(round(x*S) for x in bound),fill=fill,outline=outline,width=width*S)
    def rect(bound,r,fill,outline=INK,width=3):d.rounded_rectangle(tuple(round(x*S) for x in bound),radius=r*S,fill=fill,outline=outline,width=width*S)
    skin,hair,shirt,pants=character
    phase=frame/6*math.tau
    bob=math.sin(phase)*2
    y=18+bob
    # Separate redrawn legs, hands, body and facial expressions on registered frames.
    stride=math.sin(phase)*20 if action=='walk' else 0
    for side in [-1,1]:
        knee=(155+side*21+side*stride*.4,382-(max(0,side*stride)*.24));foot=(155+side*28+side*stride,456-max(0,side*stride)*.45)
        path([(155+side*20,326),knee,foot],INK,14);path([(155+side*20,326),knee,foot],pants,9)
        rect((foot[0]-12,foot[1]-4,foot[0]+14,foot[1]+11),5,INK,width=1)
    rect((108,208+y,202,326+y),34,shirt,width=4)
    rect((136,251+y,173,282+y),9,'#e9d7b4',outline=None,width=1)
    for side in [-1,1]:
        start=(155+side*46,223+y)
        if action=='wave' and side==1:
            elbow=(225,210+y);end=(242+math.sin(phase)*9,158+y)
        elif action=='react':
            elbow=(155+side*65,230+y);end=(155+side*(88+math.sin(phase)*6),211+y)
        elif action=='talk' and side==1:
            elbow=(223,259+y);end=(225+math.sin(phase)*10,232+y)
        else:
            elbow=(155+side*53,271+y);end=(155+side*57+side*stride*.45,320+y)
        path([start,elbow,end],INK,13);path([start,elbow,end],skin,8);ell((end[0]-8,end[1]-8,end[0]+8,end[1]+8),skin,width=2)
    if action=='wave':pass
    ell((99,94+y,211,214+y),skin,width=4)
    ell((91,142+y,109,166+y),skin,width=3);ell((201,142+y,219,166+y),skin,width=3)
    ell((97,74+y,213,151+y),hair,width=4)
    if character==CAST[1]:ell((141,52+y,174,86+y),hair,width=3)
    path([(114,124+y),(154,103+y),(197,126+y)],hair,14)
    for x in [135,177]:
        if frame==5: path([(x-6,154+y),(x+6,154+y)],INK,3)
        else:ell((x-4,148+y,x+4,160+y),INK,outline=None,width=1)
    path([(152,162+y),(149,170+y),(157,170+y)],'#a57362',2)
    if action=='talk' and frame%2==1:ell((147,178+y,165,191+y),INK,width=1)
    elif action=='react':ell((148,175+y,164,189+y),INK,width=1)
    else:path([(144,179+y),(154,185+y),(166,179+y)],INK,3)
    ell((119,168+y,133,176+y),'#d78f79',outline=None,width=1)
    ell((178,168+y,192,176+y),'#d78f79',outline=None,width=1)
    return im.resize((310,480),Image.Resampling.LANCZOS)

CAST=[('#d2a06c','#3e3945','#5e9893','#546275'),('#be8b67','#3f3942','#c87e66','#6f6075')]
ACTS=['idle','walk','wave','react','talk']
cast=[]
for name,colors in zip(['milo','ina'],CAST):
    sequence={}
    for action in ACTS:
        files=[]
        for i in range(6):
            namefile=f'{name}-{action}-{i:02d}.png'
            path=ART/namefile;paint(colors,action,i).save(path,optimize=True)
            files.append(path.relative_to(ROOT).as_posix())
        sequence[action]={'fps':8,'loop':True,'frames':files}
    cast.append({'id':name,'name':name.capitalize(),'sequence':sequence})
base=json.loads((ROOT/'projects/styles/cutout-2d/scene.json').read_text(encoding='utf-8'))
base['style']='frame-sequence-2d';base['cast']=cast;base['shots'][1]['actors']['milo']['action']='wave';base['shots'][1]['caption']='Hello again.'
(OUT/'scene.json').write_text(json.dumps(base,indent=2)+'\n',encoding='utf-8')
print(f'Generated {len(CAST)*len(ACTS)*6} original registered PNG frames.')
