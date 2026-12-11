from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select, or_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.database import get_db
from app.auth import get_current_admin_user
from app.models import User, UserRole, Order, OrderStatus
from app.schemas.order import OrderResponse, CourierAssign, OrderStatusUpdate
from app.schemas.user import UserResponse
from app.services.order_service import get_order, transition, record_status, save_order

router = APIRouter(prefix='/api/admin', tags=['admin'])

@router.get('/orders', response_model=list[OrderResponse])
async def orders(db: AsyncSession = Depends(get_db), user: User = Depends(get_current_admin_user),
                 status: OrderStatus | None = None, search: str = Query('', max_length=255)):
    stmt = select(Order).options(selectinload(Order.courier)).order_by(Order.id.desc())
    if status:
        stmt = stmt.where(Order.status == status)
    if search:
        pattern = f'%{search}%'
        stmt = stmt.where(or_(Order.pickup_location.ilike(pattern), Order.dropoff_location.ilike(pattern),
                              Order.package_details.ilike(pattern)))
    return (await db.scalars(stmt)).all()

@router.get('/couriers', response_model=list[UserResponse])
async def couriers(db: AsyncSession = Depends(get_db), user: User = Depends(get_current_admin_user)):
    return (await db.scalars(select(User).where(User.role == UserRole.COURIER).order_by(User.id))).all()

@router.get('/users', response_model=list[UserResponse])
async def users(db: AsyncSession = Depends(get_db), user: User = Depends(get_current_admin_user)):
    return (await db.scalars(select(User).order_by(User.id))).all()

@router.get('/orders/{order_id}', response_model=OrderResponse)
async def details(order_id: int, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_admin_user)):
    return await get_order(db, order_id, user)

@router.patch('/orders/{order_id}/assign', response_model=OrderResponse)
async def assign(order_id: int, data: CourierAssign, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_admin_user)):
    order = await get_order(db, order_id, user, lock=True)
    if order.status not in {OrderStatus.PENDING, OrderStatus.ASSIGNED, OrderStatus.ACCEPTED}:
        raise HTTPException(409, 'Cannot assign after pickup or on a terminal order')
    courier = await db.scalar(select(User).where(User.id == data.courier_id, User.role == UserRole.COURIER))
    if courier is None:
        raise HTTPException(404, 'Courier not found')
    if order.courier_id == courier.id:
        raise HTTPException(409, 'Courier already assigned')
    record_status(db, order, user.id, OrderStatus.ASSIGNED, f'Courier assigned: {courier.name} (ID {courier.id})')
    order.courier_id = courier.id
    order.courier = courier
    return await save_order(db, order)

@router.patch('/orders/{order_id}/status', response_model=OrderResponse)
async def update(order_id: int, data: OrderStatusUpdate, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_admin_user)):
    order = await get_order(db, order_id, user, lock=True)
    transition(db, order, user.id, data.status, 'Status updated by admin')
    return await save_order(db, order)

@router.delete('/orders/{order_id}', status_code=204)
async def delete(order_id: int, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_admin_user)):
    order = await get_order(db, order_id, user, lock=True)
    await db.delete(order)
    await db.commit()
