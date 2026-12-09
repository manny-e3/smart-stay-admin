import { api } from './apiClient'

/** Online payment gateways (Paystack, Flutterwave) and the payments list. */
export const paymentsService = {
  /** Gateway settings. Secret keys are never returned, only whether they're set and a hint. */
  getGateways() {
    return api.get('/admin/payments/gateways')
  },

  /** Save one gateway. Omit (or leave empty) secretKey / webhookSecret to keep the saved value. */
  updateGateway(provider, { enabled, publicKey, secretKey, webhookSecret }) {
    const body = {}
    if (enabled !== undefined) body.enabled = enabled
    if (publicKey !== undefined) body.publicKey = publicKey
    if (secretKey) body.secretKey = secretKey
    if (webhookSecret) body.webhookSecret = webhookSecret
    return api.put(`/admin/payments/gateways/${provider}`, body)
  },

  /** Check keys with the provider: the typed-in secret if given, else the saved one. */
  testGateway(provider, secretKey) {
    return api.post(`/admin/payments/gateways/${provider}/test`, secretKey ? { secretKey } : {})
  },

  /** Booking currency and the pay-at-hotel switch. */
  updateSettings({ currency, payAtHotelEnabled }) {
    return api.put('/admin/payments/settings', { currency, payAtHotelEnabled })
  },

  getTransactions({ status = 'all', provider = 'all', limit = 50 } = {}) {
    const q = new URLSearchParams({ status, provider, limit: String(limit) })
    return api.get(`/admin/payments/transactions?${q}`)
  },
}

export default paymentsService
