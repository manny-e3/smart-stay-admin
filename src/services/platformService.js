import { api } from './apiClient'

export const platformService = {
  getOverview() {
    return api.get('/platform/overview')
  },
  listHotels(params = {}) {
    return api.get('/platform/hotels', params)
  },
  listAdmins() {
    return api.get('/platform/admins')
  },
  listHardware() {
    return api.get('/platform/hardware')
  },
  listAudit(params = {}) {
    return api.get('/platform/audit', params)
  },
  onboardHotel(payload) {
    return api.post('/platform/hotels', payload)
  },
  updateHotel(id, payload) {
    return api.patch(`/platform/hotels/${id}`, payload)
  },
  listPlans() {
    return api.get('/platform/plans')
  },
  createPlan(payload) {
    return api.post('/platform/plans', payload)
  },
  updatePlan(id, payload) {
    return api.patch(`/platform/plans/${id}`, payload)
  },
  listSubscribers(params = {}) {
    return api.get('/platform/subscribers', params)
  },
  updateSubscriber(hotelId, payload) {
    return api.put(`/platform/subscribers/${hotelId}`, payload)
  },
  listTransactions(params = {}) {
    return api.get('/platform/transactions', params)
  },
  createTransaction(payload) {
    return api.post('/platform/transactions', payload)
  },
  listGateways() {
    return api.get('/platform/payment-gateways')
  },
  updateGateway(provider, payload) {
    return api.put(`/platform/payment-gateways/${provider}`, payload)
  },
  getMySubscription() {
    return api.get('/admin/subscription')
  },
  startSubscriptionCheckout(payload) {
    return api.post('/admin/subscription/checkout', payload)
  },
  verifySubscriptionPayment(reference) {
    return api.post('/admin/subscription/verify', { reference })
  },
}

export default platformService
