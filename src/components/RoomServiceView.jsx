import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  Printer,
  RefreshCw,
  Loader2,
  ChefHat,
  Bike,
  CheckCircle2,
  XCircle,
  Clock,
  BedDouble,
  Receipt,
  Settings2,
  BookOpen,
  ListOrdered,
} from 'lucide-react'
import roomServiceService from '../services/roomServiceService'
import { onSocketEvent } from '../services/socket'
import { useAuth } from '../context/AuthContext'
import { formatMoney } from '../utils/money'
import { printTicket, playChime, PAPER_SIZES } from './roomService/kitchenTicket'
import RoomServiceMenuManager from './roomService/RoomServiceMenuManager'

const PRINT_KEY = 'smartstay.roomservice.print'
const MENU_ROLES = ['manager', 'admin', 'super_admin']

const COLUMNS = [
  { status: 'sent_to_kitchen', label: 'New', icon: Receipt, tone: 'text-[#B45309] bg-[#FEF3C7]' },
  { status: 'preparing', label: 'Preparing', icon: ChefHat, tone: 'text-[#1D4ED8] bg-[#DBEAFE]' },
  { status: 'on_the_way', label: 'On the way', icon: Bike, tone: 'text-[#6D28D9] bg-[#EDE9FE]' },
]

const NEXT = {
  sent_to_kitchen: { status: 'preparing', label: 'Start preparing', icon: ChefHat },
  preparing: { status: 'on_the_way', label: 'Send to room', icon: Bike },
  on_the_way: { status: 'served', label: 'Mark delivered', icon: CheckCircle2 },
}

function readPrintSettings() {
  try {
    return { autoPrint: false, paper: '80', chime: true, ...JSON.parse(localStorage.getItem(PRINT_KEY) || '{}') }
  } catch {
    return { autoPrint: false, paper: '80', chime: true }
  }
}

const minutesAgo = (d) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 60000))
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  const h = Math.floor(m / 60)
  return `${h} h ${m % 60} min ago`
}

const upsert = (list, order) => {
  const i = list.findIndex((o) => o.id === order.id)
  if (i === -1) return [order, ...list]
  const copy = [...list]
  copy[i] = order
  return copy
}

