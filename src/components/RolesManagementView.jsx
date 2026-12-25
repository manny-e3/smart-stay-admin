import React, { useEffect, useMemo, useState } from 'react'
import {
  ShieldCheck,
  Users,
  RotateCcw,
  Save,
  Lock,
  Check,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Plus,
  Pencil,
  Trash2,
  X,
} from 'lucide-react'
import { api } from '../services/apiClient'
import staffService from '../services/staffService'
import {
  ROLE_CATALOG,
  MODULE_CATALOG,
  ROLE_ALLOWED_PREFIXES,
  setRoleConfig,
} from '../utils/roleAccess'

const BASE_ROLE_OPTIONS = [
  { id: 'service', label: 'Room Service / Outlet (Orders, Requests, Housekeeping)' },
  { id: 'front_desk', label: 'Front Desk (Check-ins, Stays, Guests, Rooms)' },
  { id: 'storekeeper', label: 'Store Department (Inventory & Procurement)' },
  { id: 'accountant', label: 'Accounts Department (Folios, Payments, Audit)' },
  { id: 'auditor', label: 'Auditor (Read-Only Transactions & Reports)' },
  { id: 'maintenance', label: 'Maintenance (Alerts, Rooms, Energy, Dustbins)' },
  { id: 'manager', label: 'Manager (Full Operational Oversight)' },
]

const toSlug = (name) =>
  String(name || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 50)

