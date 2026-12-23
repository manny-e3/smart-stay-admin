/**
 * Reads a room service menu from a CSV file (saved from Excel or Google Sheets).
 * Columns (header row required, any order, case-insensitive):
 *   name*, price*, section (food | drinks), category, description, tax, available (yes | no), image (https://... or /uploads/...)
 */

export const MENU_CSV_TEMPLATE = [
  'name,price,section,category,description,tax,available,image',
  'Jollof rice with chicken,6500,food,Mains,Smoky party jollof with grilled chicken,7.5,yes,',
  'Club sandwich,5000,food,Light bites,Served with fries,7.5,yes,',
  'Chapman,2500,drinks,Mocktails,,7.5,yes,',
  'Bottled water (75cl),800,drinks,Soft drinks,,0,yes,',
].join('\n')

/** Splits CSV text into rows of cells, handling quoted cells with commas, quotes and line breaks. */
function splitCsv(text) {
  const rows = []
  let row = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"'
        i += 1
      } else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') {
      row.push(cell)
      cell = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += ch
  }
  if (cell || row.length) {
    row.push(cell)
    rows.push(row)
  }
  return rows.filter((r) => r.some((c) => c.trim()))
}

const HEADERS = {
  name: ['name', 'item', 'item name', 'dish'],
  price: ['price', 'amount', 'cost'],
  section: ['section', 'type', 'food/drinks'],
  category: ['category', 'group'],
  description: ['description', 'details'],
  taxRate: ['tax', 'tax %', 'tax rate', 'vat'],
  isAvailable: ['available', 'availability', 'in stock'],
  imageUrl: ['image', 'image_url', 'imageurl', 'photo', 'photo_url', 'picture', 'picture_url'],
}

export function parseMenuCsv(text) {
  const rows = splitCsv(String(text).replace(/^﻿/, ''))
  if (rows.length < 2) return { rows: [], errors: ['The file needs a header row and at least one item'] }

  const header = rows[0].map((h) => h.trim().toLowerCase())
  const col = {}
  for (const [key, names] of Object.entries(HEADERS)) col[key] = header.findIndex((h) => names.includes(h))
  if (col.name < 0 || col.price < 0) return { rows: [], errors: ['The header row must include "name" and "price" columns'] }

  const out = []
  const errors = []
  rows.slice(1).forEach((r, idx) => {
    const line = idx + 2
    const get = (k) => (col[k] >= 0 ? (r[col[k]] || '').trim() : '')
    const name = get('name')
    const price = Number(get('price').replace(/[^\d.]/g, ''))
    if (!name) return errors.push(`Line ${line}: missing name`)
    if (!get('price') || Number.isNaN(price)) return errors.push(`Line ${line}: "${name}" has no valid price`)
    const sectionRaw = get('section').toLowerCase()
    const tax = get('taxRate').replace('%', '')
    const avail = get('isAvailable').toLowerCase()
    const img = get('imageUrl')
    if (img && !img.startsWith('/uploads/') && !/^https:\/\//i.test(img)) {
      return errors.push(`Line ${line}: image must be an https:// link or /uploads/... path`)
    }
    out.push({
      name: name.slice(0, 120),
      price,
      section: sectionRaw.startsWith('drink') || sectionRaw === 'bar' || sectionRaw === 'beverage' ? 'drinks' : 'food',
      ...(get('category') && { category: get('category').slice(0, 80) }),
      ...(get('description') && { description: get('description').slice(0, 500) }),
      ...(tax !== '' && !Number.isNaN(Number(tax)) && { taxRate: Number(tax) }),
      ...(avail && { isAvailable: !['no', 'n', 'false', '0', 'sold out'].includes(avail) }),
      ...(img && { imageUrl: img.slice(0, 300) }),
    })
  })
  return { rows: out, errors }
}
