# Généalogie Bretouze

Une page pour explorer l'arbre, les actes, les lieux et l'histoire de la famille Bretouze. Point de départ : le mariage de Gilbert Bretouze, le 10 mars 1962 à La Baume-Cornillane (Drôme). Son épouse n'est pas nommée.

> **Ce dépôt est public.** Tout ce qu'on y envoie est lisible par tous, et reste dans l'historique même après suppression. Voir « Les règles ».

| Dossier | Contenu |
|---|---|
| `donnees/` | L'arbre au format GEDCOM (`arbre.ged`) et tout ce que la page raconte, en JSON |
| `images/` | Actes, photos et cartes anciennes |
| `interface/` | Le dessin et le comportement de la page. Rien n'y est propre à une famille |
| `recherche/` | Le carnet de recherche : actes lus, filiations, pistes |
| `outils/` | Vérifier, ranger, publier, refaire le carnet, fabriquer une carte ou une vue « avant et après » |
| `FORMAT.md` | Le mode d'emploi des données |
| `CLAUDE.md` | Les consignes que Claude lit avant de travailler ici |

## Premiers pas

Il faut Node.js 20.12 ou plus récent. Rien d'autre à installer (sauf Python et Pillow pour fabriquer une nouvelle carte).

```sh
node outils/verifie.mjs      # cherche les erreurs
python3 -m http.server 8000  # puis ouvrir http://localhost:8000
```

Ouvrir `index.html` d'un double-clic ne suffit pas : le navigateur refuse alors de lire les données.

## La suite de la recherche

Les premières pistes sont dans [recherche/carnet-de-recherche.md](recherche/carnet-de-recherche.md) :

1. L'acte de mariage de 1936, à la mairie de Montoison : il nomme les parents des deux époux.
2. L'acte de naissance de Martial, en 1912 à la mairie de Livron-sur-Drôme, avec ses mentions marginales.

Ces deux actes ont plus de 75 ans : on peut en demander la copie intégrale. Pour les générations d'avant, les [Archives départementales de la Drôme](https://archives.ladrome.fr/) mettent des registres en ligne. Les années couvertes pour Livron et Montmeyran n'ont pas été vérifiées.

## Importer un GEDCOM

Le dépôt étant public, **ne jamais envoyer un export brut**.

1. Dans le logiciel ou sur le site d'origine, exporter seulement les personnes décédées, sans notes ni médias.
2. Relire le fichier **avant** de le copier dans le dépôt : aucun vivant, aucun courriel, aucune adresse.
3. Remplacer `donnees/arbre.ged`. Les lieux s'écrivent « hameau, commune, département, région, pays ».
4. `node outils/verifie.mjs --gens` donne les identifiants. Mettre le couple de départ dans `racine`, dans `donnees/familles.json`.
5. Relancer `node outils/verifie.mjs` jusqu'à « Tout se tient ».

Un export remplace tout l'arbre : après le premier import, ajouter les personnes à la main.

## Modifier

1. Modifier les fichiers de `donnees/`, en suivant `FORMAT.md`.
2. `node outils/verifie.mjs`
3. `node outils/range.mjs` remet les fichiers en page.
4. Envoyer sur `main`.

Le carnet se refait avec `node outils/carnet.mjs`, après une modification des fichiers de `recherche/`.

## Mettre le site en ligne (pas encore activé)

Un seul dépôt suffit. Le fichier `.github/workflows/pages.yml` prépare la version filtrée avec `outils/publie.mjs` et la met sur GitHub Pages. Il ne se lance qu'à la main.

1. Dans les réglages du dépôt, « Pages », choisir la source « GitHub Actions ».
2. Dans l'onglet « Actions », lancer « Mettre le site en ligne ».

## Les règles

- **Seulement des personnes décédées.** `verifie.mjs` refuse un arbre qui contient une personne peut-être en vie (sans date de décès et née depuis moins de 110 ans). Si le décès est certain mais sans date, écrire `"vivant": false` dans `donnees/personnes.json`.
- **Pas de GEDCOM brut, de relevés de bénévoles** (associations, index payants), **de clé, de mot de passe ni de courriel.**
- **Une image se vérifie à l'œil** : le programme ne lit pas ce qu'il y a dessus, ni les noms en marge d'un acte.
- **Rien d'hypothétique dans l'arbre sans accord.**
- **Chaque document cite sa source**, et on respecte les conditions de réutilisation des archives.

Cartes : BnF et IGN, Géoplateforme. Police : EB Garamond, sous licence libre (`interface/polices/LICENCE-EB-Garamond.txt`).
