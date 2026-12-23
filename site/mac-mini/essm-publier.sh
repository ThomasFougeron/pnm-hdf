#!/bin/bash
# Publie le nouveau site de l'ESSM (https://www.essm-leportel.fr/nouveau/). Lancé par launchd sur le Mac mini Agents dès qu'une archive arrive, et toutes les minutes.
# 1. Prend l'archive déposée par les tâches Claude (~/Agents/essm-sortie/essm-maj.tgz) ou par le relevé des scores du Mac mini (essm-scores.tgz) : données et images seulement.
# 2. Contrôle les données, ajoute les logos manquants, refabrique le site, le vérifie, puis l'envoie sur GitHub.
# 3. Refabrique aussi le site quand site/ a changé sur GitHub. Ne touche jamais à la page PNM actuelle (index.html, essm.html, donnees/, outils/).
# Journal : ~/Agents/essm-sortie/publication.log ; dernier état : ~/Agents/essm-sortie/etat.json
set -uo pipefail
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin" LANG=fr_FR.UTF-8 LC_ALL=fr_FR.UTF-8 PYTHONDONTWRITEBYTECODE=1
SORTIE="${ESSM_SORTIE:-$HOME/Agents/essm-sortie}"; DEPOT="${ESSM_DEPOT:-$HOME/Agents/essm-site}"; ARCHIVE="$SORTIE/essm-maj.tgz"; [ -f "$ARCHIVE" ] || ARCHIVE="$SORTIE/essm-scores.tgz"; VERROU="$SORTIE/.verrou"
mkdir -p "$SORTIE"
if ! mkdir "$VERROU" 2>/dev/null; then
  # verrou oublié depuis plus de 30 minutes : on le reprend
  [ -n "$(find "$VERROU" -maxdepth 0 -mmin +30 2>/dev/null)" ] || exit 0
fi
TMP=$(mktemp -d); trap 'rm -rf "$TMP"; rmdir "$VERROU" 2>/dev/null' EXIT
g() { git -C "$DEPOT" "$@"; }
dit() { echo "$(date '+%Y-%m-%d %H:%M:%S') $*" >>"$SORTIE/publication.log"; }
etat() { python3 -c 'import json,sys,datetime; json.dump({"date":datetime.datetime.now().astimezone().isoformat(timespec="seconds"),"etat":sys.argv[1],"detail":sys.argv[2]},open(sys.argv[3],"w"),ensure_ascii=False)' "$1" "$2" "$SORTIE/etat.json"; }
refus() { dit "REFUS : $1"; etat refus "$1"; [ -f "$ARCHIVE" ] && mv "$ARCHIVE" "$SORTIE/refuse-$(date +%Y%m%d-%H%M%S).tgz"; g reset -q --hard origin/main; g clean -qfd site nouveau; exit 1; }
# échec : l'archive reste en place et on réessaie ; au troisième échec de suite, elle est mise de côté
echec() { local n=0; [ -f "$ARCHIVE" ] && { n=$(( $(cat "$SORTIE/.essais" 2>/dev/null || echo 0) + 1 )); echo "$n" >"$SORTIE/.essais"; }; [ "$n" -lt 3 ] || { rm -f "$SORTIE/.essais"; refus "trois échecs de suite, le dernier : $1"; }; dit "ÉCHEC : $1"; etat echec "$1"; g reset -q --hard origin/main; g clean -qfd site nouveau; exit 1; }

g fetch -q origin 2>>"$SORTIE/publication.log" || { dit "GitHub injoignable, nouvel essai dans une minute"; exit 0; }
g reset -q --hard; g clean -qfd site nouveau; g checkout -q -B main origin/main && g reset -q --hard origin/main || echec "dépôt local inutilisable"

