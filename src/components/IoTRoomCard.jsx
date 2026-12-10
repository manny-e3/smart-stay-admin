import React, { useState, useEffect, useRef } from 'react'
import {
  Lightbulb,
  Refrigerator,
  Snowflake,
  Tv,
  MoreHorizontal,
  AlertTriangle,
  BellRing,
  Flame,
  Eye,
  Edit3,
  Trash2,
  User,
  LogOut,
  LogIn,
  Sparkles,
  Thermometer,
  Droplets,
  WifiOff,
} from 'lucide-react'
import { resolvePhotoUrl } from '../utils/photoUrl'
import { formatMoney } from '../utils/money'
import { StatusChip, roomStatusOf, controllerState, roomLabel, shortDate } from './rooms/roomStatus'

const FALLBACK_PHOTO = 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=600&auto=format&fit=crop&q=70'

const RELAYS = [
  { key: 'light', label: 'Light', icon: Lightbulb, on: 'bg-amber-50 text-amber-600 ring-amber-500/30' },
  { key: 'ac', label: 'AC', icon: Snowflake, on: 'bg-sky-50 text-sky-600 ring-sky-500/30' },
  { key: 'tv', label: 'TV', icon: Tv, on: 'bg-violet-50 text-violet-600 ring-violet-500/30' },
  { key: 'fridge', label: 'Fridge', icon: Refrigerator, on: 'bg-emerald-50 text-emerald-600 ring-emerald-500/30' },
]

function parseImages(images) {
  if (Array.isArray(images)) return images
  if (typeof images === 'string') {
    try {
      return JSON.parse(images) || []
    } catch {
      return []
    }
  }
  return []
}

