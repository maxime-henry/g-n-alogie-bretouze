/* La visionneuse : l'acte en grand, ses mots à toucher, le texte d'époque et sa traduction. */
import { $, $$, etat, icone, image } from './outils.js';
import { ecrit, enrichi, majuscule } from './texte.js';
import { autour, transcriptions } from './curiosites.js';
import { geste } from './geste.js';
import { comparaison, lienDocument, personnel, rangLieu, rangPersonne, rangs, vignette, vueDuCiel } from './morceaux.js';

const zone = $('#visionneuse');
let ouvert = null, retourFocus = null;
/** Le texte d'un acte, avec ses passages à toucher. Des signes réservés tiennent leur place pendant la mise en forme. */
function texteTouche(d, version) {
  const cle = version === 'texte' ? 'passage' : 'actuel';
  const places = (d.mots ?? []).map((m, n) => ({ n, de: m[cle] ? d[version].indexOf(m[cle]) : -1, l: m[cle]?.length })).filter(p => p.de >= 0).sort((a, b) => b.de - a.de);
  let t = d[version];
  for (const { n, de, l } of places) t = `${t.slice(0, de)}\uE000${n}\uE001${t.slice(de, de + l)}\uE002${t.slice(de + l)}`;
  return enrichi(t).replace(/\uE000(\d+)\uE001/g, '<span class="a-toucher" role="button" tabindex="0" data-mot="$1" aria-pressed="false">').replace(/\uE002/g, '</span>');
}
const lies = d => Boolean(d.image && d.mots?.some(m => m.passage));

export const documentOuvert = () => ouvert !== null;

const date = d => personnel(d) || d.genre === 'curiosite';
const voisin = (d, sens, texte) => !d ? '' : `<a class="bouton ${sens}" href="#${lienDocument(d)}">${sens === 'avant' ? icone('retour') : ''}${ecrit(date(d) ? d.annee : texte)}${sens === 'apres' ? icone('suite') : ''}</a>`;

