from datetime import timedelta
from jose import jwt
import pytest
from sqlalchemy import select
from app.models import User
from app.auth import create_access_token, verify_password
from app.core.config import settings

async def test_register_login_me(client, db):
    data = dict(email='new@example.com', name='New User', phone='01012345678', password='strong-password-123')
    r = await client.post('/api/auth/register', json=data)
    assert r.status_code == 201 and r.json()['role'] == 'USER'
    assert 'password_hash' not in r.json()
    user = await db.scalar(select(User).where(User.email == data['email']))
    assert user.password_hash != data['password'] and verify_password(data['password'], user.password_hash)
    assert (await client.post('/api/auth/register', json=data)).status_code == 409
    login = await client.post('/api/auth/login', json={'email':data['email'], 'password':data['password']})
    assert login.status_code == 200
    token = login.json()['access_token']
    me = await client.get('/api/auth/me', headers={'Authorization':f'Bearer {token}'})
    assert me.status_code == 200 and me.json()['email'] == data['email']
    assert (await client.post('/api/auth/login', json={'email':data['email'], 'password':'wrong'})).status_code == 401
    assert (await client.post('/api/auth/register', json={**data, 'email':'bad@example.com', 'role':'ADMIN'})).status_code == 422

@pytest.mark.parametrize('kind', ['expired','malformed','missing_exp','wrong_signature','missing_user'])
async def test_invalid_tokens(client, regular_user, kind):
    token = 'invalid'
    if kind == 'expired': token = create_access_token({'sub':regular_user.email}, timedelta(seconds=-1))
    if kind == 'missing_exp': token = jwt.encode({'sub':regular_user.email}, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
    if kind == 'wrong_signature': token = jwt.encode({'sub':regular_user.email,'exp':9999999999}, 'another-key', algorithm=settings.ALGORITHM)
    if kind == 'missing_user': token = create_access_token({'sub':'missing@example.com'})
    assert (await client.get('/api/auth/me', headers={'Authorization':f'Bearer {token}'})).status_code == 401

async def test_role_login(client, admin_user, courier_user):
    for user, password in [(admin_user,'admin123'), (courier_user,'courier123')]:
        response = await client.post('/api/auth/login', json={'email':user.email, 'password':password})
        assert response.status_code == 200 and response.json()['user']['role'] == user.role.value
