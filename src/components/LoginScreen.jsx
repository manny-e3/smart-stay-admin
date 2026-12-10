import React, { useState } from 'react'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import AuthLayout, { TextField, PasswordField, PrimaryButton, Notice } from './auth/AuthLayout'

export default function LoginScreen({ onLogin }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { login } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [requiresOtp, setRequiresOtp] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  // Set by the reset-password page after a successful reset
  const justReset = location.state?.passwordReset === true

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      await login(email.trim(), password, requiresOtp ? otp : undefined)
      if (onLogin) onLogin()
      else navigate('/rooms')
    } catch (err) {
      if (err.code === 'OTP_REQUIRED') {
        setRequiresOtp(true)
        setError(null)
      } else {
        setError(err.message || 'Sign in failed. Check your email and password.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title={requiresOtp ? 'Two-step verification' : 'Welcome back'}
      subtitle={requiresOtp ? 'Enter the 6-digit code from your authenticator app.' : 'Sign in to the SmartStay staff console.'}
    >
      {justReset && !error && <Notice tone="success">Your password was changed. Sign in with your new password.</Notice>}
      {error && <Notice>{error}</Notice>}

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {!requiresOtp ? (
          <>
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
            <PasswordField
              id="password"
              label="Password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Your password"
              right={
                <Link
                  to="/forgot-password"
                  state={{ email: email.trim() }}
                  className="text-sm font-semibold text-[#0B1F3A] hover:text-[#B58F1F] transition-colors"
                >
                  Forgot password?
                </Link>
              }
            />
          </>
        ) : (
          <div>
            <label htmlFor="otp" className="block text-sm font-semibold text-[#334155] mb-2">
              Verification code
            </label>
            <input
              id="otp"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              placeholder="••••••"
              className="w-full h-14 rounded-xl border border-[#E2E8F0] bg-white text-center font-mono text-2xl tracking-[0.5em] text-[#0F172A] outline-none focus:border-[#0B1F3A] focus:ring-4 focus:ring-[#0B1F3A]/[0.07]"
            />
          </div>
        )}

        <PrimaryButton type="submit" loading={submitting} disabled={requiresOtp ? otp.length !== 6 : !email || !password}>
          {requiresOtp ? 'Verify and sign in' : 'Sign in'}
          <ArrowRight className="w-4 h-4" />
        </PrimaryButton>

        {requiresOtp && (
          <button
            type="button"
            onClick={() => {
              setRequiresOtp(false)
              setOtp('')
              setError(null)
            }}
            className="w-full text-sm font-semibold text-[#64748B] hover:text-[#0B1F3A] cursor-pointer"
          >
            Use a different account
          </button>
        )}
      </form>
    </AuthLayout>
  )
}
