/* Les fiches : une personne, un lieu, une branche, et « qui êtes-vous ». */
import { $, etat, grand, icone } from './outils.js';
import { ecrit, enrichi, enumere, majuscule, de } from './texte.js';
import { generation } from './famille.js';
import { distance, litLieu, longueur } from './presence.js';
import { ficheAnnee, toutPres } from './annee.js';
import { carteDocument, dates, entete, groupe, lienDocument, medaillon, nombre, ouvreExtrait, personnel, precisionLieu, rang, rangLieu, rangPersonne, rangs, rangsRecits, section, teinte, vueDuCiel } from './morceaux.js';

const personne = id => etat.donnees.personnes.get(id);
const ruban = documents => documents.length ? `<div class="ruban">${documents.map(d => carteDocument(d)).join('')}</div>` : '';
const periode = annees => annees.length ? `${Math.min(...annees)}–${Math.max(...annees)}` : '';

/* ------------------------------------------------------------------ une personne */

/** Sans texte écrit à la main, une phrase dit au moins de qui la personne est le parent. */
function phraseSimple(p, enfants, parents) {
  if (!enfants.length) return '';
  const noms = enfants.map(e => `[[personne:${e.id}|${e.nomComplet}]]`);
  const liste = noms.length > 1 ? `${noms.slice(0, -1).join(', ')} et ${noms.at(-1)}` : noms[0];
  const lien = de(enfants[0].nomComplet).startsWith('d\'') ? 'd\'' : 'de ';
  const est = enfants.some(e => e.parentsIncertains) ? 'est sans doute' : 'est';
  return `${p.nomComplet} ${est} ${p.sexe === 'F' ? 'la mère' : 'le père'} ${lien}${liste}.${parents.length ? '' : ' On ne connaît pas encore ses parents.'}`;
}

/** Les dates du GEDCOM : naissance, unions, décès. */
function datesDuGedcom(p) {
  const e = p.sexe === 'F' ? 'e' : '';
  const faits = [[p.naissance, `Né${e}`], ...p.unions.map(u => [u, `Union avec ${personne(u.conjoint)?.nomComplet ?? 'une autre personne'}`]), [p.deces, `Mort${e}`]];
  return faits.filter(([d]) => d?.annee && d.lieu).map(([d, titre]) => ({ annee: d.annee, titre, texte: d.lieu.split(', ').slice(0, 2).join(', ') }));
}

/** Chaque métier, l'année où un acte le dit, et cet acte. */
const metiers = p => rangs(p.emplois.map(({ nom, annee, document }) => {
  const acte = etat.donnees.document.get(document), detail = [annee, acte?.titre].filter(Boolean).join(', ');
  return acte ? rang({ lien: lienDocument(acte), avant: `<span class="signe">${icone('documents')}</span>`, titre: nom, detail }) : '';
}).filter(Boolean));

const PREUVES = {
  acte: () => 'Lu dans un acte.',
  'lien-a-prouver': id => `Lu dans un acte. Son lien avec ${etat.famille.designationDe(id)} reste à prouver.`,
  'arbre-en-ligne': () => 'Trouvé dans un arbre en ligne ou transmis par la famille. Pas encore vérifié dans les registres.',
};

