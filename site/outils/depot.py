#!/usr/bin/env python3
"""Prépare une mise à jour du site dans un clone du dépôt, puis l'archive à déposer sur le Mac mini Agents.
À lancer depuis la racine du clone. Rien n'est envoyé : la publication se fait sur le Mac mini.

  python3 site/outils/depot.py scores --modifs diff.txt --base <empreinte> --fin <empreinte> --maj <date ISO du relevé>
  python3 site/outils/depot.py releve --lignes <fichier> --fin <empreinte> --maj <date> [--complet]      (appelé par scores-local.mjs)
  python3 site/outils/depot.py actu --fiche fiche.json [--image fichier.webp] [--galerie a.webp b.webp]
  python3 site/outils/depot.py connues                                (actualités déjà traitées, à comparer avec Facebook)
  python3 site/outils/depot.py admin --reglages f --campagnes f --bandeaux f --actus f --planning f   (fichiers db_list as_file ; « - » si la collection est vide)
  python3 site/outils/depot.py matchs                                 (matchs à venir, pour la liste de l'administration)
  python3 site/outils/depot.py calendrier --matchs f --journal f --vers dossier   (tâche essm-calendrier : ce qu'il faut écrire dans la base de l'administration)
  python3 site/outils/depot.py archive --message "..." --sortie essm-maj.tgz
"""
import argparse, io, json, os, re, shutil, subprocess, sys, tarfile
sys.dont_write_bytecode = True
ICI = os.path.dirname(os.path.abspath(__file__)); RAC = os.path.abspath(os.path.join(ICI, '..', '..')); DON = os.path.join(ICI, '..', 'donnees'); IMG = os.path.join(ICI, '..', 'images'); sys.path.insert(0, ICI)
import releve, donnees, controle, chances
AUTORISES = re.compile(r'site/(donnees/[a-z]+\.(txt|json)|images/[a-z0-9][a-z0-9-]*\.webp)$')
J = lambda n: json.load(open(os.path.join(DON, n), encoding='utf-8'))


def W(n, o):
    open(os.path.join(DON, n), 'w', encoding='utf-8').write(json.dumps(o, ensure_ascii=False, indent=1) + '\n')


def fin(m): print('ARRÊT :', m); sys.exit(1)


def phrase(D, r):
    e = next(x for x in D['equipes'] if x['id'] == r['t'])['nom']; v = 'pénalité' if r['s'] == r['r'] else 'victoire' if r['s'] > r['r'] else 'défaite'
    return f"{r['d'][8:]}/{r['d'][5:7]} {e} : {v} {r['s']}-{r['r']} {'contre' if r['dom'] else 'à'} {r['adv']}"


def scores(a):
    maj, L = releve.lire_lignes(); avant, _ = donnees.fabriquer()
    if releve.empreinte(L) != a.base: fin("le relevé en ligne lu par la page n'est pas celui du dépôt (publication en cours ?). Attendre 10 minutes, relancer l'extraction dans la page.")
    N = releve.modifier(L, open(a.modifs, encoding='utf-8').read().split('\n'))
    if releve.empreinte(N) != a.fin: fin("l'empreinte ne correspond pas : une ligne a été mal recopiée. Relire les paquets dans la page (window.__paquets) et refaire le fichier.")
    if len(N) < .9 * len(L): fin(f'le nouveau relevé perd trop de lignes ({len(L)} -> {len(N)}), ne rien publier.')
    d = re.match(r'20\d\d-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$', a.maj) or fin('date du relevé illisible')
    print(json.dumps(appliquer(a.maj, N, L, avant), ensure_ascii=False, indent=1))


