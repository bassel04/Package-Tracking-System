from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.models.user import User
from app.models.order import Order, OrderStatus
from app.models.order_status_history import OrderStatusHistory


class TestAdminAuth:
    async def test_get_orders_unauthenticated(self, client: AsyncClient):
        assert (await client.get("/api/admin/orders")).status_code == 401

    async def test_get_orders_non_admin(self, client: AsyncClient, user_token: str):
        assert (await client.get("/api/admin/orders", headers={"Authorization": f"Bearer {user_token}"})).status_code == 403

    async def test_get_couriers_unauthenticated(self, client: AsyncClient):
        assert (await client.get("/api/admin/couriers")).status_code == 401

    async def test_get_couriers_non_admin(self, client: AsyncClient, user_token: str):
        assert (await client.get("/api/admin/couriers", headers={"Authorization": f"Bearer {user_token}"})).status_code == 403

    async def test_assign_unauthenticated(self, client: AsyncClient):
        assert (await client.patch("/api/admin/orders/1/assign", json={"courier_id": 1})).status_code == 401

    async def test_assign_non_admin(self, client: AsyncClient, user_token: str):
        assert (await client.patch("/api/admin/orders/1/assign", json={"courier_id": 1}, headers={"Authorization": f"Bearer {user_token}"})).status_code == 403

    async def test_status_unauthenticated(self, client: AsyncClient):
        assert (await client.patch("/api/admin/orders/1/status", json={"status": "ASSIGNED"})).status_code == 401

    async def test_status_non_admin(self, client: AsyncClient, user_token: str):
        assert (await client.patch("/api/admin/orders/1/status", json={"status": "ASSIGNED"}, headers={"Authorization": f"Bearer {user_token}"})).status_code == 403

    async def test_delete_unauthenticated(self, client: AsyncClient):
        assert (await client.delete("/api/admin/orders/1")).status_code == 401

    async def test_delete_non_admin(self, client: AsyncClient, user_token: str):
        assert (await client.delete("/api/admin/orders/1", headers={"Authorization": f"Bearer {user_token}"})).status_code == 403


class TestAdminOrders:
    async def test_get_orders_empty(self, client: AsyncClient, admin_token: str):
        r = await client.get("/api/admin/orders", headers={"Authorization": f"Bearer {admin_token}"})
        assert r.status_code == 200 and r.json() == []

    async def test_get_orders_with_data(self, client: AsyncClient, admin_token: str, test_order: Order):
        r = await client.get("/api/admin/orders", headers={"Authorization": f"Bearer {admin_token}"})
        assert r.status_code == 200
        data = r.json()
        assert len(data) == 1 and data[0]["id"] == test_order.id and data[0]["status"] == "PENDING"

    async def test_get_couriers(self, client: AsyncClient, admin_token: str, courier_user: User):
        r = await client.get("/api/admin/couriers", headers={"Authorization": f"Bearer {admin_token}"})
        assert r.status_code == 200
        data = r.json()
        assert len(data) == 1 and data[0]["email"] == courier_user.email and data[0]["role"] == "COURIER"


