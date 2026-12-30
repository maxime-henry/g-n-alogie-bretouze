/* node outils/publie.mjs [dossier]
   Prépare la version à mettre en ligne, dans un dossier neuf : publication/2026-12-23-2110 par défaut.
   Toute personne qui ouvre la page peut lire tous les fichiers qui l'accompagnent. On ne laisse donc passer que :
     - les personnes décédées, sans les notes ni les sources du GEDCOM, sauf l'acte qui dit un métier ;
     - les documents et les événements qui ne citent aucune personne vivante ;
     - les images que la page utilise.
   L'arbre publié s'appelle arbre.txt : les pages Claude, entre autres, refusent de servir un fichier .ged.
   Les outils, les dossiers de recherche et les modes d'emploi restent à la maison. */
import fs from 'node:fs';
import path from 'node:path';
import { chemin, imagesUtiles, joli, lance, textes } from './commun.mjs';
import { affiche, verifie } from './verifie.mjs';
import { litGedcom, noeudsGedcom } from '../interface/gedcom.js';
import { assemble } from '../interface/donnees.js';
import { vivants } from '../interface/vivants.js';
import { brut, nu } from '../interface/texte.js';

/* ------------------------------------------------------------------ l'arbre, sans les vivants */

const DATE_LIEU = { DATE: {}, PLAC: { MAP: { LATI: {}, LONG: {} } } };
const PUBLIC = {
  INDI: {
    NAME: { GIVN: {}, SURN: {} }, SEX: {}, BIRT: DATE_LIEU, BAPM: DATE_LIEU, CHR: DATE_LIEU, DEAT: DATE_LIEU, BURI: DATE_LIEU,
    CENS: DATE_LIEU, RESI: DATE_LIEU, OCCU: { ...DATE_LIEU, SOUR: {} },
    FAMC: { PEDI: {}, STAT: {} }, FAMS: {},
  },
  FAM: { HUSB: {}, WIFE: {}, CHIL: {}, MARR: DATE_LIEU, MARL: DATE_LIEU, ENGA: DATE_LIEU },
};
const garde = (n, modele) => ({ ...n, enfants: n.enfants.filter(e => modele[e.balise] && (e.balise !== 'SOUR' || /^[a-z0-9-]+$/.test(e.valeur))).map(e => garde(e, modele[e.balise])) });
const lignes = n => [`${n.niveau} ${n.ref ? `@${n.ref}@ ` : ''}${n.balise}${n.valeur ? ` ${n.valeur.replace(/\s+/g, ' ')}` : ''}`, ...n.enfants.flatMap(lignes)];

function arbrePublic(gedcom, gens, caches, titre) {
  const montres = new Map([...gens.values()].filter(p => !caches.has(p.id)).map(p => [p.ref, p])), vers = n => n.valeur.replace(/@/g, '').trim();
  const noeuds = noeudsGedcom(gedcom).filter(n => PUBLIC[n.balise]).map(n => garde(n, PUBLIC[n.balise]));
  const unions = noeuds.filter(n => n.balise === 'FAM')
    .map(n => ({ ...n, enfants: n.enfants.filter(e => !/^(HUSB|WIFE|CHIL)$/.test(e.balise) || montres.has(vers(e))) }))
    .filter(n => n.enfants.filter(e => /^(HUSB|WIFE|CHIL)$/.test(e.balise)).length > 1);
  const restent = new Set(unions.map(n => n.ref));
  const personnes = noeuds.filter(n => n.balise === 'INDI' && montres.has(n.ref)).map(n => ({
    ...n, enfants: [...n.enfants.filter(e => !/^FAM[CS]$/.test(e.balise) || restent.has(vers(e))), { niveau: 1, balise: 'REFN', valeur: montres.get(n.ref).id, enfants: [] }],
  }));
  const tete = ['0 HEAD', '1 SOUR GENEALOGIE-FAMILIALE', `2 NAME ${titre}`, '1 SUBM @U1@', '1 GEDC', '2 VERS 5.5.1', '2 FORM LINEAGE-LINKED', '1 CHAR UTF-8', '1 LANG French', '0 @U1@ SUBM', `1 NAME ${titre}`];
  return `${[...tete, ...personnes.flatMap(lignes), ...unions.flatMap(lignes), '0 TRLR'].join('\n')}\n`;
}

