import React, { useState, useEffect, useCallback } from 'react'
import { CreditCard, Plus, Edit3, CheckCircle2, Loader2, X, Wallet, Receipt, Users } from 'lucide-react'
import platformService from '../services/platformService'

export function PlatformPlansView() {
  const [plans, setPlans] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState({
    code: '',
    name: '',
    description: '',
    priceMonthly: 50000,
    currency: 'NGN',
    maxRooms: 50,
    maxStaff: 25,
    featuresText: '',
    isActive: true,
  })

  const load = useCallback(async () => {
    try {
      setLoading(true)
      setLoadError('')
      const res = await platformService.listPlans()
      setPlans(Array.isArray(res) ? res : [])
    } catch (err) {
      setLoadError(err.message || 'Could not load subscription plans')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const openCreate = () => {
    setEditing(null)
    setError('')
    setForm({ code: '', name: '', description: '', priceMonthly: 50000, currency: 'NGN', maxRooms: 50, maxStaff: 25, featuresText: '', isActive: true })
    setModalOpen(true)
  }

  const openEdit = (p) => {
    setEditing(p)
    setError('')
    setForm({
      code: p.code,
      name: p.name,
      description: p.description || '',
      priceMonthly: p.priceMonthly,
      currency: p.currency,
      maxRooms: p.maxRooms,
      maxStaff: p.maxStaff,
      featuresText: (p.features || []).join('\n'),
      isActive: p.isActive,
    })
    setModalOpen(true)
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const features = form.featuresText.split('\n').map((s) => s.trim()).filter(Boolean)
      if (editing) {
        await platformService.updatePlan(editing.id, {
          name: form.name,
          description: form.description,
          priceMonthly: Number(form.priceMonthly),
          currency: form.currency,
          maxRooms: Number(form.maxRooms),
          maxStaff: Number(form.maxStaff),
          features,
          isActive: form.isActive,
        })
      } else {
        await platformService.createPlan({
          code: form.code,
          name: form.name,
          description: form.description,
          priceMonthly: Number(form.priceMonthly),
          currency: form.currency,
          maxRooms: Number(form.maxRooms),
          maxStaff: Number(form.maxStaff),
          features,
          isActive: form.isActive,
        })
      }
      setModalOpen(false)
      load()
    } catch (err) {
      setError(err.message || 'Could not save plan')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-headline font-bold text-2xl text-[#0B1F3A]">Subscription Plans</h1>
          <p className="text-sm text-[#64748B]">Create and manage SaaS pricing tiers, room/staff limits, and included features.</p>
        </div>
        <button type="button" onClick={openCreate} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B1F3A] text-white text-sm font-semibold cursor-pointer">
          <Plus className="w-4 h-4" /> New Plan
        </button>
      </div>

      {loadError && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm">
          {loadError}
        </div>
      )}

      {loading ? (
        <div className="p-8 text-center text-sm text-[#64748B] flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading plans...
        </div>
      ) : plans.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E5E7EB] p-10 text-center text-sm text-[#64748B]">
          No subscription plans found. Click <b>New Plan</b> or run the plans seeder.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {plans.map((p) => (
            <div key={p.id} className="bg-white rounded-2xl border border-[#E5E7EB] p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs uppercase px-2 py-0.5 rounded bg-slate-100 text-[#475569]">{p.code}</span>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${p.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                    {p.isActive ? 'Active' : 'Archived'}
                  </span>
                </div>
                <h3 className="font-headline font-bold text-lg text-[#0B1F3A]">{p.name}</h3>
                <div className="text-2xl font-bold text-[#0B1F3A]">
                  {p.currency} {Number(p.priceMonthly).toLocaleString()}
                  <span className="text-xs font-normal text-[#64748B]"> / month</span>
                </div>
                {p.description && <p className="text-xs text-[#64748B]">{p.description}</p>}
                <div className="text-xs text-[#475569] pt-1">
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
              </div>
              <button
                type="button"
                onClick={() => openEdit(p)}
                className="w-full py-2 rounded-xl border border-[#E5E7EB] text-xs font-semibold text-[#0B1F3A] hover:bg-[#F8FAFC] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" /> Edit Plan
              </button>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-headline font-bold text-lg text-[#0B1F3A]">{editing ? `Edit ${editing.name}` : 'Create Subscription Plan'}</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-[#64748B] cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            {error && <div className="p-3 rounded-xl bg-red-50 text-red-700 text-xs">{error}</div>}
            <form onSubmit={handleSave} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs font-semibold text-[#475569]">
                  Code
                  <input required disabled={Boolean(editing)} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-sm disabled:bg-slate-100" placeholder="growth" />
                </label>
                <label className="text-xs font-semibold text-[#475569]">
                  Plan Name
                  <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-sm" placeholder="Growth" />
                </label>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <label className="text-xs font-semibold text-[#475569]">
                  Monthly Price
                  <input required type="number" min="0" value={form.priceMonthly} onChange={(e) => setForm({ ...form, priceMonthly: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-sm" />
                </label>
                <label className="text-xs font-semibold text-[#475569]">
                  Max Rooms
                  <input required type="number" min="1" value={form.maxRooms} onChange={(e) => setForm({ ...form, maxRooms: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-sm" />
                </label>
                <label className="text-xs font-semibold text-[#475569]">
                  Max Staff
                  <input required type="number" min="1" value={form.maxStaff} onChange={(e) => setForm({ ...form, maxStaff: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-sm" />
                </label>
              </div>
              <label className="block text-xs font-semibold text-[#475569]">
                Description
                <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-sm" />
              </label>
              <label className="block text-xs font-semibold text-[#475569]">
                Features (one per line)
                <textarea rows={3} value={form.featuresText} onChange={(e) => setForm({ ...form, featuresText: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-sm" />
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold text-[#475569]">
                <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
                Active plan
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-[#E5E7EB] text-sm font-semibold cursor-pointer">Cancel</button>
                <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-[#0B1F3A] text-white text-sm font-semibold cursor-pointer">{saving ? 'Saving...' : 'Save Plan'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export function PlatformSubscribersView() {
  const [rows, setRows] = useState([])
  const [plans, setPlans] = useState([])
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState({ planId: '', status: 'active', billingCycle: 'monthly' })
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [subs, pl] = await Promise.all([platformService.listSubscribers(), platformService.listPlans()])
      setRows(Array.isArray(subs) ? subs : [])
      setPlans(Array.isArray(pl) ? pl : [])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const openEdit = (s) => {
    setEditing(s)
    setForm({
      planId: s.planId || plans[0]?.id || '',
      status: s.status || 'active',
      billingCycle: s.billingCycle || 'monthly',
    })
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      await platformService.updateSubscriber(editing.hotelId, {
        planId: Number(form.planId),
        status: form.status,
        billingCycle: form.billingCycle,
      })
      setEditing(null)
      load()
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-headline font-bold text-2xl text-[#0B1F3A]">Hotel Subscribers</h1>
        <p className="text-sm text-[#64748B]">Manage each hotel's active subscription plan, billing cycle, and status.</p>
      </div>

      <div className="bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#64748B] flex items-center justify-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Loading subscribers...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F8FAFC] border-b border-[#E5E7EB] text-xs uppercase text-[#64748B]">
                <tr>
                  <th className="px-4 py-3">Hotel</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Cycle</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Renewal</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {rows.map((s) => (
                  <tr key={s.hotelId} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#0B1F3A] flex items-center gap-2"><Users className="w-4 h-4 text-[#64748B]" /> {s.hotelName}</div>
                      <div className="text-xs font-mono text-[#64748B]">{s.hotelCode}</div>
                    </td>
                    <td className="px-4 py-3 font-semibold">{s.planName}</td>
                    <td className="px-4 py-3 capitalize">{s.billingCycle}</td>
                    <td className="px-4 py-3">{s.currency} {Number(s.amount).toLocaleString()}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${s.status === 'active' ? 'bg-emerald-50 text-emerald-700' : s.status === 'past_due' ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-700'}`}>
                        {s.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#64748B]">{s.currentPeriodEnd ? new Date(s.currentPeriodEnd).toLocaleDateString() : '—'}</td>
                    <td className="px-4 py-3 text-right">
                      <button type="button" onClick={() => openEdit(s)} className="px-3 py-1.5 rounded-lg border border-[#E5E7EB] text-xs font-semibold hover:bg-[#F8FAFC] cursor-pointer">
                        Manage Plan
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-headline font-bold text-lg text-[#0B1F3A]">Update {editing.hotelName}</h2>
              <button type="button" onClick={() => setEditing(null)} className="text-[#64748B] cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-3">
              <label className="block text-xs font-semibold text-[#475569]">
                Subscription Plan
                <select value={form.planId} onChange={(e) => setForm({ ...form, planId: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-sm bg-white">
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} ({p.currency} {Number(p.priceMonthly).toLocaleString()}/mo)</option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-semibold text-[#475569]">
                  Billing Cycle
                  <select value={form.billingCycle} onChange={(e) => setForm({ ...form, billingCycle: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-sm bg-white">
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </label>
                <label className="block text-xs font-semibold text-[#475569]">
                  Status
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-sm bg-white">
                    <option value="active">Active</option>
                    <option value="trialing">Trialing</option>
                    <option value="past_due">Past Due</option>
                    <option value="canceled">Canceled</option>
                  </select>
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-xl border border-[#E5E7EB] text-sm font-semibold cursor-pointer">Cancel</button>
                <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-[#0B1F3A] text-white text-sm font-semibold cursor-pointer">{saving ? 'Saving...' : 'Update'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export function PlatformTransactionsView() {
  const [rows, setRows] = useState([])
  const [hotels, setHotels] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({ hotelId: '', provider: 'manual', amount: '', currency: 'NGN', status: 'paid', notes: '' })

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [tx, h] = await Promise.all([platformService.listTransactions(), platformService.listHotels({ limit: 100 })])
      setRows(Array.isArray(tx) ? tx : [])
      const hList = Array.isArray(h?.items) ? h.items : Array.isArray(h?.data) ? h.data : []
      setHotels(hList)
      if (!form.hotelId && hList[0]) setForm((f) => ({ ...f, hotelId: String(hList[0].id) }))
    } finally {
      setLoading(false)
    }
  }, [form.hotelId])

  useEffect(() => {
    load()
  }, [load])

  const handleRecord = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      await platformService.createTransaction({
        hotelId: Number(form.hotelId),
        provider: form.provider,
        amount: Number(form.amount),
        currency: form.currency,
        status: form.status,
        notes: form.notes || undefined,
      })
      setModalOpen(false)
      setForm((f) => ({ ...f, amount: '', notes: '' }))
      load()
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-headline font-bold text-2xl text-[#0B1F3A]">Platform Transactions</h1>
          <p className="text-sm text-[#64748B]">Subscription payments and manual invoices collected from onboarded hotels.</p>
        </div>
        <button type="button" onClick={() => setModalOpen(true)} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B1F3A] text-white text-sm font-semibold cursor-pointer">
          <Plus className="w-4 h-4" /> Record Transaction
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#64748B] flex items-center justify-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Loading transactions...</div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#64748B]">No subscription transactions recorded yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F8FAFC] border-b border-[#E5E7EB] text-xs uppercase text-[#64748B]">
                <tr>
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3">Hotel</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Provider</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {rows.map((t) => (
                  <tr key={t.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3 font-mono text-xs text-[#0B1F3A] flex items-center gap-1.5"><Receipt className="w-3.5 h-3.5 text-[#64748B]" /> {t.reference}</td>
                    <td className="px-4 py-3 font-medium">{t.hotelName}</td>
                    <td className="px-4 py-3">{t.planName || '—'}</td>
                    <td className="px-4 py-3 capitalize">{t.provider}</td>
                    <td className="px-4 py-3 font-semibold">{t.currency} {Number(t.amount).toLocaleString()}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${t.status === 'paid' ? 'bg-emerald-50 text-emerald-700' : t.status === 'failed' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'}`}>
                        {t.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#64748B]">{t.createdAt ? new Date(t.createdAt).toLocaleString() : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-headline font-bold text-lg text-[#0B1F3A]">Record Subscription Payment</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-[#64748B] cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleRecord} className="space-y-3">
              <label className="block text-xs font-semibold text-[#475569]">
                Hotel
                <select value={form.hotelId} onChange={(e) => setForm({ ...form, hotelId: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-sm bg-white">
                  {hotels.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-semibold text-[#475569]">
                  Provider
                  <select value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-sm bg-white">
                    <option value="manual">Manual / Bank Transfer</option>
                    <option value="paystack">Paystack</option>
                    <option value="flutterwave">Flutterwave</option>
                  </select>
                </label>
                <label className="block text-xs font-semibold text-[#475569]">
                  Amount ({form.currency})
                  <input required type="number" min="1" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-sm" />
                </label>
              </div>
              <label className="block text-xs font-semibold text-[#475569]">
                Notes
                <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-sm" placeholder="Monthly subscription renewal" />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-[#E5E7EB] text-sm font-semibold cursor-pointer">Cancel</button>
                <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-[#0B1F3A] text-white text-sm font-semibold cursor-pointer">{saving ? 'Saving...' : 'Save Payment'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export function PlatformGatewaysView() {
  const [gateways, setGateways] = useState([])
  const [loading, setLoading] = useState(true)
  const [forms, setForms] = useState({})
  const [saving, setSaving] = useState('')
  const [msg, setMsg] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await platformService.listGateways()
      const list = Array.isArray(res) ? res : []
      setGateways(list)
      const init = {}
      list.forEach((g) => {
        init[g.provider] = { enabled: g.enabled, publicKey: g.publicKey || '', secretKey: '', webhookSecret: '' }
      })
      setForms(init)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const save = async (provider) => {
    setSaving(provider)
    setMsg('')
    try {
      await platformService.updateGateway(provider, forms[provider])
      setMsg(`${provider} settings saved`)
      load()
    } catch (err) {
      setMsg(err.message || 'Could not save gateway')
    } finally {
      setSaving('')
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-headline font-bold text-2xl text-[#0B1F3A]">Platform Payment Gateways</h1>
        <p className="text-sm text-[#64748B]">Configure Paystack and Flutterwave keys for collecting hotel subscription payments.</p>
      </div>
      {msg && <div className="p-3 rounded-xl bg-[#0B1F3A] text-white text-xs font-semibold">{msg}</div>}
      {loading ? (
        <div className="p-8 text-center text-sm text-[#64748B] flex items-center justify-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Loading gateways...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {gateways.map((g) => {
            const f = forms[g.provider] || { enabled: false, publicKey: '', secretKey: '', webhookSecret: '' }
            return (
              <div key={g.provider} className="bg-white rounded-2xl border border-[#E5E7EB] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center text-[#0B1F3A]">
                      {g.provider === 'paystack' ? <CreditCard className="w-5 h-5" /> : <Wallet className="w-5 h-5" />}
                    </div>
                    <div>
                      <h3 className="font-headline font-bold text-base text-[#0B1F3A]">{g.label}</h3>
                      <p className="text-xs text-[#64748B]">{g.enabled ? 'Enabled for hotel billing' : 'Disabled'}</p>
                    </div>
                  </div>
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#0B1F3A] cursor-pointer">
                    <input type="checkbox" checked={f.enabled} onChange={(e) => setForms({ ...forms, [g.provider]: { ...f, enabled: e.target.checked } })} />
                    Enabled
                  </label>
                </div>

                <label className="block text-xs font-semibold text-[#475569]">
                  Public Key
                  <input
                    value={f.publicKey}
                    onChange={(e) => setForms({ ...forms, [g.provider]: { ...f, publicKey: e.target.value } })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-sm font-mono"
                    placeholder="pk_live_..."
                  />
                </label>
                <label className="block text-xs font-semibold text-[#475569]">
                  Secret Key {g.secretKeySet && <span className="text-[#64748B] font-normal">({g.secretKeyHint})</span>}
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={f.secretKey}
                    onChange={(e) => setForms({ ...forms, [g.provider]: { ...f, secretKey: e.target.value } })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-sm font-mono"
                    placeholder={g.secretKeySet ? 'Leave blank to keep existing' : 'sk_live_...'}
                  />
                </label>
                <label className="block text-xs font-semibold text-[#475569]">
                  Webhook Secret {g.webhookSecretSet && <span className="text-[#64748B] font-normal">({g.webhookSecretHint})</span>}
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={f.webhookSecret}
                    onChange={(e) => setForms({ ...forms, [g.provider]: { ...f, webhookSecret: e.target.value } })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-sm font-mono"
                    placeholder={g.webhookSecretSet ? 'Leave blank to keep existing' : 'Optional webhook secret'}
                  />
                </label>
                <button
                  type="button"
                  disabled={saving === g.provider}
                  onClick={() => save(g.provider)}
                  className="w-full py-2.5 rounded-xl bg-[#0B1F3A] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {saving === g.provider ? 'Saving...' : `Save ${g.label}`}
                </button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
