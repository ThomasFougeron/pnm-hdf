# Site de l'ESSM Le Portel

Adresse : https://www.essm-leportel.fr/. Le site est fabriqué dans `nouveau/` (à ne pas modifier à la main), puis mis en ligne à la racine par `.github/workflows/site.yml`.

- `gabarits/` : pages, styles et règles d'affichage. `images/`, `polices/`.
- `gabarits/affiche3d.js` : l'affiche du prochain match en 3D (three.js), chargée seulement en mode « Prochain match ». `affiche3d-formes.json` contient le contour du logo ESSM et les lettres « VS » : à refaire si le logo change.
- `donnees/` : relevé FFBB (`ffbb.txt`), clubs, salles, équipes, actualités, chances de montée, réglages.
- `outils/` : lecture de la FFBB et de Facebook, préparation des mises à jour (`depot.py`), contrôles, fabrication (`construire.mjs`).
- `mac-mini/` : publication automatique sur le Mac mini Agents, toutes les 5 minutes.
- `skills/` : ce que font les tâches planifiées de Claude.

## La page Boutique

`donnees/boutique.json` : elle présente la boutique, qui est un programme à part sur https://boutique.essm-leportel.fr (hébergé chez o2switch, pas dans ce dépôt). Les ventes, les places et les billets se gèrent là-bas.
- Annoncer un article : l'ajouter à `annonces` avec `"etat": "brouillon"`, puis `"publiee"` quand tout est complet. Il disparaît seul après sa date.
- Ouvrir : `"ouverte": true`, une fois les vrais paiements ouverts dans la gestion de la boutique. Les boutons apparaissent.
- Voir les brouillons sans rien publier : `BOUTIQUE_ESSAI=1 node outils/construire.mjs /tmp/essai`.
- Jamais de clé Stripe ici : `verifier.py` bloque la publication s'il en trouve une.

Fabriquer : `cd site && npm ci && node outils/construire.mjs /tmp/essai && python3 outils/verifier.py /tmp/essai`.
