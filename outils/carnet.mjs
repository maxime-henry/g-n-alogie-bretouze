/* node outils/carnet.mjs [dossier]
   Contrôle un dossier de recherche, recherche par défaut, puis refait son carnet lisible : carnet-de-recherche.md.
   Le carnet commence par introduction.md, écrit à la main. Tout le reste vient des fichiers JSON : on ne le corrige jamais directement.
   Un renvoi qui ne mène nulle part est une erreur, et rien n'est écrit. */
import fs from 'node:fs';
import { chemin, joli, lance } from './commun.mjs';

const FICHIERS = ['actes', 'personnes', 'filiations', 'pistes', 'registres', 'releves'];
const NIVEAUX = ['probable', 'piste', 'écarté', 'prouvé'], LECTURES = ['sûre', 'bonne', 'difficile'], PRIORITES = ['haute', 'moyenne', 'basse'];

lance(import.meta.url, ([dossier = 'recherche']) => {
  const r = Object.fromEntries(FICHIERS.map(nom => [nom, JSON.parse(fs.readFileSync(chemin(dossier, `${nom}.json`), 'utf8'))]));
  const erreurs = controle(r, dossier);
  if (erreurs.length) throw new Error(`${erreurs.join('\n')}\n${erreurs.length} à corriger. Le carnet n'a pas été refait.`);
  complete(r);
  for (const nom of FICHIERS) fs.writeFileSync(chemin(dossier, `${nom}.json`), `${joli(r[nom])}\n`);
  fs.writeFileSync(chemin(dossier, 'carnet-de-recherche.md'), carnet(r, fs.readFileSync(chemin(dossier, 'introduction.md'), 'utf8')));
  console.log(`${dossier} : ${r.actes.actes.length} actes, ${r.personnes.personnes.length} personnes, ${r.filiations.filiations.length} filiations, ${r.filiations.rapprochements.length} rapprochements, ${r.pistes.pistes.length} questions. Carnet refait.`);
});

/* ------------------------------------------------------------------ contrôle */

function controle({ actes: { actes }, personnes: { personnes }, filiations: { filiations, rapprochements }, pistes: { pistes }, registres: { registres }, releves }, dossier) {
  const erreurs = [], erreur = (ou, quoi) => erreurs.push(`${ou} : ${quoi}`);
  const ids = (nom, liste) => {
    const vus = new Set();
    for (const { id } of liste) vus.has(id) ? erreur(nom, `« ${id} » y est deux fois.`) : vus.add(id);
    return vus;
  };
  const connus = {
    acte: ids('actes.json', actes), personne: ids('personnes.json', personnes), registre: new Set(Object.keys(registres)),
    document: new Set(JSON.parse(fs.readFileSync(chemin('donnees', 'documents.json'), 'utf8')).map(d => d.id)),
  };
  ids('filiations.json', [...filiations, ...rapprochements]);
  ids('pistes.json', pistes);
  const aucun = { acte: 'aucun acte', personne: 'aucune personne', registre: 'aucun registre', document: 'aucun document de la page' };
  const existe = (ou, genre, liste) => liste.filter(id => id && !connus[genre].has(id)).forEach(id => erreur(ou, `« ${id} » ne mène à ${aucun[genre]}.`));
  const images = (ou, liste) => liste.filter(s => !fs.existsSync(chemin(dossier, s))).forEach(s => erreur(ou, `image absente, ${s}.`));
  const parmi = (ou, valeur, choix) => { if (!choix.includes(valeur)) erreur(ou, `« ${valeur} » est inconnu. Choix : ${choix.join(', ')}.`); };

  for (const a of actes) {
    if (!dateJuste(a.date)) erreur(a.id, `date impossible, « ${a.date} ».`);
    parmi(a.id, a.lecture, LECTURES);
    existe(a.id, 'personne', a.personnes.map(p => p.personne));
    existe(a.id, 'registre', a.sources.map(s => s.registre));
    existe(a.id, 'document', [a.document_de_la_page]);
    images(a.id, a.scans);
  }
  for (const f of filiations) {
    if (!f.enfant || !(f.pere || f.mere)) erreur(f.id, 'il faut un enfant et au moins un parent.');
    if (!f.actes.length && !f.documents_de_la_page.length) erreur(f.id, 'aucun acte ne porte cette filiation.');
    existe(f.id, 'personne', [f.enfant, f.pere, f.mere]);
  }
  for (const x of rapprochements) existe(x.id, 'personne', [x.personne_a, x.personne_b]);
  for (const x of [...filiations, ...rapprochements]) {
    parmi(x.id, x.niveau, NIVEAUX);
    existe(x.id, 'acte', x.actes);
    existe(x.id, 'document', x.documents_de_la_page);
  }
  for (const p of pistes) {
    parmi(p.id, p.priorite, PRIORITES);
    existe(p.id, 'personne', p.candidats.map(c => c.personne));
    existe(p.id, 'acte', p.actes_lus);
    existe(p.id, 'document', p.documents_de_la_page);
  }
  existe('releves.json', 'registre', [...releves.pages_lues, ...releves.mentions].map(x => x.registre));
  images('releves.json', releves.mentions.map(m => m.scan).filter(Boolean));
  return erreurs;
}

