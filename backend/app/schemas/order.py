from pydantic import ConfigDict, BaseModel
from typing import Optional
from datetime import datetime
from app.models.order import OrderStatus

class CourierInfo(BaseModel):
    id: int
    name: str
    phone: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)

class OrderBase(BaseModel):
    package_details: Optional[str] = None
    pickup_location: str
    dropoff_location: str
    delivery_time: Optional[datetime] = None

class OrderStatusUpdate(BaseModel):
    status: OrderStatus

class CourierAssign(BaseModel):
    courier_id: int

class OrderResponse(OrderBase):
    id: int
    status: OrderStatus
    user_id: int
    courier_id: Optional[int] = None
    courier: Optional[CourierInfo] = None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)