/** « Naît en 1750 à Saint-Exemple. À 24 ans, elle épouse Pierre. » : ce que l'arbre permet de raconter de chacun. */
function vieEnBref(p, enfants) {
  const elle = p.sexe === 'F', il = elle ? 'elle' : 'il', ou = d => d.lieu ? ` à ${litLieu(d.lieu).commune}`.replace(' à Le ', ' au ').replace(' à Les ', ' aux ') : '', phrases = [];
  const net = d => d?.annee && d.precision === 'exacte', datee = d => d?.annee && ['exacte', 'vers'].includes(d.precision), quand = d => `${net(d) ? 'en' : 'vers'} ${d.annee}`;
  const age = d => datee(p.naissance) && net(d) ? `À ${net(p.naissance) ? '' : 'environ '}${ans(p.naissance, d)} ans, ` : '';
  const berceau = etat.donnees.presence.berceau(p), commune = p.naissance?.lieu && litLieu(p.naissance.lieu).commune;
  const natal = berceau ? ou(p.naissance).replace(commune.replace(/^Les? /, ''), nom => `[[lieu:${berceau.id}|${nom}]]`) : ou(p.naissance ?? {});
  if (datee(p.naissance)) phrases.push(`${p.prenom || p.nomComplet} naît ${quand(p.naissance)}${natal}.`);
  for (const u of p.unions.filter(net).sort((a, b) => a.annee - b.annee)) {
    const autre = personne(u.conjoint);
    if (autre) phrases.push(`${age(u) || `En ${u.annee}, `}${il} épouse [[personne:${autre.id}|${autre.nomComplet}]].`);
  }
  /* Un enfant encore en vie est caché : pour les plus récents, le compte serait faux. */
  if (enfants.length > 1 && enfants.every(e => (e.naissance?.annee ?? 0) < 1900)) phrases.push(`On lui connaît ${enfants.length} enfants.`);
  if (datee(p.deces)) phrases.push(age(p.deces) && ans(p.naissance, p.deces) > 0 ? `${age(p.deces)}${il} meurt${ou(p.deces)}.` : `${majuscule(il)} meurt ${quand(p.deces)}${ou(p.deces)}.`);
  return phrases.length > 1 ? phrases.join(' ') : '';
}

/** Les années révolues entre deux dates, au mois près quand on le connaît. */
const ans = (a, b) => b.annee - a.annee - (a.mois && b.mois && (b.mois < a.mois || (b.mois === a.mois && b.jour < a.jour)) ? 1 : 0);

/** L'histoire du pays, à l'âge que cette personne avait. Seulement les années où l'on est sûr qu'elle vit. */
function deSonVivant(p) {
  const { naissance } = p, v = etat.donnees.presence.vie(p.id);
  if (!naissance?.annee || !['exacte', 'vers'].includes(naissance.precision)) return '';
  const vus = etat.famille.histoire.filter(h => h.annee - naissance.annee >= 4 && h.annee < v.derniere)
    /* Une seule ligne par année : la fiche de l'année dit le reste. */
    .filter((h, i, tous) => h === (tous.find(x => x.annee === h.annee && x.region === 'France') ?? tous.find(x => x.annee === h.annee)));
  return vus.length ? `<ul class="vivant">${vus.map(h => `<li><time>${h.annee - naissance.annee} ans</time><a href="#en-${h.annee}">${ecrit(h.titre)}<small>${h.annee}</small></a></li>`).join('')}</ul>` : '';
}

/** L'époque, écrite à la main (« autour »), puis les grandes dates à l'âge qu'avait cette personne. */
function autour(p) {
  const dates = deSonVivant(p);
  return `${p.autour ? `<p>${enrichi(p.autour)}</p>` : ''}${dates && p.autour ? '<h4>Ce qui se passe de son vivant</h4>' : ''}${dates}`;
}

/** Le lieu de sa naissance, hier et aujourd'hui, avec un lien vers sa fiche. */
function paysNatal(p) {
  const l = etat.donnees.presence.berceau(p);
  if (!l) return '';
  const vue = vueDuCiel(l.id), { hameau } = litLieu(p.naissance.lieu);
  const dit = l.genre !== 'bourg' ? '' : hameau ? `Le hameau (${hameau}) n'est pas encore situé : la vue montre le bourg.` : 'L\'arbre ne connaît que la commune : la vue montre le bourg, pas la maison.';
  return `${rangs([rangLieu(l)])}${vue ? `<div class="natal">${vue}${dit ? `<p class="legende">${ecrit(dit)}</p>` : ''}</div>` : ''}`;
}

