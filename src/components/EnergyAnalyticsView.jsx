import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { Download, RefreshCw, BarChart3, X, Loader2, ChevronRight, Check, Zap, Gauge } from 'lucide-react'
import energyService from '../services/energyService'

/**
 * Energy analytics from real meter readings only (GET /admin/energy). Demo and simulator readings
 * are left out by the API, so empty periods show as empty instead of made-up numbers.
 */

const DAY_MS = 86_400_000
const HOUR_MS = 3_600_000
const TIMEFRAMES = {
  Day: { span: DAY_MS, interval: 'hour' },
  Week: { span: 7 * DAY_MS, interval: 'day' },
  Month: { span: 30 * DAY_MS, interval: 'day' },
}

const pad = (n) => String(n).padStart(2, '0')
// The API buckets periods in UTC: "YYYY-MM-DD HH:00" (hour) or "YYYY-MM-DD" (day)
const bucketKey = (d, interval) => {
  const day = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
  return interval === 'hour' ? `${day} ${pad(d.getUTCHours())}:00` : day
}
const keyToDate = (key) => new Date(key.length > 10 ? `${key.replace(' ', 'T')}:00Z` : `${key}T00:00:00Z`)

function periodLabel(key, interval, short = false) {
  const d = keyToDate(key)
  if (interval === 'hour') return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  return short
    ? d.toLocaleDateString([], { day: 'numeric', month: 'short', timeZone: 'UTC' })
    : d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
}

/** Every bucket in [from, to), with the kWh of all series summed (0 where nothing was read). */
function buildBuckets(series, from, to, interval) {
  const totals = new Map()
  for (const s of series || []) {
    for (const p of s.points || []) totals.set(p.period, (totals.get(p.period) || 0) + Number(p.kwh || 0))
  }
  const step = interval === 'hour' ? HOUR_MS : DAY_MS
  const start = new Date(from)
  if (interval === 'hour') start.setUTCMinutes(0, 0, 0)
  else start.setUTCHours(0, 0, 0, 0)
  const out = []
  for (let t = start.getTime(); t < new Date(to).getTime(); t += step) {
    const key = bucketKey(new Date(t), interval)
    out.push({ key, kwh: totals.get(key) || 0 })
  }
  return out
}

const fmt = (n, digits = 2) => (Number.isFinite(n) ? n.toFixed(digits) : '—')

/** Always format kWh totals/peaks to 2 decimal places (e.g. 5.54 kWh). */
const fmtKwh = (n) => (Number.isFinite(n) ? n.toFixed(2) : '—')

/** Whole-number Y-axis tick label (no decimals). */
function formatAxisTick(t) {
  return String(Math.round(t))
}

/** Whole-number ceiling divisible by 4 so all 5 Y-axis ticks (0, 25%, 50%, 75%, 100%) are clean integers. */
function niceWholeCeil(v) {
  if (v <= 4) return 4
  const step = Math.ceil(v / 4)
  if (step <= 5) return step * 4
  const p = 10 ** Math.floor(Math.log10(step))
  for (const m of [1, 2, 2.5, 5, 10]) {
    if (step <= m * p) return Math.round(m * p) * 4
  }
  return 10 * p * 4
}

function rangeFor(timeframe, fromDate, toDate) {
  const now = new Date()
  if (fromDate || toDate) {
    // Custom dates are whole days: "to" includes that day
    const to = toDate ? new Date(new Date(`${toDate}T00:00:00Z`).getTime() + DAY_MS) : now
    const from = fromDate ? new Date(`${fromDate}T00:00:00Z`) : new Date(to.getTime() - 7 * DAY_MS)
    const interval = to - from <= 2 * DAY_MS ? 'hour' : 'day'
    return { from, to, interval }
  }
  const tf = TIMEFRAMES[timeframe]
  return { from: new Date(now.getTime() - tf.span), to: now, interval: tf.interval }
}

