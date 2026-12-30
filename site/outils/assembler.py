#!/usr/bin/env python3
"""Assemble ce qui est mis en ligne sur https://www.essm-leportel.fr/ à partir du dépôt. usage : python3 site/outils/assembler.py <dossier de sortie>
- nouveau/ (le site fabriqué) devient la racine ;
- la page de Pré-Nationale (index.html du dépôt, entretenue par une autre tâche) devient pnm.html ; essm.html garde son adresse ;
- les anciennes adresses en /nouveau/ renvoient vers la nouvelle.
Lancé par .github/workflows/site.yml à chaque envoi sur main."""
import os, shutil, sys
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); S = os.path.abspath(sys.argv[1]); N = os.path.join(R, 'nouveau')
if os.path.exists(S): sys.exit('le dossier de sortie existe déjà : ' + S)
pages = sorted(f for f in os.listdir(N) if f.endswith('.html'))
if 'index.html' not in pages or len(pages) < 20: sys.exit(f'site fabriqué incomplet : {len(pages)} pages')
shutil.copytree(N, S)
for source, cible in (('index.html', 'pnm.html'), ('essm.html', 'essm.html')):
    if os.path.exists(os.path.join(S, cible)): sys.exit('deux pages pour la même adresse : ' + cible)
    shutil.copyfile(os.path.join(R, source), os.path.join(S, cible))
shutil.copytree(os.path.join(R, 'donnees'), os.path.join(S, 'donnees'))
A = os.path.join(S, 'nouveau'); os.mkdir(A)
for f in ('essm-matchs.js', 'fraicheur.json'): shutil.copyfile(os.path.join(N, f), os.path.join(A, f))  # lus par essm.html et par les pages restées ouvertes
for f in pages:
    u = '/' if f == 'index.html' else '/' + f
    open(os.path.join(A, f), 'w', encoding='utf-8').write(f'''<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>ESSM Le Portel</title>
<meta name="robots" content="noindex"><script>location.replace({u!r}+location.search+location.hash)</script><meta http-equiv="refresh" content="0; url={u}"></head>
<body><p><a href="{u}">La page a changé d'adresse</a></p></body></html>
''')
print(f'{len(pages)} pages à la racine, {len(pages)} anciennes adresses renvoyées, pnm.html et essm.html gardées')
