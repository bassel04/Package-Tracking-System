"""Create unique real accounts for browser tests in the selected demo database."""
import asyncio
import json
from pathlib import Path
import secrets
from uuid import uuid4
from app.auth import get_password_hash
from app.database import async_session_maker, init_db, engine
from app.models import User, UserRole

async def main():
    await init_db()
    accounts = {}
    async with async_session_maker() as db:
        for role in (UserRole.ADMIN, UserRole.COURIER):
            email = f'{role.value.lower()}-{uuid4().hex[:10]}@example.com'
            password = secrets.token_urlsafe(24)
            user = User(email=email, name=f'Demo {role.value.title()}', phone='01012345678',
                        role=role, password_hash=get_password_hash(password))
            db.add(user)
            await db.flush()
            accounts[role.value.lower()] = dict(email=email, password=password, id=user.id)
        await db.commit()
    await engine.dispose()
    output = Path(__file__).resolve().parents[2] / '.test-results' / 'browser-accounts.json'
    output.parent.mkdir(exist_ok=True)
    output.write_text(json.dumps(accounts), encoding='utf-8')
    print('Created isolated demo accounts; credentials saved in ignored .test-results/browser-accounts.json')

if __name__ == '__main__':
    asyncio.run(main())
