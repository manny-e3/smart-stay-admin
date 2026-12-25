import React, { useState, useEffect } from 'react'
import {
  Routes,
  Route,
  Navigate,
  useNavigate,
  useLocation,
} from 'react-router-dom'
import LoginScreen from './components/LoginScreen'
import ForgotPasswordScreen from './components/auth/ForgotPasswordScreen'
import ResetPasswordScreen from './components/auth/ResetPasswordScreen'
import Sidebar from './components/Sidebar'
import Header from './components/Header'
import DashboardContent from './components/DashboardContent'
import RoomsGridScreen from './components/RoomsGridScreen'
import RoomDetailPage from './components/RoomDetailPage'
import SchedulesView from './components/SchedulesView'
import EnergyAnalyticsView from './components/EnergyAnalyticsView'
import MaintenanceAlertsView from './components/MaintenanceAlertsView'
import FrontDeskView from './components/FrontDeskView'
import GuestsView from './components/GuestsView'
import PmsSyncView from './components/PmsSyncView'
import RequestsView from './components/RequestsView'
import StaffAccountsView from './components/StaffAccountsView'
import RolesManagementView from './components/RolesManagementView'
import HotelSettingsView from './components/HotelSettingsView'
import PaymentsView from './components/PaymentsView'
import PaymentSettingsView from './components/PaymentSettingsView'
import RoomRatesView from './components/RoomRatesView'
import AuditLogView from './components/AuditLogView'
import FeedbackView from './components/FeedbackView'
import DeviceTopologyView from './components/DeviceTopologyView'
import CentralDustbinView from './components/CentralDustbinView'
import HousekeepingView from './components/HousekeepingView'
import PosTerminalView from './components/PosTerminalView'
import InventoryManagementView from './components/InventoryManagementView'
import ProcurementView from './components/ProcurementView'
import FolioBillingView from './components/FolioBillingView'
import RoomServiceView from './components/RoomServiceView'
import PlatformView from './components/PlatformView'
import { PlatformAdminsView, PlatformHardwareView, PlatformAuditView } from './components/PlatformSubViews'
import { PlatformPlansView, PlatformSubscribersView, PlatformTransactionsView, PlatformGatewaysView } from './components/PlatformBillingViews'
import HotelSubscriptionView from './components/HotelSubscriptionView'
import { getInspectedHotelId } from './services/apiClient'
import AiStaffCopilotModal from './components/AiStaffCopilotModal'
import ReservationModal from './components/ReservationModal'
import ProtectedRoute from './components/ProtectedRoute'
import { useAuth } from './context/AuthContext'
import { api } from './services/apiClient'
import { canAccessPath, defaultRouteForRole, setRoleConfig } from './utils/roleAccess'
import roomsService from './services/roomsService'
import requestsService from './services/requestsService'
import deviceService from './services/deviceService'
import { onSocketEvent } from './services/socket'

function RoleRouteGuard({ role, children }) {
  const location = useLocation()
  const [, setVersion] = useState(0)

  useEffect(() => {
    const sync = () => setVersion((v) => v + 1)
    window.addEventListener('smartstay:role-access-change', sync)
    return () => window.removeEventListener('smartstay:role-access-change', sync)
  }, [])

  if (role && !canAccessPath(role, location.pathname)) {
    return <Navigate to={defaultRouteForRole(role)} replace />
  }
  return children
}

