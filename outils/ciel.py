"""python3 outils/ciel.py [<lieu> ...]
Fabrique les vues « avant et après » des lieux de donnees/lieux.json, à partir de la Géoplateforme de l'IGN :
la carte d'état-major (1820-1866), les photos aériennes de 1950-1965 et celles d'aujourd'hui, cadrées au même endroit.
Avec un nom de lieu, refait sa vue. Sans, fait tous ceux qui n'ont pas encore leur vue. Écrit les images dans images/ciel/ et les déclare dans donnees/documents.json.
Demande Python 3 et Pillow (pip install pillow), et l'accès à data.geopf.fr."""
import io, json, math, os, subprocess, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

LARGE, HAUTE = 1000, 750
METRES = {'hameau': 1000, 'bourg': 1500, 'chateau': 1000}   # la largeur montrée, sur le terrain
COUCHES = {'plan': 'GEOGRAPHICALGRIDSYSTEMS.ETATMAJOR40', 'hier': 'ORTHOIMAGERY.ORTHOPHOTOS.1950-1965', 'aujourdhui': 'ORTHOIMAGERY.ORTHOPHOTOS'}
RACINE = os.path.join(os.path.dirname(__file__), '..')

def vue(couche, lat, lon, metres):
    demi = metres / math.cos(math.radians(lat)) / 2
    x, y = math.radians(lon) * 6378137, math.asinh(math.tan(math.radians(lat))) * 6378137
    boite = ','.join(f'{v:.1f}' for v in (x - demi, y - demi * HAUTE / LARGE, x + demi, y + demi * HAUTE / LARGE))
    url = 'https://data.geopf.fr/wms-r/wms?' + urllib.parse.urlencode({'SERVICE': 'WMS', 'VERSION': '1.3.0', 'REQUEST': 'GetMap', 'LAYERS': couche, 'STYLES': '',
        'CRS': 'EPSG:3857', 'BBOX': boite, 'WIDTH': LARGE, 'HEIGHT': HAUTE, 'FORMAT': 'image/png'})
    for essai in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'genealogie-carte'}), timeout=60) as r:
                return Image.open(io.BytesIO(r.read())).convert('RGB')
        except OSError as e:
            erreur = e
            time.sleep(2 * essai + 1)
    raise SystemExit(f'Image manquante ({erreur}) : {couche}')

def fais(ident, l, refais):
    metres, images = METRES[l['genre']], {}
    for nom, couche in COUCHES.items():
        images[nom] = f'ciel/{ident}-{nom}.webp'
        chemin = os.path.join(RACINE, 'images', images[nom])
        if refais or not os.path.exists(chemin):   # une image déjà là ne se redemande pas : on peut relancer après une coupure
            vue(couche, l['lat'], l['lon'], metres).save(chemin, quality=72)
    return {'id': f'ciel-{ident}', 'genre': 'vue-du-ciel', 'annee': 1950, 'date': '1950-1965 et aujourd\'hui', 'titre': f'{l["nom"][0].upper()}{l["nom"][1:]}, vu du ciel', 'personnes': [], 'lieu': ident,
            'images': {**images, 'largeur': LARGE, 'hauteur': HAUTE}, 'epoques': ['1950-1965', 'Aujourd\'hui'],
            'legende': f'La même place sur la carte d\'état-major (1820-1866), en 1950-1965 et aujourd\'hui. L\'image couvre {str(metres / 1000).replace(".", ",").replace(",0", "")} km de large.',
            'source': {'texte': 'IGN, Géoplateforme', 'lien': 'https://remonterletemps.ign.fr/'}}

def main(voulus):
    lire = lambda f: json.load(open(os.path.join(RACINE, 'donnees', f), encoding='utf-8'))
    lieux, documents = lire('lieux.json'), lire('documents.json')
    deja = {d['lieu'] for d in documents if d['genre'] == 'vue-du-ciel'}
    choix = voulus or [i for i, l in lieux.items() if i not in deja and l.get('lat')]
    os.makedirs(os.path.join(RACINE, 'images', 'ciel'), exist_ok=True)
    with ThreadPoolExecutor(8) as ex:
        neufs = list(ex.map(lambda i: fais(i, lieux[i], bool(voulus)), choix))
    ids = {n['id'] for n in neufs}
    with open(os.path.join(RACINE, 'donnees', 'documents.json'), 'w', encoding='utf-8') as f:
        json.dump([d for d in documents if d['id'] not in ids] + neufs, f, ensure_ascii=False, indent=2)
    subprocess.run(['node', os.path.join(RACINE, 'outils', 'range.mjs')], check=True)
    print(f'{len(neufs)} lieux : fait.')

if __name__ == '__main__':
    main(sys.argv[1:])
