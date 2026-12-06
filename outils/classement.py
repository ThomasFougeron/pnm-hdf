"""Classement à partir des scores réels, selon les Règlements Sportifs Généraux de la Ligue HDF (art. 19-20).

Points : 2 la victoire, 1 la défaite, 0 pour un forfait ou une pénalité (0-0 : pénalité pour les deux équipes,
20-0 : forfait). Équipes à égalité de points : nouveau classement sur leurs seules rencontres (points, différence,
points marqués), puis différence et points marqués sur l'ensemble des rencontres ; on reprend au premier critère
dès qu'une partie des équipes est départagée. Le tirage au sort n'est pas simulé : l'égalité parfaite est signalée.
"""


def points(s1, s2):
    if s1 == s2: return 0, 0
    if {s1, s2} == {20, 0}: return (2, 0) if s1 > s2 else (0, 2)
    return (2, 1) if s1 > s2 else (1, 2)


def stats(teams, matchs):
    g = set(teams)
    st = {t: dict(pts=0, j=0, v=0, d=0, pm=0, pe=0) for t in teams}
    for m in matchs:
        a, b = m["eq1"], m["eq2"]
        if a not in g or b not in g or m.get("s1") is None or m.get("s2") is None: continue
        pa, pb = points(m["s1"], m["s2"])
        for t, p, pour, contre in ((a, pa, m["s1"], m["s2"]), (b, pb, m["s2"], m["s1"])):
            s = st[t]; s["pts"] += p; s["j"] += 1; s["pm"] += pour; s["pe"] += contre
            if pour > contre: s["v"] += 1
            elif pour < contre: s["d"] += 1
    return st


def classer(teams, matchs):
    """Renvoie (ordre, stats générales, groupes restés à égalité parfaite)."""
    gen = stats(teams, matchs); parfaites = []

    def split(group, key):
        vals = sorted({key(t) for t in group}, reverse=True)
        return [[t for t in group if key(t) == v] for v in vals]

    def resolve(group):
        if len(group) == 1: return group
        h = stats(group, matchs)
        keys = []
        if len({h[t]["j"] for t in group}) == 1 and h[group[0]]["j"] > 0:  # même nombre de matchs entre elles
            keys += [lambda t: h[t]["pts"], lambda t: h[t]["pm"] - h[t]["pe"], lambda t: h[t]["pm"]]
        keys += [lambda t: gen[t]["pm"] - gen[t]["pe"], lambda t: gen[t]["pm"]]
        for key in keys:
            parts = split(group, key)
            if len(parts) > 1: return [t for part in parts for t in resolve(part)]
        parfaites.append(sorted(group)); return sorted(group)

    ordre = [t for part in split(list(teams), lambda t: gen[t]["pts"]) for t in resolve(part)]
    return ordre, gen, parfaites
