/* node outils/range.mjs    remet tous les fichiers JSON de donnees/ dans la même mise en page, sans rien changer d'autre.
   À lancer après une modification : sur GitHub, on ne voit alors que ce qui a vraiment changé. */
import fs from 'node:fs';
import { chemin, joli, lance } from './commun.mjs';

lance(import.meta.url, () => {
  const fichiers = fs.readdirSync(chemin('donnees'), { recursive: true }).filter(f => f.endsWith('.json'));
  for (const f of fichiers) {
    const avant = fs.readFileSync(chemin('donnees', f), 'utf8'), apres = `${joli(JSON.parse(avant))}\n`;
    if (apres === avant) continue;
    fs.writeFileSync(chemin('donnees', f), apres);
    console.log(`donnees/${f} : rangé.`);
  }
  console.log(`${fichiers.length} fichiers en ordre.`);
});
