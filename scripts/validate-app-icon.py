#!/usr/bin/env python3
import json,hashlib,struct
from pathlib import Path
root=Path(__file__).resolve().parents[1]
r=json.loads((root/'art/source/app-icon-register.json').read_text())
assert len(r['assets'])==3 and r['rights'] and r['provenance']
for a in r['assets']:
 p=root/a['path'];v=p.read_bytes();assert len(v)==a['bytes'] and hashlib.sha256(v).hexdigest()==a['sha256']
 if p.suffix=='.png':
  size=int(p.stem.split('-')[1]);assert v[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack('>II',v[16:24])==(size,size)
m=json.loads((root/'apps/web/public/manifest.webmanifest').read_text());assert m['display']=='standalone' and m['scope']=='/' and m['start_url']=='/'
assert {i['sizes'] for i in m['icons']}=={'192x192','512x512'}
for i in m['icons']:assert (root/'apps/web/public'/i['src'].lstrip('/')).is_file() and 'maskable' in i['purpose']
print('PASS | app icon source, PNG dimensions, registry hashes and web manifest verified')
