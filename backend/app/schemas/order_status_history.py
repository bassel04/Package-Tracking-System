from pydantic import ConfigDict, BaseModel
from typing import Optional
from datetime import datetime
from app.models.order import OrderStatus

class OrderStatusHistoryResponse(BaseModel):
    id: int
    order_id: int
    changed_by: int
    old_status: Optional[OrderStatus] = None
    new_status: OrderStatus
    note: Optional[str] = None
    changed_at: datetime

    model_config = ConfigDict(from_attributes=True)