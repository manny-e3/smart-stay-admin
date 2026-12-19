import React, { useState, useEffect } from 'react'
import { ShieldCheck, Cpu, History, Loader2, Wifi, WifiOff } from 'lucide-react'
import platformService from '../services/platformService'

export function PlatformAdminsView() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    platformService
      .listAdmins()
      .then((res) => setRows(Array.isArray(res) ? res : []))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-headline font-bold text-2xl text-[#0B1F3A]">Hotel Admins & Platform Staff</h1>
        <p className="text-sm text-[#64748B]">All platform super admins and property administrators across onboarded hotels.</p>
      </div>
      <div className="bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#64748B] flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading admins...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F8FAFC] border-b border-[#E5E7EB] text-xs uppercase text-[#64748B]">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Hotel</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3 font-semibold text-[#0B1F3A] flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-[#0B1F3A]" /> {r.name}
                    </td>
                    <td className="px-4 py-3 text-[#475569]">{r.email}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${r.role === 'super_admin' ? 'bg-amber-50 text-amber-800' : 'bg-sky-50 text-sky-700'}`}>
                        {r.role}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[#475569]">{r.hotel ? `${r.hotel.name} (${r.hotel.code})` : 'Platform-wide'}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${r.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
                        {r.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

export function PlatformHardwareView() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    platformService
      .listHardware()
      .then((res) => setRows(Array.isArray(res) ? res : []))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-headline font-bold text-2xl text-[#0B1F3A]">Hardware & IoT Fleet</h1>
        <p className="text-sm text-[#64748B]">Mini Smart room hubs, smart dustbins, and sensors across all properties.</p>
      </div>
      <div className="bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#64748B] flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading devices...
          </div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#64748B]">No active hardware devices registered yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F8FAFC] border-b border-[#E5E7EB] text-xs uppercase text-[#64748B]">
                <tr>
                  <th className="px-4 py-3">Device</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Hotel</th>
                  <th className="px-4 py-3">Room</th>
                  <th className="px-4 py-3">Connection</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {rows.map((d) => (
                  <tr key={d.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#0B1F3A] flex items-center gap-2">
                        <Cpu className="w-4 h-4 text-[#64748B]" /> {d.name || d.externalId}
                      </div>
                      <div className="text-xs font-mono text-[#64748B]">{d.externalId}</div>
                    </td>
                    <td className="px-4 py-3 capitalize">{d.type}</td>
                    <td className="px-4 py-3">{d.hotel ? d.hotel.name : '—'}</td>
                    <td className="px-4 py-3">{d.roomNumber ? `Room ${d.roomNumber}` : 'Facility'}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${d.online ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                        {d.online ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                        {d.online ? 'Online' : 'Offline'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

export function PlatformAuditView() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    platformService
      .listAudit({ limit: 100 })
      .then((res) => setRows(Array.isArray(res) ? res : []))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-headline font-bold text-2xl text-[#0B1F3A]">Platform Audit Log</h1>
        <p className="text-sm text-[#64748B]">Recent platform actions, hotel onboarding events, and staff activity.</p>
      </div>
      <div className="bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#64748B] flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading audit trail...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F8FAFC] border-b border-[#E5E7EB] text-xs uppercase text-[#64748B]">
                <tr>
                  <th className="px-4 py-3">Time</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Hotel</th>
                  <th className="px-4 py-3">Target</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {rows.map((a) => (
                  <tr key={a.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3 text-xs text-[#64748B] whitespace-nowrap">
                      {a.created_at ? new Date(a.created_at).toLocaleString() : '—'}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#0B1F3A] flex items-center gap-1.5">
                      <History className="w-3.5 h-3.5 text-[#64748B]" /> {a.action}
                    </td>
                    <td className="px-4 py-3 text-[#475569]">{a.staff_name || a.staff_email || 'System'}</td>
                    <td className="px-4 py-3 text-[#475569]">{a.hotel_name || 'Platform'}</td>
                    <td className="px-4 py-3 text-xs text-[#64748B]">{a.entity_type} {a.entity_id ? `#${a.entity_id}` : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
