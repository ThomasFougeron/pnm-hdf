---
name: essm-site
description: Gérer le site de l'ESSM Le Portel, appliquer les réglages de l'administration (bannière, bandeau, actualités), contrôler le site en ligne, ou faire une modification demandée par Thomas.
---

# Réglages et contrôle du site ESSM

But : ce que Thomas règle dans l'administration arrive sur https://www.essm-leportel.fr/nouveau/, et le site reste en bon état. Réponds en français.

Commence par cloner le dépôt (`git clone -q https://github.com/ThomasFougeron/pnm-hdf` dans un dossier vide) et lis `site/skills/commun.md` : publication, journal et limites y sont décrits et s'appliquent ici. Travaille depuis la racine du clone.

## 1. Réglages de l'administration

ToolSearch `select:mcp__claude-artifacts__db_list,mcp__claude-artifacts__db_get,mcp__claude-artifacts__db_write,mcp__claude-artifacts__read_asset`. Note l'heure UTC (`DEBUT`), puis `db_list` avec `as_file: true` sur l'artifact `07792562-75a8-47d3-bad2-c6a2367b65b0`, collections `reglages`, `campagnes`, `bandeaux`, `actus`.

```
python3 site/outils/depot.py admin --reglages <fichier> --campagnes <fichier> --bandeaux <fichier> --actus <fichier>
```

Mets `-` à la place d'un fichier seulement si `db_list` a répondu `count: 0` pour cette collection ; une erreur de lecture n'est pas une liste vide, dans ce cas arrête-toi.

L'outil affiche ce qui change et deux listes :
- `actualites_acceptees_a_ajouter` : pour chacune, `db_get actus/<id>` (champ `fiche`), `read_asset` avec l'identifiant de `image` (sans `/_blob/`), enregistre la fiche dans `fiche.json`, puis `python3 site/outils/depot.py actu --fiche fiche.json --image <fichier webp>`. Après publication constatée : `update actus/<id>` `{"statut": "en ligne", "souhait": {"__delete__": true}, "fiche": {"__delete__": true}}` avec `ifVersion`.
- `a_ecrire_dans_la_base_apres_publication` : à passer tel quel à `db_write`, une fois la publication constatée.

Puis « Publier » de `commun.md`. Rien n'a changé : pas d'archive.
Dans tous les cas où les réglages sont en ligne (ou étaient déjà appliqués), écris `applique: DEBUT` dans `etat/site`.

## 2. Contrôle du site

- `node site/outils/construire.mjs` n'est pas nécessaire : `python3 site/outils/verifier.py nouveau` contrôle le site publié dans le clone (pages, liens, images, données), et `python3 site/outils/controle.py` les données.
- `WebFetch` de https://www.essm-leportel.fr/nouveau/ : la page répond et nomme le prochain match de Pré-Nationale. Si l'adresse est refusée par l'outil, passe.
- Dernier relevé FFBB (première ligne de `site/donnees/ffbb.txt`) : plus de 8 jours en saison, signale-le.
- Archive refusée ou en échec : le dernier commit ne porte pas le message attendu alors qu'une ligne « déposé » figure au journal ; signale-le.
- Ménage : garde les 120 dernières lignes de `journal`, supprime les plus anciennes (avec `ifVersion`).

Journal : une ligne « ok » avec ce qui a été mis en ligne, « rien » si tout était déjà à jour, « erreur » avec le problème en clair.

## 3. Demandes de Thomas en conversation

- Bannière : `site/donnees/reglages.json` (mode, photo, titre, périodes) et `site/donnees/visuels.json` (catalogue). Nouvelle photo : joueur détouré sur fond transparent, webp de 1 400 px, nommée `une-<nom>.webp` dans `site/images/`, ajoutée à `photos` avec `nom`, `img`, `alt`, `h`, `hm`. Écris aussi `reglages/haut` dans l'administration, sinon le prochain passage remettrait l'ancien réglage. Ajoute la vignette correspondante dans la page d'administration.
- Équipe, coach, niveau : `site/donnees/equipes.json` et `site/gabarits/Equipe-<id>.html`. Nom ou sigle d'un club : `clubs.json`. Salle : `salles.json` (nom affiché) et `lieux.json` (identifiant Google Maps, clé « Salle, Ville » ; sans identifiant, l'itinéraire cherche la salle par son nom).
- Mise en page : `site/gabarits/`. Fabrique et regarde le résultat : `cd site && npm ci`, `node site/outils/construire.mjs /tmp/essai`, `python3 site/outils/verifier.py /tmp/essai`.
- Passage à l'adresse principale : `reglages.json`, partie `site`, seulement quand Thomas le demande, car cela remplace la page actuelle.
- Ne touche jamais au DNS, aux mails ni à OVH sans son accord explicite.