export default function App() {
  const navigate = useNavigate()
  const location = useLocation()
  const { isAuthenticated, loading, staff } = useAuth()
  const isSuperAdmin = staff?.role === 'super_admin'
  const [inspectedHotelId, setInspectedHotelState] = useState(getInspectedHotelId)

  useEffect(() => {
    const sync = () => setInspectedHotelState(getInspectedHotelId())
    window.addEventListener('smartstay:hotel-change', sync)
    return () => window.removeEventListener('smartstay:hotel-change', sync)
  }, [])

  useEffect(() => {
    if (!isAuthenticated) return
    if (isSuperAdmin && !inspectedHotelId) return
    api
      .get('/admin/settings/role-access')
      .then((res) => {
        if (!res || typeof res !== 'object') return
        if ('roleAccess' in res || 'customRoles' in res) {
          setRoleConfig({ roleAccess: res.roleAccess || {}, customRoles: res.customRoles || [] })
        } else {
          setRoleConfig({ roleAccess: res })
        }
      })
      .catch(() => {})
  }, [isAuthenticated, isSuperAdmin, inspectedHotelId])

  // Mobile navigation drawer state
  const [mobileOpen, setMobileOpen] = useState(false)

  // Live rooms board state fetched from real backend
  const [rooms, setRooms] = useState([])
  const [loadingRooms, setLoadingRooms] = useState(false)

  // Modals
  const [isQuickActionModalOpen, setIsQuickActionModalOpen] = useState(false)
  const [isAiCopilotOpen, setIsAiCopilotOpen] = useState(false)
  const [toastMessage, setToastMessage] = useState(null)

  // Remember last visited route in localStorage so refresh stays on page if authenticated
  useEffect(() => {
    if (
      location.pathname &&
      location.pathname !== '/login' &&
      location.pathname !== '/'
    ) {
      localStorage.setItem('smartstay_last_route', location.pathname)
    }
  }, [location.pathname])

  const lastRoute = localStorage.getItem('smartstay_last_route')
  const defaultRoute = isSuperAdmin ? '/platform' : '/rooms'
  const savedRoute = isSuperAdmin
    ? (lastRoute?.startsWith('/platform') ? lastRoute : '/platform')
    : (lastRoute || '/rooms')

  const showToast = (msg) => {
    setToastMessage(msg)
    setTimeout(() => {
      setToastMessage(null)
    }, 3500)
  }

  // Fetch real rooms board from backend (hotel staff, or super_admin inspecting a hotel)
  const fetchRooms = async ({ silent = false } = {}) => {
    if (!isAuthenticated || (isSuperAdmin && !inspectedHotelId)) return
    try {
      if (!silent) setLoadingRooms(true)
      const data = await roomsService.getRoomBoard()
      if (data?.floors && Array.isArray(data.floors)) {
        const flat = []
        data.floors.forEach((f) => {
          if (f.rooms) {
            f.rooms.forEach((r) =>
              flat.push({ ...r, floorNumber: f.number, floorName: f.name })
            )
          }
        })
        setRooms(flat)
      }
    } catch (err) {
      console.warn('Backend room board fetch error:', err.message)
      if (err.code === 'SUBSCRIPTION_INACTIVE') {
        navigate('/subscription', { replace: true })
      }
    } finally {
      setLoadingRooms(false)
    }
  }

  useEffect(() => {
    if (isAuthenticated && (!isSuperAdmin || inspectedHotelId)) {
      fetchRooms()
    }
  }, [isAuthenticated, isSuperAdmin, inspectedHotelId])

  // Real-time room update listener
  useEffect(() => {
    const unsubRoom = onSocketEvent('board:room', (roomSummary) => {
      setRooms((prev) =>
        prev.map((r) =>
          r.id === roomSummary.id ? { ...r, ...roomSummary } : r
        )
      )
    })

    const unsubRefresh = onSocketEvent('board:refresh', () => {
      fetchRooms()
    })

    return () => {
      unsubRoom()
      unsubRefresh()
    }
  }, [isAuthenticated])

  // Toggle smart device on room card or detail view
  const handleToggleDevice = (roomId, deviceKey, desiredState, roomFallback) => {
    const targetRoom = rooms.find((r) => r.id === roomId) || roomFallback
    const isLinked = Boolean(
      targetRoom?.hubDeviceId &&
      targetRoom.hubDeviceId !== 'null' &&
      targetRoom.hubDeviceId !== 'undefined' &&
      String(targetRoom.hubDeviceId).trim()
    )
    const isOnline = Boolean(isLinked && (targetRoom?.isOnline ?? targetRoom?.hubOnline))

    if (!isLinked) {
      showToast('Device is not linked')
      return
    }

    if (!isOnline) {
      showToast('Device is offline (Hardware not transmitting)')
      return
    }

    const currentDevices =
      targetRoom?.devices && typeof targetRoom.devices === 'object' && !Array.isArray(targetRoom.devices)
        ? targetRoom.devices
        : { light: false, fridge: false, ac: false, tv: false }
    const newState = desiredState !== undefined ? Boolean(desiredState) : !currentDevices[deviceKey]

    // 1. Optimistic UI update
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id === roomId) {
          return {
            ...r,
            devices: {
              ...currentDevices,
              [deviceKey]: newState,
            },
          }
        }
        return r
      })
    )

    if (targetRoom) {
      showToast(`${targetRoom.number} ${deviceKey.toUpperCase()} turned ${newState ? 'ON' : 'OFF'}`)
      const roomNum = String(targetRoom.number).replace(/Room\s*/i, '').trim()
      // 2. Dispatch hardware relay command to backend & ESP32
      const rollback = () =>
        setRooms((prev) =>
          prev.map((r) =>
            r.id === roomId
              ? { ...r, devices: { ...(r.devices || currentDevices), [deviceKey]: !newState } }
              : r
          )
        )
      deviceService.toggleActuator(roomNum, deviceKey, newState)
        .then((res) => {
          // request() already unwraps the response, so `res` is { ok, queued, ... }
          if (res && res.ok === false) {
            showToast(res.error || 'Hardware unreachable')
            rollback()
            return
          }
          // The API ignores the hub's relay reports for 10 s after a command, then trusts the hub.
          // Re-read the board after that so this screen shows what the relay really did,
          // even if live updates aren't reaching it.
          setTimeout(() => fetchRooms({ silent: true }), 12000)
        })
        .catch((err) => {
          console.warn('Hardware toggle notice:', err.message)
          showToast(`Toggle failed: ${err.message}`)
          rollback()
        })
    }
  }

  // Handle room update from detail page
  const handleUpdateRoom = (updated) => {
    setRooms((prev) =>
      prev.map((r) => (r.id === updated.id ? { ...r, ...updated } : r))
    )
  }

  // Handle new reservation from Quick Action modal
  const handleConfirmReservation = (stay) => {
    const guestName = stay?.guest ? `${stay.guest.firstName} ${stay.guest.lastName}` : 'Guest'
    const guestEmail = stay?.guest?.email
    if (guestEmail) {
      showToast(`Reservation confirmed for ${guestName}. Mobile login details emailed to ${guestEmail}`)
    } else {
      showToast(`Reservation Confirmed & Allocated for ${guestName}`)
    }
    fetchRooms()
  }

  // Determine current active room for Header breadcrumb if on room detail
  const isRoomDetail =
    location.pathname.startsWith('/rooms/') && location.pathname !== '/rooms'
  const currentRoomId = isRoomDetail
    ? location.pathname.replace('/rooms/', '')
    : null
  const currentRoomObj = currentRoomId
    ? rooms.find(
        (r) =>
          String(r.id) === String(currentRoomId) ||
          String(r.number).toLowerCase().replace(/\s+/g, '') ===
            String(currentRoomId).toLowerCase().replace(/\s+/g, '')
      )
    : null

  // If loading session, show centered luxury brand splash
  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7F7F5] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-12 h-12 rounded-xl bg-[#0B1F3A] flex items-center justify-center shadow-md mb-4 animate-pulse">
          <div className="w-6 h-6 border-2 border-[#FED255] border-t-transparent rounded-full animate-spin" />
        </div>
        <div className="font-headline font-bold text-lg text-[#0B1F3A]">
          SmartStay Hospitality Core
        </div>
        <p className="text-xs text-[#64748B] mt-1">
          Authenticating secure staff session...
        </p>
      </div>
    )
  }

  return (
    <div className="relative min-h-screen bg-[#F7F7F5] antialiased text-[#1A1C1B]">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-[#0B1F3A] text-white shadow-[0_8px_24px_-4px_rgba(11,31,58,0.15)] border border-white/10 animate-fade-in text-xs font-semibold">
          <div className="w-2 h-2 rounded-full bg-[#C9A227]" />
          <span>{toastMessage}</span>
        </div>
      )}

      <Routes>
        {/* Public Login Route: If already authenticated, redirect to intended route or role default */}
        <Route
          path="/login"
          element={
            isAuthenticated ? (
              <Navigate to={location.state?.from?.pathname || defaultRoute} replace />
            ) : (
              <LoginScreen onLogin={() => navigate(location.state?.from?.pathname || defaultRoute)} />
            )
          }
        />

        {/* Public password recovery (the reset link from the email opens /reset-password?token=…) */}
        <Route
          path="/forgot-password"
          element={isAuthenticated ? <Navigate to="/rooms" replace /> : <ForgotPasswordScreen />}
        />
        <Route path="/reset-password" element={<ResetPasswordScreen />} />

        {/* All Protected Routes: Enclosed in ProtectedRoute & Unified Console Shell */}
        <Route
          path="/*"
          element={
            <ProtectedRoute>
              <div className="min-h-screen flex bg-[#F7F7F5]">
                {/* Persistent Left Sidebar */}
                <Sidebar
                  mobileOpen={mobileOpen}
                  setMobileOpen={setMobileOpen}
                  onOpenAiCopilot={() => setIsAiCopilotOpen(true)}
                />

                {/* Main Viewport Container */}
                <div className="flex-1 flex flex-col min-w-0 min-h-screen overflow-y-auto">
                  {/* Persistent Top Header */}
                  <Header
                    onOpenQuickAction={() => setIsQuickActionModalOpen(true)}
                    onOpenAiCopilot={() => setIsAiCopilotOpen(true)}
                    setMobileOpen={setMobileOpen}
                    selectedRoom={currentRoomObj}
                  />

                  {/* Main Page Content Body */}
                  <main className="flex-1 p-6 md:p-8 max-w-[1600px] w-full mx-auto">
                    <RoleRouteGuard role={staff?.role}>
                    <Routes>
                      {/* Root redirect to role's home (or saved route if allowed for this role) */}
                      <Route
                        path="/"
                        element={
                          <Navigate
                            to={
                              canAccessPath(staff?.role, savedRoute)
                                ? savedRoute
                                : defaultRouteForRole(staff?.role)
                            }
                            replace
                          />
                        }
                      />

                      {/* Dashboard Screen */}
                      <Route
                        path="/dashboard"
                        element={
                          <DashboardContent
                            onOpenQuickAction={() =>
                              setIsQuickActionModalOpen(true)
                            }
                            onNavigateToRooms={() => navigate('/rooms')}
                          />
                        }
                      />

                      {/* Rooms Grid Screen */}
                      <Route
                        path="/rooms"
                        element={
                          <RoomsGridScreen
                            rooms={rooms}
                            onToggleDevice={handleToggleDevice}
                            onOpenQuickAction={() =>
                              setIsQuickActionModalOpen(true)
                            }
                            onRefreshRooms={fetchRooms}
                          />
                        }
                      />

                      {/* Room Detail Page with dynamic :roomId parameter */}
                      <Route
                        path="/rooms/:roomId"
                        element={
                          <RoomDetailPage
                            rooms={rooms}
                            onBack={() => navigate('/rooms')}
                            onUpdateRoom={handleUpdateRoom}
                            onToggleDevice={handleToggleDevice}
                          />
                        }
                      />

                      {/* Front Desk & Daily Stays Manifest Screen */}
                      <Route path="/front-desk" element={<FrontDeskView />} />
                      <Route path="/stays" element={<Navigate to="/front-desk" replace />} />

                      {/* Housekeeping Turnover & White-glove Inspections */}
                      <Route path="/housekeeping" element={<HousekeepingView />} />

                      {/* POS F&B & Retail Terminal */}
                      <Route path="/pos" element={<PosTerminalView />} />

                      {/* Physical Stock & Minibar Inventory */}
                      <Route path="/inventory" element={<InventoryManagementView />} />

                      {/* Procurement POs & Vendor Receiving */}
                      <Route path="/procurement" element={<ProcurementView />} />

                      {/* Folio Billing, Ledger & Checkouts */}
                      <Route path="/finance" element={<FolioBillingView />} />
                      <Route path="/folios" element={<Navigate to="/finance" replace />} />

                      {/* Guest Relations & CRM Screen */}
                      <Route path="/guests" element={<GuestsView />} />

                      {/* PMS Synchronization & Webhooks Screen */}
                      <Route path="/pms" element={<PmsSyncView />} />

                      {/* Schedules Automation Screen */}
                      <Route path="/schedules" element={<SchedulesView />} />

                      {/* Central Smart Dustbin Monitoring */}
                      <Route path="/dustbins" element={<CentralDustbinView />} />

                      {/* Energy Analytics Screen */}
                      <Route path="/energy" element={<EnergyAnalyticsView />} />

                      {/* Maintenance Alerts Screen */}
                      <Route
                        path="/alerts"
                        element={<MaintenanceAlertsView />}
                      />

                      {/* Guest Service Requests Management */}
                      <Route path="/requests" element={<RequestsView />} />
                      <Route path="/room-service" element={<RoomServiceView />} />

                      {/* Guest Feedback & Ratings Dashboard */}
                      <Route path="/feedback" element={<FeedbackView />} />

                      {/* Staff Accounts & Roles Management */}
                      <Route path="/staff" element={<StaffAccountsView />} />
                      <Route path="/roles" element={<RolesManagementView />} />

                      {/* Property Operations Settings */}
                      <Route path="/settings" element={<HotelSettingsView />} />
                      <Route path="/payments" element={<PaymentsView />} />
                      <Route path="/payment-settings" element={<PaymentSettingsView />} />
                      <Route path="/room-rates" element={<RoomRatesView />} />
                      <Route path="/subscription" element={<HotelSubscriptionView />} />

                      {/* System Audit & Activity Log */}
                      <Route path="/audit" element={<AuditLogView />} />

                      {/* Device Topology & Hardware Adapters */}
                      <Route path="/devices" element={<DeviceTopologyView />} />

                      {/* Platform Super Admin */}
                      <Route path="/platform" element={<PlatformView />} />
                      <Route path="/platform/admins" element={<PlatformAdminsView />} />
                      <Route path="/platform/hardware" element={<PlatformHardwareView />} />
                      <Route path="/platform/audit" element={<PlatformAuditView />} />
                      <Route path="/platform/plans" element={<PlatformPlansView />} />
                      <Route path="/platform/subscribers" element={<PlatformSubscribersView />} />
                      <Route path="/platform/transactions" element={<PlatformTransactionsView />} />
                      <Route path="/platform/gateways" element={<PlatformGatewaysView />} />

                      {/* Catch-all fallback */}
                      <Route
                        path="*"
                        element={<Navigate to={defaultRouteForRole(staff?.role)} replace />}
                      />
                    </Routes>
                    </RoleRouteGuard>
                  </main>
                </div>
              </div>
            </ProtectedRoute>
          }
        />
      </Routes>

      {/* Quick Action Modal */}
      <ReservationModal
        isOpen={isQuickActionModalOpen}
        onClose={() => setIsQuickActionModalOpen(false)}
        onConfirm={handleConfirmReservation}
      />

      {/* Staff AI Copilot Modal */}
      <AiStaffCopilotModal
        isOpen={isAiCopilotOpen}
        onClose={() => setIsAiCopilotOpen(false)}
      />
    </div>
  )
}
