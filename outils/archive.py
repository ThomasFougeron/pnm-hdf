"""Prépare l'archive que le Mac mini publiera sur GitHub (une exécution planifiée ne peut pas pousser elle-même).

usage: python3 outils/archive.py "<message de commit>" <sortie.tgz>
L'archive contient donnees/, index.html et message.txt. Elle est déposée par la tâche dans le dossier
~/Agents/pnm-sortie du Mac mini, où outils/mac-mini/pnm-publier.sh la publie.
"""
import io, os, sys, tarfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def main(message, out):
    os.makedirs(os.path.dirname(os.path.abspath(out)) or ".", exist_ok=True)
    with tarfile.open(out, "w:gz") as t:
        t.add(os.path.join(ROOT, "donnees"), arcname="donnees")
        t.add(os.path.join(ROOT, "index.html"), arcname="index.html")
        data = (message.strip().splitlines() or ["Mise à jour"])[0].encode("utf-8") + b"\n"
        info = tarfile.TarInfo("message.txt"); info.size = len(data)
        t.addfile(info, io.BytesIO(data))
    with tarfile.open(out) as t:
        print(out, os.path.getsize(out), "octets |", len(t.getnames()), "entrées")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
