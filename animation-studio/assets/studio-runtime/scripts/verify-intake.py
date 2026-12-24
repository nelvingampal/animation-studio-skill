import runpy
from pathlib import Path

module=runpy.run_path(str(Path(__file__).with_name('prepare-brief.py')))
words='A child brings a little letter. Her father smiles.'.split()
transcript=[{'words':[{'word':'A','start':0,'end':.15},{'word':'child','start':.15,'end':.5},
                     {'word':'brings','start':.5,'end':.9},{'word':'letter.','start':1.5,'end':1.8},
                     {'word':'Her','start':2.1,'end':2.3},{'word':'father','start':2.3,'end':2.7},
                     {'word':'smiles.','start':2.7,'end':3.1}]}]
for data in [transcript,[]]:
    intervals,coverage,matched,spoken=module['align_tokens'](words,data,3.25)
    cues=module['make_cues'](words,intervals,3.25)
    assert ' '.join(c['text'] for c in cues).split()==words
    assert all(0<=c['start']<c['end']<=3.25 for c in cues)
    assert all(a['end']<=b['start'] for a,b in zip(cues,cues[1:]))
    assert coverage==0 if not data else 0<coverage<1
print('Intake verification passed: exact caption words, interpolation, and ordered bounded cues.')
