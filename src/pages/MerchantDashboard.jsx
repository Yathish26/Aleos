import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { api } from '../api'
import Icon, { inlineIconClass } from '../components/Icon'
import Layout from '../components/Layout'
import MerchantHistory from '../components/MerchantHistory'
import PanelTitle from '../components/PanelTitle'
import ShareButtons from '../components/ShareButtons'
import {
  badgePointsClass,
  btnPrimary,
  btnSecondary,
  errorBoxClass,
  infoBoxSuccessClass,
  inputClass,
  labelClass,
} from '../components/ui'
import { INDIAN_BANK_GROUPS, INDIAN_BANKS } from '../indianBanks'
import { formatAddress } from '../indianStates'
import { checkPassword, PASSWORD_MIN } from '../passwordRules'
import { payWithRazorpay } from '../razorpay'
import { useAuth } from '../store/auth'

// Same numbers the server uses — only for the previews, the server does the real calculation.
// Members get the merchant's discount % of the bill as points; the merchant's wallet holds points
// (₹1 recharged = 1 point, plus 18% GST).
const MIN_RECHARGE = 1000
const GST_RATE = 0.18
const GST_PERCENT = `${GST_RATE * 100}%`
// What happened to the invoice email for a payment, as the server reported it
function invoiceMessage(payment) {
  const status = payment.invoice?.status
  if (status === 'emailed') return `Invoice emailed to ${payment.email}.`
  if (status === 'failed') return 'We could not email your invoice. Please contact ALEOS support for a copy.'
  return `Your invoice is being emailed to ${payment.email}.`
}

// Points taken from the wallet each time the merchant changes their discount %
const DISCOUNT_CHANGE_FEE = 100
const rupees = (n) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

const panelClass = 'mb-5 rounded-2xl border border-brand-blue/20 bg-brand-light/50 p-4 sm:p-5'

const pts = (n) => `${n.toLocaleString('en-IN')} pts`

// Bank account for reimbursement claims (not asked at sign-up). "Other" in the Bank Name drop-down = type the name.
const OTHER_BANK = '__other__'
const emptyBank = { bankName: '', accountHolderName: '', ifsc: '', accountNumber: '' }
// inputClass greys out read-only fields, and browsers count a <select> as read-only — drop that for the drop-down
const selectClass = inputClass.replace(/read-only:\S+\s*/g, '')
// What's wrong with the bank form, or '' when it's fine (the server checks the same)
function bankProblem(b, otherBank) {
  if (!b.bankName.trim()) return otherBank ? 'Please type your bank’s name.' : 'Please select your bank.'
  if (!b.accountHolderName.trim()) return 'Please enter the account holder name.'
  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(b.ifsc.trim())) return 'Please enter a valid 11-character IFSC code, e.g. SBIN0001234.'
  if (!/^\d{9,18}$/.test(b.accountNumber)) return 'Account number must be 9 to 18 digits.'
  return ''
}

