/* Ce que les outils partagent : lire le dossier sur le disque, parcourir ses textes, mesurer une image. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assemble, FICHIERS } from '../interface/donnees.js';
import { vivants } from '../interface/vivants.js';

export const chemin = (...morceaux) => path.join(fileURLToPath(new URL('..', import.meta.url)), ...morceaux);

/** Lit tout le dossier donnees/. `gens` : les personnes de l'arbre. `caches` : celles qui sont tenues pour vivantes. */
export function lisTout() {
  const json = fichier => {
    try {
      return JSON.parse(fs.readFileSync(chemin('donnees', fichier), 'utf8'));
    } catch (e) {
      throw new Error(`donnees/${fichier} ne se lit pas : ${e.message}`);
    }
  };
  const d = Object.fromEntries(FICHIERS.map(nom => [nom, json(`${nom}.json`)]));
  const recits = Object.fromEntries([...d.familles, ...d.site.recits ?? []].filter(x => x.recit).map(f => [f.recit, json(f.recit)]));
  const gedcom = fs.readFileSync(chemin('donnees', d.site.arbre), 'utf8');
  const gens = assemble(gedcom, d.personnes);
  return { d, recits, gedcom, gens, caches: new Set(vivants(gens)) };
}

/** Tous les textes d'un fichier, avec leur place : « [1747].mots[2].explication ». */
export function* textes(v, ou = '') {
  if (typeof v === 'string') yield [ou, v];
  else if (Array.isArray(v)) for (const [i, x] of v.entries()) yield* textes(x, `${ou}[${x?.id ?? i + 1}]`);
  else if (v) for (const [cle, x] of Object.entries(v)) yield* textes(x, ou ? `${ou}.${cle}` : cle);
}

/** Les images que les données utilisent. Les autres ne sont jamais publiées. */
export function imagesUtiles({ documents, cartes, vie, accueil, curiosites }, recits = {}) {
  const liste = documents.flatMap(d => [
    d.image?.fichier, d.page?.fichier, d.vignette, d.images?.plan, d.images?.hier, d.images?.aujourdhui,
    ...(d.comparaison?.morceaux ?? []).map(m => m.image),
  ]);
  for (const { tuiles: [nx, ny], fonds } of cartes) for (const f of fonds) {
    liste.push(f.image);
    for (let x = 0; x < nx; x++) for (let y = 0; y < ny; y++) liste.push(f.tuile.replace('{x}', x).replace('{y}', y));
  }
  for (const r of [vie, ...Object.values(recits)]) for (const c of r.chapitres) for (const b of c.blocs) liste.push(b.image?.fichier);
  liste.push(accueil.image?.fichier);
  for (const c of accueil.couches) liste.push(c.image?.fichier);
  for (const c of curiosites.curiosites) liste.push(c.image?.fichier, c.page?.fichier, c.autour?.image?.fichier);
  return new Set(liste.filter(Boolean));
}

/** Largeur et hauteur d'une image WebP, PNG ou JPEG, lues dans son en-tête. */
export function taille(fichier) {
  const o = fs.readFileSync(fichier), mot = (a, b) => o.toString('latin1', a, b);
  if (mot(1, 4) === 'PNG') return [o.readUInt32BE(16), o.readUInt32BE(20)];
  if (mot(8, 12) === 'WEBP') {
    if (mot(12, 16) === 'VP8X') return [o.readUIntLE(24, 3) + 1, o.readUIntLE(27, 3) + 1];
    if (mot(12, 16) === 'VP8L') return [(o.readUInt32LE(21) & 0x3fff) + 1, (o.readUInt32LE(21) >>> 14 & 0x3fff) + 1];
    return [o.readUInt16LE(26) & 0x3fff, o.readUInt16LE(28) & 0x3fff];
  }
  if (o.readUInt16BE(0) === 0xffd8) for (let i = 2; i < o.length - 9; i += 2 + o.readUInt16BE(i + 2)) {
    const marque = o[i + 1];
    if (marque >= 0xc0 && marque <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marque)) return [o.readUInt16BE(i + 7), o.readUInt16BE(i + 5)];
  }
  return null;
}

/** Écrit un objet en JSON lisible : ce qui est court tient sur une ligne. */
export function joli(v, marge = '') {
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (!Object.keys(v).length) return JSON.stringify(v);
  const liste = Array.isArray(v), dedans = `${marge}  `, plat = x => x === null || typeof x !== 'object' || (Array.isArray(x) && x.every(y => typeof y !== 'object'));
  if (Object.values(v).every(plat) && JSON.stringify(v).length <= 100) {
    return liste ? `[${v.map(x => JSON.stringify(x)).join(', ')}]` : `{ ${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${joli(x)}`).join(', ')} }`;
  }
  const lignes = liste ? v.map(x => dedans + joli(x, dedans)) : Object.entries(v).map(([k, x]) => `${dedans}${JSON.stringify(k)}: ${joli(x, dedans)}`);
  return `${liste ? '[' : '{'}\n${lignes.join(',\n')}\n${marge}${liste ? ']' : '}'}`;
}

/** Lance l'outil quand on l'appelle par son nom, pas quand un autre s'en sert. */
export function lance(url, outil) {
  if (path.resolve(process.argv[1] ?? '') !== fileURLToPath(url)) return;
  try {
    outil(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
