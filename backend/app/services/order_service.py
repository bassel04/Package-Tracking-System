"""Shared async order rules. Routers commit each change and its history together."""
from datetime import datetime, timezone
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.models import Order, OrderStatus, OrderStatusHistory, User, UserRole
from app.schemas.customer_order import OrderCreate

VALID_TRANSITIONS = {
    OrderStatus.PENDING: {OrderStatus.CANCELLED},
    OrderStatus.ASSIGNED: {OrderStatus.ACCEPTED, OrderStatus.PENDING, OrderStatus.CANCELLED},
    OrderStatus.ACCEPTED: {OrderStatus.PICKED_UP, OrderStatus.CANCELLED},
    OrderStatus.PICKED_UP: {OrderStatus.IN_TRANSIT},
    OrderStatus.IN_TRANSIT: {OrderStatus.DELIVERED},
    OrderStatus.DELIVERED: set(),
    OrderStatus.CANCELLED: set(),
}

async def get_order(db: AsyncSession, order_id: int, user: User, *, lock=False) -> Order:
    stmt = select(Order).where(Order.id == order_id).options(selectinload(Order.courier))
    if user.role == UserRole.USER:
        stmt = stmt.where(Order.user_id == user.id)
    if lock:
        stmt = stmt.with_for_update().execution_options(populate_existing=True)
    order = await db.scalar(stmt)
    if order is None:
        raise HTTPException(404, 'Order not found')
    if user.role == UserRole.COURIER and order.courier_id != user.id:
        raise HTTPException(403, 'This order is not assigned to your courier account')
    return order

def record_status(db, order, user_id, new_status, note=None):
    db.add(OrderStatusHistory(order_id=order.id, changed_by=user_id,
        old_status=order.status, new_status=new_status, note=note))
    order.status = new_status

def transition(db, order, user_id, new_status, note=None):
    if new_status not in VALID_TRANSITIONS[order.status]:
        raise HTTPException(409, f'Invalid status transition from {order.status.value} to {new_status.value}')
    if new_status in {OrderStatus.ACCEPTED, OrderStatus.PICKED_UP, OrderStatus.IN_TRANSIT, OrderStatus.DELIVERED} and order.courier_id is None:
        raise HTTPException(409, 'Assign a courier first')
    record_status(db, order, user_id, new_status, note)
    if new_status == OrderStatus.PENDING:
        order.courier_id = None
        order.courier = None

async def create_order(db: AsyncSession, data: OrderCreate, *, user_id: int) -> Order:
    if data.delivery_time <= datetime.now(timezone.utc):
        raise HTTPException(400, 'Delivery time must be in the future')
    order = Order(user_id=user_id, courier=None, status=OrderStatus.PENDING, **data.model_dump())
    db.add(order)
    await db.flush()
    db.add(OrderStatusHistory(order_id=order.id, changed_by=user_id,
        old_status=None, new_status=OrderStatus.PENDING, note='Order created'))
    return order

async def list_my_orders(db: AsyncSession, *, user_id: int, limit=50, offset=0):
    return (await db.scalars(select(Order).options(selectinload(Order.courier))
        .where(Order.user_id == user_id).order_by(Order.id.desc()).limit(limit).offset(offset))).all()

async def save_order(db, order):
    await db.commit()
    await db.refresh(order, attribute_names=['courier', 'updated_at', 'created_at'])
    return order