export function ouvreDocument(d) {
  const { donnees, famille } = etat, mots = d.mots ?? [], 
    /* Actes, photos et lettres se suivent dans l'ordre du temps. Les images du pays restent entre elles. */
    pareil = x => personnel(d) ? personnel(x) : x.genre === d.genre, memes = famille.documents.filter(pareil);
  const freres = (d.genre === 'curiosite' ? [...donnees.curiosites.curiosites] : memes.includes(d) ? memes : donnees.documents.filter(pareil)).sort((a, b) => a.annee - b.annee), i = freres.indexOf(d);
  if (!ouvert) retourFocus = document.activeElement;
  const sansImage = !d.image && !d.images;
  zone.classList.toggle('sans-image', sansImage);
  zone.innerHTML = `<div class="champ" ${d.images || sansImage ? '' : 'tabindex="0" role="application" aria-label="Image. Flèches pour se déplacer, plus et moins pour zoomer."'}>
      ${sansImage ? '' : d.images ? `<div class="plein-ciel">${vueDuCiel(d.lieu)}</div>` : `<div class="toile"><img alt="${ecrit(d.titre)}, ${ecrit(d.date)}"></div><div class="cadres"></div>`}
      <div class="commandes"><div><button class="noir" data-voir="fermer" aria-label="Fermer le document">${icone('ferme')}</button></div>
        <div>${mots.length ? '<button class="noir mots-longs" data-voir="tout" hidden>Voir tout</button>' : ''}${mots.length ? `<button class="noir" data-voir="reperes" aria-pressed="true" aria-label="Montrer ou cacher les repères">${icone('reperes')}</button>` : ''}${d.page ? '<button class="noir mots-longs" data-voir="page">Page entière</button>' : ''}</div></div>
      ${mots.length ? `<div class="legende-mot" hidden><button class="noir" data-voir="mot-avant" aria-label="Passage précédent">${icone('retour')}</button><p role="status"></p><button class="noir" data-voir="mot-apres" aria-label="Passage suivant">${icone('suite')}</button></div>` : ''}</div>
    <div class="lecture sur-fiche"><h2 tabindex="-1">${ecrit(d.titre)}<small>${ecrit(majuscule(d.date))}</small></h2>
      ${d.note ? `<p>${enrichi(d.note)}</p>` : ''}${d.images && d.legende ? `<p>${ecrit(d.legende)}</p>` : ''}
      ${mots.length && !lies(d) ? `<div class="mots" role="group" aria-label="Mots à toucher">${mots.map((m, n) => `<button data-mot="${n}" aria-pressed="false"><b>${n + 1}</b>${ecrit(m.mot)}</button>`).join('')}</div>` : ''}
      ${lies(d) ? `<p class="invite">${ecrit('Touchez un passage souligné : l\'image s\'en approche.')}</p>` : ''}
      ${d.texte ? `<div class="segments" role="group" aria-label="Version du texte"><button data-version="texte" aria-pressed="true">Comme à l’époque</button><button data-version="aujourdhui" aria-pressed="false">En français d’aujourd’hui</button></div><p class="transcription">${texteTouche(d, 'texte')}</p>` : d.genre === 'curiosite' ? transcriptions(d) : ''}
      ${d.comparaison ? comparaison(d.comparaison) : ''}
      ${d.autour ? autour(d.autour) : ''}
      ${rangs([...d.personnes.map(id => rangPersonne(donnees.personnes.get(id))), ...(d.lieu ? [rangLieu(donnees.lieux[d.lieu])] : [])])}
      ${d.genre === 'acte' && d.lien === 'a-prouver' ? `<p class="source">${ecrit(`Acte lu. Le lien avec ${famille.designationDe(d.personnes[0])} reste à prouver.`)}</p>` : ''}
      <p class="source">${ecrit(d.source.texte)}.${d.source.lien ? ` <a href="${ecrit(d.source.lien)}" target="_blank" rel="noopener">${d.genre === 'acte' || /\/\/archives\./.test(d.source.lien) ? 'Voir le registre aux archives' : 'Voir l’original'}</a>` : ''}${d.source.licence ? ` <a href="${ecrit(d.source.licence.lien)}" target="_blank" rel="noopener">${ecrit(`Licence ${d.source.licence.nom}`)}</a>` : ''}</p>
      <div class="voisins">${voisin(freres[i - 1], 'avant', 'Précédent')}${voisin(freres[i + 1], 'apres', 'Suivant')}</div>
      <nav class="bande-docs" aria-label="Tous les documents">${freres.map(x => `<a href="#${lienDocument(x)}" ${x === d ? 'aria-current="true"' : ''} aria-label="${ecrit(`${x.annee}, ${x.titre}`)}"><img loading="lazy" src="${vignette(x)}" alt=""><span>${date(x) ? x.annee : ''}</span></a>`).join('')}</nav></div>`;
  zone.hidden = false;
  const bande = $('.bande-docs', zone), ici = $('[aria-current]', bande);
  if (ici) bande.scrollLeft = ici.offsetLeft - bande.offsetLeft - (bande.clientWidth - ici.offsetWidth) / 2;
  document.body.classList.add('document-ouvert');
  for (const x of [$('#tete'), $('#vues'), $('#fiche')]) x.inert = true;
  ouvert = { d, surPage: false, cadres: [], largeur: 0, hauteur: 0, main: null };
  if (d.image) {
    const champ = $('.champ', zone);
    ouvert.main = geste(champ, {
      max: 7, peint, monde: () => [0, 0, ouvert.largeur, ouvert.hauteur],
      min: () => Math.min(champ.clientWidth / ouvert.largeur, champ.clientHeight / ouvert.hauteur) * 0.8,
      touche(cible) {
        const repere = cible?.closest('.mot'), bouton = cible?.closest('.noir');
        if (repere?.dataset.mot) montreMot(+repere.dataset.mot);
        else if (bouton) bouton.click();
        return Boolean(repere || bouton);
      },
    });
    montreImage(false);
  }
  $('h2', zone).focus({ preventScroll: true });
}

