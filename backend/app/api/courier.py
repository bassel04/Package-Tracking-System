from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.auth import get_current_courier_user
from app.database import get_db
from app.models import Order, OrderStatus, User
from app.schemas.order import OrderResponse, OrderStatusUpdate
from app.services.order_service import get_order, transition, save_order

router = APIRouter(prefix='/api/courier', tags=['courier'])

@router.get('/orders', response_model=list[OrderResponse])
async def get_courier_orders(status: OrderStatus | None = None, user: User = Depends(get_current_courier_user), db: AsyncSession = Depends(get_db)):
    stmt = select(Order).options(selectinload(Order.courier)).where(Order.courier_id == user.id)
    if status is not None:
        stmt = stmt.where(Order.status == status)
    return (await db.scalars(stmt.order_by(Order.updated_at.desc(), Order.id.desc()))).all()

@router.get('/orders/{order_id}', response_model=OrderResponse)
async def details(order_id: int, user: User = Depends(get_current_courier_user), db: AsyncSession = Depends(get_db)):
    return await get_order(db, order_id, user)

@router.patch('/orders/{order_id}/accept', response_model=OrderResponse)
async def accept_order(order_id: int, user: User = Depends(get_current_courier_user), db: AsyncSession = Depends(get_db)):
    order = await get_order(db, order_id, user, lock=True)
    if order.status != OrderStatus.ASSIGNED:
        raise HTTPException(409, 'Only ASSIGNED orders can be accepted')
    transition(db, order, user.id, OrderStatus.ACCEPTED, 'Accepted by courier')
    return await save_order(db, order)

@router.patch('/orders/{order_id}/decline', response_model=OrderResponse)
async def decline_order(order_id: int, user: User = Depends(get_current_courier_user), db: AsyncSession = Depends(get_db)):
    order = await get_order(db, order_id, user, lock=True)
    if order.status != OrderStatus.ASSIGNED:
        raise HTTPException(409, 'Only ASSIGNED orders can be declined')
    transition(db, order, user.id, OrderStatus.PENDING, 'Declined by courier')
    return await save_order(db, order)

@router.patch('/orders/{order_id}/status', response_model=OrderResponse)
async def update_courier_order_status(order_id: int, data: OrderStatusUpdate, user: User = Depends(get_current_courier_user), db: AsyncSession = Depends(get_db)):
    order = await get_order(db, order_id, user, lock=True)
    if data.status not in {OrderStatus.PICKED_UP, OrderStatus.IN_TRANSIT, OrderStatus.DELIVERED}:
        raise HTTPException(409, 'Use accept/decline before updating delivery progress')
    transition(db, order, user.id, data.status, 'Delivery update by courier')
    return await save_order(db, order)
