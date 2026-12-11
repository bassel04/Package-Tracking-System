import os
os.environ["DATABASE_URL"] = "sqlite+aiosqlite:///:memory:"

import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.pool import StaticPool, NullPool
from sqlalchemy.engine import make_url

from app.main import app
from app.database import get_db, Base
from app.models.user import User, UserRole
from app.auth import get_password_hash, create_access_token

TEST_DATABASE_URL = os.environ.get('TEST_DATABASE_URL', 'sqlite+aiosqlite:///:memory:')
url = make_url(TEST_DATABASE_URL)
if url.get_backend_name() != 'sqlite' and not (url.database or '').endswith('_test'):
    raise RuntimeError('Test database name must end with _test; tests recreate its schema')
options = dict(connect_args={'check_same_thread': False}, poolclass=StaticPool) if url.get_backend_name() == 'sqlite' else dict(poolclass=NullPool)
engine = create_async_engine(TEST_DATABASE_URL, **options)
TestingSessionLocal = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

@pytest_asyncio.fixture(scope="function")
async def db():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
    async with TestingSessionLocal() as session:
        yield session
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)

@pytest_asyncio.fixture(scope="function")
async def client(db):
    async def override_get_db():
        yield db
    app.dependency_overrides[get_db] = override_get_db
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
    app.dependency_overrides.clear()

@pytest_asyncio.fixture
async def admin_user(db):
    user = User(email="admin@test.com", password_hash=get_password_hash("admin123"), name="Admin", role=UserRole.ADMIN)
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return user

@pytest_asyncio.fixture
async def courier_user(db):
    user = User(email="courier@test.com", password_hash=get_password_hash("courier123"), name="Courier", phone="555-1234", role=UserRole.COURIER)
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return user

@pytest_asyncio.fixture
async def regular_user(db):
    user = User(email="user@test.com", password_hash=get_password_hash("user123"), name="User", role=UserRole.USER)
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return user

@pytest_asyncio.fixture
async def admin_token(admin_user):
    return create_access_token({"sub": admin_user.email})

@pytest_asyncio.fixture
async def courier_token(courier_user):
    return create_access_token({"sub": courier_user.email})

@pytest_asyncio.fixture
async def user_token(regular_user):
    return create_access_token({"sub": regular_user.email})

@pytest_asyncio.fixture
async def test_order(db, regular_user):
    from app.models.order import Order, OrderStatus
    order = Order(user_id=regular_user.id, status=OrderStatus.PENDING, package_details="Test", pickup_location="A", dropoff_location="B")
    db.add(order)
    await db.commit()
    await db.refresh(order)
    return order

@pytest_asyncio.fixture
async def assigned_order(db, regular_user, courier_user):
    from app.models.order import Order, OrderStatus
    order = Order(user_id=regular_user.id, courier_id=courier_user.id, status=OrderStatus.ASSIGNED, package_details="Test", pickup_location="A", dropoff_location="B")
    db.add(order)
    await db.commit()
    await db.refresh(order)
    return order