MESSAGE=""
if [ -f "$ARCHIVE" ]; then
  t1=$(wc -c <"$ARCHIVE"); sleep 2; t2=$(wc -c <"$ARCHIVE"); [ "$t1" = "$t2" ] || exit 0
  [ "$t2" -lt 40000000 ] || refus "archive trop grosse"
  tar -tzf "$ARCHIVE" >"$TMP/liste" 2>/dev/null || refus "archive illisible"
  if grep -Ev '^(base\.txt|message\.txt|site/donnees/[a-z]+\.(txt|json)|site/images/[a-z0-9][a-z0-9-]*\.webp)$' "$TMP/liste" | grep -q .; then refus "l'archive contient autre chose que des données et des images"; fi
  if tar -tvzf "$ARCHIVE" | grep -qv '^-'; then refus "l'archive contient autre chose que des fichiers ordinaires"; fi
  mkdir "$TMP/a"; tar -xzf "$ARCHIVE" -C "$TMP/a" || refus "archive illisible"
  BASE=$(head -c 40 "$TMP/a/base.txt" 2>/dev/null | tr -cd '0-9a-f'); MESSAGE=$(head -n 1 "$TMP/a/message.txt" 2>/dev/null | cut -c1-150)
  g cat-file -e "$BASE^{commit}" 2>/dev/null || refus "point de départ inconnu"
  # un fichier modifié entre-temps par une autre tâche n'est jamais écrasé
  while read -r f; do case "$f" in site/*) g diff --quiet "$BASE" origin/main -- "$f" || refus "$f a changé depuis la préparation, à refaire à partir du dépôt à jour";; esac; done <"$TMP/liste"
  cp -R "$TMP/a/site/." "$DEPOT/site/" || refus "copie impossible"
fi

ARBRE=$(g rev-parse HEAD:site 2>/dev/null) || echec "dossier site absent du dépôt"
FAIT=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1])).get("site",""))' "$DEPOT/nouveau/version.json" 2>/dev/null)
[ -n "$MESSAGE" ] || [ "$ARBRE" != "$FAIT" ] || exit 0

cd "$DEPOT" || exit 1
CTRL=$(python3 site/outils/controle.py 2>&1) || refus "données incorrectes : $(echo "$CTRL" | head -5 | tr '\n' ' ')"
NEUF=$(python3 site/outils/nouveautes.py 2>&1) || echec "nouveaux clubs : $NEUF"
CLEF=$(shasum -a 256 site/package-lock.json | cut -d' ' -f1)
if [ "$(cat site/node_modules/.clef 2>/dev/null)" != "$CLEF" ]; then
  (cd site && npm ci --no-audit --no-fund >"$TMP/npm" 2>&1) || echec "installation des outils : $(tail -3 "$TMP/npm" | tr '\n' ' ')"; echo "$CLEF" >site/node_modules/.clef
fi
node site/outils/construire.mjs >"$TMP/fab" 2>&1 || echec "fabrication : $(tail -4 "$TMP/fab" | tr '\n' ' ')"
VERIF=$(python3 site/outils/verifier.py nouveau 2>&1) || echec "site fabriqué incorrect : $(echo "$VERIF" | head -5 | tr '\n' ' ')"
g add -A site
python3 -c 'import json,sys; json.dump({"site":sys.argv[1]},open("nouveau/version.json","w"))' "$(g write-tree --prefix=site/)"
g add -A nouveau
# ceinture et bretelles : rien d'autre que site/ et nouveau/ ne part
g diff --cached --name-only | grep -Ev '^(site|nouveau)/' | grep -q . && echec "un fichier hors du nouveau site a été modifié"
if g diff --cached --quiet; then dit "rien à publier"; etat inchange "$VERIF"; [ -f "$ARCHIVE" ] && mv "$ARCHIVE" "$SORTIE/traite-$(date +%Y%m%d-%H%M%S).tgz"; exit 0; fi
g -c user.name=Claude -c user.email=noreply@anthropic.com commit -q -m "${MESSAGE:-Nouveau site refabriqué}" || echec "enregistrement impossible"
if ! g push -q origin HEAD:main 2>>"$SORTIE/publication.log"; then
  g fetch -q origin && g -c user.name=Claude -c user.email=noreply@anthropic.com rebase -q origin/main 2>>"$SORTIE/publication.log" && g push -q origin HEAD:main 2>>"$SORTIE/publication.log" || { g rebase --abort 2>/dev/null; echec "envoi sur GitHub impossible, nouvel essai dans une minute"; }
fi
rm -f "$SORTIE/.essais"; dit "publié : ${MESSAGE:-Nouveau site refabriqué} ($(g rev-parse --short HEAD)) ; $VERIF ; $NEUF"; etat publie "${MESSAGE:-Nouveau site refabriqué} ; $VERIF"
[ -f "$ARCHIVE" ] && mv "$ARCHIVE" "$SORTIE/traite-$(date +%Y%m%d-%H%M%S).tgz"
ls -1t "$SORTIE"/traite-*.tgz 2>/dev/null | tail -n +16 | while read -r f; do rm -f "$f"; done
tail -n 2000 "$SORTIE/publication.log" >"$TMP/log" && cat "$TMP/log" >"$SORTIE/publication.log"
exit 0
