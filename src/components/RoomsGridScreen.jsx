import React, { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, ChevronDown, RefreshCw, Plus, Check, BedDouble, X } from 'lucide-react'
import IoTRoomCard from './IoTRoomCard'
import RoomModal from './RoomModal'
import DeleteRoomModal from './DeleteRoomModal'
import roomsService from '../services/roomsService'
import { onSocketEvent } from '../services/socket'
import { ROOM_STATUS, roomStatusOf } from './rooms/roomStatus'

const STATUS_TABS = ['all', 'alert', 'request', 'dnd', 'occupied', 'vacant']

const flattenBoard = (data) =>
  (data?.floors || []).flatMap((f) => (f.rooms || []).map((r) => ({ ...r, floorNumber: f.number, floorName: f.name })))

export default function RoomsGridScreen({ rooms = [], onOpenRoomDetail, onToggleDevice, onRefreshRooms }) {
  const navigate = useNavigate()
  const [liveRooms, setLiveRooms] = useState(rooms)
  const [currency, setCurrency] = useState('NGN')
  const [loading, setLoading] = useState(false)
  const [loaded, setLoaded] = useState(rooms.length > 0)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [floorFilter, setFloorFilter] = useState('all')
  const [roomTypeFilter, setRoomTypeFilter] = useState('all')

  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [roomToEdit, setRoomToEdit] = useState(null)
  const [roomToDelete, setRoomToDelete] = useState(null)
  const [toastMessage, setToastMessage] = useState(null)

  const triggerToast = (msg) => {
    setToastMessage(msg)
    setTimeout(() => setToastMessage(null), 3500)
  }

  // App keeps its own copy of the board (device toggles update it optimistically)
  useEffect(() => {
    if (rooms && rooms.length > 0) setLiveRooms(rooms)
  }, [rooms])

  const fetchBoard = async () => {
    try {
      setLoading(true)
      const data = await roomsService.getRoomBoard()
      if (data?.currency) setCurrency(data.currency)
      const flat = flattenBoard(data)
      if (data?.floors) setLiveRooms(flat)
    } catch (err) {
      console.warn('Could not fetch room board:', err.message)
    } finally {
      setLoading(false)
      setLoaded(true)
    }
  }

  useEffect(() => {
    fetchBoard()
    const unsubRoom = onSocketEvent('board:room', (summary) => {
      setLiveRooms((prev) => prev.map((r) => (r.id === summary.id ? { ...r, ...summary } : r)))
    })
    const unsubRefresh = onSocketEvent('board:refresh', () => fetchBoard())
    return () => {
      unsubRoom()
      unsubRefresh()
    }
  }, [])

  const handleOpenDetail = (room) => {
    onOpenRoomDetail?.(room)
    navigate(`/rooms/${room.id || room.number}`)
  }

  const afterChange = async (msg) => {
    triggerToast(msg)
    await fetchBoard()
    onRefreshRooms?.()
  }

  const handleCreateRoom = async (payload) => {
    const created = await roomsService.createRoom(payload)
    await afterChange(`Room ${created?.number || payload.number} added`)
  }

  const handleUpdateRoom = async (payload) => {
    if (!roomToEdit) return
    const updated = await roomsService.updateRoom(roomToEdit.id, payload)
    await afterChange(`Room ${updated?.number || roomToEdit.number} updated`)
  }

  const handleDeleteRoom = async (roomId) => {
    await roomsService.deleteRoom(roomId)
    await afterChange('Room removed')
  }

  // Filter options come from the rooms themselves
  const floorOptions = useMemo(() => {
    const map = new Map()
    for (const r of liveRooms) {
      const num = r.floor?.number ?? r.floorNumber
      if (num != null && !map.has(String(num))) map.set(String(num), r.floor?.name || r.floorName || `Floor ${num}`)
    }
    return [...map.entries()].sort((a, b) => Number(a[0]) - Number(b[0]))
  }, [liveRooms])

  const typeOptions = useMemo(
    () => [...new Set(liveRooms.map((r) => r.roomType?.name).filter(Boolean))].sort(),
    [liveRooms]
  )

  const counts = useMemo(() => {
    const c = { all: liveRooms.length, alert: 0, request: 0, dnd: 0, occupied: 0, vacant: 0 }
    for (const r of liveRooms) c[roomStatusOf(r)]++
    return c
  }, [liveRooms])

  const occupiedCount = liveRooms.filter((r) => r.occupied).length

  const q = searchQuery.trim().toLowerCase()
  const filteredRooms = liveRooms.filter((r) => {
    if (statusFilter !== 'all' && roomStatusOf(r) !== statusFilter) return false
    if (floorFilter !== 'all' && String(r.floor?.number ?? r.floorNumber) !== floorFilter) return false
    if (roomTypeFilter !== 'all' && r.roomType?.name !== roomTypeFilter) return false
    if (!q) return true
    return [r.number, r.guest?.name, r.roomType?.name].some((v) => String(v || '').toLowerCase().includes(q))
  })

  // Group by floor, keeping the API's most-urgent-first order inside each floor
  const groups = useMemo(() => {
    const map = new Map()
    for (const r of filteredRooms) {
      const num = r.floor?.number ?? r.floorNumber ?? 0
      if (!map.has(num)) map.set(num, { num, name: r.floor?.name || r.floorName || `Floor ${num}`, rooms: [] })
      map.get(num).rooms.push(r)
    }
    return [...map.values()].sort((a, b) => a.num - b.num)
  }, [filteredRooms])

  const filtersActive = statusFilter !== 'all' || floorFilter !== 'all' || roomTypeFilter !== 'all' || q
  const clearFilters = () => {
    setStatusFilter('all')
    setFloorFilter('all')
    setRoomTypeFilter('all')
    setSearchQuery('')
  }

  return (
    <div className="space-y-6">
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-xl bg-[#0B1F3A] text-white shadow-xl text-xs font-semibold">
          <Check className="w-4 h-4 text-[#FED255]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-headline font-bold text-2xl text-[#0B1F3A]">Rooms</h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            {counts.all} rooms · {occupiedCount} occupied · {counts.all - occupiedCount} free
            {counts.alert + counts.request > 0 && (
              <span className="text-[#B45309]"> · {counts.alert + counts.request} need attention</span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchBoard}
            disabled={loading}
            title="Refresh"
            aria-label="Refresh rooms"
            className="h-10 w-10 rounded-xl border border-[#E5E7EB] bg-white text-[#64748B] hover:text-[#0B1F3A] flex items-center justify-center cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="h-10 px-4 rounded-xl text-sm font-semibold text-white bg-[#0B1F3A] hover:bg-[#16335C] flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add room
          </button>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-white rounded-2xl border border-[#E5E7EB] p-2 flex flex-col xl:flex-row xl:items-center gap-2">
        <div className="flex items-center gap-1 overflow-x-auto">
          {STATUS_TABS.map((key) => {
            const active = statusFilter === key
            const meta = ROOM_STATUS[key]
            return (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`h-9 px-3 rounded-lg text-[13px] font-semibold whitespace-nowrap flex items-center gap-2 transition-colors cursor-pointer ${
                  active ? 'bg-[#0B1F3A] text-white' : 'text-[#475569] hover:bg-[#F1F5F9]'
                }`}
              >
                {meta && <span className={`w-2 h-2 rounded-full ${meta.dot}`} />}
                {key === 'all' ? 'All' : meta.label}
                <span className={`text-xs tabular-nums ${active ? 'text-white/70' : 'text-[#94A3B8]'}`}>{counts[key]}</span>
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 xl:ml-auto">
          <div className="relative flex-1 min-w-[200px] xl:w-60 xl:flex-none">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Room, guest or type"
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] text-[13px] outline-none focus:bg-white focus:border-[#0B1F3A]"
            />
          </div>
          <FilterSelect value={floorFilter} onChange={setFloorFilter} allLabel="All floors" options={floorOptions} />
          <FilterSelect
            value={roomTypeFilter}
            onChange={setRoomTypeFilter}
            allLabel="All types"
            options={typeOptions.map((t) => [t, t])}
          />
        </div>
      </div>

      {/* Rooms */}
      {!loaded ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-5">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-[268px] rounded-2xl bg-white border border-[#E5E7EB] animate-pulse" />
          ))}
        </div>
      ) : groups.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-[#CBD5E1] py-16 text-center">
          <BedDouble className="w-8 h-8 text-[#94A3B8] mx-auto" />
          <p className="mt-3 font-semibold text-[#0B1F3A]">{liveRooms.length ? 'No rooms match' : 'No rooms yet'}</p>
          <p className="text-sm text-[#64748B] mt-1">
            {liveRooms.length ? 'Try a different filter or search.' : 'Add your first room to get started.'}
          </p>
          {filtersActive ? (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B1F3A] hover:text-[#B58F1F] cursor-pointer"
            >
              <X className="w-4 h-4" /> Clear filters
            </button>
          ) : null}
        </div>
      ) : (
        groups.map((g) => (
          <section key={g.num} className="space-y-3">
            {groups.length > 1 || floorFilter === 'all' ? (
              <div className="flex items-center gap-3">
                <h2 className="text-sm font-bold text-[#0B1F3A]">{g.name}</h2>
                <span className="text-xs text-[#94A3B8]">
                  {g.rooms.length} room{g.rooms.length === 1 ? '' : 's'}
                </span>
                <div className="flex-1 h-px bg-[#E5E7EB]" />
              </div>
            ) : null}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-5">
              {g.rooms.map((room) => (
                <IoTRoomCard
                  key={room.id}
                  room={room}
                  currency={currency}
                  onOpenDetail={handleOpenDetail}
                  onToggleDevice={onToggleDevice}
                  onEditRoom={setRoomToEdit}
                  onDeleteRoom={setRoomToDelete}
                />
              ))}
            </div>
          </section>
        ))
      )}

      <RoomModal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} onSubmit={handleCreateRoom} />
      <RoomModal isOpen={Boolean(roomToEdit)} onClose={() => setRoomToEdit(null)} onSubmit={handleUpdateRoom} room={roomToEdit} />
      <DeleteRoomModal
        isOpen={Boolean(roomToDelete)}
        onClose={() => setRoomToDelete(null)}
        onConfirm={handleDeleteRoom}
        room={roomToDelete}
      />
    </div>
  )
}

function FilterSelect({ value, onChange, allLabel, options }) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 pl-3 pr-8 rounded-lg border border-[#E5E7EB] bg-white text-[13px] font-medium text-[#334155] appearance-none cursor-pointer outline-none focus:border-[#0B1F3A]"
      >
        <option value="all">{allLabel}</option>
        {options.map(([v, label]) => (
          <option key={v} value={v}>
            {label}
          </option>
        ))}
      </select>
      <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-[#64748B]" />
    </div>
  )
}
