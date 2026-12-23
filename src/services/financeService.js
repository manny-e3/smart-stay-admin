import { api } from './apiClient'

export const financeService = {
  async getFolios(status) {
    const params = status ? { status } : {}
    const data = await api.get('/admin/finance/folios', params)
    return Array.isArray(data) ? data : []
  },

  async getFolioDetail(id) {
    return await api.get(`/admin/finance/folios/${id}`)
  },

  async postCharge(id, chargeData) {
    return await api.post(`/admin/finance/folios/${id}/charge`, chargeData)
  },

  async settleFolio(id, paymentData) {
    return await api.post(`/admin/finance/folios/${id}/settle`, paymentData)
  },

  async getManagerDailyReport() {
    return await api.get('/admin/finance/reports/manager-daily')
  },
}

export default financeService
