import { api } from './apiClient'

/** Room type nightly rates and discounts used for guest-app bookings. */
export const ratesService = {
  list() {
    return api.get('/admin/rooms/types')
  },
  /** patch: { basePrice?, discountPercent?, description? } */
  update(id, patch) {
    return api.patch(`/admin/rooms/types/${id}`, patch)
  },
}

export default ratesService
