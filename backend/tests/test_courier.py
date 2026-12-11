from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_password_hash
from app.models.order import Order, OrderStatus
from app.models.order_status_history import OrderStatusHistory
from app.models.user import User, UserRole


class TestCourierAuth:
    async def test_get_orders_unauthenticated(self, client: AsyncClient):
        r = await client.get("/api/courier/orders")
        assert r.status_code == 401

    async def test_get_orders_regular_user_forbidden(self, client: AsyncClient, user_token: str):
        r = await client.get("/api/courier/orders", headers={"Authorization": f"Bearer {user_token}"})
        assert r.status_code == 403

    async def test_get_orders_admin_forbidden(self, client: AsyncClient, admin_token: str):
        r = await client.get("/api/courier/orders", headers={"Authorization": f"Bearer {admin_token}"})
        assert r.status_code == 403

    async def test_accept_non_courier_forbidden(self, client: AsyncClient, user_token: str, assigned_order: Order):
        r = await client.patch(
            f"/api/courier/orders/{assigned_order.id}/accept",
            headers={"Authorization": f"Bearer {user_token}"},
        )
        assert r.status_code == 403

    async def test_decline_non_courier_forbidden(self, client: AsyncClient, user_token: str, assigned_order: Order):
        r = await client.patch(
            f"/api/courier/orders/{assigned_order.id}/decline",
            headers={"Authorization": f"Bearer {user_token}"},
        )
        assert r.status_code == 403

    async def test_update_status_non_courier_forbidden(self, client: AsyncClient, user_token: str, assigned_order: Order):
        r = await client.patch(
            f"/api/courier/orders/{assigned_order.id}/status",
            json={"status": "PICKED_UP"},
            headers={"Authorization": f"Bearer {user_token}"},
        )
        assert r.status_code == 403


class TestCourierOrdersList:
    async def test_get_assigned_orders_empty(self, client: AsyncClient, courier_token: str):
        r = await client.get("/api/courier/orders", headers={"Authorization": f"Bearer {courier_token}"})
        assert r.status_code == 200
        assert r.json() == []

    async def test_only_returns_own_assigned_orders(
        self,
        client: AsyncClient,
        courier_token: str,
        courier_user: User,
        regular_user: User,
        test_order: Order,
        assigned_order: Order,
        db: AsyncSession,
    ):
        other_courier = User(
            email="other.courier@test.com",
            password_hash=get_password_hash("courier123"),
            name="Other Courier",
            phone="01100000000",
            role=UserRole.COURIER,
        )
        db.add(other_courier)
        await db.commit()
        await db.refresh(other_courier)

        other_order = Order(
            user_id=regular_user.id,
            courier_id=other_courier.id,
            status=OrderStatus.ASSIGNED,
            package_details="Laptop",
            pickup_location="Maadi",
            dropoff_location="Dokki",
        )
        db.add(other_order)
        await db.commit()

        r = await client.get("/api/courier/orders", headers={"Authorization": f"Bearer {courier_token}"})
        assert r.status_code == 200
        data = r.json()
        assert len(data) == 1
        assert data[0]["id"] == assigned_order.id
        assert data[0]["courier"]["id"] == courier_user.id


