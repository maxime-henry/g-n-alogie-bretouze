/* node outils/verifie.mjs           cherche ce qui ne tient pas dans donnees/ et images/
   node outils/verifie.mjs --gens    ajoute la liste des personnes : numéro Sosa (du côté de la première), identifiant, nom, dates
   Une erreur empêche de publier. Une remarque demande seulement un coup d'œil. */
import fs from 'node:fs';
import { chemin, imagesUtiles, lance, lisTout, taille, textes } from './commun.mjs';
import { prepareFamilles } from '../interface/donnees.js';
import { versSosa } from '../interface/famille.js';
import { noeudsGedcom } from '../interface/gedcom.js';
import { Presence } from '../interface/presence.js';
import { PRUDENCE, retire, sansNom } from '../interface/vivants.js';

/* Les champs connus. Un autre nom est sans doute une faute de frappe : la page l'ignorerait sans rien dire. */
const CHAMPS = {
  site: 'titre description arbre familleDepart sousTitre focus branches prenoms recits motifs',
  familles: 'id titre nom designation teinte racine reunit lignees recit carte regions frise etapes chemin presences',
  personnes: 'preuve nomAffiche court datesAffichees ecriture texte autour enfantsConnus fratrie aChercher alias vivant anonyme',
  documents: 'id genre annee date titre lieu personnes familles image images page fond vignette texte aujourdhui resume note mots motDepart comparaison epoques legende lien lecture source',
  lieux: 'nom commune genre precision lat lon texte maison familles',
  evenements: 'annee date titre texte personnes familles lieu demeure document extrait preuve',
  histoire: 'annee date region titre texte familles',
  accueil: 'annee de a titre texte lieu image ciel cielDepart lien bouton personne',
  curiosites: 'id annee date titre theme qui famille personnes lieu note image page texte aujourdhui resume autour source',
  cartes: 'id nom ouest est nord sud largeur hauteur tuiles fondDepart fonds',
};
const PREUVES = ['acte', 'lien-a-prouver', 'arbre-en-ligne'];
const GENRES = ['acte', 'photo', 'souvenir', 'carte-postale', 'vue', 'vue-du-ciel', 'carte'];
const CALCULS = ['communes', 'partages', 'prenoms', 'noces', 'distance', 'metiers', 'anciens'];
const TEINTES = ['bleu', 'corail', 'grenat', 'vert', 'or', 'violet', 'canard', 'orange', 'rose', 'olive', 'indigo', 'brun', 'ardoise'];

