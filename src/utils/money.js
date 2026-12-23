/** Formats an amount in Nigerian Naira, e.g. ₦45,000. */
export function formatMoney(amount, _currency = 'NGN', { decimals = 0 } = {}) {
  if (amount == null || Number.isNaN(Number(amount))) return '—'
  try {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency: 'NGN',
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(Number(amount))
  } catch {
    return `₦${Number(amount).toLocaleString('en-NG')}`
  }
}
