import { api } from './apiClient'

export const procurementService = {
  async getVendors() {
    const data = await api.get('/admin/procurement/vendors')
    return Array.isArray(data) ? data : []
  },

  async createVendor(vendorData) {
    return await api.post('/admin/procurement/vendors', vendorData)
  },

  async deleteVendor(id) {
    return await api.delete(`/admin/procurement/vendors/${id}`)
  },

  async getOrders(status) {
    const params = status ? { status } : {}
    const data = await api.get('/admin/procurement/orders', params)
    return Array.isArray(data) ? data : []
  },

  async createOrder(orderData) {
    return await api.post('/admin/procurement/orders', orderData)
  },

  async getOrderDetail(id) {
    return await api.get(`/admin/procurement/orders/${id}`)
  },

  async receiveOrder(id, receivedItems) {
    return await api.post(`/admin/procurement/orders/${id}/receive`, { receivedItems })
  },
}

export default procurementService