function fichePersonne(p) {
  const { famille, donnees } = etat, tous = ids => [...new Set(ids)].map(personne).filter(Boolean);
  const parents = tous([p.pere, p.mere]), conjoints = tous(p.conjoints), enfants = tous(p.enfants);
  const dansLArbre = enfants.filter(e => famille.sosa(e.id) !== undefined), autres = enfants.filter(e => !dansLArbre.includes(e));
  const fratrie = tous(parents.flatMap(x => x.enfants)).filter(x => x !== p);
  const actes = donnees.documents.filter(d => personnel(d) && d.personnes.includes(p.id));
  /* Ce que raconte evenements.json, puis ce que l'arbre seul connaît. */
  const evenements = donnees.evenements.filter(e => e.personnes.includes(p.id)), racontees = new Set(evenements.map(e => e.annee));
  const vie = [...evenements, ...datesDuGedcom(p).filter(d => !racontees.has(d.annee))].sort((a, b) => a.annee - b.annee);
  const lien = famille.lien(p), pourVous = famille.lienAvec(p), fois = famille.plusieursFois(p), m = p.ecriture;
  const texte = p.texte ?? [vieEnBref(p, enfants), phraseSimple(p, dansLArbre.length ? dansLArbre : enfants, parents)].filter(Boolean).join(' ');
  return `${entete(p.nomComplet, `<p>${ecrit([p.dates, p.metier].filter(Boolean).join(' · '))}${lien ? `<br>${ecrit(lien)}` : ''}</p>${pourVous ? `<p class="vous">Pour vous : ${ecrit(pourVous)}</p>` : ''}`, medaillon(p, { classe: 'grand' }))}
    ${m ? ouvreExtrait(m.document, m.cadre, m.legende, m.legende) : ''}
    ${texte ? `<p>${enrichi(texte)}</p>` : ''}
    ${fois ? `<p class="carrefour">${icone('rejoint')}<span>${enrichi(fois)}</span></p>` : ''}
    ${ruban(actes)}
    ${section(p.sexe === 'F' ? 'Là où elle est née' : 'Là où il est né', paysNatal(p))}
    ${section('Sa vie en dates', dates(vie))}
    ${section(p.emplois.length > 1 ? 'Ses métiers' : 'Son métier', metiers(p))}
    ${section(p.sexe === 'F' ? 'L\'histoire autour d\'elle' : 'L\'histoire autour de lui', autour(p))}
    ${section('Sa famille', groupe(p.parentsIncertains ? 'Ses parents probables' : 'Ses parents', parents.map(x => rangPersonne(x)))
      + groupe(conjoints.length > 1 ? 'Ses unions' : p.sexe === 'F' ? 'Son époux' : 'Son épouse', conjoints.map(x => rangPersonne(x)))
      + groupe(dansLArbre.length > 1 ? 'Ses enfants dans la lignée' : dansLArbre[0]?.parentsIncertains ? 'Son enfant probable dans la lignée' : 'Son enfant dans la lignée', dansLArbre.map(x => rangPersonne(x)))
      + groupe(dansLArbre.length ? 'Ses autres enfants' : 'Ses enfants', autres.map(x => rangPersonne(x)))
      + (p.enfantsConnus ? `<h4>Ses enfants connus</h4><p>${enrichi(p.enfantsConnus)}</p>` : '')
      + groupe('Ses frères et sœurs', fratrie.map(x => rangPersonne(x)))
      + (p.fratrie ? `<h4>Frères et sœurs</h4><p>${enrichi(p.fratrie)}</p>` : ''))}
    ${section('Dans les récits', rangsRecits('personne', p.id))}
    ${section('Tout près, à la même époque', toutPres(p))}
    ${p.aChercher ? section('À chercher', `<p>${enrichi(p.aChercher)}</p>`) : ''}
    <div class="preuve">${medaillon(p, { classe: 'muet' })}<span>${ecrit(PREUVES[p.preuve](p.id))}</span></div>
    <div class="actions-fiche">${etat.onglet !== 'arbre' && donnees.familles.some(f => f.sosa(p.id) !== undefined) ? `<a class="bouton" href="#arbre-${p.id}">Voir dans l’arbre</a>` : ''}</div>`;
}

/* ------------------------------------------------------------------ un lieu */

/** Les lieux de la famille les plus proches, à dix kilomètres au plus. */
const voisinage = l => etat.famille.lieux.filter(x => x !== l && x.lat !== undefined && l.lat !== undefined).map(x => [distance(l, x), x]).filter(([km]) => km <= 10)
  .sort(([a], [b]) => a - b).slice(0, 4).map(([km, x]) => rang({ lien: `l-${x.id}`, avant: `<span class="signe">${icone('lieux')}</span>`, titre: majuscule(x.nom), detail: `à ${longueur(km)}, à vol d'oiseau` }));

/** Pour y aller vraiment : la carte d'aujourd'hui et l'itinéraire, sur d'autres sites. */
const surPlace = ({ lat, lon }) => lat === undefined ? '' : `<a class="bouton" href="https://www.openstreetmap.org/?mlat=${lat}&amp;mlon=${lon}#map=15/${lat}/${lon}" target="_blank" rel="noopener">Carte actuelle</a><a class="bouton" href="https://www.google.com/maps/dir/?api=1&amp;destination=${lat},${lon}" target="_blank" rel="noopener">Y aller</a>`;

