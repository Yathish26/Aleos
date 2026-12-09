import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api, formatTimeIST } from '../api'
import Icon, { categoryIconNames, inlineIconClass } from '../components/Icon'
import Layout from '../components/Layout'
import { INDIAN_BANK_GROUPS, INDIAN_BANKS } from '../indianBanks'
import { INDIAN_STATES, INDIAN_UNION_TERRITORIES } from '../indianStates'
import { checkPassword, PASSWORD_MIN } from '../passwordRules'
import { payWithRazorpay } from '../razorpay'
import {
  btnPrimary,
  btnSecondary,
  errorBoxClass,
  infoBoxClass,
  infoBoxSuccessClass,
  inputClass,
  labelClass,
} from '../components/ui'

const RESEND_SECONDS = 30

// The sign-up wizard, one screen per step
const STEPS = [
  { label: 'Category', title: 'Are you a merchant?', text: 'Choose the category that best describes your business.' },
  { label: 'Email', title: 'Verify your business email', text: 'We’ll send a 6-digit code to confirm it before you continue.' },
  { label: 'Business', title: 'Tell us about your business', text: 'Where your shop is and any licences you have.' },
  { label: 'Owner', title: 'Owner & contact details', text: 'Who runs the business and how we can reach you.' },
  { label: 'Bank', title: 'Bank account', text: 'Where your withdrawals are paid.' },
  { label: 'Wallet', title: 'Wallet top-up & submit', text: 'Load points to give your customers, then send your application.' },
]

const emptyForm = {
  businessName: '',
  ownerName: '',
  email: '',
  mobile: '',
  address: '',
  city: '',
  state: '',
  pincode: '',
  googleBusinessLink: '',
  // Reward % members earn on their bill; starts at the usual 10, the merchant can change it
  discountPercent: '10',
  tradeLicense: '',
  fssaiNumber: '',
  aadhaarNumber: '',
  panNumber: '',
  bankName: '',
  accountHolderName: '',
  ifsc: '',
  accountNumber: '',
}

// Fields that only take digits, or are always upper case
const digitsOnly = ['mobile', 'accountNumber', 'fssaiNumber', 'aadhaarNumber', 'pincode']
const upperCase = ['ifsc', 'panNumber']
// "Other" in the Bank Name drop-down: the merchant types the name instead
const OTHER_BANK = '__other__'
// inputClass greys out read-only fields, and browsers count a <select> as read-only — drop that for the drop-down
const selectClass = inputClass.replace(/read-only:\S+\s*/g, '')

// Must match GST_RATE on the server: ₹1 = 1 point, plus 18% GST (no convenience or onboarding fee).
// The recharge amounts themselves are set by the admin and come from /merchants/categories.
const GST_RATE = 0.18
const GST_PERCENT = `${GST_RATE * 100}%`
const toPaise = (n) => Math.round(n * 100) / 100
const rupees = (n) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