/** Area chart of energy per bucket, scaled to whole-number Y-axis ticks (Wh for small loads, kWh for >= 1 kWh). */
function ConsumptionChart({ buckets, interval, hovered, onHover, useWh }) {
  const W = 860
  const H = 230
  const scale = useWh ? 1000 : 1
  const max = Math.max(0, ...buckets.map((b) => b.kwh * scale))
  const yMax = niceWholeCeil(max)
  const left = 48
  const right = 16
  const top = 16
  const bottom = 30
  const x = (i) => left + (buckets.length <= 1 ? (W - left - right) / 2 : (i * (W - left - right)) / (buckets.length - 1))
  const y = (v) => top + (1 - v / yMax) * (H - top - bottom)
  const line = buckets.map((b, i) => `${i ? 'L' : 'M'} ${x(i).toFixed(1)} ${y(b.kwh * scale).toFixed(1)}`).join(' ')
  const area = buckets.length ? `${line} L ${x(buckets.length - 1)} ${H - bottom} L ${x(0)} ${H - bottom} Z` : ''
  const labelEvery = Math.max(1, Math.ceil(buckets.length / 8))
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => yMax * f)

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-full overflow-visible" role="img" aria-label="Energy consumption chart">
      <defs>
        <linearGradient id="energyGoldGradient" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#C9A227" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#FED255" stopOpacity="0" />
        </linearGradient>
      </defs>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={left} x2={W - right} y1={y(t)} y2={y(t)} stroke={t === 0 ? '#E2E8F0' : '#F1F5F9'} strokeDasharray={t === 0 ? undefined : '4 4'} />
          <text x={left - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#94A3B8">
            {formatAxisTick(t)}
          </text>
        </g>
      ))}
      {area && <path d={area} fill="url(#energyGoldGradient)" />}
      {line && <path d={line} fill="none" stroke="#C9A227" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />}
      {buckets.map((b, i) => (
        <g key={b.key} onMouseEnter={() => onHover(b)} onMouseLeave={() => onHover(null)} className="cursor-pointer">
          <rect x={x(i) - 10} y={top} width="20" height={H - top - bottom} fill="transparent" />
          <circle cx={x(i)} cy={y(b.kwh * scale)} r={hovered?.key === b.key ? 5.5 : buckets.length > 40 ? 0 : 3.5} fill={hovered?.key === b.key ? '#0B1F3A' : '#C9A227'} stroke="white" strokeWidth="1.5" />
          {i % labelEvery === 0 && (
            <text x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#64748B">
              {periodLabel(b.key, interval, true)}
            </text>
          )}
        </g>
      ))}
    </svg>
  )
}

