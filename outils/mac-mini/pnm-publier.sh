#!/bin/bash
# Publie sur GitHub la mise à jour PNM déposée par la tâche planifiée Claude.
# La tâche dépose ~/Agents/pnm-sortie/pnm-maj.tgz (donnees/, index.html, message.txt) ;
# ce script, lancé toutes les 5 minutes par launchd, l'applique au clone ~/Agents/pnm-hdf et pousse.
# Journal : ~/Agents/pnm-sortie/publication.log
set -euo pipefail
DEPOT_SORTIE="${PNM_SORTIE:-$HOME/Agents/pnm-sortie}"
DEPOT="${PNM_DEPOT:-$HOME/Agents/pnm-hdf}"
ARCHIVE="$DEPOT_SORTIE/pnm-maj.tgz"
[ -f "$ARCHIVE" ] || exit 0
exec >>"$DEPOT_SORTIE/publication.log" 2>&1
echo "=== $(date '+%Y-%m-%d %H:%M:%S') archive trouvée"

# archive encore en cours de copie : on repassera
t1=$(wc -c <"$ARCHIVE"); sleep 5; t2=$(wc -c <"$ARCHIVE")
[ "$t1" = "$t2" ] || { echo "archive en cours d'écriture, nouvel essai au prochain passage"; exit 0; }

# n'accepter que donnees/…, index.html et message.txt
if tar -tzf "$ARCHIVE" | grep -Ev '^(donnees(/[A-Za-z0-9_.-]+)*/?|index\.html|message\.txt)$' | grep -q .; then
  echo "REFUS : l'archive contient autre chose que donnees/, index.html et message.txt"
  mv "$ARCHIVE" "$DEPOT_SORTIE/refuse-$(date +%Y%m%d-%H%M%S).tgz"; exit 1
fi
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
tar -xzf "$ARCHIVE" -C "$TMP"
[ -d "$TMP/donnees" ] && [ -f "$TMP/index.html" ] || { echo "REFUS : archive incomplète"; mv "$ARCHIVE" "$DEPOT_SORTIE/refuse-$(date +%Y%m%d-%H%M%S).tgz"; exit 1; }
MESSAGE=$(head -n 1 "$TMP/message.txt" 2>/dev/null || true); [ -n "$MESSAGE" ] || MESSAGE="Mise à jour PNM"

git -C "$DEPOT" fetch -q origin
git -C "$DEPOT" checkout -q -B main origin/main
git -C "$DEPOT" reset -q --hard origin/main
rm -rf "$DEPOT/donnees"
cp -R "$TMP/donnees" "$DEPOT/donnees"
cp "$TMP/index.html" "$DEPOT/index.html"
git -C "$DEPOT" add donnees index.html
if git -C "$DEPOT" diff --cached --quiet; then
  echo "rien à publier (déjà à jour)"
else
  git -C "$DEPOT" -c user.name=Claude -c user.email=noreply@anthropic.com commit -q -m "$MESSAGE"
  git -C "$DEPOT" push -q origin HEAD:main
  echo "publié : $MESSAGE ($(git -C "$DEPOT" rev-parse --short HEAD))"
fi
mv "$ARCHIVE" "$DEPOT_SORTIE/traite-$(date +%Y%m%d-%H%M%S).tgz"
# ne garder que les 8 dernières archives traitées
ls -1t "$DEPOT_SORTIE"/traite-*.tgz 2>/dev/null | tail -n +9 | while read -r f; do rm -f "$f"; done
