# Le format des données

L'arbre dit qui descend de qui. Les fichiers JSON ajoutent le reste : textes, documents, lieux, dates, récit. Ils se retrouvent grâce aux identifiants.

`node outils/verifie.mjs` contrôle tout ce qui suit. `node outils/verifie.mjs --gens` donne l'identifiant et le numéro Sosa de chaque personne.

## Les règles communes

**Identifiants.** Une personne s'appelle `prenom-nom-annee`, sans accent : `jean-martin-1721`. Sans année de naissance, on prend celle du décès, `jacques-durand-d1717`, ou rien, `julie-durand`. Ce nom ne change plus, même si une date est corrigée : c'est lui que les autres fichiers citent. Il ne dépend pas du numéro Sosa, qui change dès qu'on part de quelqu'un d'autre.

**Textes.** On tape des apostrophes et des espaces ordinaires, la page s'occupe de la typographie.

| On écrit | On obtient |
|---|---|
| `[[personne:jean-martin-1721\|Jean Martin]]` | un lien vers sa fiche |
| `[[lieu:saint-exemple\|Saint-Exemple]]`, `[[document:1747\|l'acte]]`, `[[lignee:durand\|les Durand]]` | un lien vers un lieu, un document, une branche |
| `[[recit:le-moulin\|son histoire]]`, `[[recit:le-moulin/les-meuniers\|son histoire]]` | un lien vers un récit, ou vers le chapitre qui porte cet `id` |
| `~~Néant~~` | un mot barré |
| `**prouvé**` | un mot en gras |
| `\n`, `\t` | un retour à la ligne, une colonne de recensement |

**Cadres.** `[x, y, largeur, hauteur]`, en pixels de l'image, depuis le coin en haut à gauche.

**Preuve.** Trois valeurs, partout les mêmes :

| Valeur | Sens | Dans l'arbre |
|---|---|---|
| `acte` | La personne est nommée dans un acte lu | verre plein |
| `lien-a-prouver` | L'acte est lu, son lien avec la famille reste à prouver | verre hachuré |
| `arbre-en-ligne` | Trouvé dans un arbre en ligne, pas vérifié | verre pâle |

## `arbre.ged`

Un fichier GEDCOM ordinaire, 5.5, 5.5.1 ou 7, en UTF-8. La page y lit :

- le nom, le sexe, la naissance (ou le baptême), le décès (ou la sépulture), avec dates et lieux ;
- les couples et leurs enfants, le mariage ;
- les métiers (`OCCU`), un par ligne, au genre de la personne (« Cultivatrice », « Propriétaire ») : ils se lisent sur la fiche, dans la liste d'une année et dans « En chiffres ». Dessous, `DATE` donne la première année où un acte le dit et `SOUR` l'identifiant de cet acte dans `documents.json`. Sans `DATE` si l'acte parle de quelqu'un de déjà mort. « Propriétaire cultivateur » fait deux lignes. « Sans profession » ne s'écrit pas :
  ```
  1 OCCU Garde champêtre
  2 DATE 1915
  2 SOUR deces-1915-amedee-perrier
  ```
- les recensements, domiciles et métiers (`CENS`, `RESI`, `OCCU`) qui ont une date et un lieu : ils disent où l'on vit ;
- les lieux, `PLAC`, écrits « hameau, commune, département, région, pays », avec leurs coordonnées sous `MAP` (`LATI`, `LONG`). Sans `MAP`, une commune déjà connue ailleurs dans l'arbre garde ses coordonnées. Un hameau pas encore situé prend les coordonnées de son bourg, ou aucune : la carte le range alors avec la commune. « Le Moulin » et « Moulin » sont un seul hameau ;
- `REFN`, l'identifiant stable. S'il manque, la page le calcule avec le prénom, le nom et l'année ;
- `STAT challenged` sous `FAMC` : ces parents sont **probables**, pas prouvés. La page écrit alors « Ses parents probables », et « Ancêtre probable » pour tous ceux qui sont au-dessus.

Un ancêtre dont on descend par plusieurs de ses enfants n'a qu'une fiche dans le fichier. « Points » et « Arbre » n'en font qu'un seul point, entouré d'un anneau, d'où part un trait vers chacun de ces enfants. « Cercle » le montre à chacune de ses places : le toucher allume les autres, reliées par un arc. Sa fiche dit par qui l'on descend de lui.

