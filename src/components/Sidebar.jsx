import React, { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import {
  LayoutGrid,
  BedDouble,
  Compass,
  CheckSquare,
  Users,
  Star,
  Bell,
  Zap,
  ShieldCheck,
  History,
  LogOut,
  X,
  Sparkles,
  Package,
  Truck,
  Receipt,
  Trash2,
  ChevronDown,
  CreditCard,
  Wallet,
  Tags,
  UtensilsCrossed,
  Building2,
  Cpu,
  Settings,
} from 'lucide-react'
import { getInspectedHotelId, setInspectedHotelId } from '../services/apiClient'
import platformService from '../services/platformService'
import settingsService from '../services/settingsService'
import { resolvePhotoUrl } from '../utils/photoUrl'
import { canAccessPath } from '../utils/roleAccess'

const COLLAPSE_KEY = 'smartstay.sidebar.collapsed'

function readCollapsed() {
  try {
    const raw = localStorage.getItem(COLLAPSE_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

import { useAuth } from '../context/AuthContext'
import logo from '../assets/smartstay-logo.png'

export default function Sidebar({ mobileOpen, setMobileOpen, onOpenAiCopilot }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { staff, logout } = useAuth()

  const isSuperAdmin = staff?.role === 'super_admin'
  const [inspectedHotelId, setLocalInspectedHotelId] = useState(getInspectedHotelId)
  const [, setRoleAccessTick] = useState(0)
  const [platformHotels, setPlatformHotels] = useState([])
  const [branding, setBranding] = useState({
    hotelName: 'SmartStay',
    logoUrl: null,
    primaryColor: '#0B1F3A',
    accentColor: '#FED255',
  })

  useEffect(() => {
    const sync = () => setLocalInspectedHotelId(getInspectedHotelId())
    const syncRoles = () => setRoleAccessTick((t) => t + 1)
    window.addEventListener('smartstay:hotel-change', sync)
    window.addEventListener('smartstay:role-access-change', syncRoles)
    return () => {
      window.removeEventListener('smartstay:hotel-change', sync)
      window.removeEventListener('smartstay:role-access-change', syncRoles)
    }
  }, [])

  useEffect(() => {
    const applySettings = (s) => {
      if (!s) return
      setBranding({
        hotelName: s.hotel_name || 'SmartStay',
        logoUrl: s.hotel_logo_url || null,
        primaryColor: s.primary_color || '#0B1F3A',
        accentColor: s.accent_color || '#FED255',
      })
    }
    const onBrand = (e) => applySettings(e.detail)
    window.addEventListener('smartstay:branding-change', onBrand)

    if (!isSuperAdmin || inspectedHotelId) {
      settingsService.getSettings().then(applySettings).catch(() => {})
    }
    return () => window.removeEventListener('smartstay:branding-change', onBrand)
  }, [isSuperAdmin, inspectedHotelId])

  useEffect(() => {
    if (!isSuperAdmin) return
    platformService
      .listHotels({ limit: 100 })
      .then((res) => {
        const items = res?.items ?? res?.data
        setPlatformHotels(Array.isArray(items) ? items : [])
      })
      .catch(() => {})
  }, [isSuperAdmin])

  const platformSections = [
    {
      title: 'PLATFORM',
      items: [
        { id: 'platform', label: 'Hotels & Onboarding', icon: Building2, path: '/platform' },
        { id: 'platform-admins', label: 'Hotel Admins', icon: ShieldCheck, path: '/platform/admins' },
        { id: 'platform-hardware', label: 'Hardware & IoT', icon: Cpu, path: '/platform/hardware' },
        { id: 'platform-audit', label: 'Platform Audit', icon: History, path: '/platform/audit' },
      ],
    },
    {
      title: 'BILLING & PLANS',
      items: [
        { id: 'platform-plans', label: 'Subscription Plans', icon: Tags, path: '/platform/plans' },
        { id: 'platform-subscribers', label: 'Hotel Subscribers', icon: Users, path: '/platform/subscribers' },
        { id: 'platform-transactions', label: 'Transactions', icon: Receipt, path: '/platform/transactions' },
        { id: 'platform-gateways', label: 'Payment Gateways', icon: Wallet, path: '/platform/gateways' },
      ],
    },
  ]

  const hotelSections = [
    {
      title: 'OPERATIONS',
      items: [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid, path: '/dashboard' },
        { id: 'rooms', label: 'Rooms Board', icon: BedDouble, path: '/rooms', roles: ['admin', 'manager', 'front_desk', 'service', 'maintenance'] },
        { id: 'front-desk', label: 'Front Desk', icon: Compass, path: '/front-desk', roles: ['admin', 'manager', 'front_desk'] },
        { id: 'housekeeping', label: 'Housekeeping', icon: Sparkles, path: '/housekeeping', roles: ['admin', 'manager', 'service'] },
        { id: 'requests', label: 'Service Requests', icon: CheckSquare, path: '/requests', roles: ['admin', 'manager', 'service', 'front_desk'] },
        { id: 'room-service', label: 'Room Service', icon: UtensilsCrossed, path: '/room-service', minTier: 2, roles: ['admin', 'manager', 'service', 'front_desk'] },
        { id: 'alerts', label: 'Maintenance Alerts', icon: Bell, path: '/alerts', roles: ['admin', 'manager', 'maintenance'] },
      ],
    },
    {
      title: 'INVENTORY & FINANCE',
      items: [
        { id: 'inventory', label: 'Stock & Minibar', icon: Package, path: '/inventory', minTier: 2, roles: ['admin', 'manager', 'storekeeper', 'service', 'maintenance'] },
        { id: 'procurement', label: 'Procurement POs', icon: Truck, path: '/procurement', minTier: 2, roles: ['admin', 'manager', 'storekeeper', 'accountant', 'auditor'] },
        { id: 'finance', label: 'Folio Billing', icon: Receipt, path: '/finance', minTier: 2, roles: ['admin', 'manager', 'accountant', 'auditor', 'front_desk'] },
        { id: 'payments', label: 'Payments', icon: CreditCard, path: '/payments', roles: ['admin', 'manager', 'accountant', 'auditor', 'front_desk'] },
      ],
    },
    {
      title: 'GUEST RELATIONS',
      items: [
        { id: 'guests', label: 'Guests CRM', icon: Users, path: '/guests', roles: ['admin', 'manager', 'front_desk', 'accountant', 'auditor'] },
        { id: 'feedback', label: 'Guest Feedback', icon: Star, path: '/feedback', roles: ['admin', 'manager', 'auditor'] },
      ],
    },
    {
      title: 'AUTOMATION & TELEMETRY',
      items: [
        { id: 'energy', label: 'Energy Analytics', icon: Zap, path: '/energy', minTier: 2, roles: ['admin', 'manager', 'maintenance', 'auditor'] },
        { id: 'dustbins', label: 'Central Dustbin', icon: Trash2, path: '/dustbins', minTier: 3, roles: ['admin', 'manager', 'maintenance', 'service'] },
      ],
    },
    {
      title: 'ADMINISTRATION',
      items: [
        { id: 'staff', label: 'Staff Accounts', icon: ShieldCheck, path: '/staff', roles: ['admin'] },
        { id: 'roles', label: 'Roles Management', icon: ShieldCheck, path: '/roles', roles: ['admin'] },
        { id: 'payment-settings', label: 'Payment Settings', icon: Wallet, path: '/payment-settings', roles: ['admin'] },
        { id: 'room-rates', label: 'Room Rates', icon: Tags, path: '/room-rates', roles: ['admin', 'manager'] },
        { id: 'subscription', label: 'Subscription', icon: CreditCard, path: '/subscription', roles: ['admin'] },
        { id: 'settings', label: 'Hotel Settings', icon: Settings, path: '/settings', roles: ['admin'] },
        { id: 'audit', label: 'Audit Trail', icon: History, path: '/audit', roles: ['admin', 'manager', 'accountant', 'auditor'] },
      ],
    },
  ]

  const currentTier = !isSuperAdmin && staff?.hotelPlan?.tier ? staff.hotelPlan.tier : 3
  const currentRole = staff?.role
  const visibleHotelSections = hotelSections
    .map((sec) => ({
      ...sec,
      items: sec.items.filter(
        (item) =>
          (!item.minTier || currentTier >= item.minTier) &&
          (isSuperAdmin || canAccessPath(currentRole, item.path)),
      ),
    }))
    .filter((sec) => sec.items.length > 0)

  const navSections = isSuperAdmin
    ? inspectedHotelId
      ? [...platformSections, ...visibleHotelSections]
      : platformSections
    : visibleHotelSections

  // Check if a path is active
  const isPathActive = (item) => {
    if (item.id === 'rooms') {
      return location.pathname.startsWith('/rooms')
    }
    return location.pathname === item.path
  }

  // Collapsible groups (remembered per browser)
  const [collapsed, setCollapsed] = useState(readCollapsed)

  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSE_KEY, JSON.stringify(collapsed))
    } catch {
      /* storage unavailable */
    }
  }, [collapsed])

  // Always expand the group that contains the current page
  useEffect(() => {
    const activeSection = navSections.find((s) => s.items.some(isPathActive))
    if (activeSection && collapsed[activeSection.title]) {
      setCollapsed((prev) => ({ ...prev, [activeSection.title]: false }))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname])

  const toggleSection = (title) =>
    setCollapsed((prev) => ({ ...prev, [title]: !prev[title] }))

  const handleNavClick = (path) => {
    navigate(path)
    if (mobileOpen && setMobileOpen) {
      setMobileOpen(false)
    }
  }

  const handleLogout = async () => {
    await logout()
    navigate('/login')
    if (mobileOpen && setMobileOpen) {
      setMobileOpen(false)
    }
  }

  const sidebarContent = (
    <div
      className="flex flex-col h-full text-white justify-between py-5 px-3 select-none transition-colors"
      style={{ backgroundColor: isSuperAdmin && !inspectedHotelId ? '#0B1F3A' : branding.primaryColor }}
    >
      <div className="flex flex-col min-h-0 flex-1">
        {/* Brand Logo & Name */}
        <div className="flex items-center justify-between px-2 mb-5 shrink-0">
          <div
            onClick={() => handleNavClick(isSuperAdmin && !inspectedHotelId ? '/platform' : '/dashboard')}
            className="cursor-pointer group"
            role="link"
            aria-label={branding.hotelName}
          >
            <div className="bg-white rounded-xl px-3 py-1.5 shadow-xs group-hover:scale-[1.02] transition-transform">
              <img
                src={(!isSuperAdmin || inspectedHotelId) && branding.logoUrl ? resolvePhotoUrl(branding.logoUrl) : logo}
                alt={branding.hotelName}
                className="h-8 w-auto max-w-[150px] object-contain"
              />
            </div>
          </div>

          {/* Close button on mobile */}
          {mobileOpen && (
            <button
              onClick={() => setMobileOpen(false)}
              className="md:hidden p-1.5 rounded-lg text-[#7587A7] hover:text-white hover:bg-white/10"
              aria-label="Close navigation"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Super Admin Hotel Switcher */}
        {isSuperAdmin && (
          <div className="px-2 mb-4 shrink-0">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#94A3B8] mb-1">
              Inspect Hotel
            </label>
            <select
              value={inspectedHotelId || ''}
              onChange={(e) => {
                const val = e.target.value ? Number(e.target.value) : null
                setInspectedHotelId(val)
                navigate(val ? '/rooms' : '/platform')
              }}
              className="w-full px-2.5 py-2 rounded-xl bg-white/10 border border-white/15 text-xs text-white focus:outline-none"
            >
              <option value="" className="text-[#0B1F3A]">Platform Only</option>
              {platformHotels.map((h) => (
                <option key={h.id} value={h.id} className="text-[#0B1F3A]">
                  {h.name} ({h.code})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Hotel Plan / Trial Badge */}
        {!isSuperAdmin && staff?.hotelPlan && (
          <div className="px-2 mb-3 shrink-0">
            <button
              type="button"
              onClick={() => handleNavClick('/subscription')}
              className={`w-full px-3 py-1.5 rounded-xl text-[11px] font-semibold flex items-center justify-between cursor-pointer ${
                staff.hotelPlan.status === 'trialing'
                  ? 'bg-amber-400/15 text-amber-200 border border-amber-400/25'
                  : 'bg-white/10 text-[#CBD5E1]'
              }`}
            >
              <span>{staff.hotelPlan.name} Plan</span>
              {staff.hotelPlan.status === 'trialing' && staff.hotelPlan.periodEnd && (
                <span>
                  {Math.max(0, Math.ceil((new Date(staff.hotelPlan.periodEnd) - Date.now()) / 86400000))}d trial
                </span>
              )}
            </button>
          </div>
        )}

        {/* Navigation Sections with Scroll */}
        <div className="sidebar-scroll overflow-y-auto -mr-1 pr-1 space-y-2 flex-1 min-h-0">
          {navSections.map((section) => {
            const isOpen = !collapsed[section.title]
            const hasActive = section.items.some(isPathActive)
            return (
            <div
              key={section.title}
              className={`rounded-xl transition-colors ${isOpen ? 'bg-white/[0.025]' : ''}`}
            >
              <button
                onClick={() => toggleSection(section.title)}
                aria-expanded={isOpen}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl cursor-pointer group"
              >
                <span className="flex items-center gap-2">
                  <span
                    className={`text-[9px] font-bold tracking-[0.18em] uppercase transition-colors ${
                      hasActive ? 'text-[#FED255]/80' : 'text-[#5D7193] group-hover:text-[#9AACCB]'
                    }`}
                  >
                    {section.title}
                  </span>
                  {!isOpen && (
                    <span className="text-[9px] font-semibold text-[#5D7193] bg-white/5 rounded-full px-1.5 leading-4">
                      {section.items.length}
                    </span>
                  )}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#5D7193] group-hover:text-[#9AACCB] transition-transform duration-200 ${
                    isOpen ? '' : '-rotate-90'
                  }`}
                />
              </button>
              <div
                className={`grid transition-[grid-template-rows] duration-200 ease-out ${
                  isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                }`}
              >
              <nav className={`overflow-hidden space-y-0.5 ${isOpen ? 'pb-1.5' : ''}`}>
                {section.items.map((item) => {
                  const Icon = item.icon
                  const active = isPathActive(item)
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleNavClick(item.path)}
                      aria-current={active ? 'page' : undefined}
                      className={`relative w-full flex items-center gap-2.5 px-3 py-[7px] rounded-lg text-[12.5px] font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-gradient-to-r from-[#FED255]/15 to-[#FED255]/[0.03] text-white'
                          : 'text-[#9AACCB] hover:text-white hover:bg-white/[0.06]'
                      }`}
                    >
                      {active && (
                        <span
                          className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-r-full"
                          style={{ backgroundColor: isSuperAdmin && !inspectedHotelId ? '#FED255' : branding.accentColor }}
                        />
                      )}
                      <Icon
                        className="w-4 h-4 shrink-0"
                        style={active ? { color: isSuperAdmin && !inspectedHotelId ? '#FED255' : branding.accentColor } : { color: '#6F84A8' }}
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                  )
                })}
              </nav>
              </div>
            </div>
            )
          })}
        </div>
      </div>

      {/* Log out button */}
      <div className="pt-3 mt-3 border-t border-white/10 shrink-0">
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12.5px] font-medium text-[#9AACCB] hover:text-[#FCA5A5] hover:bg-red-500/10 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>

      <style>{`
        .sidebar-scroll { scrollbar-width: thin; scrollbar-color: rgba(255,255,255,0.12) transparent; }
        .sidebar-scroll::-webkit-scrollbar { width: 4px; }
        .sidebar-scroll::-webkit-scrollbar-track { background: transparent; }
        .sidebar-scroll::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.12); border-radius: 9999px; }
        .sidebar-scroll:hover::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.25); }
      `}</style>
    </div>
  )

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile Drawer */}
      <div
        className={`fixed inset-y-0 left-0 z-50 w-64 transform transition-transform duration-300 ease-in-out md:hidden ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {sidebarContent}
      </div>

      {/* Desktop Persistent Sidebar */}
      <aside className="w-[235px] shrink-0 hidden md:flex flex-col h-screen sticky top-0 border-r border-white/5 overflow-hidden">
        {sidebarContent}
      </aside>
    </>
  )
}
