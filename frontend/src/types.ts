/** Shapes returned by the FastAPI backend (see backend/app/schemas). */

export type Role = 'USER' | 'COURIER' | 'ADMIN'

export type OrderStatus =
  | 'PENDING'
  | 'ASSIGNED'
  | 'ACCEPTED'
  | 'PICKED_UP'
  | 'IN_TRANSIT'
  | 'DELIVERED'
  | 'CANCELLED'

export interface User {
  id: number
  name: string
  email: string
  phone: string | null
  role: Role
  created_at?: string
}

export interface CourierInfo {
  id: number
  name: string
  phone: string | null
}

export interface Order {
  id: number
  user_id: number
  courier_id: number | null
  courier: CourierInfo | null
  pickup_location: string
  dropoff_location: string
  package_details: string | null
  delivery_time: string | null
  status: OrderStatus
  created_at: string
  updated_at: string
}

export interface StatusEvent {
  id: number
  order_id: number
  changed_by: number
  old_status: OrderStatus | null
  new_status: OrderStatus
  note: string | null
  changed_at: string
}

export interface NewOrder {
  pickup_location: string
  dropoff_location: string
  package_details: string
  delivery_time: string
}
