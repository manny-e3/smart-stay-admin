import React, { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Building2, Plus, Search, ShieldCheck, BedDouble, Users, CheckCircle2, Ban, X, Loader2, ExternalLink, Eye, EyeOff } from 'lucide-react'
import platformService from '../services/platformService'
import { setInspectedHotelId } from '../services/apiClient'

export default function PlatformView() {
  const navigate = useNavigate()
  const [overview, setOverview] = useState(null)
  const [hotels, setHotels] = useState([])
  const [loading, setLoading] = useState(true)
  const [q, setQ] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')

  const [form, setForm] = useState({
    name: '',
    code: '',
    plan: 'standard',
    contactEmail: '',
    adminName: '',
    adminEmail: '',
    adminPassword: '',
  })

  const notify = (msg) => {
    setToast(msg)
    setTimeout(() => setToast(''), 3500)
  }

  const load = useCallback(async () => {
    try {
      setLoading(true)
      const [ov, list] = await Promise.all([
        platformService.getOverview(),
        platformService.listHotels({ q: q || undefined, status: statusFilter || undefined, limit: 100 }),
      ])
      setOverview(ov)
      const items = list?.items ?? list?.data
      setHotels(Array.isArray(items) ? items : [])
    } catch (err) {
      setError(err.message || 'Failed to load hotels')
    } finally {
      setLoading(false)
    }
  }, [q, statusFilter])

  useEffect(() => {
    load()
  }, [load])

  const handleOnboard = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await platformService.onboardHotel({
        name: form.name.trim(),
        code: form.code.trim() || undefined,
        plan: form.plan,
        contactEmail: form.contactEmail.trim() || undefined,
        admin: {
          name: form.adminName.trim(),
          email: form.adminEmail.trim(),
          password: form.adminPassword,
        },
      })
      setModalOpen(false)
      setForm({ name: '', code: '', plan: 'standard', contactEmail: '', adminName: '', adminEmail: '', adminPassword: '' })
      notify('Hotel onboarded with initial admin account')
      load()
    } catch (err) {
      setError(err.message || 'Could not onboard hotel')
    } finally {
      setSubmitting(false)
    }
  }

  const toggleStatus = async (hotel) => {
    const nextStatus = hotel.status === 'active' ? 'suspended' : 'active'
    try {
      await platformService.updateHotel(hotel.id, { status: nextStatus })
      notify(`${hotel.name} is now ${nextStatus}`)
      load()
    } catch (err) {
      notify(err.message || 'Could not update hotel status')
    }
  }

  const stats = [
    { label: 'Total Hotels', value: overview?.totalHotels ?? '—', icon: Building2, tone: 'text-[#0B1F3A] bg-slate-100' },
    { label: 'Active Hotels', value: overview?.activeHotels ?? '—', icon: CheckCircle2, tone: 'text-emerald-700 bg-emerald-50' },
    { label: 'Total Rooms', value: overview?.totalRooms ?? '—', icon: BedDouble, tone: 'text-sky-700 bg-sky-50' },
    { label: 'Active Stays', value: overview?.activeStays ?? '—', icon: ShieldCheck, tone: 'text-amber-700 bg-amber-50' },
    { label: 'Hotel Staff', value: overview?.totalHotelStaff ?? '—', icon: Users, tone: 'text-violet-700 bg-violet-50' },
  ]

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed top-5 right-5 z-50 px-4 py-3 rounded-xl bg-[#0B1F3A] text-white text-xs font-semibold shadow-xl">
          {toast}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-headline font-bold text-2xl text-[#0B1F3A]">Platform Hotels</h1>
          <p className="text-sm text-[#64748B]">Onboard properties, manage plans, and control hotel access.</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setError('')
            setModalOpen(true)
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B1F3A] text-white text-sm font-semibold hover:bg-[#132f57] cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Onboard Hotel
        </button>
      </div>

      {error && !modalOpen && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">{error}</div>
      )}

      {/* Overview Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {stats.map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className="bg-white rounded-2xl border border-[#E5E7EB] p-4 flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${tone}`}>
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-[#64748B] font-medium">{label}</div>
              <div className="text-xl font-bold text-[#0B1F3A]">{value}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by hotel name, slug, or code..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E5E7EB] bg-white text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-[#E5E7EB] bg-white text-sm text-[#0B1F3A]"
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      {/* Hotels Table */}
      <div className="bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#64748B] flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading hotels...
          </div>
        ) : hotels.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#64748B]">No hotels match your filter.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F8FAFC] border-b border-[#E5E7EB] text-xs uppercase text-[#64748B]">
                <tr>
                  <th className="px-4 py-3">Hotel</th>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Rooms</th>
                  <th className="px-4 py-3">Staff</th>
                  <th className="px-4 py-3">Active Stays</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {hotels.map((h) => (
                  <tr key={h.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#0B1F3A]">{h.name}</div>
                      <div className="text-xs text-[#64748B]">{h.slug}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{h.code}</td>
                    <td className="px-4 py-3 capitalize">{h.plan}</td>
                    <td className="px-4 py-3">{h.roomCount ?? 0}</td>
                    <td className="px-4 py-3">{h.staffCount ?? 0}</td>
                    <td className="px-4 py-3">{h.activeStayCount ?? 0}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                          h.status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {h.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setInspectedHotelId(h.id)
                          navigate('/rooms')
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#0B1F3A] text-white hover:bg-[#132f57] cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> Open
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleStatus(h)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                          h.status === 'active'
                            ? 'bg-red-50 text-red-700 hover:bg-red-100'
                            : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        }`}
                      >
                        {h.status === 'active' ? <Ban className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                        {h.status === 'active' ? 'Suspend' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Onboard Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-headline font-bold text-lg text-[#0B1F3A]">Onboard New Hotel</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-[#64748B] hover:text-[#0B1F3A] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            {error && <div className="p-3 rounded-xl bg-red-50 text-red-700 text-xs font-medium">{error}</div>}
            <form onSubmit={handleOnboard} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block text-xs font-semibold text-[#475569]">
                  Hotel Name
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-sm font-normal"
                    placeholder="Grand Marina Hotel"
                  />
                </label>
                <label className="block text-xs font-semibold text-[#475569]">
                  Hotel Code (optional)
                  <input
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-sm font-mono font-normal"
                    placeholder="MARINA"
                  />
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block text-xs font-semibold text-[#475569]">
                  Plan
                  <select
                    value={form.plan}
                    onChange={(e) => setForm({ ...form, plan: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-sm font-normal bg-white"
                  >
                    <option value="standard">Standard</option>
                    <option value="pro">Pro</option>
                    <option value="enterprise">Enterprise</option>
                  </select>
                </label>
                <label className="block text-xs font-semibold text-[#475569]">
                  Contact Email
                  <input
                    type="email"
                    value={form.contactEmail}
                    onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-sm font-normal"
                    placeholder="hello@marina.com"
                  />
                </label>
              </div>
              <div className="pt-2 border-t border-[#F1F5F9]">
                <p className="text-xs font-bold uppercase text-[#64748B] mb-2">Initial Hotel Admin</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block text-xs font-semibold text-[#475569]">
                    Admin Name
                    <input
                      required
                      value={form.adminName}
                      onChange={(e) => setForm({ ...form, adminName: e.target.value })}
                      className="mt-1 w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-sm font-normal"
                      placeholder="Ada Lovelace"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#475569]">
                    Admin Email
                    <input
                      required
                      type="email"
                      value={form.adminEmail}
                      onChange={(e) => setForm({ ...form, adminEmail: e.target.value })}
                      className="mt-1 w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-sm font-normal"
                      placeholder="admin@marina.com"
                    />
                  </label>
                </div>
                <label className="block text-xs font-semibold text-[#475569] mt-3">
                  Temporary Password (min 6 chars)
                  <div className="relative mt-1">
                    <input
                      required
                      type={showPassword ? 'text' : 'password'}
                      minLength={6}
                      value={form.adminPassword}
                      onChange={(e) => setForm({ ...form, adminPassword: e.target.value })}
                      className="w-full pl-3 pr-10 py-2 rounded-xl border border-[#E5E7EB] text-sm font-normal"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0B1F3A] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#E5E7EB] text-sm font-semibold text-[#475569] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-[#0B1F3A] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Onboarding...' : 'Create Hotel'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
