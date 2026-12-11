"""Create local Compose secrets once; never overwrite existing credentials."""
from pathlib import Path
import secrets

root = Path(__file__).resolve().parents[1] / 'secrets'
root.mkdir(exist_ok=True)
for name in ('db_password', 'secret_key'):
    try:
        with (root / name).open('x', encoding='utf-8') as stream:
            stream.write(secrets.token_urlsafe(48))
        print(f'Created secrets/{name}')
    except FileExistsError:
        print(f'Preserved secrets/{name}')