def appliquer(maj, N, L, avant):
    releve.ecrire(maj, N); c = chances.main(); D, al = donnees.fabriquer()
    cle = lambda r: (r['t'], r['d'], r['adv'], r['s'], r['r']); vus = {cle(r) for r in avant['resultats']}; neufs = [r for r in D['resultats'] if cle(r) not in vus]
    dates = {(m['t'], m['n']): m for m in avant['matchs'] if not m.get('ex')}; bouge = []; nom = {e['id']: e['nom'] for e in D['equipes']}
    for m in D['matchs']:
        o = dates.get((m['t'], m.get('n')))
        if o and (o['d'], o['h']) != (m['d'], m['h']): bouge.append(f"{nom[m['t']]} contre {m['adv']}, {o['d'][8:]}/{o['d'][5:7]} {o['h'].replace(':', 'h')} -> {m['d'][8:]}/{m['d'][5:7]} {m['h'].replace(':', 'h')}")
    return {'nouveaux_resultats': [phrase(D, r) for r in neufs], 'matchs_deplaces': bouge, 'chances': c, 'a_verifier': al, 'lignes_modifiees': len(set(N) - set(L))}


def releve_local(a):
    """relevé fait par le Mac mini (scores-local.mjs) : lignes complètes, comparées au relevé en place"""
    maj, L = releve.lire_lignes(); N = open(a.lignes, encoding='utf-8').read().rstrip('\n').split('\n')
    if releve.empreinte(N) != a.fin or N != sorted(N): fin('empreinte du relevé incorrecte')
    if len(N) < .9 * len(L): fin(f'le nouveau relevé perd trop de lignes ({len(L)} -> {len(N)})')
    perdus = [l for l in L if l[0] == 'M' and l.split('|')[6] != '' and not any(n.startswith('|'.join(l.split('|')[:4]) + '|') for n in N)]
    if len(perdus) > 3: fin(f'{len(perdus)} résultats connus disparaîtraient')
    if N == L and not a.complet: print(json.dumps({'publier': False})); return
    avant, _ = donnees.fabriquer(); r = appliquer(a.maj, N, L, avant); n = r['nouveaux_resultats']; b = r['matchs_deplaces']
    pl = lambda k, u, m: f'{k} {u if k == 1 else m}'; t = [x for x in (pl(len(n), 'nouveau résultat', 'nouveaux résultats') if n else '', pl(len(b), 'match déplacé', 'matchs déplacés') if b else '') if x]
    texte = '. '.join([x for x in ((', '.join(t).capitalize() + ' : ' + ' ; '.join((n + b)[:8]) + (' ; …' if len(n + b) > 8 else '')) if t else ('Classements mis à jour' if N != L else 'Relevé du jour, rien de nouveau'), ('Chances de montée : ' + r['chances'].split(' : ')[-1]) if 'recalculées' in r['chances'] else '', ('À vérifier : ' + ' ; '.join(r['a_verifier'])) if r['a_verifier'] else '') if x]) + '.'
    if N != L:
        f = os.path.join(DON, 'journal.json'); J_ = json.load(open(f, encoding='utf-8')) if os.path.exists(f) else []
        W('journal.json', (J_ + [{'date': a.maj, 'tache': 'scores', 'etat': 'ok', 'texte': texte}])[-60:])
    print(json.dumps({'publier': True, 'texte': texte, 'message': ('Scores : ' + ', '.join(t)) if t else 'Classements mis à jour' if N != L else 'Relevé FFBB du jour', **r}, ensure_ascii=False))


def copier_image(src, nom):
    b = open(src, 'rb').read()
    if b[:4] != b'RIFF' or b[8:12] != b'WEBP': fin(f'{src} : il faut une image webp (voir image.py)')
    shutil.copyfile(src, os.path.join(IMG, nom)); return nom


def actu(a):
    f = json.load(open(a.fiche, encoding='utf-8')); A = J('actus.json'); i = f.get('id') or fin('fiche sans identifiant')
    if a.image: f.setdefault('image', {})['fichier'] = copier_image(a.image, f'actu-{i}.webp')
    for n, g in enumerate(a.galerie or []): f['galerie'][n]['fichier'] = copier_image(g, f'actu-{i}-{n + 1}.webp')
    f.setdefault('galerie', []); f.setdefault('formeGalerie', ''); f.setdefault('lien', 'Voir la publication'); f.setdefault('statut', 'en ligne'); f.setdefault('sources', [])
    vieux = [x for x in A if x['id'] == i]; A = [x for x in A if x['id'] != i] + [f]; A.sort(key=lambda x: x['date'], reverse=True); W('actus.json', A)
    print(('actualité remplacée : ' if vieux else 'actualité ajoutée : ') + f['titre'])


