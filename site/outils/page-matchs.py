#!/usr/bin/env python3
"""Liste des matchs de la page essm.html (à la racine du dépôt), tenue à jour d'après le relevé de la FFBB.

usage : python3 site/outils/page-matchs.py <essm.html> <sortie.js>

La page garde sa propre liste (const R=[…]) : ses lignes servent de base, et de secours si le fichier fabriqué ici manque.
Pour chaque match, retrouvé par son numéro FFBB : la date, l'heure et le côté (domicile ou extérieur) viennent du relevé ;
un match à venir qui a disparu du relevé est retiré ; un match nouveau est ajouté. Les lignes « Exempt » et les matchs déjà
joués ne bougent pas. Écrit window.ESSM_MATCHS = {maj, R} ; appelé par construire.mjs à chaque fabrication du site."""
import json, os, sys
from collections import Counter
from datetime import datetime
from zoneinfo import ZoneInfo

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import donnees, releve  # noqa: E402


def base(page):
    t = open(page, encoding='utf-8').read(); i = t.index('const R=') + 8; j = t.index('];\n', i) + 1
    return json.loads(t[i:j])


def calculer(R, D, lignes, jour):
    """R : lignes de la page [division, date, heure, équipe 1, équipe 2, salle, domicile, numéro, inversé] ; rend (lignes à jour, remarques)"""
    A = {m['n']: m for m in D['matchs'] if m.get('n') and not m.get('ex')}  # matchs à venir, par numéro
    connus = {c[8] for c in (l.split('|') for l in lignes if l.startswith('M|')) if len(c) > 8 and c[8]}  # tous les numéros du relevé, matchs joués compris
    noms = lambda m: ('ESSM', m['adv']) if m['dom'] else (m['adv'], 'ESSM')
    rub = {}
    for r in R:
        if r[7] in A: rub.setdefault(A[r[7]]['t'], Counter())[r[0]] += 1
    rub = {t: c.most_common(1)[0][0] for t, c in rub.items()}  # rubrique de la page pour chaque équipe du site
    S = []; notes = []
    for r in R:
        r = list(r); n = r[7]; ex = 'Exempt' in (r[3], r[4]); m = A.get(n)
        if m and ex:  # l'adversaire est revenu : la ligne redevient un match
            r = [r[0], m['d'], m.get('h') or '', *noms(m), m.get('salle') or '', m['dom'], n, 0]; notes.append(f"match rétabli : {m['adv']}, {m['d']}")
        elif m:
            if m['dom'] != r[6]: r[3], r[4], r[5], r[6] = *noms(m), m.get('salle') or '', m['dom']
            r[1], r[2] = m['d'], m.get('h') or ''
        elif not ex and n not in connus and r[1] >= jour:
            notes.append(f'match retiré : {r[3]} - {r[4]}, {r[1]}'); continue
        S.append(r)
    deja = {r[7] for r in R}
    for n, m in A.items():
        if n in deja: continue
        if m['t'] not in rub: notes.append(f"match non affiché, équipe sans rubrique sur la page : {m['t']} contre {m['adv']}, {m['d']}"); continue
        S.append([rub[m['t']], m['d'], m.get('h') or '', *noms(m), m.get('salle') or '', m['dom'], n, 0]); notes.append(f"match ajouté : {m['adv']}, {m['d']}")
    return S, notes


if __name__ == '__main__':
    page, sortie = sys.argv[1:3]
    D, _ = donnees.fabriquer(); maj, L = releve.lire_lignes()
    S, notes = calculer(base(page), D, L, datetime.now(ZoneInfo('Europe/Paris')).strftime('%Y-%m-%d'))
    open(sortie, 'w', encoding='utf-8').write('window.ESSM_MATCHS=' + json.dumps({'maj': maj, 'R': S}, ensure_ascii=False, separators=(',', ':')) + ';\n')
    print(f'page des matchs : {len(S)} lignes' + (' ; ' + ' ; '.join(notes) if notes else ''))