/** Passe au document d'avant ou d'après : -1 ou 1. */
export const tourne = sens => { if (ouvert) $(`.voisins .${sens < 0 ? 'avant' : 'apres'}`, zone)?.click(); };

export function fermeDocument() {
  if (!ouvert) return;
  ouvert = null;
  zone.hidden = true;
  zone.innerHTML = '';
  document.body.classList.remove('document-ouvert');
  for (const x of [$('#tete'), $('#vues')]) x.inert = false;
  $('#fiche').inert = !$('#fiche').classList.contains('ouverte');
  if (retourFocus?.isConnected) retourFocus.focus({ preventScroll: true });
}

/** L'acte seul, ou la page entière du registre avec l'acte entouré. */
function montreImage(surPage) {
  const { d } = ouvert, i = surPage ? d.page : d.image, toile = $('.toile', zone);
  Object.assign(ouvert, { surPage, largeur: i.largeur, hauteur: i.hauteur, cadres: surPage ? (d.page.cadre ? [d.page.cadre] : []) : (d.mots ?? []).map(m => m.cadre) });
  Object.assign(toile.style, { width: `${i.largeur}px`, height: `${i.hauteur}px` });
  $('img', toile).src = image(i.fichier);
  $('.cadres', zone).innerHTML = ouvert.cadres.map((_, n) => surPage ? '<div class="mot choisi"></div>' : `<div class="mot" data-mot="${n}"><b>${n + 1}</b></div>`).join('');
  $('.champ', zone).classList.toggle('sur-page', surPage);
  const bouton = $('[data-voir="page"]', zone);
  if (bouton) bouton.textContent = surPage ? 'L’acte seul' : 'Page entière';
  const reperes = $('[data-voir="reperes"]', zone);
  if (reperes) reperes.hidden = surPage;
  quitteMot();
  cadre(false);
}

/** Cadrage d'ouverture : l'image entière, ou le début de l'acte s'il est trop long pour être lisible. */
function cadre(doux) {
  const { d, main, largeur: w, hauteur: h, surPage } = ouvert, champ = $('.champ', zone), W = champ.clientWidth, H = champ.clientHeight, forme = w / h;
  if (!surPage && forme > W / H * 1.9) {
    const s = Math.max(Math.min(1.1, H * 0.62 / h), W / w);
    if (w * s > W) {
      const m = d.mots?.[d.motDepart ?? 0]?.cadre, x = Math.min(w - W / 2 / s, Math.max(W / 2 / s, m ? m[0] + m[2] / 2 : 0));
      return main.va(x, h / 2, s, W / 2, H / 2 + 14, doux);
    }
  }
  if (!surPage && forme < 0.8 && d.genre === 'acte') {
    const s = (W - 8) / w;
    return main.va(w / 2, (H / 2 - 54) / s, s, W / 2, H / 2, doux);
  }
  main.cadre([0, 0, w, h], { gauche: 0, droite: W, haut: 0, bas: H }, 8, doux);
}

function peint(vue) {
  if (!ouvert) return;
  $('.toile', zone).style.transform = `translate(${vue.x}px, ${vue.y}px) scale(${vue.s})`;
  $$('.mot', zone).forEach((m, i) => {
    const [x, y, l, h] = ouvert.cadres[i];
    m.style.transform = `translate(${vue.x + x * vue.s}px, ${vue.y + y * vue.s}px)`;
    m.style.width = `${l * vue.s}px`;
    m.style.height = `${h * vue.s}px`;
    /* Le numéro se tient juste devant le mot, sans sortir de l'écran. */
    m.style.setProperty('--ecart', `${Math.max(-14, Math.min(4, 6 - vue.x - x * vue.s))}px`);
  });
}

