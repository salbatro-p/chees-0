#!/usr/bin/env python3
"""Deterministic original piece masters and synthesized non-musical UI cues."""
import hashlib,json,math,random,struct,wave
from pathlib import Path
root=Path(__file__).resolve().parents[1]
src=root/'art/source'
geometry=json.loads((src/'piece_geometry.json').read_text())
palettes=json.loads((src/'palettes.json').read_text())
pieces=root/'apps/web/public/art/pieces';sounds=root/'apps/web/public/art/sound'
pieces.mkdir(parents=True,exist_ok=True);sounds.mkdir(parents=True,exist_ok=True)
def svg(kind,palette,color):
 g=geometry[kind];p=palette[color];body=g['body'];stroke=p['edge'];detail=p['detail'];rim=p['rim']
 flat=palette['label'] in ('Tournament Ink','Signal Contrast')
 defs=f'<defs><linearGradient id="body" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{p["top"]}"/><stop offset=".48" stop-color="{p["mid"]}"/><stop offset="1" stop-color="{p["bottom"]}"/></linearGradient><linearGradient id="base" x1="0" y1="0" x2="0" y2="1"><stop stop-color="{p["mid"]}"/><stop offset="1" stop-color="{p["bottom"]}"/></linearGradient></defs>'
 base='M28 70 H68 Q74 70 75 77 L79 82 Q81 86 77 88 H19 Q15 86 17 82 L21 77 Q22 70 28 70 Z'
 jewels=''.join(f'<circle cx="{x}" cy="{y}" r="3.6" fill="url(#body)" stroke="{stroke}" stroke-width="2.4"/>' for x,y in g.get('jewels',[]))
 eye=f'<circle cx="{g["eye"][0]}" cy="{g["eye"][1]}" r="2.7" fill="{detail}"/>' if 'eye' in g else ''
 lines=''.join(f'<path d="{d}" fill="none" stroke="{detail}" stroke-width="{2.7 if flat else 2.5}" stroke-linecap="round" stroke-linejoin="round"/>' for d in g['details'])
 shadow='' if flat else '<ellipse cx="48" cy="90" rx="32" ry="3.4" fill="#081015" opacity=".22"/>'
 light='' if flat else f'<path d="{g["highlight"]}" fill="none" stroke="{rim}" stroke-width="2.6" stroke-linecap="round" opacity=".82"/><path d="M25 77 H71" fill="none" stroke="{rim}" stroke-width="2.2" stroke-linecap="round" opacity=".78"/>'
 return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96">{defs}{shadow}<path d="{body}" fill="url(#body)" stroke="{stroke}" stroke-width="3.5" stroke-linejoin="round"/>{lines}{jewels}{eye}<path d="{base}" fill="url(#base)" stroke="{stroke}" stroke-width="3.5" stroke-linejoin="round"/><path d="M21 83 H75" fill="none" stroke="{detail}" stroke-width="2.2" stroke-linecap="round"/>{light}</svg>\n'
for name,palette in palettes.items():
 for color in ('w','b'):
  for kind in geometry:
   (pieces/f'{name}-{color}-{kind}.svg').write_text(svg(kind,palette,color))
# 10 original short percussive cues (no melody, music or samples).
cues={'move':(.10,340,0.30),'capture':(.16,230,0.46),'check':(.19,620,0.22),'end':(.26,415,0.18),'confirm':(.09,520,0.17),'correct':(.13,700,0.12),'incorrect':(.13,180,0.16),'hint':(.09,440,0.10),'branch':(.07,290,0.17),'select':(.055,480,0.14)}
sr=22050
for idx,(key,(duration,freq,noise)) in enumerate(cues.items()):
 rng=random.Random(8019+idx);values=[]
 for i in range(round(duration*sr)):
  t=i/sr;env=min(1,t/.003)*math.exp(-t*7/duration)*(1-t/duration)
  v=env*(.65*math.sin(2*math.pi*freq*t)+.17*math.sin(2*math.pi*freq*2.07*t)+noise*(rng.random()*2-1)*math.exp(-t*90))
  values.append(struct.pack('<h',round(max(-1,min(1,v*.48))*32767)))
 with wave.open(str(sounds/f'{key}.wav'),'wb') as f:
  f.setparams((1,2,sr,0,'NONE','not compressed'));f.writeframes(b''.join(values))
manifest=[]
for p in sorted([*pieces.glob('*.svg'),*sounds.glob('*.wav')]):
 manifest.append({'path':str(p.relative_to(root)),'version':1,'creator':'CHECKMATE ATELIER original procedural production; authored geometry or synthesized waveform','provenance':'art/source/piece_geometry.json + palettes.json' if p.suffix=='.svg' else 'scripts/generate-art.py synthesized, no external recording','rights':'original project asset; release rights approval pending','sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'bytes':p.stat().st_size})
(src/'asset-register.json').write_text(json.dumps({'version':1,'assets':manifest},indent=2)+'\n')
print(f'{len(manifest)} assets: 48 vector pieces + 10 synthesized cues')
