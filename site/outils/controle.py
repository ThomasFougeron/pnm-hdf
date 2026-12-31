#!/usr/bin/env python3
"""Contrôle les données du site avant toute publication. usage : python3 site/outils/controle.py   (code de sortie 1 si problème)"""
import json, os, re, sys
sys.dont_write_bytecode = True
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ICI)
import releve, planning
DON = os.path.join(ICI, '..', 'donnees'); IMG = os.path.join(ICI, '..', 'images')
J = lambda n: json.load(open(os.path.join(DON, n), encoding='utf-8'))
DATE = re.compile(r'20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$'); LIEN = re.compile(r'(https://[^\s"<>]+|mailto:[^\s"<>]+|[a-z0-9-]+\.html(#[a-z-]+)?)$')
MODES = ['auto', 'equipe', 'match', 'victoire', 'tribune', 'sport-sante']; VERBATIM = re.compile(r'[<>]|javascript:|\{\{', re.I)


def verifier():
    pb = []; dit = lambda ok, m: None if ok else pb.append(m)
    txt = lambda v, n, mx, mn=1: dit(isinstance(v, str) and mn <= len(v) <= mx and not VERBATIM.search(v), f'{n} : texte absent, trop long (plus de {mx}) ou caractères interdits')
    lien = lambda v, n: dit(isinstance(v, str) and LIEN.match(v), f'{n} : lien refusé')
    # relevé
    try:
        F = releve.relire(); eq = J('equipes.json')['competitions']
        dit(len(F['poules']) >= 15, 'relevé FFBB : moins de 15 poules'); dit(any(p['comp'] == 'pnm' for p in F['poules']), 'relevé FFBB : Pré-Nationale absente')
        for p in F['poules']:
            dit(p['comp'] in eq, 'compétition sans équipe du club : ' + p['comp']); dit(len(p['cl']) >= 3 or not any(m[4] is not None for m in p['ms']), f"poule {p['id']} : classement vide")
            for m in p['ms']: dit(DATE.match(m[1][:10]) and all(x is None or 0 <= x <= 250 for x in m[4:6]) and (m[4] is None) == (m[5] is None), f"poule {p['id']} : match incohérent {m[:6]}")
    except Exception as e: pb.append(f'relevé FFBB illisible : {e}')
    # actualités
    ids = set(); A = J('actus.json')
    dit(len([a for a in A if a.get('statut', 'en ligne') == 'en ligne']) >= 1, 'aucune actualité en ligne')
    for a in A:
        n = 'actu ' + str(a.get('id')); dit(re.match(r'[a-z0-9][a-z0-9-]{1,40}$', str(a.get('id'))) and a['id'] not in ids, n + ' : identifiant incorrect ou en double'); ids.add(a.get('id'))
        dit(DATE.match(str(a.get('date'))), n + ' : date'); dit(a.get('cat') in ('seniors', 'jeunes', 'club'), n + ' : rubrique'); dit(1 <= len(a.get('tags', [])) <= 3, n + ' : étiquettes')
        for t in a.get('tags', []): txt(t, n + ' étiquette', 26)
        txt(a.get('titre'), n + ' titre', 90); txt(a.get('chapo'), n + ' accroche', 260); dit(len(a.get('paragraphes', [])) <= 8, n + ' : trop de paragraphes')
        for t in a.get('paragraphes', []) + [a.get('chapo', '')]:
            txt(t, n + ' paragraphe', 900)
            for u in re.findall(r'\]\(([^)]*)\)', t): lien(u, n)
        dit(str(a.get('facebook', '')).startswith('https://www.facebook.com/'), n + ' : lien Facebook'); dit(a.get('statut', 'en ligne') in ('en ligne', 'masquee'), n + ' : statut')
        dit(a.get('image', {}).get('forme') in ('4 / 5', '3 / 2', '16 / 9', '1 / 1'), n + ' : forme de l’image'); dit(re.match(r'\d{1,3}% \d{1,3}%$', a.get('image', {}).get('cadrage', '')), n + ' : cadrage'); dit(len(a.get('galerie', [])) <= 4, n + ' : galerie')
        for x in [a.get('image', {})] + a.get('galerie', []): image(x.get('fichier'), n, dit); txt(x.get('alt'), n + ' description de l’image', 200)
    # réglages
    R = J('reglages.json'); V = J('visuels.json'); h = R['haut']
    dit(h['mode'] in MODES, 'haut de page : mode inconnu'); dit(h['photo'] in V['photos'], 'haut de page : photo inconnue'); txt(h['l1'], 'haut de page, ligne 1', 18); txt(h['l2'], 'haut de page, ligne 2', 18)
    dit(0 <= h['joursVictoire'] <= 14 and 0 <= h['joursMatch'] <= 14, 'haut de page : nombre de jours')
    EQ = {e['id'] for e in J('equipes.json')['equipes']} | {'toutes'}; dit(h.get('equipe', 'pnm') in EQ, 'haut de page : équipe inconnue')
    for c in h['campagnes']:
        m = c.get('match'); dit(c.get('equipe', 'pnm') in EQ and (m is None or (c.get('equipe', 'toutes') != 'toutes' and re.match(r'\d{1,8}$', str(m.get('n'))) and DATE.match(str(m.get('d'))) and 1 <= len(str(m.get('adv'))) <= 80)), f'période programmée, équipe ou match incorrect : {c}')
        dit(c['visuel'] in MODES[1:] and DATE.match(c['debut']) and DATE.match(c['fin']) and c['debut'] <= c['fin'], f'campagne incorrecte : {c}')
    for b in h.get('annonces', []):
        m = b.get('match') or {}; txt(b['texte'], 'annonce sous un match', 140); txt(b['bouton'], "bouton de l'annonce", 24); lien(b['lien'], 'annonce sous un match')
        dit(b.get('equipe') in EQ - {'toutes'} and re.match(r'\d{1,8}$', str(m.get('n'))) and DATE.match(str(m.get('d'))) and 1 <= len(str(m.get('adv'))) <= 80, 'annonce : équipe ou match incorrect'); dit(DATE.match(b['debut']) and DATE.match(b['fin']) and b['debut'] <= b['fin'], 'annonce : dates')
    for b in R['bandeau']: txt(b['texte'], 'bandeau', 120); txt(b['bouton'], 'bouton du bandeau', 24); lien(b['lien'].replace('.dc.html', '.html').lower(), 'bandeau'); dit(DATE.match(b['debut']) and DATE.match(b['fin']) and b['debut'] <= b['fin'], 'bandeau : dates')
    for p in list(V['photos'].values()): image(p['img'], 'photo du haut', dit)
    pb += planning.verifier(J('planning.json'))
    for n, c in J('clubs.json').items():
        txt(c['nom'], 'club ' + n, 60)
        if c['logo']: image(c['logo'], 'club ' + n, dit)
    return pb


def image(f, n, dit):
    ok = isinstance(f, str) and re.match(r'[a-z0-9][a-z0-9-]*\.(webp|png)$', f) and os.path.exists(os.path.join(IMG, f))
    dit(ok, f'{n} : image absente ou mal nommée ({f})')
    if ok and f.endswith('.webp'):
        b = open(os.path.join(IMG, f), 'rb').read(); dit(b[:4] == b'RIFF' and b[8:12] == b'WEBP' and len(b) < 900000, f'{n} : {f} n’est pas une image webp de moins de 900 Ko')


if __name__ == '__main__':
    pb = verifier(); print('\n'.join(pb) if pb else 'données correctes'); sys.exit(1 if pb else 0)