/** L'image s'approche d'un mot, le reste s'assombrit, et l'explication s'affiche. */
function vaAuMot(rang) {
  if (ouvert.surPage) montreImage(false);
  const { mot, explication, cadre: [x, y, l, h] } = ouvert.d.mots[rang], champ = $('.champ', zone), W = champ.clientWidth, H = champ.clientHeight;
  champ.classList.remove('sans-reperes');
  $('[data-voir="reperes"]', zone).setAttribute('aria-pressed', 'true');
  $$('.cadres .mot', zone).forEach((m, i) => m.classList.toggle('choisi', i === rang));
  marque(rang);
  const legende = $('.legende-mot', zone);
  legende.hidden = $('[data-voir="tout"]', zone).hidden = false;
  $('p', legende).innerHTML = `<em>${ecrit(mot)}</em>${ecrit(explication ?? '')}`;
  ouvert.mot = rang;
  /* Le passage se place entre les boutons du haut et la légende du bas. */
  const haut = 62, bas = legende.offsetHeight + 18, place = Math.max(60, H - haut - bas);
  ouvert.main.va(x + l / 2, y + h / 2, Math.min((W - 40) / l, place / h, 3.4), W / 2, haut + place / 2);
}

/** Le passage choisi est le même dans le texte, dans la liste et sur l'image. */
function marque(rang) {
  $$('.lecture [data-mot]', zone).forEach(m => m.setAttribute('aria-pressed', String(+m.dataset.mot === rang)));
}

function quitteMot() {
  ouvert.mot = null;
  const legende = $('.legende-mot', zone);
  if (!legende) return;
  legende.hidden = $('[data-voir="tout"]', zone).hidden = true;
  if (!ouvert.surPage) $$('.cadres .mot', zone).forEach(m => m.classList.remove('choisi'));
  marque(-1);
}

/** Depuis l'image ou les flèches : le texte défile jusqu'au passage. */
function montreMot(rang) {
  vaAuMot(rang);
  $(`.lecture [data-mot="${rang}"]`, zone)?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

export const recadre = () => { if (ouvert?.main) cadre(false); };

zone.addEventListener('click', e => {
  if (!ouvert) return;
  const mot = e.target.closest('.lecture [data-mot]')?.dataset.mot, version = e.target.closest('[data-version]')?.dataset.version, action = e.target.closest('[data-voir]')?.dataset.voir;
  if (mot) vaAuMot(+mot);
  if (version) {
    const p = $('.lecture .segments + p', zone);
    p.className = version === 'texte' ? 'transcription' : 'version-actuelle';
    p.innerHTML = `${version === 'aujourdhui' && ouvert.d.resume ? `<span class="en-bref"><b>En bref.</b> ${enrichi(ouvert.d.resume)}</span>` : ''}${texteTouche(ouvert.d, version)}`;
    marque(ouvert.mot ?? -1);
    $$('[data-version]', zone).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.version === version)));
  }
  if (action === 'fermer') zone.dispatchEvent(new Event('fermer'));
  if (action === 'tout') { quitteMot(); cadre(true); }
  if (action === 'mot-avant' || action === 'mot-apres') {
    const n = ouvert.d.mots.length;
    montreMot((ouvert.mot + (action === 'mot-avant' ? n - 1 : 1)) % n);
  }
  if (action === 'page') montreImage(!ouvert.surPage);
  if (action === 'reperes') {
    const caches = $('.champ', zone).classList.toggle('sans-reperes');
    e.target.closest('[data-voir]').setAttribute('aria-pressed', String(!caches));
    $$('.cadres .mot', zone).forEach(m => m.classList.remove('choisi'));
  }
});

/* Un passage du texte se choisit aussi au clavier. */
zone.addEventListener('keydown', e => {
  if (!e.target.matches?.('.a-toucher') || (e.key !== 'Enter' && e.key !== ' ')) return;
  e.preventDefault();
  vaAuMot(+e.target.dataset.mot);
});
