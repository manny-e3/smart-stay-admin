import { api } from './apiClient'

// api.get(url, params) already unwraps the `{ success, data }` envelope and returns `data`.

export const inventoryService = {
  async getCategories() {
    return (await api.get('/admin/inventory/categories')) || []
  },

  async createCategory({ name, description }) {
    return await api.post('/admin/inventory/categories', { name, description })
  },

  /**
   * @param {number} [categoryId]
   * @param {boolean} [lowStock]
   * @param {{ status?: 'active'|'inactive'|'all', search?: string }} [opts]
   */
  async getItems(categoryId, lowStock, { status, search } = {}) {
    const params = {}
    if (categoryId) params.categoryId = categoryId
    if (lowStock) params.lowStock = 'true'
    if (status) params.status = status
    if (search) params.search = search
    return (await api.get('/admin/inventory/items', params)) || []
  },

  async createItem(itemData) {
    return await api.post('/admin/inventory/items', itemData)
  },

  /** Edit item details: name, sku, unit, categoryId, parLevel, minReorderLevel, unitCost, location, isActive, guestRequestable, guestMaxQty */
  async updateItem(id, changes) {
    return await api.patch(`/admin/inventory/items/${id}`, changes)
  },

  async setItemActive(id, isActive) {
    return await api.patch(`/admin/inventory/items/${id}`, { isActive })
  },

  /** { itemId, type, quantity, notes?, roomId?, unitCost? } -> { itemId, currentStock } */
  async recordTransaction(transactionData) {
    return await api.post('/admin/inventory/transactions', transactionData)
  },

  /** -> { items, page, limit, total }, most recent first */
  async getTransactions({ itemId, type, page = 1, limit = 25 } = {}) {
    return await api.get('/admin/inventory/transactions', { itemId, type, page, limit })
  },

  async restockMinibar(roomId, items) {
    return await api.post(`/admin/inventory/rooms/${roomId}/minibar-restock`, { items })
  },
}

export default inventoryService
