#!/usr/bin/env python3
"""Planning des mises à jour automatiques, réglé dans l'administration.

Une plage = {"jours": [6], "de": "10:00", "a": "20:00", "toutes": 60}   jours : 0 dimanche … 6 samedi ; « toutes » en minutes, 0 = une seule fois à l'heure « de ».
  python3 site/outils/planning.py du scores <etat.json>          code 0 si un passage est dû maintenant, 3 sinon (relevé local du Mac mini)
  python3 site/outils/planning.py du calendrier <etat.json>      même chose pour le relevé complet des dates et horaires
  python3 site/outils/planning.py permis '<plages en JSON>'      dit OUI si un passage était prévu depuis moins de 45 minutes, NON sinon (tâches Claude)
"""
import json, os, re, sys
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
PARIS = ZoneInfo('Europe/Paris'); ICI = os.path.dirname(os.path.abspath(__file__)); FICHIER = os.path.join(ICI, '..', 'donnees', 'planning.json')
date_iso = lambda s: datetime.fromisoformat(re.sub(r'(\.\d+)?Z$', '+00:00', s))  # Python 3.9 ne lit pas le « Z » final
minutes = lambda h: int(h[:2]) * 60 + int(h[3:5])


def passages(plages, jour):
    """minutes de la journée où un passage est prévu ; jour : 0 dimanche … 6 samedi"""
    s = set()
    for p in plages:
        if jour not in p['jours']: continue
        d = minutes(p['de']); t = int(p.get('toutes') or 0)
        s |= set(range(d, minutes(p['a']) + 1, t)) if t and p.get('a') else {d}
    return sorted(s)


def verifier(P):
    pb = []
    for n, t in P.items():
        mini = 5 if n == 'scores' else 60
        if n not in ('scores', 'calendrier', 'actus', 'site') or not isinstance(t.get('plages'), list) or len(t['plages']) > 40: pb.append('planning : tâche ' + str(n)); continue
        for p in t['plages']:
            h = lambda v: isinstance(v, str) and re.match(r'([01]\d|2[0-3]):[0-5]\d$', v); f = int(p.get('toutes') or 0)
            if not (p.get('jours') and all(j in range(7) for j in p['jours']) and h(p.get('de')) and (f == 0 or (h(p.get('a')) and p['a'] > p['de'] and mini <= f <= 720 and (n == 'scores' or f % 60 == 0)))): pb.append(f'planning {n} : plage incorrecte {p}')
    return pb


def du(P, tache, maintenant, dernier, tolerance=20):
    """instant du passage dû le plus récent, ou None"""
    t = P.get(tache) or {}
    if not t.get('actif', True): return None
    minuit = maintenant.replace(hour=0, minute=0, second=0, microsecond=0)
    for m in reversed(passages(t.get('plages', []), (maintenant.weekday() + 1) % 7)):
        o = minuit + timedelta(minutes=m)
        if o <= maintenant: return o if maintenant - o <= timedelta(minutes=tolerance) and (dernier is None or dernier < o) else None
    return None


if __name__ == '__main__':
    m = datetime.now(PARIS)
    if sys.argv[1] == 'du':
        try: e = json.load(open(sys.argv[3]))
        except Exception: e = {}
        if e.get('pause') and date_iso(e['pause']) > m: sys.exit(3)
        o = du(json.load(open(FICHIER, encoding='utf-8')), sys.argv[2], m, date_iso(e['dernier']) if e.get('dernier') else None)
        sys.exit(0 if o else 3)
    if sys.argv[1] == 'permis':
        # une tâche Claude démarre avec quelques minutes de retard : on accepte 45 minutes, même en passant minuit
        pl = json.loads(sys.argv[2]); n = m.hour * 60 + m.minute; j = (m.weekday() + 1) % 7
        print('OUI' if any(-2 <= n - x <= 45 for x in passages(pl, j)) or any(n + 1440 - x <= 45 for x in passages(pl, (j - 1) % 7)) else 'NON')
