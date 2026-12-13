"""PUT authorized reference bytes to MCP-issued URLs; never log signed URLs."""
import concurrent.futures
import json
from pathlib import Path
import sys
import urllib.request

def upload(job):
    path = Path(job['path'])
    data = path.read_bytes()
    request = urllib.request.Request(job['upload_url'], data=data, method='PUT', headers=job['headers'])
    with urllib.request.urlopen(request, timeout=120) as response:
        if response.status not in (200, 201, 204):
            raise RuntimeError(f'Upload failed for {path.name}: {response.status}')
    return {'filename': path.name, 'bytes': len(data), 'upload_id': job['upload_id']}

if __name__ == '__main__':
    jobs = json.load(sys.stdin)
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        for result in pool.map(upload, jobs):
            print(json.dumps(result), flush=True)
