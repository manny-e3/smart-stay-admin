import React, { useState, useEffect, useMemo } from 'react'
import { X, Loader2, Search, Crown, AlertCircle, Minus, Plus, Check, Mail, Phone, History } from 'lucide-react'
import staysService from '../services/staysService'
import roomsService from '../services/roomsService'
import guestsService from '../services/guestsService'
import ratesService from '../services/ratesService'
import frontDeskService from '../services/frontDeskService'
import { formatMoney } from '../utils/money'

const inputCls =
  'w-full h-11 px-3.5 rounded-xl border border-[#E2E8F0] bg-white text-[15px] text-[#0F172A] placeholder:text-[#94A3B8] outline-none transition focus:border-[#0B1F3A] focus:ring-4 focus:ring-[#0B1F3A]/[0.07]'

const isoDay = (offset = 0) => {
  const d = new Date(Date.now() + offset * 86400000)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const nightsBetween = (a, b) => Math.round((new Date(`${b}T00:00:00`) - new Date(`${a}T00:00:00`)) / 86400000)
// Standard hotel times: check-in from 2 pm, check-out by 11 am (local time)
const arrivalIso = (day) => new Date(`${day}T14:00:00`).toISOString()
const departureIso = (day) => new Date(`${day}T11:00:00`).toISOString()

export default function ReservationModal({ isOpen, onClose, onConfirm, initialGuest = null }) {
  // Guest
  const [guest, setGuest] = useState(null) // selected existing guest
  const [history, setHistory] = useState(null)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [vip, setVip] = useState(false)

  // Stay
  const [arrival, setArrival] = useState(isoDay(0))
  const [departure, setDeparture] = useState(isoDay(1))
  const [adults, setAdults] = useState(1)
  const [children, setChildren] = useState(0)
  const [roomType, setRoomType] = useState('')
  const [roomId, setRoomId] = useState('')
  const [notes, setNotes] = useState('')
  const [checkInNow, setCheckInNow] = useState(false)

  // Reference data
  const [types, setTypes] = useState([]) // [{ name, basePrice }]
  const [prices, setPrices] = useState({}) // roomId -> nightly price
  const [currency, setCurrency] = useState('NGN')
  const [freeRooms, setFreeRooms] = useState(null) // rooms free for the chosen dates
  const [loadingRooms, setLoadingRooms] = useState(false)

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  const nights = nightsBetween(arrival, departure)
  const datesValid = nights > 0
  const isToday = arrival === isoDay(0)

  // Reset every time it opens
  useEffect(() => {
    if (!isOpen) return
    setGuest(null)
    setHistory(null)
    setQuery('')
    setResults([])
    setFirstName('')
    setLastName('')
    setEmail('')
    setPhone('')
    setVip(false)
    setArrival(isoDay(0))
    setDeparture(isoDay(1))
    setAdults(1)
    setChildren(0)
    setRoomType('')
    setRoomId('')
    setNotes('')
    setCheckInNow(false)
    setError(null)
    if (initialGuest) pickGuest(initialGuest)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialGuest])

  // Room types and nightly prices
  useEffect(() => {
    if (!isOpen) return
    ratesService
      .list()
      .then((list) => {
        if (Array.isArray(list)) {
          setTypes(list.map((t) => ({ name: t.name, basePrice: t.basePrice })))
          if (list[0]?.currency) setCurrency(list[0].currency)
        }
      })
      .catch(() => {})
    roomsService
      .getRoomBoard()
      .then((board) => {
        if (board?.currency) setCurrency(board.currency)
        const map = {}
        const names = new Set()
        for (const f of board?.floors || [])
          for (const r of f.rooms || []) {
            map[r.id] = r.basePrice ?? r.price
            if (r.roomType?.name) names.add(r.roomType.name)
          }
        setPrices(map)
        setTypes((prev) => (prev.length ? prev : [...names].sort().map((name) => ({ name }))))
      })
      .catch(() => {})
  }, [isOpen])

  // Rooms free for the whole stay
  useEffect(() => {
    if (!isOpen || !datesValid) {
      setFreeRooms(null)
      return undefined
    }
    let cancelled = false
    setLoadingRooms(true)
    const t = setTimeout(() => {
      frontDeskService
        .checkRoomAvailability({ from: checkInNow ? new Date().toISOString() : arrivalIso(arrival), to: departureIso(departure) })
        .then((res) => !cancelled && setFreeRooms(res?.rooms || []))
        .catch(() => !cancelled && setFreeRooms([]))
        .finally(() => !cancelled && setLoadingRooms(false))
    }, 200)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [isOpen, arrival, departure, datesValid, checkInNow])

  // Drop a chosen room that's no longer free or no longer matches the type
  useEffect(() => {
    if (!roomId || !freeRooms) return
    const r = freeRooms.find((x) => String(x.id) === String(roomId))
    if (!r || (roomType && r.roomType !== roomType)) setRoomId('')
  }, [freeRooms, roomType, roomId])

  useEffect(() => {
    if (!isToday) setCheckInNow(false)
  }, [isToday])

  // Returning guest search
  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) {
      setResults([])
      return undefined
    }
    const t = setTimeout(async () => {
      try {
        setSearching(true)
        const res = await guestsService.searchGuests({ q, limit: 6 })
        setResults(res?.items || [])
      } catch {
        setResults([])
      } finally {
        setSearching(false)
      }
    }, 250)
    return () => clearTimeout(t)
  }, [query])

  useEffect(() => {
    if (!isOpen) return undefined
    const onKey = (e) => e.key === 'Escape' && !submitting && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isOpen, submitting, onClose])

  const roomsForType = useMemo(
    () =>
      (freeRooms || [])
        .filter((r) => !roomType || r.roomType === roomType)
        .sort((a, b) => String(a.number).localeCompare(String(b.number), undefined, { numeric: true })),
    [freeRooms, roomType]
  )

  if (!isOpen) return null

  async function pickGuest(g) {
    setGuest(g)
    setFirstName(g.firstName || '')
    setLastName(g.lastName || '')
    setEmail(g.email || '')
    setPhone(g.phone || '')
    setVip(Boolean(g.vip))
    setQuery('')
    setResults([])
    setHistory(null)
    try {
      const full = await guestsService.getGuest(g.id)
      setHistory(full?.stays || [])
    } catch {
      setHistory([])
    }
  }

  const clearGuest = () => {
    setGuest(null)
    setHistory(null)
    setFirstName('')
    setLastName('')
    setEmail('')
    setPhone('')
    setVip(false)
  }

  const nightly = roomId ? prices[roomId] : types.find((t) => t.name === roomType)?.basePrice
  const total = nightly != null && datesValid ? Number(nightly) * nights : null

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    if (!guest && (!firstName.trim() || !lastName.trim())) return setError('Enter the guest’s first and last name.')
    if (!datesValid) return setError('Check-out must be after check-in.')
    if (checkInNow && !roomId) return setError('Choose a room to check the guest in now.')

    const payload = {
      guest: guest
        ? { id: guest.id }
        : {
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            email: email.trim() || undefined,
            phone: phone.trim() || undefined,
            vip,
          },
      roomId: roomId ? Number(roomId) : undefined,
      roomType: roomType || undefined,
      arrival: checkInNow ? undefined : arrivalIso(arrival),
      departure: departureIso(departure),
      adults,
      children,
      notes: notes.trim() || undefined,
      checkInNow,
    }

    try {
      setSubmitting(true)
      const created = await staysService.createStay(payload)
      onConfirm?.(created)
      onClose()
    } catch (err) {
      setError(err.message || 'Could not create the reservation.')
    } finally {
      setSubmitting(false)
    }
  }

  const pastRooms = history ? [...new Set(history.map((s) => s.room?.number).filter(Boolean))] : []

  return (
    <div
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-4 bg-[#0B1F3A]/50 backdrop-blur-[2px] overflow-y-auto"
      onMouseDown={() => !submitting && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reservation-title"
        onMouseDown={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl w-full max-w-xl my-8 shadow-[0_24px_60px_-12px_rgba(11,31,58,0.35)] flex flex-col max-h-[calc(100vh-4rem)]"
      >
        <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4">
          <div>
            <h2 id="reservation-title" className="font-headline font-bold text-xl text-[#0B1F3A]">
              New reservation
            </h2>
            <p className="text-sm text-[#64748B] mt-0.5">Book a room for a new or returning guest.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close"
            className="w-9 h-9 rounded-lg text-[#64748B] hover:bg-[#F1F5F9] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col min-h-0 flex-1">
          <div className="px-6 pb-6 space-y-7 overflow-y-auto">
            {error && (
              <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                {error}
              </div>
            )}

            {/* Guest */}
            <Section title="Guest">
              {guest ? (
                <div className="flex items-start gap-3 p-3.5 rounded-xl border border-[#E2E8F0]">
                  <span className="w-10 h-10 rounded-full bg-[#0B1F3A] text-white text-sm font-bold flex items-center justify-center shrink-0">
                    {((guest.firstName?.[0] || '') + (guest.lastName?.[0] || '')).toUpperCase() || 'G'}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-[#0F172A] truncate">
                        {guest.firstName} {guest.lastName}
                      </span>
                      {guest.vip && <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" aria-label="VIP" />}
                    </div>
                    <div className="text-xs text-[#64748B] mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5">
                      {guest.email && (
                        <span className="inline-flex items-center gap-1">
                          <Mail className="w-3 h-3" />
                          {guest.email}
                        </span>
                      )}
                      {guest.phone && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="w-3 h-3" />
                          {guest.phone}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#94A3B8] mt-1.5 flex items-center gap-1">
                      <History className="w-3 h-3" />
                      {history == null
                        ? 'Loading past stays…'
                        : history.length
                          ? `${history.length} past stay${history.length === 1 ? '' : 's'}${pastRooms.length ? ` · stayed in ${pastRooms.slice(0, 4).join(', ')}` : ''}`
                          : 'First stay'}
                    </p>
                    {guest.notes && <p className="text-xs text-amber-800 bg-amber-50 rounded-md px-2 py-1 mt-2">{guest.notes}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={clearGuest}
                    className="text-sm font-semibold text-[#0B1F3A] hover:text-[#B58F1F] cursor-pointer shrink-0"
                  >
                    Change
                  </button>
                </div>
              ) : (
                <>
                  <div className="relative">
                    <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
                    <input
                      type="search"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Find a returning guest by name, email or phone"
                      className={`${inputCls} pl-10 bg-[#F8FAFC] focus:bg-white`}
                      autoFocus
                    />
                    {searching && <Loader2 className="w-4 h-4 animate-spin absolute right-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8]" />}
                    {query.trim().length >= 2 && !searching && (
                      <div className="absolute left-0 right-0 top-full mt-1.5 z-20 bg-white rounded-xl border border-[#E2E8F0] shadow-[0_12px_30px_-8px_rgba(11,31,58,0.25)] py-1 max-h-60 overflow-y-auto">
                        {results.length ? (
                          results.map((g) => (
                            <button
                              key={g.id}
                              type="button"
                              onClick={() => pickGuest(g)}
                              className="w-full px-3.5 py-2.5 text-left hover:bg-[#F8FAFC] flex items-center gap-3 cursor-pointer"
                            >
                              <span className="w-8 h-8 rounded-full bg-[#0B1F3A]/[0.06] text-[#0B1F3A] text-xs font-bold flex items-center justify-center shrink-0">
                                {((g.firstName?.[0] || '') + (g.lastName?.[0] || '')).toUpperCase()}
                              </span>
                              <span className="min-w-0">
                                <span className="flex items-center gap-1.5 text-sm font-semibold text-[#0F172A]">
                                  {g.firstName} {g.lastName}
                                  {g.vip && <Crown className="w-3.5 h-3.5 text-amber-500" />}
                                </span>
                                <span className="block text-xs text-[#94A3B8] truncate">{g.email || g.phone || 'No contact details'}</span>
                              </span>
                            </button>
                          ))
                        ) : (
                          <p className="px-3.5 py-3 text-sm text-[#64748B]">No guests found. Fill in the details below for a new guest.</p>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-3 text-xs text-[#94A3B8]">
                    <div className="flex-1 h-px bg-[#E2E8F0]" /> or add a new guest <div className="flex-1 h-px bg-[#E2E8F0]" />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <Field label="First name" htmlFor="res-first">
                      <input id="res-first" value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="off" className={inputCls} />
                    </Field>
                    <Field label="Last name" htmlFor="res-last">
                      <input id="res-last" value={lastName} onChange={(e) => setLastName(e.target.value)} autoComplete="off" className={inputCls} />
                    </Field>
                    <Field label="Email" htmlFor="res-email" optional>
                      <input
                        id="res-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="guest@example.com"
                        autoComplete="off"
                        className={inputCls}
                      />
                    </Field>
                    <Field label="Phone" htmlFor="res-phone" optional>
                      <input
                        id="res-phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+234 800 000 0000"
                        autoComplete="off"
                        className={inputCls}
                      />
                    </Field>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-xs text-[#94A3B8]">With an email, the guest gets their app sign-in details automatically.</p>
                    <button
                      type="button"
                      onClick={() => setVip((v) => !v)}
                      aria-pressed={vip}
                      className={`h-8 px-3 rounded-full text-xs font-semibold flex items-center gap-1.5 ring-1 ring-inset shrink-0 cursor-pointer ${
                        vip ? 'bg-amber-50 text-amber-800 ring-amber-300' : 'text-[#64748B] ring-[#E2E8F0] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      {vip ? <Check className="w-3.5 h-3.5" /> : <Crown className="w-3.5 h-3.5" />}
                      VIP
                    </button>
                  </div>
                </>
              )}
            </Section>

            {/* Dates & guests */}
            <Section title="Stay">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Check-in" htmlFor="res-in">
                  <input
                    id="res-in"
                    type="date"
                    value={arrival}
                    min={isoDay(0)}
                    disabled={checkInNow}
                    onChange={(e) => {
                      const v = e.target.value
                      setArrival(v)
                      if (v && nightsBetween(v, departure) < 1) {
                        const next = new Date(`${v}T00:00:00`)
                        next.setDate(next.getDate() + 1)
                        setDeparture(`${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`)
                      }
                    }}
                    className={`${inputCls} disabled:bg-[#F8FAFC] disabled:text-[#94A3B8]`}
                  />
                </Field>
                <Field label="Check-out" htmlFor="res-out" hint={datesValid ? `${nights} night${nights === 1 ? '' : 's'}` : null}>
                  <input id="res-out" type="date" value={departure} min={arrival} onChange={(e) => setDeparture(e.target.value)} className={inputCls} />
                </Field>
                <Stepper label="Adults" value={adults} min={1} max={20} onChange={setAdults} />
                <Stepper label="Children" value={children} min={0} max={20} onChange={setChildren} />
              </div>
            </Section>

            {/* Room */}
            <Section
              title="Room"
              aside={
                datesValid && freeRooms ? (
                  <span className="text-xs text-[#94A3B8]">
                    {roomsForType.length} free {roomType ? roomType : ''} room{roomsForType.length === 1 ? '' : 's'} for these dates
                  </span>
                ) : null
              }
            >
              {types.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {[{ name: '' }, ...types].map((t) => {
                    const active = roomType === t.name
                    return (
                      <button
                        key={t.name || 'any'}
                        type="button"
                        onClick={() => setRoomType(t.name)}
                        className={`h-8 px-3 rounded-full text-[13px] font-semibold ring-1 ring-inset cursor-pointer transition ${
                          active ? 'bg-[#0B1F3A] text-white ring-[#0B1F3A]' : 'text-[#475569] ring-[#E2E8F0] hover:bg-[#F8FAFC]'
                        }`}
                      >
                        {t.name || 'Any type'}
                      </button>
                    )
                  })}
                </div>
              )}

              {!datesValid ? (
                <p className="text-sm text-[#64748B]">Choose dates to see free rooms.</p>
              ) : loadingRooms && !freeRooms ? (
                <p className="text-sm text-[#64748B] flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" /> Finding free rooms…
                </p>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  <RoomOption active={!roomId} onClick={() => setRoomId('')} title="Assign later" sub={roomType || 'Any room'} />
                  {roomsForType.map((r) => (
                    <RoomOption
                      key={r.id}
                      active={String(roomId) === String(r.id)}
                      onClick={() => setRoomId(String(r.id))}
                      title={`Room ${r.number}`}
                      sub={prices[r.id] != null ? formatMoney(prices[r.id], currency) : r.roomType || ''}
                    />
                  ))}
                </div>
              )}
              {datesValid && freeRooms && !roomsForType.length && (
                <p className="text-sm text-amber-700">No {roomType || ''} rooms are free for every night of this stay.</p>
              )}
            </Section>

            {/* Notes */}
            <Field label="Notes" htmlFor="res-notes" optional>
              <textarea
                id="res-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={1000}
                placeholder="Allergies, late arrival, special requests…"
                className={`${inputCls} h-auto py-2.5 resize-none`}
              />
            </Field>

            {isToday && (
              <label className="flex items-center justify-between gap-4 p-4 rounded-xl border border-[#E2E8F0] cursor-pointer">
                <span>
                  <span className="block text-sm font-semibold text-[#0F172A]">Check in now</span>
                  <span className="block text-xs text-[#64748B] mt-0.5">The guest is here. Check them in and send their digital key straight away.</span>
                </span>
                <Switch checked={checkInNow} onChange={setCheckInNow} />
              </label>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-[#F1F5F9]">
            <div className="text-sm min-w-0">
              {datesValid && (
                <>
                  <span className="text-[#64748B]">
                    {nights} night{nights === 1 ? '' : 's'}
                  </span>
                  {total != null && (
                    <span className="ml-2 font-bold text-[#0B1F3A]">
                      {formatMoney(total, currency)}
                      {!roomId && <span className="font-normal text-[#94A3B8] text-xs"> est.</span>}
                    </span>
                  )}
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="h-10 px-4 rounded-xl text-sm font-semibold text-[#475569] hover:bg-[#F1F5F9] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="h-10 min-w-[150px] px-5 rounded-xl bg-[#0B1F3A] hover:bg-[#16335C] text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {checkInNow ? 'Book and check in' : 'Book room'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}

function Section({ title, aside, children }) {
  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-bold text-[#0B1F3A]">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  )
}

function Field({ label, htmlFor, hint, optional, children }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block text-sm font-semibold text-[#334155] mb-1.5">
        {label}
        {optional && <span className="font-normal text-[#94A3B8]"> (optional)</span>}
      </label>
      {children}
      {hint && <p className="mt-1.5 text-xs text-[#94A3B8]">{hint}</p>}
    </div>
  )
}

function Stepper({ label, value, min, max, onChange }) {
  return (
    <div>
      <span className="block text-sm font-semibold text-[#334155] mb-1.5">{label}</span>
      <div className="h-11 flex items-center justify-between rounded-xl border border-[#E2E8F0] px-1.5">
        <button
          type="button"
          onClick={() => onChange(Math.max(min, value - 1))}
          disabled={value <= min}
          aria-label={`Fewer ${label.toLowerCase()}`}
          className="w-8 h-8 rounded-lg text-[#0B1F3A] hover:bg-[#F1F5F9] disabled:opacity-30 flex items-center justify-center cursor-pointer"
        >
          <Minus className="w-4 h-4" />
        </button>
        <span className="text-[15px] font-semibold text-[#0F172A] tabular-nums" aria-live="polite">
          {value}
        </span>
        <button
          type="button"
          onClick={() => onChange(Math.min(max, value + 1))}
          disabled={value >= max}
          aria-label={`More ${label.toLowerCase()}`}
          className="w-8 h-8 rounded-lg text-[#0B1F3A] hover:bg-[#F1F5F9] disabled:opacity-30 flex items-center justify-center cursor-pointer"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>
    </div>
  )
}

function RoomOption({ active, onClick, title, sub }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`h-14 px-2.5 rounded-xl text-left ring-1 ring-inset transition cursor-pointer ${
        active ? 'bg-[#0B1F3A] text-white ring-[#0B1F3A]' : 'bg-white text-[#0F172A] ring-[#E2E8F0] hover:ring-[#94A3B8]'
      }`}
    >
      <span className="block text-sm font-semibold truncate">{title}</span>
      <span className={`block text-xs truncate ${active ? 'text-white/70' : 'text-[#94A3B8]'}`}>{sub}</span>
    </button>
  )
}

function Switch({ checked, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
        checked ? 'bg-emerald-600' : 'bg-slate-300'
      }`}
    >
      <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : 'translate-x-0.5'}`} />
    </button>
  )
}