/** « 1663-05 » ou « 1663-05-19 », et un jour qui existe : un 31 février deviendrait un 3 mars. */
function dateJuste(texte) {
  const date = new Date(texte);
  return /^\d{4}(-\d\d){1,2}$/.test(texte) && !Number.isNaN(+date) && date.toISOString().startsWith(texte);
}

/** Ce qui se déduit du reste : les actes de chaque personne, les filiations de chaque acte. */
function complete({ actes: { actes }, personnes: { personnes }, filiations: { filiations } }) {
  actes.sort((a, b) => a.date.localeCompare(b.date));
  for (const p of personnes) p.actes = actes.filter(a => a.personnes.some(x => x.personne === p.id)).map(a => a.id);
  for (const a of actes) a.filiations = filiations.filter(f => f.actes.includes(a.id)).map(f => f.id);
}

/* ------------------------------------------------------------------ le carnet */

function carnet({ actes: { actes }, personnes: { personnes }, filiations: { filiations, rapprochements }, pistes: { pistes }, registres: { registres }, releves }, introduction) {
  const gens = new Map(personnes.map(p => [p.id, p])), parId = new Map(actes.map(a => [a.id, a]));
  const nom = id => `${gens.get(id).prenom} ${gens.get(id).nom}`;
  const voir = id => `[${parId.get(id).date.slice(0, 4)}](${parId.get(id).sources[0].lien})`;
  const jour = date => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(date));
  const majuscule = t => t[0].toUpperCase() + t.slice(1);
  const puces = (titre, liste) => liste.map(t => `- ${titre} : ${t}`);
  const avecVide = liste => liste.length ? [...liste, ''] : [];
  const range = (liste, cle, ordre) => [...liste].sort((a, b) => ordre.indexOf(a[cle]) - ordre.indexOf(b[cle]));
  const annee = f => +(gens.get(f.enfant).naissance?.match(/\d{4}/)?.[0] ?? (f.actes.length ? parId.get(f.actes[0]).date.slice(0, 4) : 9999));

  const couples = new Map();
  for (const f of [...filiations].sort((a, b) => annee(a) - annee(b))) {
    const cle = [f.pere, f.mere].filter(Boolean).map(nom).join(' et ') + (f.pere && f.mere ? '' : ', autre parent non nommé');
    couples.set(cle, [...(couples.get(cle) ?? []), f]);
  }
  const familles = [...couples].flatMap(([titre, enfants]) => [
    `### ${titre}`, '',
    '| Enfant | Naissance | Décès | Lien | Actes |', '|---|---|---|---|---|',
    ...enfants.map(f => {
      const e = gens.get(f.enfant);
      return `| ${nom(f.enfant)} | ${e.naissance ?? ''} | ${e.deces ?? ''} | ${f.niveau} | ${f.actes.map(voir).join(', ') || 'sur la page'} |`;
    }), '',
  ]);

  const liens = range(rapprochements, 'niveau', NIVEAUX).flatMap(x => [
    `**${x.question}** (${x.niveau}${x.confirme ? `, confirmé le ${jour(x.confirmation.date)}` : ''})`, '',
    ...puces('Pour', x.pour), ...puces('Contre', x.contre), ...(x.consequence ? [`- ${x.consequence}`] : []), '',
  ]);

  const candidat = ({ personne, avis, pour, contre }) => {
    const { naissance } = gens.get(personne);
    return `- ${nom(personne)}${naissance ? `, ${naissance}` : ''} : ${[`${avis}.`, ...pour, ...contre].join(' ')}`;
  };
  const questions = range(pistes, 'priorite', PRIORITES).flatMap(p => [
    `### ${p.question}`, '',
    `${majuscule(p.statut)}. Priorité ${p.priorite}.`, '',
    p.reponse_actuelle, '',
    ...avecVide([...p.candidats.map(candidat), ...puces('Pour', p.indices_pour), ...puces('Contre', p.indices_contre)]),
    'À faire :', '',
    ...p.prochaines_etapes.map(e => `- ${e.texte}${e.lien ? ` [Ouvrir le registre](${e.lien})` : ''}`), '',
  ]);

  const place = ({ page, rang }) => [
    page && `page de ${page}`,
    rang === 'dernier' ? 'dernier acte' : Number.isInteger(rang) ? `${rang === 1 ? '1er' : `${rang}e`} acte` : rang,
  ].filter(Boolean).map(t => `, ${t}`).join('');
  const source = s => {
    const g = registres[s.registre];
    return g.lien
      ? `${g.depot}, ${g.commune}, ${g.cote}, vue ${s.image}${place(s)}. [Ouvrir le registre](${s.lien}) et avancer jusqu'à la vue ${s.image}.`
      : `${g.depot}, ${g.commune}, ${g.periode_affichee.replace(' - ', '-')}, image ${s.image}${place(s)}. [Voir l'original](${s.lien})`;
  };
  const lectures = actes.flatMap(a => [
    `### ${majuscule(a.date_affichee)} : ${a.titre}`, '',
    `${a.lieu}. Lecture ${a.lecture}.`, '',
    ...(a.transcription ? [`> ${a.transcription.replaceAll('\n', '\n> ')}`, ''] : []),
    a.francais, '',
    ...(a.interet ? [`Pourquoi il compte : ${a.interet}`, ''] : []),
    ...(a.doutes.length ? [`Doutes : ${a.doutes.join(' ')}`, ''] : []),
    ...a.sources.flatMap((s, i) => [`${!i ? 'Source' : s.registre === a.sources[0].registre ? 'Suite' : 'Autre exemplaire'} : ${source(s)}`, '']),
    ...(a.scans.length ? [`Images gardées : ${a.scans.map((s, i) => `[${i + 1}](${s})`).join(', ')}`, ''] : []),
  ]);

  const pages = releves.pages_lues.map(l => {
    const g = registres[l.registre];
    return `| ${g.commune}, ${g.lien ? g.cote : g.periode_affichee.replace(' - ', '-')} | ${l.images} | ${l.periode}${l.note ? ` (${l.note})` : ''} |`;
  });

  return `${[
    introduction.trimEnd(), '',
    '## Les familles', '', 'Ce que disent les actes. La colonne « Lien » donne la preuve entre l\'enfant et ses parents.', '', ...familles,
    '## Les liens à confirmer', '', 'Un acte prouve qu\'un enfant a tels parents. Il ne prouve pas que cet enfant est l\'adulte retrouvé vingt ans plus tard. Ces rapprochements sont donc notés à part.', '', ...liens,
    '## Les pistes et la suite', '', ...questions,
    '## Les actes', '', 'Les mots entre crochets sont incertains, […] marque un mot illisible.', '', ...lectures,
    '## Les pages déjà lues', '', '| Registre | Images | Contenu |', '|---|---|---|', ...pages,
  ].join('\n')}\n`;
}
