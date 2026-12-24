import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import {
  QrCode,
  CalendarSearch,
  RefreshCw,
  Plus,
  Search,
  Loader2,
  MoreHorizontal,
  LogIn,
  LogOut,
  BedDouble,
  Users,
  ArrowRightLeft,
  CalendarPlus,
  Pencil,
  KeyRound,
  Key,
  UserX,
  Ban,
  Crown,
  Check,
  X,
  Inbox,
} from 'lucide-react'
import frontDeskService from '../services/frontDeskService'
import staysService from '../services/staysService'
import roomsService from '../services/roomsService'
import { onSocketEvent } from '../services/socket'
import GuestDossierModal from './GuestDossierModal'
import ReservationModal from './ReservationModal'
import { MoveRoomModal, ExtendStayModal, AccessCodeModal, EditReservationModal, AdminQrScannerModal } from './StayActionModals'

// Tabs with `search` load from the stays search (status: undefined = every booking); the others come from today's manifest
const TABS = [
  { id: 'all', label: 'All', search: true },
  { id: 'arrivals', label: 'Arriving today' },
  { id: 'departures', label: 'Leaving today' },
  { id: 'in_house', label: 'In house', search: true, status: 'checked_in' },
  { id: 'upcoming', label: 'Upcoming', search: true, status: 'reserved' },
  { id: 'past', label: 'Past', search: true, status: 'checked_out,cancelled,no_show' },
]

