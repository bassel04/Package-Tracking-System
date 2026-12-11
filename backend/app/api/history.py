from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.auth import get_current_user
from app.database import get_db
from app.models import OrderStatusHistory, User
from app.schemas.order_status_history import OrderStatusHistoryResponse
from app.services.order_service import get_order

router = APIRouter(tags=['history'])

@router.get('/api/orders/{order_id}/history', response_model=list[OrderStatusHistoryResponse])
async def history(order_id: int, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    await get_order(db, order_id, user)
    return (await db.scalars(select(OrderStatusHistory).where(OrderStatusHistory.order_id == order_id)
        .order_by(OrderStatusHistory.id))).all()
