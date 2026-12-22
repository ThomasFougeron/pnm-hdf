#!/usr/bin/env python3
"""Sur le Mac mini, avant de fabriquer le site : ajoute à clubs.json les adversaires jamais vus et télécharge leur logo FFBB.
usage : python3 site/outils/nouveautes.py [--sans-reseau]"""
import json, os, re, subprocess, sys, unicodedata
sys.dont_write_bytecode = True
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ICI)
import releve
from donnees import propre, PETITS
f = os.path.join(ICI, '..', 'donnees', 'clubs.json'); C = json.load(open(f, encoding='utf-8')); F = releve.relire(); logos = {}; dits = []
for e in F['equipes'].values():
    if re.fullmatch(r'[0-9a-f-]{36}', e['logo'] or ''): logos[e['nom']] = e['logo']
for n in sorted({e['nom'] for e in F['equipes'].values()}):
    if n not in C:
        nom = propre(n); C[n] = {'nom': nom, 'sigle': ''.join(m[0] for m in re.split(r'[\s-]+', nom) if m and m.lower() not in PETITS)[:4].upper(), 'logo': ''}; dits.append('nouveau club : ' + nom)
    if not C[n]['logo'] and n in logos and '--sans-reseau' not in sys.argv:
        s = 'logo-' + re.sub(r'[^a-z0-9]+', '-', unicodedata.normalize('NFD', C[n]['nom']).encode('ascii', 'ignore').decode().lower()).strip('-') + '.webp'; d = os.path.join(ICI, '..', 'images', s)
        r = subprocess.run(['curl', '-fsS', '--max-time', '30', '-o', d, f'https://api.ffbb.com/assets/{logos[n]}?height=400&fit=contain&format=webp'], capture_output=True)
        b = open(d, 'rb').read(12) if r.returncode == 0 and os.path.exists(d) else b''
        if b[:4] == b'RIFF' and b[8:12] == b'WEBP': C[n]['logo'] = s; dits.append('logo ajouté : ' + C[n]['nom'])
        elif os.path.exists(d): os.remove(d)
if dits: json.dump(dict(sorted(C.items())), open(f, 'w', encoding='utf-8'), ensure_ascii=False, indent=1); open(f, 'a').write('\n')
print(' ; '.join(dits) or 'aucun club nouveau')
