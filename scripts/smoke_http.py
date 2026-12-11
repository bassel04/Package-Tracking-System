"""Read-only checks against an already-running stack."""
import argparse
import json
from urllib.request import urlopen
from urllib.error import HTTPError

parser = argparse.ArgumentParser()
parser.add_argument('--frontend', default='http://localhost:8080')
parser.add_argument('--backend', default='http://localhost:8000')
args = parser.parse_args()
for url in (args.backend + '/health', args.frontend + '/api/health'):
    with urlopen(url, timeout=10) as response:
        assert json.load(response)['status'] == 'ok'
    print(f'PASS: database-backed health: {url}')
with urlopen(args.frontend, timeout=10) as response:
    assert b'<div id="root">' in response.read()
print('PASS: frontend served')
for path in ('/api/admin/orders', '/api/courier/orders', '/api/orders/my'):
    try:
        urlopen(args.frontend + path, timeout=10)
    except HTTPError as error:
        assert error.code == 401, f'{path}: expected 401, got {error.code}'
    else:
        raise AssertionError(f'{path}: unauthenticated access allowed')
    print(f'PASS: authentication required: {path}')
