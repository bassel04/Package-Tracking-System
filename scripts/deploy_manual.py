"""Build and run the three services with native Podman commands, without Compose."""
import argparse
import os
from pathlib import Path
import shutil
import subprocess
import sys
import time
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
PODMAN = shutil.which('podman') or str(Path(os.environ.get('LOCALAPPDATA', '')) / 'Programs/Podman/podman.exe')
PREFIX = 'package-tracking-manual'


def run(*args, **kwargs):
    print('podman ' + ' '.join(args), flush=True)
    return subprocess.run([PODMAN, *args], cwd=ROOT, check=True, **kwargs)


def exists(kind, name):
    return subprocess.run([PODMAN, kind, 'exists', name], capture_output=True).returncode == 0


def wait_for(probe, description):
    for _ in range(60):
        try:
            if probe():
                return
        except (OSError, ValueError):
            pass
        time.sleep(1)
    raise SystemExit(f'Timed out waiting for {description}; inspect podman logs. Existing data is preserved.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--no-build', action='store_true', help='Reuse previously built submission images')
    args = parser.parse_args()
    # Refuse to replace existing manual containers or their data.
    if any(exists('container', f'{PREFIX}-{service}') for service in ('db', 'backend', 'frontend')):
        raise SystemExit('Manual containers already exist. Resume them with podman start; no containers were replaced.')
    subprocess.run([sys.executable, str(ROOT / 'scripts/init_secrets.py')], check=True)
    if not args.no_build:
        for service, folder in [('db', 'database'), ('backend', 'backend'), ('frontend', 'frontend')]:
            run('build', '-t', f'localhost/package-tracking-{service}:submission', '-f', f'{folder}/Containerfile', folder)
    network, volume = f'{PREFIX}-network', f'{PREFIX}-data'
    if not exists('network', network):
        run('network', 'create', network)
    if not exists('volume', volume):
        run('volume', 'create', volume)
    for name in ('db_password', 'secret_key'):
        secret = f'{PREFIX}-{name}'
        if not exists('secret', secret):
            run('secret', 'create', secret, str(ROOT / 'secrets' / name))
    run('run', '-d', '--name', f'{PREFIX}-db', '--network', network, '--network-alias', 'db',
        '-p', '127.0.0.1:5544:5432', '-v', f'{volume}:/var/lib/postgresql/data',
        '--secret', f'{PREFIX}-db_password,target=db_password',
        '-e', 'POSTGRES_USER=postgres', '-e', 'POSTGRES_DB=package_tracking',
        '-e', 'POSTGRES_PASSWORD_FILE=/run/secrets/db_password', 'localhost/package-tracking-db:submission')
    wait_for(lambda: subprocess.run([PODMAN, 'exec', f'{PREFIX}-db', 'pg_isready', '-U', 'postgres', '-d', 'package_tracking'],
                                   capture_output=True).returncode == 0, 'PostgreSQL')
    run('run', '-d', '--name', f'{PREFIX}-backend', '--network', network, '--network-alias', 'backend',
        '-p', '127.0.0.1:8100:8000', '--secret', f'{PREFIX}-db_password,target=db_password',
        '--secret', f'{PREFIX}-secret_key,target=secret_key',
        '-e', 'DATABASE_URL=postgresql+asyncpg://postgres@db:5432/package_tracking',
        '-e', 'DB_PASSWORD_FILE=/run/secrets/db_password', '-e', 'SECRET_KEY_FILE=/run/secrets/secret_key',
        '-e', 'FRONTEND_URL=http://localhost:8180', 'localhost/package-tracking-backend:submission')
    def backend_ready():
        with urlopen('http://127.0.0.1:8100/health', timeout=2) as response:
            return response.status == 200
    wait_for(backend_ready, 'backend/database connectivity')
    run('run', '-d', '--name', f'{PREFIX}-frontend', '--network', network,
        '-p', '127.0.0.1:8180:80', '-e', 'BACKEND_URL=http://backend:8000',
        'localhost/package-tracking-frontend:submission')
    print('Manual deployment started: http://localhost:8180; API: http://localhost:8100/docs')


if __name__ == '__main__':
    main()