/* ------------------------------------------------------------------ les autres fichiers, sans les vivants */

function donneesPubliques({ d, recits, caches }) {
  const montrable = x => !x.personnes?.some(id => caches.has(id));
  const documents = d.documents.filter(montrable), restent = new Set(documents.map(x => x.id));
  /* `vivant: false` reste : la page refait le tri, et cacherait sans lui un défunt récent dont la date de décès manque. */
  const fiches = Object.entries(d.personnes).filter(([id]) => !caches.has(id)).map(([id, { alias, ...p }]) => [id, p]);
  const lieux = Object.entries(d.lieux).map(([cle, { id, ...l }]) => [cle, l]);
  const fichiers = {
    'site.json': { ...d.site, arbre: d.site.arbre.replace(/\.ged$/i, '.txt') },
    'familles.json': d.familles.map(f => f.presences ? { ...f, presences: f.presences.filter(v => !caches.has(v.personne)) } : f),
    'personnes.json': Object.fromEntries(fiches),
    'documents.json': documents,
    'lieux.json': Object.fromEntries(lieux),
    'evenements.json': d.evenements.filter(montrable),
    'histoire.json': d.histoire, 'vie.json': d.vie, 'accueil.json': d.accueil, 'curiosites.json': { ...d.curiosites, curiosites: d.curiosites.curiosites.filter(montrable) }, 'cartes.json': d.cartes,
    'defi.json': { ...d.defi, questions: d.defi.questions.filter(q => restent.has(q.document)) },
    ...recits,
  };
  return { fichiers, documents, retires: d.documents.filter(x => !restent.has(x.id)).map(x => x.id) };
}

/** Cherche ce qui trahirait une personne vivante : son identifiant, son nom, ou un document retiré. */
function fuites(fichiers, { gens, caches }, retires) {
  const formes = p => [p.nomComplet, `${p.prenom} ${p.nom}`, `${p.prenom.split(/[ -]/)[0]} ${p.nom}`].map(nu).filter(x => p.prenom && p.nom && x.trim().includes(' '));
  const defunts = new Set([...gens.values()].filter(p => !caches.has(p.id)).flatMap(formes)), trouvees = [], doutes = [];
  /* « Jean Paul Martin », mort en 1815, contient « Paul Martin » : on efface d'abord ces défunts-là, au nom ou à l'identifiant plus long. */
  const morts = [...gens.values()].filter(p => !caches.has(p.id)), mots = x => ` ${x.replace(/[^a-z0-9]+/g, ' ').trim()} `;
  const plusLongs = (cherche, noms) => noms.filter(n => n !== cherche && n.includes(cherche)), sans = (texte, noms, blanc) => noms.reduce((x, n) => x.split(n).join(blanc), texte);
  const idsMorts = new Map([...caches].map(id => [id, plusLongs(id, morts.map(p => p.id))])), nomsMorts = morts.map(p => mots(nu(p.nomComplet)));
  for (const [fichier, contenu] of Object.entries(fichiers)) for (const [ou, t] of typeof contenu === 'string' ? contenu.split('\n').map((l, i) => [`ligne ${i + 1}`, l]) : textes(contenu)) {
    const clair = ` ${nu(brut(t)).replace(/[^a-z0-9]+/g, ' ')} `;
    for (const id of caches) {
      if (sans(t, idsMorts.get(id), ' ').includes(id)) trouvees.push(`${fichier}, ${ou} : cite « ${id} ».`);
      for (const nom of new Set(formes(gens.get(id)))) {
        if (!clair.includes(mots(nom)) || !sans(clair, plusLongs(mots(nom), nomsMorts), '  ').includes(mots(nom))) continue;
        if (defunts.has(nom)) doutes.push(`${fichier}, ${ou} : « ${nom} » est aussi le nom d'une personne vivante. Est-ce bien l'ancêtre ?`);
        else trouvees.push(`${fichier}, ${ou} : nomme « ${gens.get(id).nomComplet} ».`);
      }
    }
    for (const id of retires) if (t.includes(`[[document:${id}|`) || (/(^|\.)document$/.test(ou) && t === id)) trouvees.push(`${fichier}, ${ou} : renvoie au document « ${id} », retiré parce qu'il cite une personne vivante.`);
  }
  return { trouvees, doutes };
}

