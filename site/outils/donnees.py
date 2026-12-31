#!/usr/bin/env python3
"""Fabrique les données du site (window.ESSM) à partir de site/donnees/.

usage : python3 site/outils/donnees.py <sortie donnees.js> [--json]
Entrées : ffbb.txt (relevé FFBB), clubs.json, equipes.json, salles.json, lieux.json (identifiants Google Maps des salles), particularites.json,
          pnm.json, chances.json, actus.json, visuels.json, reglages.json
Python 3.9, aucune dépendance. Un club ou une salle inconnus sont mis en forme automatiquement et signalés.
"""
import json, os, re, sys
from datetime import datetime, timezone, timedelta

sys.dont_write_bytecode = True
ICI = os.path.dirname(os.path.abspath(__file__)); DON = os.path.join(ICI, '..', 'donnees')
MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
COURT = ['janv.', 'févr.', 'mars', 'avril', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']
NB_ACTUS = 10


import releve


def lire(n):
    if n == 'ffbb.txt': return releve.relire()
    return json.load(open(os.path.join(DON, n), encoding='utf-8'))


def paris(iso):
    """date UTC du relevé -> heure de Paris (règle européenne de l'heure d'été)"""
    t = datetime.fromisoformat(iso.replace('Z', '+00:00')).astimezone(timezone.utc)
    dim = lambda a, m: max(datetime(a, m, j, 1, tzinfo=timezone.utc) for j in range(25, 32) if datetime(a, m, j).weekday() == 6)
    return t + timedelta(hours=2 if dim(t.year, 3) <= t < dim(t.year, 10) else 1)


def date_longue(s):
    j = int(s[8:10]); return f"{'1er' if j == 1 else j} {MOIS[int(s[5:7]) - 1]} {s[:4]}"


PETITS = {'de', 'du', 'des', 'la', 'le', 'les', 'sur', 'sous', 'en', 'et', 'aux', 'au', 'lès', 'lez'}
SIGLES = {'AS', 'BC', 'ES', 'US', 'AL', 'ABC', 'SC', 'JS', 'JSF', 'CTC', 'IE', 'ASPTT', 'USO', 'SO', 'AO', 'BB', 'BCM', 'SQBB', 'JSC', 'EOBC', 'ASC', 'ESSM', 'LL', 'PP', 'BBC', 'IC', 'JG', 'JF', 'OS', 'RC', 'CS', 'CSM', 'UST', 'ASA'}


def propre(nom):
    mots = re.sub(r'\s+', ' ', nom.strip()).split(' ')
    out = []
    for i, m in enumerate(mots):
        if m.upper() in SIGLES or not re.search('[A-Za-zÀ-ÿ]', m): out.append(m.upper())
        elif i and m.lower() in PETITS: out.append(m.lower())
        else: out.append('-'.join(x[:1].upper() + x[1:].lower() for x in m.split('-')))
    return ' '.join(out)


def nom_poule(p):
    c, ph, po = p['comp'], p['phase'], p['poule']; der = po.split()[-1]
    if c == 'nmu15-elite': return f'Groupe {ph.split()[-1]}, poule {der}' if 'GROUPE' in ph.upper() else f'Poule {der}'
    if c == 'pnm': return 'Poule haute' if 'ACCESSION' in po.upper() else f'Poule {der}'
    if re.fullmatch(r'rmu(18|15|13)', c):
        r = re.search(r'R\d', po); return (r.group() + ', ' if r else '') + 'poule ' + po[-1]
    if c.startswith('irm') or c == 'rmu13-2': return ('Inter-région D2' if c[0] == 'i' else 'Région D2') + f', poule {der}'
    if c == 'dxu11': return 'U11 Élite'
    if c == 'dxu11-4': return 'U11 Département'
    if c == 'dxu11-5': return 'U11 Promotion'
    if 'EXCELLENCE' in po.upper(): return f'Excellence, poule {der}'
    if 'ELITE' in po.upper(): return f'Élite, poule {der}'
    return f'Poule {der}'


def fabriquer():
    F = lire('ffbb.txt'); cfg = lire('equipes.json'); C = lire('clubs.json'); SAL = lire('salles.json'); PART = lire('particularites.json')
    P = lire('pnm.json'); CH = lire('chances.json'); V = lire('visuels.json'); R = lire('reglages.json'); alertes = []
    maj = paris(F['maj']); auj = maj.strftime('%Y-%m-%d'); EQ = cfg['competitions']; ordre = [e['id'] for e in cfg['equipes']]
    eqs = F['equipes']; utiles = sorted({eqs[k]['nom'] for p in F['poules'] for k in [c[0] for c in p['cl']] + [x for m in p['ms'] for x in m[2:4]] if k})
    for n in utiles:
        if n not in C:
            nom = propre(n); alertes.append('club nouveau : ' + nom)
            C[n] = {'nom': nom, 'sigle': ''.join(m[0] for m in re.split(r'[\s-]+', nom) if m and m.lower() not in PETITS)[:4].upper(), 'logo': ''}
    noms = sorted(set(C)); idx = {n: i for i, n in enumerate(noms)}
    img = lambda f: 'img/' + f if f else ''
    clubs = [{'n': C[n]['nom'], 'i': C[n]['sigle'], 'l': img(C[n]['logo'])} for n in noms]
    club = lambda k: clubs[idx[eqs[k]['nom']]]
    num = lambda k: '' if eqs[k]['num'] in ('', '1') else eqs[k]['num']
    adv = lambda k: club(k)['n'] + (' ' + num(k) if num(k) else '')
    qui = lambda k: (eqs[k]['nom'], eqs[k]['num'] or '1') if k else None
    def salle(m):
        if not m[7]: return ''
        s = SAL.get(m[7] + '|' + m[8])
        if s is None: s = propre(m[7]); s = s if re.match(r'(?i)(salle|complexe|gymnase|palais|halle|p[oô]le|cosec|centre)', s) else 'Salle ' + s
        return s
    # matchs repris d'une phase précédente (conservés) : ils ne comptent qu'une fois
    premier = {}
    for p in F['poules']:
        for m in p['ms']:
            if m[2] and m[3]:
                c = (EQ.get(p['comp']), m[1][:10], qui(m[2]), qui(m[3])); premier[c] = min(premier.get(c, 10 ** 30), int(p['phaseId']))
    conserve = lambda p, m: bool(m[2] and m[3]) and premier[(EQ.get(p['comp']), m[1][:10], qui(m[2]), qui(m[3]))] < int(p['phaseId'])
    poules, matchs, res, haute = [], [], [], None
    for p in F['poules']:
        t = EQ.get(p['comp'])
        if not t: alertes.append('compétition non rattachée à une équipe : ' + p['comp']); continue
        nous = set(p['nous']); eq, pos = [], {}
        def add(k):
            if k is None: return -1
            if k not in pos: pos[k] = len(eq); eq.append([idx[eqs[k]['nom']], '' if k in nous else num(k), 1 if k in nous else 0])
            return pos[k]
        cl = [[add(c[0])] + c[1:] for c in p['cl']]; ms = []
        for m in p['ms']:
            a, b = add(m[2]), add(m[3]); ms.append([m[0], m[1][:10], m[1][11:], a, b, m[4], m[5]])
            if not {m[2], m[3]} & nous or conserve(p, m): continue
            dom = 1 if m[2] in nous else 0; k = m[3] if dom else m[2]; d = m[1][:10]
            if m[4] is None:
                if d < auj: continue
                if k is None: matchs.append(dict(t=t, d=d, ex=1)); continue
                q = PART.get(f'{t}|{m[6]}', {}); c = club(k); x = dict(t=t, d=d, h=m[1][11:], dom=dom, adv=adv(k), ini=c['i'])
                if c['l']: x['logo'] = c['l']
                x.update(salle=q.get('salle') or salle(m) or ('Salle Georges-Carpentier' if dom else 'Salle à confirmer'), ville=q.get('ville') or m[8] or ('Le Portel' if dom else ''), n=str(m[6]))
                if q.get('inv'): x['inv'] = 1
                matchs.append(x)
            elif k is not None:
                res.append(dict(t=t, d=d, h=m[1][11:], dom=dom, c=idx[eqs[k]['nom']], adv=adv(k), s=m[4] if dom else m[5], r=m[5] if dom else m[4], p=len(poules)))
        mois = sorted({m[1][:7] for m in p['ms'] if {m[2], m[3]} & nous and not conserve(p, m)}) or sorted({m[1][:7] for m in p['ms']})
        f = lambda x: COURT[int(x[5:7]) - 1]
        q = '' if not mois else f(mois[0]) + ' – ' + f(mois[-1]) if mois[0] != mois[-1] else f(mois[0])
        poules.append(dict(t=t, nom=nom_poule(p), quand=q[:1].upper() + q[1:], fin=0 if any(x[5] is None and x[3] >= 0 and x[4] >= 0 for x in ms) else 1, eq=eq, cl=cl, ms=ms))
        if p['comp'] == 'pnm' and 'ACCESSION' in p['poule'].upper(): haute = (p, conserve)
    matchs.sort(key=lambda m: (m['d'], ordre.index(m['t']))); res.sort(key=lambda m: (m['d'], m['h'], -ordre.index(m['t'])), reverse=True)
    pnm = dict(maj=f"{date_longue(auj)} à {maj.hour}h{maj.minute:02d}", essm=P['essm'], clubs=P['clubs'], poules=P['poules'])
    if haute:
        p, cons = haute; G = P['engagements']; gardes = {(x[2], x[3], x[6]) for x in P['conserves']}
        pnm['haute'] = dict(cl=[[G[c[0]], c[1], c[2], c[3], c[4], c[6], c[7]] + P['origines'][G[c[0]]] for c in p['cl']], joues=P['conserves'],
            cal=[[m[0], m[1][:10], m[1][11:], G[m[2]], G[m[3]], (salle(m) if len(m) > 7 and m[7] else P['salles'][G[m[2]]]), str(m[6]) if len(m) > 6 else '', 0 if m[4] is None else 1] + ([] if m[4] is None else [m[4], m[5]]) for m in p['ms'] if not cons(p, m) and (m[1][:10], G[m[2]], G[m[3]]) not in gardes])
    pnm['chances'] = dict(maintenant=CH['maintenant'], histo=CH['histo'][-12:])
    actus = [a for a in lire('actus.json') if a.get('statut', 'en ligne') == 'en ligne']; actus.sort(key=lambda a: a['date'], reverse=True)
    h = R['haut']; ph = V['photos'].get(h.get('photo'), V['photos']['trio'])
    haut = dict(equipe=h.get('equipe', 'pnm'), defaut='equipe', mode=h.get('mode', 'auto'), joursVictoire=h['joursVictoire'], joursMatch=h['joursMatch'], campagnes=h['campagnes'], annonces=h.get('annonces', []),
                visuels=dict(equipe=dict(l1=h['l1'], l2=h['l2'], img=img(ph['img']), alt=ph['alt'], h=ph['h'], hm=ph['hm']), **V['visuels']))
    D = dict(equipes=[dict(e, page=f"Equipe-{e['id']}.dc.html", photo=img(e.get('photo', ''))) for e in cfg['equipes']], matchs=matchs, pnm=pnm, clubs=clubs, poules=poules, resultats=res, releve=date_longue(auj),
             actus=[dict(id=a['id'], date=a['date'], long=date_longue(a['date']), cat=a['cat'], tags=a['tags'], titre=a['titre'], chapo=a['chapo'], page=f"Actu-{a['id']}.dc.html", img=img(a['image']['fichier']), alt=a['image']['alt'], pos=a['image']['cadrage']) for a in actus[:NB_ACTUS]],
             haut=haut, bandeau=R['bandeau'], sante=R['sante'], lieux=lire('lieux.json'))
    return D, sorted(set(alertes))


def ecrire(D, sortie):
    js = json.dumps(D, ensure_ascii=False, separators=(',', ':'))
    for a in ('{"n":', '{"t":', '{"id":'): js = js.replace(a, '\n' + a)
    for a in (',"pnm":{', ',"haut":{', ',"bandeau":[', ',"sante":{'): js = js.replace(a, ',\n' + a[1:])
    open(sortie, 'w', encoding='utf-8').write(f"/* Données du site : équipes, matchs à venir, résultats, classements et logos (relevé FFBB du {D['releve']}), Pré-Nationale, actualités (Facebook). Toutes les pages lisent ce fichier. */\nwindow.ESSM = {js};\n")


if __name__ == '__main__':
    D, al = fabriquer(); ecrire(D, sys.argv[1])
    print(json.dumps({'a_venir': sum(not m.get('ex') for m in D['matchs']), 'resultats': len(D['resultats']), 'poules': len(D['poules']), 'actus': len(D['actus']), 'releve': D['releve'], 'alertes': al}, ensure_ascii=False))