class TestAdminAssignCourier:
    async def test_assign_success(self, client: AsyncClient, admin_token: str, test_order: Order, courier_user: User):
        r = await client.patch(f"/api/admin/orders/{test_order.id}/assign", json={"courier_id": courier_user.id}, headers={"Authorization": f"Bearer {admin_token}"})
        assert r.status_code == 200
        data = r.json()
        assert data["status"] == "ASSIGNED" and data["courier_id"] == courier_user.id

    async def test_assign_order_not_found(self, client: AsyncClient, admin_token: str, courier_user: User):
        assert (await client.patch("/api/admin/orders/999/assign", json={"courier_id": courier_user.id}, headers={"Authorization": f"Bearer {admin_token}"})).status_code == 404

    async def test_assign_courier_not_found(self, client: AsyncClient, admin_token: str, test_order: Order):
        assert (await client.patch(f"/api/admin/orders/{test_order.id}/assign", json={"courier_id": 999}, headers={"Authorization": f"Bearer {admin_token}"})).status_code == 404

    async def test_assign_not_a_courier(self, client: AsyncClient, admin_token: str, test_order: Order, regular_user: User):
        assert (await client.patch(f"/api/admin/orders/{test_order.id}/assign", json={"courier_id": regular_user.id}, headers={"Authorization": f"Bearer {admin_token}"})).status_code == 404

    async def test_assign_terminal_delivered(self, client: AsyncClient, admin_token: str, courier_user: User, db: AsyncSession):
        order = Order(user_id=1, courier_id=courier_user.id, status=OrderStatus.DELIVERED, package_details="Test", pickup_location="A", dropoff_location="B")
        db.add(order)
        await db.commit()
        await db.refresh(order)
        assert (await client.patch(f"/api/admin/orders/{order.id}/assign", json={"courier_id": courier_user.id}, headers={"Authorization": f"Bearer {admin_token}"})).status_code == 409

    async def test_assign_terminal_cancelled(self, client: AsyncClient, admin_token: str, courier_user: User, db: AsyncSession):
        order = Order(user_id=1, courier_id=courier_user.id, status=OrderStatus.CANCELLED, package_details="Test", pickup_location="A", dropoff_location="B")
        db.add(order)
        await db.commit()
        await db.refresh(order)
        assert (await client.patch(f"/api/admin/orders/{order.id}/assign", json={"courier_id": courier_user.id}, headers={"Authorization": f"Bearer {admin_token}"})).status_code == 409

    async def test_assign_logs_history(self, client: AsyncClient, admin_token: str, admin_user: User, test_order: Order, courier_user: User, db: AsyncSession):
        await client.patch(f"/api/admin/orders/{test_order.id}/assign", json={"courier_id": courier_user.id}, headers={"Authorization": f"Bearer {admin_token}"})
        result = await db.execute(select(OrderStatusHistory).where(OrderStatusHistory.order_id == test_order.id))
        history = result.scalars().all()
        assert len(history) == 1 and history[0].old_status == OrderStatus.PENDING and history[0].new_status == OrderStatus.ASSIGNED and history[0].changed_by == admin_user.id


class TestAdminUpdateStatus:
    async def test_status_cannot_assign_without_courier(self, client: AsyncClient, admin_token: str, test_order: Order):
        r = await client.patch(f"/api/admin/orders/{test_order.id}/status", json={"status": "ASSIGNED"}, headers={"Authorization": f"Bearer {admin_token}"})
        assert r.status_code == 409

    async def test_status_invalid_transition(self, client: AsyncClient, admin_token: str, assigned_order: Order):
        assert (await client.patch(f"/api/admin/orders/{assigned_order.id}/status", json={"status": "DELIVERED"}, headers={"Authorization": f"Bearer {admin_token}"})).status_code == 409

    async def test_status_not_found(self, client: AsyncClient, admin_token: str):
        assert (await client.patch("/api/admin/orders/999/status", json={"status": "ASSIGNED"}, headers={"Authorization": f"Bearer {admin_token}"})).status_code == 404

    async def test_status_to_pending_clears_courier(self, client: AsyncClient, admin_token: str, assigned_order: Order, courier_user: User):
        r = await client.patch(f"/api/admin/orders/{assigned_order.id}/status", json={"status": "PENDING"}, headers={"Authorization": f"Bearer {admin_token}"})
        assert r.status_code == 200
        data = r.json()
        assert data["status"] == "PENDING" and data["courier_id"] is None

    async def test_status_logs_history(self, client: AsyncClient, admin_token: str, admin_user: User, test_order: Order, db: AsyncSession):
        await client.patch(f"/api/admin/orders/{test_order.id}/status", json={"status": "CANCELLED"}, headers={"Authorization": f"Bearer {admin_token}"})
        result = await db.execute(select(OrderStatusHistory).where(OrderStatusHistory.order_id == test_order.id))
        history = result.scalars().all()
        assert len(history) == 1 and history[0].old_status == OrderStatus.PENDING and history[0].new_status == OrderStatus.CANCELLED and history[0].changed_by == admin_user.id

    async def test_assigned_to_pending(self, client: AsyncClient, admin_token: str, assigned_order: Order, courier_user: User):
        r = await client.patch(f"/api/admin/orders/{assigned_order.id}/status", json={"status": "PENDING"}, headers={"Authorization": f"Bearer {admin_token}"})
        assert r.status_code == 200
        data = r.json()
        assert data["status"] == "PENDING" and data["courier_id"] is None


