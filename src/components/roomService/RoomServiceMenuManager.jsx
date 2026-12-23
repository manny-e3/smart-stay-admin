import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Plus, Pencil, Trash2, Upload, Download, Loader2, ImagePlus, X, Search, Eye, EyeOff, Coffee, UtensilsCrossed } from 'lucide-react'
import roomServiceService from '../../services/roomServiceService'
import { formatMoney } from '../../utils/money'
import { resolvePhotoUrl } from '../../utils/photoUrl'
import { parseMenuCsv, MENU_CSV_TEMPLATE } from './menuCsv'

const SECTIONS = [
  { id: 'food', label: 'Food', icon: UtensilsCrossed },
  { id: 'drinks', label: 'Drinks', icon: Coffee },
]

const EMPTY_ITEM = { name: '', description: '', price: '', taxRate: '7.5', categoryId: '', imageUrl: '', isAvailable: true }

/** Food & drinks menu that guests order from in the app. Managers and admins only. */
export default function RoomServiceMenuManager({ onToast }) {
  const [menu, setMenu] = useState(null)
  const [loading, setLoading] = useState(true)
  const [section, setSection] = useState('food')
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState(null) // item being edited (or EMPTY_ITEM for new)
  const [editingCategory, setEditingCategory] = useState(null) // category being created or renamed
  const [uploadingItemId, setUploadingItemId] = useState(null)
  const [importing, setImporting] = useState(false)
  const fileRef = useRef(null)

  const load = async () => {
    try {
      setMenu(await roomServiceService.getMenu())
    } catch (err) {
      onToast?.(err.message || 'Could not load the menu', 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const currency = menu?.currency || 'NGN'
  const categories = useMemo(() => (menu?.categories || []).filter((c) => c.section === section), [menu, section])
  const items = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (menu?.items || []).filter((i) => (i.section || 'food') === section && (!q || i.name.toLowerCase().includes(q)))
  }, [menu, section, query])

  const grouped = useMemo(() => {
    const groups = categories.map((c) => ({ category: c, items: items.filter((i) => i.categoryId === c.id) }))
    const loose = items.filter((i) => !categories.some((c) => c.id === i.categoryId))
    if (loose.length) groups.push({ category: { id: null, name: 'No category', isActive: true }, items: loose })
    return groups
  }, [categories, items])

  const addCategory = () => {
    setEditingCategory({ name: '', section, isActive: true })
  }

  const renameCategory = (cat) => {
    setEditingCategory({ ...cat })
  }

  const toggleCategory = async (cat) => {
    try {
      await roomServiceService.updateCategory(cat.id, { isActive: !cat.isActive })
      await load()
    } catch (err) {
      onToast?.(err.message, 'error')
    }
  }

  const removeCategory = async (cat) => {
    if (!window.confirm(`Delete the category "${cat.name}"? Its items stay on the menu under "No category".`)) return
    try {
      await roomServiceService.deleteCategory(cat.id)
      await load()
    } catch (err) {
      onToast?.(err.message, 'error')
    }
  }

  const toggleItem = async (item) => {
    setMenu((m) => ({ ...m, items: m.items.map((i) => (i.id === item.id ? { ...i, isAvailable: !i.isAvailable } : i)) }))
    try {
      await roomServiceService.updateItem(item.id, { isAvailable: !item.isAvailable })
    } catch (err) {
      onToast?.(err.message, 'error')
      load()
    }
  }

  const removeItem = async (item) => {
    if (!window.confirm(`Remove "${item.name}" from the menu?`)) return
    try {
      await roomServiceService.deleteItem(item.id)
      await load()
    } catch (err) {
      onToast?.(err.message, 'error')
    }
  }

  const quickUploadPhoto = async (item, e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (file.size > 8 * 1024 * 1024) return onToast?.('Photos must be 8 MB or smaller', 'error')
    setUploadingItemId(item.id)
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const r = new FileReader()
        r.onload = () => resolve(r.result)
        r.onerror = reject
        r.readAsDataURL(file)
      })
      const url = await roomServiceService.uploadPhoto(dataUrl)
      if (!url) throw new Error('Photo upload did not return a URL')
      await roomServiceService.updateItem(item.id, { imageUrl: url })
      setMenu((m) => ({ ...m, items: m.items.map((i) => (i.id === item.id ? { ...i, imageUrl: url } : i)) }))
      onToast?.(`Photo updated for ${item.name}`)
    } catch (err) {
      onToast?.(err.message || 'Could not upload the photo', 'error')
    } finally {
      setUploadingItemId(null)
    }
  }

  const onImportFile = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setImporting(true)
    try {
      const { rows, errors } = parseMenuCsv(await file.text())
      if (errors.length) throw new Error(errors.slice(0, 3).join(' · '))
      const res = await roomServiceService.importMenu(rows)
      onToast?.(res.message || 'Menu uploaded')
      await load()
    } catch (err) {
      onToast?.(err.message || 'Could not read the file', 'error')
    } finally {
      setImporting(false)
    }
  }

  const downloadTemplate = () => {
    const url = URL.createObjectURL(new Blob([MENU_CSV_TEMPLATE], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'room-service-menu-template.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-[#64748B]">
        <Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading menu…
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex gap-1 bg-white border border-[#E5E7EB] rounded-xl p-1 w-fit">
          {SECTIONS.map((s) => {
            const Icon = s.icon
            const count = (menu?.items || []).filter((i) => (i.section || 'food') === s.id).length
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSection(s.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold ${section === s.id ? 'bg-[#C9A227] text-[#0B1F3A]' : 'text-[#475569] hover:bg-[#F1F5F9]'}`}
              >
                <Icon className="w-4 h-4" /> {s.label} <span className="text-[11px] opacity-70">{count}</span>
              </button>
            )
          })}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search items"
              className="pl-9 pr-3 py-2 text-sm border border-[#E5E7EB] rounded-lg bg-white w-48 focus:outline-none focus:border-[#C9A227]"
            />
          </label>
          <button type="button" className="btn-ghost text-xs" onClick={downloadTemplate}>
            <Download className="w-4 h-4" /> Template
          </button>
          <button type="button" className="btn-secondary text-xs" onClick={() => fileRef.current?.click()} disabled={importing}>
            {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            <span>Upload menu (CSV)</span>
          </button>
          <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={onImportFile} />
          <button type="button" className="btn-secondary text-xs" onClick={addCategory}>
            <Plus className="w-4 h-4" /> Category
          </button>
          <button type="button" className="btn-primary text-xs" onClick={() => setEditing({ ...EMPTY_ITEM, categoryId: categories[0]?.id || '' })}>
            <Plus className="w-4 h-4" /> Add {section === 'food' ? 'dish' : 'drink'}
          </button>
        </div>
      </div>

      {grouped.length === 0 && (
        <div className="bg-white border border-dashed border-[#CBD5E1] rounded-2xl p-10 text-center">
          <p className="font-semibold text-[#0B1F3A]">No {section} on the menu yet</p>
          <p className="text-sm text-[#64748B] mt-1">Add a category, then add items, or upload your whole menu from a spreadsheet (CSV).</p>
        </div>
      )}

      {grouped.map(({ category, items: list }) => (
        <section key={category.id ?? 'none'} className="bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden">
          <header className="flex items-center justify-between px-5 py-3 bg-[#F9F9F7] border-b border-[#E5E7EB]">
            <div className="flex items-center gap-2">
              <h3 className={`font-headline font-bold ${category.isActive ? 'text-[#0B1F3A]' : 'text-[#94A3B8] line-through'}`}>{category.name}</h3>
              <span className="text-xs text-[#64748B]">{list.length}</span>
              {!category.isActive && <span className="text-[11px] font-bold text-[#B45309]">Hidden from guests</span>}
            </div>
            {category.id && (
              <div className="flex items-center gap-1">
                <button type="button" className="btn-ghost text-xs" onClick={() => toggleCategory(category)} title={category.isActive ? 'Hide from guests' : 'Show to guests'}>
                  {category.isActive ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                </button>
                <button type="button" className="btn-ghost text-xs" onClick={() => renameCategory(category)} aria-label="Rename category">
                  <Pencil className="w-4 h-4" />
                </button>
                <button type="button" className="btn-ghost text-xs text-[#B91C1C]" onClick={() => removeCategory(category)} aria-label="Delete category">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )}
          </header>
          {list.length === 0 ? (
            <p className="text-xs text-[#94A3B8] px-5 py-6">No items in this category.</p>
          ) : (
            <ul className="divide-y divide-[#F1F5F9]">
              {list.map((item) => (
                <li key={item.id} className="flex items-center gap-4 px-5 py-3">
                  <label
                    className="w-14 h-14 rounded-xl bg-[#F1F5F9] border border-dashed border-[#CBD5E1] overflow-hidden shrink-0 flex items-center justify-center cursor-pointer relative group"
                    title={item.imageUrl ? 'Tap to change photo' : 'Tap to upload photo'}
                  >
                    {uploadingItemId === item.id ? (
                      <Loader2 className="w-5 h-5 animate-spin text-[#64748B]" />
                    ) : item.imageUrl ? (
                      <>
                        <img src={resolvePhotoUrl(item.imageUrl)} alt={item.name} className="w-full h-full object-cover" />
                        <span className="absolute inset-0 bg-[#0B1F3A]/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <ImagePlus className="w-4 h-4 text-white" />
                        </span>
                      </>
                    ) : (
                      <span className="flex flex-col items-center text-[10px] text-[#64748B]">
                        <ImagePlus className="w-4 h-4 mb-0.5" />
                        Photo
                      </span>
                    )}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      disabled={uploadingItemId === item.id}
                      onChange={(e) => quickUploadPhoto(item, e)}
                    />
                  </label>
                  <div className="flex-1 min-w-0">
                    <div className={`font-semibold ${item.isAvailable ? 'text-[#0B1F3A]' : 'text-[#94A3B8]'}`}>{item.name}</div>
                    {item.description && <div className="text-xs text-[#64748B] truncate">{item.description}</div>}
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-bold text-[#0B1F3A]">{formatMoney(item.price, currency)}</div>
                    <div className="text-[11px] text-[#94A3B8]">+{item.taxRate}% tax</div>
                  </div>
                  <label className="flex items-center gap-2 text-xs cursor-pointer shrink-0" title="Guests can order it">
                    <input type="checkbox" className="w-4 h-4 accent-[#16A34A]" checked={item.isAvailable} onChange={() => toggleItem(item)} />
                    <span className="hidden sm:inline">{item.isAvailable ? 'Available' : 'Sold out'}</span>
                  </label>
                  <button type="button" className="btn-ghost text-xs" onClick={() => setEditing({ ...item, price: String(item.price), taxRate: String(item.taxRate), categoryId: item.categoryId || '' })} aria-label={`Edit ${item.name}`}>
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button type="button" className="btn-ghost text-xs text-[#B91C1C]" onClick={() => removeItem(item)} aria-label={`Remove ${item.name}`}>
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}

      {editingCategory && (
        <CategoryModal
          category={editingCategory}
          displayOrder={(menu?.categories || []).filter((c) => c.section === editingCategory.section).length}
          onClose={() => setEditingCategory(null)}
          onSaved={async (savedSection, isNew) => {
            setEditingCategory(null)
            if (savedSection) setSection(savedSection)
            await load()
            onToast?.(isNew ? 'Category added' : 'Category updated')
          }}
          onError={(m) => onToast?.(m, 'error')}
        />
      )}

      {editing && (
        <MenuItemModal
          item={editing}
          categories={categories}
          section={section}
          currency={currency}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null)
            await load()
            onToast?.('Menu updated')
          }}
          onError={(m) => onToast?.(m, 'error')}
        />
      )}
    </div>
  )
}

function MenuItemModal({ item, categories, section, currency, onClose, onSaved, onError }) {
  const [form, setForm] = useState(item)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  const isNew = !item.id

  const onPhoto = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (file.size > 8 * 1024 * 1024) return onError('Photos must be 8 MB or smaller')
    setUploading(true)
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const r = new FileReader()
        r.onload = () => resolve(r.result)
        r.onerror = reject
        r.readAsDataURL(file)
      })
      set('imageUrl', await roomServiceService.uploadPhoto(dataUrl))
    } catch (err) {
      onError(err.message || 'Could not upload the photo')
    } finally {
      setUploading(false)
    }
  }

  const save = async (e) => {
    e.preventDefault()
    const price = Number(form.price)
    if (!form.name.trim() || Number.isNaN(price) || price < 0) return onError('Enter a name and a valid price')
    setSaving(true)
    const payload = {
      name: form.name.trim(),
      description: form.description?.trim() || null,
      price,
      taxRate: Number(form.taxRate || 0),
      categoryId: form.categoryId ? Number(form.categoryId) : null,
      imageUrl: form.imageUrl || null,
      isAvailable: Boolean(form.isAvailable),
    }
    try {
      if (isNew) await roomServiceService.createItem(payload)
      else await roomServiceService.updateItem(item.id, payload)
      await onSaved()
    } catch (err) {
      onError(err.message || 'Could not save')
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-[#0B1F3A]/50 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true">
      <form onSubmit={save} className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E7EB]">
          <h2 className="font-headline font-bold text-lg text-[#0B1F3A]">{isNew ? `Add ${section === 'food' ? 'dish' : 'drink'}` : `Edit ${item.name}`}</h2>
          <button type="button" onClick={onClose} className="btn-ghost" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 space-y-4">
          <div className="flex gap-4 items-start">
            <label className="w-24 h-24 rounded-xl bg-[#F1F5F9] border border-dashed border-[#CBD5E1] flex items-center justify-center overflow-hidden cursor-pointer shrink-0 relative">
              {uploading ? (
                <Loader2 className="w-5 h-5 animate-spin text-[#64748B]" />
              ) : form.imageUrl ? (
                <img src={resolvePhotoUrl(form.imageUrl)} alt="" className="w-full h-full object-cover" />
              ) : (
                <span className="flex flex-col items-center text-[11px] text-[#64748B]">
                  <ImagePlus className="w-5 h-5 mb-1" /> Photo
                </span>
              )}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onPhoto} />
            </label>
            <div className="flex-1 space-y-3">
              <Field label="Name">
                <input required maxLength={120} value={form.name} onChange={(e) => set('name', e.target.value)} className="input" placeholder={section === 'food' ? 'e.g. Jollof rice with chicken' : 'e.g. Chapman'} />
              </Field>
              {form.imageUrl && (
                <button type="button" className="text-xs text-[#B91C1C] font-semibold" onClick={() => set('imageUrl', '')}>
                  Remove photo
                </button>
              )}
            </div>
          </div>
          <Field label="Description (optional)">
            <textarea maxLength={500} rows={2} value={form.description || ''} onChange={(e) => set('description', e.target.value)} className="input" placeholder="What's in it, portion size, allergens" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={`Price (${currency})`}>
              <input required type="number" min="0" step="any" value={form.price} onChange={(e) => set('price', e.target.value)} className="input" />
            </Field>
            <Field label="Tax %">
              <input type="number" min="0" max="100" step="any" value={form.taxRate} onChange={(e) => set('taxRate', e.target.value)} className="input" />
            </Field>
          </div>
          <Field label="Category">
            <select value={form.categoryId} onChange={(e) => set('categoryId', e.target.value)} className="input">
              <option value="">No category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" className="w-4 h-4 accent-[#16A34A]" checked={form.isAvailable} onChange={(e) => set('isAvailable', e.target.checked)} />
            Guests can order this now
          </label>
        </div>
        <div className="flex justify-end gap-2 px-6 py-4 border-t border-[#E5E7EB]">
          <button type="button" className="btn-secondary text-sm" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn-primary text-sm" disabled={saving || uploading}>
            {saving && <Loader2 className="w-4 h-4 animate-spin" />} Save
          </button>
        </div>
      </form>
      <style>{`.input{width:100%;border:1px solid #E5E7EB;border-radius:.6rem;padding:.55rem .75rem;font-size:.875rem;background:#fff}.input:focus{outline:none;border-color:#C9A227}`}</style>
    </div>
  )
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold text-[#475569] block mb-1">{label}</span>
      {children}
    </label>
  )
}

const CATEGORY_SUGGESTIONS = {
  food: ['Breakfast', 'Starters', 'Mains', 'Grills', 'Sides', 'Desserts'],
  drinks: ['Soft drinks', 'Juices & Smoothies', 'Cocktails', 'Wine', 'Beer', 'Hot drinks'],
}

function CategoryModal({ category, displayOrder, onClose, onSaved, onError }) {
  const isNew = !category.id
  const [name, setName] = useState(category.name || '')
  const [sec, setSec] = useState(category.section || 'food')
  const [isActive, setIsActive] = useState(category.isActive ?? true)
  const [saving, setSaving] = useState(false)

  const save = async (e) => {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return onError('Enter a category name')
    setSaving(true)
    try {
      if (isNew) {
        await roomServiceService.createCategory({ name: trimmed, section: sec, displayOrder })
      } else {
        await roomServiceService.updateCategory(category.id, { name: trimmed, section: sec, isActive })
      }
      await onSaved(sec, isNew)
    } catch (err) {
      onError(err.message || 'Could not save category')
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-[#0B1F3A]/50 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true">
      <form onSubmit={save} className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl overflow-hidden shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E7EB]">
          <h2 className="font-headline font-bold text-lg text-[#0B1F3A]">{isNew ? 'Add category' : 'Edit category'}</h2>
          <button type="button" onClick={onClose} className="btn-ghost" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <span className="text-xs font-semibold text-[#475569] block mb-1.5">Menu section</span>
            <div className="grid grid-cols-2 gap-2">
              {SECTIONS.map((s) => {
                const Icon = s.icon
                const active = sec === s.id
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSec(s.id)}
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-sm font-semibold transition-colors ${
                      active ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]' : 'bg-white text-[#475569] border-[#E5E7EB] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {s.label}
                  </button>
                )
              })}
            </div>
          </div>

          <Field label="Category name">
            <input
              required
              autoFocus
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input"
              placeholder={sec === 'drinks' ? 'e.g. Soft drinks, Cocktails, Wine' : 'e.g. Breakfast, Mains, Desserts'}
            />
          </Field>

          {isNew && (
            <div>
              <span className="text-[11px] font-semibold text-[#64748B] block mb-1.5">Quick suggestions</span>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORY_SUGGESTIONS[sec].map((label) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setName(label)}
                    className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${
                      name.trim().toLowerCase() === label.toLowerCase()
                        ? 'bg-[#FEF3C7] border-[#C9A227] text-[#0B1F3A] font-semibold'
                        : 'bg-[#F8FAFC] border-[#E5E7EB] text-[#475569] hover:border-[#CBD5E1]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {!isNew && (
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" className="w-4 h-4 accent-[#16A34A]" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
              Visible to guests in the app
            </label>
          )}
        </div>

        <div className="flex justify-end gap-2 px-6 py-4 border-t border-[#E5E7EB] bg-[#F9F9F7]">
          <button type="button" className="btn-secondary text-sm" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="btn-primary text-sm" disabled={saving || !name.trim()}>
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            {isNew ? 'Add category' : 'Save changes'}
          </button>
        </div>
      </form>
      <style>{`.input{width:100%;border:1px solid #E5E7EB;border-radius:.6rem;padding:.55rem .75rem;font-size:.875rem;background:#fff}.input:focus{outline:none;border-color:#C9A227}`}</style>
    </div>
  )
}