export function verifie() {
  const { d, recits, gedcom, gens, caches } = lisTout(), erreurs = [], remarques = [];
  const erreur = (ou, quoi) => erreurs.push(`${ou} : ${quoi}`), remarque = (ou, quoi) => remarques.push(`${ou} : ${quoi}`);

  /* ---------------------------------------------------------------- renvois d'un fichier à l'autre */

  const documents = new Map(d.documents.map(x => [x.id, x])), familles = new Set(d.familles.map(f => f.id));
  const souche = id => id.replace(/-d?\d+$/, '');
  const existe = {
    personne(ou, id) {
      if (gens.has(id)) return;
      const proches = [...gens.keys()].filter(x => souche(x) === souche(id));
      erreur(ou, `« ${id} » n'est pas dans ${d.site.arbre}.${proches.length ? ` Est-ce ${proches.map(x => `« ${x} »`).join(' ou ')} ?` : ''}`);
    },
    lieu: (ou, id) => { if (!d.lieux[id]) erreur(ou, `le lieu « ${id} » n'est pas dans lieux.json.`); },
    document: (ou, id) => { if (!documents.has(id)) erreur(ou, `le document « ${id} » n'est pas dans documents.json.`); },
    famille: (ou, id) => { if (!familles.has(id)) erreur(ou, `la famille « ${id} » n'est pas dans familles.json.`); },
  };
  const parmi = (ou, valeur, liste) => { if (!liste.includes(valeur)) erreur(ou, `« ${valeur} » est inconnu. Choix : ${liste.join(', ')}.`); };
  const cadre = (ou, c, { largeur, hauteur }) => {
    const juste = c?.length === 4 && c.every(Number.isFinite) && c[0] >= 0 && c[1] >= 0 && c[0] + c[2] <= largeur + 1 && c[1] + c[3] <= hauteur + 1;
    if (!juste) erreur(ou, `le cadre ${JSON.stringify(c)} sort de l'image (${largeur} × ${hauteur}).`);
  };
  const extrait = (ou, e) => {
    existe.document(ou, e.document);
    const image = documents.get(e.document)?.image;
    if (image) cadre(ou, e.cadre, image);
    else if (documents.has(e.document)) erreur(ou, `« ${e.document} » n'a pas d'image à découper.`);
  };
  const champs = (ou, objet, fichier) => {
    const inconnus = Object.keys(objet).filter(c => !CHAMPS[fichier].split(' ').includes(c));
    if (inconnus.length) remarque(ou, `champ inconnu, donc ignoré par la page : ${inconnus.join(', ')}.`);
  };
  const doubles = (ou, ids) => ids.filter((id, i) => ids.indexOf(id) !== i).forEach(id => erreur(ou, `« ${id} » y est deux fois.`));

  /** « le-moulin » ou « le-moulin/les-meuniers » : le récit existe, et son chapitre aussi. */
  const meneAuRecit = lien => {
    const [id, chapitre] = String(lien).split('/'), annonce = [...d.familles, ...d.site.recits ?? []].find(x => x.id === id && x.recit);
    return Boolean(annonce) && (!chapitre || recits[annonce.recit].chapitres.some(c => c.id === chapitre));
  };

  /* ---------------------------------------------------------------- arbre.ged */

  const arbre = d.site.arbre, racines = noeudsGedcom(gedcom), refs = new Map(racines.filter(n => n.ref).map(n => [n.ref, n.balise]));
  gedcom.split(/\r\n|\r|\n/).forEach((l, i) => { if (l.trim() && !/^\uFEFF?\s*\d+\s+(@[^@]+@\s+)?\w+( |$)/.test(l)) remarque(`${arbre}, ligne ${i + 1}`, 'ligne illisible, ignorée.'); });
  const VERS = { FAMC: 'FAM', FAMS: 'FAM', HUSB: 'INDI', WIFE: 'INDI', CHIL: 'INDI' };
  for (const n of racines) for (const e of n.enfants) {
    if (VERS[e.balise] && refs.get(e.valeur.replace(/@/g, '').trim()) !== VERS[e.balise]) erreur(`${arbre}, ${n.ref}`, `${e.balise} ${e.valeur} ne mène nulle part.`);
  }
  for (const p of gens.values()) {
    const ou = `${arbre}, ${p.nomComplet} (${p.id})`, an = x => x?.annee, sur = x => an(x) && x.precision === 'exacte';
    if (/-\d+-\d$/.test(p.id)) remarque(ou, 'une autre personne a le même nom et la même année. Une seule et même personne ?');
    if (sur(p.naissance) && sur(p.deces)) {
      const age = an(p.deces) - an(p.naissance);
      if (age < 0) erreur(ou, 'meurt avant de naître.');
      if (age > PRUDENCE) remarque(ou, `vit ${age} ans.`);
    }
    const pere = gens.get(p.pere), mere = gens.get(p.mere);
    for (const [parent, mot, min, max] of [[pere, 'son père', 15, 75], [mere, 'sa mère', 14, 52]]) {
      if (!parent || !sur(p.naissance)) continue;
      const age = an(p.naissance) - an(parent.naissance), apres = an(p.naissance) - an(parent.deces);
      if (sur(parent.naissance) && (age < min || age > max)) remarque(ou, `naît quand ${mot} a ${age} ans.`);
      if (sur(parent.deces) && apres > (parent === pere ? 1 : 0)) remarque(ou, `naît ${apres} ans après la mort de ${mot}.`);
    }
    const vus = new Set();
    for (const file = [p.pere, p.mere]; file.length;) {
      const id = file.pop();
      if (!id || vus.has(id)) continue;
      if (id === p.id) { erreur(ou, 'est son propre ancêtre.'); break; }
      vus.add(id);
      file.push(gens.get(id).pere, gens.get(id).mere);
    }
  }

  /* Ce dépôt est public : personne de vivant ne doit y entrer, même caché par la page. */
  for (const id of caches) erreur(arbre, `« ${id} » est peut-être en vie. Ce dépôt est public : retirez cette personne, ou écrivez "vivant": false dans personnes.json si son décès est certain.`);

  /* Un métier peut dire de quel acte il vient : cet acte existe et cite la personne. */
  for (const p of gens.values()) for (const { nom, document } of p.emplois.filter(x => x.document)) {
    const acte = d.documents.find(x => x.id === document);
    if (!acte?.personnes?.includes(p.id)) erreur(arbre, `« ${p.id} », métier « ${nom} » : ${acte ? `« ${document} » ne cite pas cette personne` : `pas de document « ${document} »`}.`);
  }

  /* Une fiche anonyme ne garde que sa place dans l'arbre. */
  for (const p of [...gens.values()].filter(x => x.anonyme)) {
    const trop = racines.find(n => n.ref === p.ref).enfants.filter(e => !/^(NAME|SEX|REFN|FAMC|FAMS)$/.test(e.balise)).map(e => e.balise);
    if (!sansNom(p) || trop.length) erreur(arbre, `« ${p.id} » est anonyme : elle doit s'appeler « Nom caché », sans date, ni lieu, ni autre renseignement.`);
  }

  /* ---------------------------------------------------------------- les fichiers, un par un */

  champs('site.json', d.site, 'site');
  existe.famille('site.json', d.site.familleDepart);
  existe.famille('site.json', d.site.focus);
  for (const m of Object.values(d.site.motifs ?? {})) if (!fs.readFileSync(chemin('index.html'), 'utf8').includes(`id="i-${m}"`)) erreur('site.json', `le motif « ${m} » n'est pas dessiné dans index.html.`);
  if (d.accueil.image?.document) existe.document('accueil.json', d.accueil.image.document);
  for (const c of d.accueil.couches) {
    const ou = `accueil.json, ${c.annee}`;
    champs(ou, c, 'accueil');
    existe.personne(ou, c.personne);
    if (caches.has(c.personne)) erreur(ou, `« ${c.personne} » est peut-être en vie.`);
    if (c.ciel && !d.documents.some(x => x.genre === 'vue-du-ciel' && x.lieu === c.ciel)) erreur(ou, `pas de vue du ciel pour « ${c.ciel} ».`);
    if (c.image?.document) existe.document(ou, c.image.document);
    const [, genre, id] = c.lien.match(/^(d|recit|vie)-(.+)$/) ?? [];
    if (genre === 'd') existe.document(ou, id);
    else if (genre === 'recit' ? !meneAuRecit(id) : !d.vie.chapitres.some(x => x.id === id)) erreur(ou, `le lien « ${c.lien} » ne mène nulle part.`);
  }

  for (const [id, p] of Object.entries(d.personnes)) {
    const ou = `personnes.json, ${id}`;
    champs(ou, p, 'personnes');
    existe.personne(ou, id);
    if (p.preuve) parmi(ou, p.preuve, PREUVES);
    if (p.ecriture) extrait(ou, p.ecriture);
  }

  doubles('documents.json', d.documents.map(x => x.id));
  for (const x of d.documents) {
    const ou = `documents.json, ${x.id}`;
    champs(ou, x, 'documents');
    parmi(ou, x.genre, GENRES);
    for (const c of ['annee', 'date', 'titre']) if (!x[c]) erreur(ou, `« ${c} » manque.`);
    if (!x.source?.texte) erreur(ou, 'la source manque.');
    if (/^https?:/.test(x.source?.lien ?? 'https:') === false) erreur(ou, 'le lien de la source doit commencer par https:');
    x.personnes?.forEach(id => existe.personne(ou, id));
    x.familles?.forEach(id => existe.famille(ou, id));
    if (x.lieu) existe.lieu(ou, x.lieu);
    if (x.genre === 'vue-du-ciel' ? !x.images || !x.lieu || !x.epoques : x.genre === 'carte' ? !d.cartes.some(c => c.fonds.some(f => f.id === x.fond)) : x.genre === 'acte' && x.texte ? false : !x.image) erreur(ou, 'l\'image manque.');
    if (Boolean(x.texte) !== Boolean(x.aujourdhui)) erreur(ou, '« texte » et « aujourdhui » vont ensemble.');
    for (const [i, m] of (x.mots ?? []).entries()) if (x.image) cadre(`${ou}, mot ${i + 1}`, m.cadre, x.image);
    for (const [cle, ou2] of [['passage', 'texte'], ['actuel', 'aujourdhui']]) {
      let fin = 0;
      for (const [de, m] of (x.mots ?? []).filter(m => m[cle]).map(m => [(x[ou2] ?? '').indexOf(m[cle]), m]).sort((a, b) => a[0] - b[0])) {
        if (de < 0) erreur(ou, `« ${m[cle]} » n'est pas dans « ${ou2} ».`);
        else if (de < fin) erreur(ou, `« ${m[cle]} » chevauche un autre passage de « ${ou2} ».`);
        fin = Math.max(fin, de + m[cle].length);
      }
    }
    if (x.page?.cadre) cadre(`${ou}, page`, x.page.cadre, x.page);
    for (const m of x.comparaison?.morceaux ?? []) if (m.document) extrait(ou, m);
    for (const i of [x.image, x.page, x.images && { ...x.images, fichier: x.images.hier }].filter(Boolean)) {
      const t = fs.existsSync(chemin('images', i.fichier)) && taille(chemin('images', i.fichier));
      if (t && (t[0] !== i.largeur || t[1] !== i.hauteur)) erreur(ou, `images/${i.fichier} mesure ${t.join(' × ')}, pas ${i.largeur} × ${i.hauteur}.`);
    }
  }

  for (const [id, l] of Object.entries(d.lieux)) {
    const ou = `lieux.json, ${id}`;
    champs(ou, l, 'lieux');
    if (!l.nom || !l.commune) erreur(ou, 'le nom ou la commune manque.');
    if (!(Math.abs(l.lat) <= 90 && Math.abs(l.lon) <= 180)) erreur(ou, 'les coordonnées manquent.');
    [...l.familles ?? [], ...l.maison ?? []].forEach(f => existe.famille(ou, f));
  }

  for (const [i, e] of d.evenements.entries()) {
    const ou = `evenements.json, ${e.annee ?? `n° ${i + 1}`}, ${e.titre}`;
    champs(ou, e, 'evenements');
    if (!Number.isInteger(e.annee) || !e.titre) erreur(ou, 'l\'année ou le titre manque.');
    if (!e.personnes?.length && !e.lieu && !e.familles) erreur(ou, 'aucune personne, aucun lieu : il ne s\'afficherait nulle part.');
    e.personnes?.forEach(id => existe.personne(ou, id));
    if (e.lieu) existe.lieu(ou, e.lieu);
    if (e.demeure && (!e.lieu || !e.personnes?.length)) erreur(ou, '« demeure » demande un lieu et des personnes.');
    if (e.document) existe.document(ou, e.document);
    if (e.extrait) extrait(ou, e.extrait);
    if (e.preuve) parmi(ou, e.preuve, PREUVES);
  }

  for (const h of d.histoire) {
    const ou = `histoire.json, ${h.annee}, ${h.titre}`;
    champs(ou, h, 'histoire');
    if (!h.region) erreur(ou, 'la région manque.');
    Object.keys(h.familles ?? {}).forEach(f => existe.famille(ou, f));
  }

  for (const c of d.cartes) {
    champs(`cartes.json, ${c.id}`, c, 'cartes');
    if (!(c.ouest < c.est && c.sud < c.nord)) erreur(`cartes.json, ${c.id}`, 'les limites sont à l\'envers.');
  }

  if (d.defi.questions.length) extrait('defi.json', d.defi.image);
  for (const q of d.defi.questions) {
    const ou = `defi.json, « ${q.question} »`;
    extrait(ou, q);
    if (q.famille) existe.famille(ou, q.famille);
    if (q.reponses?.length < 2 || !q.explication) erreur(ou, 'les réponses ou l\'explication manquent.');
  }

  doubles('familles.json', d.familles.map(f => f.id));
  const montrees = retire(new Map([...gens].map(([id, p]) => [id, { ...p }])), caches), monde = { ...d, personnes: montrees };
  for (const [id, l] of Object.entries(d.lieux)) l.id = id;
  const bilan = [], branches = new Set(), cotes = new Map(d.familles.map(f => [f.id, f.reunit ?? []]));
  const tourne = (id, vus = []) => vus.includes(id) || (cotes.get(id) ?? []).some(x => tourne(x, [...vus, id]));
  for (const f of d.familles) {
    const ou = `familles.json, ${f.id}`;
    champs(ou, f, 'familles');
    if (f.reunit) {
      f.reunit.forEach(id => existe.famille(ou, id));
      if (f.reunit.length !== 2 || tourne(f.id)) erreur(ou, '« reunit » attend deux autres familles : celle du haut, puis celle du bas.');
      continue;
    }
    const manque = ['titre', 'nom', 'teinte', 'racine'].filter(c => !f[c]?.length);
    if (manque.length) { erreur(ou, `il manque : ${manque.join(', ')}.`); continue; }
    parmi(ou, f.teinte, TEINTES);
    f.racine.filter(Boolean).forEach(id => existe.personne(ou, id));
    if (f.carte && !d.cartes.some(c => c.id === f.carte)) erreur(ou, `la carte « ${f.carte} » n'est pas dans cartes.json.`);
    for (const e of f.etapes ?? []) existe.personne(`${ou}, étapes`, e.personne);
    for (const v of f.presences ?? []) existe.personne(`${ou}, présences`, v.personne);
    for (const e of f.chemin ?? []) {
      existe.lieu(`${ou}, chemin`, e.lieu);
      if (e.document) existe.document(`${ou}, chemin`, e.document);
    }
    if (caches.has(f.racine[0])) erreur(ou, `« ${f.racine[0]} » est en vie ou sans date de décès : l'arbre doit partir d'une personne décédée.`);
  }

  /* Les arbres, comme la page les prépare. */
  monde.presence = new Presence(monde);
  for (const famille of [...cotes.keys()].some(id => tourne(id)) ? [] : prepareFamilles(monde)) {
    const ou = `familles.json, ${famille.id}`;
    for (const b of famille.branches.values()) branches.add(b.id);
    if (!famille.parties.length) for (const l of d.familles.find(f => f.id === famille.id).lignees ?? []) {
      existe.personne(`${ou}, branche ${l.id}`, l.entree);
      parmi(`${ou}, branche ${l.id}`, l.teinte, TEINTES);
      if (!famille.lignees.some(b => b.id === l.id)) erreur(`${ou}, branche ${l.id}`, `« ${l.entree} » n'est pas dans cet arbre.`);
    }
    for (const l of famille.carte && !famille.parties.length ? famille.lieux : []) if (!famille.surLaCarte(l)) remarque(ou, `« ${l.nom} » est hors de la carte « ${famille.carte.nom} » : il a sa fiche, mais pas de repère.`);
    bilan.push({ famille, texte: `${famille.titre} : ${famille.membres.length} personnes, ${famille.documents.length} documents, ${famille.evenements.length} événements, ${famille.lieux.length} lieux` });
  }

  /* La carte, année par année, ne montre que les ancêtres dont on connaît au moins un lieu daté. */
  const ancetres = [...new Set(bilan.flatMap(b => [...b.famille.sosas.keys()]))], sansCarte = new Map();
  const situes = ancetres.filter(id => {
    const { fortes, faibles } = monde.presence.traces(id), points = [...fortes, ...faibles].map(t => t.point);
    for (const p of points) if (p.lat === undefined) sansCarte.set(p.commune, (sansCarte.get(p.commune) ?? 0) + 1);
    return points.some(p => p.lat !== undefined);
  }).length;
  if (sansCarte.size) remarque(arbre, `ces communes n'ont pas de coordonnées (MAP), donc rien sur la carte : ${[...sansCarte].sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c} (${n})`).join(', ')}.`);

  for (const [fichier, r] of [...Object.entries(recits), ['vie.json', d.vie]]) for (const c of r.chapitres) for (const b of c.blocs) {
    const ou = `${fichier}, « ${c.titre} »`;
    if (b.type === 'extrait') extrait(ou, b);
    if (b.type === 'image') { existe.document(ou, b.document); if (!documents.get(b.document)?.image) erreur(ou, `« ${b.document} » n'a pas d'image.`); }
    if (b.type === 'vue-du-ciel' && !d.documents.some(x => x.genre === 'vue-du-ciel' && x.lieu === b.lieu)) erreur(ou, `pas de vue du ciel pour « ${b.lieu} ».`);
    if (!['texte', 'extrait', 'image', 'vue-du-ciel', 'liste', 'encadre', 'source', 'piece', 'carte', 'sources', 'renvoi', ...(r === d.vie ? ['trouvaille', 'calcul'] : [])].includes(b.type)) erreur(ou, `le bloc « ${b.type} » est inconnu.`);
    if (b.type === 'piece') {
      parmi(ou, b.nature, ['epoque', 'temoignage', 'recit']);
      if (!b.titre || !b.date || !b.textes?.length || !b.source) erreur(ou, 'une pièce a un titre, une date, des textes et une source.');
      if (!/^https?:/.test(b.lien ?? 'https:')) erreur(ou, `le lien de « ${b.titre} » doit commencer par http.`);
    }
    if (b.type === 'carte') for (const id of [...b.points.map(p => p.lieu), ...(b.chemin ?? [])]) existe.lieu(ou, id);
    if (b.type === 'renvoi' && (!b.texte || !meneAuRecit(b.recit))) erreur(ou, `le renvoi vers « ${b.recit} » ne mène nulle part, ou n'a pas de texte.`);
    if (b.type === 'calcul') parmi(ou, b.quoi, CALCULS);
    if (b.type === 'trouvaille') {
      if (!b.titre || !b.date || !b.texte || !b.source) erreur(ou, 'une trouvaille a un titre, une date, un texte et une source.');
      if (!/^https?:/.test(b.lien ?? 'https:')) erreur(ou, `le lien de « ${b.titre} » doit commencer par http.`);
      const cite = /\[\[document:/.test(b.texte);
      if (!b.lien && !cite) erreur(ou, `« ${b.titre} » n'a pas de lien vers sa source.`);
      if (/\/\/archives\./.test(b.lien) && !b.transcription && !cite) erreur(ou, `« ${b.titre} » n'a pas de transcription.`);
      if (b.image && fs.existsSync(chemin('images', b.image.fichier)) && String(taille(chemin('images', b.image.fichier))) !== String([b.image.largeur, b.image.hauteur])) erreur(ou, `« ${b.image.fichier} » n'a pas la taille annoncée.`);
    }
    for (const p of b.points ?? []) for (const m of p.comparaison ?? []) if (m.document) extrait(ou, m);
  }

  doubles('curiosites.json', d.curiosites.curiosites.map(x => x.id));
  for (const x of d.curiosites.curiosites) {
    const ou = `curiosites.json, ${x.id}`;
    champs(ou, x, 'curiosites');
    parmi(ou, x.theme, d.curiosites.themes.map(([id]) => id));
    for (const c of ['annee', 'date', 'titre', 'qui', 'note']) if (!x[c]) erreur(ou, `« ${c} » manque.`);
    if (!x.source?.texte || (x.autour && !x.autour.source)) erreur(ou, 'une source manque.');
    if (!x.source?.lien) erreur(ou, 'le lien vers l\'archive ou la source manque.');
    if (/\/\/archives\./.test(x.source?.lien) && !x.texte && !/\[\[document:/.test(x.note)) erreur(ou, 'la transcription manque : « texte », ou un lien vers le document dans la note.');
    for (const id of x.personnes ?? []) { existe.personne(ou, id); if (caches.has(id)) erreur(ou, `« ${id} » est peut-être en vie.`); }
    for (const i of [x.image, x.page, x.autour?.image].filter(Boolean)) if (fs.existsSync(chemin('images', i.fichier)) && String(taille(chemin('images', i.fichier))) !== String([i.largeur, i.hauteur])) erreur(ou, `« ${i.fichier} » n'a pas la taille annoncée.`);
  }

  /* ---------------------------------------------------------------- liens dans les textes, et images */

  for (const [fichier, contenu] of [...Object.entries(d).map(([nom, v]) => [`${nom}.json`, v]), ...Object.entries(recits)]) for (const [ou, t] of textes(contenu)) {
    for (const [, genre, id] of t.matchAll(/\[\[(\w+):([^|\]]+)\|[^\]]+\]\]/g)) {
      if (genre === 'lignee') { if (!branches.has(id)) erreur(`${fichier}, ${ou}`, `la branche « ${id} » n'existe pas.`); }
      else if (genre === 'vie') { if (!d.vie.chapitres.some(c => c.id === id)) erreur(`${fichier}, ${ou}`, `le chapitre « ${id} » n'existe pas.`); }
      else if (genre === 'recit') { if (!meneAuRecit(id)) erreur(`${fichier}, ${ou}`, `le récit « ${id} » n'existe pas, ou n'a pas ce chapitre.`); }
      else if (existe[genre] && genre !== 'famille') existe[genre](`${fichier}, ${ou}`, id);
      else erreur(`${fichier}, ${ou}`, `« ${genre} » n'est pas un genre de lien.`);
    }
    if (/\[\[(?![a-z]+:[\w/-]+\|[^\]]+\]\])/.test(t)) erreur(`${fichier}, ${ou}`, 'un lien [[…]] est mal écrit.');
  }

  const utiles = imagesUtiles(d, recits);
  for (const i of utiles) if (!fs.existsSync(chemin('images', i))) erreur('images', `${i} manque.`);
  const surDisque = fs.readdirSync(chemin('images'), { recursive: true, withFileTypes: true }).filter(f => f.isFile() && !f.name.startsWith('.'));
  const inutiles = surDisque.length - [...utiles].filter(i => fs.existsSync(chemin('images', i))).length;
  if (inutiles > 0) remarque('images', `${inutiles} image${inutiles > 1 ? 's ne servent' : ' ne sert'} à aucun document, et ne sera pas publiée.`);

  return { erreurs, remarques, bilan, ancetres: { tous: ancetres.length, situes }, d, recits, gedcom, gens, caches };
}

