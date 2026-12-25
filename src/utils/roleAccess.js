/**
 * Single source of truth for department-scoped route & sidebar access.
 * Each department role can only open its own pages; attempting to navigate to
 * another department redirects straight back to that role's home route.
 */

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
  // Front Desk / Reception only
  front_desk: ['/front-desk', '/stays', '/rooms', '/guests'],
  // Room Service / Outlet only
  service: ['/room-service', '/requests', '/housekeeping'],
  // Maintenance / Engineering only
  maintenance: ['/alerts', '/rooms', '/energy', '/dustbins'],
  // Store Department only
  storekeeper: ['/inventory', '/procurement'],
  // Accounts Department only
  accountant: ['/finance', '/folios', '/payments', '/audit', '/guests'],
  // Auditor (Read-Only transactions & audit)
  auditor: ['/finance', '/folios', '/payments', '/audit', '/guests', '/feedback', '/energy'],
}

export function defaultRouteForRole(role) {
  return ROLE_DEFAULT_ROUTE[role] || '/dashboard'
}

export function canAccessPath(role, pathname) {
  if (!role) return false
  if (role === 'super_admin') return true
  const allowed = ROLE_ALLOWED_PREFIXES[role]
  if (!allowed) return false
  return allowed.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
}
