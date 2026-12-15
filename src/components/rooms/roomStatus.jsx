import React from 'react'

/** Display settings for the room board statuses (same order the API ranks them). */
export const ROOM_STATUS = {
  alert: { label: 'Needs attention', dot: 'bg-red-500', chip: 'bg-red-50 text-red-700 ring-red-600/15' },
  request: { label: 'Request open', dot: 'bg-amber-500', chip: 'bg-amber-50 text-amber-800 ring-amber-600/20' },
  dnd: { label: 'Do not disturb', dot: 'bg-violet-500', chip: 'bg-violet-50 text-violet-700 ring-violet-600/15' },
  occupied: { label: 'Occupied', dot: 'bg-emerald-500', chip: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15' },
  vacant: { label: 'Vacant', dot: 'bg-sky-500', chip: 'bg-sky-50 text-sky-700 ring-sky-600/15' },
}

/** Works out the board status for a room summary from the API. */
export function roomStatusOf(room) {
  const st = String(room?.status || '').toLowerCase()
  if (ROOM_STATUS[st]) return st
  if (room?.openAlerts > 0) return 'alert'
  if (room?.openRequests > 0) return 'request'
  if (room?.dnd) return 'dnd'
  if (room?.occupied) return 'occupied'
  return 'vacant'
}

export function StatusChip({ status, className = '' }) {
  const meta = ROOM_STATUS[status] || ROOM_STATUS.vacant
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold ring-1 ring-inset ${meta.chip} ${className}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  )
}

/** Whether the room's in-room controller is linked, and whether it is reporting. */
export function controllerState(room) {
  const id = room?.hubDeviceId
  const linked = Boolean(id && id !== 'null' && id !== 'undefined' && String(id).trim())
  const online = Boolean(linked && (room.isOnline ?? room.hubOnline))
  return { linked, online }
}

/** Room type / floor may arrive as text or as { id, name } / { name, number } objects, depending on the endpoint. */
const textOf = (v) => (v == null ? '' : typeof v === 'object' ? v.name ?? (v.number != null ? `Floor ${v.number}` : '') : String(v))

/** Label for a room in a <select>: "Room 101 · Standard · Floor 1". Always a string, never an object. */
export function roomOptionLabel(r) {
  const type = textOf(r.roomType ?? r.room_type ?? r.tier)
  const floorRaw = r.floor ?? r.floorName
  const floor = typeof floorRaw === 'object' ? textOf(floorRaw) : floorRaw != null && floorRaw !== '' ? `Floor ${floorRaw}` : ''
  return [roomLabel(r.number), type, floor].filter(Boolean).join(' · ')
}

export const roomLabel = (number) => (String(number ?? '').startsWith('Room') ? String(number) : `Room ${number ?? ''}`)

export const shortDate = (value) =>
  value ? new Date(value).toLocaleDateString([], { month: 'short', day: 'numeric' }) : ''
