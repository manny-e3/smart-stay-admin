import { api } from './apiClient'

/** Room service: the kitchen's order queue and the food & drinks menu guests order from. */
export const roomServiceService = {
  async getOrders(scope = 'active') {
    const res = await api.get('/admin/room-service/orders', { params: { scope } })
    return res.data || []
  },

  async setStatus(id, status) {
    const res = await api.patch(`/admin/room-service/orders/${id}/status`, { status })
    return res.data
  },

  async markPrinted(id) {
    const res = await api.post(`/admin/room-service/orders/${id}/printed`, {})
    return res.data
  },

  async voidOrder(id, reason) {
    const res = await api.post(`/admin/room-service/orders/${id}/void`, reason ? { reason } : {})
    return res.data
  },

  async getMenu() {
    const res = await api.get('/admin/room-service/menu')
    return res.data
  },

  async createCategory(data) {
    const res = await api.post('/admin/room-service/menu/categories', data)
    return res.data
  },

  async updateCategory(id, data) {
    const res = await api.patch(`/admin/room-service/menu/categories/${id}`, data)
    return res.data
  },

  async deleteCategory(id) {
    return api.delete(`/admin/room-service/menu/categories/${id}`)
  },

  async createItem(data) {
    const res = await api.post('/admin/room-service/menu/items', data)
    return res.data
  },

  async updateItem(id, data) {
    const res = await api.patch(`/admin/room-service/menu/items/${id}`, data)
    return res.data
  },

  async deleteItem(id) {
    return api.delete(`/admin/room-service/menu/items/${id}`)
  },

  /** Uploads a photo (data URL) and returns its stored URL. */
  async uploadPhoto(dataUrl) {
    const res = await api.post('/admin/room-service/menu/photo', { dataUrl })
    return res.data?.url
  },

  async importMenu(rows) {
    return api.post('/admin/room-service/menu/import', { rows })
  },
}

export default roomServiceService
