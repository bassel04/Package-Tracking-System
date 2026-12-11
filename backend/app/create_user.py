"""Explicit operator command for provisioning ADMIN and COURIER accounts."""
import argparse
import asyncio
from getpass import getpass
from sqlalchemy import select
from app.database import async_session_maker, init_db, engine
from app.models import User, UserRole
from app.auth import get_password_hash
from app.schemas.auth import RegistrationRequest

async def create(args):
    password = getpass('Password (at least 8 characters): ')
    if password != getpass('Confirm password: '):
        raise SystemExit('Passwords do not match')
    data = RegistrationRequest(name=args.name, email=args.email, phone=args.phone, password=password)
    await init_db()
    async with async_session_maker() as db:
        if await db.scalar(select(User.id).where(User.email == data.email)):
            raise SystemExit('Email already exists; no account was changed')
        db.add(User(name=data.name, email=data.email, phone=data.phone,
                    password_hash=get_password_hash(data.password), role=UserRole(args.role)))
        await db.commit()
    await engine.dispose()
    print(f'{args.role} account created: {data.email}')

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--email', required=True)
    parser.add_argument('--name', required=True)
    parser.add_argument('--phone', required=True)
    parser.add_argument('--role', choices=['USER', 'COURIER', 'ADMIN'], required=True)
    asyncio.run(create(parser.parse_args()))
