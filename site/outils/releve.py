"""Relevé FFBB au format texte (site/donnees/ffbb.txt), une information par ligne :

  # date du relevé (UTC)
  C|poule|équipe|rang|points|joués|gagnés|perdus|nuls|marqués|encaissés|pénalités     classement
  E|équipe|nom|numéro|organisme|logo                                                  équipe engagée
  M|poule|équipe1|équipe2|journée|date|score1|score2|numéro|salle|ville               match (salle : nos matchs seulement)
  P|poule|compétition|phase|n° de phase|nom de la poule|nos équipes                   poule

Les lignes sont triées ; l'empreinte SHA-256 porte sur les lignes sans la première. La page FFBB calcule la même
(ffbb-extraire.js), ce qui permet de ne transmettre que les lignes qui changent et de vérifier le résultat au caractère près.
"""
import hashlib, os
FICHIER = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'donnees', 'ffbb.txt')
CLE = {'C': 3, 'E': 2, 'M': 4, 'P': 2}; LONG = {'C': 12, 'E': 6, 'M': 11, 'P': 7}
net = lambda v: '' if v is None else str(v).replace('|', '/').replace('\n', ' ').strip()


def aplatir(F):
    L = []
    for k, e in F['equipes'].items(): L.append(['E', k, e['nom'], e['num'], e.get('org', ''), e.get('logo', '')])
    for p in F['poules']:
        L.append(['P', p['id'], p['comp'], p['phase'], p['phaseId'], p['poule'], ','.join(sorted(p['nous']))])
        for i, c in enumerate(p['cl']): L.append(['C', p['id'], c[0], i + 1] + c[1:])
        vus = {}
        for m in p['ms']:
            k = (m[2] or 'x' + net(m[0]), m[3] or 'x' + net(m[0])); vus[k] = vus.get(k, 0) + 1
            L.append(['M', p['id'], k[0], k[1] + ('#%d' % vus[k] if vus[k] > 1 else ''), m[0], m[1], m[4], m[5]] + (list(m[6:9]) + [''] * 3)[:3])
    return sorted('|'.join(net(v) for v in l) for l in L)


empreinte = lambda lignes: hashlib.sha256('\n'.join(lignes).encode('utf-8')).hexdigest()


def lire_lignes(f=FICHIER):
    t = open(f, encoding='utf-8').read().rstrip('\n').split('\n'); assert t[0].startswith('# '), 'première ligne inattendue'
    return t[0][2:].strip(), t[1:]


def ecrire(maj, lignes, f=FICHIER):
    open(f, 'w', encoding='utf-8').write('# ' + maj + '\n' + '\n'.join(lignes) + '\n')


def relire(f=FICHIER):
    maj, L = lire_lignes(f); n = lambda v: None if v == '' else int(v); F = {'maj': maj, 'equipes': {}, 'poules': []}; P = {}
    for l in L:
        x = l.split('|')
        if len(x) != LONG.get(x[0]): raise ValueError('ligne incorrecte : ' + l)
        if x[0] == 'E': F['equipes'][x[1]] = {'nom': x[2], 'num': x[3], 'org': x[4], 'logo': x[5]}
        if x[0] == 'P': P[x[1]] = {'comp': x[2], 'phase': x[3], 'phaseId': x[4], 'poule': x[5], 'id': x[1], 'nous': x[6].split(','), 'cl': [], 'ms': []}
    for l in L:
        x = l.split('|')
        if x[0] == 'C': P[x[1]]['cl'].append([n(x[3]), x[2]] + [n(v) for v in x[4:]])
        if x[0] == 'M':
            a, b = (None if v[0] == 'x' else v.split('#')[0] for v in x[2:4]); p = P[x[1]]
            p['ms'].append([n(x[4]), x[5], a, b, n(x[6]), n(x[7])] + (x[8:11] if {a, b} & set(p['nous']) else []))
    for p in P.values():
        p['cl'] = [c[1:] for c in sorted(p['cl'], key=lambda c: c[0])]; p['ms'].sort(key=lambda m: (m[1], m[2] or '', m[3] or ''))
        for m in p['ms']:
            for k in m[2:4]:
                if k and k not in F['equipes']: raise ValueError('équipe absente du relevé : ' + k)
    F['poules'] = sorted(P.values(), key=lambda p: (int(p['phaseId']), int(p['id']))); return F


def modifier(lignes, modifs):
    """applique les lignes « =n|valeurs », « -n », « +ligne » (n : rang dans le relevé en place, à partir de 0)"""
    L = list(lignes); retraits = set(); ajouts = []
    for q in modifs:
        q = q.strip('\n')
        if not q.strip(): continue
        if q[0] == '+': ajouts.append(q[1:])
        elif q[0] == '-': retraits.add(int(q[1:]))
        elif q[0] == '=':
            n, _, v = q[1:].partition('|'); n = int(n); x = lignes[n].split('|'); L[n] = '|'.join(x[:CLE[x[0]]]) + '|' + v
        else: raise ValueError('modification illisible : ' + q)
    return sorted([l for i, l in enumerate(L) if i not in retraits] + ajouts)
