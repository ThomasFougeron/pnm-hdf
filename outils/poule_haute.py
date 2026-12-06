"""Classement de départ de la poule haute (poule d'accession) de PNM HdF, une fois la première phase terminée.

usage: python3 poule_haute.py <dossier_poules> <dossier_equipes> <sortie.json> <maintenant_iso>
Règlement PNM 2026-27, art. 2 : les 2 premiers de chaque poule ; les matchs déjà joués ne sont pas rejoués,
chaque équipe démarre donc avec ses deux matchs contre l'autre qualifié de sa poule.
Tant qu'il reste des matchs de première phase, n'écrit rien (et supprime une sortie périmée).
Affiche un résumé JSON.
"""
import json, os, sys, glob
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from classement import classer


def load(path):
    d = json.load(open(path))
    return d["data"] if isinstance(d, dict) and isinstance(d.get("data"), dict) else d


def main(pdir, edir, out, now):
    P = {p: load(os.path.join(pdir, f"{p}.json")) for p in "ABCD"}
    noms = {os.path.basename(f)[:-5].replace("equipes_", ""): load(f).get("court") for f in glob.glob(os.path.join(edir, "*.json"))}
    nom = lambda t: noms.get(t) or t
    restants = sum(1 for p in P.values() for m in p["matchs"] if not m.get("joue"))
    if restants:
        if os.path.exists(out): os.remove(out)
        print(json.dumps({"complet": False, "matchs_restants": restants}, ensure_ascii=False)); return
    qual, origine, reportes, remarques, sources = [], {}, [], [], {}
    for p in "ABCD":
        teams = [c["id"] for c in P[p]["classement"]]
        ordre, st, parfaites = classer(teams, P[p]["matchs"])
        ffbb = sorted(P[p]["classement"], key=lambda c: c["pos"])
        a_jour = all(c["j"] == st[c["id"]]["j"] for c in ffbb)
        if a_jour:
            top = [c["id"] for c in ffbb[:2]]; sources[p] = "ffbb"
            if top != ordre[:2]:
                remarques.append(f"Poule {p} : la FFBB classe {nom(top[0])} puis {nom(top[1])}, le recalcul donne "
                                 f"{nom(ordre[0])} puis {nom(ordre[1])} (forfait ou pénalité ?). Le classement FFBB fait foi.")
        else:
            top = ordre[:2]; sources[p] = "calcul"
            for g in parfaites:
                if set(g) & set(ordre[:3]) and not set(g) <= set(ordre[:2]):
                    remarques.append(f"Poule {p} : égalité parfaite entre {', '.join(nom(t) for t in g)}, à confirmer sur le classement FFBB.")
        for rang, t in enumerate(top, 1): origine[t] = {"poule": p, "rang": rang}
        qual += top
        reportes += [dict(m, poule=p) for m in P[p]["matchs"] if {m["eq1"], m["eq2"]} == set(top)]
    calc = [p for p in "ABCD" if sources[p] == "calcul"]
    if calc:
        remarques.insert(0, f"Classement FFBB pas encore à jour (poule{'s' if len(calc) > 1 else ''} {', '.join(calc)}) : "
                            "qualifiés calculés à partir des résultats, à confirmer.")
    reportes.sort(key=lambda m: m["date"])
    ordre, st, parfaites = classer(qual, reportes)
    equipes = [dict(id=t, pos=i, origine=origine[t], **st[t]) for i, t in enumerate(ordre, 1)]
    doc = {"calcule_le": now, "complet": True, "sources": sources, "equipes": equipes, "matchs": reportes,
           "matchs_restants_par_equipe": 12, "montees": 3, "remarques": remarques}
    json.dump(doc, open(out, "w"), ensure_ascii=False)
    print(json.dumps({"complet": True, "classement": [
        f"{e['pos']}. {nom(e['id'])} — {e['pts']} pts ({e['v']}-{e['d']}, {e['pm'] - e['pe']:+d}), "
        f"{'1er' if e['origine']['rang'] == 1 else '2e'} poule {e['origine']['poule']}" for e in equipes],
        "remarques": remarques}, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main(*sys.argv[1:5])
