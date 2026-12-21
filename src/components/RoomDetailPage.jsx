import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import {
  ArrowLeft,
  Lightbulb,
  Refrigerator,
  Snowflake,
  Tv,
  Zap,
  Lock,
  Unlock,
  Moon,
  Sun,
  Sparkles,
  Power,
  Minus,
  Check,
  AlertTriangle,
  Clock,
  Edit3,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Sliders,
  Plus,
  Radio,
  Volume2,
  Flame,
  Wifi,
  WifiOff,
  Loader2,
  User,
  Phone,
  Mail,
  Crown,
  CalendarDays,
  BellRing,
  Star,
  X,
  MoreHorizontal,
} from 'lucide-react'
import RoomModal from './RoomModal'
import DeleteRoomModal from './DeleteRoomModal'
import roomsService from '../services/roomsService'
import deviceService from '../services/deviceService'
import { onSocketEvent } from '../services/socket'
import { resolvePhotoUrl } from '../utils/photoUrl'
import { formatMoney } from '../utils/money'
import { StatusChip, roomStatusOf, roomLabel } from './rooms/roomStatus'

const FALLBACK_PHOTO = 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=1200&auto=format&fit=crop&q=80'

const RELAYS = [
  { key: 'light', label: 'Light', icon: Lightbulb, on: 'bg-amber-50 text-amber-900 ring-amber-400', iconOn: 'text-amber-600', trackOn: 'bg-amber-500', badgeOn: 'bg-amber-500 text-white' },
  { key: 'ac', label: 'Air con', icon: Snowflake, on: 'bg-sky-50 text-sky-900 ring-sky-400', iconOn: 'text-sky-600', trackOn: 'bg-sky-500', badgeOn: 'bg-sky-500 text-white' },
  { key: 'tv', label: 'TV', icon: Tv, on: 'bg-violet-50 text-violet-900 ring-violet-400', iconOn: 'text-violet-600', trackOn: 'bg-violet-600', badgeOn: 'bg-violet-600 text-white' },
  { key: 'fridge', label: 'Fridge', icon: Refrigerator, on: 'bg-emerald-50 text-emerald-900 ring-emerald-400', iconOn: 'text-emerald-600', trackOn: 'bg-emerald-600', badgeOn: 'bg-emerald-600 text-white' },
]

const PARLOR_RELAYS = [
  { key: 'parlor_light', label: 'Light', icon: Lightbulb, on: 'bg-amber-50 text-amber-900 ring-amber-400', iconOn: 'text-amber-600', trackOn: 'bg-amber-500', badgeOn: 'bg-amber-500 text-white' },
  { key: 'parlor_ac', label: 'Air con', icon: Snowflake, on: 'bg-sky-50 text-sky-900 ring-sky-400', iconOn: 'text-sky-600', trackOn: 'bg-sky-500', badgeOn: 'bg-sky-500 text-white' },
  { key: 'parlor_tv', label: 'TV', icon: Tv, on: 'bg-violet-50 text-violet-900 ring-violet-400', iconOn: 'text-violet-600', trackOn: 'bg-violet-600', badgeOn: 'bg-violet-600 text-white' },
  { key: 'parlor_fridge', label: 'Fridge', icon: Refrigerator, on: 'bg-emerald-50 text-emerald-900 ring-emerald-400', iconOn: 'text-emerald-600', trackOn: 'bg-emerald-600', badgeOn: 'bg-emerald-600 text-white' },
]

const DEVICE_TYPES = [
  ['lock', 'Door lock'],
  ['thermostat', 'Air con / thermostat'],
  ['light', 'Light'],
  ['curtain', 'Curtain'],
  ['tv', 'TV'],
  ['speaker', 'Speaker'],
  ['sensor', 'Sensor'],
  ['meter', 'Power meter'],
  ['phone', 'Phone'],
  ['other', 'Other'],
]

const DEVICE_ICON = { lock: Lock, thermostat: Snowflake, light: Lightbulb, meter: Zap, tv: Tv, speaker: Volume2, sensor: Radio }

const parseState = (s) => (typeof s === 'string' ? JSON.parse(s || '{}') : s || {})