export function affiche({ erreurs, remarques, bilan, ancetres, gens, caches }) {
  for (const b of bilan) console.log(b.texte);
  console.log(`${ancetres.situes} ancêtres sur ${ancetres.tous} ont un lieu daté. Avec leurs proches, ce sont eux que montre la carte, année par année.`);
  console.log(`${gens.size} personnes dans l'arbre, dont ${caches.size} tenue${caches.size > 1 ? 's' : ''} pour vivante${caches.size > 1 ? 's' : ''} : jamais montrée${caches.size > 1 ? 's' : ''}, jamais publiée${caches.size > 1 ? 's' : ''}.`);
  for (const id of caches) console.log(`  ${gens.get(id).nomComplet} (${id})`);
  if (remarques.length) console.log(`\nÀ regarder (${remarques.length}) :\n${remarques.map(r => `  ${r}`).join('\n')}`);
  console.log(erreurs.length ? `\nErreurs (${erreurs.length}) :\n${erreurs.map(r => `  ${r}`).join('\n')}` : '\nTout se tient.');
}

lance(import.meta.url, ([option]) => {
  const v = verifie();
  affiche(v);
  if (option === '--gens') for (const { famille } of v.bilan.filter(b => !b.famille.parties.length)) {
    console.log(`\n${famille.titre}`);
    for (const [n, p] of [...famille.cases].sort(([a], [b]) => a - b)) console.log(`  ${String(versSosa(n) ?? '').padStart(6)}  ${p.id.padEnd(36)} ${p.nomComplet}, ${p.dates}`);
  }
  if (v.erreurs.length) process.exitCode = 1;
});
