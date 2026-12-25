/**
 * Single source of truth for department-scoped route & sidebar access.
 * Supports per-hotel overrides saved by IT/Admin on the Roles Management page.
 */

const STORAGE_KEY = 'smartstay.role_access_overrides'
const CUSTOM_ROLES_KEY = 'smartstay.custom_roles'

export const ROLE_CATALOG = [
  {
    id: 'admin',
    name: 'IT / Hotel Admin',
    department: 'IT & Administration',
    description: 'Full hotel access: all staff registration, roles, settings, and Room Service menu management.',
    badge: 'bg-purple-100 text-purple-800 border-purple-200',
    locked: true,
  },
  {
    id: 'manager',
    name: 'Hotel Manager',
    department: 'Management',
    description: 'Cross-department operational oversight, reporting, room rates, and menu management.',
    badge: 'bg-blue-100 text-blue-800 border-blue-200',
  },
  {
    id: 'front_desk',
    name: 'Front Desk',
    department: 'Front Office',
    description: 'Guest check-in/check-out, reservations, room board, and guest profiles.',
    badge: 'bg-cyan-100 text-cyan-800 border-cyan-200',
  },
  {
    id: 'service',
    name: 'Room Service / Outlet',
    department: 'F&B & Housekeeping',
    description: 'Live Room Service order queue, guest service requests, and housekeeping turnover.',
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  {
    id: 'storekeeper',
    name: 'Store Department',
    department: 'Store & Purchasing',
    description: 'Input and manage store inventory items, stock movements, minibar, and procurement POs.',
    badge: 'bg-orange-100 text-orange-800 border-orange-200',
  },
  {
    id: 'accountant',
    name: 'Accounts Department',
    department: 'Finance & Accounts',
    description: 'Daily financial transactions, guest folio billing, payments ledger, and audit trail.',
    badge: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  },
  {
    id: 'auditor',
    name: 'Auditor',
    department: 'Internal Audit',
    description: 'Read-only visibility into daily transactions, folios, payments, feedback, and audit trail.',
    badge: 'bg-slate-100 text-slate-800 border-slate-200',
  },
  {
    id: 'maintenance',
    name: 'Maintenance',
    department: 'Engineering & IoT',
    description: 'Hardware & maintenance alerts, room controllers, energy telemetry, and smart dustbins.',
    badge: 'bg-amber-100 text-amber-800 border-amber-200',
  },
]

export const MODULE_CATALOG = [
  {
    group: 'Operations',
    items: [
      { path: '/dashboard', label: 'Executive Dashboard', hint: 'Overview KPIs & live queues' },
      { path: '/rooms', label: 'Rooms Board', hint: 'Room statuses & IoT controls' },
      { path: '/front-desk', label: 'Front Desk', hint: 'Check-ins, check-outs & stays' },
      { path: '/housekeeping', label: 'Housekeeping', hint: 'Room cleaning & inspections' },
      { path: '/requests', label: 'Service Requests', hint: 'Guest requests & dispatch' },
      { path: '/room-service', label: 'Room Service', hint: 'In-room dining kitchen queue' },
      { path: '/alerts', label: 'Maintenance Alerts', hint: 'Faults, smoke & low battery alerts' },
    ],
  },
  {
    group: 'Inventory & Finance',
    items: [
      { path: '/inventory', label: 'Stock & Minibar', hint: 'Store items, stock & minibar restock' },
      { path: '/procurement', label: 'Procurement POs', hint: 'Vendors, purchase orders & receiving' },
      { path: '/finance', label: 'Folio Billing', hint: 'Guest folios, charges & settlement' },
      { path: '/payments', label: 'Payments', hint: 'Online & hotel payment transactions' },
    ],
  },
  {
    group: 'Guest Relations',
    items: [
      { path: '/guests', label: 'Guests CRM', hint: 'Guest profiles, IDs & consumption' },
      { path: '/feedback', label: 'Guest Feedback', hint: 'Ratings, reviews & issues' },
    ],
  },
  {
    group: 'Automation & Telemetry',
    items: [
      { path: '/energy', label: 'Energy Analytics', hint: 'Room power & kWh telemetry' },
      { path: '/dustbins', label: 'Central Dustbin', hint: 'Smart dustbin fill levels' },
    ],
  },
  {
    group: 'Administration',
    items: [
      { path: '/staff', label: 'Staff Accounts', hint: 'Register & manage staff logins' },
      { path: '/roles', label: 'Roles Management', hint: 'Configure department access' },
      { path: '/room-rates', label: 'Room Rates', hint: 'Nightly pricing & discounts' },
      { path: '/payment-settings', label: 'Payment Settings', hint: 'Paystack & Flutterwave keys' },
      { path: '/subscription', label: 'Subscription', hint: 'Plan & billing status' },
      { path: '/settings', label: 'Hotel Settings', hint: 'Branding, AC limits & policies' },
      { path: '/audit', label: 'Audit Trail', hint: 'Full system activity log' },
    ],
  },
]

export const ROLE_DEFAULT_ROUTE = {
  super_admin: '/platform',
  admin: '/dashboard',
  manager: '/dashboard',
  front_desk: '/front-desk',
  service: '/room-service',
  maintenance: '/alerts',
  storekeeper: '/inventory',
  accountant: '/finance',
  auditor: '/finance',
}

export const ROLE_ALLOWED_PREFIXES = {
  super_admin: null, // full access
  admin: [
    '/dashboard',
    '/rooms',
    '/front-desk',
    '/stays',
    '/housekeeping',
    '/requests',
    '/room-service',
    '/pos',
    '/alerts',
    '/inventory',
    '/procurement',
    '/finance',
    '/folios',
    '/payments',
    '/guests',
    '/feedback',
    '/energy',
    '/dustbins',
    '/staff',
    '/roles',
    '/payment-settings',
    '/room-rates',
    '/subscription',
    '/settings',
    '/audit',
    '/pms',
    '/schedules',
    '/devices',
  ],
  manager: [
    '/dashboard',
    '/rooms',
    '/front-desk',
    '/stays',
    '/housekeeping',
    '/requests',
    '/room-service',
    '/pos',
    '/alerts',
    '/inventory',
    '/procurement',
    '/finance',
    '/folios',
    '/payments',
    '/guests',
    '/feedback',
    '/energy',
    '/dustbins',
    '/room-rates',
    '/audit',
  ],
  front_desk: ['/front-desk', '/stays', '/rooms', '/guests'],
  service: ['/room-service', '/requests', '/housekeeping'],
  maintenance: ['/alerts', '/rooms', '/energy', '/dustbins'],
  storekeeper: ['/inventory', '/procurement'],
  accountant: ['/finance', '/folios', '/payments', '/audit', '/guests'],
  auditor: ['/finance', '/folios', '/payments', '/audit', '/guests', '/feedback', '/energy'],
}

// Companion aliases (e.g. /stays -> /front-desk, /folios -> /finance)
const ALIASES = {
  '/front-desk': ['/stays'],
  '/finance': ['/folios'],
}

let overridesCache = (() => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
})()

