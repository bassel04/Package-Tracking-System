"""Tag and publish the three verified submission images to a supplied Docker Hub namespace."""
import argparse
import os
from pathlib import Path
import re
import shutil
import subprocess

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('namespace', help='Your Docker Hub username or organization')
parser.add_argument('--tag', default='submission')
args = parser.parse_args()
if not re.fullmatch(r'[a-z0-9][a-z0-9_-]*', args.namespace) or not re.fullmatch(r'[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}', args.tag):
    parser.error('Invalid Docker Hub namespace or tag')
podman = shutil.which('podman') or str(Path(os.environ.get('LOCALAPPDATA', '')) / 'Programs/Podman/podman.exe')
for service in ('db', 'backend', 'frontend'):
    local = f'localhost/package-tracking-{service}:submission'
    remote = f'docker.io/{args.namespace}/package-tracking-{service}:{args.tag}'
    subprocess.run([podman, 'image', 'exists', local], check=True)
    subprocess.run([podman, 'tag', local, remote], check=True)
    subprocess.run([podman, 'push', remote], check=True)
    print(f'Published {remote}')
