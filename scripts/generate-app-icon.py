#!/usr/bin/env python3
"""Original P08 app identity derived from the existing P05 authored knight.
Inkscape is an art-production dependency only, not a runtime dependency."""
from pathlib import Path
import re,subprocess,hashlib,json
root=Path(__file__).resolve().parents[1]
knight=(root/'apps/web/public/art/pieces/studio-w-n.svg').read_text().strip()
inner=re.sub(r'^<svg[^>]*>|</svg>$','',knight)
master=root/'art/source/app-icon.svg'
master.write_text('''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#29404c"/><stop offset="1" stop-color="#101821"/></linearGradient><radialGradient id="halo"><stop stop-color="#d0a46e" stop-opacity=".23"/><stop offset="1" stop-color="#d0a46e" stop-opacity="0"/></radialGradient><linearGradient id="metal" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ecd8b3"/><stop offset="1" stop-color="#937247"/></linearGradient></defs>
<rect width="512" height="512" fill="url(#bg)"/>
<circle cx="256" cy="256" r="212" fill="url(#halo)"/>
<rect x="56" y="56" width="400" height="400" rx="105" fill="none" stroke="#3d5360" stroke-width="3"/>
<rect x="68" y="68" width="376" height="376" rx="94" fill="none" stroke="url(#metal)" stroke-width="2" opacity=".72"/>
<path d="M256 78l11 11-11 11-11-11zM256 412l11 11-11 11-11-11z" fill="#c99e69" opacity=".85"/>
<g transform="translate(103 96) scale(3.18)">'''+inner+'''</g>
</svg>
''')
out=root/'apps/web/public/art/app';out.mkdir(parents=True,exist_ok=True)
paths=[master]
for size in (192,512):
 p=out/f'icon-{size}.png';subprocess.run(['inkscape',str(master),'--export-type=png',f'--export-filename={p}',f'--export-width={size}',f'--export-height={size}'],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);paths.append(p)
register={'version':1,'provenance':'Original P05 studio-w-n.svg, original P08 master app-icon.svg','rights':'Original project art; release rights approval pending','assets':[{'path':str(p.relative_to(root)),'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'bytes':p.stat().st_size} for p in paths]}
(root/'art/source/app-icon-register.json').write_text(json.dumps(register,indent=2)+'\n')