def lignes(f):
    if f == '-': return []
    L = []
    for l in open(f, encoding='utf-8'):
        if l.strip().startswith('{'):
            x = json.loads(l)
            if isinstance(x.get('data'), dict) and x.get('id'): L.append(x)
    return L or fin(f'{f} : aucun document lu (mettre « - » seulement si db_list annonce count 0)')


def connues(a):
    for x in J('actus.json')[:25]: print(x['date'], '|', x['id'], '|', x['titre'], '|', ' '.join(x.get('sources', [])))


def admin(a):
    """réglages de la page d'administration -> reglages.json et statuts ; affiche ce qui change et ce qu'il reste à faire"""
    G = {x['id']: x['data'] for x in lignes(a.reglages)}; R = J('reglages.json'); dits = []
    if 'haut' not in G: fin('réglages du haut de page absents')
    h = {k: G['haut'].get(k, R['haut'].get(k, 'pnm')) for k in ('mode', 'photo', 'l1', 'l2', 'joursVictoire', 'joursMatch', 'equipe')}
    h['campagnes'] = sorted(({**{k: x['data'][k] for k in ('visuel', 'debut', 'fin')}, **{k: x['data'][k] for k in ('equipe', 'match') if x['data'].get(k)}} for x in lignes(a.campagnes)), key=lambda c: (c['debut'], c['fin'], c.get('equipe', '')))
    # la collection « bandeaux » porte deux sortes d'annonces : le bandeau vert, et celles liées à un match (champ « match »), affichées sous son affiche
    B = lignes(a.bandeaux)
    n = sorted(({k: x['data'][k] for k in ('texte', 'bouton', 'lien', 'debut', 'fin', 'equipe', 'match')} for x in B if x['data'].get('match')), key=lambda c: (c['debut'], c['fin'], c['texte']))
    b = sorted(({**{k: x['data'][k] for k in ('texte', 'bouton', 'lien', 'debut', 'fin')}, **({'visuel': 'sport-sante'} if x['data']['lien'] == 'sport-sante.html' else {})} for x in B if not x['data'].get('match')), key=lambda c: c['debut'])
    if h != {k: R['haut'].get(k) for k in h}: R['haut'].update(h); dits.append('haut de page')
    if n != R['haut'].get('annonces', []): R['haut']['annonces'] = n; dits.append('annonce sous un match')
    if b != R['bandeau']: R['bandeau'] = b; dits.append('bandeau vert')
    W('reglages.json', R)
    if a.planning:
        p = {x['id']: {'actif': bool(x['data'].get('actif', True)), 'plages': x['data'].get('plages', [])} for x in lignes(a.planning) if x['id'] in ('scores', 'calendrier', 'actus', 'site')}
        if p and p != J('planning.json'): W('planning.json', p); dits.append('planning')
    A = J('actus.json'); ops = []; attente = []
    for x in lignes(a.actus):
        d = x['data']; s = d.get('souhait')
        if not s or s == d.get('statut'): continue
        if d.get('statut') == 'attente':
            if s == 'en ligne': attente.append({'id': x['id'], 'titre': d.get('titre'), 'image': d.get('image'), 'version': x['version']})
            continue
        y = [z for z in A if z['id'] == x['id']]
        if y and s in ('en ligne', 'masquee'): y[0]['statut'] = s; dits.append(('remise en ligne : ' if s == 'en ligne' else 'masquée : ') + y[0]['titre'])
        ops.append({'op': 'update', 'path': 'actus/' + x['id'], 'data': {'statut': s, 'souhait': {'__delete__': True}}, 'ifVersion': x['version']})
    W('actus.json', A)
    print(json.dumps({'modifie': dits, 'a_ecrire_dans_la_base_apres_publication': ops, 'actualites_acceptees_a_ajouter': attente}, ensure_ascii=False, indent=1))


