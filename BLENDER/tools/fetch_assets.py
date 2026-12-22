"""Fetch the third-party assets Satyam approved on 2026-12-20 (see docs/assets-ledger.md).

Each asset goes into its own folder under BLENDER/assets/third_party/ (gitignored) with a
SOURCE.txt recording URL, licence, creator, size and SHA-256. Re-running skips files that exist.
Run:  python -I BLENDER/tools/fetch_assets.py
"""
import hashlib
import json
import os
import urllib.request

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets', 'third_party')
UA = {'User-Agent': 'after-the-fall-asset-fetch/1.0'}

POLYPIZZA = {
    'quaternius_worker': ('Worker', 'https://poly.pizza/m/Yg2bQZO6Hj', '3a5f3056-ffe6-42eb-bd52-122afcbd22b2'),
    'quaternius_taxi': ('Taxi', 'https://poly.pizza/m/x43lOScTpN', '3622a7bf-f213-44c8-8949-c1bdd1e961a9'),
    'quaternius_truck': ('Truck', 'https://poly.pizza/m/cXw6oiFtZ8', 'f4b28921-b45e-4653-b54c-c3976e4ea0fe'),
    'quaternius_car': ('Car', 'https://poly.pizza/m/Cz6yDaUcM9', '59a67a6c-490e-472e-bae6-5a4d2541f1c7'),
}
PH_MODELS = ['covered_car']
PH_TEXTURES = ['concrete_wall_008', 'asphalt_02', 'rusty_metal_grid', 'rusted_shutter', 'rusty_metal_02']
PH_HDRIS = ['kloppenheim_07_puresky']


def fetch(url, dest):
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    if not os.path.exists(dest):
        req = urllib.request.Request(url, headers=UA)
        with urllib.request.urlopen(req, timeout=120) as r, open(dest + '.part', 'wb') as f:
            f.write(r.read())
        os.replace(dest + '.part', dest)
    data = open(dest, 'rb').read()
    return len(data), hashlib.sha256(data).hexdigest()


def api(path):
    return json.load(urllib.request.urlopen(urllib.request.Request('https://api.polyhaven.com/' + path, headers=UA), timeout=60))


def write_source(folder, lines):
    with open(os.path.join(folder, 'SOURCE.txt'), 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines) + '\n')


total = 0
for key, (title, page, uuid) in POLYPIZZA.items():
    folder = os.path.join(ROOT, key)
    size, sha = fetch(f'https://static.poly.pizza/{uuid}.glb', os.path.join(folder, f'{key}.glb'))
    total += size
    write_source(folder, [f'asset: {title}', 'creator: Quaternius', 'source: Poly Pizza', f'page: {page}',
                          'licence: CC0 1.0 (public domain)', f'file: {key}.glb  {size} bytes  sha256 {sha}'])
    print(f'{key:28s} {size:>10,d}')

for aid in PH_MODELS:
    folder = os.path.join(ROOT, f'polyhaven_{aid}')
    info, files = api(f'info/{aid}'), api(f'files/{aid}')
    g = files['gltf']['1k']['gltf']
    lines, size = [], 0
    n, sha = fetch(g['url'], os.path.join(folder, os.path.basename(g['url'])))
    size += n; lines.append(f'file: {os.path.basename(g["url"])}  {n} bytes  sha256 {sha}')
    for rel, inc in g.get('include', {}).items():
        n, sha = fetch(inc['url'], os.path.join(folder, *rel.split('/')))
        size += n; lines.append(f'file: {rel}  {n} bytes  sha256 {sha}')
    total += size
    write_source(folder, [f'asset: {info["name"]}', f'creator: {", ".join(info.get("authors", {}).keys())}', 'source: Poly Haven',
                          f'page: https://polyhaven.com/a/{aid}', 'licence: CC0 1.0 (public domain)', 'resolution: 1k glTF'] + lines)
    print(f'{"polyhaven_" + aid:28s} {size:>10,d}')

for aid in PH_TEXTURES:
    folder = os.path.join(ROOT, f'polyhaven_{aid}')
    info, files = api(f'info/{aid}'), api(f'files/{aid}')
    lines, size = [], 0
    for m in ('Diffuse', 'nor_gl', 'Rough'):
        url = files[m]['1k']['jpg']['url']
        n, sha = fetch(url, os.path.join(folder, os.path.basename(url)))
        size += n; lines.append(f'file: {os.path.basename(url)}  {n} bytes  sha256 {sha}')
    total += size
    write_source(folder, [f'asset: {info["name"]}', f'creator: {", ".join(info.get("authors", {}).keys())}', 'source: Poly Haven',
                          f'page: https://polyhaven.com/a/{aid}', 'licence: CC0 1.0 (public domain)', 'resolution: 1k jpg (diffuse, normal GL, roughness)'] + lines)
    print(f'{"polyhaven_" + aid:28s} {size:>10,d}')

for aid in PH_HDRIS:
    folder = os.path.join(ROOT, f'polyhaven_{aid}')
    info, files = api(f'info/{aid}'), api(f'files/{aid}')
    url = files['hdri']['1k']['hdr']['url']
    n, sha = fetch(url, os.path.join(folder, os.path.basename(url)))
    total += n
    write_source(folder, [f'asset: {info["name"]}', f'creator: {", ".join(info.get("authors", {}).keys())}', 'source: Poly Haven',
                          f'page: https://polyhaven.com/a/{aid}', 'licence: CC0 1.0 (public domain)', 'resolution: 1k hdr',
                          f'file: {os.path.basename(url)}  {n} bytes  sha256 {sha}'])
    print(f'{"polyhaven_" + aid:28s} {n:>10,d}')

print(f'{"TOTAL":28s} {total:>10,d}')