export default function IoTRoomCard({ room, currency, onOpenDetail, onToggleDevice, onEditRoom, onDeleteRoom }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)

  useEffect(() => {
    if (!menuOpen) return undefined
    const close = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [menuOpen])

  const status = roomStatusOf(room)
  const { linked, online } = controllerState(room)
  const devices = online && room.devices && !Array.isArray(room.devices) ? room.devices : {}

  const photo = resolvePhotoUrl(room.imageUrl || parseImages(room.images)[0] || room.image || FALLBACK_PHOTO)
  const typeName = room.roomType?.name || room.tier || 'Room'
  const floorName = room.floor?.name || (room.floor?.number != null ? `Floor ${room.floor.number}` : room.floorName || '')
  const price = room.basePrice ?? room.price ?? room.base_price
  const guestName = room.guest?.name || (typeof room.guest === 'string' ? room.guest : '')
  const smoke = Boolean(online && room.smokeAlert)

  const flags = []
  if (room.openAlerts > 0)
    flags.push({ icon: AlertTriangle, text: `${room.openAlerts} alert${room.openAlerts > 1 ? 's' : ''}`, cls: 'bg-red-50 text-red-700' })
  if (room.openRequests > 0)
    flags.push({ icon: BellRing, text: `${room.openRequests} request${room.openRequests > 1 ? 's' : ''}`, cls: 'bg-amber-50 text-amber-800' })
  if (room.checkOutOverdue) flags.push({ icon: LogOut, text: 'Check-out overdue', cls: 'bg-red-50 text-red-700' })
  else if (room.departureToday) flags.push({ icon: LogOut, text: 'Leaves today', cls: 'bg-slate-100 text-slate-700' })
  if (room.cleaningRequested) flags.push({ icon: Sparkles, text: 'Cleaning requested', cls: 'bg-sky-50 text-sky-700' })

  const stop = (e) => e.stopPropagation()

  return (
    <article
      onClick={() => onOpenDetail(room)}
      className="group relative bg-white rounded-2xl border border-[#E5E7EB] hover:border-[#CBD5E1] hover:shadow-[0_10px_30px_-12px_rgba(11,31,58,0.18)] transition-all duration-200 flex flex-col overflow-hidden cursor-pointer"
    >
      {/* Photo */}
      <div className="relative h-28 bg-[#0B1F3A]/5 overflow-hidden">
        <img
          src={photo}
          alt=""
          loading="lazy"
          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
          onError={(e) => {
            e.currentTarget.src = FALLBACK_PHOTO
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent" />
        <StatusChip status={status} className="absolute top-3 left-3 bg-white/95 shadow-sm" />

        <div className="absolute top-2.5 right-2.5" ref={menuRef} onClick={stop}>
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className="w-8 h-8 rounded-full bg-white/95 shadow-sm text-[#334155] hover:text-[#0B1F3A] flex items-center justify-center cursor-pointer"
            aria-label={`Options for ${roomLabel(room.number)}`}
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
          {menuOpen && (
            <div className="absolute right-0 top-10 z-30 w-40 bg-white rounded-xl shadow-[0_12px_30px_-8px_rgba(11,31,58,0.25)] border border-[#E5E7EB] py-1">
              {[
                { icon: Eye, label: 'Open room', onClick: () => onOpenDetail(room) },
                { icon: Edit3, label: 'Edit room', onClick: () => onEditRoom?.(room) },
              ].map(({ icon: Icon, label, onClick }) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    setMenuOpen(false)
                    onClick()
                  }}
                  className="w-full px-3 py-2 text-left text-[13px] font-medium text-[#0F172A] hover:bg-[#F8FAFC] flex items-center gap-2.5 cursor-pointer"
                >
                  <Icon className="w-4 h-4 text-[#64748B]" />
                  {label}
                </button>
              ))}
              <div className="h-px bg-[#F1F5F9] my-1" />
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false)
                  onDeleteRoom?.(room)
                }}
                className="w-full px-3 py-2 text-left text-[13px] font-medium text-red-600 hover:bg-red-50 flex items-center gap-2.5 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Delete room
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="p-4 flex-1 flex flex-col gap-3">
        {smoke && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold animate-pulse">
            <Flame className="w-4 h-4 shrink-0" />
            Smoke detected
          </div>
        )}

        {/* Title + price */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-headline font-bold text-[17px] text-[#0B1F3A] leading-tight truncate">{roomLabel(room.number)}</h3>
            <p className="text-xs text-[#64748B] mt-0.5 truncate">
              {typeName}
              {floorName ? ` · ${floorName}` : ''}
            </p>
          </div>
          {price != null && Number(price) > 0 && (
            <div className="text-right shrink-0">
              <div className="text-sm font-bold text-[#0B1F3A]">{formatMoney(price, currency)}</div>
              <div className="text-[10px] text-[#94A3B8]">per night</div>
            </div>
          )}
        </div>

        {/* Who's in the room */}
        <div className="flex items-center gap-2 text-[13px]">
          {room.occupied ? (
            <>
              <span className="w-6 h-6 rounded-full bg-[#0B1F3A]/[0.06] flex items-center justify-center shrink-0">
                <User className="w-3.5 h-3.5 text-[#0B1F3A]" />
              </span>
              <span className="font-semibold text-[#0F172A] truncate">{guestName || 'Guest in room'}</span>
              {room.guest?.checkOutAt && (
                <span className="text-[#94A3B8] text-xs shrink-0 ml-auto">until {shortDate(room.guest.checkOutAt)}</span>
              )}
            </>
          ) : room.arrivalToday ? (
            <>
              <span className="w-6 h-6 rounded-full bg-sky-50 flex items-center justify-center shrink-0">
                <LogIn className="w-3.5 h-3.5 text-sky-600" />
              </span>
              <span className="font-medium text-sky-700">Guest arriving today</span>
            </>
          ) : (
            <span className="text-[#64748B]">Ready for a guest</span>
          )}
        </div>

        {flags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {flags.map(({ icon: Icon, text, cls }) => (
              <span key={text} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold ${cls}`}>
                <Icon className="w-3 h-3" />
                {text}
              </span>
            ))}
          </div>
        )}

        {/* Room controller */}
        <div className="mt-auto pt-3 border-t border-[#F1F5F9] flex items-center justify-between gap-2 min-h-[44px]">
          {online ? (
              <div className="flex items-center gap-3 text-xs text-[#475569]">
                {room.temp != null && (
                  <span className="inline-flex items-center gap-1">
                    <Thermometer className="w-3.5 h-3.5 text-rose-500" />
                    {Math.round(Number(room.temp))}°C
                  </span>
                )}
                {room.humidity != null && (
                  <span className="inline-flex items-center gap-1">
                    <Droplets className="w-3.5 h-3.5 text-sky-500" />
                    {Math.round(Number(room.humidity))}%
                  </span>
                )}
              </div>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8] min-w-0">
              {linked ? (
                <>
                  <WifiOff className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span className="text-amber-700 truncate">Offline</span>
                </>
              ) : (
                <>
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-300 shrink-0" />
                  <span className="truncate">Not linked</span>
                </>
              )}
            </span>
          )}
          {/* Switches are always shown; when the controller is offline or missing, clicking explains why */}
          <div className="flex items-center gap-1 shrink-0" onClick={stop}>
            {RELAYS.map(({ key, label, icon: Icon, on }) => {
              const isOn = Boolean(devices[key])
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onToggleDevice?.(room.id, key)}
                  title={
                    !linked
                      ? `${label}: no room controller linked`
                      : !online
                        ? `${label}: room controller offline`
                        : `${label}: ${isOn ? 'on' : 'off'} — click to turn ${isOn ? 'off' : 'on'}`
                  }
                  aria-pressed={isOn}
                  aria-label={`${label} ${isOn ? 'on' : 'off'}`}
                  className={`w-8 h-8 rounded-lg flex items-center justify-center ring-1 ring-inset transition cursor-pointer active:scale-95 ${
                    isOn
                      ? on
                      : online
                        ? 'bg-white text-[#94A3B8] ring-[#E2E8F0] hover:text-[#475569]'
                        : 'bg-[#F8FAFC] text-[#CBD5E1] ring-[#EEF2F6]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </article>
  )
}
