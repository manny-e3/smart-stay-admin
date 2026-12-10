/** Formats an amount in the hotel's booking currency, e.g. ₦45,000. */
export function formatMoney(amount, currency = 'NGN', { decimals = 0 } = {}) {
  if (amount == null || Number.isNaN(Number(amount))) return '—'
  try {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency,
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(Number(amount))
  } catch {
    return `${currency} ${Number(amount).toLocaleString()}`
  }
}