export default function EnergyAnalyticsView() {
  const [timeframe, setTimeframe] = useState('Day')
  const [groupBy, setGroupBy] = useState('room')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [hovered, setHovered] = useState(null)
  const [energyData, setEnergyData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [exporting, setExporting] = useState(false)
  const [toastMessage, setToastMessage] = useState(null)

  const [drilldownRoom, setDrilldownRoom] = useState(null)
  const [drilldownData, setDrilldownData] = useState(null)
  const [drilldownLoading, setDrilldownLoading] = useState(false)

  const showToast = (msg) => {
    setToastMessage(msg)
    setTimeout(() => setToastMessage(null), 3500)
  }

  const range = useMemo(() => rangeFor(timeframe, fromDate, toDate), [timeframe, fromDate, toDate, energyData]) // eslint-disable-line react-hooks/exhaustive-deps

  const fetchEnergy = useCallback(async () => {
    const r = rangeFor(timeframe, fromDate, toDate)
    try {
      setLoading(true)
      setError(null)
      const data = await energyService.getEnergy({ groupBy, interval: r.interval, from: r.from.toISOString(), to: r.to.toISOString() })
      setEnergyData(data || null)
    } catch (err) {
      setError(err.message || 'Could not load energy data')
    } finally {
      setLoading(false)
    }
  }, [timeframe, groupBy, fromDate, toDate])

  useEffect(() => {
    fetchEnergy()
    const id = setInterval(fetchEnergy, 60_000) // meters report every few seconds; refresh the page each minute
    return () => clearInterval(id)
  }, [fetchEnergy])

  const handleOpenRoomDrilldown = async (room) => {
    setDrilldownRoom(room)
    setDrilldownData(null)
    try {
      setDrilldownLoading(true)
      const to = new Date()
      const from = new Date(to.getTime() - DAY_MS)
      const data = await energyService.getEnergy({ roomId: room.roomId, interval: 'hour', from: from.toISOString(), to: to.toISOString() })
      setDrilldownData({ ...data, from, to })
    } catch (e) {
      setDrilldownData({ error: e.message })
    } finally {
      setDrilldownLoading(false)
    }
  }

  const handleExportCsv = async () => {
    try {
      setExporting(true)
      await energyService.exportCsv(range.interval, { from: range.from.toISOString(), to: range.to.toISOString() })
      showToast('Energy CSV exported')
    } catch (err) {
      showToast(`Export failed: ${err.message}`)
    } finally {
      setExporting(false)
    }
  }

  // ---- figures from the API ----
  const totalKwh = Number(energyData?.totalKwh || 0)
  const previousKwh = Number(energyData?.previousTotalKwh || 0)
  const change = previousKwh > 0 ? ((totalKwh - previousKwh) / previousKwh) * 100 : null
  const roomsReporting = Number(energyData?.roomsReporting || 0)
  const avgPerRoom = roomsReporting > 0 ? totalKwh / roomsReporting : null
  const meters = energyData?.meters || { total: 0, online: 0, liveKw: 0, liveWatts: 0, liveVoltage: null }
  const liveWatts = meters.liveWatts != null ? Math.round(Number(meters.liveWatts)) : Math.round(Number(meters.liveKw || 0) * 1000)
  const hasData = totalKwh > 0 || (energyData?.series || []).length > 0

  const buckets = useMemo(
    () => (energyData ? buildBuckets(energyData.series, range.from, range.to, range.interval) : []),
    [energyData, range],
  )
  const peak = buckets.reduce((best, b) => (b.kwh > (best?.kwh ?? 0) ? b : best), null)
  const maxBucketKwh = Math.max(0, ...buckets.map((b) => b.kwh))
  const useWh = maxBucketKwh > 0 && maxBucketKwh < 1

  const top10 = energyData?.top10 || []
  const maxRoomKwh = Math.max(0, ...top10.map((r) => Number(r.kwh) || 0))
  const floors = groupBy === 'floor' ? energyData?.series || [] : []
  const maxFloorKwh = Math.max(0, ...floors.map((f) => Number(f.total) || 0))

  const periodName = fromDate || toDate ? 'selected dates' : timeframe === 'Day' ? 'last 24 hours' : timeframe === 'Week' ? 'last 7 days' : 'last 30 days'

  // ---- drilldown figures ----
  const drill = useMemo(() => {
    if (!drilldownData || drilldownData.error) return null
    const hours = buildBuckets(drilldownData.series, drilldownData.from, drilldownData.to, 'hour')
    const total = hours.reduce((a, b) => a + b.kwh, 0)
    const withUse = hours.filter((h) => h.kwh > 0)
    const top = hours.reduce((best, b) => (b.kwh > (best?.kwh ?? 0) ? b : best), null)
    return { hours, total, top, avg: withUse.length ? total / withUse.length : null, max: Math.max(0, ...hours.map((h) => h.kwh)) }
  }, [drilldownData])

  return (
    <div className="space-y-6">
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-xl bg-[#0B1F3A] text-white shadow-xl border border-white/10 text-xs font-semibold animate-fade-in">
          <Check className="w-4 h-4 text-[#C9A227]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold tracking-widest text-[#7587A7] uppercase block mb-1">Energy</span>
          <h1 className="font-headline font-bold text-2xl text-[#0B1F3A]">Energy Analytics</h1>
          <p className="text-xs text-[#64748B] mt-0.5">Power use measured by the room meters.</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={handleExportCsv} disabled={exporting || !hasData} className="btn-secondary text-xs h-9">
            {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            <span>Export CSV</span>
          </button>
          <button onClick={fetchEnergy} disabled={loading} className="btn-primary text-xs h-9">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="hotel-card p-4 text-xs text-red-700 bg-red-50 border border-red-200">Could not load energy data: {error}</div>
      )}

      {/* KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="hotel-card p-5 border-l-4 border-l-[#C9A227]">
          <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider block mb-1">Total consumption</span>
          <div className="flex items-baseline gap-2">
            <span className="font-headline font-bold text-3xl text-[#0B1F3A]">{energyData ? fmtKwh(totalKwh) : '—'}</span>
            <span className="text-xs font-semibold text-[#64748B]">kWh</span>
          </div>
          <span className={`text-[11px] font-semibold block mt-1 ${change === null ? 'text-[#64748B]' : change <= 0 ? 'text-emerald-700' : 'text-amber-700'}`}>
            {change === null
              ? `${periodName}, no earlier data to compare`
              : `${change <= 0 ? '↓' : '↑'} ${Math.abs(change).toFixed(0)}% vs the period before`}
          </span>
        </div>

        <div className="hotel-card p-5 border-l-4 border-l-[#0B1F3A]">
          <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider block mb-1">Average per room</span>
          <div className="flex items-baseline gap-2">
            <span className="font-headline font-bold text-3xl text-[#0B1F3A]">{avgPerRoom === null ? '—' : fmtKwh(avgPerRoom)}</span>
            <span className="text-xs font-semibold text-[#64748B]">kWh / room</span>
          </div>
          <span className="text-[11px] text-[#64748B] block mt-1">
            {roomsReporting} room{roomsReporting === 1 ? '' : 's'} with readings, {periodName}
          </span>
        </div>

        <div className="hotel-card p-5 border-l-4 border-l-emerald-600">
          <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider block mb-1 flex items-center gap-1">
            <Zap className="w-3 h-3" /> Live load
          </span>
          <div className="flex items-baseline gap-2">
            <span className="font-headline font-bold text-3xl text-emerald-700">
              {meters.online > 0 ? (liveWatts >= 1000 ? fmt(liveWatts / 1000, 2) : String(liveWatts)) : '—'}
            </span>
            <span className="text-xs font-semibold text-[#64748B]">{meters.online > 0 && liveWatts >= 1000 ? 'kW' : 'W'}</span>
          </div>
          <span className="text-[11px] text-[#64748B] block mt-1">
            {meters.online > 0 ? 'Power being drawn right now' : 'No meter is reporting right now'}
          </span>
        </div>

        <div className="hotel-card p-5 border-l-4 border-l-amber-500">
          <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider block mb-1 flex items-center gap-1">
            <Zap className="w-3 h-3 text-amber-500" /> Voltage
          </span>
          <div className="flex items-baseline gap-2">
            <span className="font-headline font-bold text-3xl text-amber-600">
              {meters.online > 0 && meters.liveVoltage != null ? String(Math.round(Number(meters.liveVoltage))) : '—'}
            </span>
            <span className="text-xs font-semibold text-[#64748B]">V</span>
          </div>
          <span className="text-[11px] text-[#64748B] block mt-1">
            {meters.online > 0 && meters.liveVoltage != null
              ? meters.online > 1 ? 'Average mains voltage' : 'Live mains voltage'
              : 'No voltage reading right now'}
          </span>
        </div>

        <div className="hotel-card p-5 border-l-4 border-l-blue-600">
          <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider block mb-1 flex items-center gap-1">
            <Gauge className="w-3 h-3" /> Meters online
          </span>
          <div className="flex items-baseline gap-2">
            <span className="font-headline font-bold text-3xl text-blue-700">{meters.online}</span>
            <span className="text-xs font-semibold text-[#64748B]">of {meters.total}</span>
          </div>
          <span className="text-[11px] text-[#64748B] block mt-1">Reported in the last 90 seconds</span>
        </div>
      </div>

      {/* Filters */}
      <div className="hotel-card p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="font-bold text-[#64748B]">Group by:</span>
            <select value={groupBy} onChange={(e) => setGroupBy(e.target.value)} className="hotel-input text-xs h-8 py-1 px-2.5 w-auto">
              <option value="room">Room</option>
              <option value="floor">Floor</option>
            </select>
          </div>
          <div className={`flex items-center gap-1 bg-[#F4F4F2] p-1 rounded-lg ${fromDate || toDate ? 'opacity-50' : ''}`}>
            {Object.keys(TIMEFRAMES).map((tf) => (
              <button
                key={tf}
                onClick={() => {
                  setFromDate('')
                  setToDate('')
                  setTimeframe(tf)
                }}
                className={`px-3 py-1 rounded-md font-semibold transition-all cursor-pointer ${
                  timeframe === tf && !fromDate && !toDate ? 'bg-white text-[#0B1F3A] shadow-xs' : 'text-[#64748B] hover:text-[#0B1F3A]'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-[#64748B]">From:</span>
          <input type="date" value={fromDate} max={toDate || undefined} onChange={(e) => setFromDate(e.target.value)} className="hotel-input text-xs h-8 py-1 w-auto" />
          <span className="font-bold text-[#64748B]">To:</span>
          <input type="date" value={toDate} min={fromDate || undefined} onChange={(e) => setToDate(e.target.value)} className="hotel-input text-xs h-8 py-1 w-auto" />
          {(fromDate || toDate) && (
            <button onClick={() => { setFromDate(''); setToDate('') }} className="text-xs font-semibold text-[#C9A227] hover:underline">
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Chart + ranking */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 hotel-card p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-[#F1F5F9] mb-4">
              <div>
                <h3 className="font-headline font-bold text-base text-[#0B1F3A]">Consumption over time</h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {useWh ? 'Wh' : 'kWh'} per {range.interval === 'hour' ? 'hour' : 'day'}, all {groupBy === 'floor' ? 'floors' : 'rooms'}, {periodName}
                </p>
              </div>
              {meters.online > 0 && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">Live</span>
              )}
            </div>

            <div className="relative w-full h-64 sm:h-72 mt-2 select-none">
              {!energyData && loading ? (
                <div className="h-full flex items-center justify-center text-xs text-[#64748B]">
                  <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading readings...
                </div>
              ) : hasData ? (
                <ConsumptionChart buckets={buckets} interval={range.interval} hovered={hovered} onHover={setHovered} useWh={useWh} />
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center text-xs text-[#64748B] gap-1">
                  <span className="font-semibold text-[#0B1F3A]">No meter readings for the {periodName}</span>
                  <span>Readings appear here once the room power meters report.</span>
                </div>
              )}
            </div>
          </div>

          {hasData && (
            <div className="mt-4 p-3 rounded-xl bg-[#F9F9F7] border border-[#E5E7EB] flex flex-wrap gap-2 items-center justify-between text-xs">
              <span className="text-[#64748B]">
                {hovered ? (
                  <>
                    {periodLabel(hovered.key, range.interval)}:{' '}
                    <strong className="text-[#0B1F3A]">
                      {useWh ? `${Math.round(hovered.kwh * 1000)} Wh` : `${fmtKwh(hovered.kwh)} kWh`}
                    </strong>
                  </>
                ) : (
                  'Hover the chart to see a value'
                )}
              </span>
              {peak && (
                <span className="text-[#64748B]">
                  Peak: <strong className="text-[#0B1F3A]">{periodLabel(peak.key, range.interval)}, {fmtKwh(peak.kwh)} kWh</strong>
                </span>
              )}
            </div>
          )}
        </div>

        <div className="lg:col-span-4 hotel-card p-6 flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-[#F1F5F9] mb-4">
            <div>
              <h3 className="font-headline font-bold text-base text-[#0B1F3A]">{groupBy === 'floor' ? 'By floor' : 'Highest-use rooms'}</h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                {groupBy === 'floor' ? `kWh per floor, ${periodName}` : 'Click a room to see its last 24 hours'}
              </p>
            </div>
            <BarChart3 className="w-4 h-4 text-[#C9A227]" />
          </div>

          <div className="space-y-3.5">
            {groupBy === 'floor' ? (
              floors.length > 0 ? (
                floors.map((f) => (
                  <div key={f.id} className="p-2.5">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-bold text-[#0B1F3A]">{f.label}</span>
                      <span className="font-bold text-[#0B1F3A]">{fmt(Number(f.total))} kWh</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[#EEEEEC] overflow-hidden">
                      <div className="h-full rounded-full bg-gradient-to-r from-[#C9A227] to-[#FED255]" style={{ width: `${maxFloorKwh > 0 ? Math.max(2, (f.total / maxFloorKwh) * 100) : 0}%` }} />
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-8 text-center text-xs text-gray-400">{loading ? 'Loading...' : 'No readings in this period'}</div>
              )
            ) : top10.length > 0 ? (
              top10.map((r) => (
                <button
                  key={r.roomId}
                  type="button"
                  onClick={() => handleOpenRoomDrilldown(r)}
                  className="w-full text-left p-2.5 rounded-xl hover:bg-[#F9F9F7] border border-transparent hover:border-[#E5E7EB] transition-all cursor-pointer group"
                >
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <div>
                      <span className="font-bold text-[#0B1F3A] group-hover:text-[#C9A227] transition-colors flex items-center gap-1">
                        <span>Room {r.number}</span>
                        <ChevronRight className="w-3 h-3 text-gray-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </span>
                      <span className="text-[10px] text-[#64748B]">Floor {r.floor}</span>
                    </div>
                    <span className="font-bold text-[#0B1F3A]">{fmt(Number(r.kwh))} kWh</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[#EEEEEC] overflow-hidden">
                    <div className="h-full rounded-full bg-gradient-to-r from-[#C9A227] to-[#FED255]" style={{ width: `${maxRoomKwh > 0 ? Math.max(2, (r.kwh / maxRoomKwh) * 100) : 0}%` }} />
                  </div>
                </button>
              ))
            ) : (
              <div className="py-8 text-center text-xs text-gray-400">{loading ? 'Loading...' : 'No readings in this period'}</div>
            )}
          </div>
        </div>
      </div>

      {/* Room: last 24 hours */}
      {drilldownRoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in" onClick={() => setDrilldownRoom(null)}>
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-[#E5E7EB] overflow-hidden p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
              <div>
                <span className="text-[10px] font-bold tracking-widest text-[#7587A7] uppercase block">Last 24 hours</span>
                <h3 className="font-headline font-bold text-base text-[#0B1F3A]">Room {drilldownRoom.number}</h3>
              </div>
              <button onClick={() => setDrilldownRoom(null)} className="text-gray-400 hover:text-gray-700" aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>

            {drilldownLoading ? (
              <div className="py-12 text-center text-xs text-[#64748B]">
                <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-[#0B1F3A]" />
                Loading hourly readings...
              </div>
            ) : drilldownData?.error ? (
              <div className="py-8 text-center text-xs text-red-700">Could not load readings: {drilldownData.error}</div>
            ) : drill && drill.total > 0 ? (
              <div className="space-y-4 text-xs">
                <div className="flex items-end gap-[3px] h-28" aria-label="kWh per hour">
                  {drill.hours.map((h) => (
                    <div
                      key={h.key}
                      title={`${periodLabel(h.key, 'hour')}: ${fmt(h.kwh, 2)} kWh`}
                      className={`flex-1 rounded-t ${h.key === drill.top?.key ? 'bg-[#0B1F3A]' : 'bg-[#C9A227]'}`}
                      style={{ height: `${drill.max > 0 ? Math.max(h.kwh > 0 ? 3 : 0, (h.kwh / drill.max) * 100) : 0}%` }}
                    />
                  ))}
                </div>
                <div className="flex justify-between text-[10px] text-[#94A3B8]">
                  <span>{periodLabel(drill.hours[0].key, 'hour')}</span>
                  <span>now</span>
                </div>
                <div className="p-4 bg-[#F9F9F7] rounded-xl border border-[#E5E7EB] space-y-2">
                  <div className="flex justify-between font-bold text-[#0B1F3A]">
                    <span>Used in 24 hours</span>
                    <span>{fmt(drill.total, 2)} kWh</span>
                  </div>
                  <div className="flex justify-between text-[#64748B]">
                    <span>Busiest hour</span>
                    <span>{drill.top ? `${periodLabel(drill.top.key, 'hour')}, ${fmt(drill.top.kwh, 2)} kWh` : '—'}</span>
                  </div>
                  <div className="flex justify-between text-[#64748B]">
                    <span>Average per hour with use</span>
                    <span>{drill.avg === null ? '—' : `${fmt(drill.avg, 2)} kWh`}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-[#64748B]">No readings for this room in the last 24 hours.</div>
            )}

            <div className="pt-2 flex justify-end">
              <button onClick={() => setDrilldownRoom(null)} className="btn-secondary text-xs h-8">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
