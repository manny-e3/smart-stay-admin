import React, { useState, useEffect, useMemo } from 'react'
import { X, AlertCircle, Loader2, Cpu } from 'lucide-react'
import roomsService from '../services/roomsService'
import ratesService from '../services/ratesService'
import deviceService from '../services/deviceService'
import { formatMoney } from '../utils/money'
import RoomPhotoUploader from './rooms/RoomPhotoUploader'

const inputCls =
  'w-full h-11 px-3.5 rounded-xl border border-[#E2E8F0] bg-white text-[15px] text-[#0F172A] placeholder:text-[#94A3B8] outline-none transition focus:border-[#0B1F3A] focus:ring-4 focus:ring-[#0B1F3A]/[0.07]'

function parseImages(room) {
  if (Array.isArray(room?.images) && room.images.length) return room.images.filter(Boolean)
  if (typeof room?.images === 'string') {
    try {
      const list = JSON.parse(room.images)
      if (Array.isArray(list) && list.length) return list
    } catch {
      /* fall through */
    }
  }
  return room?.imageUrl ? [room.imageUrl] : []
}

function currencySymbol(currency) {
  try {
    return (
      new Intl.NumberFormat('en-NG', { style: 'currency', currency, maximumFractionDigits: 0 })
        .formatToParts(0)
        .find((p) => p.type === 'currency')?.value || currency
    )
  } catch {
    return currency
  }
}

/**
 * Add or edit a room: number, floor, type, price, photos and whether it's in service.
 * Devices and the room controller are managed on the room's own page.
 */
