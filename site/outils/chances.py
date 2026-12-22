#!/usr/bin/env python3
"""Chances de montée en Nationale 3, une fois la poule haute lancée.

usage : python3 site/outils/chances.py [--force]
Même modèle que outils/pronos.py (note de chaque équipe, avantage du terrain, 20 000 fins de saison simulées), mais avec
les résultats réels de la poule haute. Ne recalcule que s'il y a un nouveau résultat en poule haute depuis le dernier calcul.
"""
import json, math, os, random, sys, glob
sys.dont_write_bytecode = True
ICI = os.path.dirname(os.path.abspath(__file__)); RAC = os.path.join(ICI, '..', '..'); DON = os.path.join(ICI, '..', 'donnees')
sys.path.insert(0, os.path.join(RAC, 'outils'))
from pronos import HYP, inverse, cholesky, classer, load
from donnees import paris
import releve


def main(force=False):
    F = releve.relire(); P = json.load(open(os.path.join(DON, 'pnm.json'), encoding='utf-8'))
    ch = os.path.join(DON, 'chances.json'); C = json.load(open(ch, encoding='utf-8'))
    Q = [p for p in F['poules'] if p['comp'] == 'pnm' and 'ACCESSION' in p['poule'].upper()]
    if not Q: return 'pas de poule haute dans le relevé'
    Q = Q[0]; G = P['engagements']; gardes = {(x[2], x[3], x[6]) for x in P['conserves']}
    neufs = [m for m in Q['ms'] if (m[1][:10], G[m[2]], G[m[3]]) not in gardes]
    joues = [m for m in neufs if m[4] is not None]
    if not joues: return 'poule haute pas encore commencée, chances inchangées'
    if len(joues) == C.get('joues_haute') and not force: return 'aucun nouveau résultat en poule haute, chances inchangées'
    h = HYP; E = {}
    for f in glob.glob(os.path.join(RAC, 'donnees', 'equipes', '*.json')): E[os.path.basename(f)[-7:-5]] = load(f)
    ids = sorted(E); ix = {t: i for i, t in enumerate(ids)}; N = len(ids); mu = []
    for t in ids:
        n1 = E[t].get('n1') or {}; g = (n1.get('v', 0) + n1.get('d', 0)) or 1; m = n1.get('ecart', 0) / g
        m += h['off_nm3'] if n1.get('division') == 'NM3' else h['off_rm2'] if n1.get('division') == 'RM2' else 0.0; mu.append(h['w'] * m)
    moy = sum(mu) / N; mu = [x - moy for x in mu]
    prec = [[(1 / h['tau'] ** 2 if i == j else 0.0) for j in range(N)] for i in range(N)]; rhs = [x / h['tau'] ** 2 for x in mu]; s2 = h['sigma'] ** 2
    obs = []
    for x in 'ABCD':
        for m in load(os.path.join(RAC, 'donnees', 'poules', x + '.json'))['matchs']:
            if m.get('joue') and m.get('s1') is not None: obs.append((m['eq1'][-2:], m['eq2'][-2:], m['s1'], m['s2']))
    obs += [(G[m[2]], G[m[3]], m[4], m[5]) for m in joues]
    for a, b, s, r in obs:
        if s == r: continue
        a, b = ix[a], ix[b]; y = s - r - h['home']
        prec[a][a] += 1 / s2; prec[b][b] += 1 / s2; prec[a][b] -= 1 / s2; prec[b][a] -= 1 / s2; rhs[a] += y / s2; rhs[b] -= y / s2
    cov = inverse(prec); post = [sum(cov[i][k] * rhs[k] for k in range(N)) for i in range(N)]; L = cholesky(cov)
    Hq = [G[c[0]] for c in Q['cl']]; fixes = [(x[3], x[6], x[4] - x[5]) for x in P['conserves']] + [(G[m[2]], G[m[3]], m[4] - m[5]) for m in joues if m[4] != m[5]]
    reste = [(G[m[2]], G[m[3]]) for m in neufs if m[4] is None]; rnd = random.Random(20261012); top = dict.fromkeys(Hq, 0); n = h['nsim']
    for _ in range(n):
        z = [rnd.gauss(0, 1) for _ in range(N)]; note = {t: post[ix[t]] + sum(L[ix[t]][k] * z[k] for k in range(ix[t] + 1)) for t in Hq}
        res = fixes + [(a, b, note[a] - note[b] + h['home'] + rnd.gauss(0, h['sigma']) or 1) for a, b in reste]
        for t in (classer(Hq, res, rnd)[:h['montees']] if reste else Hq[:h['montees']]): top[t] += 1
    pc = lambda k: 0.0 if k == 0 else 100.0 if k == n else min(max(round(100 * k / n, 1), 0.1), 99.9)
    C['maintenant'] = {t: pc(k) for t, k in sorted(top.items(), key=lambda x: -x[1])}
    j = max(m[0] for m in joues); d = max(m[1][:10] for m in joues)
    C['histo'] = [x for x in C['histo'] if not (len(x) > 3 and x[1] == j)] + [[max(d, paris(F['maj']).strftime('%Y-%m-%d')), j, C['maintenant'][P['essm']], 1]]
    C['joues_haute'] = len(joues); C['maj'] = F['maj']
    json.dump(C, open(ch, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    return 'chances recalculées après ' + str(len(joues)) + ' match(s) de poule haute : ESSM ' + str(C['maintenant'][P['essm']]) + ' %'


if __name__ == '__main__':
    print(main('--force' in sys.argv))
