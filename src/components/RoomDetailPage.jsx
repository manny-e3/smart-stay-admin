import React, { useState, useEffect, useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Thermometer,
  Droplets,
  Wind,
  Lightbulb,
  Refrigerator,
  Snowflake,
  Tv,
  Zap,
  Lock,
  Unlock,
  Bell,
  BellOff,
  Crown,
  Sparkles,
  Sun,
  Moon,
  Power,
  PhoneCall,
  Check,
  AlertTriangle,
  Clock,
  RefreshCw,
  Edit3,
  Trash2,
  Camera,
  ChevronLeft,
  ChevronRight,
  ImageIcon,
  Sliders,
  DollarSign,
  Plus,
  Radio,
  Volume2,
  Cpu,
  Gauge,
  Flame,
  Activity,
  Wifi,
  WifiOff,
} from 'lucide-react'
import RoomModal from './RoomModal'
import DeleteRoomModal from './DeleteRoomModal'
import roomsService from '../services/roomsService'
import requestsService from '../services/requestsService'
import deviceService from '../services/deviceService'
import { resolvePhotoUrl } from '../utils/photoUrl'

export default function RoomDetailPage({
  room: propRoom,
  rooms = [],
  onBack,
  onUpdateRoom,
  onToggleDevice,
}) {
  const navigate = useNavigate()
  const { roomId } = useParams()

  const [loading, setLoading] = useState(true)
  const [roomDetail, setRoomDetail] = useState(null)
  const [toastMessage, setToastMessage] = useState(null)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)

  // Direct room device management state
  const [isAddDeviceOpen, setIsAddDeviceOpen] = useState(false)
  const [newDeviceType, setNewDeviceType] = useState('light')
  const [newDeviceName, setNewDeviceName] = useState('')
  const [addingDeviceLoading, setAddingDeviceLoading] = useState(false)

  // Interactive device state
  const [doorLocked, setDoorLocked] = useState(true)
  const [dndActive, setDndActive] = useState(false)
  const [targetTemp, setTargetTemp] = useState(22)
  const [hvacMode, setHvacMode] = useState('cool')
  const [fanSpeed, setFanSpeed] = useState('auto')
  const [devices, setDevices] = useState({
    light: false,
    fridge: false,
    ac: false,
    tv: false,
  })

  const [lightingZones, setLightingZones] = useState({
    master: 85,
    bedside: 40,
    terrace: 60,
    bath: 50,
  })

  const [localDustbinFill, setLocalDustbinFill] = useState(null)
  const [isEditingHub, setIsEditingHub] = useState(false)
  const [hubInput, setHubInput] = useState('')
  const [savingHub, setSavingHub] = useState(false)

  const triggerToast = (msg) => {
    setToastMessage(msg)
    setTimeout(() => setToastMessage(null), 3500)
  }

  // Fetch real room detail from backend: GET /admin/rooms/:roomId
  useEffect(() => {
    async function loadDetail() {
      const idToFetch = roomId || propRoom?.id || propRoom?.number
      if (!idToFetch) return

      try {
        setLoading(true)
        const data = await roomsService.getRoomDetail(idToFetch)
        if (data) {
          setRoomDetail(data)
          setDoorLocked(data.devices?.some((d) => d.type === 'lock' && d.state?.locked !== false))
          setDndActive(Boolean(data.dnd))

          // Initialize AC state from thermostat device if present
          const thermostat = data.devices?.find((d) => d.type === 'thermostat')
          if (thermostat?.state?.setpoint) {
            setTargetTemp(thermostat.state.setpoint)
          }
          if (thermostat?.state?.mode) {
            setHvacMode(thermostat.state.mode)
          }

          // Initialize actuator states
          // Prefer the exact ESP32 relay devices (light-106, ac-106, ...) over older duplicates.
          const relay = (key) => data.devices?.find((d) => d.externalId === `${key}-${data.number}`)
          const lightDev = relay('light') || data.devices?.find((d) => d.type === 'light')
          const acDev = relay('ac') || data.devices?.find((d) => d.type === 'thermostat')
          const tvDev = relay('tv') || data.devices?.find((d) => d.type === 'tv')
          const fridgeDev = relay('fridge') || data.devices?.find((d) => d.externalId?.includes('fridge') || d.name?.toLowerCase().includes('fridge'))

          const isDetailOnline = Boolean(data.isOnline ?? data.hubOnline)
          setDevices({
            light: Boolean(isDetailOnline && (lightDev?.state?.on ?? false)),
            ac: Boolean(isDetailOnline && (acDev?.state?.power ?? acDev?.state?.on ?? false)),
            tv: Boolean(isDetailOnline && (tvDev?.state?.power ?? tvDev?.state?.on ?? false)),
            fridge: Boolean(isDetailOnline && (fridgeDev?.state?.on ?? false)),
          })
        }
      } catch (err) {
        console.warn('Backend room detail fetch error:', err.message)
      } finally {
        setLoading(false)
      }
    }
    loadDetail()
  }, [roomId, propRoom])

  const handleBack = () => {
    if (onBack) onBack()
    else navigate('/rooms')
  }

  // Normalized room data
  const currentRoom = roomDetail || propRoom || {}
  const roomNumber = currentRoom.number
    ? (String(currentRoom.number).startsWith('Room') ? currentRoom.number : `Room ${currentRoom.number}`)
    : `Room ${roomId || '101'}`
  const tierName = currentRoom.roomType?.name || 'Deluxe Luxury Suite'
  const floorName = currentRoom.floor?.name || `Floor ${currentRoom.floor?.number || 1}`
  const isOccupied = Boolean(currentRoom.occupied)
  const isAlert = currentRoom.status === 'alert' || (currentRoom.openAlerts && currentRoom.openAlerts > 0)
  const isDnd = currentRoom.status === 'dnd' || dndActive
  const linkedHubId =
    currentRoom.hubDeviceId ||
    currentRoom.devices?.find((d) => d.capabilities?.hubDeviceId)?.capabilities?.hubDeviceId ||
    null
  const isLinked = Boolean(
    linkedHubId ||
    currentRoom.isLinked ||
    currentRoom.devices?.some((d) => d.capabilities?.hubDeviceId)
  )
  const isHubOnline = Boolean(
    isLinked &&
    (currentRoom.isOnline ?? currentRoom.hubOnline ?? currentRoom.devices?.some((d) => d.online))
  )

  // Visual photo gallery state & URL normalization (must be declared before early returns)
  const [activePhotoIndex, setActivePhotoIndex] = useState(0)

  const photos = useMemo(() => {
    const list = []
    if (Array.isArray(currentRoom.images) && currentRoom.images.length > 0) {
      list.push(...currentRoom.images.filter(Boolean))
    }
    if (currentRoom.imageUrl && !list.includes(currentRoom.imageUrl)) {
      list.unshift(currentRoom.imageUrl)
    }
    if (currentRoom.image && !list.includes(currentRoom.image)) {
      list.push(currentRoom.image)
    }
    if (list.length === 0) {
      list.push('https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=1200&auto=format&fit=crop&q=80')
    }
    return list.map(resolvePhotoUrl)
  }, [currentRoom.images, currentRoom.imageUrl, currentRoom.image])

  // If loading room detail
  if (loading && !roomDetail) {
    return (
      <div className="bg-white rounded-2xl p-12 border border-[#E5E7EB] text-center max-w-lg mx-auto">
        <div className="w-8 h-8 border-2 border-[#C9A227] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <h3 className="font-bold text-base text-[#0B1F3A]">Loading Suite Telemetry...</h3>
        <p className="text-xs text-[#64748B] mt-1">Reading IoT mesh endpoints from hotel server</p>
      </div>
    )
  }

  const toggleDevice = (key) => {
    if (!linkedHubId) {
      triggerToast('Device is not linked')
      return
    }
    if (!isHubOnline) {
      triggerToast('Device is offline (Hardware not transmitting)')
      return
    }
    setDevices((prev) => {
      const updated = { ...prev, [key]: !prev[key] }
      triggerToast(`${key.toUpperCase()} turned ${updated[key] ? 'ON' : 'OFF'}`)
      if (onToggleDevice && currentRoom.id) {
        onToggleDevice(currentRoom.id, key)
      }
      return updated
    })
  }

  const toggleDoorLock = () => {
    const newState = !doorLocked
    setDoorLocked(newState)
    triggerToast(newState ? 'Door Lock Engaged Securely' : 'Smart Deadbolt Disengaged (Door Unlocked)')
  }

  const toggleDnd = () => {
    const newState = !dndActive
    setDndActive(newState)
    triggerToast(newState ? 'Privacy Mode: Do Not Disturb Enabled' : 'Do Not Disturb Disabled')
  }

  const setLightingScene = (scene) => {
    if (scene === 'relaxation') {
      setLightingZones({ master: 35, bedside: 20, terrace: 40, bath: 30 })
      triggerToast('Ambience Scene: Relaxation Activated')
    } else if (scene === 'turndown') {
      setLightingZones({ master: 15, bedside: 30, terrace: 10, bath: 15 })
      triggerToast('Ambience Scene: Evening Turndown Activated')
    } else if (scene === 'full') {
      setLightingZones({ master: 100, bedside: 100, terrace: 100, bath: 100 })
      triggerToast('Ambience Scene: Full Illumination Activated')
    } else {
      setLightingZones({ master: 0, bedside: 0, terrace: 0, bath: 0 })
      triggerToast('All Suite Lights Switched OFF')
    }
  }

  const handleUpdateRoomDetail = async (payload) => {
    const id = currentRoom.id || roomId
    await roomsService.updateRoom(id, payload)
    if (onUpdateRoom) {
      onUpdateRoom(id, payload)
    }
    triggerToast('Suite specifications updated successfully')
    const refreshed = await roomsService.getRoomDetail(id)
    if (refreshed) setRoomDetail(refreshed)
  }

  const handleDeleteRoomDetail = async () => {
    const id = currentRoom.id || roomId
    await roomsService.deleteRoom(id)
    triggerToast('Suite removed from hotel inventory')
    navigate('/rooms')
  }

  // Direct device management handlers
  const handleDirectAddDevice = async (e) => {
    e.preventDefault()
    const trimmed = newDeviceName.trim()
    if (!trimmed) {
      triggerToast('Please enter a device label')
      return
    }
    const id = currentRoom.id || roomId
    try {
      setAddingDeviceLoading(true)
      await roomsService.addRoomDevice(id, {
        name: trimmed,
        type: newDeviceType,
        online: true,
      })
      triggerToast(`Device "${trimmed}" attached to suite!`)
      setNewDeviceName('')
      setIsAddDeviceOpen(false)
      const refreshed = await roomsService.getRoomDetail(id)
      if (refreshed) setRoomDetail(refreshed)
    } catch (err) {
      triggerToast(err.message || 'Failed to attach device')
    } finally {
      setAddingDeviceLoading(false)
    }
  }

  const handleDirectDeleteDevice = async (deviceId, deviceName) => {
    const id = currentRoom.id || roomId
    try {
      await roomsService.deleteRoomDevice(id, deviceId)
      triggerToast(`Device "${deviceName}" unlinked from suite`)
      const refreshed = await roomsService.getRoomDetail(id)
      if (refreshed) setRoomDetail(refreshed)
    } catch (err) {
      triggerToast(err.message || 'Failed to remove device')
    }
  }

  const handleDirectToggleDevice = async (dev) => {
    const id = currentRoom.id || roomId
    try {
      const currentActive = dev.isActive !== false && dev.is_active !== false
      const newActive = !currentActive
      await roomsService.updateRoomDevice(id, dev.id, { isActive: newActive })
      triggerToast(`Device "${dev.name}" ${newActive ? 'activated' : 'muted'}`)
      const refreshed = await roomsService.getRoomDetail(id)
      if (refreshed) setRoomDetail(refreshed)
    } catch (err) {
      triggerToast(err.message || 'Failed to update device state')
    }
  }

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-6 right-6 z-50 px-4 py-2.5 rounded-xl bg-[#0B1F3A] text-white text-xs font-semibold shadow-xl border border-white/20 animate-fade-in flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-[#C9A227]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Urgent Smoke Alert Banner */}
      {(currentRoom.smokeAlert || (currentRoom.smokeValue && currentRoom.smokeValue > 1800)) && (
        <div className="p-4 rounded-2xl bg-red-600 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg animate-pulse border-2 border-red-400">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-white/20 text-white shrink-0">
              <Flame className="w-6 h-6 text-white" />
            </div>
            <div>
              <h4 className="font-bold text-sm tracking-wider uppercase flex items-center gap-2">
                <span>CRITICAL HAZARD: SMOKE / GAS DETECTED</span>
                <span className="px-2 py-0.5 rounded-full bg-white text-red-700 text-[10px] font-extrabold uppercase">
                  Smoke Detector Triggered
                </span>
              </h4>
              <p className="text-xs text-red-100 mt-0.5">
                Hazard detection in {roomNumber}. Sensor Reading: {currentRoom.smokeValue || 2150} (Threshold: 1800). Local hardware siren & red LED strobe active.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => triggerToast(`Emergency protocol initiated for ${roomNumber}`)}
            className="px-4 py-2 rounded-xl bg-white text-red-700 text-xs font-bold hover:bg-red-50 transition-colors cursor-pointer shrink-0 shadow-xs"
          >
            Dispatch Emergency Response
          </button>
        </div>
      )}

      {/* Top Breadcrumb & Action Bar */}
      <div className="bg-white rounded-2xl p-5 border border-[#E5E7EB] shadow-[0_2px_8px_-2px_rgba(11,31,58,0.04)] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button
            onClick={handleBack}
            className="h-9 px-3.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F9F9F7] text-xs font-bold text-[#0B1F3A] flex items-center gap-2 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Rooms Grid</span>
          </button>

          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="font-headline font-bold text-xl text-[#0B1F3A]">
                {roomNumber}
              </h1>
              <span className="text-xs text-[#64748B]">•</span>
              <span className="text-sm font-semibold text-[#0B1F3A]">
                {tierName}
              </span>
              {(currentRoom.basePrice !== undefined && currentRoom.basePrice !== null) ||
              (currentRoom.price !== undefined && currentRoom.price !== null) ||
              (currentRoom.base_price !== undefined && currentRoom.base_price !== null) ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#C9A227]/15 text-[#0B1F3A] font-bold text-xs border border-[#C9A227]/30">
                  <DollarSign className="w-3.5 h-3.5 text-[#C9A227]" />
                  <span>
                    ${Number(currentRoom.basePrice ?? currentRoom.price ?? currentRoom.base_price).toFixed(0)}
                  </span>
                  <span className="text-[10px] text-[#64748B] font-normal">/ night</span>
                </span>
              ) : null}
              <span
                className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                  isAlert
                    ? 'bg-[#FEE2E2] text-[#DC2626]'
                    : isOccupied
                    ? 'bg-[#DCFCE7] text-[#15803D]'
                    : 'bg-[#DBEAFE] text-[#1D4ED8]'
                }`}
              >
                {currentRoom.status || (isOccupied ? 'Occupied' : 'Vacant')}
              </span>
            </div>
            <p className="text-xs text-[#64748B] mt-0.5">
              {floorName} • Telemetry Active • Device ID: {currentRoom.id || roomId}
            </p>
          </div>
        </div>

        {/* Quick Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={toggleDoorLock}
            className={`h-9 px-3.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
              doorLocked
                ? 'bg-white border-[#E5E7EB] text-[#0B1F3A] hover:bg-[#F9F9F7]'
                : 'bg-[#FEE2E2] border-[#FCA5A5] text-[#DC2626]'
            }`}
          >
            {doorLocked ? (
              <>
                <Lock className="w-3.5 h-3.5 text-[#16A34A]" />
                <span>Door Locked</span>
              </>
            ) : (
              <>
                <Unlock className="w-3.5 h-3.5 text-[#DC2626]" />
                <span>Door Unlocked</span>
              </>
            )}
          </button>

          <button
            onClick={toggleDnd}
            className={`h-9 px-3.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
              dndActive
                ? 'bg-[#FEF3C7] border-[#FCD34D] text-[#B45309]'
                : 'bg-white border-[#E5E7EB] text-[#0B1F3A] hover:bg-[#F9F9F7]'
            }`}
          >
            {dndActive ? (
              <>
                <BellOff className="w-3.5 h-3.5 text-[#B45309]" />
                <span>DND Active</span>
              </>
            ) : (
              <>
                <Bell className="w-3.5 h-3.5 text-[#64748B]" />
                <span>Privacy Off</span>
              </>
            )}
          </button>

          <button
            onClick={() => triggerToast(`Front Desk alerted for ${roomNumber}`)}
            className="h-9 px-4 rounded-lg bg-[#C9A227] hover:bg-[#B58F1F] text-xs font-bold text-white flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <PhoneCall className="w-3.5 h-3.5" />
            <span>Notify Concierge</span>
          </button>

          <button
            type="button"
            onClick={() => setIsEditModalOpen(true)}
            className="h-9 px-3.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F9F9F7] text-xs font-semibold text-[#0B1F3A] flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Edit suite specifications"
          >
            <Edit3 className="w-3.5 h-3.5 text-[#C9A227]" />
            <span>Edit Suite</span>
          </button>

          <button
            type="button"
            onClick={() => setIsDeleteModalOpen(true)}
            className="h-9 px-3.5 rounded-lg border border-[#FCA5A5] bg-[#FEE2E2] hover:bg-red-100 text-xs font-semibold text-[#DC2626] flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Delete suite"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete</span>
          </button>
        </div>
      </div>

      {/* Suite Photography & Visual Gallery Card */}
      <div className="bg-white rounded-2xl p-5 border border-[#E5E7EB] shadow-[0_2px_8px_-2px_rgba(11,31,58,0.04)] overflow-hidden">
        <div className="flex items-center justify-between pb-3 border-b border-[#F1F5F9] mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#0B1F3A]/5 border border-[#E5E7EB] flex items-center justify-center">
              <Camera className="w-4 h-4 text-[#C9A227]" />
            </div>
            <div>
              <h3 className="font-headline font-bold text-base text-[#0B1F3A]">
                Suite Visual Gallery
              </h3>
              <p className="text-xs text-[#64748B]">
                {photos.length} Photo{photos.length > 1 ? 's' : ''} attached to this unit
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsEditModalOpen(true)}
            className="h-8 px-3 rounded-lg border border-[#E5E7EB] bg-[#F9F9F7] hover:bg-white text-xs font-bold text-[#0B1F3A] flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
          >
            <Edit3 className="w-3.5 h-3.5 text-[#C9A227]" />
            <span>Add / Manage Pictures</span>
          </button>
        </div>

        {/* Hero Photo with navigation */}
        <div className="relative rounded-xl overflow-hidden aspect-21/9 bg-[#0B1F3A]/5 border border-[#E5E7EB] group max-h-[380px]">
          <img
            src={resolvePhotoUrl(photos[activePhotoIndex] || photos[0])}
            alt={`${roomNumber} view ${activePhotoIndex + 1}`}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-102"
            onError={(e) => {
              e.target.src = 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=1200&auto=format&fit=crop&q=80'
            }}
          />

          {/* Photo Counter Pill */}
          <div className="absolute bottom-3 left-3 px-3 py-1 rounded-full bg-black/70 backdrop-blur-xs text-white text-xs font-semibold flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#C9A227]" />
            <span>Photo {activePhotoIndex + 1} of {photos.length}</span>
          </div>

          {/* Previous / Next buttons if multiple photos */}
          {photos.length > 1 && (
            <div className="absolute inset-y-0 inset-x-2 flex items-center justify-between pointer-events-none">
              <button
                type="button"
                onClick={() => setActivePhotoIndex((prev) => (prev > 0 ? prev - 1 : photos.length - 1))}
                className="pointer-events-auto p-2 rounded-full bg-black/50 hover:bg-black/80 text-white transition-colors cursor-pointer"
                aria-label="Previous photo"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setActivePhotoIndex((prev) => (prev < photos.length - 1 ? prev + 1 : 0))}
                className="pointer-events-auto p-2 rounded-full bg-black/50 hover:bg-black/80 text-white transition-colors cursor-pointer"
                aria-label="Next photo"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Thumbnail Strip */}
        {photos.length > 1 && (
          <div className="flex items-center gap-2.5 mt-3 overflow-x-auto pb-1">
            {photos.map((p, idx) => (
              <button
                key={`${p}-${idx}`}
                type="button"
                onClick={() => setActivePhotoIndex(idx)}
                className={`relative w-24 h-15 rounded-lg overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                  activePhotoIndex === idx
                    ? 'border-[#C9A227] shadow-sm scale-102 ring-2 ring-[#C9A227]/30'
                    : 'border-[#E5E7EB] opacity-70 hover:opacity-100'
                }`}
              >
                <img
                  src={resolvePhotoUrl(p)}
                  alt={`Thumbnail ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Detail Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column (7 cols): Climate Controller & Architectural Lighting */}
        <div className="lg:col-span-7 space-y-6">
          {/* Climate Controller */}
          <div className="bg-white rounded-2xl p-4 sm:p-6 border border-[#E5E7EB] shadow-[0_2px_8px_-2px_rgba(11,31,58,0.04)]">
            <div className="flex items-center justify-between pb-3 border-b border-[#F1F5F9] mb-5 gap-3">
              <div className="min-w-0">
                <h3 className="font-headline font-bold text-base text-[#0B1F3A] truncate">
                  Precision Climate & HVAC Control
                </h3>
                <p className="text-xs text-[#64748B] truncate sm:whitespace-normal">
                  Smart thermostat integrated via hotel BACnet / Zigbee adapter
                </p>
              </div>

              <span className={`shrink-0 text-xs font-bold px-2.5 py-1 rounded-full flex items-center gap-1.5 ${
                linkedHubId
                  ? 'bg-[#ECFDF5] text-[#059669]'
                  : 'bg-slate-100 text-slate-500 border border-slate-200'
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${
                  linkedHubId ? 'bg-[#10B981] animate-pulse' : 'bg-slate-400'
                }`} />
                <span>{linkedHubId ? 'Adapter Online' : 'Adapter Offline'}</span>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
              {/* Dial Representation */}
              <div className="sm:col-span-5 flex flex-col items-center justify-center p-6 bg-[#F9F9F7] rounded-2xl border border-[#E5E7EB]">
                <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider mb-1">
                  Target Setpoint
                </span>
                <div className="font-headline font-bold text-4xl text-[#0B1F3A] tracking-tight">
                  {targetTemp}°C
                </div>
                <div className="text-[11px] text-[#64748B] mt-1">
                  Ambient: {linkedHubId && currentRoom.temp !== undefined && currentRoom.temp !== null ? `${Number(currentRoom.temp).toFixed(1)}°C` : '--'}
                </div>

                <div className="flex items-center gap-3 mt-4">
                  <button
                    onClick={() => {
                      const newT = Math.max(18, targetTemp - 0.5)
                      setTargetTemp(newT)
                      triggerToast(`Setpoint lowered to ${newT}°C`)
                    }}
                    className="w-8 h-8 rounded-lg bg-white border border-[#E5E7EB] text-[#0B1F3A] font-bold hover:bg-[#F4F4F2] cursor-pointer"
                  >
                    -
                  </button>
                  <button
                    onClick={() => {
                      const newT = Math.min(28, targetTemp + 0.5)
                      setTargetTemp(newT)
                      triggerToast(`Setpoint raised to ${newT}°C`)
                    }}
                    className="w-8 h-8 rounded-lg bg-white border border-[#E5E7EB] text-[#0B1F3A] font-bold hover:bg-[#F4F4F2] cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Environmental Telemetry */}
              <div className="sm:col-span-7 space-y-2.5">
                <div className="p-3 rounded-xl bg-[#F9F9F7] border border-[#E5E7EB] flex items-center justify-between">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="p-2 rounded-lg bg-[#DBEAFE] text-[#2563EB] shrink-0">
                      <Droplets className="w-4 h-4" />
                    </div>
                    <span className="text-xs font-bold text-[#0B1F3A] truncate">Relative Humidity</span>
                  </div>
                  <span className="text-sm font-bold text-[#0B1F3A] shrink-0 pl-2">
                    {linkedHubId && currentRoom.humidity !== undefined && currentRoom.humidity !== null ? `${Number(currentRoom.humidity).toFixed(0)}%` : '--'}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-[#F9F9F7] border border-[#E5E7EB] flex items-center justify-between">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="p-2 rounded-lg bg-[#CCFBF1] text-[#0D9488] shrink-0">
                      <Wind className="w-4 h-4" />
                    </div>
                    <span className="text-xs font-bold text-[#0B1F3A] truncate">Indoor Air Quality</span>
                  </div>
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full shrink-0 ${
                    !linkedHubId || !isHubOnline || !currentRoom.iaq
                      ? 'bg-slate-100 text-slate-500 border border-slate-200'
                      : String(currentRoom.iaq || '').toLowerCase().includes('poor')
                      ? 'bg-[#FEE2E2] text-[#DC2626]'
                      : 'bg-[#DCFCE7] text-[#15803D]'
                  }`}>
                    {/* Only show a rating the sensor actually reported; never a made-up default. */}
                    {!linkedHubId ? 'OFFLINE' : isHubOnline && currentRoom.iaq ? currentRoom.iaq : '--'}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-[#F9F9F7] border border-[#E5E7EB] flex items-center justify-between">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="p-2 rounded-lg bg-[#FEF3C7] text-[#D97706] shrink-0">
                      <Gauge className="w-4 h-4" />
                    </div>
                    <span className="text-xs font-bold text-[#0B1F3A] truncate">Barometric Pressure</span>
                  </div>
                  <span className="text-sm font-bold text-[#0B1F3A] shrink-0 pl-2">
                    {linkedHubId && currentRoom.pressure ? `${Number(currentRoom.pressure).toFixed(1)} hPa` : '--'}
                  </span>
                </div>
              </div>
            </div>

            {/* Modes & Fan Speed */}
            <div className="mt-6 pt-5 border-t border-[#F1F5F9] grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider block mb-2">
                  Operating Mode:
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {['cool', 'heat', 'eco', 'auto'].map((m) => (
                    <button
                      key={m}
                      onClick={() => {
                        if (!linkedHubId) {
                          triggerToast('Device is not linked')
                          return
                        }
                        setHvacMode(m)
                        triggerToast(`HVAC Mode set to ${m.toUpperCase()}`)
                      }}
                      className={`py-2 rounded-lg text-xs font-bold capitalize transition-colors cursor-pointer ${
                        hvacMode === m
                          ? 'bg-[#0B1F3A] text-white shadow-xs'
                          : 'bg-[#F4F4F2] text-[#64748B] hover:text-[#0B1F3A]'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider block mb-2">
                  Airflow Speed:
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {['low', 'med', 'high', 'auto'].map((f) => (
                    <button
                      key={f}
                      onClick={() => {
                        if (!linkedHubId) {
                          triggerToast('Device is not linked')
                          return
                        }
                        setFanSpeed(f)
                        triggerToast(`Airflow set to ${f.toUpperCase()}`)
                      }}
                      className={`py-2 rounded-lg text-xs font-bold capitalize transition-colors cursor-pointer ${
                        fanSpeed === f
                          ? 'bg-[#C9A227] text-white shadow-xs'
                          : 'bg-[#F4F4F2] text-[#64748B] hover:text-[#0B1F3A]'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Smart Dustbin & Waste Telemetry Card */}
          {(() => {
            const dustbinDevice = currentRoom.devices?.find(
              (d) =>
                d.externalId?.includes('dustbin') ||
                d.externalId?.includes('bin-waste') ||
                d.name?.toLowerCase().includes('dustbin')
            )
            const liveFill = isHubOnline
              ? (currentRoom.dustbinFill ?? dustbinDevice?.state?.fillPercentage ?? dustbinDevice?.state?.fillLevel ?? null)
              : null
            const liveDistance = isHubOnline
              ? (currentRoom.dustbinDistance ?? dustbinDevice?.state?.distanceCm ?? null)
              : null
            const liveLevel = isHubOnline
              ? (currentRoom.dustbinLevel ?? dustbinDevice?.state?.wasteLevelCm ?? null)
              : null
            const currentDustbinFill = localDustbinFill !== null ? localDustbinFill : liveFill
            const hasReading = currentDustbinFill != null
            const isDustbinFull = hasReading && (currentDustbinFill >= 75 || currentRoom.dustbinFull)
            const isCriticalFull = hasReading && currentDustbinFill >= 95

            return (
              <div className="bg-white rounded-2xl p-4 sm:p-6 border border-[#E5E7EB] shadow-[0_2px_8px_-2px_rgba(11,31,58,0.04)]">
                <div className="flex items-center justify-between pb-3 border-b border-[#F1F5F9] mb-4">
                  <div className="flex items-center gap-2.5">
                    <div className={`p-2 rounded-xl ${
                      !hasReading
                        ? 'bg-slate-100 text-slate-400'
                        : isCriticalFull
                        ? 'bg-[#FEE2E2] text-[#DC2626]'
                        : isDustbinFull
                        ? 'bg-[#FEF3C7] text-[#D97706]'
                        : 'bg-[#ECFDF5] text-[#059669]'
                    }`}>
                      <Trash2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-headline font-bold text-base text-[#0B1F3A]">
                        Smart Dustbin & Waste Telemetry
                      </h3>
                      <p className="text-xs text-[#64748B]">
                        Ultrasonic fill sensor ({dustbinDevice?.externalId || `sensor-dustbin-${roomNumber}`})
                      </p>
                    </div>
                  </div>

                  <span
                    className={`text-xs font-bold px-2.5 py-1 rounded-full flex items-center gap-1.5 ${
                      !hasReading
                        ? 'bg-slate-100 text-slate-500'
                        : isCriticalFull
                        ? 'bg-[#FEE2E2] text-[#DC2626] animate-pulse'
                        : isDustbinFull
                        ? 'bg-[#FEF3C7] text-[#B45309]'
                        : 'bg-[#ECFDF5] text-[#059669]'
                    }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${
                      !hasReading
                        ? 'bg-slate-400'
                        : isCriticalFull
                        ? 'bg-[#DC2626]'
                        : isDustbinFull
                        ? 'bg-[#D97706]'
                        : 'bg-[#10B981]'
                    }`} />
                    <span>
                      {!hasReading
                        ? 'Sensor Offline'
                        : isCriticalFull
                        ? 'Bin Full (>=95%)'
                        : isDustbinFull
                        ? 'Almost Full (>=75%)'
                        : 'Optimal Capacity'}
                    </span>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
                  {/* Fill Level Gauge */}
                  <div className="sm:col-span-5 flex flex-col items-center justify-center p-6 bg-[#F9F9F7] rounded-2xl border border-[#E5E7EB]">
                    <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider mb-1">
                      Waste Fill Capacity
                    </span>
                    <div className={`font-headline font-bold text-4xl tracking-tight ${
                      !hasReading
                        ? 'text-slate-400'
                        : isCriticalFull
                        ? 'text-[#DC2626]'
                        : isDustbinFull
                        ? 'text-[#B45309]'
                        : 'text-[#0B1F3A]'
                    }`}>
                      {hasReading ? `${Number(currentDustbinFill).toFixed(1)}%` : '--%'}
                    </div>
                    <div className="w-full bg-[#E5E7EB] h-2.5 rounded-full overflow-hidden mt-3">
                      <div
                        className={`h-full transition-all duration-500 ${
                          !hasReading
                            ? 'bg-slate-300'
                            : isCriticalFull
                            ? 'bg-[#DC2626]'
                            : isDustbinFull
                            ? 'bg-[#F59E0B]'
                            : 'bg-[#10B981]'
                        }`}
                        style={{ width: `${hasReading ? Math.min(100, Math.max(0, Number(currentDustbinFill))) : 0}%` }}
                      />
                    </div>
                    <div className="text-[10px] text-[#64748B] mt-2 font-mono">
                      Alert: 75% • Height: 300 cm • Full: 30 cm
                    </div>
                  </div>

                  {/* Real Ultrasonic Telemetry & Actions */}
                  <div className="sm:col-span-7 space-y-3">
                    <div className="p-3.5 rounded-xl bg-[#F9F9F7] border border-[#E5E7EB] flex items-center justify-between">
                      <span className="text-xs font-bold text-[#0B1F3A]">Ultrasonic Sensor:</span>
                      <span className={`text-xs font-bold ${hasReading ? 'text-[#059669]' : 'text-slate-500'}`}>
                        {hasReading ? 'Online (HC-SR04 Live)' : !isHubOnline ? 'Hub Offline' : 'Waiting for echo'}
                      </span>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[#F9F9F7] border border-[#E5E7EB] flex items-center justify-between">
                      <span className="text-xs font-bold text-[#0B1F3A]">Measured Clearance / Level:</span>
                      <span className="text-xs font-mono font-semibold text-[#0B1F3A]">
                        {liveDistance != null ? `${Number(liveDistance).toFixed(1)} cm` : '-- cm'} free • {liveLevel != null ? `${Number(liveLevel).toFixed(1)} cm` : '-- cm'} waste
                      </span>
                    </div>

                    <div className="pt-2 flex items-center gap-3">
                      <button
                        onClick={() => {
                          setLocalDustbinFill(null)
                          triggerToast(`Room ${roomNumber} Smart Dustbin synced to live sensor reading.`)
                        }}
                        className="btn-secondary text-xs flex-1 flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Sync Live Sensor</span>
                      </button>

                      {isDustbinFull && (
                        <button
                          onClick={async () => {
                            try {
                              await requestsService.createRequest({
                                roomId: currentRoom.id,
                                category: 'housekeeping',
                                description: `Automated: Suite ${roomNumber} Smart Dustbin reached ${Number(currentDustbinFill).toFixed(1)}% capacity. Please empty.`,
                                priority: 'urgent',
                              })
                              triggerToast(`Housekeeping porter dispatched for Room ${roomNumber}!`)
                            } catch (e) {
                              triggerToast('Porter dispatch error')
                            }
                          }}
                          className="btn-primary text-xs flex-1 flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Dispatch Porter</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )
          })()}

          {/* Architectural Lighting Scenes */}
          <div className="bg-white rounded-2xl p-4 sm:p-6 border border-[#E5E7EB] shadow-[0_2px_8px_-2px_rgba(11,31,58,0.04)]">
            <div className="flex items-center justify-between pb-3 border-b border-[#F1F5F9] mb-4">
              <h3 className="font-headline font-bold text-base text-[#0B1F3A]">
                Architectural Lighting Zones & Scenes
              </h3>
              <span className="text-xs text-[#64748B]">Direct IoT Dimmer Mesh</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                onClick={() => {
                  if (!linkedHubId) {
                    triggerToast('Device is not linked')
                    return
                  }
                  setLightingScene('relaxation')
                }}
                className="p-3 rounded-xl border border-[#E5E7EB] bg-[#F9F9F7] hover:bg-[#F4F4F2] text-left transition-colors cursor-pointer"
              >
                <Sun className="w-4 h-4 text-[#F59E0B] mb-1" />
                <div className="text-xs font-bold text-[#0B1F3A]">Relaxation</div>
                <div className="text-[10px] text-[#64748B]">Warm 2400K</div>
              </button>

              <button
                onClick={() => {
                  if (!linkedHubId) {
                    triggerToast('Device is not linked')
                    return
                  }
                  setLightingScene('turndown')
                }}
                className="p-3 rounded-xl border border-[#E5E7EB] bg-[#F9F9F7] hover:bg-[#F4F4F2] text-left transition-colors cursor-pointer"
              >
                <Moon className="w-4 h-4 text-[#818CF8] mb-1" />
                <div className="text-xs font-bold text-[#0B1F3A]">Turndown</div>
                <div className="text-[10px] text-[#64748B]">Night Dim 15%</div>
              </button>

              <button
                onClick={() => {
                  if (!linkedHubId) {
                    triggerToast('Device is not linked')
                    return
                  }
                  setLightingScene('full')
                }}
                className="p-3 rounded-xl border border-[#E5E7EB] bg-[#F9F9F7] hover:bg-[#F4F4F2] text-left transition-colors cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[#C9A227] mb-1" />
                <div className="text-xs font-bold text-[#0B1F3A]">Full Bright</div>
                <div className="text-[10px] text-[#64748B]">100% Lumens</div>
              </button>

              <button
                onClick={() => {
                  if (!linkedHubId) {
                    triggerToast('Device is not linked')
                    return
                  }
                  setLightingScene('off')
                }}
                className="p-3 rounded-xl border border-[#E5E7EB] bg-[#F9F9F7] hover:bg-[#F4F4F2] text-left transition-colors cursor-pointer"
              >
                <Power className="w-4 h-4 text-[#EF4444] mb-1" />
                <div className="text-xs font-bold text-[#0B1F3A]">All Off</div>
                <div className="text-[10px] text-[#64748B]">Power Standby</div>
              </button>
            </div>
          </div>

          {/* Energy & Power Management (Smart Meter & Smoke Safety) */}
          <div className="bg-white rounded-2xl p-4 sm:p-6 border border-[#E5E7EB] shadow-[0_2px_8px_-2px_rgba(11,31,58,0.04)]">
            <div className="flex items-center justify-between pb-3 border-b border-[#F1F5F9] mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#FEF3C7] text-[#D97706] flex items-center justify-center">
                  <Zap className="w-4 h-4 text-[#D97706]" />
                </div>
                <h3 className="font-headline font-bold text-base text-[#0B1F3A]">
                  Energy & Real-Time Power Telemetry
                </h3>
              </div>

              <span className={`text-xs font-bold px-2.5 py-1 rounded-full flex items-center gap-1.5 shrink-0 ${
                isHubOnline
                  ? 'bg-[#ECFDF5] text-[#059669]'
                  : 'bg-slate-100 text-slate-500 border border-slate-200'
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${
                  isHubOnline ? 'bg-[#10B981] animate-pulse' : 'bg-slate-400'
                }`} />
                <span>{isHubOnline ? 'Smart Meter Live' : isLinked ? 'Smart Meter (Offline)' : 'Smart Meter (Unlinked)'}</span>
              </span>
            </div>

            {/* 4-Metric Grid: Watts, kWh, Voltage, Current */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
              <div className="p-3.5 rounded-xl bg-[#F9F9F7] border border-[#E5E7EB]">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider">
                    Active Power
                  </span>
                  <Zap className="w-3.5 h-3.5 text-[#F59E0B]" />
                </div>
                <div className="text-base font-bold text-[#0B1F3A]">
                  {isHubOnline && currentRoom.power != null ? `${Number(currentRoom.power).toFixed(1)} W` : '-- W'}
                </div>
                <div className="text-[10px] text-[#64748B] mt-0.5">Real-time load</div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F9F9F7] border border-[#E5E7EB]">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider">
                    24h Energy
                  </span>
                  <Activity className="w-3.5 h-3.5 text-[#2563EB]" />
                </div>
                <div className="text-base font-bold text-[#0B1F3A]">
                  {isHubOnline && currentRoom.energy24h != null ? `${Number(currentRoom.energy24h).toFixed(2)} kWh` : '-- kWh'}
                </div>
                <div className="text-[10px] text-[#64748B] mt-0.5">Cumulative kWh</div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F9F9F7] border border-[#E5E7EB]">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider">
                    AC Voltage
                  </span>
                  <Cpu className="w-3.5 h-3.5 text-[#7C3AED]" />
                </div>
                <div className="text-base font-bold text-[#0B1F3A]">
                  {isHubOnline && currentRoom.voltage != null ? `${Number(currentRoom.voltage).toFixed(1)} V` : '-- V'}
                </div>
                <div className="text-[10px] text-[#64748B] mt-0.5">Grid potential</div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F9F9F7] border border-[#E5E7EB]">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider">
                    AC Current
                  </span>
                  <Gauge className="w-3.5 h-3.5 text-[#0D9488]" />
                </div>
                <div className="text-base font-bold text-[#0B1F3A]">
                  {isHubOnline && currentRoom.current != null ? `${Number(currentRoom.current).toFixed(2)} A` : '-- A'}
                </div>
                <div className="text-[10px] text-[#64748B] mt-0.5">Phase draw</div>
              </div>
            </div>

            {/* Smoke Detector Safety Status Bar */}
            <div className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs ${
              !isHubOnline
                ? 'bg-[#F9F9F7] border-[#E5E7EB] text-[#64748B]'
                : currentRoom.smokeAlert || (currentRoom.smokeValue && currentRoom.smokeValue > 1800)
                ? 'bg-[#FEE2E2] border-[#FECACA] text-[#DC2626] font-bold animate-pulse'
                : 'bg-[#F9F9F7] border-[#E5E7EB] text-[#0B1F3A]'
            }`}>
              <div className="flex items-center gap-2">
                <Flame className={`w-4 h-4 shrink-0 ${
                  !isHubOnline
                    ? 'text-slate-400'
                    : currentRoom.smokeAlert || (currentRoom.smokeValue && currentRoom.smokeValue > 1800)
                    ? 'text-[#DC2626]'
                    : 'text-[#059669]'
                }`} />
                <span>
                  {!linkedHubId
                    ? 'Smoke Detector: Sensor Offline (Controller Unlinked)'
                    : !isHubOnline
                    ? 'Smoke Detector: Offline (Waiting for hardware)'
                    : currentRoom.smokeAlert || (currentRoom.smokeValue && currentRoom.smokeValue > 1800)
                    ? 'Smoke Hazard Triggered: Local siren active!'
                    : 'Smoke Detector: Atmosphere Clear'}
                </span>
              </div>
              <span className="font-mono text-[11px] text-[#64748B] shrink-0">
                Level: {linkedHubId && currentRoom.smokeValue != null ? `${currentRoom.smokeValue} ADC` : '-- ADC'} (Threshold: 1800)
              </span>
            </div>

            {/* Smart Dustbin Capacity Bar */}
            <div className={`mt-2.5 p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs ${
              !isHubOnline || currentRoom.dustbinFill == null
                ? 'bg-[#F9F9F7] border-[#E5E7EB] text-[#64748B]'
                : currentRoom.dustbinFill >= 95
                ? 'bg-[#FEE2E2] border-[#FECACA] text-[#DC2626] font-bold'
                : currentRoom.dustbinFull || currentRoom.dustbinFill >= 75
                ? 'bg-[#FEF3C7] border-[#FDE68A] text-[#B45309] font-semibold'
                : 'bg-[#F9F9F7] border-[#E5E7EB] text-[#0B1F3A]'
            }`}>
              <div className="flex items-center gap-2">
                <Trash2 className={`w-4 h-4 shrink-0 ${
                  !isHubOnline || currentRoom.dustbinFill == null
                    ? 'text-slate-400'
                    : currentRoom.dustbinFill >= 95
                    ? 'text-[#DC2626]'
                    : currentRoom.dustbinFull || currentRoom.dustbinFill >= 75
                    ? 'text-[#D97706]'
                    : 'text-[#059669]'
                }`} />
                <span>
                  {!linkedHubId
                    ? 'Smart Dustbin: Sensor Offline (Controller Unlinked)'
                    : !isHubOnline
                    ? 'Smart Dustbin: Offline (Waiting for hardware)'
                    : currentRoom.dustbinFill == null
                    ? 'Smart Dustbin: No ultrasonic sensor detected'
                    : currentRoom.dustbinFill >= 95
                    ? 'Smart Dustbin: FULL — Empty immediately'
                    : currentRoom.dustbinFull || currentRoom.dustbinFill >= 75
                    ? 'Smart Dustbin: Almost Full — Schedule pickup'
                    : 'Smart Dustbin: Capacity Normal'}
                </span>
              </div>
              <span className="font-mono text-[11px] text-[#64748B] shrink-0">
                Fill: {isHubOnline && currentRoom.dustbinFill != null ? `${Number(currentRoom.dustbinFill).toFixed(1)}%` : '--%'}
                {isHubOnline && currentRoom.dustbinDistance != null ? ` (${currentRoom.dustbinDistance} cm)` : ''}
              </span>
            </div>
          </div>
        </div>

        {/* Right Column (5 cols): Connected Devices & Live Requests/Alerts */}
        <div className="lg:col-span-5 space-y-6">
          {/* Connected Smart Devices Hub */}
          <div className="bg-white rounded-2xl p-4 sm:p-6 border border-[#E5E7EB] shadow-[0_2px_8px_-2px_rgba(11,31,58,0.04)]">
            <div className="flex items-center justify-between pb-3 border-b border-[#F1F5F9] mb-4">
              <div>
                <h3 className="font-headline font-bold text-base text-[#0B1F3A]">
                  Connected Hardware Devices
                </h3>
                <p className="text-xs text-[#64748B]">
                  {currentRoom.devices?.length || 0} units linked to suite
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsAddDeviceOpen(!isAddDeviceOpen)}
                className="h-8 px-2.5 rounded-lg bg-[#0B1F3A] hover:bg-[#16335C] text-white text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer shadow-2xs"
              >
                <Plus className="w-3.5 h-3.5 text-[#C9A227]" />
                <span>{isAddDeviceOpen ? 'Cancel' : 'Add Device'}</span>
              </button>
            </div>

            {/* Master Connected Hardware Controller (Matching Physical Hardware Setup) */}
            {linkedHubId && !isEditingHub ? (
              <div className="mb-4 p-3.5 rounded-xl bg-[#0B1F3A] text-white border border-white/10 shadow-sm flex items-center justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                    isHubOnline
                      ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                      : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                  }`}>
                    {isHubOnline ? (
                      <Wifi className="w-5 h-5 text-emerald-400 animate-pulse" />
                    ) : (
                      <WifiOff className="w-5 h-5 text-amber-300" />
                    )}
                  </div>
                  <div className="truncate">
                    <div className="flex items-center gap-2">
                      <span className="font-headline font-bold text-sm text-white">Room Controller</span>
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wider ${
                        isHubOnline
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}>
                        {isHubOnline ? 'Online' : 'Offline'}
                      </span>
                    </div>
                    <div className="text-xs font-mono text-emerald-300/90 tracking-wide mt-0.5 truncate">
                      {linkedHubId}
                    </div>
                    <div className="text-[10px] text-white/60 mt-0.5">
                      {isHubOnline
                        ? 'Hardware connected & transmitting live telemetry'
                        : 'Controller ID linked • Waiting for physical device to connect'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setHubInput(linkedHubId)
                      setIsEditingHub(true)
                    }}
                    className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                    title="Change Controller Hardware ID"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (window.confirm(`Unlink Room Controller (${linkedHubId}) from this suite?`)) {
                        try {
                          const num = currentRoom.number?.replace?.(/Room\s*/i, '') || currentRoom.number || roomId
                          await deviceService.assignEsp32Hub(num, '')
                          triggerToast('Room Controller unlinked')
                          const refreshed = await roomsService.getRoomDetail(currentRoom.id || roomId)
                          if (refreshed) {
                            setRoomDetail(refreshed)
                            if (onUpdateRoom) onUpdateRoom(refreshed)
                          }
                        } catch (e) {
                          console.error('Unlink error:', e)
                          triggerToast(e?.message || 'Unlink error')
                        }
                      }
                    }}
                    className="p-1.5 rounded-lg text-red-400 hover:text-red-300 hover:bg-red-500/20 transition-colors cursor-pointer"
                    title="Unlink Controller"
                  >
                    <Trash2 className="w-4 h-4 text-red-400" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="mb-4 p-3.5 rounded-xl bg-[#0B1F3A] text-white border border-[#C9A227]/40 shadow-sm space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${linkedHubId ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-300'}`}>
                      {linkedHubId ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-headline font-bold text-sm text-white">Room Controller</span>
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wider ${
                          linkedHubId ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-300'
                        }`}>
                          {linkedHubId ? 'Edit Device ID' : 'Manual Entry Required'}
                        </span>
                      </div>
                      <p className="text-[11px] text-white/70">
                        {linkedHubId
                          ? 'Update the physical controller Device ID for this suite.'
                          : 'No controller assigned yet. Manually enter the Device ID to connect sensors & actuators.'}
                      </p>
                    </div>
                  </div>
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault()
                    const cleanId = hubInput.trim()
                    if (!cleanId && !linkedHubId) return
                    try {
                      setSavingHub(true)
                      const num = currentRoom.number?.replace?.(/Room\s*/i, '') || currentRoom.number || roomId
                      await deviceService.assignEsp32Hub(num, cleanId)
                      triggerToast(cleanId ? `Controller ${cleanId} linked!` : 'Controller unlinked')
                      setIsEditingHub(false)
                      setHubInput('')
                      const refreshed = await roomsService.getRoomDetail(currentRoom.id || roomId)
                      if (refreshed) {
                        setRoomDetail(refreshed)
                        if (onUpdateRoom) onUpdateRoom(refreshed)
                      }
                    } catch (err) {
                      console.error('Failed to save Controller Device ID:', err)
                      triggerToast(err?.message || 'Failed to save Controller Device ID')
                    } finally {
                      setSavingHub(false)
                    }
                  }}
                  className="flex items-center gap-2 pt-1"
                >
                  <input
                    type="text"
                    value={hubInput}
                    onChange={(e) => setHubInput(e.target.value)}
                    placeholder="Enter Device ID (e.g. SMART_98B9E0F90108)"
                    className="hotel-input grow text-xs font-mono py-1.5 px-3 bg-white text-[#0B1F3A] rounded-lg"
                    autoFocus={isEditingHub || !linkedHubId}
                  />
                  <button
                    type="submit"
                    disabled={savingHub || (!hubInput.trim() && !linkedHubId)}
                    className="h-8 px-3 rounded-lg bg-[#C9A227] hover:bg-[#B58F1F] text-[#0B1F3A] text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5 text-[#0B1F3A]" />
                    <span>{savingHub ? 'Saving...' : linkedHubId ? 'Update ID' : 'Link Controller'}</span>
                  </button>
                  {linkedHubId && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditingHub(false)
                        setHubInput('')
                      }}
                      className="h-8 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                </form>
              </div>
            )}

            {/* Direct Inline Add Device Form */}
            {isAddDeviceOpen && (
              <form onSubmit={handleDirectAddDevice} className="p-3.5 rounded-xl bg-[#F9F9F7] border border-[#CBD5E1] space-y-2.5 mb-4 animate-fade-in">
                <span className="text-xs font-bold text-[#0B1F3A] block">
                  Attach Hardware Device to {roomNumber}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <div className="sm:col-span-4">
                    <select
                      value={newDeviceType}
                      onChange={(e) => setNewDeviceType(e.target.value)}
                      className="hotel-input w-full text-xs font-semibold py-1.5 cursor-pointer"
                    >
                      <option value="lock">Door Lock</option>
                      <option value="thermostat">Climate / HVAC</option>
                      <option value="light">Lighting Zone</option>
                      <option value="curtain">Curtain / Drapes</option>
                      <option value="tv">Smart TV</option>
                      <option value="speaker">Audio / Speaker</option>
                      <option value="sensor">Sensor / Dustbin</option>
                      <option value="meter">Power Meter</option>
                      <option value="phone">VoIP Phone</option>
                      <option value="other">Custom IoT</option>
                    </select>
                  </div>
                  <div className="sm:col-span-5">
                    <input
                      type="text"
                      required
                      value={newDeviceName}
                      onChange={(e) => setNewDeviceName(e.target.value)}
                      placeholder="e.g. Balcony Light, Soundbar..."
                      className="hotel-input w-full text-xs py-1.5"
                      autoFocus
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <button
                      type="submit"
                      disabled={addingDeviceLoading}
                      className="w-full h-8 rounded-lg bg-[#0B1F3A] hover:bg-[#16335C] text-white text-xs font-bold flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {addingDeviceLoading ? 'Attaching...' : 'Attach Device'}
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* List Devices from Backend */}
            <div className="space-y-2.5">
              {currentRoom.devices && currentRoom.devices.length > 0 ? (
                currentRoom.devices.map((dev) => (
                  <div
                    key={dev.id}
                    className="p-3 rounded-xl bg-[#F9F9F7] border border-[#E5E7EB] flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-white border border-[#E5E7EB] flex items-center justify-center text-[#0B1F3A] shrink-0">
                        {dev.type === 'lock' ? (
                          <Lock className="w-4 h-4 text-[#16A34A]" />
                        ) : dev.type === 'thermostat' ? (
                          <Snowflake className="w-4 h-4 text-[#2563EB]" />
                        ) : dev.type === 'light' ? (
                          <Lightbulb className="w-4 h-4 text-[#C9A227]" />
                        ) : dev.type === 'meter' ? (
                          <Zap className="w-4 h-4 text-[#F59E0B]" />
                        ) : dev.type === 'tv' ? (
                          <Tv className="w-4 h-4 text-[#7C3AED]" />
                        ) : dev.type === 'speaker' ? (
                          <Volume2 className="w-4 h-4 text-[#0284C7]" />
                        ) : dev.type === 'sensor' ? (
                          <Radio className="w-4 h-4 text-[#059669]" />
                        ) : (
                          <Sliders className="w-4 h-4 text-[#64748B]" />
                        )}
                      </div>
                      <div className="truncate">
                        <div className="text-xs font-bold text-[#0B1F3A] truncate">{dev.name}</div>
                        <div className="text-[10px] text-[#64748B] truncate">
                          ID: {dev.externalId || dev.id} • Type: {dev.type}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {(() => {
                        const isDevOnline = Boolean(isHubOnline) && (dev.online === true || dev.online === 1)
                        const isDevActive = Boolean(isHubOnline) && dev.isActive !== false && dev.is_active !== false

                        return (
                          <>
                            <span
                              className={`text-[9px] font-bold px-2 py-0.5 rounded-full border ${
                                isDevOnline
                                  ? 'bg-[#DCFCE7] text-[#15803D] border-emerald-200'
                                  : 'bg-slate-100 text-slate-500 border-slate-200'
                              }`}
                            >
                              {isDevOnline ? 'ONLINE' : 'OFFLINE'}
                            </span>

                            {/* Active Toggle */}
                            <button
                              type="button"
                              onClick={() => {
                                if (!linkedHubId) {
                                  triggerToast('Device is not linked')
                                  return
                                }
                                if (!isHubOnline) {
                                  triggerToast('Device is offline (Hardware not transmitting)')
                                  return
                                }
                                handleDirectToggleDevice(dev)
                              }}
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase transition-colors ${
                                isDevActive
                                  ? 'bg-[#DCFCE7] text-[#15803D] cursor-pointer'
                                  : 'bg-slate-100 text-slate-500 border border-slate-200 cursor-not-allowed'
                              }`}
                              title={!linkedHubId ? 'Device is not linked' : !isHubOnline ? 'Device is offline (Hardware not transmitting)' : isDevActive ? 'Device active' : 'Device disabled'}
                            >
                              {isDevActive ? 'Active' : 'Inactive'}
                            </button>
                          </>
                        )
                      })()}

                      {/* Delete / Detach Device */}
                      <button
                        type="button"
                        onClick={() => handleDirectDeleteDevice(dev.id, dev.name)}
                        className="p-1 rounded-md text-red-500 hover:bg-red-50 transition-colors cursor-pointer"
                        title="Unlink device from suite"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div
                    onClick={() => {
                      if (!linkedHubId) {
                        triggerToast('Device is not linked')
                        return
                      }
                      toggleDevice('light')
                    }}
                    className="p-3 rounded-xl bg-[#F9F9F7] border border-[#E5E7EB] cursor-pointer"
                  >
                    <Lightbulb className="w-4 h-4 text-[#C9A227] mb-1" />
                    <div className="font-bold text-[#0B1F3A]">Master Light</div>
                    <div className={`text-[10px] font-semibold ${linkedHubId ? 'text-emerald-600' : 'text-slate-400'}`}>
                      {linkedHubId ? 'Active' : 'Inactive'}
                    </div>
                  </div>
                  <div
                    onClick={() => {
                      if (!linkedHubId) {
                        triggerToast('Device is not linked')
                        return
                      }
                      toggleDevice('ac')
                    }}
                    className="p-3 rounded-xl bg-[#F9F9F7] border border-[#E5E7EB] cursor-pointer"
                  >
                    <Snowflake className="w-4 h-4 text-[#2563EB] mb-1" />
                    <div className="font-bold text-[#0B1F3A]">Climate AC</div>
                    <div className={`text-[10px] font-semibold ${linkedHubId ? 'text-emerald-600' : 'text-slate-400'}`}>
                      {linkedHubId ? 'Active' : 'Inactive'}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Active Guest Requests & History from Backend */}
          <div className="bg-white rounded-2xl p-4 sm:p-6 border border-[#E5E7EB] shadow-[0_2px_8px_-2px_rgba(11,31,58,0.04)]">
            <div className="flex items-center justify-between pb-3 border-b border-[#F1F5F9] mb-4">
              <h3 className="font-headline font-bold text-base text-[#0B1F3A]">
                Room Requests & History
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#B45309]">
                {currentRoom.requests?.length || 0} Tickets
              </span>
            </div>

            {currentRoom.requests && currentRoom.requests.length > 0 ? (
              <div className="space-y-2.5">
                {currentRoom.requests.map((req) => (
                  <div
                    key={req.id}
                    className="p-3 rounded-xl bg-[#F9F9F7] border border-[#E5E7EB] text-xs"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-[#0B1F3A] capitalize">
                        {req.category} Request
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#E0E7FF] text-[#3730A3] uppercase">
                        {req.status}
                      </span>
                    </div>
                    <p className="text-[#64748B] text-[11px]">{req.description}</p>
                    <div className="mt-1.5 flex items-center gap-1.5 text-[10px] text-gray-500">
                      <Clock className="w-3 h-3" />
                      <span>
                        {req.createdAt
                          ? new Date(req.createdAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })
                          : 'Recent'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#64748B] text-center py-4">
                No active service requests for this suite.
              </p>
            )}
          </div>

          {/* Active Hardware Incidents / Alerts from Backend */}
          <div className="bg-white rounded-2xl p-4 sm:p-6 border border-[#E5E7EB] shadow-[0_2px_8px_-2px_rgba(11,31,58,0.04)]">
            <div className="flex items-center justify-between pb-3 border-b border-[#F1F5F9] mb-4">
              <h3 className="font-headline font-bold text-base text-[#0B1F3A]">
                Hardware Incidents
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FEE2E2] text-[#DC2626]">
                {currentRoom.alerts?.length || 0} Incidents
              </span>
            </div>

            {currentRoom.alerts && currentRoom.alerts.length > 0 ? (
              <div className="space-y-2.5">
                {currentRoom.alerts.map((alt) => (
                  <div
                    key={alt.id}
                    className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800"
                  >
                    <div className="flex items-center justify-between font-bold mb-1">
                      <span className="flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 text-red-600" />
                        <span>{alt.title}</span>
                      </span>
                      <span className="uppercase text-[9px] px-1.5 py-0.5 rounded bg-red-200 text-red-900">
                        {alt.severity}
                      </span>
                    </div>
                    {alt.message && <p className="text-[11px] text-red-700">{alt.message}</p>}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-emerald-700 font-medium text-center py-4 flex items-center justify-center gap-1.5">
                <Check className="w-4 h-4 text-emerald-600" />
                <span>Zero hardware faults detected</span>
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Edit Room Modal */}
      <RoomModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        onSubmit={handleUpdateRoomDetail}
        room={currentRoom}
      />

      {/* Delete Room Confirmation Modal */}
      <DeleteRoomModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleDeleteRoomDetail}
        room={currentRoom}
      />
    </div>
  )
}
