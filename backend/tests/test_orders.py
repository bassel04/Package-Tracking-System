from datetime import datetime, timedelta, timezone
import pytest
from sqlalchemy import select
from app.models import User, UserRole, OrderStatusHistory, OrderStatus
from app.auth import create_access_token, get_password_hash


def headers(token):
    return {'Authorization': f'Bearer {token}'}


def payload(**overrides):
    data = dict(pickup_location='  Cairo ', dropoff_location='Giza', package_details='Books',
                delivery_time=(datetime.now(timezone.utc) + timedelta(days=1)).isoformat())
    data.update(overrides)
    return data


async def test_create_and_history(client, user_token, regular_user, db):
    r = await client.post('/api/orders', json=payload(), headers=headers(user_token))
    assert r.status_code == 201, r.text
    body = r.json()
    assert body['status'] == 'PENDING' and body['user_id'] == regular_user.id
    assert body['pickup_location'] == 'Cairo' and body['courier'] is None
    events = (await db.scalars(select(OrderStatusHistory))).all()
    assert len(events) == 1 and events[0].old_status is None
    assert events[0].new_status == OrderStatus.PENDING


async def test_ownership_and_pagination(client, user_token, test_order, db):
    other = User(email='other@example.com', name='Other', password_hash=get_password_hash('password123'), role=UserRole.USER)
    db.add(other); await db.commit()
    token = create_access_token({'sub': other.email})
    assert (await client.get('/api/orders/my', headers=headers(token))).json() == []
    assert (await client.get(f'/api/orders/{test_order.id}', headers=headers(token))).status_code == 404
    assert (await client.patch(f'/api/orders/{test_order.id}/cancel', headers=headers(token))).status_code == 404
    assert (await client.get(f'/api/orders/{test_order.id}/history', headers=headers(token))).status_code == 404
    ids = []
    for _ in range(3):
        ids.append((await client.post('/api/orders', json=payload(), headers=headers(user_token))).json()['id'])
    r = await client.get('/api/orders/my?limit=2&offset=1', headers=headers(user_token))
    assert [o['id'] for o in r.json()] == [ids[1], ids[0]]
    assert (await client.get('/api/orders/my?limit=1000', headers=headers(user_token))).status_code == 422


async def test_cancel_rules(client, user_token, test_order, assigned_order):
    r = await client.patch(f'/api/orders/{test_order.id}/cancel', headers=headers(user_token))
    assert r.status_code == 200 and r.json()['status'] == 'CANCELLED'
    assert (await client.patch(f'/api/orders/{test_order.id}/cancel', headers=headers(user_token))).status_code == 409
    assert (await client.patch(f'/api/orders/{assigned_order.id}/cancel', headers=headers(user_token))).status_code == 409
    events = (await client.get(f'/api/orders/{test_order.id}/history', headers=headers(user_token))).json()
    assert events[-1]['new_status'] == 'CANCELLED'


@pytest.mark.parametrize('extra,code', [({'user_id':999},422), ({'status':'DELIVERED'},422),
    ({'delivery_time':'2020-01-01T12:00:00Z'},400), ({'delivery_time':'2030-01-01T12:00:00'},422),
    ({'pickup_location':'  '},422), ({'package_details':'x'*2001},422)])
async def test_validation(client, user_token, extra, code):
    assert (await client.post('/api/orders', json=payload(**extra), headers=headers(user_token))).status_code == code


async def test_roles(client, courier_token, admin_token, user_token):
    for token in (courier_token, admin_token):
        assert (await client.post('/api/orders', json=payload(), headers=headers(token))).status_code == 403
        assert (await client.get('/api/orders/my', headers=headers(token))).status_code == 403
    assert (await client.get('/api/courier/orders', headers=headers(user_token))).status_code == 403
    assert (await client.post('/api/orders', json=payload())).status_code == 401


async def test_delivery_end_to_end(client, user_token, admin_token, courier_token, courier_user):
    customer, admin, courier = map(headers, (user_token, admin_token, courier_token))
    created = await client.post('/api/orders', json=payload(), headers=customer)
    order_id = created.json()['id']
    r = await client.patch(f'/api/admin/orders/{order_id}/assign', json={'courier_id':courier_user.id}, headers=admin)
    assert r.status_code == 200 and r.json()['courier']['id'] == courier_user.id
    assert (await client.get('/api/courier/orders', headers=courier)).json()[0]['id'] == order_id
    assert (await client.patch(f'/api/courier/orders/{order_id}/status', json={'status':'DELIVERED'}, headers=courier)).status_code == 409
    assert (await client.patch(f'/api/courier/orders/{order_id}/accept', headers=courier)).status_code == 200
    assert (await client.patch(f'/api/courier/orders/{order_id}/accept', headers=courier)).status_code == 409
    for status in ('PICKED_UP', 'IN_TRANSIT', 'DELIVERED'):
        r = await client.patch(f'/api/courier/orders/{order_id}/status', json={'status':status}, headers=courier)
        assert r.status_code == 200 and r.json()['status'] == status
    assert (await client.get(f'/api/orders/{order_id}', headers=customer)).json()['status'] == 'DELIVERED'
    events = (await client.get(f'/api/orders/{order_id}/history', headers=customer)).json()
    assert [e['new_status'] for e in events] == ['PENDING','ASSIGNED','ACCEPTED','PICKED_UP','IN_TRANSIT','DELIVERED']
    assert (await client.patch(f'/api/courier/orders/{order_id}/decline', headers=courier)).status_code == 409


