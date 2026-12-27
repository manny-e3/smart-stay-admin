import React, { useState, useEffect } from 'react'
import {
  Truck,
  Plus,
  CheckCircle2,
  Clock,
  Building,
  Mail,
  Phone,
  FileText,
  Search,
  Filter,
  DollarSign,
  PackageCheck,
  Star,
  RefreshCw,
  X,
  Trash2,
} from 'lucide-react'
import procurementService from '../services/procurementService'
import inventoryService from '../services/inventoryService'

export default function ProcurementView() {
  const [orders, setOrders] = useState([])
  const [vendors, setVendors] = useState([])
  const [inventoryItems, setInventoryItems] = useState([])
  const [selectedStatus, setSelectedStatus] = useState(null)
  const [loading, setLoading] = useState(true)

  // Modals
  const [newPoModalOpen, setNewPoModalOpen] = useState(false)
  const [newVendorModalOpen, setNewVendorModalOpen] = useState(false)
  const [vendorToDelete, setVendorToDelete] = useState(null)
  const [deletingVendor, setDeletingVendor] = useState(false)
  const [receiveModalOpen, setReceiveModalOpen] = useState(false)
  const [activePoDetail, setActivePoDetail] = useState(null)

  // New Vendor Form
  const [vendorForm, setVendorForm] = useState({
    companyName: '',
    contactName: '',
    email: '',
    phone: '',
    paymentTerms: 'Net 30',
    address: '',
  })
  const [savingVendor, setSavingVendor] = useState(false)

  // New PO Form
  const [selectedVendorId, setSelectedVendorId] = useState('')
  const [deliveryDate, setDeliveryDate] = useState('')
  const [poNotes, setPoNotes] = useState('')
  const [poLines, setPoLines] = useState([{ itemId: '', orderedQuantity: 10, unitPrice: 0 }])
  const [submittingPo, setSubmittingPo] = useState(false)

  const [toastMessage, setToastMessage] = useState(null)
  const showToast = (msg) => {
    setToastMessage(msg)
    setTimeout(() => setToastMessage(null), 3500)
  }

  const loadData = async () => {
    try {
      setLoading(true)
      const [pos, vends, items] = await Promise.all([
        procurementService.getOrders(selectedStatus),
        procurementService.getVendors(),
        inventoryService.getItems(),
      ])
      setOrders(pos)
      setVendors(vends)
      setInventoryItems(items)
    } catch (err) {
      console.warn('Procurement load error:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [selectedStatus])

  const handleCreateVendor = async (e) => {
    e.preventDefault()
    if (!vendorForm.companyName.trim()) {
      showToast('Please enter the vendor company name')
      return
    }
    try {
      setSavingVendor(true)
      const created = await procurementService.createVendor({
        companyName: vendorForm.companyName.trim(),
        contactName: vendorForm.contactName.trim() || undefined,
        email: vendorForm.email.trim() || undefined,
        phone: vendorForm.phone.trim() || undefined,
        paymentTerms: vendorForm.paymentTerms || 'Net 30',
        address: vendorForm.address.trim() || undefined,
      })
      showToast(`Vendor "${vendorForm.companyName.trim()}" added!`)
      setNewVendorModalOpen(false)
      setVendorForm({ companyName: '', contactName: '', email: '', phone: '', paymentTerms: 'Net 30', address: '' })
      await loadData()
      if (created?.id) setSelectedVendorId(String(created.id))
    } catch (err) {
      showToast(err.message || 'Failed to add vendor')
    } finally {
      setSavingVendor(false)
    }
  }

  const handleConfirmDeleteVendor = async () => {
    if (!vendorToDelete) return
    try {
      setDeletingVendor(true)
      await procurementService.deleteVendor(vendorToDelete.id)
      showToast(`Vendor "${vendorToDelete.company_name}" removed`)
      if (String(selectedVendorId) === String(vendorToDelete.id)) setSelectedVendorId('')
      setVendorToDelete(null)
      await loadData()
    } catch (err) {
      showToast(err.message || 'Failed to delete vendor')
    } finally {
      setDeletingVendor(false)
    }
  }

  const handleCreatePo = async () => {
    if (submittingPo) return
    if (!selectedVendorId) {
      showToast('Please select a supplier vendor')
      return
    }

    const validLines = poLines.filter((l) => l.itemId && l.orderedQuantity > 0)
    if (validLines.length === 0) {
      showToast('Please add at least one inventory item to order')
      return
    }

    try {
      setSubmittingPo(true)
      const created = await procurementService.createOrder({
        vendorId: Number(selectedVendorId),
        expectedDeliveryDate: deliveryDate,
        notes: poNotes,
        items: validLines.map((l) => ({
          itemId: Number(l.itemId),
          orderedQuantity: Number(l.orderedQuantity),
          unitPrice: Number(l.unitPrice),
        })),
      })
      showToast(
        created?.emailSent
          ? `Purchase Order ${created.poNumber} created and emailed to vendor!`
          : created?.emailError
            ? `PO ${created.poNumber} created, but email failed: ${created.emailError}`
            : `Purchase Order ${created.poNumber} created and dispatched!`,
      )
      setNewPoModalOpen(false)
      loadData()
    } catch (err) {
      showToast(err.message || 'Failed to create PO')
    } finally {
      setSubmittingPo(false)
    }
  }

  const handleOpenReceive = async (po) => {
    try {
      const detail = await procurementService.getOrderDetail(po.id)
      setActivePoDetail(detail)
      setReceiveModalOpen(true)
    } catch (err) {
      showToast('Could not load PO details')
    }
  }

  const handleConfirmReceive = async () => {
    if (!activePoDetail) return
    try {
      const payload = activePoDetail.items.map((it) => ({
        itemId: it.item_id,
        qtyReceived: it.ordered_quantity,
      }))
      await procurementService.receiveOrder(activePoDetail.id, payload)
      showToast(`Goods received for ${activePoDetail.po_number}. Inventory stock updated!`)
      setReceiveModalOpen(false)
      loadData()
    } catch (err) {
      showToast(err.message || 'Receive dock error')
    }
  }

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-[#0B1F3A] text-white shadow-lg border border-white/10 animate-fade-in text-xs font-semibold">
          <div className="w-2 h-2 rounded-full bg-[#FED255]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* View Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold tracking-widest text-[#7587A7] uppercase block mb-1">
            SUPPLIER NETWORK & PROCUREMENT
          </span>
          <h1 className="headline-xl">Procurement & Purchase Orders</h1>
          <p className="body-md text-[#64748B] mt-1">
            Vendor contracts, purchase orders lifecycle, and receiving dock automated stock intake.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setNewVendorModalOpen(true)}
            className="btn-secondary text-xs flex items-center gap-2"
          >
            <Building className="w-4 h-4" />
            <span>Add Vendor</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setPoLines([{ itemId: '', orderedQuantity: 10, unitPrice: 0 }])
              setNewPoModalOpen(true)
            }}
            className="btn-primary text-xs flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>Create Purchase Order</span>
          </button>
        </div>
      </div>

      {/* Verified Vendors Carousel / Grid */}
      <div>
        <h2 className="font-headline font-bold text-sm text-[#0B1F3A] mb-3">
          Contracted Property Vendors
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {vendors.map((v) => (
            <div key={v.id} className="hotel-card p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="font-headline font-bold text-sm text-[#0B1F3A] truncate">
                    {v.company_name}
                  </h3>
                  <span className="text-[11px] text-[#64748B] block mt-0.5 truncate">
                    Attn: {v.contact_name || 'Accounts Representative'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FEF3C7] text-[#D97706] flex items-center gap-1">
                    <Star className="w-3 h-3 fill-[#D97706]" />
                    <span>{v.rating || '4.5'}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setVendorToDelete(v)}
                    title={`Delete ${v.company_name}`}
                    className="p-1.5 rounded-lg text-[#94A3B8] hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="space-y-1.5 text-xs text-[#64748B] border-t border-[#F1F5F9] pt-2.5">
                <div className="flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-[#94A3B8]" />
                  <span className="truncate">{v.email || 'vendor@smartstay.local'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-[#94A3B8]" />
                  <span>{v.phone || '+1 (555) 234-5678'}</span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[#F1F5F9] text-[11px]">
                <span className="text-[#94A3B8]">Terms:</span>
                <span className="font-bold text-[#0B1F3A]">{v.payment_terms || 'Net 30'}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Orders Filter & Table */}
      <div className="hotel-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pb-3 border-b border-[#F1F5F9]">
          <div className="flex items-center gap-2">
            <Truck className="w-4 h-4 text-[#C9A227]" />
            <h2 className="font-headline font-bold text-sm text-[#0B1F3A]">
              Purchase Orders Ledger
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            {[null, 'ordered', 'received', 'draft'].map((status) => (
              <button
                key={status || 'all'}
                onClick={() => setSelectedStatus(status)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition-colors cursor-pointer ${
                  selectedStatus === status
                    ? 'bg-[#0B1F3A] text-white shadow-xs'
                    : 'bg-[#F4F4F2] text-[#64748B] hover:text-[#0B1F3A]'
                }`}
              >
                {status || 'All Orders'}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F7F7F5] border-b border-[#E5E7EB] text-[#64748B] font-bold uppercase tracking-wider text-[10px]">
                <th className="py-3 px-4">PO Number</th>
                <th className="py-3 px-4">Vendor Supplier</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-center">Expected Delivery</th>
                <th className="py-3 px-4 text-right">Order Total</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {loading ? (
                <tr>
                  <td colSpan="6" className="py-12 text-center text-[#64748B]">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto text-[#C9A227] mb-1" />
                    <span>Loading purchase orders...</span>
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-12 text-center text-[#64748B]">
                    No purchase orders in this status.
                  </td>
                </tr>
              ) : (
                orders.map((po) => {
                  const isReceived = po.status === 'received'
                  return (
                    <tr key={po.id} className="hover:bg-[#F9F9F7] transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-[#0B1F3A]">
                        {po.po_number}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-[#0B1F3A]">
                        {po.vendor_name}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${
                            isReceived
                              ? 'bg-[#ECFDF5] text-[#059669]'
                              : 'bg-[#DBEAFE] text-[#2563EB]'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${isReceived ? 'bg-[#059669]' : 'bg-[#2563EB] animate-pulse'}`} />
                          {po.status.toUpperCase()}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center text-[#64748B]">
                        {po.expected_delivery_date
                          ? new Date(po.expected_delivery_date).toLocaleDateString()
                          : 'Pending Dispatch'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-sm text-[#0B1F3A]">
                        ₦{Number(po.total_amount).toLocaleString('en-NG', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {!isReceived ? (
                          <button
                            onClick={() => handleOpenReceive(po)}
                            className="btn-primary text-[11px] py-1 px-3 flex items-center gap-1 ml-auto"
                          >
                            <PackageCheck className="w-3.5 h-3.5" />
                            <span>Receive Dock</span>
                          </button>
                        ) : (
                          <span className="text-[#059669] font-bold text-[11px] flex items-center justify-end gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Inventory Ingested</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* New Purchase Order Modal */}
      {newPoModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="hotel-card w-full max-w-lg p-6 space-y-4 bg-white animate-fade-in max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#F1F5F9]">
              <div>
                <h3 className="font-headline font-bold text-base text-[#0B1F3A]">
                  New Purchase Order
                </h3>
                <p className="text-xs text-[#64748B]">
                  Issue vendor procurement requisition with auto-receiving hooks.
                </p>
              </div>
              <button
                onClick={() => setNewPoModalOpen(false)}
                className="p-1 rounded-lg text-[#64748B] hover:bg-[#F4F4F2]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold text-[#64748B] uppercase">
                    Supplier Vendor:
                  </label>
                  <button
                    type="button"
                    onClick={() => setNewVendorModalOpen(true)}
                    className="text-[11px] font-bold text-[#C9A227] hover:underline flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add New Vendor</span>
                  </button>
                </div>
                <select
                  value={selectedVendorId}
                  onChange={(e) => setSelectedVendorId(e.target.value)}
                  className="w-full bg-white border border-[#E5E7EB] rounded-lg px-2.5 py-2 text-xs font-semibold focus:outline-none focus:border-[#C9A227]"
                >
                  <option value="">Select Vendor...</option>
                  {vendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.company_name} ({v.payment_terms})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold text-[#64748B] uppercase block mb-1">
                  Expected Delivery Date:
                </label>
                <input
                  type="date"
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                  className="w-full bg-white border border-[#E5E7EB] rounded-lg px-2.5 py-2 text-xs focus:outline-none focus:border-[#C9A227]"
                />
              </div>

              {/* Line Items */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-[#0B1F3A]">Order Lines:</span>
                  <button
                    onClick={() =>
                      setPoLines([...poLines, { itemId: '', orderedQuantity: 10, unitPrice: 0 }])
                    }
                    className="text-[11px] font-bold text-[#C9A227] hover:underline flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add Item</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {poLines.map((line, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <select
                        value={line.itemId}
                        onChange={(e) => {
                          const itemId = e.target.value
                          const it = inventoryItems.find((i) => i.id === Number(itemId))
                          const updated = [...poLines]
                          updated[idx] = {
                            ...updated[idx],
                            itemId,
                            unitPrice: it ? Number(it.unit_cost) : 0,
                          }
                          setPoLines(updated)
                        }}
                        className="flex-1 bg-white border border-[#E5E7EB] rounded-lg px-2 py-1.5 text-xs font-semibold"
                      >
                        <option value="">Choose Inventory Item...</option>
                        {inventoryItems.map((i) => (
                          <option key={i.id} value={i.id}>
                            {i.name} (Stock: {i.current_stock})
                          </option>
                        ))}
                      </select>

                      <input
                        type="number"
                        min="1"
                        placeholder="Qty"
                        value={line.orderedQuantity}
                        onChange={(e) => {
                          const updated = [...poLines]
                          updated[idx].orderedQuantity = Number(e.target.value)
                          setPoLines(updated)
                        }}
                        className="w-20 bg-white border border-[#E5E7EB] rounded-lg px-2 py-1.5 text-xs font-bold text-center"
                      />

                      <div className="w-20 text-right font-bold text-xs">
                        ₦{(line.unitPrice * line.orderedQuantity).toLocaleString('en-NG', { minimumFractionDigits: 2 })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-3 border-t border-[#F1F5F9]">
              <button
                onClick={() => setNewPoModalOpen(false)}
                disabled={submittingPo}
                className="btn-secondary flex-1 text-xs"
              >
                Cancel
              </button>
              <button
                onClick={handleCreatePo}
                disabled={submittingPo}
                className="btn-primary flex-1 text-xs disabled:opacity-60"
              >
                {submittingPo ? 'Submitting...' : 'Submit Purchase Order'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Vendor Modal */}
      {newVendorModalOpen && (
        <div className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleCreateVendor}
            className="hotel-card w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-6 space-y-4 bg-white animate-fade-in max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#F1F5F9]">
              <div>
                <h3 className="font-headline font-bold text-base text-[#0B1F3A]">Add Supplier Vendor</h3>
                <p className="text-xs text-[#64748B]">Register a new vendor for purchase orders and stock intake.</p>
              </div>
              <button
                type="button"
                onClick={() => setNewVendorModalOpen(false)}
                className="p-1 rounded-lg text-[#64748B] hover:bg-[#F4F4F2]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-[11px] font-bold text-[#64748B] uppercase block mb-1">Company Name *</label>
                <input
                  required
                  autoFocus
                  type="text"
                  placeholder="e.g. Lagos Fresh Foods & Supplies"
                  value={vendorForm.companyName}
                  onChange={(e) => setVendorForm((f) => ({ ...f, companyName: e.target.value }))}
                  className="w-full bg-white border border-[#E5E7EB] rounded-lg px-2.5 py-2 text-xs focus:outline-none focus:border-[#C9A227]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-[#64748B] uppercase block mb-1">Contact Person</label>
                  <input
                    type="text"
                    placeholder="e.g. Chinedu Okafor"
                    value={vendorForm.contactName}
                    onChange={(e) => setVendorForm((f) => ({ ...f, contactName: e.target.value }))}
                    className="w-full bg-white border border-[#E5E7EB] rounded-lg px-2.5 py-2 text-xs focus:outline-none focus:border-[#C9A227]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#64748B] uppercase block mb-1">Payment Terms</label>
                  <select
                    value={vendorForm.paymentTerms}
                    onChange={(e) => setVendorForm((f) => ({ ...f, paymentTerms: e.target.value }))}
                    className="w-full bg-white border border-[#E5E7EB] rounded-lg px-2.5 py-2 text-xs font-semibold focus:outline-none focus:border-[#C9A227]"
                  >
                    <option value="On Delivery">On Delivery</option>
                    <option value="Net 7">Net 7</option>
                    <option value="Net 15">Net 15</option>
                    <option value="Net 30">Net 30</option>
                    <option value="Prepaid">Prepaid</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-[#64748B] uppercase block mb-1">Phone</label>
                  <input
                    type="tel"
                    placeholder="+234 800 000 0000"
                    value={vendorForm.phone}
                    onChange={(e) => setVendorForm((f) => ({ ...f, phone: e.target.value }))}
                    className="w-full bg-white border border-[#E5E7EB] rounded-lg px-2.5 py-2 text-xs focus:outline-none focus:border-[#C9A227]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#64748B] uppercase block mb-1">Email</label>
                  <input
                    type="email"
                    placeholder="orders@vendor.com"
                    value={vendorForm.email}
                    onChange={(e) => setVendorForm((f) => ({ ...f, email: e.target.value }))}
                    className="w-full bg-white border border-[#E5E7EB] rounded-lg px-2.5 py-2 text-xs focus:outline-none focus:border-[#C9A227]"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-[#64748B] uppercase block mb-1">Address (optional)</label>
                <input
                  type="text"
                  placeholder="Office or warehouse address"
                  value={vendorForm.address}
                  onChange={(e) => setVendorForm((f) => ({ ...f, address: e.target.value }))}
                  className="w-full bg-white border border-[#E5E7EB] rounded-lg px-2.5 py-2 text-xs focus:outline-none focus:border-[#C9A227]"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 pt-3 border-t border-[#F1F5F9]">
              <button
                type="button"
                onClick={() => setNewVendorModalOpen(false)}
                className="btn-secondary flex-1 text-xs"
                disabled={savingVendor}
              >
                Cancel
              </button>
              <button type="submit" className="btn-primary flex-1 text-xs" disabled={savingVendor}>
                {savingVendor ? 'Saving...' : 'Save Vendor'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Vendor Confirmation Modal */}
      {vendorToDelete && (
        <div
          className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !deletingVendor && setVendorToDelete(null)}
        >
          <div
            className="hotel-card w-full max-w-sm p-6 space-y-4 bg-white animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-headline font-bold text-base text-[#0B1F3A]">Delete Vendor</h3>
                <p className="text-xs text-[#64748B] mt-1">
                  Remove <strong className="text-[#0B1F3A]">{vendorToDelete.company_name}</strong> from your active supplier list? Existing purchase orders will stay in your history.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 pt-2 border-t border-[#F1F5F9]">
              <button
                type="button"
                onClick={() => setVendorToDelete(null)}
                disabled={deletingVendor}
                className="btn-secondary flex-1 text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteVendor}
                disabled={deletingVendor}
                className="flex-1 text-xs font-bold px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white transition-colors cursor-pointer disabled:opacity-60"
              >
                {deletingVendor ? 'Removing...' : 'Delete Vendor'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Receiving Dock Inspection Modal */}
      {receiveModalOpen && activePoDetail && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="hotel-card w-full max-w-md p-6 space-y-4 bg-white animate-fade-in">
            <div className="flex items-center justify-between pb-3 border-b border-[#F1F5F9]">
              <div>
                <h3 className="font-headline font-bold text-base text-[#0B1F3A]">
                  Receiving Dock Inspection
                </h3>
                <p className="text-xs text-[#64748B]">
                  Confirm shipment delivery for {activePoDetail.po_number}
                </p>
              </div>
              <button
                onClick={() => setReceiveModalOpen(false)}
                className="p-1 rounded-lg text-[#64748B] hover:bg-[#F4F4F2]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-bold text-[#0B1F3A] block">
                Delivered Line Items:
              </span>
              <div className="divide-y divide-[#E5E7EB] border border-[#E5E7EB] rounded-xl p-3 bg-[#F7F7F5] space-y-2">
                {activePoDetail.items?.map((it, idx) => (
                  <div key={idx} className="flex justify-between items-center text-xs py-1">
                    <div>
                      <span className="font-bold text-[#0B1F3A] block">{it.item_name}</span>
                      <span className="text-[10px] text-[#64748B]">SKU: {it.item_sku}</span>
                    </div>
                    <span className="font-bold text-sm text-[#059669]">
                      ✓ {it.ordered_quantity} {it.item_unit}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#ECFDF5] text-[#065F46] text-xs">
              ⚡ Confirming receipt will automatically credit warehouse stock and generate audit intake records.
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={() => setReceiveModalOpen(false)}
                className="btn-secondary flex-1 text-xs"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmReceive}
                className="btn-primary flex-1 text-xs flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Verify & Ingest Stock</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