function ficheLieu(l) {
  const { documents, evenements } = etat.donnees;
  const vues = documents.filter(d => d.lieu === l.id && d.genre !== 'vue-du-ciel')
    .sort((a, b) => (b.genre === 'carte-postale') - (a.genre === 'carte-postale') || a.annee - b.annee);
  const ici = evenements.filter(e => e.lieu === l.id), gens = [...new Set(ici.flatMap(e => e.personnes))].slice(0, 8);
  const ciel = documents.find(d => d.lieu === l.id && d.genre === 'vue-du-ciel');
  return `${entete(majuscule(l.nom), `<p>${ecrit(precisionLieu(l))}</p>`)}
    ${l.texte ? `<p>${enrichi(l.texte)}</p>` : ''}
    ${ciel ? `${vueDuCiel(l.id)}<p class="legende">${ecrit(ciel.legende ?? ciel.note ?? '')}</p>` : ''}
    ${ruban(vues)}
    ${section('Ce qui s\'y passe', dates(ici, { ici: l.id }))}
    ${section('Qui y passe', rangs(gens.map(id => rangPersonne(personne(id)))))}
    ${section('Dans les récits', rangsRecits('lieu', l.id))}
    ${section('Tout près', rangs(voisinage(l)))}
    <div class="actions-fiche">${etat.donnees.recits.get(l.id) ? `<a class="bouton" href="#recit-${l.id}">Lire son histoire</a>` : ''}${etat.onglet !== 'lieux' && etat.famille.surLaCarte(l) ? `<a class="bouton" href="#lieux-${l.id}">Voir sur la carte</a>` : ''}${surPlace(l)}</div>`;
}

/* ------------------------------------------------------------------ une branche */

/** Les personnes d'une branche, avec leurs années connues. */
function membres(famille, branche) {
  const gens = [...new Set([...famille.cases].filter(([n]) => famille.branche(n) === branche).sort(([a], [b]) => a - b).map(([, p]) => p))];
  return { gens, annees: gens.flatMap(p => [p.naissance?.annee, p.deces?.annee]).filter(Boolean) };
}
const resume = ({ gens, annees }) => [nombre(gens.length, 'personne'), periode(annees)].filter(Boolean).join(' · ');
const sceau = (b, classe = '') => `<span class="medaillon ${classe}" ${teinte(b.teinte)} aria-hidden="true">${ecrit(b.nom[0])}</span>`;

function ficheBranche(b) {
  const { famille, donnees } = etat, m = membres(famille, b), ids = new Set(m.gens.map(p => p.id));
  const touche = x => x.personnes.some(id => ids.has(id)), premier = m.gens[0];
  const passages = [...new Set(donnees.evenements.filter(touche).map(e => e.lieu).filter(Boolean))].map(id => donnees.lieux[id]);
  /* Une branche s'ouvre avec une épouse : son mari est la case d'à côté, son enfant celle d'en dessous. */
  const mari = b.sosa % 2 && famille.cases.get(b.sosa - 1), enfant = famille.cases.get(b.sosa >> 1), lie = mari || enfant;
  const lien = mari ? 'épouse' : premier.sexe === 'F' ? 'mère' : 'père', de1 = lie && de(lie.nomComplet).replace(lie.nomComplet, '');
  const entree = b.famille
    ? `Lignée suivie sur ${generation(famille.sosa(m.gens.at(-1).id)) - generation(b.sosa) + 1} générations.`
    : `Cette branche entre dans l'arbre avec [[personne:${premier.id}|${premier.nomComplet}]]${lie ? `, ${lien} ${de1}[[personne:${lie.id}|${lie.nomComplet}]]` : ''}.`;
  return `${entete(famille.titreDe(b), `<p>${ecrit(resume(m))}</p>`, sceau(b, 'grand'))}
    <p>${enrichi(entree)}</p>
    ${ruban(donnees.documents.filter(d => personnel(d) && touche(d)))}
    ${section('Les personnes', rangs(m.gens.map(p => rangPersonne(p))))}
    ${section('Les lieux', rangs(passages.map(rangLieu)))}
    <div class="actions-fiche"><a class="bouton" href="#arbre-${premier.id}">Voir dans l’arbre</a></div>`;
}

