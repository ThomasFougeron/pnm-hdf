---
name: essm-scores
description: Mettre à jour les scores, classements, horaires et la course à la montée du site de l'ESSM Le Portel depuis la FFBB, pour toutes les équipes, via le Chrome du Mac mini Agents.
---

# Scores et classements du site ESSM

But : le site https://www.essm-leportel.fr/nouveau/ affiche les mêmes résultats, classements et horaires que la FFBB, pour les onze équipes. Réponds en français.

Commence par cloner le dépôt (`git clone -q https://github.com/ThomasFougeron/pnm-hdf` dans un dossier vide) et lis `site/skills/commun.md` : navigateur, publication, journal et limites y sont décrits et s'appliquent ici. Travaille depuis la racine du clone.

## 1. Relevé dans la page FFBB

Avec le Chrome du Mac mini Agents (deviceId `0cf84003-32c6-4514-adcd-9d2da5f44e0a`, aucun autre), ouvre https://competitions.ffbb.com/ligues/hdf/comites/0062/clubs/hdf0062008, puis avec `javascript_tool` :

```js
window.__etat = 'en cours'; import('https://www.essm-leportel.fr/site/outils/ffbb-extraire.js?t=' + Date.now()).then(() => { window.__etat = 'fini' }, e => { window.__etat = 'erreur : ' + e }); __etat
```

Attends une dizaine de secondes, puis :

```js
for (let i = 0; i < 35 && __etat === 'en cours'; i++) await new Promise(z => setTimeout(z, 1000)); [__etat, window.__resume || '', 'base ' + window.__base, 'fin ' + window.__fin]
```

Relance ce second appel tant que l'état est « en cours » (3 fois au plus). Il faut environ 20 secondes. Le résumé doit annoncer une vingtaine de poules et plus de 800 matchs. Si l'import est refusé, colle le contenu de `site/outils/ffbb-extraire.js` dans `javascript_tool`.

- « lignes modifiées 0 » : rien de neuf. Ligne « rien » au journal, fin.
- Sinon, lis les paquets deux par deux : `__paquets.slice(0, 2)`, `slice(2, 4)`… et recopie-les tels quels, dans l'ordre, dans un fichier `diff.txt` (une modification par ligne ; `\n` = fin de ligne). Ne corrige rien, ne reformate rien.

## 2. Application

```
python3 site/outils/depot.py scores --modifs diff.txt --base <base> --fin <fin> --maj <date du relevé, fin du résumé>
```

L'outil recalcule l'empreinte : si une ligne est mal recopiée, il s'arrête. Relis alors le paquet en cause et refais le fichier (deux essais au plus). S'il dit que le relevé en ligne n'est pas celui du dépôt, attends 10 minutes, refais un `git pull` et reprends à l'étape 1.

Il affiche les nouveaux résultats, les matchs déplacés, les chances de montée recalculées et les noms à vérifier (club ou salle jamais vus : mis en forme automatiquement, à signaler).

## 3. Publication et journal

Suis « Publier » de `commun.md`. Message : « Résultats du week-end du 9 janvier » ou « Match des U18 déplacé », selon le cas.
Ligne du journal : nombre de résultats, ceux de la Pré-Nationale et des U15 France nommés, matchs déplacés, noms à vérifier.
Termine par un résumé de cinq lignes au plus.

## Pièges connus

- Une poule retirée du site FFBB (phase finie) garde ses dernières données : normal, le résumé dit « gardées ».
- Un score 0-0 est une pénalité, pas un match nul.
- Les deux premières rencontres de la poule haute sont reprises de la première phase : l'outil ne les compte pas deux fois.
- La tâche du dimanche matin « PNM HDF » s'occupe de l'ancienne page, pas de ce site.
