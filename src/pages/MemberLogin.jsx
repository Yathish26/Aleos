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
import { memberHadPassword } from '../store/loginPreference'

const RESEND_SECONDS = 30

export default function MemberLogin() {
  const navigate = useNavigate()
  const { memberToken, signInMember } = useAuth()

  // Who is logging in: 'mobile' (codes come on WhatsApp) or 'email' (codes come to the inbox)
  const [method, setMethod] = useState('mobile')
  // How: 'otp', 'password', or 'reset' (set the first password or replace a forgotten one: code, then new password)
  // When the member who last used this browser has a password, that option comes first and is already picked
  const [passwordFirst] = useState(memberHadPassword)
  const [mode, setMode] = useState(passwordFirst ? 'password' : 'otp')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  // The server said this member has no password yet: offer an OTP login or setting one
  const [noPassword, setNoPassword] = useState(false)
  // Green note after a password is saved
  const [notice, setNotice] = useState('')
  const [email, setEmail] = useState('')
  const [mobile, setMobile] = useState('')
  const [otp, setOtp] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [otpMessage, setOtpMessage] = useState('')
  const [resendIn, setResendIn] = useState(0)
  const [sending, setSending] = useState(false)
  const [loggingIn, setLoggingIn] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (resendIn <= 0) return
    const timer = setTimeout(() => setResendIn((s) => s - 1), 1000)
    return () => clearTimeout(timer)
  }, [resendIn])

  if (memberToken) return <Navigate to="/dashboard" replace />

  const byMobile = method === 'mobile'
  // Who the code is for: { email } or { mobile }, as the API takes it
  const identity = byMobile ? { mobile: mobile.trim() } : { email: email.trim() }

  function clearMessages() {
    setError('')
    setNoPassword(false)
    setNotice('')
  }

  function showError(err) {
    setNoPassword(err.code === 'NO_PASSWORD')
    setError(err.message)
  }

  function resetOtp() {
    setOtpSent(false)
    setOtp('')
    setOtpMessage('')
    setResendIn(0)
  }

  function switchMethod(next) {
    if (next === method) return
    setMethod(next)
    clearMessages()
    resetOtp()
    setPassword('')
    setNewPassword('')
    setConfirmPassword('')
  }

  function switchMode(next) {
    if (next === mode) return
    setMode(next)
    clearMessages()
    resetOtp()
    setPassword('')
    setNewPassword('')
    setConfirmPassword('')
  }

  // Shows what's wrong with the mobile number / email typed, if anything
  function identityIsValid() {
    if (byMobile ? /^\d{10}$/.test(mobile.trim()) : /^\S+@\S+\.\S+$/.test(email.trim())) return true
    setError(byMobile ? 'Please enter a valid 10-digit mobile number.' : 'Please enter a valid email address.')
    return false
  }

  async function sendOtp() {
    clearMessages()
    if (!identityIsValid()) return
    setSending(true)
    try {
      const data = await api('/auth/otp/send', { method: 'POST', body: { ...identity, purpose: 'login' } })
      setOtpSent(true)
      setOtp('')
      setResendIn(RESEND_SECONDS)
      const hint = byMobile ? 'Check your WhatsApp.' : 'Check your inbox.'
      setOtpMessage(data.otp ? `${data.message}. Dev code: ${data.otp}` : `${data.message}. ${hint}`)
    } catch (err) {
      setError(err.message)
    } finally {
      setSending(false)
    }
  }

  async function logInWithPassword(value) {
    const data = await api('/auth/member/login-password', { method: 'POST', body: { ...identity, password: value } })
    signInMember(data.token)
    navigate('/dashboard')
  }

  async function handleSubmit(e) {
    e.preventDefault()
    clearMessages()
    if (!identityIsValid()) return
    if (mode === 'reset') {
      const problem = checkPassword(newPassword, confirmPassword)
      if (problem) {
        setError(problem)
        return
      }
    }
    setLoggingIn(true)
    try {
      if (mode === 'password') {
        await logInWithPassword(password)
      } else if (mode === 'otp') {
        const data = await api('/auth/member/login', { method: 'POST', body: { ...identity, otp: otp.trim() } })
        signInMember(data.token)
        navigate('/dashboard')
      } else {
        const saved = await api('/auth/member/reset-password', {
          method: 'POST',
          body: { ...identity, otp: otp.trim(), newPassword },
        })
        // The code is used up now, so if the login below fails they can just press Log in
        switchMode('password')
        setPassword(newPassword)
        setNotice(saved.message)
        await logInWithPassword(newPassword)
      }
    } catch (err) {
      showError(err)
    } finally {
      setLoggingIn(false)
    }
  }

  const codeFrom = byMobile ? 'on WhatsApp' : 'by email'
  const infoText = {
    otp: `Enter the ${byMobile ? 'mobile number' : 'email'} you joined with. We'll send you a one-time code${byMobile ? ' on WhatsApp' : ''}.`,
    password: `Log in with your ${byMobile ? 'mobile number' : 'email'} and password.`,
    reset: `We'll send you a 6-digit code ${codeFrom}. Enter it and choose your new password.`,
  }[mode]
  const newPasswordProblem = checkPassword(newPassword, confirmPassword)

  return (
    <Layout>
      <h2 className="mt-0 mb-4 text-xl font-semibold text-slate-900">Member Login</h2>
      {/* Log in with mobile or email — switching starts over */}
      <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1" role="tablist">
        {[
          { key: 'mobile', icon: 'smartphone', label: 'Mobile Number' },
          { key: 'email', icon: 'mail', label: 'Email' },
        ].map((m) => (
          <button
            key={m.key}
            type="button"
            role="tab"
            aria-selected={method === m.key}
            onClick={() => switchMethod(m.key)}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold transition ${
              method === m.key ? 'bg-white text-brand-navy shadow-sm' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <Icon name={m.icon} className="h-4 w-4" />
            {m.label}
          </button>
        ))}
      </div>

      {mode === 'reset' ? (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3.5 py-3">
          <div className="flex items-center gap-2 font-semibold text-slate-800">
            <Icon name="key" className="h-4 w-4" />
            Set a new password
          </div>
          <button
            type="button"
            className="text-sm font-semibold text-brand-blue hover:underline"
            onClick={() => switchMode('password')}
          >
            ← Back to login
          </button>
        </div>
      ) : (
        <div className="mb-4 flex gap-5 text-sm font-semibold" role="radiogroup" aria-label="Log in with">
          {(passwordFirst ? ['password', 'otp'] : ['otp', 'password']).map((value) => (
            <label key={value} className="flex cursor-pointer items-center gap-2 text-slate-700">
              <input
                type="radio"
                name="login-mode"
                className="accent-brand-blue"
                checked={mode === value}
                onChange={() => switchMode(value)}
              />
              {value === 'password' ? 'Use Password' : 'Use OTP'}
            </label>
          ))}
        </div>
      )}

      <div className={infoBoxClass}>
        <Icon name={byMobile ? 'smartphone' : 'mail'} className={inlineIconClass} />
        {infoText}
      </div>

      {notice && (
        <div className={infoBoxSuccessClass}>
          <Icon name="checkCircle" className={inlineIconClass} />
          {notice}
        </div>
      )}

      {error && noPassword ? (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <div className="mb-1 font-bold">No password set yet</div>
          <p className="mt-0 mb-3 leading-relaxed">Log in with a one-time code, or use one to set your password now.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btnPrimary} onClick={() => switchMode('otp')}>
              Log in with OTP
            </button>
            <button type="button" className={btnSecondary} onClick={() => switchMode('reset')}>
              Set a password
            </button>
          </div>
        </div>
      ) : (
        error && <div className={errorBoxClass}>{error}</div>
      )}

      <form onSubmit={handleSubmit}>
        <label className={labelClass}>{byMobile ? 'Mobile Number' : 'Email ID'}</label>
        <div className="mb-1.5 flex items-stretch gap-2">
          {byMobile ? (
            <div className="flex min-w-0 flex-1 items-stretch gap-2">
              <span className="flex items-center rounded-lg border border-slate-300 bg-slate-50 px-3 text-sm text-slate-500">
                +91
              </span>
              <input
                type="tel"
                inputMode="numeric"
                autoComplete={mode === 'password' ? 'username' : 'tel-national'}
                placeholder="10-digit mobile number"
                maxLength={10}
                required
                value={mobile}
                disabled={otpSent}
                onChange={(e) => {
                  setMobile(e.target.value.replace(/\D/g, ''))
                  clearMessages()
                }}
                className={`${inputClass.replace('mb-4 ', '')} min-w-0 flex-1`}
              />
            </div>
          ) : (
            <input
              type="email"
              autoComplete={mode === 'password' ? 'username' : 'email'}
              placeholder="Email"
              required
              value={email}
              disabled={otpSent}
              onChange={(e) => {
                setEmail(e.target.value)
                clearMessages()
              }}
              // inputClass carries mb-4, which beats a trailing mb-0 and pushes the input above the button
              className={`${inputClass.replace('mb-4 ', '')} min-w-0 flex-1`}
            />
          )}
          {mode === 'password' ? null : otpSent ? (
            <button type="button" className={`${btnSecondary} whitespace-nowrap`} onClick={resetOtp}>
              Change
            </button>
          ) : (
            <button type="button" className={`${btnPrimary} whitespace-nowrap`} disabled={sending} onClick={sendOtp}>
              {sending ? 'Sending…' : 'Send OTP'}
            </button>
          )}
        </div>
        <div className="mb-3 mt-1 text-xs font-semibold text-brand-blue">{otpMessage}</div>

        {mode === 'password' && (
          <>
            <label className={labelClass}>Password</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`${inputClass} pr-16`}
              />
              <button
                type="button"
                className="absolute top-2.5 right-3 text-xs font-semibold text-brand-blue"
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
            <div className="mb-4 text-right text-xs">
              <button type="button" className="font-semibold text-brand-blue" onClick={() => switchMode('reset')}>
                Set or forgot password?
              </button>
            </div>
          </>
        )}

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
              className={inputClass}
            />
            {newPassword && (
              <p className={`mt-0 mb-4 text-xs ${newPasswordProblem ? 'text-amber-700' : 'text-emerald-700'}`}>
                {newPasswordProblem || 'Looks good.'}
              </p>
            )}
          </>
        )}

        <button
          type="submit"
          className={`${btnPrimary} w-full`}
          disabled={
            loggingIn ||
            (mode === 'password' ? !password : !otpSent || otp.length !== 6) ||
            (mode === 'reset' && (!newPassword || !confirmPassword))
          }
        >
          {mode === 'reset'
            ? loggingIn
              ? 'Saving…'
              : 'Save Password & Log in'
            : loggingIn
              ? 'Logging in…'
              : mode === 'password'
                ? 'Log in'
                : 'Verify OTP & Log in'}
        </button>
      </form>

      <p className="mt-4 mb-0 text-center text-xs text-slate-500">
        Not a member yet?{' '}
        <Link to="/join/member" className="font-semibold text-brand-blue">
          Join now
        </Link>
      </p>
    </Layout>
  )
}
