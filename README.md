# Chants d'oiseaux · spectre en direct

Projet d'étude : visualiser, identifier et apprendre à reconnaître les chants d'oiseaux,
en direct sur un téléphone, dans le navigateur.

**Page en ligne :** https://aptgetmams.github.io/chants-oiseaux/

## Ce que fait l'application

- **Visualiser** le son du micro, d'une vidéo ou d'un fichier : nuage 3D, spectrogramme, barres, radial.
- **Identifier** les espèces en direct avec le modèle BirdNET+ V3.0, sur le téléphone (aucun son envoyé) :
  plusieurs espèces à la fois, filtre géographique selon la position et la semaine, zone d'écoute
  (filtre de fréquences tracé au doigt sur le spectrogramme) pour isoler un oiseau dans un chœur.
- **Apprendre les types de chants** : pour chaque espèce, chant, cris, alarme, vol, jeunes,
  tambourinage…, avec une fiche explicative et des extraits de xeno-canto.

Le premier lancement de l'identification télécharge environ 78 Mo de modèles, gardés ensuite
dans le navigateur.

## Clé xeno-canto

Les extraits viennent de l'API v3 de xeno-canto, qui demande une clé personnelle (compte gratuit,
page *Account*). La clé se colle dans l'application et reste dans le navigateur : elle ne doit
jamais être ajoutée à ce dépôt public. Les sons mis en favori peuvent être exportés puis ajoutés
à `data/selection.json` : ils deviennent alors jouables par tout le monde, sans clé.

## Structure

- `index.html` : visualisation, réglages, interface d'identification
- `js/ident.js`, `js/id-worker.js`, `js/tap-worklet.js` : identification
- `js/chants.js` : bibliothèque et fiches de types de chants
- `data/especes.json` : 38 espèces communes de France ; `data/selection.json` : sons choisis
- `models/`, `vendor/` : modèles BirdNET+ et ONNX Runtime Web
- `tools/build_labels.py` : régénère les étiquettes à partir des fichiers officiels

Crédits et licences : voir [`licences/NOTICE.md`](licences/NOTICE.md).
