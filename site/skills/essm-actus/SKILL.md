---
name: essm-actus
description: Ajouter au site de l'ESSM Le Portel les nouvelles publications de la page Facebook du club qui ont une image, avec un texte fidèle et la photo, via le Chrome du Mac mini Agents.
---

# Actualités du site ESSM depuis Facebook

But : les publications du club avec une image deviennent des actualités du site https://www.essm-leportel.fr/nouveau/. Le site montre les dix dernières. Réponds en français.

Commence par cloner le dépôt (`git clone -q https://github.com/ThomasFougeron/pnm-hdf` dans un dossier vide) et lis `site/skills/commun.md` : navigateur, publication, journal et limites y sont décrits et s'appliquent ici. Travaille depuis la racine du clone.

## 1. Lire la page

Avec le Chrome du Mac mini Agents (deviceId `0cf84003-32c6-4514-adcd-9d2da5f44e0a`, aucun autre), ouvre https://www.facebook.com/ESSMAssociationOfficiel et exécute avec `javascript_tool` le contenu de `site/outils/facebook-lire.js`. La page se lit sans compte. Une fenêtre de connexion apparaît, parfois avec un identifiant déjà rempli par le navigateur : le script la ferme avec sa croix ; ne remplis et n'envoie jamais ce formulaire.

Résultat : une ligne par publication (date, identifiants, nombre de photos, début du texte). Lis ensuite le texte entier de celles qui t'intéressent, 900 caractères à la fois : `__posts[0].slice(0, 900)`, `__posts[0].slice(900, 1800)`…
Moins de 3 publications lues : recharge et réessaie une fois, puis note l'erreur.

## 2. Trier

`python3 site/outils/depot.py connues` liste les actualités déjà en place avec leurs identifiants Facebook. Dans l'administration, `db_list actus` montre aussi celles qui attendent ou qui ont été refusées (`souhait: ignorer`). Garde une publication seulement si :
- elle a au moins une photo ou une affiche (pas une vidéo seule) ;
- elle vient du club, pas d'un partage (« partage de … ») ;
- elle date de moins de 10 jours ;
- aucun identifiant ni aucun sujet identique à la même date n'est déjà connu.
Rien à ajouter : ligne « rien » au journal, fin. Au plus 4 ajouts par passage, les plus récents.

## 3. Récupérer la photo

Pour chaque publication, ouvre https://www.facebook.com/photo/?fbid=<premier identifiant à chiffres>, attends 3 secondes, exécute le contenu de `site/outils/facebook-photo.js`, puis `computer` action `zoom` sur la région annoncée. La capture arrive en fichier (chemin « Image source » du résultat).
`python3 site/outils/image.py <capture> photo.webp` retire le fond magenta (`pip install pillow` si besoin). Regarde l'image : nette, entière, sans bouton de Facebook. Pour un album, une ou deux photos de plus suffisent (galerie), si elles apportent quelque chose.
Ne cherche pas à télécharger l'image autrement.

## 4. Écrire la fiche

```json
{
 "id": "derby-retour", "date": "2027-01-10", "cat": "seniors", "tags": ["Pré-Nationale", "Après-match"],
 "titre": "Titre court et concret", "chapo": "Une phrase qui dit l'essentiel.",
 "paragraphes": ["Deux à quatre paragraphes courts."],
 "image": {"alt": "Ce qu'on voit sur l'image", "cadrage": "50% 30%", "forme": "4 / 5"},
 "galerie": [{"alt": "…"}], "formeGalerie": "3 / 2",
 "facebook": "https://www.facebook.com/photo/?fbid=…", "lien": "Voir la publication", "sources": ["…"]
}
```

- `cat` : `seniors`, `jeunes` ou `club`. `tags` : 1 ou 2, le premier nomme l'équipe (Pré-Nationale, Régionale 2, Départementale 2, U18, U15 France, U15, U13, U11, U9, Baby) ou Vie du club, Sport Santé, Association, Programme.
- `forme` : `4 / 5` pour une affiche, `3 / 2` pour une photo, `16 / 9` pour un visuel large. `cadrage` : le point à garder visible (visage, titre de l'affiche).
- Liens permis dans le texte : `[texte](resultats.html)`, `(calendrier.html)`, `(course-a-la-montee.html)`, `(sport-sante.html)`, `(actu-<id>.html)` ou une adresse https. Gras : `**texte**`. Pas de HTML.
- Le texte dit la même chose que la publication, sans rien ajouter : ni score, ni nom, ni chiffre qui n'y figure pas ou qui n'est pas dans le relevé FFBB. Un score cité se vérifie dans le site.
- Ton du club : direct, chaleureux, phrases simples, tutoiement évité quand la publication vouvoie. Pas d'emoji, pas de majuscules criées, pas de superlatifs, pas de formule toute faite. La devise est « Vert et blanc, à l'âme et au grand cœur ».
- Ne nomme pas un enfant, même si la publication le fait.

## 5. En ligne ou en attente

Lis `reglages/actus` dans l'administration (`mode`, « prudent » par défaut) :
- `auto` : tout en ligne. `validation` : tout en attente. `prudent` : en attente dès qu'on reconnaît des enfants ou des adolescents sur l'image (équipes de jeunes, Baby, école de basket, fêtes), en ligne sinon. Dans le doute, en attente.

En ligne : `python3 site/outils/depot.py actu --fiche fiche.json --image photo.webp [--galerie b.webp]`, puis « Publier » de `commun.md`. Après publication constatée, réduis la photo à 360 px de large, `upload_asset` dans l'administration, et `set actus/<id>` `{"titre", "date", "statut": "en ligne", "image": "/_blob/…"}`.

En attente : rien dans le dépôt, qui est public. `upload_asset` de la photo entière dans l'administration (privée), puis `set actus/<id>` `{"titre", "chapo", "date", "statut": "attente", "raison": "On voit des enfants sur la photo.", "image": "/_blob/…", "fiche": {la fiche complète}}`. La tâche « Réglages et contrôle » la mettra en ligne si Thomas l'accepte.

## 6. Journal

Une ligne : les titres ajoutés, ceux qui attendent une validation, et pourquoi. Termine par un résumé court.
