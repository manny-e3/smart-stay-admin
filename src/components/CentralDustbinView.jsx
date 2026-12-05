import React, { useState, useEffect, useCallback } from 'react'
import {
  Trash2,
  RefreshCw,
  Plus,
  Edit3,
  CheckCircle2,
  AlertTriangle,
  Wifi,
  WifiOff,
  MapPin,
  X,
  Thermometer,
  Droplets,
  Gauge,
  Wind,
  BatteryCharging,
} from 'lucide-react'
import dustbinService from '../services/dustbinService'
import { onSocketEvent } from '../services/socket'

export default function CentralDustbinView() {
  const [dustbins, setDustbins] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [toast, setToast] = useState(null)
  const [showAddModal, setShowAddModal] = useState(false)
  const [editingBin, setEditingBin] = useState(null)

  const [formDeviceId, setFormDeviceId] = useState('')
  const [formName, setFormName] = useState('')
  const [formLocation, setFormLocation] = useState('')
  const [formHeight, setFormHeight] = useState('300')
  const [formFullDist, setFormFullDist] = useState('30')
  const [saving, setSaving] = useState(false)

  const showToast = (msg) => {
    setToast(msg)
    setTimeout(() => setToast(null), 3500)
  }

  const fetchDustbins = useCallback(async ({ silent = false } = {}) => {
    try {
      if (!silent) setLoading(true)
      setError(null)
      const data = await dustbinService.listDustbins()
      setDustbins(Array.isArray(data) ? data : [])
    } catch (err) {
      setError(err.message || 'Failed to load central dustbins')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchDustbins()
    const interval = setInterval(() => fetchDustbins({ silent: true }), 10000)
    const unsub = onSocketEvent('dustbin:updated', (updated) => {
      if (!updated?.id) return
      setDustbins((prev) => {
        const idx = prev.findIndex((b) => b.id === updated.id || b.deviceId === updated.deviceId)
        if (idx >= 0) {
          const next = [...prev]
          next[idx] = updated
          return next
        }
        return [...prev, updated]
      })
    })
    return () => {
      clearInterval(interval)
      unsub()
    }
  }, [fetchDustbins])

  const openAdd = () => {
    setEditingBin(null)
    setFormDeviceId('')
    setFormName('Central Smart Dustbin')
    setFormLocation('Main Facility')
    setFormHeight('300')
    setFormFullDist('30')
    setShowAddModal(true)
  }

  const openEdit = (bin) => {
    setEditingBin(bin)
    setFormDeviceId(bin.deviceId)
    setFormName(bin.name)
    setFormLocation(bin.location)
    setFormHeight(String(bin.binHeightCm || 300))
    setFormFullDist(String(bin.fullDistanceCm || 30))
    setShowAddModal(true)
  }

  const handleSave = async (e) => {
    e.preventDefault()
    try {
      setSaving(true)
      if (editingBin) {
        await dustbinService.updateDustbin(editingBin.id, {
          name: formName.trim(),
          location: formLocation.trim(),
          binHeightCm: Number(formHeight) || 300,
          fullDistanceCm: Number(formFullDist) || 30,
        })
        showToast('Central dustbin updated.')
      } else {
        await dustbinService.registerDustbin({
          deviceId: formDeviceId.trim(),
          name: formName.trim() || 'Central Smart Dustbin',
          location: formLocation.trim() || 'Main Facility',
          binHeightCm: Number(formHeight) || 300,
          fullDistanceCm: Number(formFullDist) || 30,
        })
        showToast('Central dustbin registered.')
      }
      setShowAddModal(false)
      await fetchDustbins({ silent: true })
    } catch (err) {
      setError(err.message || 'Failed to save dustbin')
    } finally {
      setSaving(false)
    }
  }

  const handleMarkEmptied = async (bin) => {
    try {
      const updated = await dustbinService.markEmptied(bin.id)
      setDustbins((prev) => prev.map((b) => (b.id === updated.id ? updated : b)))
      showToast(`${bin.name} marked emptied & alerts resolved.`)
    } catch (err) {
      showToast(err.message || 'Failed to mark emptied')
    }
  }

  const handleDelete = async (bin) => {
    if (!window.confirm(`Remove ${bin.name} (${bin.deviceId})?`)) return
    try {
      await dustbinService.deleteDustbin(bin.id)
      setDustbins((prev) => prev.filter((b) => b.id !== bin.id))
      showToast(`${bin.name} removed.`)
    } catch (err) {
      showToast(err.message || 'Failed to delete dustbin')
    }
  }

  const onlineCount = dustbins.filter((b) => b.online).length
  const alertCount = dustbins.filter((b) => b.status === 'FULL' || b.status === 'ALMOST_FULL').length

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#0B1F3A] text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-lg border border-[#C9A227]/40">
          {toast}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline font-bold text-2xl text-[#0B1F3A] tracking-tight">
            Central Smart Dustbin
          </h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            Live ultrasonic waste-level monitoring for standalone facility bins
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => fetchDustbins()}
            className="btn-secondary text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
          <button
            onClick={openAdd}
            className="btn-primary text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Dustbin</span>
          </button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-[#E5E7EB]">
          <div className="text-xs font-bold text-[#64748B] uppercase tracking-wider">Registered Bins</div>
          <div className="text-2xl font-headline font-bold text-[#0B1F3A] mt-1">{dustbins.length}</div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-[#E5E7EB]">
          <div className="text-xs font-bold text-[#64748B] uppercase tracking-wider">Online Sensors</div>
          <div className="text-2xl font-headline font-bold text-[#059669] mt-1">{onlineCount}</div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-[#E5E7EB]">
          <div className="text-xs font-bold text-[#64748B] uppercase tracking-wider">Pickup Alerts (&gt;=75%)</div>
          <div className={`text-2xl font-headline font-bold mt-1 ${alertCount > 0 ? 'text-[#DC2626]' : 'text-[#0B1F3A]'}`}>
            {alertCount}
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-[#FEE2E2] border border-[#FECACA] text-[#DC2626] text-xs font-semibold">
          {error}
        </div>
      )}

      {/* Bin Cards */}
      {loading ? (
        <div className="bg-white rounded-2xl p-10 border border-[#E5E7EB] text-center text-sm text-[#64748B]">
          Loading central dustbin telemetry...
        </div>
      ) : dustbins.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 border border-[#E5E7EB] text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#FEF3C7] text-[#D97706] flex items-center justify-center mx-auto">
            <Trash2 className="w-6 h-6" />
          </div>
          <h3 className="font-headline font-bold text-base text-[#0B1F3A]">
            No Central Dustbin Connected Yet
          </h3>
          <p className="text-xs text-[#64748B] max-w-md mx-auto">
            Flash <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">esp32_central_dustbin.ino</code> and
            connect it to Wi-Fi. It will appear here automatically as soon as it publishes MQTT telemetry, or you can
            register its <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">DUSTBIN_...</code> ID now.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {dustbins.map((bin) => {
            const hasReading = bin.sensorOnline && bin.fillPercentage != null
            const isCritical = bin.status === 'FULL'
            const isWarn = bin.status === 'ALMOST_FULL'

            return (
              <div
                key={bin.id}
                className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E5E7EB] shadow-[0_2px_8px_-2px_rgba(11,31,58,0.04)] space-y-5"
              >
                {/* Card Header */}
                <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#F1F5F9]">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`p-2.5 rounded-xl shrink-0 ${!hasReading
                        ? 'bg-slate-100 text-slate-400'
                        : isCritical
                          ? 'bg-[#FEE2E2] text-[#DC2626]'
                          : isWarn
                            ? 'bg-[#FEF3C7] text-[#D97706]'
                            : 'bg-[#ECFDF5] text-[#059669]'
                      }`}>
                      <Trash2 className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-headline font-bold text-base text-[#0B1F3A] truncate">
                        {bin.name}
                      </h3>
                      <div className="flex items-center gap-2 text-xs text-[#64748B] mt-0.5">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          {bin.location}
                        </span>
                        <span>•</span>
                        <span className="font-mono text-[11px]">{bin.deviceId}</span>
                      </div>
                    </div>
                  </div>

                  <span className={`text-xs font-bold px-2.5 py-1 rounded-full shrink-0 flex items-center gap-1.5 ${!bin.online
                      ? 'bg-slate-100 text-slate-500'
                      : !hasReading
                        ? 'bg-[#FEF3C7] text-[#B45309]'
                        : isCritical
                          ? 'bg-[#FEE2E2] text-[#DC2626] animate-pulse'
                          : isWarn
                            ? 'bg-[#FEF3C7] text-[#B45309]'
                            : 'bg-[#ECFDF5] text-[#059669]'
                    }`}>
                    {bin.online ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                    <span>
                      {!bin.online
                        ? 'Offline'
                        : !hasReading
                          ? 'Sensor Error'
                          : isCritical
                            ? 'Full (>=95%)'
                            : isWarn
                              ? 'Almost Full (>=75%)'
                              : 'Normal'}
                    </span>
                  </span>
                </div>

                {/* Gauge + Metrics */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                  <div className="sm:col-span-5 flex flex-col items-center justify-center p-5 bg-[#F9F9F7] rounded-2xl border border-[#E5E7EB]">
                    <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider mb-1">
                      Fill Capacity
                    </span>
                    <div className={`font-headline font-bold text-3xl tracking-tight ${!hasReading
                        ? 'text-slate-400'
                        : isCritical
                          ? 'text-[#DC2626]'
                          : isWarn
                            ? 'text-[#B45309]'
                            : 'text-[#0B1F3A]'
                      }`}>
                      {hasReading ? `${Number(bin.fillPercentage).toFixed(1)}%` : '--%'}
                    </div>
                    <div className="w-full bg-[#E5E7EB] h-2.5 rounded-full overflow-hidden mt-3">
                      <div
                        className={`h-full transition-all duration-500 ${!hasReading
                            ? 'bg-slate-300'
                            : isCritical
                              ? 'bg-[#DC2626]'
                              : isWarn
                                ? 'bg-[#F59E0B]'
                                : 'bg-[#10B981]'
                          }`}
                        style={{ width: `${hasReading ? Math.min(100, Math.max(0, Number(bin.fillPercentage))) : 0}%` }}
                      />
                    </div>
                    <div className="text-[10px] text-[#64748B] mt-2 font-mono">
                      Height: {bin.binHeightCm} cm • Alert: 75%
                    </div>
                  </div>

                  <div className="sm:col-span-7 space-y-2.5">
                    <div className="p-3 rounded-xl bg-[#F9F9F7] border border-[#E5E7EB] flex items-center justify-between text-xs">
                      <span className="font-bold text-[#0B1F3A]">Clearance Distance:</span>
                      <span className="font-mono font-semibold text-[#0B1F3A]">
                        {bin.distanceCm != null ? `${Number(bin.distanceCm).toFixed(2)} cm` : '-- cm'}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-[#F9F9F7] border border-[#E5E7EB] flex items-center justify-between text-xs">
                      <span className="font-bold text-[#0B1F3A]">Waste Level Height:</span>
                      <span className="font-mono font-semibold text-[#0B1F3A]">
                        {bin.wasteLevelCm != null ? `${Number(bin.wasteLevelCm).toFixed(2)} cm` : '-- cm'}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-[#F9F9F7] border border-[#E5E7EB] flex items-center justify-between text-xs">
                      <span className="font-bold text-[#0B1F3A]">Last Update:</span>
                      <span className="text-[#64748B]">
                        {bin.lastSeenAt ? new Date(bin.lastSeenAt).toLocaleTimeString() : 'Never'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Environment, Air Quality & Battery Health */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  <div className="p-3 rounded-xl bg-[#F9F9F7] border border-[#E5E7EB]">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#64748B] uppercase">
                      <Thermometer className="w-3.5 h-3.5 text-[#DC2626]" />
                      <span>Temp</span>
                    </div>
                    <div className="font-headline font-bold text-sm text-[#0B1F3A] mt-1">
                      {bin.temperature != null ? `${Math.round(Number(bin.temperature))} °C` : '-- °C'}
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-[#F9F9F7] border border-[#E5E7EB]">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#64748B] uppercase">
                      <Droplets className="w-3.5 h-3.5 text-[#2563EB]" />
                      <span>Humidity</span>
                    </div>
                    <div className="font-headline font-bold text-sm text-[#0B1F3A] mt-1">
                      {bin.humidity != null ? `${Math.round(Number(bin.humidity))}%` : '--%'}
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-[#F9F9F7] border border-[#E5E7EB]">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#64748B] uppercase">
                      <Gauge className="w-3.5 h-3.5 text-[#7C3AED]" />
                      <span>Pressure</span>
                    </div>
                    <div className="font-headline font-bold text-sm text-[#0B1F3A] mt-1">
                      {bin.pressure != null ? `${Math.round(Number(bin.pressure))} hPa` : '-- hPa'}
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-[#F9F9F7] border border-[#E5E7EB]">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#64748B] uppercase">
                      <Wind className="w-3.5 h-3.5 text-[#059669]" />
                      <span>Air Quality</span>
                    </div>
                    <div className="font-headline font-bold text-sm text-[#0B1F3A] mt-1 truncate">
                      {bin.airQuality ? `${bin.airQuality}` : '--'}
                      {bin.gasResistance != null ? ` (${Number(bin.gasResistance).toFixed(0)}kΩ)` : ''}
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-[#F9F9F7] border border-[#E5E7EB] col-span-2 sm:col-span-1">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#64748B] uppercase">
                      <BatteryCharging className={`w-3.5 h-3.5 ${
                        bin.batteryHealth === 'Low' ? 'text-[#DC2626]' : 'text-[#059669]'
                      }`} />
                      <span>Battery</span>
                    </div>
                    <div className={`font-headline font-bold text-sm mt-1 truncate ${
                      bin.batteryHealth === 'Low' ? 'text-[#DC2626]' : 'text-[#0B1F3A]'
                    }`}>
                      {bin.batteryHealth
                        ? `${bin.batteryHealth}${bin.batteryPercentage != null ? ` (${bin.batteryPercentage}%)` : ''}`
                        : '--'}
                    </div>
                    {bin.batteryVoltage != null && (
                      <div className="text-[10px] font-mono text-[#64748B]">
                        {Number(bin.batteryVoltage).toFixed(2)} V
                      </div>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F1F5F9]">
                  <div className="text-[11px] text-[#64748B]">
                    {bin.emptiedAt
                      ? `Last emptied: ${new Date(bin.emptiedAt).toLocaleString()}`
                      : 'Not marked emptied yet'}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => openEdit(bin)}
                      className="btn-secondary text-xs flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      onClick={() => handleMarkEmptied(bin)}
                      className="btn-primary text-xs flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Mark Emptied</span>
                    </button>
                    <button
                      onClick={() => handleDelete(bin)}
                      className="p-2 rounded-xl border border-[#E5E7EB] text-[#DC2626] hover:bg-red-50 cursor-pointer"
                      title="Remove dustbin"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Add / Edit Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="bg-white rounded-2xl w-full max-w-md p-6 space-y-4 shadow-xl border border-[#E5E7EB]"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-headline font-bold text-lg text-[#0B1F3A]">
                {editingBin ? 'Edit Central Dustbin' : 'Register Central Dustbin'}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-lg text-[#64748B] hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0B1F3A] mb-1">Device ID</label>
              <input
                type="text"
                value={formDeviceId}
                onChange={(e) => setFormDeviceId(e.target.value)}
                disabled={Boolean(editingBin)}
                placeholder="DUSTBIN_7CB1C7F9D108"
                required
                className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-sm font-mono disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0B1F3A] mb-1">Name</label>
              <input
                type="text"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0B1F3A] mb-1">Location / Zone</label>
              <input
                type="text"
                value={formLocation}
                onChange={(e) => setFormLocation(e.target.value)}
                placeholder="e.g., Main Service Bay"
                className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#0B1F3A] mb-1">Bin Height (cm)</label>
                <input
                  type="number"
                  value={formHeight}
                  onChange={(e) => setFormHeight(e.target.value)}
                  min="20"
                  step="1"
                  className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0B1F3A] mb-1">Full Distance (cm)</label>
                <input
                  type="number"
                  value={formFullDist}
                  onChange={(e) => setFormFullDist(e.target.value)}
                  min="2"
                  step="1"
                  className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="btn-secondary text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn-primary text-xs cursor-pointer"
              >
                {saving ? 'Saving...' : editingBin ? 'Save Changes' : 'Register'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

