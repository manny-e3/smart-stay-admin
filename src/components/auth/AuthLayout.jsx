import React, { useState } from 'react'
import { KeyRound, ShieldCheck, BedDouble, Sparkles, Eye, EyeOff, AlertCircle, CheckCircle2 } from 'lucide-react'

/**
 * Split-screen shell for the staff sign-in, forgot-password and reset-password pages:
 * a navy brand panel on large screens, the form on the right (full width on phones).
 */
export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="min-h-screen grid lg:grid-cols-[1.05fr_1fr] bg-[#F5F6F8] antialiased selection:bg-[#FED255] selection:text-[#0B1F3A]">
      {/* Brand panel */}
      <aside className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-[#0B1F3A] px-14 py-12 text-white">
        <div className="absolute -top-32 -right-24 w-[420px] h-[420px] rounded-full bg-[#FED255]/[0.07]" />
        <div className="absolute -bottom-40 -left-24 w-[380px] h-[380px] rounded-full bg-white/[0.04]" />

        <div className="relative flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#FED255] flex items-center justify-center">
            <KeyRound className="w-5 h-5 text-[#0B1F3A] stroke-[2.4]" />
          </div>
          <span className="font-headline font-bold text-xl tracking-tight">SmartStay</span>
        </div>

        <div className="relative max-w-md">
          <h2 className="font-headline font-bold text-[34px] leading-[1.15] tracking-tight">
            Run the whole hotel from one place.
          </h2>
          <p className="mt-4 text-[15px] leading-relaxed text-[#A9B8D0]">
            Rooms, guests, requests and payments — live, for every member of the team.
          </p>
          <ul className="mt-10 space-y-4 text-sm text-[#D5DEEC]">
            {[
              { icon: BedDouble, text: 'Live room board and front desk' },
              { icon: Sparkles, text: 'Guest requests routed to the right team' },
              { icon: ShieldCheck, text: 'Role-based access with optional two-step sign-in' },
            ].map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-lg bg-white/[0.06] flex items-center justify-center">
                  <Icon className="w-4 h-4 text-[#FED255]" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-[#7587A7]">© {new Date().getFullYear()} SmartStay</p>
      </aside>

      {/* Form panel */}
      <main className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-[400px]">
          {/* Compact brand on small screens */}
          <div className="lg:hidden flex items-center gap-2.5 mb-10">
            <div className="w-9 h-9 rounded-xl bg-[#0B1F3A] flex items-center justify-center">
              <KeyRound className="w-4 h-4 text-[#FED255] stroke-[2.4]" />
            </div>
            <span className="font-headline font-bold text-lg text-[#0B1F3A] tracking-tight">SmartStay</span>
          </div>

          <h1 className="font-headline font-bold text-[28px] leading-tight text-[#0F172A] tracking-tight">{title}</h1>
          {subtitle && <p className="mt-2 text-sm text-[#64748B] leading-relaxed">{subtitle}</p>}

          <div className="mt-8">{children}</div>

          {footer && <div className="mt-8 text-sm text-[#64748B]">{footer}</div>}
        </div>
      </main>
    </div>
  )
}

/* ---- Shared form pieces ------------------------------------------------------------------ */

const inputBase =
  'w-full h-12 rounded-xl border border-[#E2E8F0] bg-white px-4 text-[15px] text-[#0F172A] placeholder:text-[#94A3B8] outline-none transition focus:border-[#0B1F3A] focus:ring-4 focus:ring-[#0B1F3A]/[0.07]'

export function TextField({ label, id, right, ...props }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <label htmlFor={id} className="text-sm font-semibold text-[#334155]">
          {label}
        </label>
        {right}
      </div>
      <input id={id} className={inputBase} {...props} />
    </div>
  )
}

export function PasswordField({ label, id, right, ...props }) {
  const [show, setShow] = useState(false)
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <label htmlFor={id} className="text-sm font-semibold text-[#334155]">
          {label}
        </label>
        {right}
      </div>
      <div className="relative">
        <input id={id} type={show ? 'text' : 'password'} className={`${inputBase} pr-12`} {...props} />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="absolute right-1.5 top-1.5 w-9 h-9 rounded-lg flex items-center justify-center text-[#64748B] hover:text-[#0B1F3A] hover:bg-slate-100 cursor-pointer"
          aria-label={show ? 'Hide password' : 'Show password'}
        >
          {show ? <EyeOff className="w-[18px] h-[18px]" /> : <Eye className="w-[18px] h-[18px]" />}
        </button>
      </div>
    </div>
  )
}

export function PrimaryButton({ loading, children, ...props }) {
  return (
    <button
      {...props}
      disabled={loading || props.disabled}
      className="w-full h-12 rounded-xl bg-[#0B1F3A] hover:bg-[#16305A] active:scale-[0.99] text-white text-[15px] font-semibold flex items-center justify-center gap-2 transition disabled:opacity-60 cursor-pointer"
    >
      {loading ? <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : children}
    </button>
  )
}

export function Notice({ tone = 'error', children }) {
  const styles =
    tone === 'success'
      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
      : tone === 'info'
        ? 'bg-amber-50 border-amber-200 text-amber-800'
        : 'bg-red-50 border-red-200 text-red-700'
  const Icon = tone === 'success' ? CheckCircle2 : AlertCircle
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`mb-5 flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm ${styles}`}>
      <Icon className="w-[18px] h-[18px] shrink-0 mt-px" />
      <div className="flex-1 leading-snug">{children}</div>
    </div>
  )
}