class TestAdminDeleteOrder:
    async def test_delete_success(self, client: AsyncClient, admin_token: str, test_order: Order, db: AsyncSession):
        r = await client.delete(f"/api/admin/orders/{test_order.id}", headers={"Authorization": f"Bearer {admin_token}"})
        assert r.status_code == 204
        assert (await db.execute(select(Order).where(Order.id == test_order.id))).scalar_one_or_none() is None

    async def test_delete_not_found(self, client: AsyncClient, admin_token: str):
        assert (await client.delete("/api/admin/orders/999", headers={"Authorization": f"Bearer {admin_token}"})).status_code == 404

    async def test_delete_cascades_history(self, client: AsyncClient, admin_token: str, test_order: Order, admin_user: User, db: AsyncSession):
        db.add(OrderStatusHistory(order_id=test_order.id, changed_by=admin_user.id, old_status=None, new_status=OrderStatus.PENDING, note="Created"))
        await db.commit()
        r = await client.delete(f"/api/admin/orders/{test_order.id}", headers={"Authorization": f"Bearer {admin_token}"})
        assert r.status_code == 204
        assert (await db.execute(select(OrderStatusHistory).where(OrderStatusHistory.order_id == test_order.id))).scalars().all() == []


class TestOrderStatusHistory:
    async def test_history_on_assign(self, client: AsyncClient, admin_token: str, admin_user: User, test_order: Order, courier_user: User, db: AsyncSession):
        await client.patch(f"/api/admin/orders/{test_order.id}/assign", json={"courier_id": courier_user.id}, headers={"Authorization": f"Bearer {admin_token}"})
        result = await db.execute(select(OrderStatusHistory).where(OrderStatusHistory.order_id == test_order.id))
        history = result.scalars().all()
        assert len(history) == 1 and history[0].old_status == OrderStatus.PENDING and history[0].new_status == OrderStatus.ASSIGNED and history[0].changed_by == admin_user.id

    async def test_history_on_status_change(self, client: AsyncClient, admin_token: str, admin_user: User, test_order: Order, db: AsyncSession):
        await client.patch(f"/api/admin/orders/{test_order.id}/status", json={"status": "CANCELLED"}, headers={"Authorization": f"Bearer {admin_token}"})
        result = await db.execute(select(OrderStatusHistory).where(OrderStatusHistory.order_id == test_order.id))
        history = result.scalars().all()
        assert len(history) == 1 and history[0].old_status == OrderStatus.PENDING and history[0].new_status == OrderStatus.CANCELLED and history[0].changed_by == admin_user.id

    async def test_history_multiple(self, client: AsyncClient, admin_token: str, admin_user: User, test_order: Order, courier_user: User, db: AsyncSession):
        await client.patch(f"/api/admin/orders/{test_order.id}/assign", json={"courier_id": courier_user.id}, headers={"Authorization": f"Bearer {admin_token}"})
        await client.patch(f"/api/admin/orders/{test_order.id}/status", json={"status": "ACCEPTED"}, headers={"Authorization": f"Bearer {admin_token}"})
        await client.patch(f"/api/admin/orders/{test_order.id}/status", json={"status": "PICKED_UP"}, headers={"Authorization": f"Bearer {admin_token}"})
        result = await db.execute(select(OrderStatusHistory).where(OrderStatusHistory.order_id == test_order.id))
        history = result.scalars().all()
        assert len(history) == 3 and history[0].new_status == OrderStatus.ASSIGNED and history[1].new_status == OrderStatus.ACCEPTED and history[2].new_status == OrderStatus.PICKED_UP