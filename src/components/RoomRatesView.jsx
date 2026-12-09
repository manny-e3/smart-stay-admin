import React, { useEffect, useState } from 'react'
import { BedDouble, Check, Loader2, Percent, Save, AlertTriangle } from 'lucide-react'
import ratesService from '../services/ratesService'

const formatMoney = (amount, currency) => {
  try {
    return new Intl.NumberFormat('en-NG', { style: 'currency', currency, maximumFractionDigits: 2 }).format(amount)
  } catch {
    return `${currency} ${Number(amount).toLocaleString()}`
  }
}

const inputClass =
  'w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-[#0F172A] focus:outline-none focus:border-[#0B1F3A] focus:bg-white transition-colors'

function RateRow({ rate, onSaved, notify }) {
  const [price, setPrice] = useState(String(rate.basePrice))
  const [discount, setDiscount] = useState(String(rate.discountPercent))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    setPrice(String(rate.basePrice))
    setDiscount(String(rate.discountPercent))
  }, [rate])

  const priceNum = Number(price)
  const discountNum = Number(discount)
  const valid = price !== '' && priceNum >= 0 && discount !== '' && discountNum >= 0 && discountNum <= 90
  const dirty = priceNum !== rate.basePrice || discountNum !== rate.discountPercent
  const preview = valid ? Math.round(priceNum * (1 - discountNum / 100) * 100) / 100 : null

  const save = async () => {
    setError(null)
    setSaving(true)
    try {
      onSaved(await ratesService.update(rate.id, { basePrice: priceNum, discountPercent: discountNum }))
      notify(`${rate.name} rate saved`)
    } catch (err) {
      setError(err.message || 'Could not save')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-[1.4fr_1fr_0.8fr_1fr_auto] gap-4 items-center px-5 py-4 border-b border-slate-100 last:border-0">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center shrink-0">
          <BedDouble className="w-4 h-4 text-[#0B1F3A]" />
        </div>
        <div className="min-w-0">
          <p className="font-semibold text-[#0F172A] truncate">{rate.name}</p>
          <p className="text-[11px] text-[#64748B]">
            {rate.roomCount} room{rate.roomCount === 1 ? '' : 's'}
          </p>
        </div>
      </div>

      <label className="block">
        <span className="md:hidden block text-[11px] font-semibold text-[#64748B] mb-1">Nightly rate ({rate.currency})</span>
        <input
          type="number"
          min="0"
          step="0.01"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          className={inputClass}
          aria-label={`${rate.name} nightly rate`}
        />
      </label>

      <label className="block">
        <span className="md:hidden block text-[11px] font-semibold text-[#64748B] mb-1">Discount %</span>
        <div className="relative">
          <input
            type="number"
            min="0"
            max="90"
            step="0.5"
            value={discount}
            onChange={(e) => setDiscount(e.target.value)}
            className={`${inputClass} pr-8`}
            aria-label={`${rate.name} discount percent`}
          />
          <Percent className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-3" />
        </div>
      </label>

      <div>
        <span className="md:hidden block text-[11px] font-semibold text-[#64748B] mb-1">Guests pay</span>
        {preview === null ? (
          <span className="text-xs text-red-600">Discount must be 0–90%</span>
        ) : discountNum > 0 ? (
          <div>
            <span className="font-bold text-[#0F172A]">{formatMoney(preview, rate.currency)}</span>
            <span className="ml-2 text-xs text-[#94A3B8] line-through">{formatMoney(priceNum, rate.currency)}</span>
          </div>
        ) : (
          <span className="font-semibold text-[#0F172A]">{formatMoney(priceNum, rate.currency)}</span>
        )}
        {error && <p className="text-[11px] text-red-600 mt-1">{error}</p>}
      </div>

      <button
        type="button"
        onClick={save}
        disabled={!dirty || !valid || saving}
        className="h-9 px-4 rounded-lg bg-[#0B1F3A] text-xs font-bold text-white hover:bg-[#183153] disabled:opacity-30 flex items-center justify-center gap-1.5 cursor-pointer"
      >
        {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
        Save
      </button>
    </div>
  )
}

export default function RoomRatesView() {
  const [rates, setRates] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [toast, setToast] = useState(null)

  const notify = (msg) => {
    setToast(msg)
    setTimeout(() => setToast(null), 2500)
  }

  useEffect(() => {
    ratesService
      .list()
      .then(setRates)
      .catch((err) => setError(err.status === 403 ? 'Only managers and admins can change room rates.' : err.message))
      .finally(() => setLoading(false))
  }, [])

  const onSaved = (updated) => setRates((prev) => prev.map((r) => (r.id === updated.id ? updated : r)))

  return (
    <div className="space-y-6 max-w-5xl">
      {toast && (
        <div className="fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-xl bg-[#0B1F3A] text-white shadow-xl text-xs font-semibold">
          <Check className="w-4 h-4 text-[#FED255]" />
          <span>{toast}</span>
        </div>
      )}

      <div>
        <h1 className="font-headline font-bold text-2xl text-[#0B1F3A]">Room Rates</h1>
        <p className="text-sm text-[#64748B] mt-0.5">
          Nightly price and discount for each room type. Guests see and pay the discounted price when they book in the app.
        </p>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-[#64748B]">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading rates…
        </div>
      ) : error ? (
        <p className="flex items-start gap-2 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          {error}
        </p>
      ) : rates.length === 0 ? (
        <p className="text-sm text-[#64748B] bg-white rounded-2xl border border-slate-200 p-5">No room types yet.</p>
      ) : (
        <section className="bg-white rounded-2xl border border-slate-200">
          <div className="hidden md:grid grid-cols-[1.4fr_1fr_0.8fr_1fr_auto] gap-4 px-5 py-2.5 text-[11px] font-semibold text-[#64748B] border-b border-slate-100 bg-slate-50/60 rounded-t-2xl">
            <span>Room type</span>
            <span>Nightly rate ({rates[0].currency})</span>
            <span>Discount</span>
            <span>Guests pay / night</span>
            <span className="w-[72px]" />
          </div>
          {rates.map((r) => (
            <RateRow key={r.id} rate={r} onSaved={onSaved} notify={notify} />
          ))}
        </section>
      )}
    </div>
  )
}
