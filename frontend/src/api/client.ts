import axios from 'axios'
import type { NewOrder, Order, Role, StatusEvent, User } from '../types'

const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json'
  }
})

export const TOKEN_KEY = 'token'

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(response => response, error => {
  if (error.response?.status === 401 && localStorage.getItem(TOKEN_KEY)) {
    localStorage.removeItem(TOKEN_KEY)
    window.dispatchEvent(new Event('session-expired'))
  }
  return Promise.reject(error)
})

export function errorMessage(error: any): string {
  const detail = error?.response?.data?.detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) return detail.map(item => `${item.loc?.slice(1).join('.')}: ${item.msg}`).join('; ')
  return 'Unable to reach the server. Please try again.'
}

export const authApi = {
  login: (email: string, password: string) =>
    api.post<{ access_token: string; user: User }>('/auth/login', { email, password }),
  // Public registration always creates a USER account on the server.
  register: (data: { name: string; email: string; phone: string; password: string }) =>
    api.post<User>('/auth/register', data),
  me: () => api.get<User>('/auth/me')
}

const MY_ORDERS_PAGE = 100

export const ordersApi = {
  create: (data: NewOrder) => api.post<Order>('/orders', data),
  mine: (limit = MY_ORDERS_PAGE, offset = 0) => api.get<Order[]>('/orders/my', { params: { limit, offset } }),
  get: (orderId: number) => api.get<Order>(`/orders/${orderId}`),
  cancel: (orderId: number) => api.patch<Order>(`/orders/${orderId}/cancel`),
  /** Authorized for the owner, the assigned courier and admins. */
  history: (orderId: number) => api.get<StatusEvent[]>(`/orders/${orderId}/history`)
}

/** Reads every page of the customer's orders (the API caps a page at 100). */
export async function fetchAllMyOrders(): Promise<Order[]> {
  const all: Order[] = []
  for (;;) {
    const { data } = await ordersApi.mine(MY_ORDERS_PAGE, all.length)
    all.push(...data)
    if (data.length < MY_ORDERS_PAGE) return all
  }
}

export const adminApi = {
  getOrders: () => api.get<Order[]>('/admin/orders'),
  getOrder: (orderId: number) => api.get<Order>(`/admin/orders/${orderId}`),
  getCouriers: () => api.get<User[]>('/admin/couriers'),
  assignCourier: (orderId: number, courierId: number) => api.patch<Order>(`/admin/orders/${orderId}/assign`, { courier_id: courierId }),
  updateStatus: (orderId: number, status: string) => api.patch<Order>(`/admin/orders/${orderId}/status`, { status }),
  deleteOrder: (orderId: number) => api.delete(`/admin/orders/${orderId}`)
}

/** Fetches an order through the endpoint that matches the caller's role. */
export function getOrderForRole(role: Role, orderId: number) {
  const prefix = role === 'ADMIN' ? '/admin/orders' : role === 'COURIER' ? '/courier/orders' : '/orders'
  return api.get<Order>(`${prefix}/${orderId}`)
}

export default api
