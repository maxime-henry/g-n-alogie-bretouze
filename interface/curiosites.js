/* Les curiosités : ce que les registres ont de drôle ou d'étrange. Tout est dans donnees/curiosites.json.
   Chacune s'ouvre dans la visionneuse, comme un document. */
import { $, $$, etat, image } from './outils.js';
import { ecrit, enrichi, majuscule } from './texte.js';
import { sommaire } from './recit.js';

let choix = 'tout', derniere = null;

/** Le document qui éclaire une curiosité : une lettre, une loi, un livre. */
export const autour = a => `<aside class="autour"><small>${ecrit(majuscule(a.date))}</small><h4>${ecrit(a.titre)}</h4><p>${enrichi(a.texte)}</p>${a.image ? `<img loading="lazy" decoding="async" src="${image(a.image.fichier)}" width="${a.image.largeur}" height="${a.image.hauteur}" alt="${ecrit(a.titre)}">` : ''}
  <p class="source">${ecrit(a.source)}.${a.lien ? ` <a href="${ecrit(a.lien)}" target="_blank" rel="noopener">Ouvrir la source</a>` : ''}</p></aside>`;

export const archive = s => s.lien ? `<a href="${ecrit(s.lien)}" target="_blank" rel="noopener">${/\/\/archives\./.test(s.lien) ? 'Voir le registre aux archives' : 'Voir la source'}</a>` : '';

/** Les transcriptions d'un texte : la sienne, ou celles des actes que sa note cite par [[document:…]]. */
export function transcriptions({ texte, note, source }) {
  const actes = texte ? [{ texte, source }] : [...new Set([...(note ?? '').matchAll(/\[\[document:([^|\]]+)/g)].map(m => m[1]))].map(id => etat.donnees.documents.find(d => d.id === id)).filter(d => d?.texte);
  return actes.length ? `<details class="repli"><summary>${actes.length > 1 ? 'Lire les transcriptions' : 'Lire la transcription'}</summary>${actes.map(a => `${actes.length > 1 ? `<h4>${ecrit(a.titre)}</h4>` : ''}<p class="transcription">${enrichi(a.texte)}</p>${actes.length > 1 || !texte ? `<p class="source">${ecrit(a.source.texte)}. ${archive(a.source)}</p>` : ''}`).join('')}</details>` : '';
}

const carte = c => `<article class="trouvaille curiosite">${c.image ? `<a href="#c-${c.id}" aria-label="${ecrit(`Ouvrir : ${c.titre}`)}"><img loading="lazy" decoding="async" src="${image(c.image.fichier)}" width="${c.image.largeur}" height="${c.image.hauteur}" alt=""></a>` : ''}
  <div><small>${ecrit(majuscule(c.date))}<span>${ecrit(c.qui)}</span></small><h3><a href="#c-${c.id}">${ecrit(c.titre)}</a></h3><p>${enrichi(c.note)}</p>
  ${c.autour ? `<details class="repli"><summary>${ecrit(c.autour.titre)}</summary>${autour(c.autour)}</details>` : ''}
  ${transcriptions(c)}<p class="source">${ecrit(c.source.texte)}. ${archive(c.source)}</p></div></article>`;

const garde = (c, filtre) => filtre === 'tout' || (filtre === 'famille' ? c.famille : c.theme === filtre);

/** Deux colonnes sur un grand écran : chaque carte va dans la moins remplie, et l'ordre du temps reste à peu près lisible. */
function mur(liste) {
  const poids = c => (c.image ? Math.min(0.75, c.image.hauteur / c.image.largeur) * 480 : 0) + 190 + c.note.length * 0.55, colonnes = [[], []], hauts = [0, 0];
  for (const c of liste) {
    const i = hauts[0] <= hauts[1] ? 0 : 1;
    colonnes[i].push(c);
    hauts[i] += poids(c);
  }
  return colonnes.map(l => `<div>${l.map(carte).join('')}</div>`).join('');
}

export const curiosites = {
  prepare(section) {
    const { titre, themes, curiosites: toutes } = etat.donnees.curiosites;
    choix = 'tout';
    const filtres = [['tout', 'Tout'], ['famille', 'La famille'], ...themes].map(([id, nom]) => [id, nom, toutes.filter(c => garde(c, id)).length]).filter(([, , n]) => n);
    section.innerHTML = `<div class="page">${sommaire('curiosites')}<h2 class="enseigne">${ecrit(titre)}</h2>
      <p class="depart"><button class="bouton fort" data-hasard>${ecrit('Une page au hasard')}</button></p>
      <div class="puces" role="group" aria-label="Choisir un thème">${filtres.map(([id, nom, n]) => `<button class="puce" data-theme-curieux="${id}" aria-pressed="${id === choix}">${ecrit(nom)}<span>${n}</span></button>`).join('')}</div>
      <div class="mur">${mur(toutes)}</div></div>`;
    section.onclick = e => {
      if (e.target.closest('[data-hasard]')) {
        const autres = toutes.filter(c => garde(c, choix) && c.id !== derniere), c = autres[Math.floor(Math.random() * autres.length)] ?? toutes[0];
        derniere = c.id;
        location.hash = `c-${c.id}`;
        return;
      }
      const puce = e.target.closest('[data-theme-curieux]');
      if (!puce) return;
      choix = puce.dataset.themeCurieux;
      $$('[data-theme-curieux]', section).forEach(b => b.setAttribute('aria-pressed', String(b === puce)));
      $('.mur', section).innerHTML = mur(toutes.filter(c => garde(c, choix)));
    };
  },
};