export default function MerchantDashboard() {
  const navigate = useNavigate()
  const { merchantToken, signOutMerchant } = useAuth()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  const [customerMobile, setCustomerMobile] = useState('')
  const [amount, setAmount] = useState('')
  const [issuing, setIssuing] = useState(false)
  const [issueError, setIssueError] = useState('')
  const [issued, setIssued] = useState(null)
  // True once the server says this number isn't a member yet — then their email is asked for too
  const [needsEmail, setNeedsEmail] = useState(false)
  const [customerEmail, setCustomerEmail] = useState('')
  // Editing the merchant's main discount %; null = not editing
  const [discountDraft, setDiscountDraft] = useState(null)
  const [savingDiscount, setSavingDiscount] = useState(false)
  const [discountError, setDiscountError] = useState('')
  const [discountSaved, setDiscountSaved] = useState(false)

  // Login password: set the first one (merchants who joined before passwords) or change it
  const [pwOpen, setPwOpen] = useState(false)
  const [pwCurrent, setPwCurrent] = useState('')
  const [pwNew, setPwNew] = useState('')
  const [pwConfirm, setPwConfirm] = useState('')
  const [pwSaving, setPwSaving] = useState(false)
  const [pwError, setPwError] = useState('')
  const [pwSaved, setPwSaved] = useState(false)

  // Social links (optional): null = not editing
  const [socialDraft, setSocialDraft] = useState(null) // { facebookUrl, instagramUrl }
  const [socialSaving, setSocialSaving] = useState(false)
  const [socialError, setSocialError] = useState('')
  const [socialSaved, setSocialSaved] = useState(false)

  const [rechargeAmount, setRechargeAmount] = useState(String(MIN_RECHARGE))
  const [recharging, setRecharging] = useState(false)
  const [rechargeError, setRechargeError] = useState('')
  const [recharged, setRecharged] = useState(null)

  // 'code' | 'link' while the "Copied ✓" label shows
  const [copied, setCopied] = useState(null)

  // Use member points: look the member up by mobile number, then redeem with the code they're emailed
  const [redeemMobile, setRedeemMobile] = useState('')
  const [redeemCustomer, setRedeemCustomer] = useState(null) // { name, email, mobile, totalPoints }
  const [lookingUp, setLookingUp] = useState(false)
  const [redeemAmount, setRedeemAmount] = useState('')
  const [redeemOtpSent, setRedeemOtpSent] = useState(null) // { message }
  const [redeemOtp, setRedeemOtp] = useState('')
  const [redeeming, setRedeeming] = useState(false)
  const [redeemError, setRedeemError] = useState('')
  const [redeemed, setRedeemed] = useState(null)

  const [withdrawAmount, setWithdrawAmount] = useState('')
  const [withdrawing, setWithdrawing] = useState(false)
  const [withdrawError, setWithdrawError] = useState('')
  const [withdrawn, setWithdrawn] = useState(null)
  // Showing the fee / GST breakdown and waiting for the merchant to confirm the claim
  const [confirmingClaim, setConfirmingClaim] = useState(false)

  // Bank account for claims: null = not editing, else the form's values
  const [bankDraft, setBankDraft] = useState(null)
  const [otherBank, setOtherBank] = useState(false)
  const [bankSaving, setBankSaving] = useState(false)
  const [bankError, setBankError] = useState('')
  const [bankSaved, setBankSaved] = useState(false)

  // Wallet passbook (every point in and out); bump passbookVersion to reload it after anything that moves points
  const [passbook, setPassbook] = useState(null)
  const [passbookVersion, setPassbookVersion] = useState(0)
  const reloadPassbook = () => setPassbookVersion((v) => v + 1)

  useEffect(() => {
    if (!merchantToken) return
    api('/merchants/me/passbook', { token: merchantToken })
      .then((res) => {
        setPassbook(res.entries)
        // Referral and ALEOS shares can arrive from other shops' bills, so take the latest balance too
        setData((d) =>
          d ? { ...d, merchant: { ...d.merchant, walletBalance: res.walletBalance, walletOnHold: res.walletOnHold ?? 0 } } : d,
        )
      })
      .catch((err) => {
        if (err.status === 401) signOutMerchant()
        else setError(err.message)
      })
  }, [merchantToken, signOutMerchant, passbookVersion])

  useEffect(() => {
    if (!merchantToken) return
    Promise.all([
      api('/merchants/me', { token: merchantToken }),
      api('/merchants/me/transactions', { token: merchantToken }),
      api('/merchants/me/wallet/payments', { token: merchantToken }),
      api('/merchants/me/wallet/withdrawals', { token: merchantToken }),
      api('/merchants/me/redemptions', { token: merchantToken }),
      api('/merchants/me/referrals', { token: merchantToken }),
    ])
      .then(([me, tx, wallet, out, used, refs]) =>
        setData({
          merchant: me.merchant,
          referrals: refs.referrals,
          transactions: tx.transactions,
          redemptions: used.redemptions,
          payments: wallet.payments,
          withdrawals: out.withdrawals,
          withdrawnToday: out.withdrawnToday,
          dailyWithdrawalLimit: out.dailyLimit,
          minClaim: out.minClaim ?? 1,
          withdrawalFeePercent: out.feePercent ?? 0,
          withdrawalGstPercent: out.gstPercent ?? 0, // GST on the fee; 0 when ALEOS has it off
        }),
      )
      .catch((err) => {
        if (err.status === 401 || err.status === 404) signOutMerchant() // login expired or account removed
        else setError(err.message)
      })
  }, [merchantToken, signOutMerchant])

  if (!merchantToken) return <Navigate to="/merchant/login" replace />

  if (!data) {
    return (
      <Layout>
        {error ? <div className={errorBoxClass}>{error}</div> : <p className="text-sm text-slate-500">Loading…</p>}
      </Layout>
    )
  }

  const { merchant, transactions, payments } = data
  // Credits reserved for reimbursement claims waiting for approval can't be issued or spent; walletBalance below is
  // what's available. They leave the account only once ALEOS settles the claim.
  const creditsReserved = merchant.walletOnHold ?? 0
  const walletBalance = Math.max(0, (merchant.walletBalance ?? 0) - creditsReserved)
  // totalPoints = everything given on the bill (member + referrer + ALEOS); older bills only have pointsEarned
  const totalPoints = transactions.reduce((sum, t) => sum + (t.totalPoints ?? t.pointsEarned), 0)
  const totalSales = transactions.reduce((sum, t) => sum + t.purchaseAmount, 0)

  const mainDiscount = merchant.discountPercent ?? 10
  const previewPoints = Math.floor(((Number(amount) || 0) * mainDiscount) / 100)
  const notEnoughPoints = previewPoints > walletBalance

  const rechargeValue = Number(rechargeAmount) || 0
  const rechargeValid = Number.isInteger(rechargeValue) && rechargeValue >= MIN_RECHARGE
  const rechargeGst = Math.round(rechargeValue * GST_RATE * 100) / 100

  // Reimbursement claims: 1 point = ₹1 to the bank minus the admin's deduction %, with an admin-set minimum per claim
  // and a cap per day (the server enforces all of it). A claim is a request — ALEOS approves and settles it.
  const { withdrawals, withdrawnToday, dailyWithdrawalLimit, minClaim, withdrawalFeePercent, withdrawalGstPercent } =
    data
  const withdrawLeftToday = Math.max(0, dailyWithdrawalLimit - withdrawnToday)
  // Free Postpaid joining points can be given to customers but not claimed, so that many stay in the wallet
  const freePoints = merchant.freeSignupPoints ?? 0
  const claimable = Math.max(0, walletBalance - freePoints)
  const withdrawMax = Math.min(withdrawLeftToday, claimable)
  const canClaim = withdrawMax >= minClaim
  const withdrawValue = Number(withdrawAmount) || 0
  const withdrawValid = Number.isInteger(withdrawValue) && withdrawValue >= minClaim && withdrawValue <= withdrawMax
  // Why a claim can't be made right now, or '' if it can
  const claimBlockedReason = canClaim
    ? ''
    : withdrawLeftToday === 0
      ? `You've reached today's claim limit of ${dailyWithdrawalLimit.toLocaleString('en-IN')} pts — try again tomorrow.`
      : withdrawLeftToday < minClaim
        ? `Only ${withdrawLeftToday.toLocaleString('en-IN')} pts left in today's limit, below the ${minClaim.toLocaleString('en-IN')} pts minimum — try again tomorrow.`
        : `You need at least ${minClaim.toLocaleString('en-IN')} pts of available credits${freePoints > 0 ? `, not counting your ${freePoints.toLocaleString('en-IN')} free joining points,` : ''} to make a claim.`
  const bankLast4 = merchant.accountNumber ? merchant.accountNumber.slice(-4) : null

  // The Merchant ID doubles as a referral code new members can sign up with
  const referralCode = merchant.merchantId
  const referralLink = referralCode ? `${window.location.origin}/join/member?ref=${referralCode}` : ''
  const referralMessage = `Join ALEOS Rewards and earn points every time you shop at ${merchant.businessName}! Use referral code ${referralCode} or sign up here: ${referralLink}`
  // Same maths as the server, to the paisa: fee on the claim, GST on the fee
  const withdrawFee = Math.round(withdrawValue * withdrawalFeePercent) / 100
  const withdrawGst = Math.round(withdrawFee * withdrawalGstPercent) / 100
  const withdrawDeductions = Math.round((withdrawFee + withdrawGst) * 100) / 100
  const withdrawNet = Math.round((withdrawValue - withdrawDeductions) * 100) / 100
  const settlementAccount = `${merchant.bankName || 'your settlement account'} ··${bankLast4}`
  // e.g. ₹10,000 withdrawal: fee (5%) ₹500, GST (18% on ₹500) ₹90, total deductions ₹590, ₹9,410 to the bank
  const claimBreakdown = (
    <div className="rounded-lg border border-slate-200 bg-white p-3 text-[13px] text-slate-600">
      <div className="mb-1 font-semibold text-slate-800">{rupees(withdrawValue)} reimbursement:</div>
      <div className="flex justify-between gap-3">
        <span>Platform Settlement fee ({withdrawalFeePercent}%)</span>
        <span>{rupees(withdrawFee)}</span>
      </div>
      {withdrawalGstPercent > 0 && (
        <div className="flex justify-between gap-3">
          <span>
            GST ({withdrawalGstPercent}% on {rupees(withdrawFee)})
          </span>
          <span>{rupees(withdrawGst)}</span>
        </div>
      )}
      <div className="mt-1 flex justify-between gap-3 border-t border-slate-100 pt-1 font-semibold text-slate-800">
        <span>Total deductions</span>
        <span>{rupees(withdrawDeductions)}</span>
      </div>
      <div className="flex justify-between gap-3 font-semibold text-green-700">
        <span>You receive</span>
        <span>{rupees(withdrawNet)}</span>
      </div>
    </div>
  )

  function handleLogout() {
    signOutMerchant()
    navigate('/')
  }

  // A different number may be an existing member, so stop asking for an email until the server says otherwise
  function resetNewCustomer() {
    setNeedsEmail(false)
    setCustomerEmail('')
  }

  async function issuePoints() {
    setIssueError('')
    setIssued(null)
    if (!/^\d{10}$/.test(customerMobile.trim())) {
      setIssueError('Please enter the customer’s 10-digit mobile number.')
      return
    }
    if (!(Number(amount) > 0)) {
      setIssueError('Please enter the purchase amount.')
      return
    }
    if (needsEmail && !/^\S+@\S+\.\S+$/.test(customerEmail.trim())) {
      setIssueError('Please enter the new customer’s email address.')
      return
    }
    setIssuing(true)
    try {
      const res = await api('/merchants/me/transactions', {
        method: 'POST',
        token: merchantToken,
        body: {
          mobile: customerMobile.trim(),
          purchaseAmount: Number(amount),
          ...(needsEmail && { email: customerEmail.trim() }),
        },
      })
      if (res.emailRequired) {
        // New customer — their email is needed to create the account; no code, the points go in on the next submit
        setNeedsEmail(true)
        return
      }
      setData((d) => ({
        ...d,
        merchant: { ...d.merchant, walletBalance: res.walletBalance },
        transactions: [res.transaction, ...d.transactions],
        // A customer added here joins with this merchant's code, so they count as a referral
        referrals: res.newMember && res.transaction.member ? [res.transaction.member, ...d.referrals] : d.referrals,
      }))
      setIssued({ ...res.transaction, newMember: res.newMember })
      reloadPassbook()
      setCustomerMobile('')
      setAmount('')
      resetNewCustomer()
    } catch (err) {
      if (err.status === 401) signOutMerchant()
      else setIssueError(err.message)
    } finally {
      setIssuing(false)
    }
  }

  function handleIssue(e) {
    e.preventDefault()
    issuePoints()
  }

  function closePasswordForm() {
    setPwOpen(false)
    setPwCurrent('')
    setPwNew('')
    setPwConfirm('')
    setPwError('')
  }

  async function savePassword(e) {
    e.preventDefault()
    setPwError('')
    setPwSaved(false)
    const hasPassword = Boolean(data?.merchant?.hasPassword)
    if (hasPassword && !pwCurrent) {
      setPwError('Please enter your current password.')
      return
    }
    const problem = checkPassword(pwNew, pwConfirm)
    if (problem) {
      setPwError(problem)
      return
    }
    setPwSaving(true)
    try {
      const res = await api('/merchants/me/password', {
        method: 'PATCH',
        token: merchantToken,
        body: { ...(hasPassword && { currentPassword: pwCurrent }), newPassword: pwNew },
      })
      setData((d) => ({ ...d, merchant: res.merchant }))
      closePasswordForm()
      setPwSaved(true)
    } catch (err) {
      if (err.status === 401) signOutMerchant()
      else setPwError(err.message)
    } finally {
      setPwSaving(false)
    }
  }

  async function saveSocials(e) {
    e.preventDefault()
    setSocialError('')
    setSocialSaving(true)
    try {
      const res = await api('/merchants/me/socials', {
        method: 'PATCH',
        token: merchantToken,
        body: { facebookUrl: socialDraft.facebookUrl.trim(), instagramUrl: socialDraft.instagramUrl.trim() },
      })
      setData((d) => ({ ...d, merchant: res.merchant }))
      setSocialDraft(null)
      setSocialSaved(true)
    } catch (err) {
      if (err.status === 401) signOutMerchant()
      else setSocialError(err.message)
    } finally {
      setSocialSaving(false)
    }
  }

  async function saveDiscount(e) {
    e.preventDefault()
    setDiscountError('')
    setDiscountSaved(false)
    const value = Number(discountDraft)
    if (!Number.isFinite(value) || value <= 0 || value > 100) {
      setDiscountError('Discount must be more than 0% and at most 100%.')
      return
    }
    // Same % as now: nothing to save, and nothing to charge
    if (value === mainDiscount) {
      setDiscountDraft(null)
      return
    }
    if (walletBalance < DISCOUNT_CHANGE_FEE) {
      setDiscountError(
        `Changing your discount costs ${pts(DISCOUNT_CHANGE_FEE)}, you have ${pts(walletBalance)}. Please top up first.`,
      )
      return
    }
    if (!window.confirm(`Change your discount to ${value}%? This costs ${pts(DISCOUNT_CHANGE_FEE)} from your credits.`)) {
      return
    }
    setSavingDiscount(true)
    try {
      const res = await api('/merchants/me', {
        method: 'PATCH',
        token: merchantToken,
        body: { discountPercent: value },
      })
      setData((d) => ({ ...d, merchant: res.merchant }))
      setDiscountDraft(null)
      setDiscountSaved(true)
      setPassbookVersion((v) => v + 1) // the fee shows in the passbook
    } catch (err) {
      if (err.status === 401) signOutMerchant()
      else setDiscountError(err.message)
    } finally {
      setSavingDiscount(false)
    }
  }

  async function copyText(text, which) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(which)
      setTimeout(() => setCopied(null), 2000)
    } catch {
      setError('Could not copy automatically — please copy it manually.')
    }
  }

  async function lookupRedeemCustomer(e) {
    e.preventDefault()
    setRedeemError('')
    setRedeemed(null)
    setRedeemCustomer(null)
    setRedeemOtpSent(null)
    setRedeemOtp('')
    if (!/^\d{10}$/.test(redeemMobile.trim())) {
      setRedeemError('Please enter the member’s 10-digit mobile number.')
      return
    }
    setLookingUp(true)
    try {
      const res = await api(`/merchants/me/customers?mobile=${encodeURIComponent(redeemMobile.trim())}`, {
        token: merchantToken,
      })
      setRedeemCustomer(res.customer)
      setRedeemAmount('')
    } catch (err) {
      if (err.status === 401) signOutMerchant()
      else setRedeemError(err.message)
    } finally {
      setLookingUp(false)
    }
  }

  // withOtp = false sends (or re-sends) the approval code to the member instead of submitting it
  async function redeemCustomerPoints({ withOtp }) {
    setRedeemError('')
    const value = Number(redeemAmount)
    if (!Number.isInteger(value) || value < 1 || value > redeemCustomer.totalPoints) {
      setRedeemError(`Enter a whole number of points from 1 to ${redeemCustomer.totalPoints.toLocaleString('en-IN')}.`)
      return
    }
    if (withOtp && redeemOtp.length !== 6) {
      setRedeemError('Please enter the 6-digit code the member received.')
      return
    }
    setRedeeming(true)
    try {
      const res = await api('/merchants/me/redemptions', {
        method: 'POST',
        token: merchantToken,
        body: { email: redeemCustomer.email, points: value, ...(withOtp && { otp: redeemOtp }) },
      })
      if (res.otpRequired) {
        setRedeemOtpSent({ message: res.otp ? `${res.message}. Dev code: ${res.otp}` : res.message })
        setRedeemOtp('')
        return
      }
      setData((d) => ({
        ...d,
        merchant: { ...d.merchant, walletBalance: res.walletBalance },
        redemptions: [res.redemption, ...d.redemptions],
      }))
      setRedeemed(res.redemption)
      reloadPassbook()
      setRedeemCustomer(null)
      setRedeemMobile('')
      setRedeemAmount('')
      setRedeemOtpSent(null)
      setRedeemOtp('')
    } catch (err) {
      if (err.status === 401) signOutMerchant()
      else setRedeemError(err.message)
    } finally {
      setRedeeming(false)
    }
  }

  // Opens the bank form, filled with the account on file (if any)
  function editBank() {
    const current = {
      bankName: merchant.bankName || '',
      accountHolderName: merchant.accountHolderName || '',
      ifsc: merchant.ifsc || '',
      accountNumber: merchant.accountNumber || '',
    }
    setBankDraft(merchant.accountNumber ? current : { ...emptyBank, accountHolderName: merchant.ownerName || '' })
    setOtherBank(Boolean(current.bankName) && !INDIAN_BANKS.includes(current.bankName))
    setBankError('')
    setBankSaved(false)
  }

  function updateBank(field) {
    return (e) => {
      let value = e.target.value
      if (field === 'accountNumber') value = value.replace(/\D/g, '')
      if (field === 'ifsc') value = value.toUpperCase().replace(/\s/g, '')
      setBankDraft((b) => ({ ...b, [field]: value }))
    }
  }

  async function saveBank(e) {
    e.preventDefault()
    setBankError('')
    const problem = bankProblem(bankDraft, otherBank)
    if (problem) {
      setBankError(problem)
      return
    }
    setBankSaving(true)
    try {
      const res = await api('/merchants/me/bank', {
        method: 'PATCH',
        token: merchantToken,
        body: Object.fromEntries(Object.entries(bankDraft).map(([k, v]) => [k, v.trim()])),
      })
      setData((d) => ({ ...d, merchant: { ...d.merchant, ...res.merchant } }))
      setBankDraft(null)
      setBankSaved(true)
      setWithdrawError('')
    } catch (err) {
      if (err.status === 401) signOutMerchant()
      else setBankError(err.message)
    } finally {
      setBankSaving(false)
    }
  }

  // First click shows the fee / GST breakdown to confirm; the claim is sent only from there
  function handleWithdraw(e) {
    e.preventDefault()
    setWithdrawError('')
    setWithdrawn(null)
    if (!withdrawValid) {
      setWithdrawError(
        claimBlockedReason ||
          `Enter a whole number of points from ${minClaim.toLocaleString('en-IN')} to ${withdrawMax.toLocaleString('en-IN')}.`,
      )
      return
    }
    setConfirmingClaim(true)
  }

  // Submits a reimbursement claim: the server reserves the credits and ALEOS settles it later from Payouts
  async function submitClaim() {
    setConfirmingClaim(false)
    setWithdrawing(true)
    try {
      const res = await api('/merchants/me/wallet/withdraw', {
        method: 'POST',
        token: merchantToken,
        body: { points: withdrawValue },
      })
      setData((d) => ({
        ...d,
        merchant: { ...d.merchant, walletBalance: res.walletBalance, walletOnHold: res.walletOnHold ?? 0 },
        withdrawals: [res.withdrawal, ...d.withdrawals],
        withdrawnToday: res.withdrawnToday,
        dailyWithdrawalLimit: res.dailyLimit ?? d.dailyWithdrawalLimit,
        minClaim: res.minClaim ?? d.minClaim,
        withdrawalFeePercent: res.feePercent ?? d.withdrawalFeePercent,
        withdrawalGstPercent: res.gstPercent ?? d.withdrawalGstPercent,
      }))
      setWithdrawn(res.withdrawal)
      setWithdrawAmount('')
    } catch (err) {
      if (err.status === 401) signOutMerchant()
      else setWithdrawError(err.message)
    } finally {
      setWithdrawing(false)
    }
  }

  async function handleRecharge(e) {
    e.preventDefault()
    setRechargeError('')
    setRecharged(null)
    if (!rechargeValid) {
      setRechargeError(`Campaign quota top-up must be a whole amount of at least ${rupees(MIN_RECHARGE)}.`)
      return
    }
    setRecharging(true)
    try {
      // Razorpay: the server makes an order, the merchant pays in Razorpay's window, the server checks it and
      // credits the points. (With PAYMENT_MODE unset the server credits a test payment straight away.)
      let res = await api('/merchants/me/wallet/recharge', {
        method: 'POST',
        token: merchantToken,
        body: { rechargeAmount: rechargeValue },
      })
      if (res.checkout) {
        const paid = await payWithRazorpay(res.checkout)
        res = await api('/merchants/me/wallet/recharge/verify', { method: 'POST', token: merchantToken, body: paid })
      }
      setData((d) => ({
        ...d,
        merchant: { ...d.merchant, walletBalance: res.walletBalance },
        payments: [res.payment, ...d.payments],
      }))
      setRecharged({ ...res.payment, invoice: res.invoice })
      reloadPassbook()
      setRechargeAmount(String(MIN_RECHARGE))
    } catch (err) {
      if (err.status === 401) signOutMerchant()
      else setRechargeError(err.message)
    } finally {
      setRecharging(false)
    }
  }

  return (
    <Layout>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="m-0 text-xl font-semibold text-slate-900">{merchant.businessName}</h2>
          {merchant.merchantId && (
            <div className="mt-1">
              <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold tracking-wider text-slate-700">
                ID: {merchant.merchantId}
              </span>
            </div>
          )}
          <div className="mt-0.5 text-[13px] text-slate-500">
            {merchant.category} · {merchant.ownerName} · {merchant.email} · +91 {merchant.mobile}
          </div>
          {formatAddress(merchant) && (
            <div className="mt-0.5 text-[13px] text-slate-500">{formatAddress(merchant)}</div>
          )}
        </div>
        <button className={`${btnSecondary} px-3 py-1.5 text-xs`} onClick={handleLogout}>
          Logout
        </button>
      </div>

      {error && <div className={errorBoxClass}>{error}</div>}

      <div className={panelClass}>
        <PanelTitle icon="gift">Give Reward Points</PanelTitle>
        <p className="mb-3 text-[13px] text-slate-500">
          Enter the customer’s mobile number and the bill amount. Your discount % of the bill is issued from your
          promotional credits as reward points. The customer gets a WhatsApp message and an email about it. If they
          aren’t an ALEOS member yet, add their email and their account is created for them.
        </p>

        {issueError && <div className={errorBoxClass}>{issueError}</div>}
        {issued && (
          <div className={infoBoxSuccessClass}>
            <Icon name="checkCircle" className={inlineIconClass} />
            {/* Only the customer is named — how the points are shared isn't shown here */}
            {pts(issued.totalPoints ?? issued.pointsEarned)} given on{' '}
            {issued.member?.name || issued.member?.email || 'the customer'}’s bill
            {issued.newMember && ' (new member account created — counted as your referral)'}. They’ve been notified
            on WhatsApp and email.
            Promotional credits remaining: {pts(issued.walletBalanceAfter ?? walletBalance)}.
          </div>
        )}
        {previewPoints > 0 && notEnoughPoints && (
          <div className={errorBoxClass}>
            This needs {pts(previewPoints)}, but you have {pts(walletBalance)} in promotional credits. Please top
            up your campaign quota above.
          </div>
        )}

        <form onSubmit={handleIssue}>
          <div className="grid gap-x-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Customer Mobile Number</label>
              <div className="mb-4 flex items-stretch gap-2">
                <span className="flex items-center rounded-lg border border-slate-300 bg-slate-50 px-3 text-sm text-slate-500">
                  +91
                </span>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="10-digit mobile number"
                  required
                  value={customerMobile}
                  onChange={(e) => {
                    setCustomerMobile(e.target.value.replace(/\D/g, ''))
                    resetNewCustomer()
                  }}
                  className={`${inputClass.replace('mb-4 ', '')} min-w-0 flex-1`}
                />
              </div>
            </div>
            <div>
              <label className={labelClass}>Purchase Amount (₹)</label>
              <input
                type="number"
                inputMode="decimal"
                min="1"
                step="any"
                placeholder="500"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
          <div className="mb-4 flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm">
            <span className="text-slate-600">Applied Discount</span>
            <span className="font-bold text-slate-900">{mainDiscount}%</span>
          </div>

          {needsEmail && (
            <>
              <div className="mb-3 border-l-4 border-amber-500 bg-amber-50/60 py-2 pr-2 pl-3.5 text-[13px] leading-relaxed text-amber-900">
                +91 {customerMobile} isn’t an ALEOS member yet. Enter their email to create their account — please
                check it with the customer, as they’ll log in with it.
              </div>
              <label className={labelClass}>New Customer’s Email</label>
              <input
                type="email"
                placeholder="Email"
                required
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                className={inputClass}
                autoFocus
              />
            </>
          )}

          <button
            type="submit"
            className={`${btnPrimary} w-full`}
            disabled={issuing || notEnoughPoints || (needsEmail && !customerEmail.trim())}
          >
            {issuing
              ? 'Adding…'
              : needsEmail
                ? `Create Account & Give ${pts(previewPoints)}`
                : previewPoints > 0
                  ? `Give ${pts(previewPoints)}`
                  : 'Give Points'}
          </button>
        </form>
      </div>

      <div className={panelClass}>
        <PanelTitle icon="repeat">Apply Reward Points for Instant Discount</PanelTitle>
        <p className="mb-3 text-[13px] text-slate-500">
          When a member wants to apply their ALEOS Reward Points as an instant discount on their bill, enter their
          mobile number to see their points. They get a code on WhatsApp and email to approve it, and the points they
          apply are added back to your promotional credits.
        </p>

        {redeemError && <div className={errorBoxClass}>{redeemError}</div>}
        {redeemed && (
          <div className={infoBoxSuccessClass}>
            <Icon name="checkCircle" className={inlineIconClass} />
            {pts(redeemed.points)} applied as an instant discount by{' '}
            {redeemed.member?.name || redeemed.member?.email || 'the member'}. They now have{' '}
            {pts(redeemed.memberPointsAfter ?? 0)}. Added back to your promotional credits.
          </div>
        )}

        <form onSubmit={lookupRedeemCustomer}>
          <label className={labelClass}>Member Mobile Number</label>
          <div className="mb-4 flex items-stretch gap-2">
            <span className="flex items-center rounded-lg border border-slate-300 bg-slate-50 px-3 text-sm text-slate-500">
              +91
            </span>
            <input
              type="tel"
              inputMode="numeric"
              maxLength={10}
              placeholder="10-digit mobile number"
              value={redeemMobile}
              onChange={(e) => {
                setRedeemMobile(e.target.value.replace(/\D/g, ''))
                setRedeemCustomer(null)
                setRedeemOtpSent(null)
                setRedeemOtp('')
              }}
              className={`${inputClass.replace('mb-4 ', '')} min-w-0 flex-1`}
            />
            <button type="submit" className={`${btnSecondary} whitespace-nowrap`} disabled={lookingUp}>
              {lookingUp ? 'Fetching…' : 'Fetch'}
            </button>
          </div>
        </form>

        {redeemCustomer && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              redeemCustomerPoints({ withOtp: Boolean(redeemOtpSent) })
            }}
          >
            <div className="mb-4 flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3.5 py-3">
              <div>
                <div className="font-bold text-slate-900">{redeemCustomer.name || 'No name yet'}</div>
                <div className="text-xs text-slate-500">
                  {redeemCustomer.mobile && `+91 ${redeemCustomer.mobile} · `}
                  {redeemCustomer.email}
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs font-bold uppercase text-slate-500">Available</div>
                <span className={badgePointsClass}>{pts(redeemCustomer.totalPoints)}</span>
              </div>
            </div>

            {redeemCustomer.totalPoints < 1 ? (
              <p className="mb-0 text-[13px] text-slate-500">This member has no reward points to apply yet.</p>
            ) : (
              <>
                <label className={labelClass}>Reward Points to Apply</label>
                <div className="mb-4 flex items-stretch gap-2">
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    max={redeemCustomer.totalPoints}
                    step="1"
                    placeholder={`Up to ${redeemCustomer.totalPoints.toLocaleString('en-IN')}`}
                    value={redeemAmount}
                    disabled={Boolean(redeemOtpSent)}
                    onChange={(e) => setRedeemAmount(e.target.value)}
                    className={`${inputClass.replace('mb-4 ', '')} min-w-0 flex-1`}
                  />
                  <button
                    type="button"
                    className={`${btnSecondary} whitespace-nowrap`}
                    disabled={Boolean(redeemOtpSent)}
                    onClick={() => setRedeemAmount(String(redeemCustomer.totalPoints))}
                  >
                    Max
                  </button>
                </div>

                {redeemOtpSent && (
                  <>
                    <div className="mb-3 border-l-4 border-amber-500 bg-amber-50/60 py-2 pr-2 pl-3.5 text-[13px] leading-relaxed text-amber-900">
                      {redeemOtpSent.message} — ask the member for the code to approve applying {pts(Number(redeemAmount))}.{' '}
                      <button
                        type="button"
                        className="font-semibold text-brand-blue"
                        onClick={() => {
                          setRedeemOtpSent(null)
                          setRedeemOtp('')
                        }}
                      >
                        Change points
                      </button>
                    </div>
                    <label className={labelClass}>Member’s 6-Digit Code</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="6-digit code"
                      maxLength={6}
                      value={redeemOtp}
                      onChange={(e) => setRedeemOtp(e.target.value.replace(/\D/g, ''))}
                      className={`${inputClass} mb-1.5`}
                      autoFocus
                    />
                    <div className="mb-4 text-xs text-slate-500">
                      Didn’t get it?{' '}
                      <button
                        type="button"
                        className="font-semibold text-brand-blue disabled:text-slate-400"
                        disabled={redeeming}
                        onClick={() => redeemCustomerPoints({ withOtp: false })}
                      >
                        Resend code
                      </button>
                    </div>
                  </>
                )}

                <button
                  type="submit"
                  className={`${btnPrimary} w-full`}
                  disabled={redeeming || !redeemAmount || (redeemOtpSent && redeemOtp.length !== 6)}
                >
                  {redeeming
                    ? 'Processing…'
                    : redeemOtpSent
                      ? `Verify Code & Apply ${pts(Number(redeemAmount))} Discount`
                      : 'Send Approval Code to Member'}
                </button>
              </>
            )}
          </form>
        )}
      </div>

      <div className="mb-5 rounded-2xl border border-brand-blue/30 bg-brand-light p-4">
        <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-brand-navy">
          <Icon name="coins" className="h-4 w-4" />
          Available Promotional Credits
        </div>
        <div className="text-3xl font-extrabold text-brand-navy">{pts(walletBalance)}</div>
        {creditsReserved > 0 && (
          <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">
            <Icon name="clock" className="h-3.5 w-3.5" />+ {pts(creditsReserved)} reserved for pending reimbursement claims
          </div>
        )}
        <div className="mt-0.5 text-xs text-brand-navy/70">
          Credits you can issue to members as reward points. Each ₹1 of campaign quota = 1 credit, plus {GST_PERCENT} GST.
        </div>

        <form onSubmit={handleRecharge} className="mt-4 border-t border-brand-blue/30 pt-4">
          {rechargeError && <div className={errorBoxClass}>{rechargeError}</div>}
          {recharged && (
            <div className={infoBoxSuccessClass}>
              <Icon name="checkCircle" className={inlineIconClass} />
              {pts(recharged.points)} of promotional credits purchased for {rupees(recharged.amount)}. Ref:{' '}
              {recharged.reference}. {invoiceMessage(recharged)}
            </div>
          )}
          <label className={labelClass}>Purchase Promotional Credits (₹, minimum {rupees(MIN_RECHARGE)})</label>
          <div className="flex flex-wrap items-stretch gap-2 sm:flex-nowrap">
            <input
              type="number"
              inputMode="numeric"
              min={MIN_RECHARGE}
              step="1"
              value={rechargeAmount}
              onChange={(e) => setRechargeAmount(e.target.value)}
              className={`${inputClass.replace('mb-4 ', '')} min-w-0 flex-1`}
            />
            <button
              type="submit"
              className={`${btnPrimary} basis-full whitespace-nowrap sm:basis-auto`}
              disabled={recharging || !rechargeValid}
            >
              {recharging ? 'Waiting for payment…' : 'Top up Campaign Quota'}
            </button>
          </div>
          <div className="mt-1.5 text-xs text-brand-navy/70">
            {rechargeValid
              ? `You receive ${pts(rechargeValue)} of promotional credits · ${rupees(rechargeValue)} + ${rupees(rechargeGst)} GST (${GST_PERCENT}) = ${rupees(rechargeValue + rechargeGst)}`
              : `Enter at least ${rupees(MIN_RECHARGE)}.`}
          </div>
        </form>

        {/* Bank account for reimbursement claims — added here the first time, not at sign-up */}
        <div className="mt-4 border-t border-brand-blue/30 pt-4">
          {bankSaved && !bankDraft && (
            <div className={infoBoxSuccessClass}>
              <Icon name="checkCircle" className={inlineIconClass} />
              Bank account saved. Your reimbursement claims will be paid to {settlementAccount}.
            </div>
          )}
          {bankDraft ? (
            <form onSubmit={saveBank} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="mb-1 font-semibold text-slate-800">{bankLast4 ? 'Change bank account' : 'Add bank account'}</div>
              <p className="mt-0 mb-3 text-xs text-slate-500">
                Your marketing reimbursement claims are paid to this account. Please double-check the details.
              </p>
              {bankError && <div className={errorBoxClass}>{bankError}</div>}
              <label className={labelClass}>Bank Name *</label>
              <select
                value={otherBank ? OTHER_BANK : bankDraft.bankName}
                onChange={(e) => {
                  const value = e.target.value
                  setOtherBank(value === OTHER_BANK)
                  setBankDraft((b) => ({ ...b, bankName: value === OTHER_BANK ? '' : value }))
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
              {otherBank && (
                <input
                  type="text"
                  placeholder="Type your bank’s name"
                  value={bankDraft.bankName}
                  onChange={updateBank('bankName')}
                  className={inputClass}
                  autoFocus
                />
              )}

              <label className={labelClass}>Account Holder Name *</label>
              <input
                type="text"
                placeholder="As printed on your passbook / cheque"
                value={bankDraft.accountHolderName}
                onChange={updateBank('accountHolderName')}
                className={inputClass}
              />

              <div className="grid gap-x-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>IFSC Code *</label>
                  <input
                    type="text"
                    placeholder="SBIN0001234"
                    maxLength={11}
                    value={bankDraft.ifsc}
                    onChange={updateBank('ifsc')}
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
                    value={bankDraft.accountNumber}
                    onChange={updateBank('accountNumber')}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button type="button" className={btnSecondary} onClick={() => setBankDraft(null)}>
                  Cancel
                </button>
                <button type="submit" className={btnPrimary} disabled={bankSaving}>
                  {bankSaving ? 'Saving…' : 'Save Bank Account'}
                </button>
              </div>
            </form>
          ) : bankLast4 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-brand-navy">
              <span className="flex items-center gap-1.5">
                <Icon name="bank" className="h-4 w-4" />
                Claims are paid to <strong>{settlementAccount}</strong>
              </span>
              <button type="button" className="text-xs font-semibold text-brand-blue hover:underline" onClick={editBank}>
                Change
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[13px] text-amber-800">
              <span>Add your bank account to claim marketing reimbursement.</span>
              <button type="button" className={btnPrimary} onClick={editBank}>
                <Icon name="bank" className="mr-1.5 h-4 w-4" />
                Add Bank Account
              </button>
            </div>
          )}
        </div>

        <form onSubmit={handleWithdraw} className="mt-4">
          {withdrawError && <div className={errorBoxClass}>{withdrawError}</div>}
          {withdrawn && (
            <div className={infoBoxSuccessClass}>
              <Icon name="checkCircle" className={inlineIconClass} />
              Claim request submitted for {pts(withdrawn.points)} · {rupees(withdrawn.amount)} to{' '}
              {withdrawn.bankName || 'your settlement account'} ··{withdrawn.accountLast4}
              {withdrawn.fee > 0 &&
                ` (after ${rupees(withdrawn.fee)} deduction${withdrawn.gst > 0 ? ` + ${rupees(withdrawn.gst)} GST` : ''})`}
              . It’s pending approval — these
              credits are reserved until then, and we’ll email you once it’s settled.
            </div>
          )}
          <label className={labelClass}>
            Claim Marketing Reimbursement (1 pt = ₹1
            {withdrawalFeePercent > 0 ? `, ${withdrawalFeePercent}% deduction` : ''}
            {withdrawalFeePercent > 0 && withdrawalGstPercent > 0 ? ` + ${withdrawalGstPercent}% GST on it` : ''})
          </label>
          <div className="flex flex-wrap items-stretch gap-2 sm:flex-nowrap">
            <input
              type="number"
              inputMode="numeric"
              min={minClaim}
              max={withdrawMax || undefined}
              step="1"
              placeholder={
                canClaim
                  ? `${minClaim.toLocaleString('en-IN')} – ${withdrawMax.toLocaleString('en-IN')}`
                  : `Min ${minClaim.toLocaleString('en-IN')}`
              }
              value={withdrawAmount}
              disabled={!bankLast4 || !canClaim}
              onChange={(e) => {
                setWithdrawAmount(e.target.value)
                setConfirmingClaim(false)
              }}
              className={`${inputClass.replace('mb-4 ', '')} min-w-0 flex-1`}
            />
            <button
              type="button"
              className={`${btnSecondary} whitespace-nowrap`}
              disabled={!bankLast4 || !canClaim}
              onClick={() => setWithdrawAmount(String(withdrawMax))}
            >
              Max
            </button>
            <button
              type="submit"
              className={`${btnPrimary} basis-full whitespace-nowrap sm:basis-auto`}
              disabled={withdrawing || !withdrawValid || !bankLast4}
            >
              {withdrawing ? 'Submitting…' : 'Submit Claim'}
            </button>
          </div>
          {bankLast4 && withdrawValid && withdrawFee > 0 && <div className="mt-2">{claimBreakdown}</div>}
          <div className="mt-1.5 text-xs text-brand-navy/70">
            {!bankLast4
              ? 'Add your bank account above to start claiming.'
              : withdrawValid
                ? `${rupees(withdrawNet)} to ${settlementAccount} once approved.`
                : claimBlockedReason ||
                  `Claims are reviewed by ALEOS and settled to ${settlementAccount}. The credits are reserved until then.`}{' '}
            Minimum claim {minClaim.toLocaleString('en-IN')} pts · Today: {withdrawnToday.toLocaleString('en-IN')} /{' '}
            {dailyWithdrawalLimit.toLocaleString('en-IN')} pts claimed.
            {freePoints > 0 &&
              ` Your ${freePoints.toLocaleString('en-IN')} free joining points are for customers and can't be claimed.`}
          </div>
        </form>

        {/* Confirm the claim: shows exactly what will be deducted and what reaches the bank */}
        {confirmingClaim && withdrawValid && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-claim-title"
            onClick={() => setConfirmingClaim(false)}
          >
            <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
              <h3 id="confirm-claim-title" className="mt-0 mb-1 text-lg font-semibold text-brand-navy">
                Confirm your claim
              </h3>
              <p className="mt-0 mb-3 text-[13px] text-slate-500">
                Please check the deductions before submitting. ALEOS will review it and send the amount to{' '}
                {settlementAccount}.
              </p>
              {claimBreakdown}
              <div className="mt-4 flex justify-end gap-2">
                <button type="button" className={btnSecondary} onClick={() => setConfirmingClaim(false)}>
                  Cancel
                </button>
                <button type="button" className={btnPrimary} disabled={withdrawing} onClick={submitClaim}>
                  Confirm &amp; Submit
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className={panelClass}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <PanelTitle icon="tag" className="m-0">
              Your Discount %
            </PanelTitle>
            <p className="mt-1 mb-0 text-[13px] text-slate-500">
              Members get this % of their bill as reward points. A ₹500 bill at {mainDiscount}% earns{' '}
              {pts(Math.floor((500 * mainDiscount) / 100))}. Each change costs {pts(DISCOUNT_CHANGE_FEE)}.
            </p>
          </div>
          {discountDraft === null && (
            <div className="text-right">
              <div className="text-2xl font-extrabold text-slate-900">{mainDiscount}%</div>
              <button
                type="button"
                className="text-xs font-semibold text-brand-blue hover:underline"
                onClick={() => {
                  setDiscountDraft(String(mainDiscount))
                  setDiscountSaved(false)
                }}
              >
                Change
              </button>
            </div>
          )}
        </div>

        {discountSaved && (
          <div className={`${infoBoxSuccessClass} mt-3 mb-0`}>
            <Icon name="checkCircle" className={inlineIconClass} />
            Discount updated to {mainDiscount}%. {pts(DISCOUNT_CHANGE_FEE)} deducted from your credits.
          </div>
        )}

        {discountDraft !== null && (
          <form onSubmit={saveDiscount} className="mt-3">
            {discountError && <div className={errorBoxClass}>{discountError}</div>}
            <div className="flex items-stretch gap-2">
              <input
                type="number"
                inputMode="decimal"
                min="0.01"
                max="100"
                step="0.01"
                value={discountDraft}
                onChange={(e) => setDiscountDraft(e.target.value)}
                className={`${inputClass.replace('mb-4 ', '')} min-w-0 flex-1`}
                autoFocus
              />
              <button type="submit" className={`${btnPrimary} whitespace-nowrap`} disabled={savingDiscount}>
                {savingDiscount ? 'Saving…' : 'Save'}
              </button>
              <button
                type="button"
                className={`${btnSecondary} whitespace-nowrap`}
                onClick={() => {
                  setDiscountDraft(null)
                  setDiscountError('')
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>

      <div className={panelClass}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <PanelTitle icon="link" className="m-0">
              Social Links
            </PanelTitle>
            <p className="mt-1 mb-0 text-[13px] text-slate-500">
              Your shop’s Facebook and Instagram pages. Both are optional.
            </p>
          </div>
          {!socialDraft && (
            <button
              type="button"
              className="shrink-0 text-xs font-semibold text-brand-blue hover:underline"
              onClick={() => {
                setSocialDraft({ facebookUrl: merchant.facebookUrl || '', instagramUrl: merchant.instagramUrl || '' })
                setSocialError('')
                setSocialSaved(false)
              }}
            >
              {merchant.facebookUrl || merchant.instagramUrl ? 'Edit' : 'Add links'}
            </button>
          )}
        </div>

        {socialSaved && (
          <div className={`${infoBoxSuccessClass} mt-3 mb-0`}>
            <Icon name="checkCircle" className={inlineIconClass} />
            Social links saved.
          </div>
        )}

        {!socialDraft && (merchant.facebookUrl || merchant.instagramUrl) && (
          <div className="mt-3 space-y-2">
            {[
              ['facebook', 'Facebook', merchant.facebookUrl],
              ['instagram', 'Instagram', merchant.instagramUrl],
            ]
              .filter(([, , url]) => url)
              .map(([icon, label, url]) => (
                <a
                  key={icon}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-w-0 items-center gap-2 text-sm text-brand-blue hover:underline"
                >
                  <Icon name={icon} className="h-4 w-4 shrink-0" />
                  <span className="sr-only">{label}: </span>
                  <span className="truncate">{url.replace(/^https:\/\/(www\.)?/, '')}</span>
                </a>
              ))}
          </div>
        )}

        {socialDraft && (
          <form onSubmit={saveSocials} className="mt-3">
            {socialError && <div className={errorBoxClass}>{socialError}</div>}
            <label className={labelClass}>
              Facebook <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              type="text"
              inputMode="url"
              placeholder="facebook.com/yourshop"
              maxLength={300}
              value={socialDraft.facebookUrl}
              onChange={(e) => setSocialDraft((d) => ({ ...d, facebookUrl: e.target.value }))}
              className={inputClass}
              autoFocus
            />
            <label className={labelClass}>
              Instagram <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              type="text"
              inputMode="url"
              placeholder="instagram.com/yourshop or @yourshop"
              maxLength={300}
              value={socialDraft.instagramUrl}
              onChange={(e) => setSocialDraft((d) => ({ ...d, instagramUrl: e.target.value }))}
              className={inputClass}
            />
            <div className="flex gap-2">
              <button type="submit" className={btnPrimary} disabled={socialSaving}>
                {socialSaving ? 'Saving…' : 'Save Links'}
              </button>
              <button type="button" className={btnSecondary} onClick={() => setSocialDraft(null)}>
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Not for the ALEOS master account: the admin opens that one from the admin login */}
      {!merchant.isMaster && (
      <div className={panelClass}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <PanelTitle icon="key" className="m-0">
              Login Password
            </PanelTitle>
            <p className="mt-1 mb-0 text-[13px] text-slate-500">
              {merchant.hasPassword
                ? `Log in with ${merchant.email} and your password. You can also always log in with an email OTP.`
                : 'You don’t have a password yet — you log in with an email OTP. Set one to log in with your email and password.'}
            </p>
          </div>
          {!pwOpen && (
            <button
              type="button"
              className="shrink-0 text-xs font-semibold text-brand-blue hover:underline"
              onClick={() => {
                setPwOpen(true)
                setPwSaved(false)
              }}
            >
              {merchant.hasPassword ? 'Change' : 'Set password'}
            </button>
          )}
        </div>

        {pwSaved && (
          <div className={`${infoBoxSuccessClass} mt-3 mb-0`}>
            <Icon name="checkCircle" className={inlineIconClass} />
            Password saved. Next time you can log in with your email and password.
          </div>
        )}

        {pwOpen && (
          <form onSubmit={savePassword} className="mt-3">
            {pwError && <div className={errorBoxClass}>{pwError}</div>}
            {merchant.hasPassword && (
              <>
                <label className={labelClass}>Current Password</label>
                <input
                  type="password"
                  autoComplete="current-password"
                  value={pwCurrent}
                  onChange={(e) => setPwCurrent(e.target.value)}
                  className={inputClass}
                  autoFocus
                />
              </>
            )}
            <label className={labelClass}>New Password</label>
            <input
              type="password"
              autoComplete="new-password"
              placeholder={`At least ${PASSWORD_MIN} characters`}
              maxLength={72}
              value={pwNew}
              onChange={(e) => setPwNew(e.target.value)}
              className={inputClass}
              autoFocus={!merchant.hasPassword}
            />
            <label className={labelClass}>Confirm New Password</label>
            <input
              type="password"
              autoComplete="new-password"
              maxLength={72}
              value={pwConfirm}
              onChange={(e) => setPwConfirm(e.target.value)}
              className={inputClass}
            />
            <div className="flex gap-2">
              <button type="submit" className={btnPrimary} disabled={pwSaving}>
                {pwSaving ? 'Saving…' : 'Save Password'}
              </button>
              <button type="button" className={btnSecondary} onClick={closePasswordForm}>
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
      )}

      {referralCode && (
        <div className={panelClass}>
          <PanelTitle icon="ticket">Your Referral Code</PanelTitle>
          <p className="mb-3 text-[13px] text-slate-500">
            Share this with your customers — they can use it to sign up as ALEOS members. New customers you add while
            giving points also count as your referrals.
          </p>

          <div className="mb-3 flex items-stretch gap-2">
            <div className="flex min-w-0 flex-1 items-center rounded-lg border border-slate-300 bg-white px-3.5 font-mono text-lg font-bold tracking-wider text-slate-900">
              {referralCode}
            </div>
            <button type="button" className={`${btnSecondary} whitespace-nowrap`} onClick={() => copyText(referralCode, 'code')}>
              {copied === 'code' ? (
                <>
                  <Icon name="check" className="mr-1.5 h-4 w-4" strokeWidth={3} />
                  Copied
                </>
              ) : (
                'Copy Code'
              )}
            </button>
          </div>

          <div className="mb-3 flex items-stretch gap-2">
            <input
              type="text"
              readOnly
              value={referralLink}
              className={`${inputClass.replace('mb-4 ', '')} min-w-0 flex-1 text-xs`}
            />
            <button type="button" className={`${btnSecondary} whitespace-nowrap`} onClick={() => copyText(referralLink, 'link')}>
              {copied === 'link' ? (
                <>
                  <Icon name="check" className="mr-1.5 h-4 w-4" strokeWidth={3} />
                  Copied
                </>
              ) : (
                'Copy Link'
              )}
            </button>
          </div>

          <ShareButtons
            message={referralMessage}
            link={referralLink}
            telegramText={`Join ALEOS Rewards and earn points at ${merchant.businessName}!`}
          />

          <div className="mt-4 text-[13px] text-slate-600">
            <span className="font-semibold">Members joined with your code: {data.referrals.length}</span>
            {data.referrals.length > 0 && (
              <span className="text-slate-500"> — {data.referrals.map((r) => r.name || r.email).join(', ')}</span>
            )}
          </div>
        </div>
      )}

      <div className="mb-5 grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-green-200 bg-green-50 p-4 text-center">
          <div className="text-xs font-bold uppercase text-green-800">Points Given</div>
          <div className="text-3xl font-extrabold text-green-700">{pts(totalPoints)}</div>
        </div>
        <div className="rounded-2xl border border-brand-blue/20 bg-brand-light p-4 text-center">
          <div className="text-xs font-bold uppercase text-slate-500">Sales Recorded</div>
          <div className="text-3xl font-extrabold text-brand-blue">{rupees(totalSales)}</div>
        </div>
      </div>

      <MerchantHistory
        passbook={passbook}
        redemptions={data.redemptions}
        payments={payments}
        withdrawals={withdrawals}
        walletBalance={walletBalance}
      />
    </Layout>
  )
}
