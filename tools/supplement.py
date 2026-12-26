"""Retrieve named BodyParts3D 3.0 surfaces at an immutable revision."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import requests, re, json, time
from download import CACHE
REV='2c83c698788cff57f6317bddcf712e7acfbea7d8'
REPO='Kevin-Mattheus-Moerman/BodyParts3D'
BASE=f'https://raw.githubusercontent.com/{REPO}/{REV}/assets/BodyParts3D_data/'
def get(url):
    for i in range(4):
        try:
            r=requests.get(url,timeout=60); r.raise_for_status();return r.content
        except requests.RequestException:
            if i==3:raise
            time.sleep(i+1)
def main():
    folder=CACHE/'v3';folder.mkdir(exist_ok=True)
    targets=json.loads((CACHE.parent/'docs/v3-surfaces.json').read_text())
    def fetch(k):
        p=folder/(k+'.stl')
        if not p.exists():p.write_bytes(get(BASE+'stl/'+k+'.stl'))
    with ThreadPoolExecutor(8) as ex:list(ex.map(fetch,targets))
    (folder/'names.json').write_text(json.dumps(targets));print(len(targets),'supplementary surfaces')
if __name__=='__main__': main()