let customRolesCache = (() => {
  try {
    const raw = localStorage.getItem(CUSTOM_ROLES_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
})()

export function getRoleAccessOverrides() {
  return overridesCache || {}
}

export function getCustomRoles() {
  return Array.isArray(customRolesCache) ? customRolesCache : []
}

export function getAllRoles() {
  const custom = getCustomRoles().map((r) => ({
    ...r,
    badge: 'bg-teal-100 text-teal-800 border-teal-200',
    isCustom: true,
  }))
  return [...ROLE_CATALOG, ...custom]
}

export function setRoleConfig({ roleAccess, customRoles } = {}) {
  if (roleAccess !== undefined) {
    overridesCache = roleAccess && typeof roleAccess === 'object' ? roleAccess : {}
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(overridesCache))
    } catch {
      /* ignore */
    }
  }
  if (customRoles !== undefined) {
    customRolesCache = Array.isArray(customRoles) ? customRoles : []
    try {
      localStorage.setItem(CUSTOM_ROLES_KEY, JSON.stringify(customRolesCache))
    } catch {
      /* ignore */
    }
  }
  window.dispatchEvent(
    new CustomEvent('smartstay:role-access-change', {
      detail: { roleAccess: overridesCache, customRoles: customRolesCache },
    }),
  )
}

export function setRoleAccessOverrides(nextOverrides) {
  setRoleConfig({ roleAccess: nextOverrides })
}

export function getAllowedPrefixesForRole(role) {
  if (!role) return []
  if (role === 'super_admin') return null
  if (role === 'admin') return ROLE_ALLOWED_PREFIXES.admin
  const custom = overridesCache?.[role]
  const customDef = customRolesCache.find((r) => r.id === role)
  const fallback = ROLE_ALLOWED_PREFIXES[role] || (customDef?.baseRole ? ROLE_ALLOWED_PREFIXES[customDef.baseRole] : []) || []
  const base = Array.isArray(custom) && custom.length > 0 ? custom : fallback
  const expanded = new Set(base)
  for (const p of base) {
    for (const alias of ALIASES[p] || []) expanded.add(alias)
  }
  return [...expanded]
}

export function defaultRouteForRole(role) {
  if (!role) return '/dashboard'
  if (role === 'super_admin') return '/platform'
  const allowed = getAllowedPrefixesForRole(role)
  const customDef = customRolesCache.find((r) => r.id === role)
  const preferred = ROLE_DEFAULT_ROUTE[role] || (customDef?.baseRole ? ROLE_DEFAULT_ROUTE[customDef.baseRole] : null) || '/dashboard'
  if (!allowed || allowed.includes(preferred)) return preferred
  return allowed[0] || '/dashboard'
}

export function canAccessPath(role, pathname) {
  if (!role) return false
  if (role === 'super_admin') return true
  const allowed = getAllowedPrefixesForRole(role)
  if (!allowed) return false
  return allowed.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
}
