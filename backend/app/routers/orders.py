from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from app.auth import get_current_customer_user
from app.database import get_db
from app.models import User, OrderStatus
from app.schemas.customer_order import OrderCreate
from app.schemas.order import OrderResponse
from app.services.order_service import create_order, list_my_orders, get_order, transition, save_order

router = APIRouter(prefix='/api/orders', tags=['orders'])

@router.post('', response_model=OrderResponse, status_code=201)
async def create(data: OrderCreate, user: User = Depends(get_current_customer_user), db: AsyncSession = Depends(get_db)):
    return await save_order(db, await create_order(db, data, user_id=user.id))

@router.get('/my', response_model=list[OrderResponse])
async def mine(user: User = Depends(get_current_customer_user), db: AsyncSession = Depends(get_db),
               limit: int = Query(50, ge=1, le=100), offset: int = Query(0, ge=0)):
    return await list_my_orders(db, user_id=user.id, limit=limit, offset=offset)

@router.get('/{order_id}', response_model=OrderResponse)
async def details(order_id: int, user: User = Depends(get_current_customer_user), db: AsyncSession = Depends(get_db)):
    return await get_order(db, order_id, user)

@router.patch('/{order_id}/cancel', response_model=OrderResponse)
async def cancel(order_id: int, user: User = Depends(get_current_customer_user), db: AsyncSession = Depends(get_db)):
    order = await get_order(db, order_id, user, lock=True)
    if order.status != OrderStatus.PENDING:
        raise HTTPException(409, 'Only PENDING orders can be cancelled')
    transition(db, order, user.id, OrderStatus.CANCELLED, 'Cancelled by customer')
    return await save_order(db, order)
