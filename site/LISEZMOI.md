# Site de l'ESSM Le Portel

Adresse : https://www.essm-leportel.fr/. Le site est fabriqué dans `nouveau/` (à ne pas modifier à la main), puis mis en ligne à la racine par `.github/workflows/site.yml`.

- `gabarits/` : pages, styles et règles d'affichage. `images/`, `polices/`.
- `gabarits/affiche3d.js` : l'affiche du prochain match en 3D (three.js), chargée seulement en mode « Prochain match ». `affiche3d-formes.json` contient le contour du logo ESSM et les lettres « VS » : à refaire si le logo change.
- `donnees/` : relevé FFBB (`ffbb.txt`), clubs, salles, équipes, actualités, chances de montée, réglages.
- `outils/` : lecture de la FFBB et de Facebook, préparation des mises à jour (`depot.py`), contrôles, fabrication (`construire.mjs`).
- `mac-mini/` : publication automatique sur le Mac mini Agents, toutes les 5 minutes.
- `skills/` : ce que font les tâches planifiées de Claude.

Fabriquer : `cd site && npm ci && node outils/construire.mjs /tmp/essai && python3 outils/verifier.py /tmp/essai`.

Page d'une équipe : dans `donnees/equipes.json`, `coach`, `entrainements` (ex. « Mardi et jeudi, 17h30 à 19h ») et `photo` (fichier de `images/`) sont facultatifs ; un bloc vide n'est pas affiché.