/* ------------------------------------------------------------------ « qui êtes-vous ? » */

const couple = f => enumere(f.racine.map(personne).filter(p => p && !p.anonyme).map(p => p.court));

const REPONSES = [[1, 'Enfant'], [2, 'Petit-enfant'], [3, 'Arrière-petit-enfant'], [4, 'Arrière-arrière-petit-enfant'], [0, 'Je regarde simplement']];

/** Une question par couple de départ : dans un arbre commun, on peut être parent d'un seul des deux. */
function ficheMoi() {
  const { simples } = etat.famille;
  return `${entete('Et vous, qui êtes-vous ?')}
    ${simples.map(f => `<p>${ecrit(`Pour ${couple(f)}, vous êtes :`)}</p>
    <div class="reponses-moi">${REPONSES.map(([n, mot]) => `<button data-moi="${n}" data-de="${f.id}" aria-pressed="${n === f.moi}">${mot}</button>`).join('')}</div>`).join('')}
    <p class="legende">${ecrit('Chaque fiche vous dira alors ce que la personne est pour vous. La réponse reste sur votre appareil.')}</p>`;
}

export const FICHES = { p: fichePersonne, l: ficheLieu, b: ficheBranche, en: ficheAnnee, moi: ficheMoi };

/* ------------------------------------------------------------------ le panneau */

const panneau = $('#fiche');
let retourFocus = null;
export const ficheOuverte = () => panneau.classList.contains('ouverte');

/** Ouvre le panneau. `haute` : sur téléphone, il couvre presque tout l'écran. `basse` : il en laisse la moitié à la vue. */
export function ouvreFiche(contenu, { haute, basse, retour }) {
  if (!ficheOuverte()) {
    retourFocus = document.activeElement;
    panneau.classList.toggle('haute', haute && !grand.matches);
    panneau.classList.toggle('basse', Boolean(basse) && !grand.matches);
    void panneau.offsetHeight;   /* la hauteur change avant l'ouverture : la vue peut s'y fier */
  }
  panneau.inert = false;
  panneau.classList.add('ouverte', 'sur-fiche');
  document.body.classList.add('fiche-ouverte');
  $('#fiche-retour').style.visibility = retour ? '' : 'hidden';
  panneau.classList.toggle('deux-boutons', Boolean(retour));
  const corps = $('.corps', panneau);
  corps.innerHTML = contenu;
  corps.scrollTop = 0;
  $('h2', corps).focus({ preventScroll: true });
}

export function fermeFiche() {
  if (!ficheOuverte()) return;
  panneau.classList.remove('ouverte', 'haute', 'basse');
  panneau.style.height = '';
  panneau.inert = true;
  document.body.classList.remove('fiche-ouverte');
  if (retourFocus?.isConnected) retourFocus.focus({ preventScroll: true });
}

/** Sur téléphone, la poignée agrandit, réduit ou ferme la fiche. */
export function poignee(ferme) {
  const barre = $('.poignee', panneau);
  let y0 = 0, h0 = 0, chemin = 0;
  barre.addEventListener('pointerdown', e => {
    if (grand.matches || e.target.closest('button')) return;
    y0 = e.clientY;
    h0 = panneau.offsetHeight;
    chemin = 0;
    barre.setPointerCapture(e.pointerId);
    panneau.classList.add('tiree');
  });
  barre.addEventListener('pointermove', e => {
    if (!panneau.classList.contains('tiree')) return;
    chemin = Math.max(chemin, Math.abs(e.clientY - y0));
    panneau.style.height = `${Math.max(60, Math.min(innerHeight * 0.96, h0 + y0 - e.clientY))}px`;
  });
  const fin = () => {
    if (!panneau.classList.contains('tiree')) return;
    const part = panneau.offsetHeight / innerHeight;
    panneau.classList.remove('tiree');
    panneau.style.height = '';
    if (chemin < 6) panneau.classList.toggle('haute');
    else if (part < 0.38) ferme();
    else panneau.classList.toggle('haute', part > 0.7);
  };
  barre.addEventListener('pointerup', fin);
  barre.addEventListener('pointercancel', fin);
}
