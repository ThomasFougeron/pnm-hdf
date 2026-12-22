#!/usr/bin/env python3
"""Vérifie un site fabriqué : pages, liens internes, images, données. usage : python3 site/outils/verifier.py <dossier>"""
import json, os, re, sys, html
from urllib.parse import unquote
D = sys.argv[1]; pb = []; P = [f for f in os.listdir(D) if f.endswith('.html')]
for f in ('index', 'calendrier', 'resultats', 'course-a-la-montee', 'equipes', 'actualites', 'sport-sante'):
    if f + '.html' not in P: pb.append('page absente : ' + f)
if len(P) < 20: pb.append(f'seulement {len(P)} pages')
for f in P:
    t = open(os.path.join(D, f), encoding='utf-8').read(); c = t[t.index('<body>'):]
    if len(c) < 3000: pb.append(f + ' : page presque vide')
    v = re.sub(r'<[^>]+>', ' ', c)
    for m in ('undefined', 'NaN', '[object', '{{', 'null '):
        if m in v: pb.append(f'{f} : « {m} » visible dans la page')
    for u in set(re.findall(r'(?:href|src)="([^"]*)"', t)):
        u = html.unescape(u)
        if re.match(r'(https?:|mailto:|tel:|#|data:)', u) or not u: continue
        q = unquote(u.split('#')[0].split('?')[0])
        if q and not os.path.exists(os.path.join(D, q)): pb.append(f'{f} : lien ou image introuvable, {u}')
s = open(os.path.join(D, 'donnees.js'), encoding='utf-8').read(); E = json.loads(s[s.index('{'):s.rindex(';')])
for u in set(re.findall(r'"(img/[^"]+)"', s)):
    if not os.path.exists(os.path.join(D, u)): pb.append('donnees.js : image introuvable, ' + u)
if len(E['resultats']) < 100: pb.append('moins de 100 résultats')
print('\n'.join(sorted(set(pb))[:40]) if pb else f"site correct : {len(P)} pages, {len(E['resultats'])} résultats, {sum(not m.get('ex') for m in E['matchs'])} matchs à venir, {len(E['actus'])} actualités"); sys.exit(1 if pb else 0)
