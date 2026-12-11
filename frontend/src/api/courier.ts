import api from './client'
import type { Order, OrderStatus } from '../types'

export type OrderStatusValue = OrderStatus
export type CourierOrder = Order
export type { CourierInfo } from '../types'

export type CourierNextStatus = 'PICKED_UP' | 'IN_TRANSIT' | 'DELIVERED'

export const courierApi = {
  getOrders: (status?: string) =>
    api.get<CourierOrder[]>('/courier/orders', {
      params: status ? { status } : undefined
    }),

  acceptOrder: (orderId: number) =>
    api.patch<CourierOrder>(`/courier/orders/${orderId}/accept`),

  declineOrder: (orderId: number) =>
    api.patch<CourierOrder>(`/courier/orders/${orderId}/decline`),

  updateStatus: (orderId: number, status: CourierNextStatus) =>
    api.patch<CourierOrder>(`/courier/orders/${orderId}/status`, { status })
}
