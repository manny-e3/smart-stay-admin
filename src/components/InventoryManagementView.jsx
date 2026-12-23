import React, { useState, useEffect, useCallback, useMemo } from 'react'
import {
  Package,
  AlertTriangle,
  Plus,
  RefreshCw,
  Search,
  Filter,
  Coffee,
  CheckCircle2,
  X,
  Sparkles,
  Pencil,
  ArrowLeftRight,
  History,
  Power,
  FolderPlus,
  Smartphone,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import inventoryService from '../services/inventoryService'
import roomsService from '../services/roomsService'
import { useAuth } from '../context/AuthContext'
import { roomOptionLabel } from './rooms/roomStatus'

const MANAGE_ROLES = ['manager', 'admin', 'super_admin', 'storekeeper']
const STOCK_ROLES = ['service', 'maintenance', 'manager', 'admin', 'super_admin', 'storekeeper']

/** Stock movement types. `dir`: +1 adds stock, -1 removes it, 0 = signed adjustment. */
const MOVEMENT_TYPES = {
  purchase_intake: { label: 'Receive / Intake', hint: 'Goods delivered into the store', dir: 1 },
  room_refill: { label: 'Issue to Room / Dept', hint: 'Linen, amenities or supplies issued out', dir: -1 },
  minibar_refill: { label: 'Minibar Refill', hint: 'Stock moved into a room minibar', dir: -1 },
  wastage: { label: 'Wastage', hint: 'Spoiled, broken or expired', dir: -1 },
  adjustment: { label: 'Stock Count Adjustment', hint: 'Set stock to the physically counted amount', dir: 0 },
}
const TYPE_LABELS = {
  ...Object.fromEntries(Object.entries(MOVEMENT_TYPES).map(([k, v]) => [k, v.label])),
  guest_issue: 'Guest Request',
}

const EMPTY_ITEM = {
  sku: '',
  name: '',
  categoryId: '',
  unit: 'pcs',
  parLevel: 20,
  minReorderLevel: 5,
  unitCost: 0,
  location: 'Central Warehouse',
  currentStock: 0,
  guestRequestable: false,
  guestMaxQty: 5,
}

const inputCls =
  'w-full bg-white border border-[#E5E7EB] rounded-lg px-2.5 py-2 text-xs focus:outline-none focus:border-[#C9A227]'
const labelCls = 'text-[11px] font-bold text-[#64748B] uppercase block mb-1'
const money = (n) =>
  `$${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

function Modal({ title, subtitle, onClose, children, footer }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="hotel-card w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-4 bg-white animate-fade-in">
        <div className="flex items-center justify-between pb-3 border-b border-[#F1F5F9]">
          <div>
            <h3 className="font-headline font-bold text-base text-[#0B1F3A]">{title}</h3>
            {subtitle && <p className="text-xs text-[#64748B]">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-[#64748B] hover:bg-[#F4F4F2] cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="space-y-3">{children}</div>
        <div className="flex items-center gap-3 pt-2">{footer}</div>
      </div>
    </div>
  )
}

export default function InventoryManagementView() {
  const { staff } = useAuth()
  const canManage = MANAGE_ROLES.includes(staff?.role)
  const canStock = STOCK_ROLES.includes(staff?.role)

  const [tab, setTab] = useState('stock') // 'stock' | 'movements'
  const [items, setItems] = useState([])
  const [categories, setCategories] = useState([])
  const [categoryId, setCategoryId] = useState('')
  const [statusFilter, setStatusFilter] = useState('active')
  const [lowStockOnly, setLowStockOnly] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // Item create / edit
  const [itemForm, setItemForm] = useState(null) // null = closed; { ...fields, id? }
  // Category create
  const [categoryForm, setCategoryForm] = useState(null)
  // Stock movement
  const [movementItem, setMovementItem] = useState(null)
  const [movement, setMovement] = useState({ type: 'purchase_intake', quantity: 1, counted: 0, roomId: '', notes: '' })

  // Movement history
  const [txFilterItem, setTxFilterItem] = useState('')
  const [txFilterType, setTxFilterType] = useState('')
  const [txPage, setTxPage] = useState(1)
  const [txData, setTxData] = useState({ items: [], page: 1, limit: 25, total: 0 })
  const [txLoading, setTxLoading] = useState(false)
  const [allItems, setAllItems] = useState([])

  // Minibar restock drawer
  const [minibarDrawerOpen, setMinibarDrawerOpen] = useState(false)
  const [rooms, setRooms] = useState([])
  const [selectedRoomId, setSelectedRoomId] = useState('')
  const [minibarSelections, setMinibarSelections] = useState({})
  const [minibarStock, setMinibarStock] = useState([])

  const [toastMessage, setToastMessage] = useState(null)
  const showToast = (msg) => {
    setToastMessage(msg)
    setTimeout(() => setToastMessage(null), 3500)
  }

  const loadItems = useCallback(async () => {
    try {
      setLoading(true)
      const [itemList, catList] = await Promise.all([
        inventoryService.getItems(categoryId, lowStockOnly, { status: statusFilter }),
        inventoryService.getCategories(),
      ])
      setItems(itemList)
      setCategories(catList)
    } catch (err) {
      showToast(err.message || 'Failed to load inventory')
    } finally {
      setLoading(false)
    }
  }, [categoryId, lowStockOnly, statusFilter])

  const loadAllItems = useCallback(async () => {
    try {
      setAllItems(await inventoryService.getItems(null, false, { status: 'all' }))
    } catch {
      /* the item filter just stays empty */
    }
  }, [])

  const loadTransactions = useCallback(async () => {
    try {
      setTxLoading(true)
      const data = await inventoryService.getTransactions({
        itemId: txFilterItem || undefined,
        type: txFilterType || undefined,
        page: txPage,
      })
      setTxData(data || { items: [], page: 1, limit: 25, total: 0 })
    } catch (err) {
      showToast(err.message || 'Failed to load stock movements')
    } finally {
      setTxLoading(false)
    }
  }, [txFilterItem, txFilterType, txPage])

  useEffect(() => {
    loadItems()
  }, [loadItems])

  useEffect(() => {
    if (tab === 'movements') loadTransactions()
  }, [tab, loadTransactions])

  useEffect(() => {
    if (tab === 'movements') loadAllItems()
  }, [tab, loadAllItems])

  const loadRooms = async () => {
    if (rooms.length) return
    try {
      const board = await roomsService.getRoomBoard()
      const fromFloors = Array.isArray(board?.floors)
        ? board.floors.flatMap((f) => f.rooms || [])
        : Array.isArray(board?.rooms)
          ? board.rooms
          : Array.isArray(board)
            ? board
            : []
      setRooms(fromFloors)
    } catch {
      /* room pickers stay empty */
    }
  }

  // ---- item create / edit ----
  const openCreateItem = () => setItemForm({ ...EMPTY_ITEM, categoryId: categoryId || '' })
  const openEditItem = (item) =>
    setItemForm({
      id: item.id,
      sku: item.sku,
      name: item.name,
      categoryId: item.category_id || '',
      unit: item.unit,
      parLevel: item.par_level,
      minReorderLevel: item.min_reorder_level,
      unitCost: Number(item.unit_cost),
      location: item.location || '',
      guestRequestable: Boolean(item.guest_requestable),
      guestMaxQty: item.guest_max_qty || 5,
    })

  const saveItem = async () => {
    const f = itemForm
    if (!f.sku.trim() || !f.name.trim()) return showToast('SKU and name are required')
    if (Number(f.minReorderLevel) > Number(f.parLevel)) return showToast('Reorder level should not exceed par level')
    const payload = {
      sku: f.sku.trim(),
      name: f.name.trim(),
      categoryId: f.categoryId ? Number(f.categoryId) : null,
      unit: f.unit.trim() || 'pcs',
      parLevel: Number(f.parLevel),
      minReorderLevel: Number(f.minReorderLevel),
      unitCost: Number(f.unitCost),
      location: f.location.trim() || null,
      guestRequestable: Boolean(f.guestRequestable),
      guestMaxQty: Number(f.guestMaxQty) || 1,
    }
    try {
      setSaving(true)
      if (f.id) {
        await inventoryService.updateItem(f.id, payload)
        showToast(`${payload.name} updated`)
      } else {
        await inventoryService.createItem({ ...payload, currentStock: Number(f.currentStock) || 0 })
        showToast(`${payload.name} added to inventory`)
      }
      setItemForm(null)
      loadItems()
    } catch (err) {
      showToast(err.details?.[0]?.message ? `${err.details[0].field}: ${err.details[0].message}` : err.message || 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  const toggleActive = async (item) => {
    const next = !item.is_active
    if (!next && !window.confirm(`Deactivate ${item.name}? It will be hidden from stock lists and the guest app.`)) return
    try {
      await inventoryService.setItemActive(item.id, next)
      showToast(`${item.name} ${next ? 'reactivated' : 'deactivated'}`)
      loadItems()
    } catch (err) {
      showToast(err.message || 'Update failed')
    }
  }

  // ---- categories ----
  const saveCategory = async () => {
    if (!categoryForm.name.trim()) return showToast('Category name is required')
    try {
      setSaving(true)
      const cat = await inventoryService.createCategory({
        name: categoryForm.name.trim(),
        description: categoryForm.description.trim() || null,
      })
      showToast(`Category "${cat?.name || categoryForm.name}" created`)
      setCategoryForm(null)
      loadItems()
    } catch (err) {
      showToast(err.status === 409 ? 'A category with that name already exists' : err.message || 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  // ---- stock movements ----
  const openMovement = (item) => {
    setMovementItem(item)
    setMovement({ type: 'purchase_intake', quantity: 1, counted: item.current_stock, roomId: '', notes: '' })
    loadRooms()
  }

  const movementDelta = useMemo(() => {
    if (!movementItem) return 0
    const def = MOVEMENT_TYPES[movement.type]
    if (def.dir === 0) return Number(movement.counted) - Number(movementItem.current_stock)
    return def.dir * Math.abs(Number(movement.quantity) || 0)
  }, [movement, movementItem])
  const projectedStock = movementItem ? Number(movementItem.current_stock) + movementDelta : 0

  const saveMovement = async () => {
    if (!movementDelta) return showToast('Nothing to record: the quantity does not change stock')
    if (projectedStock < 0) return showToast('Stock cannot go below zero')
    const isAdjustment = movement.type === 'adjustment'
    try {
      setSaving(true)
      const res = await inventoryService.recordTransaction({
        itemId: movementItem.id,
        type: movement.type,
        quantity: isAdjustment ? movementDelta : Math.abs(movementDelta),
        roomId: movement.roomId ? Number(movement.roomId) : undefined,
        notes: movement.notes.trim() || undefined,
      })
      showToast(`${movementItem.name}: stock now ${res?.currentStock ?? projectedStock} ${movementItem.unit}`)
      setMovementItem(null)
      loadItems()
      if (tab === 'movements') loadTransactions()
    } catch (err) {
      showToast(err.message || 'Could not record the movement')
    } finally {
      setSaving(false)
    }
  }

  const showHistory = (item) => {
    setTxFilterItem(String(item.id))
    setTxFilterType('')
    setTxPage(1)
    setTab('movements')
  }

  // ---- minibar ----
  const minibarItems = minibarStock.filter((i) => i.category_name?.toLowerCase().includes('minibar'))

  const openMinibar = async () => {
    setMinibarDrawerOpen(true)
    loadRooms()
    try {
      setMinibarStock(await inventoryService.getItems(null, false, { status: 'active' }))
    } catch (err) {
      showToast(err.message || 'Failed to load minibar items')
    }
  }

  const handleMinibarRestock = async () => {
    if (!selectedRoomId) return showToast('Please select a room')
    const payloadItems = Object.entries(minibarSelections)
      .filter(([, qty]) => qty > 0)
      .map(([itemId, consumedQty]) => ({ itemId: Number(itemId), consumedQty, chargeGuest: true }))
    if (payloadItems.length === 0) return showToast('Please specify at least one consumed minibar item')
    try {
      setSaving(true)
      await inventoryService.restockMinibar(selectedRoomId, payloadItems)
      showToast('Minibar replenished. Charges posted to the guest folio if checked in.')
      setMinibarDrawerOpen(false)
      setMinibarSelections({})
      loadItems()
    } catch (err) {
      showToast(err.message || 'Restock failed')
    } finally {
      setSaving(false)
    }
  }

  const q = searchQuery.trim().toLowerCase()
  const filteredItems = items.filter(
    (it) =>
      !q ||
      it.name.toLowerCase().includes(q) ||
      it.sku.toLowerCase().includes(q) ||
      it.category_name?.toLowerCase().includes(q) ||
      it.location?.toLowerCase().includes(q),
  )

  const activeItems = items.filter((i) => i.is_active)
  const lowStockCount = activeItems.filter((i) => i.current_stock <= i.min_reorder_level).length
  const totalValuation = activeItems.reduce((sum, i) => sum + i.current_stock * Number(i.unit_cost || 0), 0)
  const txPages = Math.max(1, Math.ceil((txData.total || 0) / (txData.limit || 25)))

  const setF = (key) => (e) =>
    setItemForm((prev) => ({ ...prev, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))

  return (
    <div className="space-y-6">
      {toastMessage && (
        <div className="fixed top-5 right-5 z-[60] flex items-center gap-2.5 px-4 py-3 rounded-xl bg-[#0B1F3A] text-white shadow-lg border border-white/10 animate-fade-in text-xs font-semibold">
          <div className="w-2 h-2 rounded-full bg-[#FED255]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold tracking-widest text-[#7587A7] uppercase block mb-1">
            STORE & PAR CONTROLS
          </span>
          <h1 className="headline-xl">Store Inventory</h1>
          <p className="body-md text-[#64748B] mt-1">
            Stock levels, receiving, issues, wastage and minibar billing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canStock && (
            <button
              onClick={openMinibar}
              className="btn-secondary text-xs flex items-center gap-2"
            >
              <Coffee className="w-4 h-4 text-[#C9A227]" />
              <span>Minibar Restock</span>
            </button>
          )}
          {canManage && (
            <>
              <button
                onClick={() => setCategoryForm({ name: '', description: '' })}
                className="btn-secondary text-xs flex items-center gap-2"
              >
                <FolderPlus className="w-4 h-4 text-[#C9A227]" />
                <span>New Category</span>
              </button>
              <button onClick={openCreateItem} className="btn-primary text-xs flex items-center gap-2">
                <Plus className="w-4 h-4" />
                <span>New Item</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="hotel-card p-4 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-[#64748B] uppercase">Active Items</span>
            <div className="font-headline font-bold text-2xl text-[#0B1F3A] mt-1">{activeItems.length}</div>
          </div>
          <div className="p-2.5 rounded-xl bg-[#DBEAFE] text-[#2563EB]">
            <Package className="w-5 h-5" />
          </div>
        </div>
        <div className="hotel-card p-4 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-[#64748B] uppercase">Low Stock</span>
            <div className={`font-headline font-bold text-2xl mt-1 ${lowStockCount > 0 ? 'text-[#DC2626]' : 'text-[#059669]'}`}>
              {lowStockCount} Items
            </div>
          </div>
          <div className={`p-2.5 rounded-xl ${lowStockCount > 0 ? 'bg-[#FEE2E2] text-[#DC2626]' : 'bg-[#ECFDF5] text-[#059669]'}`}>
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>
        <div className="hotel-card p-4 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-[#64748B] uppercase">Stock Value</span>
            <div className="font-headline font-bold text-2xl text-[#0B1F3A] mt-1">{money(totalValuation)}</div>
          </div>
          <div className="p-2.5 rounded-xl bg-[#FEF3C7] text-[#D97706]">
            <Sparkles className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1.5">
        {[
          { id: 'stock', label: 'Stock Items', icon: Package },
          { id: 'movements', label: 'Stock Movements', icon: History },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-2 cursor-pointer ${
              tab === t.id ? 'bg-[#0B1F3A] text-white' : 'bg-[#F4F4F2] text-[#64748B] hover:text-[#0B1F3A]'
            }`}
          >
            <t.icon className={`w-3.5 h-3.5 ${tab === t.id ? 'text-[#FED255]' : ''}`} />
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'stock' ? (
        <>
          {/* Filter toolbar */}
          <div className="hotel-card p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 w-full lg:w-auto">
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search name, SKU, location..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-[#E5E7EB] bg-[#F7F7F5] focus:outline-none focus:border-[#C9A227]"
                />
              </div>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="bg-[#F7F7F5] border border-[#E5E7EB] rounded-lg px-2.5 py-2 text-xs font-semibold focus:outline-none focus:border-[#C9A227]"
              >
                <option value="">All categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.item_count ?? 0})
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-[#F7F7F5] border border-[#E5E7EB] rounded-lg px-2.5 py-2 text-xs font-semibold focus:outline-none focus:border-[#C9A227]"
              >
                <option value="active">Active items</option>
                <option value="inactive">Deactivated</option>
                <option value="all">All items</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setLowStockOnly(!lowStockOnly)}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors ${
                  lowStockOnly
                    ? 'bg-[#FEE2E2] text-[#DC2626] border border-[#FCA5A5]'
                    : 'bg-[#F4F4F2] text-[#64748B] hover:text-[#0B1F3A]'
                }`}
              >
                <Filter className="w-3.5 h-3.5" />
                <span>Low stock only</span>
              </button>
              <button
                onClick={loadItems}
                title="Refresh"
                className="p-2 rounded-lg bg-[#F4F4F2] text-[#64748B] hover:text-[#0B1F3A] cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* Items table */}
          <div className="hotel-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F7F7F5] border-b border-[#E5E7EB] text-[#64748B] font-bold uppercase tracking-wider text-[10px]">
                    <th className="py-3 px-4">Item & SKU</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Location</th>
                    <th className="py-3 px-4 text-center">Stock</th>
                    <th className="py-3 px-4 text-center">Par / Reorder</th>
                    <th className="py-3 px-4 text-right">Unit Cost</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {loading && items.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="py-12 text-center text-[#64748B]">
                        <RefreshCw className="w-5 h-5 animate-spin mx-auto text-[#C9A227] mb-1" />
                        <span>Loading stock...</span>
                      </td>
                    </tr>
                  ) : filteredItems.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="py-12 text-center text-[#64748B]">
                        No inventory items match the current filters.
                      </td>
                    </tr>
                  ) : (
                    filteredItems.map((item) => {
                      const isOut = item.current_stock <= 0
                      const isLow = item.current_stock <= item.min_reorder_level
                      const pct = item.par_level > 0 ? Math.min(100, (item.current_stock / item.par_level) * 100) : 100
                      return (
                        <tr
                          key={item.id}
                          className={`transition-colors ${
                            !item.is_active ? 'opacity-60 bg-[#FAFAF9]' : isLow ? 'bg-[#FEF2F2]/60 hover:bg-[#FEF2F2]' : 'hover:bg-[#F9F9F7]'
                          }`}
                        >
                          <td className="py-3 px-4">
                            <div className="font-bold text-[#0B1F3A] flex items-center gap-1.5">
                              {item.name}
                              {item.guest_requestable && (
                                <span title={`Guests can request up to ${item.guest_max_qty}`}>
                                  <Smartphone className="w-3.5 h-3.5 text-[#C9A227]" />
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-[#94A3B8] font-mono">{item.sku}</div>
                          </td>
                          <td className="py-3 px-4 text-[#64748B]">{item.category_name || 'Uncategorised'}</td>
                          <td className="py-3 px-4 text-[#64748B]">{item.location || '-'}</td>
                          <td className="py-3 px-4 text-center">
                            <div className={`font-bold text-sm ${isLow ? 'text-[#DC2626]' : 'text-[#0B1F3A]'}`}>
                              {item.current_stock} <span className="text-[10px] font-normal text-[#64748B]">{item.unit}</span>
                            </div>
                            <div className="w-16 h-1 mx-auto mt-1 rounded-full bg-[#E5E7EB] overflow-hidden">
                              <div
                                className={`h-full ${isLow ? 'bg-[#DC2626]' : 'bg-[#C9A227]'}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </td>
                          <td className="py-3 px-4 text-center text-[#64748B]">
                            {item.par_level} / {item.min_reorder_level}
                          </td>
                          <td className="py-3 px-4 text-right font-semibold text-[#0B1F3A]">{money(item.unit_cost)}</td>
                          <td className="py-3 px-4 text-center">
                            {!item.is_active ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#F1F5F9] text-[#64748B]">
                                Deactivated
                              </span>
                            ) : (
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${
                                  isLow ? 'bg-[#FEE2E2] text-[#DC2626]' : 'bg-[#ECFDF5] text-[#059669]'
                                }`}
                              >
                                <span className={`w-1.5 h-1.5 rounded-full ${isLow ? 'bg-[#DC2626]' : 'bg-[#059669]'}`} />
                                {isOut ? 'Out of stock' : isLow ? 'Reorder' : 'OK'}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center justify-end gap-1">
                              {canStock && item.is_active && (
                                <button
                                  onClick={() => openMovement(item)}
                                  className="px-2.5 py-1 rounded-md bg-[#F4F4F2] hover:bg-[#0B1F3A] hover:text-white font-bold text-[11px] text-[#0B1F3A] transition-colors cursor-pointer flex items-center gap-1"
                                >
                                  <ArrowLeftRight className="w-3 h-3" />
                                  Stock
                                </button>
                              )}
                              <button
                                onClick={() => showHistory(item)}
                                title="Movement history"
                                className="p-1.5 rounded-md text-[#64748B] hover:bg-[#F4F4F2] hover:text-[#0B1F3A] cursor-pointer"
                              >
                                <History className="w-3.5 h-3.5" />
                              </button>
                              {canManage && (
                                <>
                                  <button
                                    onClick={() => openEditItem(item)}
                                    title="Edit item"
                                    className="p-1.5 rounded-md text-[#64748B] hover:bg-[#F4F4F2] hover:text-[#0B1F3A] cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => toggleActive(item)}
                                    title={item.is_active ? 'Deactivate' : 'Reactivate'}
                                    className={`p-1.5 rounded-md cursor-pointer hover:bg-[#F4F4F2] ${
                                      item.is_active ? 'text-[#64748B] hover:text-[#DC2626]' : 'text-[#059669]'
                                    }`}
                                  >
                                    <Power className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        /* Stock movements */
        <div className="hotel-card overflow-hidden">
          <div className="p-4 flex flex-col sm:flex-row sm:items-center gap-3 border-b border-[#F1F5F9]">
            <select
              value={txFilterItem}
              onChange={(e) => {
                setTxFilterItem(e.target.value)
                setTxPage(1)
              }}
              className="bg-[#F7F7F5] border border-[#E5E7EB] rounded-lg px-2.5 py-2 text-xs font-semibold focus:outline-none focus:border-[#C9A227] sm:w-64"
            >
              <option value="">All items</option>
              {allItems.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} ({i.sku}){i.is_active ? '' : ' - deactivated'}
                </option>
              ))}
            </select>
            <select
              value={txFilterType}
              onChange={(e) => {
                setTxFilterType(e.target.value)
                setTxPage(1)
              }}
              className="bg-[#F7F7F5] border border-[#E5E7EB] rounded-lg px-2.5 py-2 text-xs font-semibold focus:outline-none focus:border-[#C9A227]"
            >
              <option value="">All movement types</option>
              {Object.entries(TYPE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
            <button
              onClick={loadTransactions}
              title="Refresh"
              className="p-2 rounded-lg bg-[#F4F4F2] text-[#64748B] hover:text-[#0B1F3A] cursor-pointer sm:ml-auto self-start"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${txLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F7F7F5] border-b border-[#E5E7EB] text-[#64748B] font-bold uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-4">When</th>
                  <th className="py-3 px-4">Item</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4 text-right">Qty</th>
                  <th className="py-3 px-4 text-right">Value</th>
                  <th className="py-3 px-4">Room</th>
                  <th className="py-3 px-4">By</th>
                  <th className="py-3 px-4">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {txData.items.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="py-12 text-center text-[#64748B]">
                      {txLoading ? 'Loading movements...' : 'No stock movements recorded yet.'}
                    </td>
                  </tr>
                ) : (
                  txData.items.map((t) => (
                    <tr key={t.id} className="hover:bg-[#F9F9F7]">
                      <td className="py-3 px-4 text-[#64748B] whitespace-nowrap">
                        {new Date(t.created_at).toLocaleString()}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-[#0B1F3A]">{t.item_name}</div>
                        <div className="text-[10px] text-[#94A3B8] font-mono">{t.item_sku}</div>
                      </td>
                      <td className="py-3 px-4 text-[#64748B]">{TYPE_LABELS[t.type] || t.type}</td>
                      <td className={`py-3 px-4 text-right font-bold ${t.quantity < 0 ? 'text-[#DC2626]' : 'text-[#059669]'}`}>
                        {t.quantity > 0 ? '+' : ''}
                        {t.quantity} <span className="font-normal text-[10px] text-[#64748B]">{t.item_unit}</span>
                      </td>
                      <td className="py-3 px-4 text-right text-[#0B1F3A]">{money(t.total_value)}</td>
                      <td className="py-3 px-4 text-[#64748B]">{t.room_number ? `Room ${t.room_number}` : '-'}</td>
                      <td className="py-3 px-4 text-[#64748B]">{t.staff_name || '-'}</td>
                      <td className="py-3 px-4 text-[#64748B] max-w-xs truncate" title={t.notes || ''}>
                        {t.notes || '-'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3 flex items-center justify-between border-t border-[#F1F5F9] text-xs text-[#64748B]">
            <span>{txData.total} movements</span>
            <div className="flex items-center gap-2">
              <button
                disabled={txPage <= 1}
                onClick={() => setTxPage((p) => p - 1)}
                className="p-1.5 rounded-md bg-[#F4F4F2] disabled:opacity-40 cursor-pointer disabled:cursor-default"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span>
                Page {txPage} of {txPages}
              </span>
              <button
                disabled={txPage >= txPages}
                onClick={() => setTxPage((p) => p + 1)}
                className="p-1.5 rounded-md bg-[#F4F4F2] disabled:opacity-40 cursor-pointer disabled:cursor-default"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Item create / edit */}
      {itemForm && (
        <Modal
          title={itemForm.id ? 'Edit Item' : 'New Inventory Item'}
          subtitle={itemForm.id ? `${itemForm.name} (${itemForm.sku})` : 'Add a stock item to the store catalog'}
          onClose={() => setItemForm(null)}
          footer={
            <>
              <button onClick={() => setItemForm(null)} className="btn-secondary flex-1 text-xs">
                Cancel
              </button>
              <button onClick={saveItem} disabled={saving} className="btn-primary flex-1 text-xs disabled:opacity-60">
                {saving ? 'Saving...' : itemForm.id ? 'Save Changes' : 'Create Item'}
              </button>
            </>
          }
        >
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 sm:col-span-1">
              <label className={labelCls}>Name</label>
              <input className={inputCls} value={itemForm.name} onChange={setF('name')} placeholder="e.g. Bath Towel" />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className={labelCls}>SKU</label>
              <input className={`${inputCls} font-mono`} value={itemForm.sku} onChange={setF('sku')} placeholder="e.g. LIN-TWL-01" />
            </div>
            <div>
              <label className={labelCls}>Category</label>
              <select className={inputCls} value={itemForm.categoryId} onChange={setF('categoryId')}>
                <option value="">Uncategorised</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Unit</label>
              <input className={inputCls} value={itemForm.unit} onChange={setF('unit')} placeholder="pcs, bottles, kg" />
            </div>
            <div>
              <label className={labelCls}>Par Level</label>
              <input type="number" min="0" className={inputCls} value={itemForm.parLevel} onChange={setF('parLevel')} />
            </div>
            <div>
              <label className={labelCls}>Reorder Level</label>
              <input type="number" min="0" className={inputCls} value={itemForm.minReorderLevel} onChange={setF('minReorderLevel')} />
            </div>
            <div>
              <label className={labelCls}>Unit Cost ($)</label>
              <input type="number" min="0" step="0.01" className={inputCls} value={itemForm.unitCost} onChange={setF('unitCost')} />
            </div>
            <div>
              <label className={labelCls}>Location</label>
              <input className={inputCls} value={itemForm.location} onChange={setF('location')} placeholder="Central Warehouse" />
            </div>
            {!itemForm.id && (
              <div className="col-span-2">
                <label className={labelCls}>Opening Stock</label>
                <input type="number" min="0" className={inputCls} value={itemForm.currentStock} onChange={setF('currentStock')} />
              </div>
            )}
          </div>

          <div className="p-3 rounded-xl bg-[#F7F7F5] border border-[#E5E7EB] space-y-2">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="flex items-center gap-2 text-xs font-bold text-[#0B1F3A]">
                <Smartphone className="w-4 h-4 text-[#C9A227]" />
                Guests can request this in the app
              </span>
              <input
                type="checkbox"
                checked={itemForm.guestRequestable}
                onChange={setF('guestRequestable')}
                className="w-4 h-4 accent-[#0B1F3A] cursor-pointer"
              />
            </label>
            {itemForm.guestRequestable && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] text-[#64748B]">Max quantity per request</span>
                <input
                  type="number"
                  min="1"
                  max="100"
                  className={`${inputCls} w-20 text-center`}
                  value={itemForm.guestMaxQty}
                  onChange={setF('guestMaxQty')}
                />
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* Category create */}
      {categoryForm && (
        <Modal
          title="New Category"
          subtitle="Group stock items, e.g. Linen, Toiletries, Minibar"
          onClose={() => setCategoryForm(null)}
          footer={
            <>
              <button onClick={() => setCategoryForm(null)} className="btn-secondary flex-1 text-xs">
                Cancel
              </button>
              <button onClick={saveCategory} disabled={saving} className="btn-primary flex-1 text-xs disabled:opacity-60">
                {saving ? 'Saving...' : 'Create Category'}
              </button>
            </>
          }
        >
          <div>
            <label className={labelCls}>Name</label>
            <input
              className={inputCls}
              value={categoryForm.name}
              onChange={(e) => setCategoryForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="e.g. Toiletries"
            />
          </div>
          <div>
            <label className={labelCls}>Description (optional)</label>
            <input
              className={inputCls}
              value={categoryForm.description}
              onChange={(e) => setCategoryForm((p) => ({ ...p, description: e.target.value }))}
            />
          </div>
        </Modal>
      )}

      {/* Stock movement */}
      {movementItem && (
        <Modal
          title="Record Stock Movement"
          subtitle={`${movementItem.name} (${movementItem.sku}) - ${movementItem.current_stock} ${movementItem.unit} in stock`}
          onClose={() => setMovementItem(null)}
          footer={
            <>
              <button onClick={() => setMovementItem(null)} className="btn-secondary flex-1 text-xs">
                Cancel
              </button>
              <button
                onClick={saveMovement}
                disabled={saving || projectedStock < 0 || movementDelta === 0}
                className="btn-primary flex-1 text-xs disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Movement'}
              </button>
            </>
          }
        >
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {Object.entries(MOVEMENT_TYPES).map(([key, def]) => (
              <button
                key={key}
                onClick={() => setMovement((m) => ({ ...m, type: key }))}
                className={`p-2 rounded-lg text-left border cursor-pointer ${
                  movement.type === key
                    ? 'border-[#C9A227] bg-[#FFFBEB]'
                    : 'border-[#E5E7EB] bg-white hover:border-[#C9A227]/50'
                }`}
              >
                <span className="block text-[11px] font-bold text-[#0B1F3A]">{def.label}</span>
                <span className="block text-[10px] text-[#64748B] leading-tight">{def.hint}</span>
              </button>
            ))}
          </div>

          {movement.type === 'adjustment' ? (
            <div>
              <label className={labelCls}>Counted Stock ({movementItem.unit})</label>
              <input
                type="number"
                min="0"
                className={`${inputCls} font-bold`}
                value={movement.counted}
                onChange={(e) => setMovement((m) => ({ ...m, counted: e.target.value }))}
              />
            </div>
          ) : (
            <div>
              <label className={labelCls}>Quantity ({movementItem.unit})</label>
              <input
                type="number"
                min="1"
                className={`${inputCls} font-bold`}
                value={movement.quantity}
                onChange={(e) => setMovement((m) => ({ ...m, quantity: e.target.value }))}
              />
            </div>
          )}

          {(movement.type === 'room_refill' || movement.type === 'minibar_refill') && (
            <div>
              <label className={labelCls}>Room (optional)</label>
              <select
                className={inputCls}
                value={movement.roomId}
                onChange={(e) => setMovement((m) => ({ ...m, roomId: e.target.value }))}
              >
                <option value="">No specific room</option>
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    Room {r.number}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className={labelCls}>Notes / Reference</label>
            <input
              type="text"
              placeholder="e.g. Delivery note #9901"
              value={movement.notes}
              onChange={(e) => setMovement((m) => ({ ...m, notes: e.target.value }))}
              className={inputCls}
            />
          </div>

          <div
            className={`p-3 rounded-lg text-xs flex items-center justify-between ${
              projectedStock < 0 ? 'bg-[#FEE2E2] text-[#DC2626]' : 'bg-[#F7F7F5] text-[#0B1F3A]'
            }`}
          >
            <span>
              Change: <b>{movementDelta > 0 ? '+' : ''}{movementDelta}</b>
            </span>
            <span>
              {projectedStock < 0 ? 'Not enough stock' : <>New stock: <b>{projectedStock} {movementItem.unit}</b></>}
            </span>
          </div>
        </Modal>
      )}

      {/* Minibar restock drawer */}
      {minibarDrawerOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-end">
          <div className="hotel-card w-full max-w-md h-full rounded-none p-6 space-y-5 bg-white flex flex-col justify-between animate-fade-in overflow-y-auto">
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#F1F5F9]">
                <div>
                  <h3 className="font-headline font-bold text-base text-[#0B1F3A]">Minibar Restock</h3>
                  <p className="text-xs text-[#64748B]">
                    Record consumed items. Charges post to the guest folio when the room is checked in.
                  </p>
                </div>
                <button
                  onClick={() => setMinibarDrawerOpen(false)}
                  className="p-1 rounded-lg text-[#64748B] hover:bg-[#F4F4F2] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div>
                <label className={labelCls}>Room</label>
                <select
                  value={selectedRoomId}
                  onChange={(e) => setSelectedRoomId(e.target.value)}
                  className={`${inputCls} font-semibold`}
                >
                  <option value="">Select room...</option>
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {roomOptionLabel(r)}
                      {r.occupied ? ' · occupied' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="text-xs font-bold text-[#0B1F3A] block mb-2">Consumed items</span>
                {minibarItems.length === 0 ? (
                  <p className="text-xs text-[#64748B]">
                    No active items in a category named "Minibar". Create one and add items to it first.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                    {minibarItems.map((mItem) => {
                      const count = minibarSelections[mItem.id] || 0
                      return (
                        <div
                          key={mItem.id}
                          className="p-3 rounded-xl bg-[#F7F7F5] border border-[#E5E7EB] flex items-center justify-between text-xs"
                        >
                          <div>
                            <span className="font-bold text-[#0B1F3A] block">{mItem.name}</span>
                            <span className="text-[11px] text-[#64748B]">
                              Stock: {mItem.current_stock} | Cost: {money(mItem.unit_cost)}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() =>
                                setMinibarSelections((prev) => ({ ...prev, [mItem.id]: Math.max(0, count - 1) }))
                              }
                              className="w-6 h-6 rounded bg-white border border-[#E5E7EB] flex items-center justify-center font-bold text-[#64748B] cursor-pointer"
                            >
                              -
                            </button>
                            <span className="w-4 text-center font-bold">{count}</span>
                            <button
                              disabled={count >= mItem.current_stock}
                              onClick={() => setMinibarSelections((prev) => ({ ...prev, [mItem.id]: count + 1 }))}
                              className="w-6 h-6 rounded bg-white border border-[#E5E7EB] flex items-center justify-center font-bold text-[#64748B] cursor-pointer disabled:opacity-40"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-[#F1F5F9] space-y-2">
              <button
                onClick={handleMinibarRestock}
                disabled={saving}
                className="btn-primary w-full text-xs flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Restock & Charge Folio</span>
              </button>
              <button onClick={() => setMinibarDrawerOpen(false)} className="btn-secondary w-full text-xs">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
