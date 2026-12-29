"""python3 outils/carte.py <id> "<nom>" <ouest> <est> <sud> <nord>
Fabrique le fond de carte d'un secteur à partir de la Géoplateforme de l'IGN : Cassini, état-major et 1950.
Écrit les images dans images/cartes/<id>/, puis ajoute le secteur à donnees/cartes.json et ses cartes à donnees/documents.json.
Demande Python 3 et Pillow (pip install pillow), et l'accès à data.geopf.fr."""
import io, json, math, os, subprocess, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

ZOOM, LARGE, TUILES = 14, 1300, (4, 4)
FONDS = [  # id, nom, détail, montrée avant, couche, format, crédit, année, titre
    ('cassini', 'Cassini', 'XVIIIe', 1800, 'BNF-IGNF_GEOGRAPHICALGRIDSYSTEMS.CASSINI', 'image/png', 'Carte : BnF, IGN', 1760, 'La carte de Cassini', 'XVIIIe siècle'),
    ('em', 'État-major', '1820-1866', 1900, 'GEOGRAPHICALGRIDSYSTEMS.ETATMAJOR40', 'image/jpeg', 'Carte : IGN', 1850, 'La carte d’état-major', '1820-1866'),
    ('s50', '1950', 'au 1/50 000', None, 'GEOGRAPHICALGRIDSYSTEMS.MAPS.SCAN50.1950', 'image/jpeg', 'Carte : IGN', 1950, 'La carte de 1950', 'vers 1950'),
]
RACINE = os.path.join(os.path.dirname(__file__), '..')

def pixel(lon, lat):
    n = 256 * 2 ** ZOOM
    return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n

def carreau(couche, genre, x, y):
    url = ('https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&STYLE=normal&TILEMATRIXSET=PM'
           f'&LAYER={couche}&FORMAT={genre}&TILEMATRIX={ZOOM}&TILEROW={y}&TILECOL={x}')
    for essai in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'genealogie-carte'}), timeout=60) as r:
                return Image.open(io.BytesIO(r.read())).convert('RGB')
        except OSError as e:
            erreur = e
            time.sleep(2 * essai + 1)
    print(f'Carreau manquant, laissé blanc ({erreur}) : {couche} {x} {y}')
    return Image.new('RGB', (256, 256), 'white')

def main(ident, nom, ouest, est, sud, nord):
    (x0, y0), (x1, y1) = pixel(ouest, nord), pixel(est, sud)
    hauteur = round(LARGE * (y1 - y0) / (x1 - x0))
    dossier = os.path.join(RACINE, 'images', 'cartes', ident)
    os.makedirs(dossier, exist_ok=True)
    cases = [(x, y) for x in range(int(x0 // 256), int(x1 // 256) + 1) for y in range(int(y0 // 256), int(y1 // 256) + 1)]
    fonds, documents = [], []
    for fid, court, detail, avant, couche, genre, credit, annee, titre, date in FONDS:
        with ThreadPoolExecutor(6) as ex:
            morceaux = list(ex.map(lambda c: carreau(couche, genre, *c), cases))
        ox, oy = int(x0 // 256) * 256, int(y0 // 256) * 256
        grande = Image.new('RGB', ((int(x1 // 256) + 1) * 256 - ox, (int(y1 // 256) + 1) * 256 - oy), 'white')
        for (x, y), m in zip(cases, morceaux):
            grande.paste(m, (x * 256 - ox, y * 256 - oy))
        grande = grande.crop((round(x0 - ox), round(y0 - oy), round(x1 - ox), round(y1 - oy)))
        grande.resize((LARGE, hauteur), Image.LANCZOS).save(f'{dossier}/{fid}.webp', quality=82)
        nx, ny = TUILES
        lx, ly = min(1000, grande.width // nx), None
        ly = round(lx * (hauteur / ny) / (LARGE / nx))
        nette = grande.resize((lx * nx, ly * ny), Image.LANCZOS)
        for x in range(nx):
            for y in range(ny):
                nette.crop((x * lx, y * ly, (x + 1) * lx, (y + 1) * ly)).save(f'{dossier}/{fid}_{x}_{y}.webp', quality=80)
        os.makedirs(os.path.join(RACINE, 'images', 'vignettes'), exist_ok=True)
        coupe = (grande.width // 2 - 560, grande.height // 2 - 420, grande.width // 2 + 560, grande.height // 2 + 420)
        grande.crop(coupe).resize((560, 420), Image.LANCZOS).save(os.path.join(RACINE, 'images', 'vignettes', f'carte-{ident}-{fid}.webp'), quality=80)
        fond = {'id': fid, 'nom': court, 'detail': detail, 'document': f'carte-{ident}-{fid}', 'image': f'cartes/{ident}/{fid}.webp',
                'tuile': f'cartes/{ident}/{fid}_{{x}}_{{y}}.webp', 'credit': credit}
        if avant:
            fond['avant'] = avant
        fonds.append(fond)
        documents.append({'id': f'carte-{ident}-{fid}', 'genre': 'carte', 'annee': annee, 'date': date, 'titre': titre, 'fond': fid, 'vignette': f'vignettes/carte-{ident}-{fid}.webp',
                          'source': {'texte': 'IGN, Géoplateforme' if fid != 'cassini' else 'BnF et IGN, Géoplateforme'}})
        print(f'{court} : fait.')
    zone = {'id': ident, 'nom': nom, 'ouest': ouest, 'est': est, 'nord': nord, 'sud': sud, 'largeur': LARGE, 'hauteur': hauteur,
            'tuiles': list(TUILES), 'fondDepart': 'em', 'fonds': fonds}
    for fichier, neufs in (('cartes', [zone]), ('documents', documents)):
        chemin = os.path.join(RACINE, 'donnees', f'{fichier}.json')
        with open(chemin, encoding='utf-8') as f:
            liste = [x for x in json.load(f) if x['id'] not in {n['id'] for n in neufs}]
        with open(chemin, 'w', encoding='utf-8') as f:
            json.dump(liste + neufs, f, ensure_ascii=False, indent=2)
    subprocess.run(['node', os.path.join(RACINE, 'outils', 'range.mjs')], check=True)
    print(f'Dans donnees/familles.json, ajoutez "carte": "{ident}" à la famille.')

if __name__ == '__main__':
    if len(sys.argv) != 7:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2], *map(float, sys.argv[3:]))