class TestCourierAcceptAndDecline:
    async def test_accept_assigned_order_success(
        self,
        client: AsyncClient,
        courier_token: str,
        courier_user: User,
        assigned_order: Order,
        db: AsyncSession,
    ):
        r = await client.patch(
            f"/api/courier/orders/{assigned_order.id}/accept",
            headers={"Authorization": f"Bearer {courier_token}"},
        )
        assert r.status_code == 200
        body = r.json()
        assert body["status"] == "ACCEPTED"
        assert body["courier_id"] == courier_user.id

        history_res = await db.execute(
            select(OrderStatusHistory).where(OrderStatusHistory.order_id == assigned_order.id)
        )
        history = history_res.scalars().all()
        assert len(history) == 1
        assert history[0].old_status == OrderStatus.ASSIGNED
        assert history[0].new_status == OrderStatus.ACCEPTED
        assert history[0].changed_by == courier_user.id

    async def test_accept_already_accepted_conflict(
        self, client: AsyncClient, courier_token: str, assigned_order: Order
    ):
        await client.patch(
            f"/api/courier/orders/{assigned_order.id}/accept",
            headers={"Authorization": f"Bearer {courier_token}"},
        )
        r = await client.patch(
            f"/api/courier/orders/{assigned_order.id}/accept",
            headers={"Authorization": f"Bearer {courier_token}"},
        )
        assert r.status_code == 409

    async def test_accept_not_found(self, client: AsyncClient, courier_token: str):
        r = await client.patch(
            "/api/courier/orders/9999/accept",
            headers={"Authorization": f"Bearer {courier_token}"},
        )
        assert r.status_code == 404

    async def test_accept_unassigned_order_forbidden(
        self, client: AsyncClient, courier_token: str, test_order: Order
    ):
        r = await client.patch(
            f"/api/courier/orders/{test_order.id}/accept",
            headers={"Authorization": f"Bearer {courier_token}"},
        )
        assert r.status_code == 403

    async def test_decline_assigned_order_resets_to_pending(
        self,
        client: AsyncClient,
        courier_token: str,
        courier_user: User,
        assigned_order: Order,
        db: AsyncSession,
    ):
        r = await client.patch(
            f"/api/courier/orders/{assigned_order.id}/decline",
            headers={"Authorization": f"Bearer {courier_token}"},
        )
        assert r.status_code == 200
        body = r.json()
        assert body["status"] == "PENDING"
        assert body["courier_id"] is None
        assert body["courier"] is None

        history_res = await db.execute(
            select(OrderStatusHistory).where(OrderStatusHistory.order_id == assigned_order.id)
        )
        history = history_res.scalars().all()
        assert len(history) == 1
        assert history[0].old_status == OrderStatus.ASSIGNED
        assert history[0].new_status == OrderStatus.PENDING
        assert history[0].changed_by == courier_user.id

    async def test_decline_after_accept_conflict(
        self, client: AsyncClient, courier_token: str, assigned_order: Order
    ):
        await client.patch(
            f"/api/courier/orders/{assigned_order.id}/accept",
            headers={"Authorization": f"Bearer {courier_token}"},
        )
        r = await client.patch(
            f"/api/courier/orders/{assigned_order.id}/decline",
            headers={"Authorization": f"Bearer {courier_token}"},
        )
        assert r.status_code == 409


class TestCourierStatusProgression:
    async def test_full_delivery_lifecycle_and_history(
        self,
        client: AsyncClient,
        courier_token: str,
        courier_user: User,
        assigned_order: Order,
        db: AsyncSession,
    ):
        headers = {"Authorization": f"Bearer {courier_token}"}

        r1 = await client.patch(f"/api/courier/orders/{assigned_order.id}/accept", headers=headers)
        assert r1.status_code == 200 and r1.json()["status"] == "ACCEPTED"

        r2 = await client.patch(
            f"/api/courier/orders/{assigned_order.id}/status",
            json={"status": "PICKED_UP"},
            headers=headers,
        )
        assert r2.status_code == 200 and r2.json()["status"] == "PICKED_UP"

        r3 = await client.patch(
            f"/api/courier/orders/{assigned_order.id}/status",
            json={"status": "IN_TRANSIT"},
            headers=headers,
        )
        assert r3.status_code == 200 and r3.json()["status"] == "IN_TRANSIT"

        r4 = await client.patch(
            f"/api/courier/orders/{assigned_order.id}/status",
            json={"status": "DELIVERED"},
            headers=headers,
        )
        assert r4.status_code == 200 and r4.json()["status"] == "DELIVERED"

        history_res = await db.execute(
            select(OrderStatusHistory)
            .where(OrderStatusHistory.order_id == assigned_order.id)
            .order_by(OrderStatusHistory.id.asc())
        )
        history = history_res.scalars().all()
        assert [h.new_status for h in history] == [
            OrderStatus.ACCEPTED,
            OrderStatus.PICKED_UP,
            OrderStatus.IN_TRANSIT,
            OrderStatus.DELIVERED,
        ]
        assert all(h.changed_by == courier_user.id for h in history)

    async def test_cannot_skip_steps(
        self, client: AsyncClient, courier_token: str, assigned_order: Order
    ):
        headers = {"Authorization": f"Bearer {courier_token}"}

        # Still ASSIGNED -> cannot jump to PICKED_UP without accepting
        r_before_accept = await client.patch(
            f"/api/courier/orders/{assigned_order.id}/status",
            json={"status": "PICKED_UP"},
            headers=headers,
        )
        assert r_before_accept.status_code == 409

        await client.patch(f"/api/courier/orders/{assigned_order.id}/accept", headers=headers)

        # ACCEPTED -> cannot jump straight to DELIVERED
        r_skip = await client.patch(
            f"/api/courier/orders/{assigned_order.id}/status",
            json={"status": "DELIVERED"},
            headers=headers,
        )
        assert r_skip.status_code == 409

    async def test_courier_cannot_cancel_order(
        self, client: AsyncClient, courier_token: str, assigned_order: Order
    ):
        headers = {"Authorization": f"Bearer {courier_token}"}
        await client.patch(f"/api/courier/orders/{assigned_order.id}/accept", headers=headers)

        r = await client.patch(
            f"/api/courier/orders/{assigned_order.id}/status",
            json={"status": "CANCELLED"},
            headers=headers,
        )
        assert r.status_code == 409
