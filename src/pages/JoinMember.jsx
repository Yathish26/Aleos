import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import Icon, { inlineIconClass } from '../components/Icon'
import SplitPage from '../components/SplitPage'
import {
  btnPrimary,
  btnSecondary,
  errorBoxClass,
  infoBoxClass,
  infoBoxSuccessClass,
  inputClass,
  labelClass,
} from '../components/ui'
import { useAuth } from '../store/auth'

const RESEND_SECONDS = 30
// Used when the member has no referral code: the ALEOS master merchant's ID
const DEFAULT_REFERRAL_CODE = 'ALEOS'

const memberPoints = [
  { icon: 'bag', title: 'Earn on every purchase', text: 'Points are credited automatically at partner stores.' },
  { icon: 'chart', title: 'One place for all points', text: 'See every purchase and point in your dashboard.' },
  { icon: 'users', title: 'Invite friends', text: 'Get your own referral code to share once you join.' },
]

export default function JoinMember() {
  const navigate = useNavigate()
  const { signInMember } = useAuth()
  const [searchParams] = useSearchParams()
  const refCode = searchParams.get('ref')?.toUpperCase() || ''

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [mobile, setMobile] = useState('')
  const [address, setAddress] = useState('')
  const [pincode, setPincode] = useState('')
  const [referralCode, setReferralCode] = useState(refCode)
  const [otp, setOtp] = useState('')
  const [agreed, setAgreed] = useState(false)

  const [otpSent, setOtpSent] = useState(false)
  const [otpMessage, setOtpMessage] = useState('')
  const [resendIn, setResendIn] = useState(0)
  const [sending, setSending] = useState(false)
  const [joining, setJoining] = useState(false)
  const [error, setError] = useState('')
  // Email is optional: only an email that's typed in is verified and sent
  const hasEmail = email.trim() !== ''

  // The mobile number is verified too, with a code sent on WhatsApp
  const [mobileOtp, setMobileOtp] = useState('')
  const [mobileOtpSent, setMobileOtpSent] = useState(false)
  const [mobileOtpMessage, setMobileOtpMessage] = useState('')
  const [mobileResendIn, setMobileResendIn] = useState(0)
  const [mobileSending, setMobileSending] = useState(false)

  // Countdown before "Resend OTP" is allowed again
  useEffect(() => {
    if (resendIn <= 0) return
    const timer = setTimeout(() => setResendIn((s) => s - 1), 1000)
    return () => clearTimeout(timer)
  }, [resendIn])

  useEffect(() => {
    if (mobileResendIn <= 0) return
    const timer = setTimeout(() => setMobileResendIn((s) => s - 1), 1000)
    return () => clearTimeout(timer)
  }, [mobileResendIn])

  async function sendMobileOtp() {
    setError('')
    if (!/^\d{10}$/.test(mobile)) {
      setError('Please enter a valid 10-digit mobile number.')
      return
    }
    setMobileSending(true)
    try {
      const data = await api('/auth/otp/send', { method: 'POST', body: { mobile, purpose: 'join' } })
      setMobileOtpSent(true)
      setMobileOtp('')
      setMobileResendIn(RESEND_SECONDS)
      // In development without a WhatsApp key the server returns the code so it can be tested
      setMobileOtpMessage(data.otp ? `${data.message}. Dev code: ${data.otp}` : `${data.message}. Check your WhatsApp.`)
    } catch (err) {
      setError(err.message)
    } finally {
      setMobileSending(false)
    }
  }

  function changeMobile() {
    setMobileOtpSent(false)
    setMobileOtp('')
    setMobileOtpMessage('')
    setMobileResendIn(0)
  }

  async function sendOtp() {
    setError('')
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Please enter a valid email address.')
      return
    }
    setSending(true)
    try {
      const data = await api('/auth/otp/send', { method: 'POST', body: { email: email.trim(), purpose: 'join' } })
      setOtpSent(true)
      setOtp('')
      setResendIn(RESEND_SECONDS)
      // In development without an email provider the server returns the code so it can be tested
      setOtpMessage(data.otp ? `${data.message}. Dev code: ${data.otp}` : `${data.message}. Check your inbox.`)
    } catch (err) {
      setError(err.message)
    } finally {
      setSending(false)
    }
  }

  function changeEmail() {
    setOtpSent(false)
    setOtp('')
    setOtpMessage('')
    setResendIn(0)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    // Email is optional — but one that's typed in must be verified
    if (hasEmail && !otpSent) {
      setError('Please verify your email — click "Send OTP" next to it, or leave the email empty.')
      return
    }
    if (hasEmail && otp.length !== 6) {
      setError('Please enter the 6-digit code we emailed you.')
      return
    }
    if (!/^\d{10}$/.test(mobile)) {
      setError('Please enter a valid 10-digit mobile number.')
      return
    }
    if (!mobileOtpSent) {
      setError('Please verify your mobile number — click "Send OTP" next to it.')
      return
    }
    if (mobileOtp.length !== 6) {
      setError('Please enter the 6-digit code we sent you on WhatsApp.')
      return
    }
    if (!/^\d{6}$/.test(pincode)) {
      setError('Please enter a valid 6-digit pincode.')
      return
    }
    setJoining(true)
    try {
      const data = await api('/auth/member/join', {
        method: 'POST',
        body: {
          name: name.trim(),
          ...(hasEmail && { email: email.trim(), otp: otp.trim() }),
          mobile,
          address: address.trim(),
          pincode,
          referralCode: referralCode.trim() || DEFAULT_REFERRAL_CODE,
          mobileOtp: mobileOtp.trim(),
        },
      })
      signInMember(data.token)
      navigate('/dashboard')
    } catch (err) {
      setError(err.message)
    } finally {
      setJoining(false)
    }
  }

  return (
    <SplitPage
      eyebrow="Join as Member"
      title="Start Collecting Promotional Points"
      description="Create your free account in a minute. You'll need your mobile number, and a referral code if you have one."
      points={memberPoints}
    >
      {refCode ? (
        <div className={infoBoxSuccessClass}>
          <Icon name="sparkles" className={inlineIconClass} />
          <strong>You were invited!</strong> Complete registration below to claim network member benefits.
        </div>
      ) : (
        <div className={infoBoxClass}>
          <Icon name="smartphone" className={inlineIconClass} />
          We'll send a 6-digit code on WhatsApp to confirm your mobile number. Adding an email is optional.
        </div>
      )}

      {error && <div className={errorBoxClass}>{error}</div>}

      <form onSubmit={handleSubmit}>
        <label className={labelClass}>Full Name *</label>
        <input
          type="text"
          placeholder="John Doe"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={inputClass}
        />

        {/* <label className={labelClass}>Email ID (optional)</label>
        <div className="flex items-stretch gap-2">
          <input
            type="email"
            placeholder="Email"
            value={email}
            disabled={otpSent}
            onChange={(e) => setEmail(e.target.value)}
            className={`${inputClass} mb-0`}
          />
          {otpSent ? (
            <button type="button" className={`${btnSecondary} whitespace-nowrap`} onClick={changeEmail}>
              Change
            </button>
          ) : (
            <button
              type="button"
              className={`${btnPrimary} whitespace-nowrap`}
              disabled={sending || !hasEmail}
              onClick={sendOtp}
            >
              {sending ? 'Sending…' : 'Send OTP'}
            </button>
          )}
        </div>
        <div className="mt-1.5 mb-4 min-h-4 text-xs font-semibold text-brand-blue">{otpMessage}</div>

        {otpSent && (
          <>
            <label className={labelClass}>Enter 6-Digit OTP *</label>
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
        )} */}

        <label className={labelClass}>Mobile Number (WhatsApp) *</label>
        <div className="flex items-stretch gap-2">
          <input
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            placeholder="9876543210"
            maxLength={10}
            required
            value={mobile}
            disabled={mobileOtpSent}
            onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
            className={`${inputClass} mb-0`}
          />
          {mobileOtpSent ? (
            <button type="button" className={`${btnSecondary} whitespace-nowrap`} onClick={changeMobile}>
              Change
            </button>
          ) : (
            <button
              type="button"
              className={`${btnPrimary} whitespace-nowrap`}
              disabled={mobileSending}
              onClick={sendMobileOtp}
            >
              {mobileSending ? 'Sending…' : 'Send OTP'}
            </button>
          )}
        </div>
        <div className="mt-1.5 mb-4 min-h-4 text-xs font-semibold text-brand-blue">
          {mobileOtpMessage || (!mobileOtpSent && 'We’ll send a 6-digit code on WhatsApp to verify it.')}
        </div>

        {mobileOtpSent && (
          <>
            <label className={labelClass}>Enter 6-Digit WhatsApp OTP *</label>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="6-digit code"
              maxLength={6}
              required
              value={mobileOtp}
              onChange={(e) => setMobileOtp(e.target.value.replace(/\D/g, ''))}
              className={`${inputClass} mb-1.5`}
            />
            <div className="mb-4 text-xs text-slate-500">
              Didn't get it?{' '}
              <button
                type="button"
                className="font-semibold text-brand-blue disabled:text-slate-400"
                disabled={mobileResendIn > 0 || mobileSending}
                onClick={sendMobileOtp}
              >
                {mobileResendIn > 0 ? `Resend in ${mobileResendIn}s` : 'Resend OTP'}
              </button>
            </div>
          </>
        )}

        <label className={labelClass}>Address *</label>
        <input
          type="text"
          placeholder="House no., street, area, city"
          autoComplete="street-address"
          required
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          className={inputClass}
        />

        <label className={labelClass}>Pincode *</label>
        <input
          type="text"
          inputMode="numeric"
          autoComplete="postal-code"
          placeholder="560001"
          maxLength={6}
          required
          value={pincode}
          onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
          className={inputClass}
        />

        <label className={labelClass}>Referral Code (optional)</label>
        <input
          type="text"
          placeholder="From a member (ALE…) or a shop (ALM…)"
          value={referralCode}
          readOnly={!!refCode}
          onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
          className={`${inputClass} mb-1.5 uppercase`}
        />

        <label className="mb-4 flex items-start gap-2.5 text-[13px] leading-relaxed text-slate-600">
          <input
            type="checkbox"
            required
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-brand-blue"
          />
          <span>
            I agree to the{' '}
            <Link to="/terms/member" target="_blank" className="font-semibold text-brand-blue">
              Member Terms &amp; Conditions
            </Link>
            .
          </span>
        </label>

        <button
          type="submit"
          className={`${btnPrimary} mt-2 w-full py-3`}
          disabled={
            (hasEmail && (!otpSent || otp.length !== 6)) || !mobileOtpSent || mobileOtp.length !== 6 || !agreed || joining
          }
        >
          {joining ? 'Joining…' : 'Verify OTP & Join'}
        </button>
      </form>

      <div className="mt-6 space-y-1.5 border-t border-slate-200 pt-5 text-center text-[13px] text-slate-500">
        <p className="m-0">
          Already a member?{' '}
          <Link to="/login" className="font-semibold text-brand-blue">
            Log in
          </Link>
        </p>
        <p className="m-0">
          Own a business?{' '}
          <Link to="/join/merchant" className="font-semibold text-brand-blue">
            Join as Merchant
          </Link>
        </p>
      </div>
    </SplitPage>
  )
}
