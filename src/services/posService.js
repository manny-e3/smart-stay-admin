import { api } from './apiClient'

export const posService = {
  async getOutlets() {
    const data = await api.get('/admin/pos/outlets')
    return Array.isArray(data) ? data : []
  },

  async getCategories(outletId) {
    const data = await api.get('/admin/pos/categories', outletId ? { outletId } : {})
    return Array.isArray(data) ? data : []
  },

  async getMenu(outletId, categoryId) {
    const params = {}
    if (outletId) params.outletId = outletId
    if (categoryId) params.categoryId = categoryId
    const data = await api.get('/admin/pos/menu', params)
    return Array.isArray(data) ? data : []
  },

  async getOrders(status, outletId) {
    const params = {}
    if (status) params.status = status
    if (outletId) params.outletId = outletId
    const data = await api.get('/admin/pos/orders', params)
    return Array.isArray(data) ? data : []
  },

  async createOrder(orderData) {
    return await api.post('/admin/pos/orders', orderData)
  },

  async getOrderDetail(id) {
    return await api.get(`/admin/pos/orders/${id}`)
  },

  async updateOrderStatus(id, status) {
    return await api.patch(`/admin/pos/orders/${id}/status`, { status })
  },

  async payOrder(id, paymentData) {
    return await api.post(`/admin/pos/orders/${id}/pay`, paymentData)
  },

  async chargeToRoom(id, stayId) {
    return await api.post(`/admin/pos/orders/${id}/charge-to-room`, { stayId })
  },

  async getDailyZReport() {
    return await api.get('/admin/pos/reports/daily-z')
  },
}

export default posService