/* ------------------------------------------------------------------ écriture */

const maintenant = () => {
  const [, jour, h, m] = new Date().toLocaleString('sv-SE').match(/^(\S+) (\d\d):(\d\d)/);
  return `${jour}-${h}${m}`;
};

lance(import.meta.url, ([dossier]) => {
  /* PRIVACY=True, la valeur par défaut, cache les personnes vivantes. Il n'y a pas de version qui les montre : toute autre valeur arrête tout. */
  const { PRIVACY = 'True' } = process.env;
  if (!/^true$/i.test(PRIVACY)) throw new Error(`PRIVACY vaut « ${PRIVACY} ». Rien n'est publié : le site ne part en ligne qu'avec PRIVACY=True.`);

  const v = verifie();
  affiche(v);
  if (v.erreurs.length) throw new Error('\nRien n\'est publié : corrigez d\'abord ces erreurs.');

  const { fichiers, documents, retires } = donneesPubliques(v), arbre = arbrePublic(v.gedcom, v.gens, v.caches, v.d.site.titre);
  const nomArbre = fichiers['site.json'].arbre, { trouvees, doutes } = fuites({ ...fichiers, [nomArbre]: arbre }, v, retires);
  if (trouvees.length) throw new Error(`\nRien n'est publié : des textes parlent encore de personnes vivantes.\n${trouvees.map(x => `  ${x}`).join('\n')}`);

  /* Dernier contrôle : on relit l'arbre écrit, et on compte. */
  const relu = litGedcom(arbre);
  if (relu.size !== v.gens.size - v.caches.size || [...relu.keys()].some(id => v.caches.has(id) || !v.gens.has(id))) throw new Error('\nRien n\'est publié : l\'arbre écrit ne correspond pas à l\'arbre lu.');

  /* La page en ligne fait son propre tri : elle ne doit cacher personne de plus. */
  const perdus = vivants(assemble(arbre, fichiers['personnes.json']));
  if (perdus.length) throw new Error(`\nRien n'est publié : la page en ligne cacherait ${perdus.join(', ')}.`);

  const sortie = path.resolve(dossier ?? chemin('publication', maintenant()));
  if (fs.existsSync(sortie) && fs.readdirSync(sortie).length) throw new Error(`\nRien n'est publié : ${sortie} n'est pas vide.`);
  const ecrit = (f, contenu) => { fs.mkdirSync(path.dirname(path.join(sortie, f)), { recursive: true }); fs.writeFileSync(path.join(sortie, f), contenu); };

  const { titre, description } = v.d.site, html = t => t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  ecrit('index.html', fs.readFileSync(chemin('index.html'), 'utf8')
    .replace(/<title>[^<]*<\/title>/, () => `<title>${html(titre)}</title>`)
    .replace(/(<meta name="claude:search" content=")[^"]*/, (_, debut) => debut + html(description)));
  fs.cpSync(chemin('interface'), path.join(sortie, 'interface'), { recursive: true });
  ecrit(`donnees/${nomArbre}`, arbre);
  for (const [f, contenu] of Object.entries(fichiers)) ecrit(`donnees/${f}`, `${joli(contenu)}\n`);
  for (const i of imagesUtiles({ documents, cartes: v.d.cartes, vie: v.d.vie, accueil: v.d.accueil, curiosites: v.d.curiosites }, v.recits)) ecrit(`images/${i}`, fs.readFileSync(chemin('images', i)));

  const tous = fs.readdirSync(sortie, { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => fs.statSync(path.join(f.parentPath, f.name)).size);
  if (retires.length) console.log(`\nDocuments retirés, parce qu'ils citent une personne vivante : ${retires.join(', ')}.`);
  if (doutes.length) console.log(`\nÀ relire (${doutes.length}) :\n${doutes.map(x => `  ${x}`).join('\n')}`);
  console.log(`\nPrêt : ${sortie}\n${tous.length} fichiers, ${(tous.reduce((a, b) => a + b, 0) / 1048576).toFixed(1)} Mo.`);
});