def matchs(a):
    """les matchs à venir de toutes les équipes, pour la liste de la page d'administration (document etat/matchs)"""
    D, _ = donnees.fabriquer()
    print(json.dumps({'equipes': [{'id': e['id'], 'nom': e['nom']} for e in D['equipes']], 'matchs': [{k: m[k] for k in ('t', 'n', 'd', 'h', 'dom', 'adv')} for m in D['matchs'] if not m.get('ex')]}, ensure_ascii=False, separators=(',', ':')))


def calendrier(a):
    """tâche essm-calendrier : compare la base de l'administration au dépôt et prépare, dans --vers, les documents à y écrire.
    --matchs : fichier de db_get etat/matchs ; --journal : fichier de db_list journal (as_file dans les deux cas)."""
    from datetime import datetime, timedelta, timezone
    from zoneinfo import ZoneInfo
    paris = ZoneInfo('Europe/Paris'); ici = datetime.now(timezone.utc); iso = lambda s: datetime.fromisoformat(re.sub(r'(\.\d+)?Z$', '+00:00', s))
    tampon = lambda d: d.astimezone(timezone.utc).strftime('%Y%m%d-%H%M'); os.makedirs(a.vers, exist_ok=True); ops = []; dits = []

    def poser(nom, o):
        f = os.path.abspath(os.path.join(a.vers, nom)); open(f, 'w', encoding='utf-8').write(json.dumps(o, ensure_ascii=False)); return f

    def ligne(suffixe, etat, texte):
        ops.append({'op': 'set', 'path': f'journal/{tampon(ici)}-{suffixe}', 'fichier': poser(f'journal-{suffixe}.json', {'date': ici.strftime('%Y-%m-%dT%H:%M:%SZ'), 'tache': 'calendrier', 'etat': etat, 'texte': texte})})

    # 1. la liste des matchs
    D, _ = donnees.fabriquer(); E = {e['id']: e['nom'] for e in D['equipes']}
    neuf = {'equipes': [{'id': e['id'], 'nom': e['nom']} for e in D['equipes']], 'matchs': [{k: m[k] for k in ('t', 'n', 'd', 'h', 'dom', 'adv')} for m in D['matchs'] if not m.get('ex')]}
    B = lignes(a.matchs); base = B[0] if B else None; vieux = base['data'] if base else {}
    if vieux.get('equipes') != neuf['equipes'] or vieux.get('matchs') != neuf['matchs']:
        ops.append({'op': 'set', 'path': 'etat/matchs', 'fichier': poser('etat-matchs.json', neuf), **({'ifVersion': base['version']} if base else {})})
        jour = ici.astimezone(paris).strftime('%Y-%m-%d'); qd = lambda m: f"{m['d'][8:]}/{m['d'][5:7]} {(m.get('h') or '').replace(':', 'h') or 'heure à venir'}"; nom = lambda m: f"{E.get(m['t'], m['t'])} contre {m['adv']}"
        O = {m['n']: m for m in vieux.get('matchs', []) if m.get('n')}; N = {m['n']: m for m in neuf['matchs'] if m.get('n')}
        c = [f"{nom(N[n])}, {qd(O[n])} -> {qd(N[n])}" for n in N if n in O and (O[n]['d'], O[n].get('h'), O[n].get('dom')) != (N[n]['d'], N[n].get('h'), N[n].get('dom'))]
        c += [f"nouveau match : {nom(N[n])}, {qd(N[n])}" for n in N if n not in O and O]
        c += [f"match retiré : {nom(O[n])}, {qd(O[n])}" for n in O if n not in N and O[n]['d'] >= jour]
        if c:
            ligne('calendrier', 'ok', f"Liste des matchs de l'administration mise à jour, {len(c)} changement{'s' if len(c) > 1 else ''} : " + ' ; '.join(c[:8]) + (' ; …' if len(c) > 8 else '') + '.')
            dits.append(f"{len(c)} changement{'s' if len(c) > 1 else ''} de date ou d'horaire recopié{'s' if len(c) > 1 else ''}")
        else: dits.append('liste des matchs recopiée (matchs joués retirés)')
    # 2. ce que le relevé du Mac mini a publié, à recopier dans le journal de l'administration
    Jb = lignes(a.journal); ids = {x['id'] for x in Jb}; der = max((x['data'].get('date', '') for x in Jb if x['data'].get('tache') == 'scores'), default='')
    for e in [e for e in J('journal.json') if e.get('tache') == 'scores' and (not der or iso(e['date']) > iso(der))][-10:]:
        i = tampon(iso(e['date'])) + '-scores'
        if i in ids: continue
        ids.add(i); ops.append({'op': 'set', 'path': 'journal/' + i, 'fichier': poser(i + '.json', {k: e[k] for k in ('date', 'tache', 'etat', 'texte')})}); dits.append('une ligne du relevé recopiée au journal')
    # 3. le relevé de la FFBB tourne-t-il encore ?
    maj = iso(releve.lire_lignes()[0]); alerte = [x for x in Jb if x['data'].get('tache') == 'calendrier' and x['data'].get('etat') == 'erreur' and x['data'].get('date') and ici - iso(x['data']['date']) < timedelta(hours=24)]
    if ici - maj > timedelta(hours=26):
        dits.append('relevé FFBB en retard')
        if not alerte: ligne('calendrier-alerte', 'erreur', f"Le dernier relevé de la FFBB par le Mac mini date du {maj.astimezone(paris).strftime('%d/%m à %Hh%M')}. Les dates, les horaires et les scores ne sont plus mis à jour : le relevé ne tourne plus, ou il est bloqué.")
    print(json.dumps({'ecrire': ops, 'resume': ('Administration : ' + ' ; '.join(dits) + '.') if dits else "Rien à écrire : l'administration est à jour."}, ensure_ascii=False, indent=1))