async def test_courier_isolation_decline_and_reassign(client, db, assigned_order, courier_token, admin_token, courier_user):
    other = User(email='courier2@example.com', name='Second Courier', role=UserRole.COURIER, password_hash=get_password_hash('password123'))
    db.add(other); await db.commit()
    other_auth = headers(create_access_token({'sub':other.email}))
    oid = assigned_order.id
    assert (await client.get('/api/courier/orders', headers=other_auth)).json() == []
    for path in (f'/api/courier/orders/{oid}', f'/api/orders/{oid}/history'):
        assert (await client.get(path, headers=other_auth)).status_code == 403
    for action in ('accept','decline','status'):
        assert (await client.patch(f'/api/courier/orders/{oid}/{action}', json={'status':'PICKED_UP'}, headers=other_auth)).status_code == 403
    declined = await client.patch(f'/api/courier/orders/{oid}/decline', headers=headers(courier_token))
    assert declined.status_code == 200
    assert declined.json()['status'] == 'PENDING' and declined.json()['courier'] is None
    assert (await client.patch(f'/api/courier/orders/{oid}/accept', headers=headers(courier_token))).status_code == 403
    assigned = await client.patch(f'/api/admin/orders/{oid}/assign', json={'courier_id':other.id}, headers=headers(admin_token))
    assert assigned.status_code == 200 and assigned.json()['courier']['id'] == other.id
    reassigned = await client.patch(f'/api/admin/orders/{oid}/assign', json={'courier_id':courier_user.id}, headers=headers(admin_token))
    assert reassigned.status_code == 200 and reassigned.json()['courier']['id'] == courier_user.id
    assert (await client.patch(f'/api/courier/orders/{oid}/accept', headers=other_auth)).status_code == 403


async def test_cannot_reassign_after_pickup(client, assigned_order, admin_token, courier_token, courier_user):
    oid = assigned_order.id
    await client.patch(f'/api/courier/orders/{oid}/accept', headers=headers(courier_token))
    await client.patch(f'/api/courier/orders/{oid}/status', json={'status':'PICKED_UP'}, headers=headers(courier_token))
    assert (await client.patch(f'/api/admin/orders/{oid}/assign', json={'courier_id':courier_user.id}, headers=headers(admin_token))).status_code == 409
    assert (await client.patch(f'/api/orders/{oid}/cancel', headers=headers(courier_token))).status_code == 403


async def test_admin_filters_details_users(client, test_order, admin_token):
    auth = headers(admin_token)
    assert len((await client.get('/api/admin/orders?status=PENDING&search=Test', headers=auth)).json()) == 1
    assert (await client.get('/api/admin/orders?status=DELIVERED', headers=auth)).json() == []
    assert (await client.get(f'/api/admin/orders/{test_order.id}', headers=auth)).status_code == 200
    users = (await client.get('/api/admin/users', headers=auth)).json()
    assert users and all('password_hash' not in user for user in users)

async def test_courier_status_filter(client, assigned_order, courier_token):
    assert len((await client.get('/api/courier/orders?status=ASSIGNED', headers=headers(courier_token))).json()) == 1
    assert (await client.get('/api/courier/orders?status=DELIVERED', headers=headers(courier_token))).json() == []
    assert (await client.get('/api/courier/orders?status=UNKNOWN', headers=headers(courier_token))).status_code == 422

async def test_concurrent_accept_records_only_one_transition(client, assigned_order, courier_token):
    import asyncio
    from app.main import app
    from app.database import get_db
    from tests.conftest import TestingSessionLocal, engine
    if engine.dialect.name != 'postgresql':
        pytest.skip('PostgreSQL row-lock verification')
    async def independent_session():
        async with TestingSessionLocal() as session:
            yield session
    original = app.dependency_overrides[get_db]
    app.dependency_overrides[get_db] = independent_session
    try:
        responses = await asyncio.gather(*[
            client.patch(f'/api/courier/orders/{assigned_order.id}/accept', headers=headers(courier_token))
            for _ in range(2)
        ])
        assert sorted(r.status_code for r in responses) == [200, 409]
        events = (await client.get(f'/api/orders/{assigned_order.id}/history', headers=headers(courier_token))).json()
        assert len(events) == 1 and events[0]['new_status'] == 'ACCEPTED'
    finally:
        app.dependency_overrides[get_db] = original
