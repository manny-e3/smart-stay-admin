import React, { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowLeft, MailCheck } from 'lucide-react'
import authService from '../../services/authService'
import AuthLayout, { TextField, PrimaryButton, Notice } from './AuthLayout'

export default function ForgotPasswordScreen() {
  const location = useLocation()
  const [email, setEmail] = useState(location.state?.email || '')
  const [submitting, setSubmitting] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState(null)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      await authService.forgotPassword(email.trim())
      setSent(true)
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.')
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

  if (sent) {
    return (
      <AuthLayout title="Check your email" footer={backLink}>
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 flex items-center justify-center">
            <MailCheck className="w-6 h-6 text-emerald-600" />
          </div>
          <p className="mt-4 text-[15px] text-[#334155] leading-relaxed">
            If <span className="font-semibold text-[#0F172A]">{email.trim()}</span> belongs to a staff account, we've sent a link to reset
            the password. It expires in 30 minutes.
          </p>
          <p className="mt-3 text-sm text-[#64748B]">Didn't get it? Check your spam folder, or ask an admin to reset it for you.</p>
          <button
            type="button"
            onClick={() => setSent(false)}
            className="mt-5 text-sm font-semibold text-[#0B1F3A] hover:text-[#B58F1F] cursor-pointer"
          >
            Send another link
          </button>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      title="Forgot your password?"
      subtitle="Enter your work email and we'll send you a link to choose a new one."
      footer={backLink}
    >
      {error && <Notice>{error}</Notice>}
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        <TextField
          id="email"
          label="Email"
          type="email"
          autoComplete="username"
          autoFocus
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@hotel.com"
        />
        <PrimaryButton type="submit" loading={submitting} disabled={!/^\S+@\S+\.\S+$/.test(email.trim())}>
          Send reset link
        </PrimaryButton>
      </form>
    </AuthLayout>
  )
}