Les frères et sœurs d'un ancêtre se dessinent tout seuls dans « Points » et « Arbre », en points creux à côté de lui, réunis par un râteau : il suffit que leur fiche ait les mêmes père et mère. Dans « Arbre », ils vont de l'aîné, à gauche, au cadet. Deux jumeaux, nés exactement le même jour, sont joints par un trait double. Comme toute fiche, celle d'un frère ou d'une sœur demande un décès établi ou une naissance ancienne.

Les dates suivent le GEDCOM : `ABT` et `CAL` donnent « vers », `EST` donne « peut-être », `BEF` « avant », `AFT` « après », `BET … AND …` « entre ». Le calendrier républicain est converti.

**Importer un GEDCOM.** Voir le [README](README.md). Ce dépôt est public : retirer d'abord toute personne vivante, les notes, les adresses et les courriels. Si des identifiants changent après coup, `verifie.mjs` signale chaque fiche qui ne retrouve plus sa personne ; on les relie avec `alias` dans `personnes.json` : `"jean-martin-1721": { "alias": ["jean-martain-1721"] }`.

### Qui vivait où : la carte, année par année

Personne n'écrit où chacun vivait chaque année : `interface/presence.js` le déduit des dates et des lieux de l'arbre et d'`evenements.json`. **Plus il y a de lieux datés dans l'arbre, plus cette carte se remplit.** La commune de naissance et celle de décès suffisent.

- Un lieu compte pour la personne : sa naissance, ses recensements, ses domiciles, ses métiers, son décès, la naissance de ses enfants. Le lieu d'un mariage ne sert que s'il n'y a rien d'autre, car on se marie dans la paroisse de la mariée.
- Entre deux dates, on prend le lieu connu le plus proche dans le temps, à quarante ans près au plus. À quatre ans près, ou entre deux dates dans la même commune, le rond est **plein**. Au-delà, il est **vide** : on le suppose.
- La commune et la maison ne se supposent pas ensemble. Entre deux dates dans la même commune, la commune est sûre, même si l'on ne sait pas dans quel hameau. Le rond posé sur un hameau reste vide tant que ce hameau n'est que supposé.
- Depuis 1900, on meurt souvent à l'hôpital. Une mort dans une autre commune que le dernier domicile connu ne dit plus où l'on vivait : on suppose que la personne est restée chez elle.
- Un enfant vit chez ses parents jusqu'à son mariage, ou jusqu'à 25 ans. Un couple vit ensemble.
- Sans date de décès, on suppose que la personne vit jusqu'à 60 ans, ou jusqu'à la dernière date où elle apparaît.
- Le cercle est le plus petit qui contient tout le monde. Le temps à pied compte 4,5 km à l'heure, à vol d'oiseau.
- Quand il y a foule, les ronds rapetissent, et le nom de la commune dit combien d'ancêtres y vivent.
- « Tout près, à la même époque », sur la fiche d'une personne, donne les ancêtres des autres branches qui ont vécu le plus près d'elle, à douze kilomètres au plus, avec les années. Sa famille proche n'y est pas.

## `site.json`

`titre`, `sousTitre` et `description` de la page, `arbre` (nom du fichier GEDCOM), `familleDepart` (l'arbre que montre la page), `focus` (la lignée mise en avant : bleue sur la carte, filtre de la frise, fil de l'accueil), `branches` (une ligne à ajouter sous une branche de la page « Branches », par identifiant de branche), `prenoms` (les orthographes à réunir dans « En chiffres » : `"Jan": "Jean"`), `motifs` (le dessin des cases d'ancêtres à trouver, par département où vivait leur enfant : `"Drôme": "lavande"`, `"Ardèche": "chataigne"` ; chaque dessin est un `symbol` d'`index.html`, `i-lavande` ; un département absent laisse la case nue). Tout le reste de cette page se calcule.

### « En chiffres »

Tout s'y calcule (`interface/chiffres.js`), sur les seules personnes montrées. Les âges ne prennent que des dates exactes. L'âge au décès ne compte que les ancêtres : ils ont tous eu des enfants, donc ce n'est pas une espérance de vie. Pour la même raison, la page ne donne pas de mortalité des enfants : leurs actes n'ont pas été cherchés partout.

## `accueil.json`

L'accueil. `image` est celle du haut. Chaque élément de `couches` est une époque : `annee`, `de` et `a` (pour compter les naissances), `titre`, `texte`, `lieu`, `lien` et `bouton`, `personne` (la lignée à cette époque), et une `image` (`document` ou `fichier`, `position`, `forme`) ou un `ciel` (un lieu qui a une vue avant et après ; `"cielDepart": "plan"` commence par la carte ancienne). Des faits, pas de phrases d'ambiance.