/** Relay on/off state from the detail's device list (prefers the hub's own relay devices). */
function relaysFromDetail(data) {
  const list = Array.isArray(data?.devices) ? data.devices : []
  const online = Boolean(data?.isOnline ?? data?.hubOnline)
  const byExt = (key) => list.find((d) => d.externalId === `${key}-${data.number}`)
  const isParlor = (d) => Boolean(d.externalId?.startsWith('parlor_'))
  const light = byExt('light') || list.find((d) => !isParlor(d) && d.type === 'light')
  const ac = byExt('ac') || list.find((d) => !isParlor(d) && d.type === 'thermostat')
  const tv = byExt('tv') || list.find((d) => !isParlor(d) && d.type === 'tv')
  const fridge = byExt('fridge') || list.find((d) => !isParlor(d) && (d.externalId?.includes('fridge') || d.name?.toLowerCase().includes('fridge')))
  const parlorLight = byExt('parlor_light')
  const parlorAc = byExt('parlor_ac')
  const parlorTv = byExt('parlor_tv')
  const parlorFridge = byExt('parlor_fridge')
  const st = (d, ...keys) => {
    const s = parseState(d?.state)
    for (const k of keys) if (s[k] != null) return Boolean(s[k])
    return false
  }
  return {
    light: online && st(light, 'on'),
    ac: online && st(ac, 'power', 'on'),
    tv: online && st(tv, 'power', 'on'),
    fridge: online && st(fridge, 'on'),
    parlor_light: online && st(parlorLight, 'on'),
    parlor_ac: online && st(parlorAc, 'power', 'on'),
    parlor_tv: online && st(parlorTv, 'power', 'on'),
    parlor_fridge: online && st(parlorFridge, 'on'),
  }
}

const card = 'bg-white rounded-2xl border border-[#E5E7EB]'

