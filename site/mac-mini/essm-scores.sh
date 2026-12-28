#!/bin/bash
# Relève les scores de l'ESSM sur le site de la FFBB, sans Claude, aux heures choisies dans l'administration. Lancé chaque minute par launchd
# sur le Mac mini Agents ; ne fait rien tant qu'aucun passage n'est dû. La mise en ligne passe par essm-publier.sh et ses contrôles.
# Journal : ~/Agents/essm-sortie/scores.log ; dernier passage : scores-etat.json. Essai immédiat : essm-scores.sh maintenant
set -uo pipefail
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin" LANG=fr_FR.UTF-8 LC_ALL=fr_FR.UTF-8 PYTHONDONTWRITEBYTECODE=1
A="$HOME/Agents"; SORTIE="$A/essm-sortie"; DEPOT="$A/essm-releve"; ETAT="$SORTIE/scores-etat.json"; VERROU="$SORTIE/.verrou-scores"; OPTIONS=()
dit() { echo "$(date '+%Y-%m-%d %H:%M:%S') $*" >>"$SORTIE/scores.log"; }
if [ "${1:-}" = "maintenant" ]; then OPTIONS=(--complet)
else
  PLAN="$A/essm-site/site/outils/planning.py"
  # dates et horaires : aux heures de la plage « calendrier », tout est relu ; rien n'est publié si rien n'a changé
  if python3 "$PLAN" du calendrier "$ETAT" >/dev/null 2>&1; then OPTIONS=(--complet --discret)
  else
    ERR=$(python3 "$PLAN" du scores "$ETAT" 2>&1); C=$?
    [ "$C" = 3 ] && exit 0
    # planning illisible : on le dit dans le journal, une fois par heure
    if [ "$C" != 0 ]; then [ -n "$(find "$SORTIE/.planning-ko" -mmin -60 2>/dev/null)" ] || { dit "PLANNING ILLISIBLE : $(echo "$ERR" | tail -1)"; touch "$SORTIE/.planning-ko"; }; exit 1; fi
  fi
fi
if ! mkdir "$VERROU" 2>/dev/null; then [ -n "$(find "$VERROU" -maxdepth 0 -mmin +20 2>/dev/null)" ] || exit 0; fi
trap 'rmdir "$VERROU" 2>/dev/null' EXIT
# un relevé attend encore d'être publié : on le laisse passer d'abord
if [ -f "$SORTIE/essm-scores.tgz" ]; then dit "relevé précédent pas encore publié"; "$A/bin/essm-publier.sh"; exit 0; fi
# le relevé précédent a laissé ses fichiers dans la copie de travail : on repart toujours du dépôt
git -C "$DEPOT" fetch -q origin 2>>"$SORTIE/scores.log" || { dit "GitHub injoignable"; exit 0; }
git -C "$DEPOT" reset -q --hard && git -C "$DEPOT" clean -qfd site && git -C "$DEPOT" checkout -q -B main origin/main 2>>"$SORTIE/scores.log" || { dit "copie de travail inutilisable"; exit 1; }
dit "$(node "$DEPOT/site/outils/scores-local.mjs" --sortie "$SORTIE" ${OPTIONS[@]+"${OPTIONS[@]}"} 2>&1 | tr '\n' ' ' | cut -c1-900)"
[ -f "$SORTIE/essm-scores.tgz" ] && "$A/bin/essm-publier.sh"
tail -n 3000 "$SORTIE/scores.log" >"$SORTIE/.log" && mv "$SORTIE/.log" "$SORTIE/scores.log"
exit 0