export default function RoomModal({ isOpen, onClose, onSubmit, room = null }) {
  const isEdit = Boolean(room)

  const [number, setNumber] = useState('')
  const [floor, setFloor] = useState('1')
  const [roomType, setRoomType] = useState('')
  const [price, setPrice] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [images, setImages] = useState([])
  const [hubId, setHubId] = useState('')
  const [types, setTypes] = useState([]) // [{ name, basePrice, currency }]
  const [currency, setCurrency] = useState(room?.currency || 'NGN')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  // Fill the form each time it opens
  useEffect(() => {
    if (!isOpen) return
    setNumber(room?.number ? String(room.number).replace(/^Room\s*/i, '') : '')
    setFloor(String(room?.floor?.number ?? room?.floorNumber ?? (typeof room?.floor === 'number' ? room.floor : 1)))
    setRoomType(room?.roomType?.name || (typeof room?.roomType === 'string' ? room.roomType : '') || '')
    // A room with no own price uses its type's rate; the board reports the resolved price, so
    // only pre-fill it when it differs from the type rate (worked out once types load).
    setPrice(room ? String(room.basePrice ?? room.price ?? '') : '')
    setIsActive(room?.isActive !== false)
    setImages(parseImages(room))
    setHubId('')
    setError(null)
  }, [isOpen, room])

  // Existing room types (with their nightly rates) for the type picker
  useEffect(() => {
    if (!isOpen) return
    let cancelled = false
    ratesService
      .list()
      .then((list) => {
        if (cancelled || !Array.isArray(list)) return
        setTypes(list.map((t) => ({ name: t.name, basePrice: t.basePrice, currency: t.currency })))
        if (list[0]?.currency) setCurrency(list[0].currency)
      })
      .catch(() =>
        roomsService
          .getRoomBoard()
          .then((board) => {
            if (cancelled) return
            if (board?.currency) setCurrency(board.currency)
            const names = new Set()
            for (const f of board?.floors || []) for (const r of f.rooms || []) if (r.roomType?.name) names.add(r.roomType.name)
            setTypes([...names].sort().map((name) => ({ name })))
          })
          .catch(() => {})
      )
    return () => {
      cancelled = true
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return undefined
    const onKey = (e) => e.key === 'Escape' && !saving && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isOpen, saving, onClose])

  const typeRate = useMemo(() => types.find((t) => t.name.toLowerCase() === roomType.trim().toLowerCase())?.basePrice, [types, roomType])

  // The board reports the type rate for rooms without their own price; show those as "use type rate"
  useEffect(() => {
    if (!isOpen || !room || !types.length) return
    const name = (room.roomType?.name || '').toLowerCase()
    const rate = types.find((t) => t.name.toLowerCase() === name)?.basePrice
    if (rate != null) setPrice((p) => (p !== '' && Number(p) === Number(rate) ? '' : p))
  }, [isOpen, room, types])

  if (!isOpen) return null

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)

    const trimmedNumber = number.trim()
    if (!trimmedNumber) return setError('Enter a room number.')
    const floorNum = Number.parseInt(floor, 10)
    if (Number.isNaN(floorNum)) return setError('Enter the floor as a number.')

    let parsedPrice = null
    if (price.trim() !== '') {
      parsedPrice = Number(price.replace(/,/g, ''))
      if (Number.isNaN(parsedPrice) || parsedPrice < 0) return setError('Enter the price as a number, or leave it empty.')
    }

    const payload = {
      number: trimmedNumber,
      floor: floorNum,
      isActive,
      imageUrl: images[0] || null,
      images,
    }
    if (roomType.trim()) payload.roomType = roomType.trim()
    else if (isEdit) payload.roomType = null
    // Empty price: new rooms use the type rate; edited rooms clear their own price back to the type rate
    if (parsedPrice != null) payload.basePrice = parsedPrice
    else if (isEdit) payload.basePrice = null

    try {
      setSaving(true)
      await onSubmit(payload)
      if (!isEdit && hubId.trim()) {
        try {
          await deviceService.assignEsp32Hub(trimmedNumber, hubId.trim())
        } catch (err) {
          console.warn('Controller link failed:', err.message)
        }
      }
      onClose()
    } catch (err) {
      setError(err.message || 'Could not save the room.')
    } finally {
      setSaving(false)
    }
  }

  const symbol = currencySymbol(currency)

  return (
    <div
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-4 bg-[#0B1F3A]/50 backdrop-blur-[2px] overflow-y-auto"
      onMouseDown={() => !saving && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="room-modal-title"
        onMouseDown={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl w-full max-w-xl my-8 shadow-[0_24px_60px_-12px_rgba(11,31,58,0.35)] flex flex-col max-h-[calc(100vh-4rem)]"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4">
          <div>
            <h2 id="room-modal-title" className="font-headline font-bold text-xl text-[#0B1F3A]">
              {isEdit ? `Edit Room ${String(room.number).replace(/^Room\s*/i, '')}` : 'Add a room'}
            </h2>
            <p className="text-sm text-[#64748B] mt-0.5">
              {isEdit ? 'Details, price and photos.' : 'Add the room’s details. You can add photos now or later.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close"
            className="w-9 h-9 rounded-lg text-[#64748B] hover:bg-[#F1F5F9] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col min-h-0 flex-1">
          <div className="px-6 pb-6 space-y-6 overflow-y-auto">
            {error && (
              <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                {error}
              </div>
            )}

            {/* Details */}
            <div className="grid grid-cols-2 gap-4">
              <Field label="Room number" htmlFor="room-number">
                <input
                  id="room-number"
                  value={number}
                  onChange={(e) => setNumber(e.target.value)}
                  placeholder="e.g. 301"
                  maxLength={20}
                  autoFocus={!isEdit}
                  className={inputCls}
                />
              </Field>
              <Field label="Floor" htmlFor="room-floor">
                <input
                  id="room-floor"
                  type="number"
                  inputMode="numeric"
                  min={-10}
                  max={300}
                  value={floor}
                  onChange={(e) => setFloor(e.target.value)}
                  className={inputCls}
                />
              </Field>

              <Field
                label="Room type"
                htmlFor="room-type"
                hint={types.length ? 'Pick one or type a new name.' : 'e.g. Standard, Deluxe, Suite'}
                className="col-span-2 sm:col-span-1"
              >
                <input
                  id="room-type"
                  list="room-type-options"
                  value={roomType}
                  onChange={(e) => setRoomType(e.target.value)}
                  placeholder="Choose or type"
                  maxLength={80}
                  autoComplete="off"
                  className={inputCls}
                />
                <datalist id="room-type-options">
                  {types.map((t) => (
                    <option key={t.name} value={t.name} />
                  ))}
                </datalist>
              </Field>

              <Field
                label="Price per night"
                htmlFor="room-price"
                className="col-span-2 sm:col-span-1"
                hint={
                  typeRate != null
                    ? `Leave empty to use the ${roomType.trim()} rate (${formatMoney(typeRate, currency)}).`
                    : 'Leave empty to use the room type’s rate.'
                }
              >
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] text-[#64748B] pointer-events-none">{symbol}</span>
                  <input
                    id="room-price"
                    inputMode="decimal"
                    value={price}
                    onChange={(e) => setPrice(e.target.value.replace(/[^\d.,]/g, ''))}
                    placeholder={typeRate != null ? String(typeRate) : '0'}
                    className={`${inputCls} tabular-nums`}
                    style={{ paddingLeft: `${Math.max(2.25, 1.1 + symbol.length * 0.55)}rem` }}
                  />
                </div>
              </Field>
            </div>

            {/* Photos */}
            <section>
              <div className="flex items-baseline justify-between mb-2.5">
                <h3 className="text-sm font-semibold text-[#334155]">Photos</h3>
                {images.length > 0 && <span className="text-xs text-[#94A3B8]">{images.length} added</span>}
              </div>
              <RoomPhotoUploader images={images} onChange={setImages} />
            </section>

            {/* Status */}
            <label className="flex items-center justify-between gap-4 p-4 rounded-xl border border-[#E2E8F0] cursor-pointer">
              <span>
                <span className="block text-sm font-semibold text-[#0F172A]">In service</span>
                <span className="block text-xs text-[#64748B] mt-0.5">Turn off to take the room out of use, e.g. for repairs. It won’t be booked.</span>
              </span>
              <Switch checked={isActive} onChange={setIsActive} />
            </label>

            {/* Controller: on create only; edited rooms manage it on the room page */}
            {isEdit ? (
              <p className="flex items-center gap-2 text-xs text-[#64748B]">
                <Cpu className="w-4 h-4 text-[#94A3B8]" />
                The room controller and devices are managed on the room’s page.
              </p>
            ) : (
              <Field
                label="Room controller ID (optional)"
                htmlFor="room-hub"
                hint="The ID printed on the in-room controller. You can link it later from the room’s page."
              >
                <input
                  id="room-hub"
                  value={hubId}
                  onChange={(e) => setHubId(e.target.value)}
                  placeholder="e.g. SMART_98B9E0F90108"
                  className={`${inputCls} font-mono text-sm`}
                />
              </Field>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-[#F1F5F9]">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="h-10 px-4 rounded-xl text-sm font-semibold text-[#475569] hover:bg-[#F1F5F9] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-10 min-w-[120px] px-5 rounded-xl bg-[#0B1F3A] hover:bg-[#16335C] text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {isEdit ? 'Save changes' : 'Add room'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function Field({ label, htmlFor, hint, className = '', children }) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="block text-sm font-semibold text-[#334155] mb-1.5">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1.5 text-xs text-[#94A3B8]">{hint}</p>}
    </div>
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