export default function RoomDetailPage({ onBack, onUpdateRoom, onToggleDevice }) {
  const navigate = useNavigate()
  const { roomId } = useParams()

  const [room, setRoom] = useState(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [relays, setRelays] = useState({
    light: false,
    ac: false,
    tv: false,
    fridge: false,
    parlor_light: false,
    parlor_ac: false,
    parlor_tv: false,
    parlor_fridge: false,
  })
  const [toast, setToast] = useState(null)
  const [photoIndex, setPhotoIndex] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [savingDnd, setSavingDnd] = useState(false)

  const showToast = (msg) => {
    setToast(msg)
    setTimeout(() => setToast(null), 3500)
  }

  const load = useCallback(
    async ({ silent = false } = {}) => {
      if (!roomId) return
      try {
        if (!silent) setLoading(true)
        const data = await roomsService.getRoomDetail(roomId)
        if (data) {
          setRoom(data)
          setRelays(relaysFromDetail(data))
          setNotFound(false)
        }
      } catch (err) {
        if (err.status === 404) setNotFound(true)
        console.warn('Room detail fetch error:', err.message)
      } finally {
        setLoading(false)
      }
    },
    [roomId]
  )

  useEffect(() => {
    setPhotoIndex(0)
    load()
  }, [load])

  // Live readings: the board pushes a fresh summary whenever this room changes
  useEffect(() => {
    return onSocketEvent('board:room', (summary) => {
      if (!summary || String(summary.id) !== String(room?.id)) return
      const { devices, ...rest } = summary
      setRoom((prev) => (prev ? { ...prev, ...rest } : prev))
      if (devices && !Array.isArray(devices)) setRelays(devices)
    })
  }, [room?.id])

  const photos = useMemo(() => {
    if (!room) return []
    const list = []
    if (room.imageUrl) list.push(room.imageUrl)
    for (const p of Array.isArray(room.images) ? room.images : []) if (p && !list.includes(p)) list.push(p)
    if (!list.length) list.push(FALLBACK_PHOTO)
    return list.map(resolvePhotoUrl)
  }, [room])

  const goBack = () => (onBack ? onBack() : navigate('/rooms'))

  if (loading && !room) {
    return (
      <div className="flex items-center gap-2 text-sm text-[#64748B] py-10">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading room…
      </div>
    )
  }

  if (!room) {
    return (
      <div className={`${card} p-10 text-center max-w-md mx-auto`}>
        <p className="font-semibold text-[#0B1F3A]">{notFound ? 'This room no longer exists' : "Couldn't load this room"}</p>
        <button type="button" onClick={goBack} className="mt-4 text-sm font-semibold text-[#0B1F3A] hover:text-[#B58F1F] cursor-pointer">
          Back to rooms
        </button>
      </div>
    )
  }

  const status = roomStatusOf(room)
  const hubId = room.hubDeviceId || null
  const linked = Boolean(hubId)
  const online = Boolean(linked && (room.isOnline ?? room.hubOnline))
  const price = room.basePrice ?? room.price
  const typeName = room.roomType?.name || 'No room type'
  const floorName = room.floor?.name || (room.floor?.number != null ? `Floor ${room.floor.number}` : '')
  const stay = room.stay
  const smoke = Boolean(online && room.smokeAlert)

  const refreshAfter = async (msg) => {
    if (msg) showToast(msg)
    await load({ silent: true })
  }

  const toggleRelay = (key) => {
    if (!online) {
      showToast(linked ? 'The room controller is offline' : 'No room controller linked')
      return
    }
    const nextState = !relays[key]
    setRelays((prev) => ({ ...prev, [key]: nextState }))
    onToggleDevice?.(room.id, key, nextState, room)
  }

  const toggleDnd = async () => {
    try {
      setSavingDnd(true)
      await roomsService.updateRoom(room.id, { dnd: !room.dnd })
      await refreshAfter(room.dnd ? 'Do not disturb turned off' : 'Do not disturb turned on')
    } catch (err) {
      showToast(err.message || 'Could not change do not disturb')
    } finally {
      setSavingDnd(false)
    }
  }

  const handleUpdate = async (payload) => {
    await roomsService.updateRoom(room.id, payload)
    onUpdateRoom?.(room.id, payload)
    await refreshAfter('Room updated')
  }

  const handleDelete = async () => {
    await roomsService.deleteRoom(room.id)
    navigate('/rooms')
  }

  return (
    <div className="space-y-6 max-w-7xl">
      {toast && (
        <div className="fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-xl bg-[#0B1F3A] text-white shadow-xl text-xs font-semibold">
          <Check className="w-4 h-4 text-[#FED255]" />
          <span>{toast}</span>
        </div>
      )}

      {smoke && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 rounded-2xl bg-red-600 text-white shadow-lg">
          <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
            <Flame className="w-5 h-5" />
          </div>
          <div className="flex-1">
            <p className="font-bold">Smoke detected in {roomLabel(room.number)}</p>
            <p className="text-sm text-red-100">
              Sensor reading {room.smokeValue ?? '—'} (alarm above 1800). The in-room siren is sounding.
            </p>
          </div>
        </div>
      )}

      {/* Header */}
      <div>
        <button
          type="button"
          onClick={goBack}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#64748B] hover:text-[#0B1F3A] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Rooms
        </button>

        <div className="mt-3 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="font-headline font-bold text-[28px] leading-tight text-[#0B1F3A]">{roomLabel(room.number)}</h1>
              <StatusChip status={status} />
            </div>
            <p className="text-sm text-[#64748B] mt-1">
              {typeName}
              {floorName ? ` · ${floorName}` : ''}
              {price != null && Number(price) > 0 ? ` · ${formatMoney(price, room.currency)} per night` : ''}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {room.occupied && (
              <button
                type="button"
                onClick={toggleDnd}
                disabled={savingDnd}
                className={`h-10 px-3.5 rounded-xl border text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60 ${
                  room.dnd
                    ? 'bg-violet-50 border-violet-200 text-violet-700'
                    : 'bg-white border-[#E5E7EB] text-[#0B1F3A] hover:bg-[#F8FAFC]'
                }`}
              >
                <Moon className="w-4 h-4" />
                {room.dnd ? 'Do not disturb on' : 'Do not disturb'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsEditOpen(true)}
              className="h-10 px-4 rounded-xl bg-[#0B1F3A] hover:bg-[#16335C] text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
            >
              <Edit3 className="w-4 h-4" /> Edit room
            </button>
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                onBlur={() => setTimeout(() => setMenuOpen(false), 150)}
                aria-label="More actions"
                className="h-10 w-10 rounded-xl border border-[#E5E7EB] bg-white text-[#475569] hover:text-[#0B1F3A] flex items-center justify-center cursor-pointer"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
              {menuOpen && (
                <div className="absolute right-0 top-12 z-30 w-44 bg-white rounded-xl shadow-[0_12px_30px_-8px_rgba(11,31,58,0.25)] border border-[#E5E7EB] py-1">
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setMenuOpen(false)
                      setIsDeleteOpen(true)
                    }}
                    className="w-full px-3 py-2 text-left text-[13px] font-medium text-red-600 hover:bg-red-50 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" /> Delete room
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left column */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-6">
          {/* Photos */}
          <div className={`${card} p-2`}>
            <div className="relative rounded-xl overflow-hidden aspect-[16/8] bg-[#0B1F3A]/5 group">
              <img
                src={photos[photoIndex] || photos[0]}
                alt={`${roomLabel(room.number)} photo ${photoIndex + 1}`}
                className="w-full h-full object-cover"
                onError={(e) => {
                  e.currentTarget.src = FALLBACK_PHOTO
                }}
              />
              {photos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setPhotoIndex((i) => (i > 0 ? i - 1 : photos.length - 1))}
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 shadow text-[#0B1F3A] flex items-center justify-center cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity"
                    aria-label="Previous photo"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhotoIndex((i) => (i < photos.length - 1 ? i + 1 : 0))}
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 shadow text-[#0B1F3A] flex items-center justify-center cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity"
                    aria-label="Next photo"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-full bg-black/60 text-white text-xs font-semibold">
                    {photoIndex + 1} / {photos.length}
                  </span>
                </>
              )}
              <button
                type="button"
                onClick={() => setIsEditOpen(true)}
                className="absolute bottom-3 right-3 h-8 px-3 rounded-full bg-white/95 shadow text-xs font-semibold text-[#0B1F3A] flex items-center gap-1.5 cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" /> Manage photos
              </button>
            </div>
            {photos.length > 1 && (
              <div className="flex gap-2 p-2 pt-3 overflow-x-auto">
                {photos.map((p, idx) => (
                  <button
                    key={`${p}-${idx}`}
                    type="button"
                    onClick={() => setPhotoIndex(idx)}
                    className={`w-20 h-14 rounded-lg overflow-hidden shrink-0 ring-2 transition cursor-pointer ${
                      photoIndex === idx ? 'ring-[#0B1F3A]' : 'ring-transparent opacity-60 hover:opacity-100'
                    }`}
                  >
                    <img src={p} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Current guest */}
          <section className={`${card} p-5`}>
            <SectionTitle title="Current guest" />
            {stay ? (
              <div className="mt-4 flex flex-col sm:flex-row sm:items-start gap-4">
                <div className="w-12 h-12 rounded-full bg-[#0B1F3A] text-white font-bold flex items-center justify-center shrink-0">
                  {(stay.guest?.firstName?.[0] || '') + (stay.guest?.lastName?.[0] || '') || <User className="w-5 h-5" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-[#0F172A]">
                      {[stay.guest?.firstName, stay.guest?.lastName].filter(Boolean).join(' ') || 'Guest'}
                    </span>
                    {stay.guest?.vip && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-800">
                        <Crown className="w-3 h-3" /> VIP
                      </span>
                    )}
                    {stay.reference && <span className="text-xs text-[#94A3B8] font-mono">{stay.reference}</span>}
                  </div>
                  <div className="mt-2 grid sm:grid-cols-2 gap-x-6 gap-y-1.5 text-sm text-[#475569]">
                    <span className="inline-flex items-center gap-2">
                      <CalendarDays className="w-4 h-4 text-[#94A3B8]" />
                      {fmtDate(stay.checkInAt)} → {fmtDate(stay.checkOutAt)}
                    </span>
                    <span className="inline-flex items-center gap-2">
                      <User className="w-4 h-4 text-[#94A3B8]" />
                      {stay.adults || 1} adult{stay.adults === 1 ? '' : 's'}
                      {stay.children ? `, ${stay.children} child${stay.children === 1 ? '' : 'ren'}` : ''}
                    </span>
                    {stay.guest?.phone && (
                      <span className="inline-flex items-center gap-2">
                        <Phone className="w-4 h-4 text-[#94A3B8]" />
                        {stay.guest.phone}
                      </span>
                    )}
                    {stay.guest?.email && (
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <Mail className="w-4 h-4 text-[#94A3B8] shrink-0" />
                        <span className="truncate">{stay.guest.email}</span>
                      </span>
                    )}
                  </div>
                </div>
                <Link
                  to="/front-desk"
                  className="h-9 px-3.5 rounded-xl border border-[#E5E7EB] text-sm font-semibold text-[#0B1F3A] hover:bg-[#F8FAFC] flex items-center shrink-0"
                >
                  Open in front desk
                </Link>
              </div>
            ) : (
              <div className="mt-4 flex items-center justify-between gap-4 flex-wrap">
                <p className="text-sm text-[#64748B]">
                  {room.arrivalToday ? 'A guest is due to arrive today.' : 'Nobody is staying in this room right now.'}
                </p>
                <Link
                  to="/front-desk"
                  className="h-9 px-3.5 rounded-xl border border-[#E5E7EB] text-sm font-semibold text-[#0B1F3A] hover:bg-[#F8FAFC] flex items-center"
                >
                  Go to front desk
                </Link>
              </div>
            )}
          </section>

          {/* Requests */}
          <section className={`${card} p-5`}>
            <SectionTitle
              title="Open requests"
              count={room.requests?.length || 0}
              action={
                <Link to="/requests" className="text-sm font-semibold text-[#0B1F3A] hover:text-[#B58F1F]">
                  All requests
                </Link>
              }
            />
            {room.requests?.length ? (
              <ul className="mt-3 divide-y divide-[#F1F5F9]">
                {room.requests.map((req) => (
                  <li key={req.id} className="py-3 flex items-start gap-3">
                    <span className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                      <BellRing className="w-4 h-4" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-[#0F172A] capitalize">{String(req.category || 'Request').replace(/_/g, ' ')}</span>
                        <Pill>{String(req.status).replace(/_/g, ' ')}</Pill>
                        {req.escalated && <Pill tone="red">Escalated</Pill>}
                      </div>
                      {req.description && <p className="text-sm text-[#475569] mt-0.5">{req.description}</p>}
                      <p className="text-xs text-[#94A3B8] mt-1 flex items-center gap-1.5">
                        <Clock className="w-3 h-3" />
                        {timeAgo(req.createdAt)}
                        {req.assignee?.name ? ` · ${req.assignee.name}` : ' · Not assigned'}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No open requests.</Empty>
            )}
          </section>

          {/* Alerts */}
          <section className={`${card} p-5`}>
            <SectionTitle title="Open alerts" count={room.alerts?.length || 0} />
            {room.alerts?.length ? (
              <ul className="mt-3 space-y-2">
                {room.alerts.map((a) => (
                  <li key={a.id} className="p-3 rounded-xl bg-red-50/70 border border-red-100 flex items-start gap-3">
                    <AlertTriangle className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-red-900">{a.title}</span>
                        <Pill tone="red">{a.severity}</Pill>
                      </div>
                      {a.message && <p className="text-sm text-red-800/80 mt-0.5">{a.message}</p>}
                      <p className="text-xs text-red-700/60 mt-1">
                        {a.deviceName ? `${a.deviceName} · ` : ''}
                        {a.lastSeenAt ? `last seen ${timeAgo(a.lastSeenAt)}` : ''}
                        {a.occurrenceCount > 1 ? ` · ${a.occurrenceCount} times` : ''}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>
                <Check className="w-4 h-4 text-emerald-600" /> No alerts.
              </Empty>
            )}
          </section>

          {room.recentFeedback?.length > 0 && (
            <section className={`${card} p-5`}>
              <SectionTitle title="Recent feedback" />
              <ul className="mt-3 space-y-3">
                {room.recentFeedback.map((f) => (
                  <li key={f.id} className="text-sm">
                    <div className="flex items-center gap-1">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star key={i} className={`w-3.5 h-3.5 ${i < f.rating ? 'text-amber-400 fill-amber-400' : 'text-slate-200'}`} />
                      ))}
                      <span className="ml-2 text-xs text-[#94A3B8]">{fmtDate(f.createdAt)}</span>
                    </div>
                    {f.comment && <p className="text-[#475569] mt-1">{f.comment}</p>}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {/* Right column */}
        <div className="lg:col-span-5 xl:col-span-4 space-y-6 lg:sticky lg:top-6">
          <ControllerCard
            room={room}
            hubId={hubId}
            linked={linked}
            online={online}
            relays={relays}
            onToggleRelay={toggleRelay}
            onChanged={refreshAfter}
            onError={showToast}
          />
          <RoomControlsCard room={room} linked={linked} online={online} onNotice={showToast} />
          <DevicesCard room={room} online={online} onChanged={refreshAfter} onError={showToast} />
        </div>
      </div>

      <RoomModal isOpen={isEditOpen} onClose={() => setIsEditOpen(false)} onSubmit={handleUpdate} room={room} />
      <DeleteRoomModal isOpen={isDeleteOpen} onClose={() => setIsDeleteOpen(false)} onConfirm={handleDelete} room={room} />
    </div>
  )
}

/* ------------------------------------------------------------------ room controller */

function ControllerCard({ room, hubId, linked, online, relays, onToggleRelay, onChanged, onError }) {
  const [editing, setEditing] = useState(false)
  const [input, setInput] = useState('')
  const [saving, setSaving] = useState(false)
  const roomNumber = String(room.number).replace(/Room\s*/i, '')

  const save = async (value) => {
    try {
      setSaving(true)
      await deviceService.assignEsp32Hub(roomNumber, value)
      setEditing(false)
      setInput('')
      await onChanged(value ? `Controller ${value} linked` : 'Controller unlinked')
    } catch (err) {
      onError(err?.message || 'Could not save the controller ID')
    } finally {
      setSaving(false)
    }
  }

  const readings = [
    ['Temperature', room.temp != null ? `${Math.round(room.temp)}°C` : null],
    ['Humidity', room.humidity != null ? `${Math.round(room.humidity)}%` : null],
    ['Air quality', room.iaq || null],
    ['Pressure', room.pressure != null ? `${Math.round(room.pressure)} hPa` : null],
    ['Power now', room.power != null ? `${Number(room.power).toFixed(0)} W` : null],
    ['Energy (24h)', room.energy24h != null ? `${room.energy24h} kWh` : null],
    ['Voltage', room.voltage != null ? `${Number(room.voltage).toFixed(0)} V` : null],
    ['Smoke level', room.smokeValue != null ? String(room.smokeValue) : null],
    [
      'Backup battery',
      room.batteryHealth ? `${room.batteryHealth}${room.batteryPercentage != null ? ` · ${room.batteryPercentage}%` : ''}` : null,
    ],
  ].filter(([, v]) => v != null)

  const showForm = editing || !linked

  return (
    <section className={`${card} p-5`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold text-[#0B1F3A]">Room controller</h2>
        <span
          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold ring-1 ring-inset ${
            online
              ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/15'
              : linked
                ? 'bg-amber-50 text-amber-800 ring-amber-600/20'
                : 'bg-slate-50 text-slate-500 ring-slate-500/15'
          }`}
        >
          {online ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
          {online ? 'Online' : linked ? 'Offline' : 'Not linked'}
        </span>
      </div>

      {showForm ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (input.trim()) save(input.trim())
          }}
          className="mt-4 space-y-2"
        >
          <label htmlFor="hub-id" className="block text-xs font-semibold text-[#334155]">
            Controller device ID
          </label>
          <input
            id="hub-id"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="e.g. SMART_98B9E0F90108"
            autoFocus={editing}
            className="w-full h-10 px-3 rounded-lg border border-[#E5E7EB] text-sm font-mono outline-none focus:border-[#0B1F3A]"
          />
          <p className="text-xs text-[#94A3B8]">The ID printed on the in-room controller. It links the room's sensors and switches.</p>
          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              disabled={saving || !input.trim()}
              className="h-9 px-4 rounded-lg bg-[#0B1F3A] hover:bg-[#16335C] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving…' : linked ? 'Save' : 'Link controller'}
            </button>
            {editing && (
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="h-9 px-3 rounded-lg text-sm font-semibold text-[#64748B] hover:bg-[#F1F5F9] cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      ) : (
        <>
          <div className="mt-3 flex items-center justify-between gap-2 p-3 rounded-xl bg-[#F8FAFC]">
            <span className="font-mono text-xs text-[#334155] truncate">{hubId}</span>
            <div className="flex items-center gap-1 shrink-0">
              <IconButton
                label="Change controller ID"
                onClick={() => {
                  setInput(hubId)
                  setEditing(true)
                }}
              >
                <Edit3 className="w-3.5 h-3.5" />
              </IconButton>
              <IconButton
                label="Unlink controller"
                danger
                onClick={() => {
                  if (window.confirm(`Unlink controller ${hubId} from ${roomLabel(room.number)}?`)) save('')
                }}
              >
                <X className="w-3.5 h-3.5" />
              </IconButton>
            </div>
          </div>

          {!online && (
            <p className="mt-3 text-sm text-[#64748B]">
              The controller hasn't reported in the last 90 seconds. Readings and switches work again once it's powered and online.
            </p>
          )}
        </>
      )}

      {/* Switches are always shown; grouped into Room & Parlor */}
      {[
        { title: 'Room', items: RELAYS },
        { title: 'Parlor', items: PARLOR_RELAYS },
      ].map(({ title, items }) => (
        <div key={title} className="mt-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] mb-2">{title}</p>
          <div className="grid grid-cols-2 gap-2">
            {items.map(({ key, label, icon: Icon, on, iconOn, trackOn, badgeOn }) => {
              const isOn = Boolean(relays[key])
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onToggleRelay(key)}
                  aria-pressed={isOn}
                  title={!linked ? 'No room controller linked' : !online ? 'Room controller offline' : undefined}
                  className={`h-14 px-3 rounded-xl ring-1 ring-inset flex items-center gap-2.5 transition cursor-pointer active:scale-[0.98] ${
                    isOn
                      ? on
                      : online
                        ? 'bg-white ring-[#E2E8F0] text-[#475569] hover:bg-[#F8FAFC]'
                        : 'bg-[#F8FAFC] ring-[#EEF2F6] text-[#94A3B8]'
                  }`}
                >
                  <Icon className={`w-5 h-5 shrink-0 ${isOn ? iconOn : online ? 'text-[#94A3B8]' : 'text-[#CBD5E1]'}`} />
                  <span className="text-sm font-semibold truncate">{label}</span>
                  <span className="ml-auto flex items-center gap-1.5 shrink-0">
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide ${isOn ? badgeOn : 'bg-slate-100 text-[#64748B]'}`}>
                      {isOn ? 'ON' : 'OFF'}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`w-8 h-4.5 rounded-full p-0.5 transition-colors flex items-center ${
                        isOn ? trackOn : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`w-3.5 h-3.5 rounded-full bg-white shadow-sm transition-transform ${
                          isOn ? 'translate-x-3.5' : 'translate-x-0'
                        }`}
                      />
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      ))}

      {online && readings.length > 0 && (
        <dl className="mt-4 divide-y divide-[#F1F5F9] text-sm">
          {readings.map(([label, value]) => (
            <div key={label} className="flex items-center justify-between py-2">
              <dt className="text-[#64748B]">{label}</dt>
              <dd className="font-semibold text-[#0F172A]">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  )
}

/* ------------------------------------------------------------------ room controls */

const SCENES = [
  { id: 'relax', label: 'Relax', icon: Sun },
  { id: 'turndown', label: 'Turndown', icon: Moon },
  { id: 'bright', label: 'Bright', icon: Sparkles },
  { id: 'off', label: 'All off', icon: Power },
]

/**
 * Door lock, climate and lighting controls. These aren't wired to a hardware command yet, so they
 * only change what's shown here; when the controller is offline or missing, they explain why instead.
 */
function RoomControlsCard({ room, linked, online, onNotice }) {
  const lockDevice = Array.isArray(room.devices) ? room.devices.find((d) => d.type === 'lock') : null
  const thermostat = Array.isArray(room.devices) ? room.devices.find((d) => d.type === 'thermostat') : null
  const thermoState = parseState(thermostat?.state)

  const [locked, setLocked] = useState(parseState(lockDevice?.state).locked !== false)
  const [setpoint, setSetpoint] = useState(Number(thermoState.setpoint) || 22)
  const [mode, setMode] = useState(thermoState.mode || 'cool')
  const [fan, setFan] = useState('auto')
  const [scene, setScene] = useState(null)

  const guard = (fn) => () => {
    if (!online) {
      onNotice(linked ? 'The room controller is offline' : 'No room controller linked')
      return
    }
    fn()
  }

  const dim = online ? '' : 'opacity-60'

  return (
    <section className={`${card} p-5`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold text-[#0B1F3A]">Room controls</h2>
        {!online && <span className="text-xs text-[#94A3B8]">{linked ? 'Controller offline' : 'No controller'}</span>}
      </div>

      <div className={`mt-4 space-y-5 ${dim}`}>
        {/* Door */}
        <button
          type="button"
          onClick={guard(() => {
            setLocked((l) => !l)
            onNotice(locked ? 'Door unlocked' : 'Door locked')
          })}
          className={`w-full h-12 px-3 rounded-xl ring-1 ring-inset flex items-center gap-3 cursor-pointer transition ${
            locked ? 'bg-white ring-[#E2E8F0] text-[#0F172A]' : 'bg-red-50 ring-red-200 text-red-700'
          }`}
        >
          {locked ? <Lock className="w-4 h-4 text-emerald-600" /> : <Unlock className="w-4 h-4" />}
          <span className="text-sm font-semibold">Door</span>
          <span className="ml-auto text-xs font-semibold">{locked ? 'Locked' : 'Unlocked'}</span>
        </button>

        {/* Temperature */}
        <div>
          <p className="text-xs font-semibold text-[#64748B] mb-2">Temperature</p>
          <div className="flex items-center justify-between p-2 rounded-xl ring-1 ring-inset ring-[#E2E8F0]">
            <StepButton label="Lower temperature" onClick={guard(() => setSetpoint((t) => Math.max(16, t - 0.5)))}>
              <Minus className="w-4 h-4" />
            </StepButton>
            <div className="text-center">
              <div className="font-headline font-bold text-2xl text-[#0B1F3A] tabular-nums">{setpoint}°C</div>
              <div className="text-[11px] text-[#94A3B8]">
                Room now {online && room.temp != null ? `${Math.round(room.temp)}°C` : '—'}
              </div>
            </div>
            <StepButton label="Raise temperature" onClick={guard(() => setSetpoint((t) => Math.min(30, t + 0.5)))}>
              <Plus className="w-4 h-4" />
            </StepButton>
          </div>
        </div>

        <Segmented label="AC mode" options={['cool', 'heat', 'eco', 'auto']} value={mode} onChange={(v) => guard(() => setMode(v))()} />
        <Segmented label="Fan speed" options={['low', 'med', 'high', 'auto']} value={fan} onChange={(v) => guard(() => setFan(v))()} />

        {/* Lighting */}
        <div>
          <p className="text-xs font-semibold text-[#64748B] mb-2">Lighting</p>
          <div className="grid grid-cols-4 gap-1.5">
            {SCENES.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={guard(() => {
                  setScene(id)
                  onNotice(`${label} lighting on`)
                })}
                className={`h-16 rounded-xl ring-1 ring-inset flex flex-col items-center justify-center gap-1 text-xs font-semibold cursor-pointer transition ${
                  scene === id ? 'bg-[#0B1F3A] text-white ring-[#0B1F3A]' : 'bg-white text-[#475569] ring-[#E2E8F0] hover:bg-[#F8FAFC]'
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

function Segmented({ label, options, value, onChange }) {
  return (
    <div>
      <p className="text-xs font-semibold text-[#64748B] mb-2">{label}</p>
      <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#F1F5F9]">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            onClick={() => onChange(o)}
            className={`h-8 rounded-lg text-xs font-semibold capitalize cursor-pointer transition ${
              value === o ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-[#64748B] hover:text-[#0B1F3A]'
            }`}
          >
            {o}
          </button>
        ))}
      </div>
    </div>
  )
}

function StepButton({ label, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="w-10 h-10 rounded-lg bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#0B1F3A] flex items-center justify-center cursor-pointer"
    >
      {children}
    </button>
  )
}

/* ------------------------------------------------------------------ devices */

function DevicesCard({ room, online, onChanged, onError }) {
  const [adding, setAdding] = useState(false)
  const [type, setType] = useState('light')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const devices = Array.isArray(room.devices) ? room.devices : []

  const add = async (e) => {
    e.preventDefault()
    if (!name.trim()) return
    try {
      setBusy(true)
      await roomsService.addRoomDevice(room.id, { name: name.trim(), type, online: true })
      setName('')
      setAdding(false)
      await onChanged(`${name.trim()} added`)
    } catch (err) {
      onError(err.message || 'Could not add the device')
    } finally {
      setBusy(false)
    }
  }

  const remove = async (dev) => {
    if (!window.confirm(`Remove ${dev.name} from this room?`)) return
    try {
      await roomsService.deleteRoomDevice(room.id, dev.id)
      await onChanged(`${dev.name} removed`)
    } catch (err) {
      onError(err.message || 'Could not remove the device')
    }
  }

  const toggleActive = async (dev) => {
    try {
      await roomsService.updateRoomDevice(room.id, dev.id, { isActive: !dev.isActive })
      await onChanged(`${dev.name} ${dev.isActive ? 'turned off' : 'turned on'}`)
    } catch (err) {
      onError(err.message || 'Could not update the device')
    }
  }

  return (
    <section className={`${card} p-5`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold text-[#0B1F3A]">
          Devices <span className="text-[#94A3B8] font-normal text-sm">{devices.length}</span>
        </h2>
        <button
          type="button"
          onClick={() => setAdding((a) => !a)}
          className="h-8 px-2.5 rounded-lg text-sm font-semibold text-[#0B1F3A] hover:bg-[#F1F5F9] flex items-center gap-1 cursor-pointer"
        >
          {adding ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {adding ? 'Cancel' : 'Add'}
        </button>
      </div>

      {adding && (
        <form onSubmit={add} className="mt-3 p-3 rounded-xl bg-[#F8FAFC] space-y-2">
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="w-full h-9 px-2.5 rounded-lg border border-[#E5E7EB] bg-white text-sm cursor-pointer outline-none focus:border-[#0B1F3A]"
          >
            {DEVICE_TYPES.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Name, e.g. Bedside lamp"
            autoFocus
            className="w-full h-9 px-3 rounded-lg border border-[#E5E7EB] bg-white text-sm outline-none focus:border-[#0B1F3A]"
          />
          <button
            type="submit"
            disabled={busy || !name.trim()}
            className="w-full h-9 rounded-lg bg-[#0B1F3A] hover:bg-[#16335C] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
          >
            {busy ? 'Adding…' : 'Add device'}
          </button>
        </form>
      )}

      {devices.length ? (
        <ul className="mt-3 divide-y divide-[#F1F5F9]">
          {devices.map((dev) => {
            const Icon = DEVICE_ICON[dev.type] || Sliders
            const devOnline = online && dev.online
            return (
              <li key={dev.id} className="py-2.5 flex items-center gap-3">
                <span className="w-8 h-8 rounded-lg bg-[#F1F5F9] text-[#475569] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </span>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-[#0F172A] truncate">{dev.name}</div>
                  <div className="text-xs text-[#94A3B8] flex items-center gap-1.5">
                    <span className={`w-1.5 h-1.5 rounded-full ${devOnline ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                    {devOnline ? (dev.isActive ? 'Online' : 'Online · turned off') : 'Offline'}
                  </div>
                </div>
                {devOnline && (
                  <button
                    type="button"
                    onClick={() => toggleActive(dev)}
                    className={`text-xs font-semibold px-2 py-1 rounded-md cursor-pointer ${
                      dev.isActive ? 'text-emerald-700 hover:bg-emerald-50' : 'text-[#64748B] hover:bg-[#F1F5F9]'
                    }`}
                  >
                    {dev.isActive ? 'Turn off' : 'Turn on'}
                  </button>
                )}
                <IconButton label={`Remove ${dev.name}`} danger onClick={() => remove(dev)}>
                  <Trash2 className="w-3.5 h-3.5" />
                </IconButton>
              </li>
            )
          })}
        </ul>
      ) : (
        <Empty>No devices added to this room.</Empty>
      )}
    </section>
  )
}

/* ------------------------------------------------------------------ small pieces */

function SectionTitle({ title, count, action }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="font-semibold text-[#0B1F3A]">
        {title} {count != null && <span className="text-[#94A3B8] font-normal text-sm">{count}</span>}
      </h2>
      {action}
    </div>
  )
}

function Pill({ children, tone = 'slate' }) {
  const cls = tone === 'red' ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-600'
  return <span className={`text-[11px] font-semibold px-1.5 py-0.5 rounded-md capitalize ${cls}`}>{children}</span>
}

function Empty({ children }) {
  return <p className="mt-3 text-sm text-[#64748B] flex items-center gap-1.5">{children}</p>
}

function IconButton({ label, danger, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`w-7 h-7 rounded-md flex items-center justify-center cursor-pointer ${
        danger ? 'text-[#94A3B8] hover:text-red-600 hover:bg-red-50' : 'text-[#94A3B8] hover:text-[#0B1F3A] hover:bg-[#F1F5F9]'
      }`}
    >
      {children}
    </button>
  )
}

function fmtDate(value) {
  return value ? new Date(value).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }) : '—'
}

function timeAgo(value) {
  if (!value) return 'just now'
  const mins = Math.round((Date.now() - new Date(value).getTime()) / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const hrs = Math.round(mins / 60)
  if (hrs < 24) return `${hrs} h ago`
  return new Date(value).toLocaleDateString([], { month: 'short', day: 'numeric' })
}