const STAY_STATUS = {
  reserved: { label: 'Reserved', cls: 'bg-sky-50 text-sky-700 ring-sky-600/15', dot: 'bg-sky-500' },
  checked_in: { label: 'In house', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15', dot: 'bg-emerald-500' },
  checked_out: { label: 'Checked out', cls: 'bg-slate-50 text-slate-600 ring-slate-500/15', dot: 'bg-slate-400' },
  cancelled: { label: 'Cancelled', cls: 'bg-red-50 text-red-700 ring-red-600/15', dot: 'bg-red-500' },
  no_show: { label: 'No-show', cls: 'bg-amber-50 text-amber-800 ring-amber-600/20', dot: 'bg-amber-500' },
}

const card = 'bg-white rounded-2xl border border-[#E5E7EB]'

const guestName = (s) => `${s.guest?.firstName || ''} ${s.guest?.lastName || ''}`.trim() || 'Guest'
const initials = (s) => ((s.guest?.firstName?.[0] || '') + (s.guest?.lastName?.[0] || '')).toUpperCase() || 'G'
const fmt = (d) => (d ? new Date(d).toLocaleDateString([], { month: 'short', day: 'numeric' }) : '—')
const fmtTime = (d) => (d ? new Date(d).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '')
const nights = (s) => Math.max(1, Math.round((new Date(s.departure) - new Date(s.arrival)) / 86400000))

export default function FrontDeskView() {
  const [tab, setTab] = useState('all')
  const [manifest, setManifest] = useState(null)
  const [stays, setStays] = useState([])
  const [rooms, setRooms] = useState([])
  const [loadingManifest, setLoadingManifest] = useState(true)
  const [loadingStays, setLoadingStays] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [toast, setToast] = useState(null)
  const [busyId, setBusyId] = useState(null)

  const [isReservationOpen, setIsReservationOpen] = useState(false)
  const [isAvailabilityOpen, setIsAvailabilityOpen] = useState(false)
  const [isQrOpen, setIsQrOpen] = useState(false)
  const [dossierGuest, setDossierGuest] = useState(null)
  const [moveStay, setMoveStay] = useState(null)
  const [extendStay, setExtendStay] = useState(null)
  const [editStay, setEditStay] = useState(null)
  const [accessCode, setAccessCode] = useState(null)
  const [confirmAction, setConfirmAction] = useState(null) // { kind: 'checkout' | 'cancel' | 'noshow', stay }

  const showToast = (msg) => {
    setToast(msg)
    setTimeout(() => setToast(null), 3500)
  }

  const activeTab = TABS.find((t) => t.id === tab)

  const loadManifest = useCallback(async () => {
    const [today, board] = await Promise.all([
      frontDeskService.getTodayManifest().catch(() => null),
      roomsService.getRoomBoard().catch(() => null),
    ])
    if (today) setManifest(today)
    if (board?.floors) setRooms(board.floors.flatMap((f) => f.rooms || []))
    setLoadingManifest(false)
  }, [])

  const loadStays = useCallback(async () => {
    if (!activeTab?.search) return
    try {
      setLoadingStays(true)
      const data = await staysService.searchStays({ status: activeTab.status || undefined, q: debounced || undefined, limit: 100 })
      setStays(data?.items || [])
    } catch (err) {
      showToast(err.message || 'Could not load stays')
    } finally {
      setLoadingStays(false)
    }
  }, [activeTab?.search, activeTab?.status, debounced])

  const reload = useCallback(async () => {
    setRefreshing(true)
    await Promise.all([loadManifest(), loadStays()])
    setRefreshing(false)
  }, [loadManifest, loadStays])

  useEffect(() => {
    loadManifest()
  }, [loadManifest])

  useEffect(() => {
    loadStays()
  }, [loadStays])

  // Live sync when guests book from mobile or staff update a stay
  useEffect(() => {
    const offStay = onSocketEvent('stay:updated', () => {
      loadManifest()
      loadStays()
    })
    const offBoard = onSocketEvent('board:refresh', () => {
      loadManifest()
    })
    return () => {
      offStay()
      offBoard()
    }
  }, [loadManifest, loadStays])

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300)
    return () => clearTimeout(t)
  }, [search])

  // Rows for the current tab
  const rows = useMemo(() => {
    if (tab === 'arrivals' || tab === 'departures') {
      let list
      if (tab === 'arrivals') list = manifest?.arrivals || []
      else {
        const overdue = (manifest?.overdueCheckOuts || []).map((s) => ({ ...s, overdue: true }))
        const ids = new Set(overdue.map((s) => s.id))
        list = [...overdue, ...(manifest?.departures || []).filter((s) => !ids.has(s.id))]
      }
      const q = debounced.toLowerCase()
      if (!q) return list
      return list.filter((s) =>
        [guestName(s), s.room?.number, s.reference, s.guest?.email, s.guest?.phone].some((v) => String(v || '').toLowerCase().includes(q))
      )
    }
    if (tab === 'all') {
      // Guests in house first, then upcoming reservations, then finished stays (each newest first, as the API returns them)
      const rank = { checked_in: 0, reserved: 1 }
      return [...stays].sort((a, b) => (rank[a.status] ?? 2) - (rank[b.status] ?? 2))
    }
    return stays
  }, [tab, manifest, stays, debounced])

  const loading = tab === 'arrivals' || tab === 'departures' ? loadingManifest : loadingStays

  const counts = manifest?.counts || {}
  const tabCount = {
    arrivals: counts.arrivals,
    departures: manifest
      ? new Set([...(manifest.departures || []), ...(manifest.overdueCheckOuts || [])].map((s) => s.id)).size
      : undefined,
  }

  /* ---------------------------------------------------------------- actions */

  const run = async (stay, fn, successMsg) => {
    try {
      setBusyId(stay.id)
      await fn()
      showToast(successMsg)
      await reload()
    } catch (err) {
      showToast(err.message || 'Something went wrong')
    } finally {
      setBusyId(null)
    }
  }

  const checkIn = (s) => run(s, () => staysService.checkIn(s.id), `${guestName(s)} checked in to Room ${s.room?.number || ''}`)

  const checkOut = (s) => setConfirmAction({ kind: 'checkout', stay: s })

  const cancel = (s) => setConfirmAction({ kind: 'cancel', stay: s })

  const noShow = (s) => setConfirmAction({ kind: 'noshow', stay: s })

  const executeConfirmAction = async () => {
    if (!confirmAction) return
    const { kind, stay: s } = confirmAction
    setConfirmAction(null)
    if (kind === 'checkout') {
      await run(s, () => staysService.checkOut(s.id), `${guestName(s)} checked out`)
    } else if (kind === 'cancel') {
      await run(s, () => staysService.cancelStay(s.id, { reason: 'Cancelled at front desk' }), 'Reservation cancelled')
    } else if (kind === 'noshow') {
      await run(s, () => staysService.markNoShow(s.id, { reason: 'Guest did not arrive' }), 'Marked as no-show')
    }
  }

  const issueKeys = (s) => run(s, () => staysService.issueKeys(s.id), `New digital keys sent for Room ${s.room?.number || ''}`)

  const showCode = async (s) => {
    try {
      const res = await staysService.generateAccessCode(s.id)
      setAccessCode({ ...res, stay: s })
    } catch (err) {
      showToast(err.message || 'Could not create a code')
    }
  }

  const menuFor = (s) => {
    const active = s.status === 'checked_in' || s.status === 'reserved'
    const items = []
    items.push({ icon: Users, label: 'View guest', onClick: () => setDossierGuest(s.guest) })
    if (active) {
      items.push({ icon: ArrowRightLeft, label: 'Move room', onClick: () => setMoveStay(s) })
      items.push({ icon: CalendarPlus, label: 'Change dates', onClick: () => setExtendStay(s) })
    }
    if (s.status === 'reserved') items.push({ icon: Pencil, label: 'Edit reservation', onClick: () => setEditStay(s) })
    if (active) items.push({ icon: KeyRound, label: 'Guest app code', onClick: () => showCode(s) })
    if (s.status === 'checked_in') items.push({ icon: Key, label: 'Re-send digital keys', onClick: () => issueKeys(s) })
    if (s.status === 'reserved') {
      items.push({ divider: true })
      items.push({ icon: UserX, label: 'Mark as no-show', onClick: () => noShow(s) })
      items.push({ icon: Ban, label: 'Cancel reservation', onClick: () => cancel(s), danger: true })
    }
    return items
  }

  /* ---------------------------------------------------------------- render */

  const today = manifest?.date ? new Date(manifest.date) : new Date()

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-xl bg-[#0B1F3A] text-white shadow-xl text-xs font-semibold max-w-sm">
          <Check className="w-4 h-4 text-[#FED255] shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-headline font-bold text-2xl text-[#0B1F3A]">Front desk</h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            {today.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={reload}
            disabled={refreshing}
            aria-label="Refresh"
            title="Refresh"
            className="h-10 w-10 rounded-xl border border-[#E5E7EB] bg-white text-[#64748B] hover:text-[#0B1F3A] flex items-center justify-center cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
          <SecondaryButton icon={QrCode} onClick={() => setIsQrOpen(true)}>
            Scan QR
          </SecondaryButton>
          <SecondaryButton icon={CalendarSearch} onClick={() => setIsAvailabilityOpen(true)}>
            Availability
          </SecondaryButton>
          <button
            type="button"
            onClick={() => setIsReservationOpen(true)}
            className="h-10 px-4 rounded-xl bg-[#0B1F3A] hover:bg-[#16335C] text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> New reservation
          </button>
        </div>
      </div>

      {/* Today at a glance */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          icon={LogIn}
          tone="sky"
          label="Arriving today"
          value={counts.arrivals}
          active={tab === 'arrivals'}
          onClick={() => setTab('arrivals')}
        />
        <StatCard
          icon={LogOut}
          tone="amber"
          label="Leaving today"
          value={counts.departures}
          note={counts.overdueCheckOuts ? `${counts.overdueCheckOuts} overdue` : null}
          active={tab === 'departures'}
          onClick={() => setTab('departures')}
        />
        <StatCard
          icon={Users}
          tone="emerald"
          label="In house"
          value={counts.inHouse}
          active={tab === 'in_house'}
          onClick={() => setTab('in_house')}
        />
        <StatCard
          icon={BedDouble}
          tone="slate"
          label="Free rooms"
          value={counts.vacantRooms}
          note={counts.totalRooms ? `of ${counts.totalRooms}` : null}
          onClick={() => setIsAvailabilityOpen(true)}
        />
      </div>

      {/* List */}
      <div className={card}>
        <div className="p-2 flex flex-col lg:flex-row lg:items-center gap-2 border-b border-[#F1F5F9]">
          <div className="flex items-center gap-1 overflow-x-auto">
            {TABS.map((t) => {
              const active = tab === t.id
              const n = tabCount[t.id]
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`h-9 px-3 rounded-lg text-[13px] font-semibold whitespace-nowrap flex items-center gap-2 cursor-pointer transition-colors ${
                    active ? 'bg-[#0B1F3A] text-white' : 'text-[#475569] hover:bg-[#F1F5F9]'
                  }`}
                >
                  {t.label}
                  {n != null && <span className={`text-xs tabular-nums ${active ? 'text-white/70' : 'text-[#94A3B8]'}`}>{n}</span>}
                </button>
              )
            })}
          </div>
          <div className="relative lg:ml-auto lg:w-72">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Guest, room or booking ref"
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] text-[13px] outline-none focus:bg-white focus:border-[#0B1F3A]"
            />
          </div>
        </div>

        {loading ? (
          <div className="py-16 flex items-center justify-center gap-2 text-sm text-[#64748B]">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading…
          </div>
        ) : rows.length === 0 ? (
          <div className="py-16 text-center">
            <Inbox className="w-8 h-8 text-[#CBD5E1] mx-auto" />
            <p className="mt-3 font-semibold text-[#0B1F3A]">{emptyTitle(tab, debounced)}</p>
            {!debounced && (tab === 'upcoming' || tab === 'all') && (
              <button
                type="button"
                onClick={() => setIsReservationOpen(true)}
                className="mt-3 text-sm font-semibold text-[#0B1F3A] hover:text-[#B58F1F] cursor-pointer"
              >
                Create a reservation
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm min-w-[760px]">
              <thead>
                <tr className="text-xs text-[#64748B] border-b border-[#F1F5F9]">
                  <th className="font-medium py-3 pl-5 pr-3">Guest</th>
                  <th className="font-medium py-3 px-3">Room</th>
                  <th className="font-medium py-3 px-3">Stay</th>
                  <th className="font-medium py-3 px-3">Status</th>
                  <th className="py-3 pl-3 pr-5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {rows.map((s) => (
                  <StayRow
                    key={s.id}
                    stay={s}
                    busy={busyId === s.id}
                    menu={menuFor(s)}
                    onOpenGuest={() => setDossierGuest(s.guest)}
                    onCheckIn={() => checkIn(s)}
                    onCheckOut={() => checkOut(s)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ReservationModal
        isOpen={isReservationOpen}
        onClose={() => setIsReservationOpen(false)}
        onConfirm={(stay) => {
          const name = stay?.guest ? `${stay.guest.firstName} ${stay.guest.lastName}` : 'the guest'
          showToast(stay?.guest?.email ? `Reservation made. App sign-in details emailed to ${stay.guest.email}` : `Reservation made for ${name}`)
          reload()
        }}
      />
      <GuestDossierModal guest={dossierGuest} guestId={dossierGuest?.id} onClose={() => setDossierGuest(null)} onGuestUpdated={reload} />
      <MoveRoomModal
        isOpen={Boolean(moveStay)}
        onClose={() => setMoveStay(null)}
        stay={moveStay}
        rooms={rooms}
        onSuccess={() => {
          showToast('Guest moved')
          reload()
        }}
      />
      <ExtendStayModal
        isOpen={Boolean(extendStay)}
        onClose={() => setExtendStay(null)}
        stay={extendStay}
        onSuccess={() => {
          showToast('Dates updated')
          reload()
        }}
      />
      <EditReservationModal
        isOpen={Boolean(editStay)}
        onClose={() => setEditStay(null)}
        stay={editStay}
        rooms={rooms}
        onSuccess={() => {
          showToast('Reservation updated')
          reload()
        }}
      />
      <AccessCodeModal isOpen={Boolean(accessCode)} onClose={() => setAccessCode(null)} codeData={accessCode} stay={accessCode?.stay} />
      <AdminQrScannerModal
        isOpen={isQrOpen}
        onClose={() => setIsQrOpen(false)}
        onCheckInSuccess={(stay) => {
          showToast(`Checked in ${stay?.reference || ''}`)
          reload()
        }}
      />
      <AvailabilityDialog open={isAvailabilityOpen} onClose={() => setIsAvailabilityOpen(false)} />
      <StayConfirmModal
        action={confirmAction}
        busy={confirmAction ? busyId === confirmAction.stay?.id : false}
        onClose={() => setConfirmAction(null)}
        onConfirm={executeConfirmAction}
      />
    </div>
  )
}

function StayConfirmModal({ action, busy, onClose, onConfirm }) {
  if (!action?.stay) return null
  const { kind, stay: s } = action
  const name = guestName(s)
  const roomNum = s.room?.number ? `Room ${s.room.number}` : 'Unassigned room'

  const meta = {
    checkout: {
      title: 'Confirm Check-Out',
      subtitle: `Check out ${name} from ${roomNum}?`,
      note: 'This will end the active stay, revoke the guest’s digital key & mobile session, and prepare the room for housekeeping.',
      confirmLabel: 'Confirm Check-Out',
      icon: LogOut,
      iconBg: 'bg-[#0B1F3A]/10 text-[#0B1F3A]',
      btnCls: 'bg-[#0B1F3A] hover:bg-[#16325C] text-white',
    },
    cancel: {
      title: 'Cancel Reservation',
      subtitle: `Cancel booking for ${name}?`,
      note: 'This reservation will be marked cancelled and the room will be released for new bookings.',
      confirmLabel: 'Cancel Reservation',
      icon: Ban,
      iconBg: 'bg-red-50 text-red-600',
      btnCls: 'bg-red-600 hover:bg-red-700 text-white',
    },
    noshow: {
      title: 'Mark as No-Show',
      subtitle: `Mark ${name} as a no-show?`,
      note: 'The guest did not arrive for this reservation. The room will be released back to inventory.',
      confirmLabel: 'Mark No-Show',
      icon: UserX,
      iconBg: 'bg-amber-50 text-amber-700',
      btnCls: 'bg-amber-600 hover:bg-amber-700 text-white',
    },
  }[kind]

  const Icon = meta.icon

  return createPortal(
    <div
      className="fixed inset-0 z-50 bg-[#0B1F3A]/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={busy ? undefined : onClose}
    >
      <div
        className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl shadow-2xl border border-[#E5E7EB] overflow-hidden animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-4 border-b border-[#F1F5F9]">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${meta.iconBg}`}>
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-headline font-bold text-base text-[#0B1F3A]">{meta.title}</h3>
              <p className="text-xs text-[#64748B] mt-0.5">{meta.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="p-1.5 rounded-lg text-[#64748B] hover:bg-[#F1F5F9] cursor-pointer disabled:opacity-50"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-4 space-y-3.5">
          <div className="bg-[#F9F9F7] border border-[#E5E7EB] rounded-xl p-3.5 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-[#0B1F3A] text-[#FED255] font-bold text-xs flex items-center justify-center shrink-0">
                {initials(s)}
              </div>
              <div className="min-w-0">
                <div className="font-bold text-[#0B1F3A] truncate">{name}</div>
                <div className="text-[11px] text-[#64748B] truncate">
                  {s.reference || `Stay #${s.id}`} · {fmt(s.arrival)} → {fmt(s.departure)}
                </div>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-white border border-[#E5E7EB] font-bold text-[#0B1F3A] shrink-0">
              {roomNum}
            </span>
          </div>

          <p className="text-xs text-[#475569] leading-relaxed">{meta.note}</p>
        </div>

        <div className="flex items-center justify-end gap-2.5 px-6 py-4 bg-[#F9F9F7] border-t border-[#E5E7EB]">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="h-9 px-4 rounded-xl border border-[#E5E7EB] bg-white hover:bg-[#F1F5F9] text-xs font-semibold text-[#334155] cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`h-9 px-4 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors ${meta.btnCls}`}
          >
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Icon className="w-3.5 h-3.5" />}
            <span>{meta.confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

function emptyTitle(tab, q) {
  if (q) return 'No stays match your search'
  return {
    all: 'No bookings yet',
    arrivals: 'No more arrivals today',
    departures: 'Nobody is leaving today',
    in_house: 'No guests in house',
    upcoming: 'No upcoming reservations',
    past: 'No past stays yet',
  }[tab]
}

/* ------------------------------------------------------------------ row */

function StayRow({ stay: s, busy, menu, onOpenGuest, onCheckIn, onCheckOut }) {
  const st = STAY_STATUS[s.status] || STAY_STATUS.checked_out
  return (
    <tr className="hover:bg-[#F8FAFC] transition-colors">
      <td className="py-3 pl-5 pr-3">
        <button type="button" onClick={onOpenGuest} className="flex items-center gap-3 text-left cursor-pointer group">
          <span className="w-9 h-9 rounded-full bg-[#0B1F3A]/[0.06] text-[#0B1F3A] text-xs font-bold flex items-center justify-center shrink-0">
            {initials(s)}
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-1.5">
              <span className="font-semibold text-[#0F172A] group-hover:text-[#B58F1F] truncate">{guestName(s)}</span>
              {s.guest?.vip && <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" aria-label="VIP" />}
            </span>
            <span className="block text-xs text-[#94A3B8] truncate max-w-[220px]">
              {s.reference ? `${s.reference} · ` : ''}
              {s.guest?.phone || s.guest?.email || ''}
            </span>
          </span>
        </button>
      </td>
      <td className="py-3 px-3">
        {s.room?.number ? (
          <>
            <span className="font-semibold text-[#0F172A]">Room {s.room.number}</span>
            <span className="block text-xs text-[#94A3B8]">{s.roomType || (s.room.floor != null ? `Floor ${s.room.floor}` : '')}</span>
          </>
        ) : (
          <span className="text-[#94A3B8]">Not assigned</span>
        )}
      </td>
      <td className="py-3 px-3">
        <span className="text-[#0F172A]">
          {fmt(s.arrival)} → {fmt(s.departure)}
        </span>
        <span className="block text-xs text-[#94A3B8]">
          {nights(s)} night{nights(s) === 1 ? '' : 's'} · {s.adults || 1} guest{(s.adults || 1) + (s.children || 0) === 1 ? '' : 's'}
        </span>
      </td>
      <td className="py-3 px-3">
        <div className="flex flex-col items-start gap-1">
          <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold ring-1 ring-inset ${st.cls}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
            {st.label}
          </span>
          {s.overdue && <span className="text-[11px] font-semibold text-red-600">Overdue since {fmtTime(s.departure)}</span>}
          {s.late && <span className="text-[11px] font-semibold text-amber-700">Late arrival</span>}
        </div>
      </td>
      <td className="py-3 pl-3 pr-5">
        <div className="flex items-center justify-end gap-1.5">
          {s.status === 'reserved' && (
            <ActionButton tone="emerald" busy={busy} onClick={onCheckIn}>
              Check in
            </ActionButton>
          )}
          {s.status === 'checked_in' && (
            <ActionButton tone="navy" busy={busy} onClick={onCheckOut}>
              Check out
            </ActionButton>
          )}
          <RowMenu items={menu} label={`More actions for ${guestName(s)}`} />
        </div>
      </td>
    </tr>
  )
}

function ActionButton({ tone, busy, onClick, children }) {
  const cls = tone === 'emerald' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-[#0B1F3A] hover:bg-[#16335C]'
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className={`h-8 min-w-[88px] px-3 rounded-lg text-white text-xs font-semibold flex items-center justify-center cursor-pointer disabled:opacity-60 ${cls}`}
    >
      {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : children}
    </button>
  )
}

/** Overflow menu rendered in a portal so the table's horizontal scroll doesn't clip it. */
function RowMenu({ items, label }) {
  const [pos, setPos] = useState(null)
  const btnRef = useRef(null)
  const menuRef = useRef(null)

  useEffect(() => {
    if (!pos) return undefined
    const close = (e) => {
      if (menuRef.current?.contains(e.target) || btnRef.current?.contains(e.target)) return
      setPos(null)
    }
    const dismiss = () => setPos(null)
    document.addEventListener('mousedown', close)
    window.addEventListener('scroll', dismiss, true)
    window.addEventListener('resize', dismiss)
    return () => {
      document.removeEventListener('mousedown', close)
      window.removeEventListener('scroll', dismiss, true)
      window.removeEventListener('resize', dismiss)
    }
  }, [pos])

  const open = () => {
    const r = btnRef.current.getBoundingClientRect()
    const height = items.length * 36 + 8
    const top = r.bottom + 6 + height > window.innerHeight ? r.top - height - 6 : r.bottom + 6
    setPos({ top, left: Math.max(8, r.right - 208) })
  }

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={() => (pos ? setPos(null) : open())}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={Boolean(pos)}
        className="h-8 w-8 rounded-lg text-[#64748B] hover:text-[#0B1F3A] hover:bg-[#F1F5F9] flex items-center justify-center cursor-pointer"
      >
        <MoreHorizontal className="w-4 h-4" />
      </button>
      {pos &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            style={{ top: pos.top, left: pos.left }}
            className="fixed z-50 w-52 bg-white rounded-xl shadow-[0_12px_30px_-8px_rgba(11,31,58,0.25)] border border-[#E5E7EB] py-1"
          >
            {items.map((it, i) =>
              it.divider ? (
                <div key={`d${i}`} className="h-px bg-[#F1F5F9] my-1" />
              ) : (
                <button
                  key={it.label}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setPos(null)
                    it.onClick()
                  }}
                  className={`w-full h-9 px-3 text-left text-[13px] font-medium flex items-center gap-2.5 cursor-pointer ${
                    it.danger ? 'text-red-600 hover:bg-red-50' : 'text-[#0F172A] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <it.icon className={`w-4 h-4 ${it.danger ? '' : 'text-[#64748B]'}`} />
                  {it.label}
                </button>
              )
            )}
          </div>,
          document.body
        )}
    </>
  )
}

/* ------------------------------------------------------------------ header pieces */

const TONES = {
  sky: 'bg-sky-50 text-sky-600',
  amber: 'bg-amber-50 text-amber-600',
  emerald: 'bg-emerald-50 text-emerald-600',
  slate: 'bg-slate-100 text-slate-600',
}

function StatCard({ icon: Icon, tone, label, value, note, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${card} p-4 text-left flex items-center gap-3.5 transition cursor-pointer hover:border-[#CBD5E1] ${
        active ? 'ring-2 ring-[#0B1F3A] border-transparent' : ''
      }`}
    >
      <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${TONES[tone]}`}>
        <Icon className="w-5 h-5" />
      </span>
      <span className="min-w-0">
        <span className="block text-xs text-[#64748B]">{label}</span>
        <span className="flex items-baseline gap-2">
          <span className="font-headline font-bold text-2xl text-[#0B1F3A] tabular-nums">{value ?? '–'}</span>
          {note && (
            <span className={`text-xs font-semibold ${note.includes('overdue') ? 'text-red-600' : 'text-[#94A3B8]'}`}>{note}</span>
          )}
        </span>
      </span>
    </button>
  )
}

function SecondaryButton({ icon: Icon, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="h-10 px-3.5 rounded-xl border border-[#E5E7EB] bg-white hover:bg-[#F8FAFC] text-sm font-semibold text-[#0B1F3A] flex items-center gap-2 cursor-pointer"
    >
      <Icon className="w-4 h-4 text-[#64748B]" />
      {children}
    </button>
  )
}

/* ------------------------------------------------------------------ availability */

const isoDay = (offset = 0) => {
  const d = new Date(Date.now() + offset * 86400000)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function AvailabilityDialog({ open, onClose }) {
  const [from, setFrom] = useState(isoDay(0))
  const [to, setTo] = useState(isoDay(1))
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const check = async (e) => {
    e.preventDefault()
    if (to <= from) {
      setError('The check-out date must be after the check-in date.')
      return
    }
    try {
      setBusy(true)
      setError(null)
      const data = await frontDeskService.checkRoomAvailability({
        from: new Date(`${from}T14:00:00`).toISOString(),
        to: new Date(`${to}T11:00:00`).toISOString(),
      })
      setResult(data)
    } catch (err) {
      setError(err.message || 'Could not check availability')
    } finally {
      setBusy(false)
    }
  }

  const byType = {}
  for (const r of result?.rooms || []) (byType[r.roomType || 'No type'] ||= []).push(r)

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-4 bg-[#0B1F3A]/40" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="avail-title"
        className="w-full max-w-lg bg-white rounded-2xl shadow-2xl max-h-[85vh] flex flex-col"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 pt-5">
          <h2 id="avail-title" className="font-headline font-bold text-lg text-[#0B1F3A]">
            Room availability
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-lg text-[#64748B] hover:bg-[#F1F5F9] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={check} className="px-5 pt-4 grid grid-cols-[1fr_1fr_auto] gap-2 items-end">
          <label className="text-xs font-semibold text-[#334155]">
            Check-in
            <input
              type="date"
              value={from}
              min={isoDay(0)}
              onChange={(e) => setFrom(e.target.value)}
              className="mt-1.5 w-full h-10 px-3 rounded-lg border border-[#E5E7EB] text-sm font-normal outline-none focus:border-[#0B1F3A]"
            />
          </label>
          <label className="text-xs font-semibold text-[#334155]">
            Check-out
            <input
              type="date"
              value={to}
              min={from}
              onChange={(e) => setTo(e.target.value)}
              className="mt-1.5 w-full h-10 px-3 rounded-lg border border-[#E5E7EB] text-sm font-normal outline-none focus:border-[#0B1F3A]"
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="h-10 px-4 rounded-lg bg-[#0B1F3A] hover:bg-[#16335C] text-white text-sm font-semibold flex items-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            Check
          </button>
        </form>

        <div className="px-5 py-5 overflow-y-auto">
          {error && <p className="text-sm text-red-600">{error}</p>}
          {result && !error && (
            <>
              <p className="text-sm text-[#475569]">
                <span className="font-bold text-[#0B1F3A]">{result.total}</span> room{result.total === 1 ? '' : 's'} free for the
                whole stay.
              </p>
              <div className="mt-4 space-y-4">
                {Object.entries(byType).map(([type, list]) => (
                  <div key={type}>
                    <p className="text-xs font-semibold text-[#64748B]">
                      {type} · {list.length}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {list.map((r) => (
                        <span key={r.id} className="px-2.5 py-1 rounded-lg bg-[#F1F5F9] text-[13px] font-semibold text-[#0B1F3A]">
                          {r.number}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
          {!result && !error && <p className="text-sm text-[#94A3B8]">Pick dates to see which rooms are free.</p>}
        </div>
      </div>
    </div>
  )
}
