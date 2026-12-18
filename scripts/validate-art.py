#!/usr/bin/env python3
from pathlib import Path
import hashlib,json,xml.etree.ElementTree as ET,wave,struct
root=Path(__file__).resolve().parents[1]
register=json.loads((root/'art/source/asset-register.json').read_text())
files=register['assets'];assert len(files)==58 and len(set(a['path'] for a in files))==58
names=set();sizes=[]
for a in files:
 p=root/a['path'];raw=p.read_bytes();assert a['sha256']==hashlib.sha256(raw).hexdigest() and a['bytes']==len(raw)
 assert a['creator'] and a['provenance'] and a['rights']
 if p.suffix=='.svg':
  x=ET.fromstring(raw);assert x.attrib['viewBox']=='0 0 96 96'
  assert all(n.tag.split('}')[-1] in ['svg','defs','linearGradient','stop','ellipse','path','circle'] for n in x.iter())
  assert b'href=' not in raw and b'<script' not in raw
  names.add(p.stem)
 else:
  with wave.open(str(p),'rb') as f:
   assert f.getnchannels()==1 and f.getsampwidth()==2 and f.getframerate()==22050
   n=f.getnframes();assert .045<=n/22050<=.3
   samples=struct.unpack('<'+'h'*n,f.readframes(n));assert max(abs(v) for v in samples)<32767 and max(abs(v) for v in samples)>100
   sizes.append({'cue':p.stem,'durationMs':round(n/22050*1000,1),'peak':max(abs(v) for v in samples)})
assert names=={f'{theme}-{color}-{kind}' for theme in ['studio','light','tournament','contrast'] for color in ['w','b'] for kind in 'kqrbnp'}
fonts=root/'apps/web/public/art/fonts';fontregister=json.loads((fonts/'README.json').read_text())
assert len(fontregister['fonts'])==2 and 'SIL Open Font License' in (fonts/'LICENSE.txt').read_text()
for a in fontregister['fonts']:
 p=root/a['path'];raw=p.read_bytes();assert raw[:4]==b'wOF2' and len(raw)==a['bytes'] and hashlib.sha256(raw).hexdigest()==a['sha256'] and a['license']=='OFL-1.1'
print(json.dumps({'licensedFonts':fontregister['fonts'],'valid':True,'vectorPieces':len(names),'synthesizedCues':len(sizes),'totalBytes':sum(a['bytes'] for a in files),'audio':sizes},indent=2))
