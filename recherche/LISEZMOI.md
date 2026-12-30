# Le carnet de recherche

On écrit dans les fichiers JSON et dans `introduction.md`. `node outils/carnet.mjs` les contrôle et refait `carnet-de-recherche.md`, qu'on ne corrige jamais à la main. **Tout ici est public : seulement des personnes décédées, et pas de relevés de bénévoles.**

| Fichier | Un élément contient |
|---|---|
| `actes.json` (`actes`) | `id`, `type`, `date` (« 1936-05-19 »), `date_affichee`, `lieu`, `titre`, `personnes` (`role`, `personne`), `transcription`, `francais`, `interet`, `doutes` (liste), `lecture` (`sûre`, `bonne`, `difficile`), `sources` (`registre`, `image`, `page`, `rang`, `lien`), `scans` (liste de fichiers dans `scans/`), `document_de_la_page` |
| `personnes.json` (`personnes`) | `id` (`martin-jean-m1654`), `prenom`, `nom`, `sexe`, `naissance`, `deces`, `lieux`, `variantes`, `note` |
| `filiations.json` (`filiations`) | `id`, `enfant`, `pere`, `mere`, `niveau` (`prouvé`, `probable`, `piste`, `écarté`), `actes`, `documents_de_la_page`, `confirme` |
| `filiations.json` (`rapprochements`) | `id`, `question`, `personne_a`, `personne_b`, `niveau`, `pour`, `contre`, `actes`, `documents_de_la_page`, `confirme`, `confirmation` (`date`), `consequence` |
| `pistes.json` (`pistes`) | `id`, `question`, `priorite` (`haute`, `moyenne`, `basse`), `statut`, `reponse_actuelle`, `candidats`, `indices_pour`, `indices_contre`, `actes_lus`, `documents_de_la_page`, `prochaines_etapes` (`texte`, `lien`) |
| `registres.json` (`registres`) | par identifiant : `depot`, `commune`, `cote` et `lien`, ou `periode_affichee` |
| `releves.json` | `pages_lues` (`registre`, `images`, `periode`, `note`) et `mentions` (`registre`, `scan`) |

`contradictions.md` s'écrit à la main : les versions qui se contredisent, celle qui est retenue et pourquoi, et les actes encore incomplets. **On n'efface jamais une version, on ajoute une ligne.**

`epoque.md` s'écrit à la main : les sources des dates de `donnees/histoire.json`, les lieux-dits et les curiosités.

`protestants.md` s'écrit à la main : ce qui est prouvé, possible ou seulement régional, et les registres des pasteurs à lire.

`pistes-nobles.md` s'écrit à la main : les notables rencontrés dans les actes, et ce qu'on sait de leur lien avec la famille.

Un élément de `scans/` est une image d'archive : la vérifier à l'œil avant de l'envoyer, marges comprises.
