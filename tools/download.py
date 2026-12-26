"""Fetch the official archive in resumable, validated byte ranges."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import requests, time, zipfile
BASE = 'https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/'
CACHE = Path(__file__).resolve().parents[1] / '.cache'
CACHE.mkdir(exist_ok=True)

def download(name):
    path = CACHE / name
    if path.exists() and zipfile.is_zipfile(path):
        return
    url = BASE + name
    with requests.get(url, headers={'Range': 'bytes=0-0'}, timeout=30, stream=True) as r:
        r.raise_for_status()
        total = int(r.headers['Content-Range'].split('/')[-1])
    def fetch(start):
        end = min(total, start + 2**21) - 1
        out = CACHE / f'{name}.{start}.chunk'
        if out.exists() and out.stat().st_size == end-start+1:
            return out
        for retry in range(6):
            try:
                resp = requests.get(url, headers={'Range': f'bytes={start}-{end}'}, timeout=45)
                resp.raise_for_status()
                if len(resp.content) != end - start + 1: raise ValueError('Incomplete range')
                out.write_bytes(resp.content)
                return out
            except (requests.RequestException, ValueError):
                if retry == 5: raise
                time.sleep(retry + 1)
    with ThreadPoolExecutor(10) as pool:
        chunks = list(pool.map(fetch, range(0, total, 2**21)))
    with path.open('wb') as f:
        for chunk in chunks: f.write(chunk.read_bytes())
    with zipfile.ZipFile(path) as z: assert not z.testzip()
    for chunk in chunks: chunk.unlink()

if __name__ == '__main__':
    for kind in ['partof', 'isa']:
        for suffix in ['element_parts','parts_list_e','inclusion_relation_list']:
            name = f'{kind}_{suffix}.txt'
            if not (CACHE/name).exists():
                r = requests.get(BASE+name,timeout=60); r.raise_for_status(); (CACHE/name).write_bytes(r.content)
        download(f'{kind}_BP3D_4.0_obj_99.zip')