export default function RolesManagementView() {
  const [selectedRoleId, setSelectedRoleId] = useState('service')
  const [overrides, setOverrides] = useState({})
  const [savedOverrides, setSavedOverrides] = useState({})
  const [customRoles, setCustomRoles] = useState([])
  const [savedCustomRoles, setSavedCustomRoles] = useState([])
  const [staffByRole, setStaffByRole] = useState({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState(null)

  // Add / Edit / Delete role modals
  const [roleModal, setRoleModal] = useState(null) // null | { mode: 'create' | 'edit', role? }
  const [deleteTarget, setDeleteTarget] = useState(null)

  const showToast = (message, tone = 'ok') => {
    setToast({ message, tone })
    setTimeout(() => setToast(null), 3500)
  }

  useEffect(() => {
    let alive = true
    const load = async () => {
      try {
        setLoading(true)
        const [roleConfigRes, staffRes] = await Promise.all([
          api.get('/admin/settings/role-access').catch(() => ({})),
          staffService.listStaff({ limit: 200 }).catch(() => ({ items: [] })),
        ])
        if (!alive) return
        const map =
          roleConfigRes?.roleAccess && typeof roleConfigRes.roleAccess === 'object'
            ? roleConfigRes.roleAccess
            : roleConfigRes && typeof roleConfigRes === 'object' && !Array.isArray(roleConfigRes) && !roleConfigRes.customRoles
              ? roleConfigRes
              : {}
        const customs = Array.isArray(roleConfigRes?.customRoles) ? roleConfigRes.customRoles : []

        setOverrides(map)
        setSavedOverrides(map)
        setCustomRoles(customs)
        setSavedCustomRoles(customs)
        setRoleConfig({ roleAccess: map, customRoles: customs })

        const counts = {}
        const list = staffRes?.items || (Array.isArray(staffRes) ? staffRes : [])
        for (const s of list) {
          if (s?.role) counts[s.role] = (counts[s.role] || 0) + 1
        }
        setStaffByRole(counts)
      } catch (err) {
        if (alive) showToast(err.message || 'Could not load roles', 'error')
      } finally {
        if (alive) setLoading(false)
      }
    }
    load()
    return () => {
      alive = false
    }
  }, [])

  const allRoles = useMemo(
    () => [
      ...ROLE_CATALOG,
      ...customRoles.map((r) => ({
        ...r,
        badge: 'bg-teal-100 text-teal-800 border-teal-200',
        isCustom: true,
      })),
    ],
    [customRoles],
  )

  const selectedRole = useMemo(
    () => allRoles.find((r) => r.id === selectedRoleId) || allRoles[0],
    [allRoles, selectedRoleId],
  )

  const defaultPathsFor = (role) => {
    if (!role) return []
    if (ROLE_ALLOWED_PREFIXES[role.id]) return ROLE_ALLOWED_PREFIXES[role.id]
    if (role.baseRole && ROLE_ALLOWED_PREFIXES[role.baseRole]) return ROLE_ALLOWED_PREFIXES[role.baseRole]
    return ['/room-service']
  }

  const effectivePathsFor = (role) => {
    if (!role) return []
    if (role.id === 'admin') return ROLE_ALLOWED_PREFIXES.admin
    const custom = overrides?.[role.id]
    if (Array.isArray(custom) && custom.length > 0) return custom
    return defaultPathsFor(role)
  }

  const activePaths = effectivePathsFor(selectedRole)
  const isDirty =
    JSON.stringify(overrides) !== JSON.stringify(savedOverrides) ||
    JSON.stringify(customRoles) !== JSON.stringify(savedCustomRoles)
  const isCustomOverridesFor = (roleId) => Array.isArray(overrides?.[roleId]) && overrides[roleId].length > 0

  const persistAll = async (nextOverrides, nextCustomRoles, message) => {
    try {
      setSaving(true)
      await api.put('/admin/settings', {
        role_access: nextOverrides,
        custom_roles: nextCustomRoles,
      })
      setOverrides(nextOverrides)
      setSavedOverrides(nextOverrides)
      setCustomRoles(nextCustomRoles)
      setSavedCustomRoles(nextCustomRoles)
      setRoleConfig({ roleAccess: nextOverrides, customRoles: nextCustomRoles })
      showToast(message)
      return true
    } catch (err) {
      showToast(err.message || 'Could not save role configuration', 'error')
      return false
    } finally {
      setSaving(false)
    }
  }

  const toggleModule = (path) => {
    if (selectedRole.locked) return
    const current = new Set(activePaths)
    if (current.has(path)) {
      if (current.size <= 1) {
        showToast('Each role must keep at least one accessible module.', 'error')
        return
      }
      current.delete(path)
    } else {
      current.add(path)
    }
    setOverrides((prev) => ({
      ...prev,
      [selectedRole.id]: [...current],
    }))
  }

  const resetRoleToDefault = () => {
    if (selectedRole.locked) return
    setOverrides((prev) => {
      const next = { ...prev }
      delete next[selectedRole.id]
      return next
    })
  }

  const handleSaveRoleModal = async (form) => {
    if (roleModal.mode === 'create') {
      const id = toSlug(form.name)
      if (!id || id.length < 2) {
        showToast('Enter a valid role name (at least 2 letters).', 'error')
        return
      }
      if (allRoles.some((r) => r.id === id) || id === 'super_admin') {
        showToast(`A role with ID "${id}" already exists.`, 'error')
        return
      }
      const newRole = {
        id,
        name: form.name.trim(),
        department: form.department.trim() || 'General',
        description: form.description.trim() || '',
        baseRole: form.baseRole || 'service',
      }
      const nextCustomRoles = [...customRoles, newRole]
      const initialPaths = ROLE_ALLOWED_PREFIXES[newRole.baseRole] || ['/room-service']
      const nextOverrides = { ...overrides, [id]: initialPaths.filter((p) => p !== '/stays' && p !== '/folios') }
      const ok = await persistAll(nextOverrides, nextCustomRoles, `Role "${newRole.name}" created.`)
      if (ok) {
        setRoleModal(null)
        setSelectedRoleId(id)
      }
    } else {
      const targetId = roleModal.role.id
      const nextCustomRoles = customRoles.map((r) =>
        r.id === targetId
          ? {
              ...r,
              name: form.name.trim(),
              department: form.department.trim() || 'General',
              description: form.description.trim() || '',
              baseRole: form.baseRole || r.baseRole || 'service',
            }
          : r,
      )
      const ok = await persistAll(overrides, nextCustomRoles, `Role "${form.name.trim()}" updated.`)
      if (ok) setRoleModal(null)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    const assigned = staffByRole[deleteTarget.id] || 0
    if (assigned > 0) {
      showToast(`Cannot delete "${deleteTarget.name}": ${assigned} staff member(s) are assigned to it. Reassign them first.`, 'error')
      setDeleteTarget(null)
      return
    }
    const nextCustomRoles = customRoles.filter((r) => r.id !== deleteTarget.id)
    const nextOverrides = { ...overrides }
    delete nextOverrides[deleteTarget.id]
    const ok = await persistAll(nextOverrides, nextCustomRoles, `Role "${deleteTarget.name}" deleted.`)
    if (ok) {
      setDeleteTarget(null)
      if (selectedRoleId === deleteTarget.id) setSelectedRoleId('service')
    }
  }

  return (
    <div className="space-y-6">
      {toast && (
        <div
          role="status"
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-xl px-4 py-3 shadow-xl text-xs font-semibold ${
            toast.tone === 'error' ? 'bg-[#DC2626] text-white' : 'bg-[#0B1F3A] text-white'
          }`}
        >
          {toast.tone === 'error' ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4 text-[#FED255]" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold tracking-widest text-[#7587A7] uppercase block mb-1">
            ACCESS CONTROL & DEPARTMENT ISOLATION
          </span>
          <h1 className="headline-xl flex items-center gap-2.5">
            <ShieldCheck className="w-7 h-7 text-[#C9A227]" />
            <span>Roles Management</span>
          </h1>
          <p className="body-md text-[#64748B] mt-1">
            Create custom department roles, edit permissions, and control exactly which screens each role can access.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setRoleModal({ mode: 'create' })}
            className="btn-secondary text-xs flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Add Role</span>
          </button>
          {isDirty && (
            <span className="text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
              Unsaved changes
            </span>
          )}
          <button
            type="button"
            onClick={() => persistAll(overrides, customRoles, 'Role permissions saved and applied.')}
            disabled={saving || !isDirty}
            className="btn-primary text-xs flex items-center gap-2 disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>Save Permissions</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-24 text-[#64748B] text-sm">
          <Loader2 className="w-5 h-5 animate-spin mr-2 text-[#C9A227]" />
          Loading roles & access rules…
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Department Roles List */}
          <div className="lg:col-span-4 space-y-2.5">
            <div className="text-[11px] font-bold tracking-wider uppercase text-[#64748B] px-1">
              Hotel Department Roles ({allRoles.length})
            </div>
            <div className="space-y-2">
              {allRoles.map((role) => {
                const active = role.id === selectedRole.id
                const count = staffByRole[role.id] || 0
                const modCount = effectivePathsFor(role).filter((p) => p !== '/stays' && p !== '/folios').length
                return (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => setSelectedRoleId(role.id)}
                    className={`w-full text-left rounded-2xl border p-4 transition-all cursor-pointer ${
                      active
                        ? 'bg-[#0B1F3A] text-white border-[#0B1F3A] shadow-md'
                        : 'bg-white text-[#0B1F3A] border-[#E5E7EB] hover:border-[#CBD5E1]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-headline font-bold text-sm truncate">{role.name}</span>
                          {role.locked && (
                            <Lock className={`w-3.5 h-3.5 ${active ? 'text-[#FED255]' : 'text-[#94A3B8]'}`} />
                          )}
                          {(role.isCustom || isCustomOverridesFor(role.id)) && (
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                                active ? 'bg-[#FED255] text-[#0B1F3A]' : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {role.isCustom ? 'Custom Role' : 'Modified'}
                            </span>
                          )}
                        </div>
                        <div className={`text-[11px] mt-0.5 ${active ? 'text-white/70' : 'text-[#64748B]'}`}>
                          {role.department}
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                          active ? 'bg-white/15 text-white' : 'bg-[#F1F5F9] text-[#475569]'
                        }`}
                      >
                        <Users className="w-3 h-3" />
                        {count}
                      </span>
                    </div>
                    <div className={`text-[11px] mt-2 ${active ? 'text-[#FED255]' : 'text-[#64748B]'}`}>
                      {modCount} module{modCount === 1 ? '' : 's'} enabled
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Right: Module Access Matrix */}
          <div className="lg:col-span-8 bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden">
            <div className="px-6 py-5 border-b border-[#E5E7EB] bg-[#F9F9F7] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="font-headline font-bold text-lg text-[#0B1F3A]">{selectedRole.name}</h2>
                  <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${selectedRole.badge}`}>
                    {selectedRole.id}
                  </span>
                </div>
                <p className="text-xs text-[#64748B] mt-1">
                  {selectedRole.description || `Custom role in ${selectedRole.department}.`}
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap shrink-0">
                {selectedRole.isCustom && (
                  <>
                    <button
                      type="button"
                      onClick={() => setRoleModal({ mode: 'edit', role: selectedRole })}
                      className="btn-secondary text-xs flex items-center gap-1.5"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(selectedRole)}
                      className="h-9 px-3 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </>
                )}
                {!selectedRole.locked && isCustomOverridesFor(selectedRole.id) && (
                  <button
                    type="button"
                    onClick={resetRoleToDefault}
                    className="btn-secondary text-xs flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                )}
              </div>
            </div>

            {selectedRole.locked && (
              <div className="mx-6 mt-5 p-3.5 rounded-xl bg-purple-50 border border-purple-200 text-xs text-purple-900 flex items-center gap-2.5">
                <Lock className="w-4 h-4 shrink-0 text-purple-700" />
                <span>
                  <strong>IT / Hotel Admin</strong> always retains full hotel access (including Staff Accounts and Roles Management) so administrators cannot be locked out.
                </span>
              </div>
            )}

            <div className="p-6 space-y-6">
              {MODULE_CATALOG.map((group) => (
                <div key={group.group} className="space-y-2.5">
                  <h3 className="text-[11px] font-bold tracking-widest uppercase text-[#64748B]">
                    {group.group}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {group.items.map((mod) => {
                      const enabled = activePaths.includes(mod.path)
                      return (
                        <button
                          key={mod.path}
                          type="button"
                          disabled={selectedRole.locked}
                          onClick={() => toggleModule(mod.path)}
                          className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border text-left transition-all ${
                            enabled
                              ? 'bg-[#F8FAFC] border-[#0B1F3A]/30'
                              : 'bg-white border-[#E5E7EB] opacity-75 hover:opacity-100'
                          } ${selectedRole.locked ? 'cursor-default' : 'cursor-pointer hover:border-[#C9A227]'}`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#0B1F3A] truncate">{mod.label}</div>
                            <div className="text-[11px] text-[#64748B] truncate mt-0.5">{mod.hint}</div>
                          </div>
                          <span
                            className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                              enabled
                                ? 'bg-[#0B1F3A] text-[#FED255]'
                                : 'bg-[#F1F5F9] text-transparent border border-[#CBD5E1]'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Role Modal */}
      {roleModal && (
        <RoleFormModal
          mode={roleModal.mode}
          role={roleModal.role}
          saving={saving}
          onClose={() => setRoleModal(null)}
          onSubmit={handleSaveRoleModal}
        />
      )}

      {/* Delete Role Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#0B1F3A]/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => !saving && setDeleteTarget(null)}
        >
          <div
            className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl shadow-2xl border border-[#E5E7EB] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#F1F5F9]">
              <h3 className="font-headline font-bold text-base text-[#0B1F3A]">Delete Role</h3>
              <button type="button" onClick={() => setDeleteTarget(null)} className="p-1 text-[#64748B] hover:bg-[#F1F5F9] rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="px-6 py-4 text-xs text-[#475569] space-y-2">
              <p>
                Delete custom role <strong className="text-[#0B1F3A]">{deleteTarget.name}</strong> ({deleteTarget.id})?
              </p>
              <p className="text-[#64748B]">
                This removes the role and its custom permission configuration. Staff assigned to it must be reassigned first.
              </p>
            </div>
            <div className="flex justify-end gap-2 px-6 py-4 bg-[#F9F9F7] border-t border-[#E5E7EB]">
              <button type="button" className="btn-secondary text-xs" onClick={() => setDeleteTarget(null)} disabled={saving}>
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={saving}
                className="h-9 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                <span>Delete Role</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function RoleFormModal({ mode, role, saving, onClose, onSubmit }) {
  const isEdit = mode === 'edit'
  const [name, setName] = useState(role?.name || '')
  const [department, setDepartment] = useState(role?.department || '')
  const [description, setDescription] = useState(role?.description || '')
  const [baseRole, setBaseRole] = useState(role?.baseRole || 'service')

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!name.trim()) return
    onSubmit({ name, department, description, baseRole })
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B1F3A]/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={() => !saving && onClose()}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl shadow-2xl border border-[#E5E7EB] overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#F1F5F9]">
          <div>
            <h3 className="font-headline font-bold text-base text-[#0B1F3A]">
              {isEdit ? 'Edit Custom Role' : 'Create Department Role'}
            </h3>
            <p className="text-xs text-[#64748B]">
              {isEdit ? `Update details for ${role.id}` : 'Add a new outlet or department role and customize its screens.'}
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-[#64748B] hover:bg-[#F1F5F9] rounded-lg">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <label className="block">
            <span className="text-xs font-semibold text-[#475569] block mb-1">Role Name *</span>
            <input
              required
              autoFocus
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Bar Outlet, Laundry Desk, Pool Bar"
              className="w-full border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#C9A227]"
            />
            {!isEdit && name.trim() && (
              <span className="text-[11px] text-[#64748B] mt-1 block">
                Role ID: <code className="font-mono text-[#0B1F3A]">{toSlug(name)}</code>
              </span>
            )}
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-[#475569] block mb-1">Department</span>
            <input
              maxLength={80}
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="e.g. Food & Beverage, Laundry, Spa"
              className="w-full border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#C9A227]"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-[#475569] block mb-1">API Permission Template</span>
            <select
              value={baseRole}
              onChange={(e) => setBaseRole(e.target.value)}
              className="w-full border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs bg-white focus:outline-none focus:border-[#C9A227]"
            >
              {BASE_ROLE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-[#475569] block mb-1">Description (optional)</span>
            <textarea
              rows={2}
              maxLength={240}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What this department role is responsible for..."
              className="w-full border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#C9A227]"
            />
          </label>
        </div>

        <div className="flex justify-end gap-2 px-6 py-4 bg-[#F9F9F7] border-t border-[#E5E7EB]">
          <button type="button" className="btn-secondary text-xs" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="btn-primary text-xs flex items-center gap-1.5" disabled={saving || !name.trim()}>
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{isEdit ? 'Save Role' : 'Create Role'}</span>
          </button>
        </div>
      </form>
    </div>
  )
}
