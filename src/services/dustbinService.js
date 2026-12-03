import { api } from './apiClient'

export const dustbinService = {
  async listDustbins() {
    return await api.get('/admin/dustbins')
  },
  async registerDustbin(payload) {
    return await api.post('/admin/dustbins', payload)
  },
  async updateDustbin(id, payload) {
    return await api.patch(`/admin/dustbins/${id}`, payload)
  },
  async markEmptied(id) {
    return await api.post(`/admin/dustbins/${id}/emptied`, {})
  },
  async deleteDustbin(id) {
    return await api.delete(`/admin/dustbins/${id}`)
  },
}

export default dustbinService

