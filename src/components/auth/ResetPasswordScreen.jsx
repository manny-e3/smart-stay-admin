import React, { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Check, X } from 'lucide-react'
import authService from '../../services/authService'
import AuthLayout, { PasswordField, PrimaryButton, Notice } from './AuthLayout'

// Same rules as the API: at least 10 characters with a letter and a number.
const RULES = [
  { label: 'At least 10 characters', test: (p) => p.length >= 10 },
  { label: 'Contains a letter', test: (p) => /[A-Za-z]/.test(p) },
  { label: 'Contains a number', test: (p) => /\d/.test(p) },
]

export default function ResetPasswordScreen() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const token = params.get('token') || ''

  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [linkInvalid, setLinkInvalid] = useState(!token)

  const strong = RULES.every((r) => r.test(password))
  const matches = password.length > 0 && password === confirm

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!strong || !matches) return
    setSubmitting(true)
    setError(null)
    try {
      await authService.resetPassword(token, password)
      navigate('/login', { replace: true, state: { passwordReset: true } })
    } catch (err) {
      if (err.code === 'INVALID_RESET_TOKEN') setLinkInvalid(true)
      else setError(err.message || 'Could not change the password. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const backLink = (
    <Link to="/login" className="inline-flex items-center gap-1.5 font-semibold text-[#0B1F3A] hover:text-[#B58F1F]">
      <ArrowLeft className="w-4 h-4" />
      Back to sign in
    </Link>
  )

  if (linkInvalid) {
    return (
      <AuthLayout title="This link has expired" subtitle="Reset links work once and expire after 30 minutes." footer={backLink}>
        <Link
          to="/forgot-password"
          className="w-full h-12 rounded-xl bg-[#0B1F3A] hover:bg-[#16305A] text-white text-[15px] font-semibold flex items-center justify-center"
        >
          Get a new link
        </Link>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="Choose a new password" subtitle="You'll be signed out on all devices once it's changed." footer={backLink}>
      {error && <Notice>{error}</Notice>}
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        <PasswordField
          id="new-password"
          label="New password"
          autoComplete="new-password"
          autoFocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="New password"
        />

        <ul className="grid gap-1.5 -mt-2">
          {RULES.map((r) => {
            const ok = r.test(password)
            return (
              <li key={r.label} className={`flex items-center gap-2 text-[13px] ${ok ? 'text-emerald-700' : 'text-[#64748B]'}`}>
                {ok ? <Check className="w-3.5 h-3.5" /> : <span className="w-3.5 h-3.5 rounded-full border border-current opacity-50" />}
                {r.label}
              </li>
            )
          })}
        </ul>

        <PasswordField
          id="confirm-password"
          label="Confirm new password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder="Type it again"
        />
        {confirm.length > 0 && !matches && (
          <p className="-mt-3 flex items-center gap-1.5 text-[13px] text-red-600">
            <X className="w-3.5 h-3.5" /> Passwords don't match
          </p>
        )}

        <PrimaryButton type="submit" loading={submitting} disabled={!strong || !matches}>
          Change password
        </PrimaryButton>
      </form>
    </AuthLayout>
  )
}