def archive(a):
    pb = controle.verifier()
    if pb: fin('données incorrectes, rien à déposer.\n' + '\n'.join(pb))
    g = lambda *x: subprocess.run(['git', '-C', RAC] + list(x), capture_output=True, text=True, check=True).stdout
    F = [l[3:].strip('"') for l in g('status', '--porcelain', '-uall').splitlines() if not l.startswith(' D')]; F = [f for f in F if f.startswith('site/')]
    if not F: print('RIEN : aucun changement à publier'); return
    mauvais = [f for f in F if not AUTORISES.match(f)]
    if mauvais: fin('fichiers hors du périmètre : ' + ', '.join(mauvais))
    m = re.sub(r'\s+', ' ', a.message).strip()[:140]
    with tarfile.open(a.sortie, 'w:gz') as t:
        for n, c in (('base.txt', g('rev-parse', 'HEAD').strip()), ('message.txt', m)):
            b = c.encode('utf-8'); i = tarfile.TarInfo(n); i.size = len(b); t.addfile(i, io.BytesIO(b))
        for f in F: t.add(os.path.join(RAC, f), f, recursive=False)
    print(f'archive prête : {a.sortie} ({os.path.getsize(a.sortie) // 1024 + 1} Ko)\n' + '\n'.join('  ' + f for f in F))


if __name__ == '__main__':
    p = argparse.ArgumentParser(); s = p.add_subparsers(dest='c', required=True)
    x = s.add_parser('scores'); [x.add_argument('--' + n, required=True) for n in ('modifs', 'base', 'fin', 'maj')]
    x = s.add_parser('actu'); x.add_argument('--fiche', required=True); x.add_argument('--image'); x.add_argument('--galerie', nargs='*')
    s.add_parser('connues'); s.add_parser('matchs'); x = s.add_parser('admin'); [x.add_argument('--' + n, required=True) for n in ('reglages', 'campagnes', 'bandeaux', 'actus')]; x.add_argument('--planning')
    x = s.add_parser('releve'); [x.add_argument('--' + n, required=True) for n in ('lignes', 'fin', 'maj')]; x.add_argument('--complet', action='store_true')
    x = s.add_parser('archive'); x.add_argument('--message', required=True); x.add_argument('--sortie', required=True)
    x = s.add_parser('calendrier'); [x.add_argument('--' + n, required=True) for n in ('matchs', 'journal', 'vers')]
    a = p.parse_args(); {'scores': scores, 'releve': releve_local, 'actu': actu, 'connues': connues, 'matchs': matchs, 'admin': admin, 'archive': archive, 'calendrier': calendrier}[a.c](a)
