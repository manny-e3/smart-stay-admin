import { api } from './apiClient'

/** Room service: the kitchen's order queue and the food & drinks menu guests order from. */
export const roomServiceService = {
  async getOrders(scope = 'active') {
    const data = await api.get('/admin/room-service/orders', { scope })
    return Array.isArray(data) ? data : []
  },

  async setStatus(id, status) {
    return api.patch(`/admin/room-service/orders/${id}/status`, { status })
  },

  async markPrinted(id) {
    return api.post(`/admin/room-service/orders/${id}/printed`, {})
  },

  async voidOrder(id, reason) {
    return api.post(`/admin/room-service/orders/${id}/void`, reason ? { reason } : {})
  },

  async getMenu() {
    return api.get('/admin/room-service/menu')
  },

  async createCategory(data) {
    return api.post('/admin/room-service/menu/categories', data)
  },

  async updateCategory(id, data) {
    return api.patch(`/admin/room-service/menu/categories/${id}`, data)
  },

  async deleteCategory(id) {
    return api.delete(`/admin/room-service/menu/categories/${id}`)
  },

  async createItem(data) {
    return api.post('/admin/room-service/menu/items', data)
  },

  async updateItem(id, data) {
    return api.patch(`/admin/room-service/menu/items/${id}`, data)
  },

  async deleteItem(id) {
    return api.delete(`/admin/room-service/menu/items/${id}`)
  },

  /** Uploads a photo (data URL) and returns its stored URL. */
  async uploadPhoto(dataUrl) {
    const res = await api.post('/admin/room-service/menu/photo', { dataUrl })
    return res?.url
  },

  async importMenu(rows) {
    const res = await api.post('/admin/room-service/menu/import', { rows })
    if (res && res.created !== undefined) {
      return { ...res, message: `${res.created} added, ${res.updated} updated` }
    }
    return res
  },
}

export default roomServiceService
