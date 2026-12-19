import React, { useState, useEffect, useCallback } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { CreditCard, CheckCircle2, AlertTriangle, Loader2, Sparkles, ArrowRight } from 'lucide-react'
import platformService from '../services/platformService'

export default function HotelSubscriptionView() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [selectedPlanId, setSelectedPlanId] = useState(null)
  const [billingCycle, setBillingCycle] = useState('monthly')
  const [paying, setPaying] = useState('')
  const [verifying, setVerifying] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const load = useCallback(async () => {
    try {
      setLoading(true)
      const res = await platformService.getMySubscription()
      setData(res)
      if (res?.subscription?.planId) setSelectedPlanId(res.subscription.planId)
      else if (res?.plans?.[0]?.id) setSelectedPlanId(res.plans[0].id)
    } catch (err) {
      setError(err.message || 'Could not load subscription')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  // Verify after returning from Paystack/Flutterwave checkout
  useEffect(() => {
    const ref = searchParams.get('reference') || searchParams.get('tx_ref')
    const cancelled = searchParams.get('cancelled')
    if (!ref) return
    if (cancelled) {
      setError('Payment was cancelled. You can try again below.')
      setSearchParams({})
      return
    }
    setVerifying(true)
    platformService
      .verifySubscriptionPayment(ref)
      .then((res) => {
        if (res?.status === 'paid') {
          setSuccess('Payment confirmed! Your hotel subscription is now active.')
          setSearchParams({})
          load()
        } else {
          setError(`Payment status: ${res?.status || 'pending'}`)
        }
      })
      .catch((err) => setError(err.message || 'Could not verify payment'))
      .finally(() => setVerifying(false))
  }, [searchParams, setSearchParams, load])

  const handlePay = async (provider) => {
    if (!selectedPlanId) return
    setPaying(provider)
    setError('')
    try {
      const returnUrl = `${window.location.origin}/subscription`
      const res = await platformService.startSubscriptionCheckout({
        planId: selectedPlanId,
        billingCycle,
        provider,
        returnUrl,
      })
      if (res?.authorizationUrl) {
        window.location.href = res.authorizationUrl
      }
    } catch (err) {
      setError(err.message || 'Could not start checkout')
      setPaying('')
    }
  }

  if (loading || verifying) {
    return (
      <div className="p-10 flex items-center justify-center gap-2 text-sm text-[#64748B]">
        <Loader2 className="w-4 h-4 animate-spin" /> {verifying ? 'Verifying payment...' : 'Loading subscription...'}
      </div>
    )
  }

  const sub = data?.subscription
  const plans = data?.plans || []
  const gateways = data?.gateways || []

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="font-headline font-bold text-2xl text-[#0B1F3A]">Hotel Subscription & Billing</h1>
        <p className="text-sm text-[#64748B]">Choose a plan and complete payment to keep your property active.</p>
      </div>

      {sub?.isExpired && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 flex items-start gap-3 text-red-800">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <div className="text-sm">
            <div className="font-bold">Your free trial / billing period has ended</div>
            <div className="text-xs mt-0.5">
              Room operations and staff modules are locked until you complete payment below.
            </div>
          </div>
        </div>
      )}

      {sub?.status === 'active' && !sub?.isExpired && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-emerald-900">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div className="text-sm">
              <div className="font-bold">{sub.name} Plan is Active</div>
              <div className="text-xs text-emerald-700 mt-0.5">
                {sub.periodEnd ? `Next renewal: ${new Date(sub.periodEnd).toLocaleDateString()}` : 'All plan features are unlocked.'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/rooms')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer shrink-0"
          >
            Go to Rooms Board <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {error && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">{error}</div>}
      {success && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {success}
        </div>
      )}

      {/* Billing Cycle */}
      <div className="flex items-center gap-2">
        {['monthly', 'yearly'].map((cycle) => (
          <button
            key={cycle}
            type="button"
            onClick={() => setBillingCycle(cycle)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold capitalize cursor-pointer ${
              billingCycle === cycle ? 'bg-[#0B1F3A] text-white' : 'bg-white border border-[#E5E7EB] text-[#475569]'
            }`}
          >
            {cycle} {cycle === 'yearly' ? '(12 months)' : ''}
          </button>
        ))}
      </div>

      {/* Plans */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {plans.map((p) => {
          const selected = selectedPlanId === p.id
          const price = Number(p.priceMonthly) * (billingCycle === 'yearly' ? 12 : 1)
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedPlanId(p.id)}
              className={`text-left rounded-2xl p-5 border-2 transition cursor-pointer bg-white space-y-3 ${
                selected ? 'border-[#0B1F3A] shadow-md' : 'border-[#E5E7EB] hover:border-[#CBD5E1]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-headline font-bold text-lg text-[#0B1F3A]">{p.name}</span>
                {sub?.planId === p.id && (
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-[#475569]">Current</span>
                )}
              </div>
              <div className="text-2xl font-bold text-[#0B1F3A]">
                {p.currency} {price.toLocaleString()}
                <span className="text-xs font-normal text-[#64748B]"> / {billingCycle === 'yearly' ? 'year' : 'month'}</span>
              </div>
              <div className="text-xs text-[#475569]">
                Up to <b>{p.maxRooms}</b> rooms &middot; <b>{p.maxStaff}</b> staff
              </div>
              {p.features?.length > 0 && (
                <ul className="space-y-1 pt-2 border-t border-[#F1F5F9]">
                  {p.features.map((f) => (
                    <li key={f} className="text-xs text-[#475569] flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> {f}
                    </li>
                  ))}
                </ul>
              )}
            </button>
          )
        })}
      </div>

      {/* Checkout Buttons (shown when expired, trialing, or switching to a different plan) */}
      {(sub?.isExpired || sub?.status !== 'active' || selectedPlanId !== sub?.planId) && (
        <div className="bg-white rounded-2xl border border-[#E5E7EB] p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0B1F3A]">
            <Sparkles className="w-4 h-4 text-[#C9A227]" />
            {sub?.status === 'active' && !sub?.isExpired ? 'Upgrade / Switch Plan' : 'Pay & Activate Subscription'}
          </div>
          {gateways.length === 0 ? (
            <p className="text-xs text-[#64748B]">
              No online payment gateway is enabled yet. Ask the Platform Super Admin to enable Paystack or Flutterwave in Platform Payment Gateways, or record a manual payment.
            </p>
          ) : (
            <div className="flex flex-wrap gap-3">
              {gateways.map((g) => (
                <button
                  key={g.provider}
                  type="button"
                  disabled={Boolean(paying)}
                  onClick={() => handlePay(g.provider)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B1F3A] text-white text-sm font-semibold hover:bg-[#132f57] disabled:opacity-60 cursor-pointer"
                >
                  <CreditCard className="w-4 h-4" />
                  {paying === g.provider ? 'Redirecting...' : `Pay with ${g.label}`}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
