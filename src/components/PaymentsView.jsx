import React, { useEffect, useState, useCallback } from 'react'
import { RefreshCw } from 'lucide-react'
import paymentsService from '../services/paymentsService'

/** Online payments guests made for app bookings (Paystack, Flutterwave). Gateways are set up on Payment Settings. */

const inputClass =
  'w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#0B1F3A] focus:bg-white transition-colors'

const STATUS_STYLES = {
  fulfilled: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  pending: 'bg-slate-50 text-slate-600 border-slate-200',
  processing: 'bg-blue-50 text-blue-700 border-blue-200',
  failed: 'bg-red-50 text-red-700 border-red-200',
  abandoned: 'bg-slate-50 text-slate-500 border-slate-200',
  refunded: 'bg-amber-50 text-amber-700 border-amber-200',
  refund_pending: 'bg-red-50 text-red-700 border-red-300',
}

const STATUS_LABELS = {
  fulfilled: 'Paid',
  pending: 'Awaiting payment',
  processing: 'Confirming',
  failed: 'Failed',
  abandoned: 'Abandoned',
  refunded: 'Refunded',
  refund_pending: 'Refund needed',
}

const formatMoney = (amount, currency) => {
  try {
    return new Intl.NumberFormat('en-NG', { style: 'currency', currency }).format(amount)
  } catch {
    return `${currency} ${Number(amount).toLocaleString()}`
  }
}

export default function PaymentsView() {
  const [transactions, setTransactions] = useState([])
  const [txLoading, setTxLoading] = useState(false)
  const [txStatus, setTxStatus] = useState('all')
  const [txProvider, setTxProvider] = useState('all')

  const loadTransactions = useCallback(async () => {
    setTxLoading(true)
    try {
      setTransactions(await paymentsService.getTransactions({ status: txStatus, provider: txProvider }))
    } catch {
      setTransactions([])
    } finally {
      setTxLoading(false)
    }
  }, [txStatus, txProvider])

  useEffect(() => {
    loadTransactions()
  }, [loadTransactions])

  const refundsNeeded = transactions.filter((t) => t.status === 'refund_pending').length

  return (
    <div className="space-y-6 max-w-6xl">
      <div>
        <h1 className="font-headline font-bold text-2xl text-[#0B1F3A]">Payments</h1>
        <p className="text-sm text-[#64748B] mt-0.5">Online payments guests made when booking in the app.</p>
      </div>

      {/* Transactions */}
      <section className="bg-white rounded-2xl border border-slate-200">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5 pb-4">
          <div>
            <h2 className="font-bold text-[#0F172A]">Online payments</h2>
            {refundsNeeded > 0 && (
              <p className="text-xs text-red-700 mt-0.5">
                {refundsNeeded} payment{refundsNeeded > 1 ? 's' : ''} need a manual refund from the provider's dashboard.
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <select value={txProvider} onChange={(e) => setTxProvider(e.target.value)} className={`${inputClass} h-9 w-auto`} aria-label="Provider">
              <option value="all">All providers</option>
              <option value="paystack">Paystack</option>
              <option value="flutterwave">Flutterwave</option>
            </select>
            <select value={txStatus} onChange={(e) => setTxStatus(e.target.value)} className={`${inputClass} h-9 w-auto`} aria-label="Status">
              <option value="all">All statuses</option>
              {Object.entries(STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={loadTransactions}
              className="h-9 w-9 flex items-center justify-center rounded-lg border border-slate-200 text-[#64748B] hover:text-[#0B1F3A] cursor-pointer"
              aria-label="Refresh payments"
            >
              <RefreshCw className={`w-4 h-4 ${txLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] font-semibold text-[#64748B] border-y border-slate-100 bg-slate-50/60">
                <th className="px-5 py-2.5">Date</th>
                <th className="px-3 py-2.5">Guest</th>
                <th className="px-3 py-2.5">Provider</th>
                <th className="px-3 py-2.5 text-right">Amount</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-5 py-2.5">Booking</th>
              </tr>
            </thead>
            <tbody>
              {transactions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-sm text-[#64748B]">
                    {txLoading ? 'Loading…' : 'No online payments yet.'}
                  </td>
                </tr>
              ) : (
                transactions.map((t) => (
                  <tr key={t.id} className="border-b border-slate-100 last:border-0">
                    <td className="px-5 py-3 whitespace-nowrap text-[#334155]">
                      {new Date(t.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
                    </td>
                    <td className="px-3 py-3 text-[#334155] max-w-[200px] truncate" title={t.email}>
                      {t.email}
                    </td>
                    <td className="px-3 py-3 capitalize text-[#334155]">
                      {t.provider}
                      {t.cardLast4 && <span className="text-[#94A3B8]"> ••{t.cardLast4}</span>}
                    </td>
                    <td className="px-3 py-3 text-right font-semibold text-[#0F172A] whitespace-nowrap">{formatMoney(t.amount, t.currency)}</td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full border ${STATUS_STYLES[t.status] || STATUS_STYLES.pending}`}
                        title={t.failureReason || undefined}
                      >
                        {STATUS_LABELS[t.status] || t.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-[#334155]">
                      {t.stayReference || <span className="text-[#94A3B8]" title={t.reference}>—</span>}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