## `familles.json`

Une famille est un arbre qui part d'un couple et remonte. Une personne peut être dans plusieurs familles.

| Champ | Contenu |
|---|---|
| `id`, `titre`, `nom` | `martin`, « Les Martin de Saint-Exemple », « Martin » |
| `designation` | « la lignée de Saint-Exemple », pour les phrases sur les liens à prouver |
| `teinte` | sa couleur : bleu, corail, grenat, vert, or, violet, canard, orange, rose, olive, indigo, brun, ardoise |
| `racine` | `[personne de départ, son conjoint]`. L'arbre remonte des deux côtés. La première doit être décédée ; la seconde peut être une fiche anonyme. Une famille dont le couple de départ est déjà dans un autre arbre en fait partie : ses lieux et ses documents s'y montrent aussi |
| `lignees` | les branches apportées par les épouses : `id`, `nom`, `entree` (la personne qui l'ouvre), `teinte`, et `titre` si besoin. Sans cette liste, la page choisit. Une branche de plus de trente personnes se partage toute seule, tant qu'il reste des couleurs |
| `carte` | une zone de `cartes.json` |
| `regions` | l'histoire à montrer sur la frise : `["France", "Drôme"]` |
| `recit` | le fichier du récit |
| `frise` | `{ "depart": 1609 }`, l'année affichée à l'ouverture |
| `etapes` | « Remonter la lignée » : `personne`, `titre`, `texte`, et `dates` si besoin |
| `chemin` | « Suivre la famille » : `lieu`, `annee`, `texte`, `document`, et `incertain: true` pour un trait pointillé |
| `presences` | qui vit telle année : `personne`, `nom`, `de`, `a`, `mortInconnue`. Sans cette liste, la page la calcule |

Seuls `id`, `titre`, `nom`, `teinte` et `racine` sont obligatoires.

**Un arbre commun** réunit deux familles, l'une en haut, l'autre en bas : `{ "id": "commun", "reunit": ["martin", "durand"] }`. Le couple du milieu n'y est jamais nommé, puisqu'il est peut-être en vie : le centre porte les deux noms de famille. Tout le reste vient des deux familles : branches, documents, frise, lieux, récits. Un arbre commun peut lui-même entrer dans un autre.

**Le titre suit la branche.** La page s'appelle comme la branche qu'on explore : celle de la fiche ouverte, ou celle qu'on a sous les yeux dans l'arbre. « Les Durand de Saint-Exemple » se compose tout seul, avec le nom de la branche et la commune où l'on y naît et s'y marie le plus. Pour un autre titre, ajouter `titre` à la branche, dans `lignees`.

## `personnes.json`

Ce que le GEDCOM ne dit pas, rangé par identifiant. Tout est facultatif.

| Champ | Contenu |
|---|---|
| `preuve` | `acte`, `lien-a-prouver` ou `arbre-en-ligne`. Sans lui, la page choisit : `acte` si un acte de `documents.json` nomme la personne, sauf quand le lien de cet acte est `a-prouver`, et `arbre-en-ligne` pour les autres |
| `texte` | sa vie en quelques phrases : ce que les actes disent d'elle |
| `autour` | l'histoire autour d'elle : l'époque, le village, les lois, en une à quatre phrases. Affiché à part, sous « L'histoire autour de lui » ou « d'elle », pour ne pas mêler le contexte et ce qui est prouvé. Si l'on ignore ce que la personne a fait pendant l'événement, le dire. Les sources vont dans `recherche/epoque.md` |
| `ecriture` | son nom dans un acte : `document`, `cadre`, `legende` |
| `fratrie`, `enfantsConnus`, `aChercher` | des textes, chacun sous son titre |
| `nomAffiche`, `court`, `datesAffichees` | pour remplacer ce que la page calcule |
| `alias` | d'autres identifiants calculés pour la même personne |
| `vivant` | `true` cache la personne quoi qu'il arrive, `false` la montre |
| `anonyme` | `true` garde une place dans l'arbre pour une personne vivante, à la demande du responsable. Dans `arbre.ged`, elle s'appelle `/Nom caché/`, sans date ni lieu. Son vrai nom ne s'écrit nulle part dans ce dépôt |

Sans `texte`, la fiche raconte la vie en quelques phrases, d'après les dates de l'arbre. « Ce qui se passe de son vivant », juste sous `autour`, vient d'`histoire.json`.

## `documents.json`

| Champ | Contenu |
|---|---|
| `id`, `genre` | `acte`, `photo`, `souvenir` (lettre, objet), `carte-postale`, `vue` (gravure ou photo d'un lieu), `vue-du-ciel` ou `carte` |
| `annee`, `date`, `titre` | `1747`, « 26 octobre 1747 », « Jean Martin épouse Julie Durand » |
| `personnes`, `lieu` | des identifiants |
| `image` | `fichier` dans `images/`, `largeur`, `hauteur`. Facultative pour un `acte` qui a son `texte` : la page montre alors la transcription et le lien vers les archives |
| `vignette` | une image de 560 × 420. Facultative : sinon, la page recadre l'image |
| `page` | la page entière du registre, avec le `cadre` de l'acte |
| `texte`, `aujourdhui` | le texte d'époque et sa version en français d'aujourd'hui, toujours ensemble, **tous les deux en entier** : la version actuelle reprend tout l'acte, sans le résumer |
| `resume` | l'acte en deux ou trois phrases, affiché « En bref » au-dessus de la version actuelle. Facultatif |
| `mots` | les passages à toucher, dans l'ordre du texte : `mot` (le titre de la légende), `explication`, `cadre` sur l'image, `passage` (les mots exacts dans `texte`) et `actuel` (les mots exacts dans `aujourdhui`). Un passage touché dans le texte fait zoomer l'image. Sans `passage`, les mots s'affichent en liste. `motDepart` choisit celui qu'on voit d'abord |
| `note` | ce qu'il faut savoir de ce document |
| `comparaison` | deux écritures côte à côte |
| `lien` | `a-prouver` si l'acte est lu mais que le lien avec la famille ne l'est pas |
| `lecture` | `sûre`, `bonne` ou `difficile`. Gardé, pas encore affiché |
| `source` | `texte` (obligatoire, affiché), `depot`, `cote`, `lot`, `vue`, `page` (gauche ou droite), `rang` sur la page, `fichier` aux archives, `lien` direct |

Pour les archives, noter toujours `fichier` et `vue` en plus du `lien` : les adresses changent.

Une photo sous licence Creative Commons a aussi `source.licence` (`nom`, `lien`), et sa légende cite l'auteur. Une vue du ciel a `images` (`hier`, `aujourdhui`, `largeur`, `hauteur`, et si l'on veut `plan`, la carte d'état-major du même endroit), `epoques` et `legende`. `python3 outils/ciel.py` la fabrique pour chaque lieu de `lieux.json` qui n'en a pas ; `python3 outils/ciel.py livron` la refait. Une carte a `fond`, un fond de `cartes.json`.

## Les autres fichiers

**`lieux.json`**, par identifiant : `nom`, `commune`, `genre` (`bourg`, `hameau`, `chateau`), `lat`, `lon`, `texte`, `maison` (les familles qui y ont vécu), `familles` (celles qui le montrent, même si aucun de leurs documents n'en parle). `precision` remplace la ligne sous le nom : « Finistère ». La fiche d'une personne montre toute seule son lieu de naissance, avec sa vue avant et après, si ce lieu est ici : même hameau ou même commune que dans l'arbre, ou à moins de 300 mètres.

**`evenements.json`**, la vie de la famille : `annee`, `date`, `titre`, `texte`, `personnes` (la première donne sa couleur), `lieu`, `document`, `extrait` (`document`, `cadre`), `preuve`. `"demeure": true` dit que ces personnes habitent alors la commune : sans lui, un événement au bourg dit seulement qu'elles y passent. Dans un hameau, c'est toujours chez elles. Avec un `lieu`, l'événement s'écrit aussi sur la carte, année par année, trois ans avant et après. La fiche « En 1794 » raconte tout ce qui porte cette date, ici et dans `histoire.json`.

**`histoire.json`**, l'histoire autour d'elle : `annee`, `date`, `region`, `titre`, `texte`. `familles` ajoute une phrase pour une famille : `{ "martin": "Jean a 29 ans." }`.

**`vie.json`**, la page « La vie quotidienne », dans les récits : comment on naissait, se mariait, travaillait. Des `chapitres` (`id`, `titre`, `court` pour le bouton, `blocs`), avec les mêmes blocs qu'un récit et deux de plus :

- `trouvaille`, une anecdote lue dans un registre : `titre`, `date` (avec la paroisse), `texte`, `source`, `lien` (vers le registre ou la source), `transcription` (l'acte en entier ; à défaut, un lien `[[document:…]]` dans le texte) et, si on l'a, `image` (`fichier`, `largeur`, `hauteur`, `legende`). Dire si c'est un ancêtre ou un voisin ;
- `calcul`, un chiffre que la page tire de l'arbre : `quoi` vaut `communes`, `partages` (les ancêtres communs aux deux familles), `prenoms`, `noces`, `distance`, `metiers` ou `anciens`. Rien à mettre à jour quand l'arbre grandit.

**`curiosites.json`**, la page « Curiosités » : ce que les registres ont de drôle ou d'étrange. Elle ne reprend pas les trouvailles de `vie.json`. Des `themes` (`[identifiant, nom]`) et des `curiosites` : `id`, `annee`, `date` (avec la paroisse), `titre`, `theme`, `qui` (« Voisins », « La famille »… : toujours le dire), `famille` (`true` pour le filtre), `personnes`, `note`, `image`, `page` (avec son `cadre`), `texte`, `aujourdhui` et `source`, comme pour un document. **Chaque curiosité a son `source.lien`, et une transcription** : `texte`, ou bien un lien `[[document:…]]` dans la note, dont le texte s'affiche alors sur la carte. `autour` ajoute un document d'archives ou un livre qui l'éclaire : `titre`, `date`, `texte`, `source`, et si possible `lien` et `image`.

**La frise** a trois vues. « Communes » et « Dates » tracent une ligne par ancêtre, de sa naissance à sa mort. Rien n'est à écrire : tout vient de l'arbre et de ce que `presence.js` en déduit.

- Les bandes sont les communes. Leur ordre et leurs écarts suivent au mieux les distances de la carte, mais une seule dimension ne peut pas toutes les respecter.
- Toucher une ligne la détache. Seules restent les communes où cette personne a vécu, de la première à la dernière, serrées pour tenir toutes à l'écran, même au téléphone. Chacune dit à quelle distance elle est de celle où la personne a passé le plus d'années. Ses parents, conjoints et enfants gardent leur trait et leur nom là où ils ont partagé sa commune. Les autres habitants ne sont plus que des ombres, qu'on peut encore toucher.
- Une ligne change de bande quand la personne change de commune. Au mariage, mari et femme se mettent côte à côte. Un trait fin relie un enfant à ses parents, en pointillé si le lien reste à prouver.
- Trait plein : commune connue. Trait pâle : commune supposée. Pointillé : dates supposées. Le point de naissance et le rond de mort ne se dessinent que si l'année est exacte.
- « Dates » donne un rang à chacun, de la naissance la plus ancienne à la plus récente, par siècle, avec son nom à côté.
- Un ancêtre sans aucune date, ni par lui ni par ses proches, n'y est pas.

« Faits » montre toutes les branches dans une seule colonne. Un filtre garde la lignée `focus`. Elle ajoute d'elle-même les naissances, mariages et décès des ancêtres, sauf ceux qu'`evenements.json` raconte déjà la même année.

**L'arbre** a quatre formes, calculées à partir du GEDCOM : « Cercle », « Points », « Arbre » et « Liste ». D'une forme à l'autre, chacun glisse de sa case à son point ou à sa ligne. Dans « Points » et « Arbre », la couleur dit la branche, une par arrière-grand-parent. Chaque forme a son adresse : `#arbre-points`, `#arbre-arbre`.

**`cartes.json`**, une zone par région : ses limites (`ouest`, `est`, `nord`, `sud`), sa taille en pixels, et ses fonds. Chaque fond a une image entière et des `tuiles` plus fines, `cassini_{x}_{y}.webp`. Les images sont en projection Mercator, comme les cartes du web. `avant: 1800` dit jusqu'à quelle année on montre ce fond quand on suit la famille.

**Un récit sur un lieu**, comme `recits/le-moulin.json`, s'annonce dans `site.json` : `"recits": [{ "id": "le-moulin", "recit": "recits/le-moulin.json" }]`. Il a son bouton dans les récits. Si son `id` est celui d'un lieu, la fiche de ce lieu y mène.

**`recits/<famille>.json`** (annoncé par `recit` dans `familles.json`) : un nom `court` pour son bouton, et des chapitres (`titre`, `date`, `blocs`, et un `id` si un lien y mène). À partir de quatre chapitres, une table reste en haut de l'écran. Les fiches des personnes et des lieux renvoient d'elles-mêmes aux chapitres qui les citent par un lien `[[personne:…]]` ou `[[lieu:…]]`. Un bloc est un `texte`, un `extrait` d'acte, une `image`, une `vue-du-ciel`, une `liste`, un `encadre`, une `source`, ou :

- `piece`, un texte d'origine : `titre`, `date`, `nature` (`epoque`, `temoignage` ou `recit` pour ce qui est écrit bien plus tard), `textes`, `source` et `lien`. Un interrogatoire ajoute un `dialogue` (`question`, `reponse`). Au-delà de 400 signes, le texte est replié et s'ouvre d'un geste. Ne mettre que des textes libres de droits, et dire si l'original a été lu ;
- `carte`, une carte propre au récit : `image`, ses limites (`ouest`, `est`, `nord`, `sud`, en Mercator), des `points` (`lieu`, `nom`, `cote` de l'étiquette : `droite`, `gauche` ou `bas`), un `chemin` facultatif (des lieux) et une `legende` ;
- `renvoi`, un bouton vers un autre récit : `recit` (`le-moulin` ou `le-moulin/les-meuniers`) et `texte` ;
- `sources`, la liste des sources, par `groupes` (`titre`, `textes`).

**`defi.json`** : dix mots à déchiffrer. La première réponse de chaque liste est la bonne, la page les mélange.

## Ajouter

**Une photo.** Vérifier qu'on n'y reconnaît personne de vivant. La mettre dans `images/`, puis ajouter à `documents.json` :

```json
{
  "id": "noces-1936", "genre": "photo", "annee": 1936, "date": "19 mai 1936", "titre": "Les noces",
  "personnes": ["martial-joseph-bretouze-1912", "marie-arthaud"], "lieu": "montmeyran",
  "image": { "fichier": "photos/noces-1936.webp", "largeur": 1600, "hauteur": 1100 },
  "source": { "texte": "Album de famille" }
}
```

**Une famille.** Ajouter les personnes dans `arbre.ged`, puis cinq lignes dans `familles.json`. L'arbre, la frise et les fiches marchent tout de suite. La carte, le récit et les couleurs des branches viennent ensuite, quand on veut.

```json
{ "id": "arthaud", "titre": "Les Arthaud", "nom": "Arthaud", "teinte": "corail", "racine": ["marie-arthaud", "martial-joseph-bretouze-1912"] }
```

**Un autre secteur de carte.** `python3 outils/carte.py <id> "<nom>" <ouest> <est> <sud> <nord>` télécharge les cartes de Cassini, d'état-major et de 1950, et le plan actuel de l'IGN, et les déclare dans `cartes.json` et `documents.json`. Il reste à écrire `"carte": "<id>"` dans la famille.

## De la recherche à la page

Le dossier `recherche/` garde tout ce qui est lu, y compris les pistes et les doutes. La page ne montre que ce qui est confirmé.

1. Une filiation est trouvée : elle entre dans `filiations.json`, avec son niveau et ses actes, `confirme` à `false`. `node outils/carnet.mjs` contrôle les renvois et refait le carnet lisible.
2. Le responsable confirme : on note sa réponse, et la filiation passe dans `arbre.ged`. Si elle est seulement probable, `STAT challenged` sous `FAMC`.
3. Les actes qui la portent passent de `actes.json` à `documents.json` :

| Recherche (`actes.json`) | Page (`documents.json`) |
|---|---|
| `transcription`, `francais` | `texte`, `aujourdhui` |
| `interet`, `doutes` | `note`, réécrite pour les lecteurs |
| `lecture` | `lecture`, mêmes mots |
| `sources`: `image`, `page`, `rang`, `fichier`, `lien` | `source`: `vue`, `page`, `rang`, `fichier`, `lien` |
| `scans/…jpg` | une image recadrée dans `images/actes/`, en WebP |
| `personnes[].personne` | l'identifiant de la personne dans l'arbre, une fois confirmée |

La recherche a ses propres identifiants, `martin-jean-m1654`, parce qu'une même personne peut y avoir deux fiches tant que le rapprochement n'est pas confirmé.

## Ce qui est publié

`publie.mjs` part de `donnees/` et retire : les personnes vivantes, les documents et événements qui les citent, les notes et les sources du GEDCOM, les images dont la page ne se sert pas. Il cherche ensuite leurs noms dans tous les textes, et refuse de publier s'il en trouve un. L'arbre publié s'appelle `arbre.txt`, parce que les pages Claude refusent de servir un fichier `.ged`.
