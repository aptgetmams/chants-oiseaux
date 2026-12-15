# Crédits et licences

Projet d'étude non commercial. Ce fichier indique d'où vient chaque élément du dépôt
et sous quelle licence il est republié.

| Élément | Origine | Licence |
|---|---|---|
| `index.html`, `js/`, `data/especes.json`, `tools/` | Écrits pour ce projet | MIT |
| `js/ident.js` : regroupement des fenêtres et filtre géographique adaptatif | Repris de [birdnet-team/real-time-pwa](https://github.com/birdnet-team/real-time-pwa), `public/js/birdnet/post-process.js` (porté de BirdNET Live) | MIT, Copyright (c) 2025-2026 BirdNET-Team (voir `real-time-pwa-MIT-LICENSE.txt`) |
| `models/v3/birdnetplus-v3.0-global10k-fp16-bnl.onnx` | BirdNET+ V3.0 Global 10K FP16 BNL, de [birdnet-team/birdnet-live-app](https://github.com/birdnet-team/birdnet-live-app) au commit `c61c2ba5036d73f102cca9b54557184aee7dedab`, fichier inchangé (SHA-256 `fa5611f5…d1231`) | Apache 2.0 (voir `BirdNET-MODEL_LICENSE.txt`) et politique d'usage responsable (`BirdNET-ACCEPTABLE_USE.md`) |
| `models/v3/labels.json` | Étiquettes, coefficients et noms français tirés des fichiers `…_Labels.csv`, `…_ScoreBlacklist.json` et `taxonomy.csv` du même commit, réorganisés | Apache 2.0 |
| `models/geo/birdnetplus-geomodel-v4.0-global17k-int8.onnx` | BirdNET+ Geomodel V4.0, [release v4.0](https://github.com/birdnet-team/geomodel/releases/tag/v4.0) de birdnet-team/geomodel, fichier inchangé (SHA-256 `2fb2e30c…6641`) | Apache 2.0, avec politique d'usage responsable |
| `models/geo/index.json` | Correspondance entre les sorties du géomodèle et les étiquettes du modèle de sons | Apache 2.0 |
| `vendor/onnxruntime-web/` | [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) 1.30.0 (npm `onnxruntime-web`) | MIT, Copyright (c) Microsoft Corporation |
| Photos des espèces | Chargées en direct depuis l'API de taxonomie de BirdNET ; auteur, licence et source affichés sous chaque photo | Licence propre à chaque photo |
| Extraits sonores et sonagrammes | Chargés en direct depuis [xeno-canto](https://xeno-canto.org) ; auteur et licence affichés sous chaque son | Licence Creative Commons propre à chaque enregistrement |

Cette application n'est ni BirdNET ni un produit du Cornell Lab of Ornithology ou de la
TU Chemnitz ; elle utilise leurs modèles publiés. Les détections sont des probabilités :
elles peuvent contenir des erreurs et doivent être vérifiées avant toute utilisation
scientifique.

Citation des modèles : Kahl, S., Wood, C. M., Eibl, M., & Klinck, H. (2021). BirdNET: A deep
learning solution for avian diversity monitoring. Ecological Informatics, 61, 101236.
