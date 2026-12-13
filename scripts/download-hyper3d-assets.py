"""Archive user-authorized Hyper3D output files; signed URLs stay on stdin only."""
import concurrent.futures
import hashlib
import json
from pathlib import Path
import sys
import urllib.request

root = Path(__file__).resolve().parents[1]
destination = root / 'reference' / 'hyper3d-user-map-20261114'
jobs = json.load(sys.stdin)

def download(job):
    asset_id, name = job['asset_id'], job['name']
    if Path(name).name != name or any(c not in '0123456789abcdef-' for c in asset_id):
        raise ValueError('Invalid asset name')
    target = destination / asset_id / name
    target.parent.mkdir(parents=True, exist_ok=True)
    temporary = target.with_suffix(target.suffix + '.partial')
    with urllib.request.urlopen(job['url'], timeout=90) as response, temporary.open('wb') as output:
        while chunk := response.read(1024 * 1024):
            output.write(chunk)
    temporary.replace(target)
    digest = hashlib.sha256(target.read_bytes()).hexdigest()
    result = {'asset_id': asset_id, 'file': name, 'bytes': target.stat().st_size,
              'sha256': digest, 'source': 'https://hyper3d.ai/workspace/rodin/' + asset_id}
    print(json.dumps(result), flush=True)
    return result

with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
    results = list(pool.map(download, jobs))
manifest = destination / 'source-manifest.json'
previous = json.loads(manifest.read_text(encoding='utf-8')) if manifest.exists() else []
merged = {(entry['asset_id'], entry['file']): entry for entry in previous}
merged.update({(entry['asset_id'], entry['file']): entry for entry in results})
manifest.write_text(json.dumps(list(merged.values()), indent=2), encoding='utf-8')
print('Archived %d authorized files.' % len(results), flush=True)
