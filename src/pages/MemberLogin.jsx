import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { api } from '../api'
import Icon, { inlineIconClass } from '../components/Icon'
import Layout from '../components/Layout'
import { btnPrimary, btnSecondary, errorBoxClass, infoBoxClass, inputClass, labelClass } from '../components/ui'
import { useAuth } from '../store/auth'

const RESEND_SECONDS = 30

export default function MemberLogin() {
  const navigate = useNavigate()
  const { memberToken, signInMember } = useAuth()

  // 'email' = code sent to the inbox, 'mobile' = code sent on WhatsApp
  const [method, setMethod] = useState('mobile')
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

  function resetOtp() {
    setOtpSent(false)
    setOtp('')
    setOtpMessage('')
    setResendIn(0)
  }

  function switchMethod(next) {
    if (next === method) return
    setMethod(next)
    setError('')
    resetOtp()
  }

  async function sendOtp() {
    setError('')
    if (byMobile ? !/^\d{10}$/.test(mobile.trim()) : !/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError(byMobile ? 'Please enter a valid 10-digit mobile number.' : 'Please enter a valid email address.')
      return
    }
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

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoggingIn(true)
    try {
      const data = await api('/auth/member/login', { method: 'POST', body: { ...identity, otp: otp.trim() } })
      signInMember(data.token)
      navigate('/dashboard')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoggingIn(false)
    }
  }

  return (
    <Layout>
      <h2 className="mt-0 mb-4 text-xl font-semibold text-slate-900">Member Login</h2>
      {/* Log in with mobile or email — switching starts the code over */}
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

      <div className={infoBoxClass}>
        <Icon name={byMobile ? 'smartphone' : 'mail'} className={inlineIconClass} />
        {byMobile
          ? "Enter the mobile number you joined with. We'll send you a one-time code on WhatsApp."
          : "Enter the email you joined with. We'll send you a one-time code."}
      </div>

      {error && <div className={errorBoxClass}>{error}</div>}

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
                autoComplete="tel-national"
                placeholder="10-digit mobile number"
                maxLength={10}
                required
                value={mobile}
                disabled={otpSent}
                onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
                className={`${inputClass.replace('mb-4 ', '')} min-w-0 flex-1`}
              />
            </div>
          ) : (
            <input
              type="email"
              placeholder="Email"
              required
              value={email}
              disabled={otpSent}
              onChange={(e) => setEmail(e.target.value)}
              // inputClass carries mb-4, which beats a trailing mb-0 and pushes the input above the button
              className={`${inputClass.replace('mb-4 ', '')} min-w-0 flex-1`}
            />
          )}
          {otpSent ? (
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

        <button type="submit" className={`${btnPrimary} w-full`} disabled={!otpSent || otp.length !== 6 || loggingIn}>
          {loggingIn ? 'Logging in…' : 'Verify OTP & Log in'}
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