export default function RoomServiceView() {
  const { staff } = useAuth()
  const canManageMenu = MENU_ROLES.includes(staff?.role)

  const [tab, setTab] = useState('orders') // 'orders' | 'today' | 'menu'
  const [orders, setOrders] = useState([])
  const [today, setToday] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [busyId, setBusyId] = useState(null)
  const [toast, setToast] = useState(null)
  const [printSettings, setPrintSettings] = useState(readPrintSettings)
  const [showPrintSettings, setShowPrintSettings] = useState(false)
  const [kitchenName, setKitchenName] = useState('Room Service')
  const [, setTick] = useState(0)

  const settingsRef = useRef(printSettings)
  const printQueue = useRef(Promise.resolve())
  const printedHere = useRef(new Set())

  const showToast = (message, tone = 'ok') => {
    setToast({ message, tone })
    setTimeout(() => setToast(null), 3500)
  }

  useEffect(() => {
    settingsRef.current = printSettings
    try {
      localStorage.setItem(PRINT_KEY, JSON.stringify(printSettings))
    } catch {
      /* storage unavailable */
    }
  }, [printSettings])

  // Refresh "x min ago" labels
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 30000)
    return () => clearInterval(t)
  }, [])

  /** Prints one ticket at a time, then records it as printed. */
  const print = useCallback((order, { reprint = false } = {}) => {
    printedHere.current.add(order.id)
    printQueue.current = printQueue.current
      .then(() => printTicket(order, { paper: settingsRef.current.paper, kitchenName, reprint }))
      .then(() => (order.printedAt ? null : roomServiceService.markPrinted(order.id)))
      .then((updated) => {
        if (updated) setOrders((prev) => upsert(prev, updated))
      })
      .catch(() => showToast('Could not print the ticket. Check the printer and try again.', 'error'))
  }, [kitchenName])

  const load = useCallback(
    async (isRefresh = false) => {
      try {
        if (isRefresh) setRefreshing(true)
        const [active, todays] = await Promise.all([roomServiceService.getOrders('active'), roomServiceService.getOrders('today')])
        setOrders(active)
        setToday(todays)
        // Tickets that arrived while no kitchen screen was open
        if (settingsRef.current.autoPrint) {
          active.filter((o) => !o.printedAt && !printedHere.current.has(o.id)).reverse().forEach((o) => print(o))
        }
      } catch (err) {
        showToast(err.message || 'Could not load orders', 'error')
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [print],
  )

  useEffect(() => {
    load()
    roomServiceService
      .getMenu()
      .then((m) => m?.outlet?.name && setKitchenName(m.outlet.name))
      .catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Live orders
  useEffect(() => {
    return onSocketEvent('roomservice:order', ({ action, order }) => {
      if (!order) return
      const active = NEXT[order.status]
      setOrders((prev) => (active ? upsert(prev, order) : prev.filter((o) => o.id !== order.id)))
      setToday((prev) => upsert(prev, order))
      if (action === 'created') {
        if (settingsRef.current.chime) playChime()
        showToast(`New order · Room ${order.roomNumber || '—'} · ${order.items?.length || 0} item(s)`)
        if (settingsRef.current.autoPrint && !printedHere.current.has(order.id)) print(order)
      }
    })
  }, [print])

  const advance = async (order) => {
    const next = NEXT[order.status]
    if (!next) return
    setBusyId(order.id)
    try {
      const updated = await roomServiceService.setStatus(order.id, next.status)
      setOrders((prev) => (NEXT[updated.status] ? upsert(prev, updated) : prev.filter((o) => o.id !== updated.id)))
      setToday((prev) => upsert(prev, updated))
    } catch (err) {
      showToast(err.message || 'Could not update the order', 'error')
    } finally {
      setBusyId(null)
    }
  }

  const cancel = async (order) => {
    const reason = window.prompt(`Cancel order ${order.orderNumber} for Room ${order.roomNumber}?\nThe charge comes off the guest's bill.\n\nReason (optional):`, '')
    if (reason === null) return
    setBusyId(order.id)
    try {
      const updated = await roomServiceService.voidOrder(order.id, reason.trim() || undefined)
      setOrders((prev) => prev.filter((o) => o.id !== order.id))
      setToday((prev) => upsert(prev, updated))
      showToast('Order cancelled and removed from the bill')
    } catch (err) {
      showToast(err.message || 'Could not cancel the order', 'error')
    } finally {
      setBusyId(null)
    }
  }

  const money = (n, currency) => formatMoney(n, currency)
  const newCount = orders.filter((o) => o.status === 'sent_to_kitchen').length
  const todayRevenue = today.filter((o) => o.status !== 'voided').reduce((s, o) => s + Number(o.total || 0), 0)

  const tabs = [
    { id: 'orders', label: 'Live orders', icon: ListOrdered, count: orders.length },
    { id: 'today', label: "Today's orders", icon: Clock, count: today.length },
    ...(canManageMenu ? [{ id: 'menu', label: 'Food & drinks menu', icon: BookOpen }] : []),
  ]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold tracking-widest text-[#7587A7] uppercase block mb-1">In-room dining</span>
          <h1 className="headline-xl flex items-center gap-3">
            Room Service
            {newCount > 0 && (
              <span className="text-xs font-bold bg-[#DC2626] text-white rounded-full px-2.5 py-1 align-middle">{newCount} new</span>
            )}
          </h1>
          <p className="body-md text-[#64748B] mt-1">Guest orders from the app arrive here, print in the kitchen and go straight onto the guest's room bill.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowPrintSettings((v) => !v)}
            className={`btn-secondary text-xs ${printSettings.autoPrint ? 'border-[#16A34A] text-[#15803D]' : ''}`}
            aria-expanded={showPrintSettings}
          >
            <Printer className="w-4 h-4" />
            <span>{printSettings.autoPrint ? 'Auto-print on' : 'Printer'}</span>
            <Settings2 className="w-3.5 h-3.5 opacity-60" />
          </button>
          <button type="button" onClick={() => load(true)} className="btn-secondary text-xs" disabled={refreshing}>
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Printer settings (saved on this computer only) */}
      {showPrintSettings && (
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-4">
          <div>
            <h2 className="font-headline font-bold text-[#0B1F3A]">Kitchen printer (this computer)</h2>
            <p className="text-xs text-[#64748B] mt-1">
              Turn on auto-print only on the computer connected to the room service thermal printer, and make that printer the
              computer's default. For printing without the print window, open the admin in Chrome or Edge started with{' '}
              <code className="bg-[#F1F5F9] px-1 rounded">--kiosk-printing</code>.
            </p>
          </div>
          <div className="flex flex-wrap gap-6 items-center text-sm">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                className="w-4 h-4 accent-[#0B1F3A]"
                checked={printSettings.autoPrint}
                onChange={(e) => setPrintSettings((s) => ({ ...s, autoPrint: e.target.checked }))}
              />
              <span className="font-semibold text-[#0B1F3A]">Print new orders automatically</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                className="w-4 h-4 accent-[#0B1F3A]"
                checked={printSettings.chime}
                onChange={(e) => setPrintSettings((s) => ({ ...s, chime: e.target.checked }))}
              />
              <span className="text-[#0B1F3A]">Sound for new orders</span>
            </label>
            <label className="flex items-center gap-2">
              <span className="text-[#64748B]">Paper</span>
              <select
                value={printSettings.paper}
                onChange={(e) => setPrintSettings((s) => ({ ...s, paper: e.target.value }))}
                className="border border-[#E5E7EB] rounded-lg px-2 py-1 text-sm"
              >
                {Object.entries(PAPER_SIZES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="btn-ghost text-xs"
              onClick={() =>
                printTicket(
                  {
                    orderNumber: 'TEST',
                    roomNumber: '000',
                    guestName: 'Printer test',
                    createdAt: new Date(),
                    currency: today[0]?.currency || 'NGN',
                    items: [{ name: 'Test item', quantity: 1, total: 0 }],
                    subtotal: 0,
                    tax: 0,
                    total: 0,
                    chargedToRoom: true,
                  },
                  { paper: printSettings.paper, kitchenName },
                )
              }
            >
              <Printer className="w-4 h-4" /> Print test ticket
            </button>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 bg-white border border-[#E5E7EB] rounded-xl p-1 w-full sm:w-fit">
        {tabs.map((t) => {
          const Icon = t.icon
          const active = tab === t.id
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors ${
                active ? 'bg-[#0B1F3A] text-white' : 'text-[#475569] hover:bg-[#F1F5F9]'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
              {t.count != null && (
                <span className={`text-[11px] rounded-full px-1.5 ${active ? 'bg-white/20' : 'bg-[#F1F5F9]'}`}>{t.count}</span>
              )}
            </button>
          )
        })}
      </div>

      {tab === 'menu' && canManageMenu ? (
        <RoomServiceMenuManager onToast={showToast} />
      ) : loading ? (
        <div className="flex items-center justify-center py-24 text-[#64748B]">
          <Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading orders…
        </div>
      ) : tab === 'orders' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {COLUMNS.map((col) => {
            const list = orders.filter((o) => o.status === col.status).sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
            const Icon = col.icon
            return (
              <section key={col.status} className="bg-[#F9F9F7] border border-[#E5E7EB] rounded-2xl p-3 min-h-[200px]">
                <header className="flex items-center justify-between px-1 pb-3">
                  <span className={`inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider rounded-full px-2.5 py-1 ${col.tone}`}>
                    <Icon className="w-3.5 h-3.5" /> {col.label}
                  </span>
                  <span className="text-xs font-bold text-[#64748B]">{list.length}</span>
                </header>
                <div className="space-y-3">
                  {list.length === 0 && <p className="text-xs text-[#94A3B8] text-center py-8">No orders</p>}
                  {list.map((o) => (
                    <OrderCard
                      key={o.id}
                      order={o}
                      busy={busyId === o.id}
                      money={money}
                      onAdvance={() => advance(o)}
                      onPrint={() => print(o, { reprint: Boolean(o.printedAt) })}
                      onCancel={() => cancel(o)}
                    />
                  ))}
                </div>
              </section>
            )
          })}
        </div>
      ) : (
        <div className="bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3 border-b border-[#E5E7EB] text-sm">
            <span className="text-[#64748B]">{today.length} order(s) today</span>
            <span className="font-bold text-[#0B1F3A]">Billed to rooms: {money(todayRevenue, today[0]?.currency)}</span>
          </div>
          {today.length === 0 ? (
            <p className="text-sm text-[#94A3B8] text-center py-12">No room service orders yet today.</p>
          ) : (
            <ul className="divide-y divide-[#F1F5F9]">
              {today.map((o) => (
                <li key={o.id} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 text-sm">
                  <span className="font-bold text-[#0B1F3A] w-24">Room {o.roomNumber || '—'}</span>
                  <span className="flex-1 text-[#334155] min-w-0 truncate">
                    {o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                  </span>
                  <span className="text-xs text-[#64748B] w-28">{new Date(o.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  <StatusPill status={o.status} label={o.statusLabel} />
                  <span className={`font-semibold w-28 text-right ${o.status === 'voided' ? 'line-through text-[#94A3B8]' : 'text-[#0B1F3A]'}`}>
                    {money(o.total, o.currency)}
                  </span>
                  <button type="button" className="btn-ghost text-xs" onClick={() => print(o, { reprint: true })} aria-label={`Reprint ${o.orderNumber}`}>
                    <Printer className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {toast && (
        <div
          role="status"
          className={`fixed bottom-6 right-6 z-50 max-w-sm rounded-xl px-4 py-3 shadow-lg text-sm font-semibold ${
            toast.tone === 'error' ? 'bg-[#DC2626] text-white' : 'bg-[#0B1F3A] text-white'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  )
}

function StatusPill({ status, label }) {
  const tone =
    status === 'voided'
      ? 'bg-[#FEE2E2] text-[#B91C1C]'
      : status === 'served' || status === 'completed'
        ? 'bg-[#DCFCE7] text-[#15803D]'
        : 'bg-[#F1F5F9] text-[#334155]'
  return <span className={`text-[11px] font-bold rounded-full px-2 py-0.5 w-24 text-center ${tone}`}>{label}</span>
}

function OrderCard({ order, busy, money, onAdvance, onPrint, onCancel }) {
  const next = NEXT[order.status]
  const NextIcon = next?.icon
  const waitMin = (Date.now() - new Date(order.createdAt).getTime()) / 60000
  return (
    <article className={`bg-white rounded-xl border p-4 shadow-sm ${order.status === 'sent_to_kitchen' && waitMin > 10 ? 'border-[#F59E0B]' : 'border-[#E5E7EB]'}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 text-lg font-extrabold text-[#0B1F3A]">
            <BedDouble className="w-4 h-4 text-[#C9A227]" /> Room {order.roomNumber || '—'}
          </div>
          <div className="text-xs text-[#64748B]">
            {order.guestName || 'Guest'} · {order.orderNumber}
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs font-semibold text-[#334155]">{minutesAgo(order.createdAt)}</div>
          {order.deliveryTime && <div className="text-[11px] text-[#B45309] font-semibold">{order.deliveryTime}</div>}
        </div>
      </div>

      <ul className="mt-3 space-y-1 text-sm">
        {order.items.map((i) => (
          <li key={i.id}>
            <span className="font-bold text-[#0B1F3A]">{i.quantity}×</span> <span className="text-[#0B1F3A]">{i.name}</span>
            {i.note && <div className="text-xs italic text-[#B45309] pl-5">“{i.note}”</div>}
          </li>
        ))}
      </ul>
      {order.notes && <p className="mt-2 text-xs bg-[#FEF3C7] text-[#92400E] rounded-lg px-2.5 py-1.5">Note: {order.notes}</p>}

      <div className="mt-3 flex items-center justify-between text-xs">
        <span className="font-bold text-[#0B1F3A] text-sm">{money(order.total, order.currency)}</span>
        <span className={`font-semibold ${order.chargedToRoom ? 'text-[#15803D]' : 'text-[#B45309]'}`}>
          {order.chargedToRoom ? 'On room bill' : 'Not billed'}
        </span>
      </div>

      <div className="mt-3 flex items-center gap-2">
        {next && (
          <button type="button" className="btn-primary text-xs flex-1 justify-center" onClick={onAdvance} disabled={busy}>
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <NextIcon className="w-4 h-4" />}
            <span>{next.label}</span>
          </button>
        )}
        <button
          type="button"
          className={`btn-secondary text-xs ${order.printedAt ? '' : 'border-[#F59E0B] text-[#B45309]'}`}
          onClick={onPrint}
          title={order.printedAt ? 'Printed. Click to reprint.' : 'Not printed yet'}
          aria-label={order.printedAt ? 'Reprint ticket' : 'Print ticket'}
        >
          <Printer className="w-4 h-4" />
          {!order.printedAt && <span>Print</span>}
        </button>
        <button type="button" className="btn-ghost text-xs text-[#B91C1C]" onClick={onCancel} disabled={busy} aria-label="Cancel order">
          <XCircle className="w-4 h-4" />
        </button>
      </div>
    </article>
  )
}

