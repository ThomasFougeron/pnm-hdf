#!/usr/bin/env python3
"""Prépare une mise à jour du site dans un clone du dépôt, puis l'archive à déposer sur le Mac mini Agents.
À lancer depuis la racine du clone. Rien n'est envoyé : la publication se fait sur le Mac mini.

  python3 site/outils/depot.py scores --modifs diff.txt --base <empreinte> --fin <empreinte> --maj <date ISO du relevé>
  python3 site/outils/depot.py actu --fiche fiche.json [--image fichier.webp] [--galerie a.webp b.webp]
  python3 site/outils/depot.py reglages --fichier reglages.json      (parties haut et bandeau, statuts des actualités)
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
    releve.ecrire(a.maj, N); c = chances.main(); D, al = donnees.fabriquer()
    cle = lambda r: (r['t'], r['d'], r['adv'], r['s'], r['r']); vus = {cle(r) for r in avant['resultats']}; neufs = [r for r in D['resultats'] if cle(r) not in vus]
    dates = {(m['t'], m['n']): m for m in avant['matchs'] if not m.get('ex')}; bouge = []
    for m in D['matchs']:
        o = dates.get((m['t'], m.get('n')))
        if o and (o['d'], o['h']) != (m['d'], m['h']): bouge.append(f"{m['t']} contre {m['adv']} : {o['d']} {o['h']} -> {m['d']} {m['h']}")
    print(json.dumps({'nouveaux_resultats': [phrase(D, r) for r in neufs], 'matchs_deplaces': bouge, 'chances': c, 'a_verifier': al, 'lignes_modifiees': len(set(N) - set(L))}, ensure_ascii=False, indent=1))


def copier_image(src, nom):
    b = open(src, 'rb').read()
    if b[:4] != b'RIFF' or b[8:12] != b'WEBP': fin(f'{src} : il faut une image webp (voir image.py)')
    shutil.copyfile(src, os.path.join(IMG, nom)); return nom


def actu(a):
    f = json.load(open(a.fiche, encoding='utf-8')); A = J('actus.json'); i = f.get('id') or fin('fiche sans identifiant')
    if a.image: f.setdefault('image', {})['fichier'] = copier_image(a.image, f'actu-{i}.webp')
    for n, g in enumerate(a.galerie or []): f['galerie'][n]['fichier'] = copier_image(g, f'actu-{i}-{n + 1}.webp')
    f.setdefault('galerie', []); f.setdefault('formeGalerie', ''); f.setdefault('lien', 'Voir la publication'); f.setdefault('statut', 'en ligne')
    vieux = [x for x in A if x['id'] == i]; A = [x for x in A if x['id'] != i] + [f]; A.sort(key=lambda x: x['date'], reverse=True); W('actus.json', A)
    print(('actualité remplacée : ' if vieux else 'actualité ajoutée : ') + f['titre'])


def reglages(a):
    f = json.load(open(a.fichier, encoding='utf-8')); R = J('reglages.json'); dits = []
    for k in ('haut', 'bandeau'):
        if k in f:
            n = dict(R[k], **{x: f[k][x] for x in R[k] if x in f[k]}) if k == 'haut' else f[k]
            if n != R[k]: R[k] = n; dits.append({'haut': 'haut de page', 'bandeau': 'bandeau vert'}[k])
    W('reglages.json', R)
    if f.get('statuts'):
        A = J('actus.json')
        for x in A:
            s = f['statuts'].get(x['id'])
            if s in ('en ligne', 'masquee') and s != x.get('statut', 'en ligne'): x['statut'] = s; dits.append(('remise en ligne : ' if s == 'en ligne' else 'masquée : ') + x['titre'])
        W('actus.json', A)
    print('modifié : ' + ', '.join(dits) if dits else 'rien à modifier')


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
    x = s.add_parser('reglages'); x.add_argument('--fichier', required=True)
    x = s.add_parser('archive'); x.add_argument('--message', required=True); x.add_argument('--sortie', required=True)
    a = p.parse_args(); {'scores': scores, 'actu': actu, 'reglages': reglages, 'archive': archive}[a.c](a)
