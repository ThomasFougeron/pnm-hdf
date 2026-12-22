# Site de l'ESSM Le Portel

Adresse provisoire : https://www.essm-leportel.fr/nouveau/ (dossier `nouveau/`, fabriqué, à ne pas modifier à la main).

- `gabarits/` : pages, styles et règles d'affichage. `images/`, `polices/`.
- `donnees/` : relevé FFBB (`ffbb.txt`), clubs, salles, équipes, actualités, chances de montée, réglages.
- `outils/` : lecture de la FFBB et de Facebook, préparation des mises à jour (`depot.py`), contrôles, fabrication (`construire.mjs`).
- `mac-mini/` : publication automatique sur le Mac mini Agents, toutes les 5 minutes.
- `skills/` : ce que font les tâches planifiées de Claude.

Fabriquer : `cd site && npm ci && node outils/construire.mjs /tmp/essai && python3 outils/verifier.py /tmp/essai`.
