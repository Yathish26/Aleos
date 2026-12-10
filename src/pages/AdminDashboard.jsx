import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { api, formatDate, formatTimeIST } from '../api'
import AdminLegalPages from '../components/AdminLegalPages'
import AdminPayouts from '../components/AdminPayouts'
import Icon, { inlineIconClass } from '../components/Icon'
import Pagination from '../components/Pagination'
import PanelTitle from '../components/PanelTitle'
import {
  badgePointsClass,
  btnBase,
  btnDanger,
  btnSuccess,
  errorBoxClass,
  infoBoxAdminClass,
  inputClass,
  tdClass,
  thClass,
} from '../components/ui'
import { useAuth } from '../store/auth'

const statusBadge = {
  pending: 'bg-amber-100 text-amber-800',
  approved: 'bg-green-100 text-green-700',
  rejected: 'bg-red-100 text-red-700',
}

const merchantFilters = ['approved', 'pending', 'rejected', 'all']
// Razorpay orders: 'created' on the server = Checkout opened but never paid
const paymentFilters = [
  { value: 'all', label: 'All' },
  { value: 'paid', label: 'Paid' },
  { value: 'created', label: 'Not paid' },
]
const rupees = (n) => `₹${(n ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
const PAGE_SIZE = 20
// Must match SIGNUP_RECHARGE_MIN / _MAX / _MAX_OPTIONS in the server's Setting model
const SIGNUP_RECHARGE_MIN = 1000
const SIGNUP_RECHARGE_MAX = 1000000
const SIGNUP_RECHARGE_MAX_OPTIONS = 6

function StatTile({ label, value, tone = 'slate' }) {
  const tones = {
    slate: 'border-slate-200 bg-slate-50 text-brand-blue',
    green: 'border-green-200 bg-green-50 text-green-700',
    amber: 'border-amber-200 bg-amber-50 text-amber-700',
  }
  return (
    <div className={`rounded-2xl border p-4 text-center ${tones[tone]}`}>
      <div className="text-xs font-bold uppercase text-slate-500">{label}</div>
      <div className="text-2xl font-extrabold">{value}</div>
    </div>
  )
}

export default function AdminDashboard() {
  const navigate = useNavigate()
  const { adminToken, signOutAdmin, signInMerchant } = useAuth()

  const [tab, setTab] = useState('merchants')
  const [stats, setStats] = useState(null)
  const [merchants, setMerchants] = useState([])
  const [merchantFilter, setMerchantFilter] = useState('approved')
  const [members, setMembers] = useState([])
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)
  // App settings (withdrawal fee %); feeDraft is what's typed in the box
  const [settings, setSettings] = useState(null)
  const [feeDraft, setFeeDraft] = useState('')
  // GST on the withdrawal fee: on/off and its %
  const [gstEnabledDraft, setGstEnabledDraft] = useState(false)
  const [gstDraft, setGstDraft] = useState('')
  const [savingSettings, setSavingSettings] = useState(false)
  const [settingsSaved, setSettingsSaved] = useState(false)
  // Reimbursement claim limits: smallest claim and most points per merchant per day
  const [claimMinDraft, setClaimMinDraft] = useState('')
  const [claimDailyDraft, setClaimDailyDraft] = useState('')
  const [savingLimits, setSavingLimits] = useState(false)
  const [limitsSaved, setLimitsSaved] = useState(false)
  // Sign-up wallet recharge amounts (₹ = points); optionsDraft holds what's typed, one string per box
  const [optionsDraft, setOptionsDraft] = useState([])
  const [savingOptions, setSavingOptions] = useState(false)
  const [optionsSaved, setOptionsSaved] = useState(false)
  // The company's ALEOS merchant account: { merchant, summary }
  const [master, setMaster] = useState(null)
  const [openingMaster, setOpeningMaster] = useState(false)
  // Both lists load one page at a time: { page, totalPages, total, limit } from the server
  const [merchantSearch, setMerchantSearch] = useState('')
  const [merchantPage, setMerchantPage] = useState(1)
  const [merchantPaging, setMerchantPaging] = useState(null)
  const [merchantsVersion, setMerchantsVersion] = useState(0) // bump to reload the current page
  const [loadingMerchants, setLoadingMerchants] = useState(false)
  const [memberPage, setMemberPage] = useState(1)
  const [memberPaging, setMemberPaging] = useState(null)
  const [loadingMembers, setLoadingMembers] = useState(false)
  // Sales team: list (paged like the others) and the "add sales person" form
  const [salesPersons, setSalesPersons] = useState([])
  const [salesSearch, setSalesSearch] = useState('')
  const [salesPage, setSalesPage] = useState(1)
  const [salesPaging, setSalesPaging] = useState(null)
  const [salesVersion, setSalesVersion] = useState(0) // bump to reload the current page
  const [loadingSales, setLoadingSales] = useState(false)
  const [salesForm, setSalesForm] = useState({ name: '', mobile: '' })
  const [savingSales, setSavingSales] = useState(false)
  const [salesAdded, setSalesAdded] = useState('')
  // Payments: Razorpay orders for sign-up payments and recharges, paged like the other lists
  const [paymentOrders, setPaymentOrders] = useState([])
  const [paymentFilter, setPaymentFilter] = useState('all')
  const [paymentSearch, setPaymentSearch] = useState('')
  const [paymentPage, setPaymentPage] = useState(1)
  const [paymentPaging, setPaymentPaging] = useState(null)
  const [paymentSummary, setPaymentSummary] = useState(null)
  const [loadingPayments, setLoadingPayments] = useState(false)
  // Payouts (merchants' reimbursement claims): { pending, paid, rejected } counts for the tab label
  const [payoutCounts, setPayoutCounts] = useState(null)

  // Runs an admin API call; logs out if the login has expired
  const adminApi = useCallback(
    async (path, options) => {
      try {
        return await api(path, { ...options, token: adminToken })
      } catch (err) {
        if (err.status === 401) signOutAdmin()
        throw err
      }
    },
    [adminToken, signOutAdmin],
  )

  const loadStats = useCallback(() => {
    adminApi('/admin/stats').then((d) => setStats(d.stats)).catch((err) => setError(err.message))
  }, [adminApi])

  useEffect(() => {
    if (adminToken) loadStats()
  }, [adminToken, loadStats])

  // How many payout requests wait for review, for the Payouts tab label (the Payouts tab keeps it up to date)
  useEffect(() => {
    if (!adminToken) return
    adminApi('/admin/payouts?status=pending&limit=1')
      .then((d) => setPayoutCounts(d.counts))
      .catch(() => {}) // only the label; the tab itself shows any error
  }, [adminToken, adminApi])

  useEffect(() => {
    if (!adminToken || tab !== 'master') return
    adminApi('/admin/master-merchant')
      .then(setMaster)
      .catch((err) => setError(err.message))
  }, [adminToken, adminApi, tab])

  useEffect(() => {
    if (!adminToken) return
    adminApi('/admin/settings')
      .then((d) => {
        setSettings(d.settings)
        setFeeDraft(String(d.settings.withdrawalFeePercent ?? 0))
        setGstEnabledDraft(!!d.settings.withdrawalGstEnabled)
        setGstDraft(String(d.settings.withdrawalGstPercent ?? 18))
        setClaimMinDraft(String(d.settings.claimMinPoints ?? 10000))
        setClaimDailyDraft(String(d.settings.claimDailyLimit ?? 15000))
        setOptionsDraft((d.settings.signupRechargeOptions || []).map(String))
      })
      .catch((err) => setError(err.message))
  }, [adminToken, adminApi])

  useEffect(() => {
    if (!adminToken) return
    let cancelled = false // ignore a slow answer for a page, filter or search the admin has already left
    // Small delay so we don't search on every keystroke
    const timer = setTimeout(() => {
      const status = merchantFilter === 'all' ? '' : `&status=${merchantFilter}`
      const query = merchantSearch.trim() ? `&search=${encodeURIComponent(merchantSearch.trim())}` : ''
      setLoadingMerchants(true)
      adminApi(`/admin/merchants?page=${merchantPage}&limit=${PAGE_SIZE}${status}${query}`)
        .then((d) => {
          if (cancelled) return
          // The last item on a page was approved/rejected away — step back to the page before
          if (d.merchants.length === 0 && merchantPage > 1) {
            setMerchantPage(merchantPage - 1)
            return
          }
          setMerchants(d.merchants)
          setMerchantPaging(d)
        })
        .catch((err) => !cancelled && setError(err.message))
        .finally(() => !cancelled && setLoadingMerchants(false))
    }, 300)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [adminToken, adminApi, merchantFilter, merchantSearch, merchantPage, merchantsVersion])

  useEffect(() => {
    if (!adminToken) return
    let cancelled = false
    // Small delay so we don't search on every keystroke
    const timer = setTimeout(() => {
      const query = search.trim() ? `&search=${encodeURIComponent(search.trim())}` : ''
      setLoadingMembers(true)
      adminApi(`/admin/members?page=${memberPage}&limit=${PAGE_SIZE}${query}`)
        .then((d) => {
          if (cancelled) return
          setMembers(d.members)
          setMemberPaging(d)
        })
        .catch((err) => !cancelled && setError(err.message))
        .finally(() => !cancelled && setLoadingMembers(false))
    }, 300)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [adminToken, adminApi, search, memberPage])

  useEffect(() => {
    if (!adminToken || tab !== 'sales') return
    let cancelled = false
    // Small delay so we don't search on every keystroke
    const timer = setTimeout(() => {
      const query = salesSearch.trim() ? `&search=${encodeURIComponent(salesSearch.trim())}` : ''
      setLoadingSales(true)
      adminApi(`/admin/sales-persons?page=${salesPage}&limit=${PAGE_SIZE}${query}`)
        .then((d) => {
          if (cancelled) return
          // The last person on a page was removed — step back to the page before
          if (d.salesPersons.length === 0 && salesPage > 1) {
            setSalesPage(salesPage - 1)
            return
          }
          setSalesPersons(d.salesPersons)
          setSalesPaging(d)
        })
        .catch((err) => !cancelled && setError(err.message))
        .finally(() => !cancelled && setLoadingSales(false))
    }, 300)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [adminToken, adminApi, tab, salesSearch, salesPage, salesVersion])

  useEffect(() => {
    if (!adminToken || tab !== 'payments') return
    let cancelled = false
    // Small delay so we don't search on every keystroke
    const timer = setTimeout(() => {
      const status = paymentFilter === 'all' ? '' : `&status=${paymentFilter}`
      const query = paymentSearch.trim() ? `&search=${encodeURIComponent(paymentSearch.trim())}` : ''
      setLoadingPayments(true)
      adminApi(`/admin/payment-orders?page=${paymentPage}&limit=${PAGE_SIZE}${status}${query}`)
        .then((d) => {
          if (cancelled) return
          setPaymentOrders(d.orders)
          setPaymentPaging(d)
          setPaymentSummary(d.summary)
        })
        .catch((err) => !cancelled && setError(err.message))
        .finally(() => !cancelled && setLoadingPayments(false))
    }, 300)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [adminToken, adminApi, tab, paymentFilter, paymentSearch, paymentPage])

  if (!adminToken) {
    return <Navigate to="/admin" replace />
  }

  async function setMerchantStatus(merchant, status) {
    setError('')
    setBusyId(merchant._id)
    try {
      await adminApi(`/admin/merchants/${merchant._id}/status`, { method: 'PATCH', body: { status } })
      // Reload the page so the list and its counts stay right (the merchant may have left this filter)
      setMerchantsVersion((v) => v + 1)
      loadStats()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  // Logs this browser in as the ALEOS master merchant and opens its merchant dashboard in a new tab, leaving the
  // admin panel open here. The tab is opened straight away (browsers block tabs opened after waiting on the
  // server) and pointed at the dashboard once the login is ready; the login is shared with it via localStorage.
  async function openMasterDashboard() {
    setError('')
    const tab = window.open('', '_blank')
    setOpeningMaster(true)
    try {
      const { token } = await adminApi('/admin/master-merchant/session', { method: 'POST' })
      signInMerchant(token)
      if (tab) {
        tab.opener = null // the new tab can't reach back into the admin panel
        tab.location.href = '/merchant/dashboard'
      } else {
        // Pop-ups blocked: fall back to opening it in this tab
        navigate('/merchant/dashboard')
      }
    } catch (err) {
      tab?.close()
      setError(err.message)
    } finally {
      setOpeningMaster(false)
    }
  }

  async function saveSettings(e) {
    e.preventDefault()
    setError('')
    setSettingsSaved(false)
    const percent = Number(feeDraft)
    if (feeDraft === '' || !Number.isFinite(percent) || percent < 0 || percent > 100) {
      setError('Withdrawal fee must be between 0% and 100%.')
      return
    }
    const gstPercent = Number(gstDraft)
    if (gstDraft === '' || !Number.isFinite(gstPercent) || gstPercent < 0 || gstPercent > 100) {
      setError('GST must be between 0% and 100%.')
      return
    }
    setSavingSettings(true)
    try {
      const d = await adminApi('/admin/settings', {
        method: 'PATCH',
        body: { withdrawalFeePercent: percent, withdrawalGstEnabled: gstEnabledDraft, withdrawalGstPercent: gstPercent },
      })
      setSettings(d.settings)
      setFeeDraft(String(d.settings.withdrawalFeePercent))
      setGstEnabledDraft(!!d.settings.withdrawalGstEnabled)
      setGstDraft(String(d.settings.withdrawalGstPercent))
      setSettingsSaved(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setSavingSettings(false)
    }
  }

  async function saveClaimLimits(e) {
    e.preventDefault()
    setError('')
    setLimitsSaved(false)
    const minPoints = Number(claimMinDraft)
    const dailyLimit = Number(claimDailyDraft)
    if (!Number.isInteger(minPoints) || minPoints < 1 || !Number.isInteger(dailyLimit) || dailyLimit < 1) {
      setError('Claim limits must be whole numbers of points, at least 1.')
      return
    }
    if (minPoints > dailyLimit) {
      setError('Minimum claim cannot be more than the daily claim limit.')
      return
    }
    setSavingLimits(true)
    try {
      const d = await adminApi('/admin/settings', {
        method: 'PATCH',
        body: { claimMinPoints: minPoints, claimDailyLimit: dailyLimit },
      })
      setSettings(d.settings)
      setClaimMinDraft(String(d.settings.claimMinPoints))
      setClaimDailyDraft(String(d.settings.claimDailyLimit))
      setLimitsSaved(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setSavingLimits(false)
    }
  }

  async function saveRechargeOptions(e) {
    e.preventDefault()
    setError('')
    setOptionsSaved(false)
    const values = optionsDraft.filter((v) => v.trim() !== '').map(Number)
    if (values.length === 0) {
      setError('Add at least one sign-up recharge amount.')
      return
    }
    if (values.some((v) => !Number.isInteger(v) || v < SIGNUP_RECHARGE_MIN || v > SIGNUP_RECHARGE_MAX)) {
      setError(
        `Each sign-up recharge must be a whole amount from ₹${SIGNUP_RECHARGE_MIN.toLocaleString('en-IN')} to ₹${SIGNUP_RECHARGE_MAX.toLocaleString('en-IN')}.`,
      )
      return
    }
    setSavingOptions(true)
    try {
      const d = await adminApi('/admin/settings', { method: 'PATCH', body: { signupRechargeOptions: values } })
      setSettings(d.settings)
      setOptionsDraft(d.settings.signupRechargeOptions.map(String))
      setOptionsSaved(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setSavingOptions(false)
    }
  }

  async function addSalesPerson(e) {
    e.preventDefault()
    setError('')
    setSalesAdded('')
    const name = salesForm.name.trim()
    const mobile = salesForm.mobile.replace(/\D/g, '')
    if (!name) {
      setError('Enter the sales person’s name.')
      return
    }
    if (!/^\d{10}$/.test(mobile)) {
      setError('Mobile must be a 10-digit number.')
      return
    }
    setSavingSales(true)
    try {
      const d = await adminApi('/admin/sales-persons', { method: 'POST', body: { name, mobile } })
      setSalesForm({ name: '', mobile: '' })
      setSalesAdded(d.salesPerson.name)
      // Newest first, so show page 1 to see them
      setSalesPage(1)
      setSalesVersion((v) => v + 1)
    } catch (err) {
      setError(err.message)
    } finally {
      setSavingSales(false)
    }
  }

  async function removeSalesPerson(person) {
    if (!window.confirm(`Remove ${person.name} (${person.mobile}) from the sales team?`)) return
    setError('')
    setSalesAdded('')
    setBusyId(person._id)
    try {
      await adminApi(`/admin/sales-persons/${person._id}`, { method: 'DELETE' })
      setSalesVersion((v) => v + 1)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  function handleLogout() {
    signOutAdmin()
    navigate('/')
  }

  // Sidebar tabs; `count` shows as a small amber badge (things waiting for review)
  const tabs = [
    { id: 'merchants', label: 'Merchants', icon: 'store', count: stats?.pendingMerchants },
    { id: 'members', label: 'Members', icon: 'users' },
    { id: 'master', label: 'Master Merchant', icon: 'crown' },
    { id: 'payments', label: 'Payments', icon: 'creditCard' },
    { id: 'payouts', label: 'Payouts', icon: 'banknote', count: payoutCounts?.pending },
    { id: 'settings', label: 'Settings', icon: 'settings' },
    { id: 'sales', label: 'Sales', icon: 'trending' },
  ]

  const tabClass = (active) =>
    `flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] font-semibold whitespace-nowrap transition-colors ${
      active ? 'bg-brand-navy text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-brand-navy'
    }`

  const tabButtons = tabs.map((t) => (
    <button key={t.id} className={tabClass(tab === t.id)} onClick={() => setTab(t.id)}>
      <Icon name={t.icon} className="h-4.5 w-4.5 shrink-0" />
      <span className="flex-1">{t.label}</span>
      {t.count > 0 && (
        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-500 px-1.5 text-[10px] leading-none font-bold text-white">
          {t.count}
        </span>
      )}
    </button>
  ))

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Sidebar (laptop / desktop): fixed full-height column */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-slate-200 bg-white md:flex">
        <div className="flex h-16 items-center gap-2 border-b border-slate-200 px-5">
          <img src="/title.png" alt="ALEOS" className="h-7 w-auto" />
          <span className="text-xs font-bold tracking-wider text-slate-400 uppercase">Admin</span>
        </div>
        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">{tabButtons}</nav>
        <div className="border-t border-slate-200 p-3">
          <button
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-semibold text-red-600 hover:bg-red-50"
            onClick={handleLogout}
          >
            <Icon name="logOut" className="h-4.5 w-4.5 shrink-0" />
            Logout
          </button>
        </div>
      </aside>

      {/* Top bar + scrollable tab row (phones) */}
      <div className="sticky top-0 z-30 border-b border-slate-200 bg-white md:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <img src="/title.png" alt="ALEOS" className="h-6 w-auto" />
            <span className="text-xs font-bold tracking-wider text-slate-400 uppercase">Admin</span>
          </div>
          <button className={`${btnDanger} px-3 py-1.5 text-xs`} onClick={handleLogout}>
            Logout
          </button>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-2">{tabButtons}</nav>
      </div>

      <main className="px-4 py-6 sm:px-6 md:ml-60 lg:px-8">
      <h2 className="mt-0 mb-2.5 text-xl font-semibold text-brand-blue">Admin Monitoring Panel</h2>

      <div className={infoBoxAdminClass}>
        <Icon name="chart" className={inlineIconClass} />
        Review merchant applications, and view members, points issued, spending and referrals.
      </div>

      {error && <div className={errorBoxClass}>{error}</div>}

      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label="Members" value={stats?.totalMembers ?? '–'} />
        <StatTile label="Points Issued" value={stats ? `${stats.networkTotalPoints} pts` : '–'} tone="green" />
        <StatTile label="Merchants" value={stats?.totalMerchants ?? '–'} />
        <StatTile label="Pending Approval" value={stats?.pendingMerchants ?? '–'} tone="amber" />
      </div>

      {tab === 'merchants' ? (
        <>
          <input
            type="search"
            placeholder="Search by business, owner, city, email, mobile or Merchant ID"
            value={merchantSearch}
            onChange={(e) => {
              setMerchantSearch(e.target.value)
              setMerchantPage(1)
            }}
            className={`${inputClass} mb-3`}
          />

          <div className="mb-3 flex flex-wrap gap-2">
            {merchantFilters.map((f) => (
              <button
                key={f}
                onClick={() => {
                  setMerchantFilter(f)
                  setMerchantPage(1)
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                  merchantFilter === f
                    ? 'bg-brand-navy text-white'
                    : 'bg-brand-light text-brand-navy hover:bg-brand-blue/20'
                }`}
              >
                {f}
                {f === 'pending' && stats?.pendingMerchants > 0 && (
                  <span className="flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] leading-none font-bold text-white">
                    {stats.pendingMerchants}
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className={`overflow-x-auto transition-opacity ${loadingMerchants ? 'opacity-50' : ''}`}>
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr>
                  <th className={thClass}>Business</th>
                  <th className={thClass}>Category</th>
                  <th className={thClass}>Applied</th>
                  <th className={`${thClass} text-right`}>Wallet Points</th>
                  <th className={thClass}>Status</th>
                  <th className={`${thClass} text-right`}>Action</th>
                </tr>
              </thead>
              <tbody>
                {merchants.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-2.5 py-5 text-center text-slate-500">
                      {loadingMerchants
                        ? 'Loading…'
                        : merchantSearch.trim()
                          ? `No ${merchantFilter === 'all' ? '' : `${merchantFilter} `}merchants match “${merchantSearch.trim()}”.`
                          : `No ${merchantFilter === 'all' ? '' : merchantFilter} merchants.`}
                    </td>
                  </tr>
                ) : (
                  merchants.map((m) => (
                    <tr key={m._id}>
                      <td className={tdClass}>
                        <span className="block font-bold text-slate-900">
                          {m.businessName}
                          {m.isMaster && (
                            <span className="ml-1.5 rounded-md bg-brand-light px-1.5 py-0.5 text-[10px] font-bold uppercase text-brand-navy">
                              Master
                            </span>
                          )}
                        </span>
                        {m.merchantId && (
                          <span className="block font-mono text-xs font-bold tracking-wider text-brand-blue">
                            {m.merchantId}
                          </span>
                        )}
                        <span className="block text-xs text-slate-500">
                          {m.ownerName}
                          {m.city ? ` · ${m.city}` : ''}
                        </span>
                        <Link
                          to={`/admin/merchants/${m._id}`}
                          className="mt-1 inline-block text-xs font-semibold text-brand-blue hover:underline"
                        >
                          View Profile →
                        </Link>
                      </td>
                      <td className={`${tdClass} text-slate-600`}>{m.category}</td>
                      <td className={`${tdClass} text-slate-500 whitespace-nowrap`}>
                        {formatDate(m.createdAt)}
                        <span className="block text-xs">{formatTimeIST(m.createdAt)}</span>
                      </td>
                      <td className={`${tdClass} text-right whitespace-nowrap`}>
                        <span className={badgePointsClass}>{(m.walletBalance ?? 0).toLocaleString('en-IN')} pts</span>
                        <span className="mt-1 block text-xs text-slate-500">{m.discountPercent ?? 10}% discount</span>
                      </td>
                      <td className={tdClass}>
                        <span className={`rounded-md px-2 py-1 text-xs font-bold capitalize ${statusBadge[m.status]}`}>
                          {m.status}
                        </span>
                      </td>
                      <td className={`${tdClass} text-right whitespace-nowrap`}>
                        {m.isMaster && <span className="text-xs text-slate-400">Always approved</span>}
                        {!m.isMaster && m.status !== 'approved' && (
                          <button
                            className={`${btnSuccess} px-2.5 py-1 text-xs`}
                            disabled={busyId === m._id}
                            onClick={() => setMerchantStatus(m, 'approved')}
                          >
                            Approve
                          </button>
                        )}
                        {!m.isMaster && m.status !== 'rejected' && (
                          <button
                            className={`${btnBase} ml-1.5 bg-red-100 px-2.5 py-1 text-xs text-red-700`}
                            disabled={busyId === m._id}
                            onClick={() => setMerchantStatus(m, 'rejected')}
                          >
                            Reject
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {merchantPaging && (
            <Pagination
              label="Merchant list pages"
              page={merchantPaging.page}
              totalPages={merchantPaging.totalPages}
              total={merchantPaging.total}
              limit={merchantPaging.limit}
              disabled={loadingMerchants}
              onChange={setMerchantPage}
            />
          )}
        </>
      ) : tab === 'members' ? (
        <>
          <input
            type="search"
            placeholder="Search by name, email, mobile or referral code"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setMemberPage(1)
            }}
            className={inputClass}
          />
          <div className={`overflow-x-auto transition-opacity ${loadingMembers ? 'opacity-50' : ''}`}>
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr>
                  <th className={thClass}>Member</th>
                  <th className={thClass}>Contact</th>
                  <th className={thClass}>Own Code</th>
                  <th className={thClass}>Referred By</th>
                  <th className={`${thClass} text-right`}>Total Spend</th>
                  <th className={`${thClass} text-right`}>Points</th>
                </tr>
              </thead>
              <tbody>
                {members.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-2.5 py-5 text-center text-slate-500">
                      {loadingMembers
                        ? 'Loading…'
                        : search.trim()
                          ? `No members match “${search.trim()}”.`
                          : 'No members yet.'}
                    </td>
                  </tr>
                ) : (
                  members.map((m) => (
                    <tr key={m._id}>
                      <td className={tdClass}>
                        <span className="block font-bold text-slate-900">
                          {m.name || <span className="font-normal italic text-slate-400">No name yet</span>}
                        </span>
                        <span className="text-xs text-slate-500">Joined {formatDate(m.createdAt)}</span>
                        <Link
                          to={`/admin/members/${m._id}`}
                          className="mt-1 block text-xs font-semibold text-brand-blue hover:underline"
                        >
                          View Profile →
                        </Link>
                      </td>
                      <td className={`${tdClass} text-xs text-slate-600`}>
                        {m.email}
                        <br />
                        {m.mobile}
                        {(m.address || m.pincode) && (
                          <span className="block text-xs text-slate-500">
                            {[m.address, m.pincode].filter(Boolean).join(' – ')}
                          </span>
                        )}
                      </td>
                      <td className={`${tdClass} font-mono text-xs`}>{m.referralCode}</td>
                      <td className={`${tdClass} font-mono text-xs text-slate-500`}>{m.referredBy}</td>
                      <td className={`${tdClass} text-right font-semibold`}>₹{m.totalSpent.toLocaleString('en-IN')}</td>
                      <td className={`${tdClass} text-right`}>
                        <span className={badgePointsClass}>{m.totalPoints} pts</span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {memberPaging && (
            <Pagination
              label="Member list pages"
              page={memberPaging.page}
              totalPages={memberPaging.totalPages}
              total={memberPaging.total}
              limit={memberPaging.limit}
              disabled={loadingMembers}
              onChange={setMemberPage}
            />
          )}
        </>
      ) : tab === 'master' ? (
        <div className="max-w-2xl rounded-xl border border-brand-blue/30 bg-brand-light/50 p-4">
          <PanelTitle icon="crown" className="mt-0 mb-1">
            ALEOS Master Merchant
          </PanelTitle>
          <p className="mt-0 mb-4 text-[13px] text-slate-500">
            The company’s own merchant account. Use it like any merchant — give points to members, recharge its wallet,
            set its discount and share its referral code. Members who join with code{' '}
            <span className="font-mono font-bold">ALEOS</span> count as its referrals.
          </p>
          {!master ? (
            <p className="text-sm text-slate-500">Loading…</p>
          ) : (
            <>
              <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatTile label="Merchant ID" value={master.merchant.merchantId} />
                <StatTile label="Wallet" value={`${(master.merchant.walletBalance ?? 0).toLocaleString('en-IN')} pts`} tone="green" />
                <StatTile label="Points Given" value={`${master.summary.pointsGiven.toLocaleString('en-IN')} pts`} />
                <StatTile label="Referrals" value={master.summary.referrals} />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className={`${btnBase} bg-brand-navy text-white`}
                  disabled={openingMaster}
                  onClick={openMasterDashboard}
                >
                  {openingMaster ? 'Opening…' : 'Open Master Merchant Dashboard ↗'}
                </button>
                <Link
                  to={`/admin/merchants/${master.merchant._id}`}
                  className={`${btnBase} bg-white text-brand-navy ring-1 ring-brand-blue/30`}
                >
                  View Profile
                </Link>
              </div>
            </>
          )}
        </div>
      ) : tab === 'payouts' ? (
        <AdminPayouts adminApi={adminApi} onCountsChange={setPayoutCounts} />
      ) : tab === 'payments' ? (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label="Payments Received" value={paymentSummary?.paidCount ?? '–'} tone="green" />
            <StatTile label="Amount Collected" value={paymentSummary ? rupees(paymentSummary.paidAmount) : '–'} tone="green" />
            <StatTile label="GST Collected" value={paymentSummary ? rupees(paymentSummary.paidGst) : '–'} />
            <StatTile label="Not Paid" value={paymentSummary?.unpaidCount ?? '–'} tone="amber" />
          </div>

          <input
            type="search"
            placeholder="Search by email, business, Merchant ID, or Razorpay order / payment id"
            value={paymentSearch}
            onChange={(e) => {
              setPaymentSearch(e.target.value)
              setPaymentPage(1)
            }}
            className={`${inputClass} mb-3`}
          />

          <div className="mb-3 flex flex-wrap gap-2">
            {paymentFilters.map((f) => (
              <button
                key={f.value}
                onClick={() => {
                  setPaymentFilter(f.value)
                  setPaymentPage(1)
                }}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  paymentFilter === f.value
                    ? 'bg-brand-navy text-white'
                    : 'bg-brand-light text-brand-navy hover:bg-brand-blue/20'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className={`overflow-x-auto transition-opacity ${loadingPayments ? 'opacity-50' : ''}`}>
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr>
                  <th className={thClass}>Date</th>
                  <th className={thClass}>Paid By</th>
                  <th className={thClass}>Type</th>
                  <th className={`${thClass} text-right`}>Amount</th>
                  <th className={thClass}>Status</th>
                  <th className={thClass}>Razorpay</th>
                </tr>
              </thead>
              <tbody>
                {paymentOrders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-2.5 py-5 text-center text-slate-500">
                      {loadingPayments
                        ? 'Loading…'
                        : paymentSearch.trim()
                          ? `No payments match “${paymentSearch.trim()}”.`
                          : 'No payments yet.'}
                    </td>
                  </tr>
                ) : (
                  paymentOrders.map((o) => (
                    <tr key={o._id}>
                      <td className={`${tdClass} text-slate-500 whitespace-nowrap`}>
                        {formatDate(o.createdAt)}
                        <span className="block text-xs">{formatTimeIST(o.createdAt)}</span>
                      </td>
                      <td className={tdClass}>
                        {o.merchant ? (
                          <>
                            <span className="block font-bold text-slate-900">{o.merchant.businessName}</span>
                            {o.merchant.merchantId && (
                              <span className="block font-mono text-xs font-bold tracking-wider text-brand-blue">
                                {o.merchant.merchantId}
                              </span>
                            )}
                            <span className="block text-xs text-slate-500">{o.email}</span>
                            <Link
                              to={`/admin/merchants/${o.merchant._id}`}
                              className="mt-1 inline-block text-xs font-semibold text-brand-blue hover:underline"
                            >
                              View Profile →
                            </Link>
                          </>
                        ) : (
                          <>
                            <span className="block font-semibold text-slate-900">{o.email}</span>
                            <span className="block text-xs text-slate-500">
                              {o.status === 'paid' ? 'Paid — application not submitted yet' : 'Not registered'}
                            </span>
                          </>
                        )}
                      </td>
                      <td className={`${tdClass} text-slate-600 whitespace-nowrap`}>
                        {o.kind === 'signup' ? 'Sign-up top-up' : 'Recharge'}
                        <span className="block text-xs text-slate-500">{(o.points ?? 0).toLocaleString('en-IN')} pts</span>
                      </td>
                      <td className={`${tdClass} text-right whitespace-nowrap`}>
                        <span className="font-semibold text-slate-900">{rupees(o.amount)}</span>
                        <span className="block text-xs text-slate-500">
                          {rupees(o.rechargeAmount)} + {rupees(o.gst)} GST
                        </span>
                      </td>
                      <td className={tdClass}>
                        <span
                          className={`rounded-md px-2 py-1 text-xs font-bold whitespace-nowrap ${
                            o.status === 'paid' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {o.status === 'paid' ? 'Paid' : 'Not paid'}
                        </span>
                      </td>
                      <td className={`${tdClass} font-mono text-[11px] text-slate-500`}>
                        {o.razorpayPaymentId && <span className="block text-slate-700">{o.razorpayPaymentId}</span>}
                        <span className="block">{o.razorpayOrderId}</span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {paymentPaging && (
            <Pagination
              label="Payment list pages"
              page={paymentPaging.page}
              totalPages={paymentPaging.totalPages}
              total={paymentPaging.total}
              limit={paymentPaging.limit}
              disabled={loadingPayments}
              onChange={setPaymentPage}
            />
          )}
        </>
      ) : tab === 'sales' ? (
        <>
          <div className="mb-5 max-w-2xl rounded-xl border border-slate-200 bg-slate-50 p-4">
            <PanelTitle icon="users" className="mt-0 mb-1">
              Add Sales Person
            </PanelTitle>
            <p className="mt-0 mb-3 text-[13px] text-slate-500">Register a member of the ALEOS sales team.</p>
            {salesAdded && (
              <div className={`${infoBoxAdminClass} mb-3`}>
                <Icon name="checkCircle" className={inlineIconClass} />
                {salesAdded} added to the sales team.
              </div>
            )}
            <form onSubmit={addSalesPerson} className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
              <input
                type="text"
                placeholder="Full name"
                maxLength={100}
                value={salesForm.name}
                onChange={(e) => setSalesForm((f) => ({ ...f, name: e.target.value }))}
                className={`${inputClass.replace('mb-4 ', '')} min-w-0 flex-1`}
              />
              <input
                type="tel"
                inputMode="numeric"
                placeholder="10-digit mobile"
                maxLength={10}
                value={salesForm.mobile}
                onChange={(e) => setSalesForm((f) => ({ ...f, mobile: e.target.value.replace(/\D/g, '') }))}
                className={`${inputClass.replace('mb-4 ', '')} min-w-0 sm:w-44`}
              />
              <button
                type="submit"
                className={`${btnBase} bg-brand-navy text-white whitespace-nowrap`}
                disabled={savingSales}
              >
                {savingSales ? 'Adding…' : 'Add'}
              </button>
            </form>
          </div>

          <input
            type="search"
            placeholder="Search by name or mobile"
            value={salesSearch}
            onChange={(e) => {
              setSalesSearch(e.target.value)
              setSalesPage(1)
            }}
            className={inputClass}
          />
          <div className={`overflow-x-auto transition-opacity ${loadingSales ? 'opacity-50' : ''}`}>
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr>
                  <th className={thClass}>Name</th>
                  <th className={thClass}>Mobile</th>
                  <th className={thClass}>Added</th>
                  <th className={`${thClass} text-right`}>Action</th>
                </tr>
              </thead>
              <tbody>
                {salesPersons.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-2.5 py-5 text-center text-slate-500">
                      {loadingSales
                        ? 'Loading…'
                        : salesSearch.trim()
                          ? `No sales persons match “${salesSearch.trim()}”.`
                          : 'No sales persons yet.'}
                    </td>
                  </tr>
                ) : (
                  salesPersons.map((p) => (
                    <tr key={p._id}>
                      <td className={`${tdClass} font-bold text-slate-900`}>{p.name}</td>
                      <td className={`${tdClass} text-slate-600`}>
                        <a href={`tel:${p.mobile}`} className="hover:underline">
                          {p.mobile}
                        </a>
                      </td>
                      <td className={`${tdClass} text-slate-500 whitespace-nowrap`}>
                        {formatDate(p.createdAt)}
                        <span className="block text-xs">{formatTimeIST(p.createdAt)}</span>
                      </td>
                      <td className={`${tdClass} text-right`}>
                        <button
                          className={`${btnBase} bg-red-100 px-2.5 py-1 text-xs text-red-700`}
                          disabled={busyId === p._id}
                          onClick={() => removeSalesPerson(p)}
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {salesPaging && (
            <Pagination
              label="Sales person list pages"
              page={salesPaging.page}
              totalPages={salesPaging.totalPages}
              total={salesPaging.total}
              limit={salesPaging.limit}
              disabled={loadingSales}
              onChange={setSalesPage}
            />
          )}
        </>
      ) : (
        <div className="max-w-lg rounded-xl border border-slate-200 bg-slate-50 p-4">
          <PanelTitle icon="banknote" className="mt-0 mb-1">
            Merchant Withdrawal Fee
          </PanelTitle>
          <p className="mt-0 mb-3 text-[13px] text-slate-500">
            % kept from every merchant withdrawal, with GST on that fee if switched on. Changes apply to new
            withdrawals only.
          </p>
          {settingsSaved && (
            <div className={`${infoBoxAdminClass} mb-3`}>
              <Icon name="checkCircle" className={inlineIconClass} />
              Withdrawal fee set to {settings.withdrawalFeePercent}%
              {settings.withdrawalGstEnabled ? `, plus ${settings.withdrawalGstPercent}% GST on the fee` : ', no GST'}.
            </div>
          )}
          <form onSubmit={saveSettings}>
            <label className="mb-3 block text-[13px] text-slate-600">
              Withdrawal fee (%)
              <input
                type="number"
                inputMode="decimal"
                min="0"
                max="100"
                step="0.01"
                value={feeDraft}
                onChange={(e) => {
                  setFeeDraft(e.target.value)
                  setSettingsSaved(false)
                }}
                className={`${inputClass.replace('mb-4 ', '')} mt-1 w-full`}
              />
            </label>

            <label className="mb-2 flex cursor-pointer items-center gap-2 text-[13px] font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={gstEnabledDraft}
                onChange={(e) => {
                  setGstEnabledDraft(e.target.checked)
                  setSettingsSaved(false)
                }}
                className="h-4 w-4 accent-brand-navy"
              />
              Charge GST on the withdrawal fee
            </label>
            <label className={`mb-3 block text-[13px] text-slate-600 ${gstEnabledDraft ? '' : 'opacity-50'}`}>
              GST on the fee (%)
              <input
                type="number"
                inputMode="decimal"
                min="0"
                max="100"
                step="0.01"
                value={gstDraft}
                disabled={!gstEnabledDraft}
                onChange={(e) => {
                  setGstDraft(e.target.value)
                  setSettingsSaved(false)
                }}
                className={`${inputClass.replace('mb-4 ', '')} mt-1 w-full`}
              />
            </label>

            {(() => {
              // Worked example from what's typed: same maths as the server (to the paisa)
              const feePct = Math.max(0, Number(feeDraft) || 0)
              const gstPct = gstEnabledDraft ? Math.max(0, Number(gstDraft) || 0) : 0
              const example = 10000
              const fee = Math.round(example * feePct) / 100
              const gst = Math.round(fee * gstPct) / 100
              const total = Math.round((fee + gst) * 100) / 100
              return (
                <div className="mb-3 rounded-lg border border-slate-200 bg-white p-3 text-[13px] text-slate-600">
                  <div className="mb-1 font-semibold text-slate-800">For ex {rupees(example)} withdrawal:</div>
                  <div className="flex justify-between">
                    <span>Withdrawal fee ({feePct}%)</span>
                    <span>{rupees(fee)}</span>
                  </div>
                  {gstEnabledDraft && (
                    <div className="flex justify-between">
                      <span>
                        GST ({gstPct}% on {rupees(fee)})
                      </span>
                      <span>{rupees(gst)}</span>
                    </div>
                  )}
                  <div className="mt-1 flex justify-between border-t border-slate-100 pt-1 font-semibold text-slate-800">
                    <span>Total deductions</span>
                    <span>{rupees(total)}</span>
                  </div>
                  <div className="flex justify-between text-green-700">
                    <span>Sent to their bank</span>
                    <span>{rupees(example - total)}</span>
                  </div>
                </div>
              )
            })()}

            <button type="submit" className={`${btnBase} bg-brand-navy text-white whitespace-nowrap`} disabled={savingSettings}>
              {savingSettings ? 'Saving…' : 'Save'}
            </button>
          </form>
        </div>
      )}

      {tab === 'settings' && (
        <div className="mt-4 max-w-lg rounded-xl border border-slate-200 bg-slate-50 p-4">
          <PanelTitle icon="banknote" className="mt-0 mb-1">
            Reimbursement Claim Limits
          </PanelTitle>
          <p className="mt-0 mb-3 text-[13px] text-slate-500">
            Each claim must be at least the minimum, and a merchant can claim at most the daily limit per day (Indian
            time; rejected claims don’t count). Changes apply to new claims only.
          </p>
          {limitsSaved && (
            <div className={`${infoBoxAdminClass} mb-3`}>
              <Icon name="checkCircle" className={inlineIconClass} />
              Claims now {settings.claimMinPoints.toLocaleString('en-IN')} pts minimum, up to{' '}
              {settings.claimDailyLimit.toLocaleString('en-IN')} pts per day.
            </div>
          )}
          <form onSubmit={saveClaimLimits}>
            <div className="mb-3 grid grid-cols-2 gap-2">
              <label className="text-[13px] text-slate-600">
                Minimum per claim (pts)
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  step="1"
                  value={claimMinDraft}
                  onChange={(e) => {
                    setClaimMinDraft(e.target.value)
                    setLimitsSaved(false)
                  }}
                  className={`${inputClass.replace('mb-4 ', '')} mt-1 w-full`}
                />
              </label>
              <label className="text-[13px] text-slate-600">
                Maximum per day (pts)
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  step="1"
                  value={claimDailyDraft}
                  onChange={(e) => {
                    setClaimDailyDraft(e.target.value)
                    setLimitsSaved(false)
                  }}
                  className={`${inputClass.replace('mb-4 ', '')} mt-1 w-full`}
                />
              </label>
            </div>
            <button type="submit" className={`${btnBase} bg-brand-navy text-white whitespace-nowrap`} disabled={savingLimits}>
              {savingLimits ? 'Saving…' : 'Save Limits'}
            </button>
          </form>
        </div>
      )}

      {tab === 'settings' && (
        <div className="mt-4 max-w-lg rounded-xl border border-slate-200 bg-slate-50 p-4">
          <PanelTitle icon="coins" className="mt-0 mb-1">
            Sign-up Recharge Options
          </PanelTitle>
          <p className="mt-0 mb-3 text-[13px] text-slate-500">
            The amounts a new merchant can choose from at sign-up. They get 1 point for every ₹1 (₹2,000 = 2,000
            points), plus 18% GST on top. Up to {SIGNUP_RECHARGE_MAX_OPTIONS} amounts, each
            from ₹{SIGNUP_RECHARGE_MIN.toLocaleString('en-IN')} to ₹{SIGNUP_RECHARGE_MAX.toLocaleString('en-IN')}.
          </p>
          {optionsSaved && (
            <div className={`${infoBoxAdminClass} mb-3`}>
              <Icon name="checkCircle" className={inlineIconClass} />
              Sign-up options updated:{' '}
              {settings.signupRechargeOptions.map((v) => `₹${v.toLocaleString('en-IN')}`).join(', ')}.
            </div>
          )}
          <form onSubmit={saveRechargeOptions}>
            <div className="mb-3 space-y-2">
              {optionsDraft.map((value, i) => {
                const points = Number(value)
                return (
                  <div key={i} className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-500">₹</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={SIGNUP_RECHARGE_MIN}
                      max={SIGNUP_RECHARGE_MAX}
                      step="1"
                      aria-label={`Sign-up recharge amount ${i + 1}`}
                      value={value}
                      onChange={(e) => {
                        const next = [...optionsDraft]
                        next[i] = e.target.value
                        setOptionsDraft(next)
                        setOptionsSaved(false)
                      }}
                      className={`${inputClass.replace('mb-4 ', '')} min-w-0 flex-1`}
                    />
                    <span className="w-24 shrink-0 text-right text-xs text-slate-500">
                      = {Number.isInteger(points) && points > 0 ? points.toLocaleString('en-IN') : '—'} pts
                    </span>
                    <button
                      type="button"
                      className={`${btnBase} border border-slate-200 bg-white px-3 text-slate-600`}
                      disabled={optionsDraft.length <= 1}
                      aria-label={`Remove amount ${i + 1}`}
                      onClick={() => {
                        setOptionsDraft(optionsDraft.filter((_, j) => j !== i))
                        setOptionsSaved(false)
                      }}
                    >
                      ✕
                    </button>
                  </div>
                )
              })}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={`${btnBase} border border-slate-200 bg-white text-brand-navy`}
                disabled={optionsDraft.length >= SIGNUP_RECHARGE_MAX_OPTIONS}
                onClick={() => {
                  setOptionsDraft([...optionsDraft, ''])
                  setOptionsSaved(false)
                }}
              >
                + Add amount
              </button>
              <button
                type="submit"
                className={`${btnBase} bg-brand-navy text-white whitespace-nowrap`}
                disabled={savingOptions}
              >
                {savingOptions ? 'Saving…' : 'Save options'}
              </button>
            </div>
          </form>
        </div>
      )}

      {tab === 'settings' && <AdminLegalPages adminApi={adminApi} />}
      </main>
    </div>
  )
}
