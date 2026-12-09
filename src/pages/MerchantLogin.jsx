import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { api } from '../api'
import Icon, { inlineIconClass } from '../components/Icon'
import Layout from '../components/Layout'
import {
  btnPrimary,
  btnSecondary,
  errorBoxClass,
  infoBoxClass,
  infoBoxSuccessClass,
  inputClass,
  labelClass,
} from '../components/ui'
import { checkPassword, PASSWORD_MIN } from '../passwordRules'
import { useAuth } from '../store/auth'

const RESEND_SECONDS = 30

export default function MerchantLogin() {
  const navigate = useNavigate()
  const { merchantToken, signInMerchant } = useAuth()

  // 'password' (email + password), 'otp' (email code — also for merchants who haven't set a password yet),
  // or 'reset' (forgot password: email code, then a new password)
  const [mode, setMode] = useState('password')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [resetting, setResetting] = useState(false)
  // Green note, e.g. after a password reset
  const [notice, setNotice] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [otp, setOtp] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [otpMessage, setOtpMessage] = useState('')
  const [resendIn, setResendIn] = useState(0)
  const [sending, setSending] = useState(false)
  const [loggingIn, setLoggingIn] = useState(false)
  const [error, setError] = useState('')
  // The server said this email started a sign-up but never submitted it: show "Continue sign-up"
  const [signupIncomplete, setSignupIncomplete] = useState(false)

  function showError(err) {
    setSignupIncomplete(err.code === 'SIGNUP_INCOMPLETE')
    setError(err.message)
  }

  useEffect(() => {
    if (resendIn <= 0) return
    const timer = setTimeout(() => setResendIn((s) => s - 1), 1000)
    return () => clearTimeout(timer)
  }, [resendIn])

  if (merchantToken) return <Navigate to="/merchant/dashboard" replace />

  async function sendOtp() {
    setError('')
    setSignupIncomplete(false)
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Please enter a valid email address.')
      return
    }
    setSending(true)
    try {
      const data = await api('/auth/otp/send', {
        method: 'POST',
        body: { email: email.trim(), purpose: mode === 'reset' ? 'merchant-reset' : 'merchant-login' },
      })
      setOtpSent(true)
      setOtp('')
      setResendIn(RESEND_SECONDS)
      setOtpMessage(data.otp ? `${data.message}. Dev code: ${data.otp}` : `${data.message}. Check your inbox.`)
    } catch (err) {
      showError(err)
    } finally {
      setSending(false)
    }
  }

  function switchMode(next) {
    setMode(next)
    setError('')
    setNotice('')
    setSignupIncomplete(false)
    // A code is sent for one purpose (log in / reset), so start the email code over
    setOtpSent(false)
    setOtp('')
    setOtpMessage('')
    setResendIn(0)
    setNewPassword('')
    setConfirmPassword('')
  }

  // Forgot password: the emailed code proves the email, then the new password is saved
  async function handleReset(e) {
    e.preventDefault()
    setError('')
    const problem = checkPassword(newPassword, confirmPassword)
    if (problem) {
      setError(problem)
      return
    }
    setResetting(true)
    try {
      const data = await api('/auth/merchant/reset-password', {
        method: 'POST',
        body: { email: email.trim(), otp: otp.trim(), newPassword },
      })
      switchMode('password')
      setPassword('')
      setNotice(data.message)
    } catch (err) {
      showError(err)
    } finally {
      setResetting(false)
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setSignupIncomplete(false)
    if (mode === 'password' && !/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Please enter a valid email address.')
      return
    }
    setLoggingIn(true)
    try {
      const data =
        mode === 'password'
          ? await api('/auth/merchant/login-password', { method: 'POST', body: { email: email.trim(), password } })
          : await api('/auth/merchant/login', { method: 'POST', body: { email: email.trim(), otp: otp.trim() } })
      signInMerchant(data.token)
      navigate('/merchant/dashboard')
    } catch (err) {
      showError(err)
    } finally {
      setLoggingIn(false)
    }
  }

  return (
    <Layout>
      <h2 className="mt-0 mb-4 text-xl font-semibold text-slate-900">Merchant Login</h2>
      <div className={infoBoxClass}>
        <Icon name="store" className={inlineIconClass} />
        Enter your business email. Only approved merchants can log in.
      </div>

      {mode === 'reset' ? (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3.5 py-3">
          <div className="flex items-center gap-2 font-semibold text-slate-800">
            <Icon name="key" className="h-4 w-4" />
            Reset your password
          </div>
          <button type="button" className="text-sm font-semibold text-brand-blue hover:underline" onClick={() => switchMode('password')}>
            ← Back to login
          </button>
        </div>
      ) : (
      /* Two ways in: password, or a code by email (for merchants without a password, or who forgot it) */
      <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1" role="tablist">
        {[
          { value: 'password', label: 'Email & Password', icon: 'key' },
          { value: 'otp', label: 'Email OTP', icon: 'mail' },
        ].map((m) => (
          <button
            key={m.value}
            type="button"
            role="tab"
            aria-selected={mode === m.value}
            onClick={() => switchMode(m.value)}
            className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
              mode === m.value ? 'bg-white text-brand-navy shadow-sm' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <Icon name={m.icon} className="h-4 w-4" />
            {m.label}
          </button>
        ))}
      </div>
      )}

      {notice && (
        <div className={infoBoxSuccessClass}>
          <Icon name="checkCircle" className={inlineIconClass} />
          {notice}
        </div>
      )}

      {error && signupIncomplete ? (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <div className="mb-1 font-bold">Sign-up not completed</div>
          <p className="mt-0 mb-3 leading-relaxed">{error}</p>
          <Link
            to={`/join/merchant?email=${encodeURIComponent(email.trim().toLowerCase())}`}
            className={`${btnPrimary} inline-flex items-center no-underline`}
          >
            Continue sign-up
            <Icon name="arrowRight" className="ml-1.5 h-4 w-4" />
          </Link>
        </div>
      ) : (
        error && <div className={errorBoxClass}>{error}</div>
      )}

      {mode === 'password' ? (
        <form onSubmit={handleSubmit}>
          <label className={labelClass}>Business Email</label>
          <input
            type="email"
            autoComplete="username"
            placeholder="Email"
            required
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              setSignupIncomplete(false)
            }}
            className={inputClass}
          />
          <label className={labelClass}>Password</label>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`${inputClass} mb-1.5 pr-16`}
            />
            <button
              type="button"
              className="absolute top-2.5 right-3 text-xs font-semibold text-brand-blue"
              onClick={() => setShowPassword((s) => !s)}
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>
          <div className="mb-4 flex flex-wrap justify-between gap-x-3 gap-y-1 text-xs text-slate-500">
            <span>
              No password yet?{' '}
              <button type="button" className="font-semibold text-brand-blue" onClick={() => switchMode('otp')}>
                Log in with an email OTP
              </button>
            </span>
            <button type="button" className="font-semibold text-brand-blue" onClick={() => switchMode('reset')}>
              Forgot password?
            </button>
          </div>
          <button type="submit" className={`${btnPrimary} w-full`} disabled={!email.trim() || !password || loggingIn}>
            {loggingIn ? 'Logging in…' : 'Log in'}
          </button>
        </form>
      ) : (
      // Email OTP login, and Forgot password (same email code, then a new password)
      <form onSubmit={mode === 'reset' ? handleReset : handleSubmit}>
        {mode === 'reset' && (
          <p className="mt-0 mb-3 text-[13px] text-slate-500">
            We'll email a 6-digit code to your business email. Enter it with your new password.
          </p>
        )}
        <label className={labelClass}>Business Email</label>
        <div className="mb-1.5 flex items-stretch gap-2">
          <input
            type="email"
            placeholder="Email"
            required
            value={email}
            disabled={otpSent}
            onChange={(e) => {
              setEmail(e.target.value)
              setSignupIncomplete(false)
            }}
            // inputClass carries mb-4, which beats a trailing mb-0 and pushes the input above the button
            className={`${inputClass.replace('mb-4 ', '')} min-w-0 flex-1`}
          />
          {otpSent ? (
            <button
              type="button"
              className={`${btnSecondary} whitespace-nowrap`}
              onClick={() => {
                setOtpSent(false)
                setOtpMessage('')
                setResendIn(0)
              }}
            >
              Change
            </button>
          ) : (
            <button type="button" className={`${btnPrimary} whitespace-nowrap`} disabled={sending} onClick={sendOtp}>
              {sending ? 'Sending…' : 'Send OTP'}
            </button>
          )}
        </div>
        <div className="mb-3 mt-1 text-xs font-semibold text-brand-blue">{otpMessage}</div>

        {otpSent && (
          <>
            <label className={labelClass}>Enter 6-Digit OTP</label>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="6-digit code"
              maxLength={6}
              required
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              className={`${inputClass} mb-1.5`}
            />
            <div className="mb-4 text-xs text-slate-500">
              Didn't get it?{' '}
              <button
                type="button"
                className="font-semibold text-brand-blue disabled:text-slate-400"
                disabled={resendIn > 0 || sending}
                onClick={sendOtp}
              >
                {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend OTP'}
              </button>
            </div>
          </>
        )}

        {mode === 'reset' && otpSent && (
          <>
            <label className={labelClass}>New Password</label>
            <input
              type="password"
              autoComplete="new-password"
              placeholder={`At least ${PASSWORD_MIN} characters, a letter and a number`}
              maxLength={72}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className={inputClass}
            />
            <label className={labelClass}>Confirm New Password</label>
            <input
              type="password"
              autoComplete="new-password"
              maxLength={72}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className={`${inputClass} mb-1`}
            />
            {newPassword && (
              <p
                className={`mt-1 mb-4 text-xs ${
                  checkPassword(newPassword, confirmPassword) ? 'text-amber-700' : 'text-emerald-700'
                }`}
              >
                {checkPassword(newPassword, confirmPassword) || 'Looks good.'}
              </p>
            )}
          </>
        )}

        {mode === 'reset' ? (
          <button
            type="submit"
            className={`${btnPrimary} w-full`}
            disabled={!otpSent || otp.length !== 6 || !newPassword || !confirmPassword || resetting}
          >
            {resetting ? 'Saving…' : 'Reset Password'}
          </button>
        ) : (
          <button type="submit" className={`${btnPrimary} w-full`} disabled={!otpSent || otp.length !== 6 || loggingIn}>
            {loggingIn ? 'Logging in…' : 'Verify OTP & Log in'}
          </button>
        )}
      </form>
      )}

      <p className="mt-4 mb-0 text-center text-xs text-slate-500">
        Not a merchant yet?{' '}
        <Link to="/join/merchant" className="font-semibold text-brand-blue">
          Apply now
        </Link>
      </p>
    </Layout>
  )
}