// Progress across the top: a bar on phones, numbered circles on bigger screens
function Stepper({ step }) {
  return (
    <div className="mb-6">
      <div className="sm:hidden">
        <div className="mb-2 flex items-center justify-between text-xs font-semibold">
          <span className="text-brand-blue">
            Step {step + 1} of {STEPS.length}
          </span>
          <span className="text-slate-500">{STEPS[step].label}</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full rounded-full bg-brand-navy transition-all duration-300"
            style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
          />
        </div>
      </div>

      <ol className="m-0 hidden list-none items-start p-0 sm:flex">
        {STEPS.map((s, i) => (
          <li key={s.label} className={`flex items-start ${i < STEPS.length - 1 ? 'flex-1' : ''}`}>
            <div className="flex w-16 flex-col items-center gap-1.5">
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold transition-colors ${
                  i < step
                    ? 'bg-brand-navy text-white'
                    : i === step
                      ? 'bg-white text-brand-navy ring-2 ring-brand-blue'
                      : 'bg-slate-100 text-slate-400'
                }`}
              >
                {i < step ? <Icon name="check" className="h-4 w-4" strokeWidth={3} /> : i + 1}
              </span>
              <span className={`text-xs font-semibold ${i <= step ? 'text-slate-800' : 'text-slate-400'}`}>{s.label}</span>
            </div>
            {i < STEPS.length - 1 && (
              <div className={`mt-4.5 h-0.5 flex-1 rounded ${i < step ? 'bg-brand-navy' : 'bg-slate-200'}`} />
            )}
          </li>
        ))}
      </ol>
    </div>
  )
}

// One line of the review summary on the last step
function ReviewRow({ label, value }) {
  return (
    <div className="flex justify-between gap-4 py-1">
      <span className="text-slate-500">{label}</span>
      <span className="min-w-0 truncate text-right font-semibold text-slate-900">{value || '—'}</span>
    </div>
  )
}

export default function JoinMerchant() {
  // /join/merchant?email=... (e.g. from the login page's "Continue sign-up") fills in the email
  const [searchParams] = useSearchParams()
  const [categories, setCategories] = useState([])
  // Categories that are asked for an (optional) FSSAI licence number — sent by the server
  const [fssaiCategories, setFssaiCategories] = useState([])
  const [loadError, setLoadError] = useState('')
  const [category, setCategory] = useState('')
  // 0 = category, 1 = email, 2 = business, 3 = owner & contact, 4 = bank, 5 = wallet & submit
  const [step, setStep] = useState(0)
  const [form, setForm] = useState(() => ({ ...emptyForm, email: (searchParams.get('email') || '').trim().toLowerCase() }))
  const [agreed, setAgreed] = useState(false)
  // Login password, asked on the last step. Kept out of `form` so it's never saved in the progress draft.
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(null)

  const [otp, setOtp] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [otpMessage, setOtpMessage] = useState('')
  const [resendIn, setResendIn] = useState(0)
  const [sending, setSending] = useState(false)
  // The code was checked by the server on step 2; the later steps still send it with their requests
  const [emailVerified, setEmailVerified] = useState(false)
  const [verifying, setVerifying] = useState(false)

  // Saved progress (draft) on the server, once the email is verified
  const [savingDraft, setSavingDraft] = useState(false)
  const [draftSavedAt, setDraftSavedAt] = useState(null)
  const [draftError, setDraftError] = useState('')
  // "Welcome back" note after a saved sign-up was restored
  const [resumed, setResumed] = useState('')

  // Picked "Other" in the Bank Name drop-down (a typed name that isn't in the list also counts)
  const [otherBank, setOtherBank] = useState(false)
  const bankChoice = otherBank || (form.bankName && !INDIAN_BANKS.includes(form.bankName)) ? OTHER_BANK : form.bankName

  const [payment, setPayment] = useState(null)
  const [paying, setPaying] = useState(false)
  const [paymentError, setPaymentError] = useState('')
  // Merchant picks one of the admin's recharge amounts to load at sign-up (lowest picked by default)
  const [rechargeOptions, setRechargeOptions] = useState([])
  const [rechargeValue, setRechargeValue] = useState(0)
  // How far the sign-up is: each step reached counts, paying makes it 90% (only Submit left).
  // Same formula as signupProgressPercent on the server (shown on the login page).
  const progressPercent = payment ? 90 : Math.round((step / STEPS.length) * 100)
  const rechargeValid = rechargeOptions.includes(rechargeValue)
  const rechargeGst = toPaise(rechargeValue * GST_RATE)
  const rechargeTotal = toPaise(rechargeValue + rechargeGst)
  // Restaurants and grocery shops may add an FSSAI licence number
  const asksFssai = fssaiCategories.includes(category)

  useEffect(() => {
    api('/merchants/categories')
      .then((data) => {
        setCategories(data.categories)
        setFssaiCategories(data.fssaiCategories || [])
        const options = data.signupRechargeOptions || []
        setRechargeOptions(options)
        setRechargeValue(options[0] || 0)
      })
      .catch((err) => setLoadError(err.message))
  }, [])

  // Countdown before "Resend OTP" is allowed again
  useEffect(() => {
    if (resendIn <= 0) return
    const timer = setTimeout(() => setResendIn((s) => s - 1), 1000)
    return () => clearTimeout(timer)
  }, [resendIn])

  function update(field) {
    return (e) => {
      let value = e.target.value
      if (digitsOnly.includes(field)) value = value.replace(/\D/g, '')
      if (upperCase.includes(field)) value = value.toUpperCase()
      if (field === 'discountPercent') value = value.replace(/[^\d.]/g, '')
      setForm((f) => ({ ...f, [field]: value }))
      // A payment belongs to the email it was made with
      if (field === 'email') {
        setPayment(null)
        setPaymentError('')
      }
    }
  }

  function goTo(next) {
    setError('')
    // The "Welcome back" note is only for the step they came back to — gone once they move on
    setResumed('')
    setStep(next)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function pickCategory(c) {
    setCategory(c)
    goTo(1)
  }

  // What's missing on a step before Continue is allowed; '' when it's fine
  function stepProblem(n) {
    if (n === 0 && !category) return 'Please choose your business category.'
    if (n === 1 && !emailVerified) return 'Please verify your email to continue.'
    if (n === 2) {
      if (!form.businessName.trim()) return 'Please enter your business / shop name.'
      if (!form.state) return 'Please choose your state.'
      if (!/^[1-9]\d{5}$/.test(form.pincode)) return 'Please enter a valid 6-digit pincode.'
      const discount = Number(form.discountPercent)
      if (!/^\d{1,3}(\.\d{1,2})?$/.test(form.discountPercent.trim()) || !(discount > 0) || discount > 100) {
        return 'Reward discount must be more than 0% and at most 100% (up to 2 decimals), e.g. 10.'
      }
      if (form.googleBusinessLink.trim() && !/^https?:\/\/\S+$/.test(form.googleBusinessLink.trim())) {
        return 'Google Business link must start with http:// or https:// — or leave it empty.'
      }
      if (asksFssai && form.fssaiNumber && !/^\d{14}$/.test(form.fssaiNumber)) {
        return 'FSSAI number must be 14 digits — or leave it empty.'
      }
    }
    if (n === 3) {
      if (!form.ownerName.trim()) return 'Please enter the owner’s name.'
      if (!/^\d{10}$/.test(form.mobile)) return 'Please enter a valid 10-digit mobile number.'
      if (form.aadhaarNumber && !/^[2-9]\d{11}$/.test(form.aadhaarNumber)) {
        return 'Aadhaar number must be 12 digits — or leave it empty.'
      }
      if (form.panNumber && !/^[A-Z]{5}\d{4}[A-Z]$/.test(form.panNumber.trim())) {
        return 'PAN must look like ABCDE1234F — or leave it empty.'
      }
    }
    if (n === 4) {
      if (!form.bankName.trim()) {
        return bankChoice === OTHER_BANK ? 'Please type your bank’s name.' : 'Please select your bank.'
      }
      if (!form.accountHolderName.trim()) return 'Please enter the account holder name.'
      if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(form.ifsc.trim())) return 'Please enter a valid 11-character IFSC code, e.g. SBIN0001234.'
      if (!/^\d{9,18}$/.test(form.accountNumber)) return 'Account number must be 9 to 18 digits.'
    }
    return ''
  }

  function handleContinue() {
    // The email step's one button sends the code, then checks it
    if (step === 1 && !emailVerified) {
      if (!otpSent) sendOtp()
      else verifyEmail()
      return
    }
    const problem = stepProblem(step)
    if (problem) {
      setError(problem)
      return
    }
    goTo(step + 1)
    saveDraft({ quiet: true, step: step + 1 }) // keep the progress on every step
  }

  // Saves everything typed so far, and the step, on the server. Needs the verified email. quiet = in the
  // background (after Continue / payment): a failure is shown only as a small note, never blocks the merchant.
  // verified: true when called right after verifying (the emailVerified state hasn't updated yet)
  async function saveDraft({ quiet = false, step: atStep = step, recharge = rechargeValue, verified = emailVerified } = {}) {
    if (!verified) {
      if (!quiet) setDraftError('Verify your email first — then your progress can be saved.')
      return
    }
    setSavingDraft(true)
    setDraftError('')
    try {
      await api('/merchants/signup-draft', {
        method: 'PUT',
        body: {
          email: form.email.trim(),
          otp: otp.trim(),
          category,
          step: atStep,
          rechargeAmount: recharge || undefined,
          form: Object.fromEntries(Object.entries(form).filter(([k]) => k !== 'email')),
        },
      })
      setDraftSavedAt(new Date())
    } catch (err) {
      if (isOtpError(err)) {
        if (!quiet) requireEmailAgain()
      } else setDraftError(quiet ? 'Your progress could not be saved just now.' : err.message)
    } finally {
      setSavingDraft(false)
    }
  }

  // After the email is verified: put back what was saved last time (form, step, payment), so the merchant
  // carries on where they left off. With nothing saved, starts a draft so the account shows as "not completed".
  function restoreSaved(data) {
    const { draft, payment: paid } = data
    if (paid) {
      setPayment(paid)
      setRechargeValue(paid.rechargeAmount)
    } else if (draft?.rechargeAmount && rechargeOptions.includes(draft.rechargeAmount)) {
      setRechargeValue(draft.rechargeAmount)
    }
    if (draft?.form) {
      setForm((f) => {
        const next = { ...f }
        for (const key of Object.keys(emptyForm)) {
          if (key !== 'email' && typeof draft.form[key] === 'string') next[key] = draft.form[key]
        }
        return next
      })
    }
    if (draft || paid) {
      const lastStep = paid ? STEPS.length - 1 : Math.min(Math.max(draft?.step || 2, 2), STEPS.length - 1)
      goTo(lastStep)
      setResumed(
        paid
          ? 'Welcome back! Your details and payment are saved — check them and press Submit Application.'
          : 'Welcome back! We filled in what you saved last time — carry on from here.',
      )
      setDraftSavedAt(null)
      return
    }
    goTo(2)
    saveDraft({ quiet: true, step: 2, verified: true })
  }

  // The server said the email code is no longer good (expired, or too many tries): back to the email step to get
  // a new one. The payment is kept — it still belongs to this email.
  function requireEmailAgain() {
    setOtpSent(false)
    setOtp('')
    setOtpMessage('')
    setResendIn(0)
    setEmailVerified(false)
    goTo(1)
    setError('Your email verification has expired. Please verify your email again to continue.')
  }

  const isOtpError = (err) => /OTP/.test(err.message || '')

  async function sendOtp() {
    setError('')
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      setError('Please enter a valid email address.')
      return
    }
    setSending(true)
    try {
      const data = await api('/auth/otp/send', {
        method: 'POST',
        body: { email: form.email.trim(), purpose: 'merchant-join' },
      })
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

  async function verifyEmail() {
    setError('')
    if (otp.length !== 6) {
      setError('Please enter the 6-digit code we emailed you.')
      return
    }
    setVerifying(true)
    try {
      const data = await api('/auth/otp/verify', {
        method: 'POST',
        body: { email: form.email.trim(), otp: otp.trim(), purpose: 'merchant-join' },
      })
      setEmailVerified(true)
      setOtpMessage('')
      restoreSaved(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setVerifying(false)
    }
  }

  function changeEmail() {
    setOtpSent(false)
    setOtp('')
    setOtpMessage('')
    setResendIn(0)
    setEmailVerified(false)
    // Saved progress belongs to the email too
    setDraftSavedAt(null)
    setDraftError('')
    setResumed('')
    // A payment belongs to the email it was made with
    setPayment(null)
    setPaymentError('')
  }

  // Razorpay Checkout: the server makes the order, the merchant pays in Razorpay's window, the server checks it.
  // (With PAYMENT_MODE unset the server records a test payment straight away and answers { payment }.)
  async function paySignupFee() {
    setPaymentError('')
    if (!emailVerified) {
      setPaymentError('Please verify your email first (step 2).')
      return
    }
    if (!rechargeValid) {
      setPaymentError('Please choose a recharge amount.')
      return
    }
    setPaying(true)
    try {
      const email = form.email.trim()
      let data = await api('/merchants/signup-payment', {
        method: 'POST',
        body: {
          email,
          otp: otp.trim(),
          rechargeAmount: rechargeValue,
          mobile: form.mobile,
          // For the invoice's Bill To
          businessName: form.businessName,
          address: form.address,
          city: form.city,
          state: form.state,
          pincode: form.pincode,
        },
      })
      if (data.checkout) {
        const paid = await payWithRazorpay(data.checkout)
        data = await api('/merchants/signup-payment/verify', { method: 'POST', body: { email, ...paid } })
      }
      setPayment({ ...data.payment, invoice: data.invoice })
      // If this email had already paid earlier, the server returns that payment — show what was actually paid
      setRechargeValue(data.payment.rechargeAmount)
      saveDraft({ quiet: true, recharge: data.payment.rechargeAmount })
    } catch (err) {
      if (isOtpError(err)) requireEmailAgain()
      else setPaymentError(err.message)
    } finally {
      setPaying(false)
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    // Re-check every step in case something was changed after moving on
    for (const n of [0, 1, 2, 3, 4]) {
      const problem = stepProblem(n)
      if (problem) {
        setStep(n)
        setError(problem)
        return
      }
    }
    if (!payment) {
      setError('Please complete the wallet top-up payment first.')
      return
    }
    const passwordProblem = checkPassword(password, confirmPassword)
    if (passwordProblem) {
      setError(passwordProblem)
      return
    }
    if (!agreed) {
      setError('Please agree to the Merchant Terms & Conditions.')
      return
    }
    setSubmitting(true)
    try {
      const body = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()]))
      if (!asksFssai) delete body.fssaiNumber // only food businesses send it
      const data = await api('/merchants/register', {
        method: 'POST',
        body: { ...body, category, password, otp: otp.trim(), signupPaymentId: payment._id },
      })
      setSubmitted(data.merchant)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      if (isOtpError(err)) requireEmailAgain()
      else setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  // ---------- After submitting ----------
  if (submitted) {
    return (
      <Layout>
        <div className="mx-auto flex max-w-lg flex-col items-center py-10 text-center sm:py-16">
          <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <Icon name="checkCircle" className="h-10 w-10" />
          </div>
          <h1 className="m-0 text-3xl font-extrabold tracking-tight text-slate-900">Application received!</h1>
          <p className="mt-4 mb-8 text-base leading-relaxed text-slate-500">
            Thanks, {submitted.ownerName}. <strong className="text-slate-700">{submitted.businessName}</strong> (
            {submitted.category}) is now waiting for approval. We'll contact you at{' '}
            <strong className="text-slate-700">{submitted.email}</strong> once it's reviewed.
          </p>
          {submitted.merchantId && (
            <div className="-mt-4 mb-8 rounded-xl border border-slate-200 bg-slate-50 px-5 py-3">
              <div className="text-xs font-bold uppercase text-slate-500">Your Merchant ID</div>
              <div className="font-mono text-xl font-bold tracking-wider text-slate-900">{submitted.merchantId}</div>
            </div>
          )}
          <Link to="/" className={`${btnPrimary} px-6 py-3`}>
            Back to Home
          </Link>
        </div>
      </Layout>
    )
  }

  const current = STEPS[step]
  const isLast = step === STEPS.length - 1

  return (
    <Layout>
      <div className="mx-auto max-w-2xl">
        <div className="mb-5 text-center sm:mb-7">
          <div className="mb-2 text-xs font-bold tracking-widest text-brand-blue uppercase">Join as Merchant</div>
          <h1 className="m-0 text-2xl leading-tight font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            {current.title}
          </h1>
          <p className="mt-2 mb-0 text-sm text-slate-500 sm:text-base">{current.text}</p>
        </div>

        <Stepper step={step} />

        <form
          onSubmit={(e) => {
            if (isLast) return handleSubmit(e)
            e.preventDefault() // Enter / Continue on earlier steps just moves to the next one
            handleContinue()
          }}
          className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-8"
        >
          {/* The chosen category stays visible on every later step */}
          {step > 0 && (
            <div className="mb-5 flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3.5 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-brand-navy shadow-sm">
                  <Icon name={categoryIconNames[category] || 'tag'} className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-slate-400 uppercase">Category</div>
                  <div className="truncate font-bold text-slate-900">{category}</div>
                </div>
              </div>
              <button type="button" className="shrink-0 text-sm font-semibold text-brand-blue hover:underline" onClick={() => goTo(0)}>
                Change
              </button>
            </div>
          )}

          {resumed && step > 1 && (
            <div className={infoBoxSuccessClass}>
              <Icon name="checkCircle" className={inlineIconClass} />
              {resumed}
            </div>
          )}

          {error && <div className={errorBoxClass}>{error}</div>}

          {/* ---------- Step 2: email (verified before the rest of the form) ---------- */}
          {step === 1 && (
            <>
              <label className={labelClass}>Business Email *</label>
              <div className="flex items-stretch gap-2">
                <input
                  type="email"
                  placeholder="Email"
                  autoComplete="email"
                  value={form.email}
                  disabled={otpSent}
                  onChange={update('email')}
                  // inputClass carries mb-4, which beats a trailing mb-0 and pushes the input above the button
                  className={`${inputClass.replace('mb-4 ', '')} min-w-0 flex-1`}
                  autoFocus={!otpSent}
                />
                {otpSent && (
                  <button type="button" className={`${btnSecondary} whitespace-nowrap`} onClick={changeEmail}>
                    Change
                  </button>
                )}
              </div>
              <div className="mt-1.5 mb-4 min-h-4 text-xs font-semibold text-brand-blue">{otpMessage}</div>

              {emailVerified ? (
                <div className={infoBoxSuccessClass}>
                  <Icon name="checkCircle" className={inlineIconClass} />
                  Email verified.
                </div>
              ) : (
                otpSent && (
                  <>
                    <label className={labelClass}>Enter 6-Digit OTP *</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      placeholder="6-digit code"
                      maxLength={6}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                      className={`${inputClass} mb-1.5 tracking-[0.3em]`}
                      autoFocus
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
                )
              )}
            </>
          )}

          {/* ---------- Step 1: category ---------- */}
          {step === 0 && (
            <>
              {loadError && <div className={errorBoxClass}>{loadError}</div>}
              {!loadError && categories.length === 0 && (
                <p className="text-center text-sm text-slate-500">Loading categories…</p>
              )}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {categories.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => pickCategory(c)}
                    className={`group flex flex-col items-center gap-2.5 rounded-2xl border px-2 py-5 text-center transition-colors hover:border-brand-blue/30 hover:bg-brand-light focus-visible:bg-brand-light focus-visible:outline-none ${
                      c === category ? 'border-brand-blue bg-brand-light' : 'border-slate-200'
                    }`}
                  >
                    <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-light text-brand-navy transition-transform group-hover:scale-110 group-hover:bg-white">
                      <Icon name={categoryIconNames[c] || 'tag'} className="h-6 w-6" />
                    </span>
                    <span className="text-[13px] font-semibold text-slate-700 group-hover:text-brand-navy">{c}</span>
                  </button>
                ))}
              </div>
              <p className="mt-6 mb-0 text-center text-[13px] text-slate-500">
                Just want to earn rewards?{' '}
                <Link to="/join/member" className="font-semibold text-brand-blue">
                  Join as Member
                </Link>
              </p>
            </>
          )}

          {/* ---------- Step 3: business ---------- */}
          {step === 2 && (
            <>
              <label className={labelClass}>Business / Shop Name *</label>
              <input
                type="text"
                placeholder="Artisan Cafe & Bakery"
                value={form.businessName}
                onChange={update('businessName')}
                className={inputClass}
                autoFocus
              />

              <label className={labelClass}>Address Line</label>
              <input
                type="text"
                placeholder="Shop no. 12, MG Road"
                autoComplete="street-address"
                value={form.address}
                onChange={update('address')}
                className={inputClass}
              />

              <label className={labelClass}>City</label>
              <input type="text" placeholder="Bengaluru" value={form.city} onChange={update('city')} className={inputClass} />

              <div className="grid grid-cols-1 gap-x-3 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>State *</label>
                  <select
                    value={form.state}
                    onChange={update('state')}
                    autoComplete="address-level1"
                    className={selectClass}
                  >
                    <option value="">Select state</option>
                    <optgroup label="States">
                      {INDIAN_STATES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Union Territories">
                      {INDIAN_UNION_TERRITORIES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Pincode *</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="postal-code"
                    placeholder="560001"
                    maxLength={6}
                    value={form.pincode}
                    onChange={update('pincode')}
                    className={inputClass}
                  />
                </div>
              </div>

              <label className={labelClass}>Reward Discount % *</label>
              <div className="relative">
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="10"
                  maxLength={6}
                  value={form.discountPercent}
                  onChange={update('discountPercent')}
                  className={`${inputClass} pr-9`}
                />
                <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-sm font-semibold text-slate-500">
                  %
                </span>
              </div>
              <p className="-mt-2 mb-4 text-[12px] text-slate-500">
                Customers earn this % of their bill as reward points
                {Number(form.discountPercent) > 0 && Number(form.discountPercent) <= 100
                  ? ` — e.g. a ₹500 bill earns ${Math.floor((500 * Number(form.discountPercent)) / 100)} points`
                  : ''}
                . You can change it later from your dashboard.
              </p>

              <label className={labelClass}>Google Business Link (optional)</label>
              <input
                type="url"
                inputMode="url"
                placeholder="https://maps.app.goo.gl/..."
                value={form.googleBusinessLink}
                onChange={update('googleBusinessLink')}
                className={inputClass}
              />

              <div className={`grid gap-x-4 ${asksFssai ? 'sm:grid-cols-2' : ''}`}>
                <div>
                  <label className={labelClass}>Trade License Number (optional)</label>
                  <input
                    type="text"
                    placeholder="TL/2024/123456"
                    value={form.tradeLicense}
                    onChange={update('tradeLicense')}
                    className={inputClass}
                  />
                </div>
                {asksFssai && (
                  <div>
                    <label className={labelClass}>FSSAI Licence Number (optional)</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="14-digit FSSAI number"
                      maxLength={14}
                      value={form.fssaiNumber}
                      onChange={update('fssaiNumber')}
                      className={inputClass}
                    />
                  </div>
                )}
              </div>
            </>
          )}

          {/* ---------- Step 4: owner & contact ---------- */}
          {step === 3 && (
            <>
              <label className={labelClass}>Owner Name *</label>
              <input
                type="text"
                placeholder="John Doe"
                autoComplete="name"
                value={form.ownerName}
                onChange={update('ownerName')}
                className={inputClass}
                autoFocus
              />

              {/* Verified on step 1 — change it there */}
              <label className={labelClass}>Business Email</label>
              <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm">
                <span className="min-w-0 truncate font-semibold text-slate-900">{form.email}</span>
                <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-emerald-600">
                  <Icon name="checkCircle" className="h-4 w-4" />
                  Verified
                </span>
              </div>

              <label className={labelClass}>Mobile Number *</label>
              <input
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="9876543210"
                maxLength={10}
                value={form.mobile}
                onChange={update('mobile')}
                className={inputClass}
              />

              <div className="grid gap-x-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>Aadhaar Number (optional)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="12-digit Aadhaar"
                    maxLength={12}
                    autoComplete="off"
                    value={form.aadhaarNumber}
                    onChange={update('aadhaarNumber')}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>PAN Card Number (optional)</label>
                  <input
                    type="text"
                    placeholder="ABCDE1234F"
                    maxLength={10}
                    autoComplete="off"
                    value={form.panNumber}
                    onChange={update('panNumber')}
                    className={`${inputClass} uppercase`}
                  />
                </div>
              </div>
            </>
          )}

          {/* ---------- Step 5: bank ---------- */}
          {step === 4 && (
            <>
              <label className={labelClass}>Bank Name *</label>
              <select
                value={bankChoice}
                onChange={(e) => {
                  const value = e.target.value
                  setOtherBank(value === OTHER_BANK)
                  setForm((f) => ({ ...f, bankName: value === OTHER_BANK ? '' : value }))
                }}
                className={`${selectClass} cursor-pointer`}
                autoFocus
              >
                <option value="" disabled>
                  Select your bank
                </option>
                {INDIAN_BANK_GROUPS.map((group) => (
                  <optgroup key={group.label} label={group.label}>
                    {group.banks.map((bank) => (
                      <option key={bank} value={bank}>
                        {bank}
                      </option>
                    ))}
                  </optgroup>
                ))}
                <option value={OTHER_BANK}>Other (regional rural / co-operative bank)</option>
              </select>
              {bankChoice === OTHER_BANK && (
                <input
                  type="text"
                  placeholder="Type your bank’s name"
                  value={form.bankName}
                  onChange={update('bankName')}
                  className={inputClass}
                  autoFocus
                />
              )}

              <label className={labelClass}>Account Holder Name *</label>
              <input
                type="text"
                placeholder="As printed on your passbook / cheque"
                value={form.accountHolderName}
                onChange={update('accountHolderName')}
                className={inputClass}
              />

              <div className="grid gap-x-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>IFSC Code *</label>
                  <input
                    type="text"
                    placeholder="SBIN0001234"
                    maxLength={11}
                    value={form.ifsc}
                    onChange={update('ifsc')}
                    className={`${inputClass} uppercase`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Account Number *</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="123456789012"
                    maxLength={18}
                    autoComplete="off"
                    value={form.accountNumber}
                    onChange={update('accountNumber')}
                    className={inputClass}
                  />
                </div>
              </div>

              <p className="mt-0 mb-0 text-xs text-slate-500">
                Please double-check these details — your withdrawals are paid to this account.
              </p>
            </>
          )}

          {/* ---------- Step 6: wallet & submit ---------- */}
          {step === 5 && (
            <>
              <label className={labelClass}>Choose Wallet Recharge *</label>
              <div role="radiogroup" className="mb-4 grid grid-cols-3 gap-2 sm:gap-3">
                {rechargeOptions.map((value) => {
                  const selected = rechargeValue === value
                  return (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={!!payment}
                      onClick={() => setRechargeValue(value)}
                      className={`rounded-xl border-2 px-2 py-3 text-center transition-colors disabled:cursor-not-allowed disabled:opacity-60 sm:py-4 ${
                        selected
                          ? 'border-brand-blue bg-brand-light text-brand-navy'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-brand-blue/30'
                      }`}
                    >
                      <span className="block text-base font-extrabold sm:text-lg">{rupees(value)}</span>
                      <span className="block text-[11px] font-semibold text-slate-500 sm:text-xs">
                        {value.toLocaleString('en-IN')} pts
                      </span>
                    </button>
                  )
                })}
              </div>

              <div className="mb-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-[13px] text-slate-600">
                <div className="flex justify-between gap-3 py-0.5">
                  <span>Wallet recharge ({rechargeValue.toLocaleString('en-IN')} points)</span>
                  <span className="font-semibold whitespace-nowrap text-slate-900">{rupees(rechargeValue)}</span>
                </div>
                <div className="flex justify-between gap-3 py-0.5">
                  <span>GST ({GST_PERCENT})</span>
                  <span className="font-semibold whitespace-nowrap text-slate-900">{rupees(rechargeGst)}</span>
                </div>
                <div className="mt-1.5 flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900">
                  <span>Total to pay</span>
                  <span>{rupees(rechargeTotal)}</span>
                </div>
                <p className="mt-2 mb-0 text-xs text-slate-500">
                  ₹1 = 1 point in your wallet to give to members. You can recharge more any time from your dashboard.
                </p>
              </div>

              {paymentError && <div className={errorBoxClass}>{paymentError}</div>}
              {payment ? (
                <div className={infoBoxSuccessClass}>
                  <Icon name="checkCircle" className={inlineIconClass} />
                  {rupees(payment.amount)} paid · {payment.points.toLocaleString('en-IN')} points will be added to your
                  wallet. Ref: {payment.reference}.{' '}
                  {payment.invoice?.status === 'emailed'
                    ? `Invoice emailed to ${payment.email}.`
                    : payment.invoice?.status === 'failed'
                      ? 'We could not email your invoice. Please contact ALEOS support for a copy.'
                      : `Your invoice is being emailed to ${payment.email}.`}
                </div>
              ) : (
                <button
                  type="button"
                  className={`${btnSecondary} mb-5 w-full py-3`}
                  disabled={paying || !rechargeValid}
                  onClick={paySignupFee}
                >
                  {paying ? (
                    'Waiting for payment…'
                  ) : (
                    <>
                      <Icon name="creditCard" className="mr-2 h-4 w-4" />
                      Pay {rupees(rechargeTotal)}
                    </>
                  )}
                </button>
              )}

              <div className="mb-5 rounded-xl border border-slate-200 p-4 text-[13px]">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-semibold text-slate-700">Review your application</span>
                  <button type="button" className="text-xs font-semibold text-brand-blue hover:underline" onClick={() => goTo(2)}>
                    Edit
                  </button>
                </div>
                <ReviewRow label="Business" value={form.businessName} />
                <ReviewRow label="City" value={form.city} />
                <ReviewRow label="State" value={form.state} />
                <ReviewRow label="Pincode" value={form.pincode} />
                <ReviewRow label="Reward discount" value={form.discountPercent && `${form.discountPercent}%`} />
                <ReviewRow label="Owner" value={form.ownerName} />
                <ReviewRow label="Email" value={form.email} />
                <ReviewRow label="Mobile" value={form.mobile && `+91 ${form.mobile}`} />
                <ReviewRow
                  label="Bank"
                  value={form.accountNumber && `${form.bankName} ··${form.accountNumber.slice(-4)}`}
                />
              </div>

              <div className="mb-5 rounded-xl border border-slate-200 p-4">
                <div className="mb-1 flex items-center gap-2 font-semibold text-slate-800">
                  <Icon name="key" className="h-4 w-4" />
                  Create your login password *
                </div>
                <p className="mt-0 mb-3 text-xs text-slate-500">
                  You'll log in with {form.email.trim() || 'your email'} and this password once you're approved. At
                  least {PASSWORD_MIN} characters, with a letter and a number.
                </p>
                <label className={labelClass}>Password</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Create a password"
                    maxLength={72}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={`${inputClass} pr-16`}
                  />
                  <button
                    type="button"
                    className="absolute top-2.5 right-3 text-xs font-semibold text-brand-blue"
                    onClick={() => setShowPassword((s) => !s)}
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
                <label className={labelClass}>Confirm Password</label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Type it again"
                  maxLength={72}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className={`${inputClass} mb-1`}
                />
                {password && (
                  <p
                    className={`mt-1 mb-0 text-xs ${
                      checkPassword(password, confirmPassword) ? 'text-amber-700' : 'text-emerald-700'
                    }`}
                  >
                    {checkPassword(password, confirmPassword) || 'Looks good.'}
                  </p>
                )}
              </div>

              <div className={infoBoxClass}>
                <Icon name="clipboard" className={inlineIconClass} />
                You'll hear from us by email once your application is reviewed.
              </div>

              <label className="mb-1 flex items-start gap-2.5 text-[13px] leading-relaxed text-slate-600">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-brand-blue"
                />
                <span>
                  I agree to the{' '}
                  <Link to="/terms/merchant" target="_blank" className="font-semibold text-brand-blue">
                    Merchant Terms &amp; Conditions
                  </Link>
                  .
                </span>
              </label>
            </>
          )}

          {/* Back / Continue — sticks to the bottom of the screen on phones. The category step has none: picking one moves on. */}
          {step > 0 && (
            <div className="sticky bottom-0 -mx-4 mt-6 flex gap-3 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:pt-2 sm:pb-0">
              <button type="button" className={`${btnSecondary} px-5 py-3`} onClick={() => goTo(step - 1)}>
                ← Back
              </button>
              {step === 1 && !emailVerified ? (
                <button type="submit" className={`${btnPrimary} flex-1 py-3`} disabled={sending || verifying}>
                  {!otpSent
                    ? sending
                      ? 'Sending…'
                      : 'Send OTP'
                    : verifying
                      ? 'Verifying…'
                      : 'Verify & Continue →'}
                </button>
              ) : isLast ? (
                <button
                  type="submit"
                  className={`${btnPrimary} flex-1 py-3`}
                  disabled={!payment || !agreed || !password || !confirmPassword || submitting}
                >
                  {submitting ? 'Submitting…' : 'Submit Application'}
                </button>
              ) : (
                <button type="submit" className={`${btnPrimary} flex-1 py-3`}>
                  Continue →
                </button>
              )}
            </div>
          )}
          {emailVerified && step > 1 && (
            <div className="mt-3">
              <div className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-600">
                <span>Sign-up progress</span>
                <span>{progressPercent}% complete</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-slate-200">
                <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${progressPercent}%` }} />
              </div>
              <p className={`mt-1.5 mb-0 text-xs ${draftError ? 'text-red-600' : 'text-slate-500'}`}>
                {draftError ||
                  (savingDraft
                    ? 'Saving your progress…'
                    : draftSavedAt
                      ? `Progress saved at ${formatTimeIST(draftSavedAt)}. To carry on later, come back to Join as Merchant and verify ${form.email.trim()} again.`
                      : 'Your progress is saved each time you press Continue.')}
              </p>
            </div>
          )}
        </form>
      </div>
    </Layout>
  )
}
