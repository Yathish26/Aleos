import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { formatDate, formatTimeIST } from '../api'
import Icon, { inlineIconClass } from './Icon'
import Pagination from './Pagination'
import { btnBase, btnDanger, btnSecondary, btnSuccess, errorBoxClass, infoBoxSuccessClass, inputClass, tdClass, thClass } from './ui'

// Admin "Payouts": merchants' marketing reimbursement claims. A claim arrives as a pending request with its points
// reserved on the merchant's account. Approve & Settle once the bank transfer is done (the points leave the
// merchant's credits); Reject with a reason (the points are released). The merchant is emailed either way.
//
// adminApi(path, options): the admin dashboard's API helper (logs out on an expired login)
// onCountsChange(counts): told the { pending, paid, rejected } counts whenever they're loaded, for the tab label

const PAGE_SIZE = 20
const rupees = (n) => `₹${(n ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const pts = (n) => `${(n ?? 0).toLocaleString('en-IN')} pts`

const filters = [
  { value: 'pending', label: 'Pending' },
  { value: 'paid', label: 'Settled' },
  { value: 'rejected', label: 'Rejected' },
]

function Tile({ label, value, tone }) {
  const tones = {
    amber: 'border-amber-200 bg-amber-50 text-amber-700',
    green: 'border-green-200 bg-green-50 text-green-700',
    red: 'border-red-200 bg-red-50 text-red-600',
  }
  return (
    <div className={`rounded-2xl border p-4 text-center ${tones[tone]}`}>
      <div className="text-xs font-bold uppercase text-slate-500">{label}</div>
      <div className="text-2xl font-extrabold">{value}</div>
    </div>
  )
}

// A bank detail the admin copies into their banking app
function CopyValue({ label, value }) {
  const [copied, setCopied] = useState(false)
  if (!value) return null
  return (
    <span className="flex items-center gap-1.5">
      <span className="text-slate-500">{label}</span>
      <span className="font-mono font-semibold text-slate-900">{value}</span>
      <button
        type="button"
        className="text-[11px] font-semibold text-brand-blue hover:underline"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value)
            setCopied(true)
            setTimeout(() => setCopied(false), 1500)
          } catch {
            // Clipboard blocked: the value is on screen to copy by hand
          }
        }}
      >
        {copied ? 'Copied' : 'Copy'}
      </button>
    </span>
  )
}

export default function AdminPayouts({ adminApi, onCountsChange }) {
  const [status, setStatus] = useState('pending')
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [version, setVersion] = useState(0) // bump to reload
  // Loading = the list on screen isn't the one asked for yet
  const requestKey = `${status}|${page}|${version}`
  const [loadedKey, setLoadedKey] = useState(null)
  const loading = loadedKey !== requestKey
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  // The request being approved or rejected: { id, mode: 'approve' | 'reject', text }
  const [acting, setActing] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    const key = `${status}|${page}|${version}`
    adminApi(`/admin/payouts?status=${status}&page=${page}&limit=${PAGE_SIZE}`)
      .then((d) => {
        if (cancelled) return
        setData(d)
        onCountsChange?.(d.counts)
      })
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoadedKey(key))
    return () => {
      cancelled = true
    }
  }, [adminApi, status, page, version, onCountsChange])

  function pick(next) {
    setStatus(next)
    setPage(1)
    setActing(null)
    setNotice('')
  }

  async function submit(payout) {
    setError('')
    if (acting.mode === 'reject' && !acting.text.trim()) {
      setError('Please give a reason — the merchant sees it in their email.')
      return
    }
    setBusy(true)
    try {
      const res = await adminApi(`/admin/payouts/${payout._id}/${acting.mode}`, {
        method: 'POST',
        body: acting.mode === 'approve' ? { reference: acting.text.trim() } : { reason: acting.text.trim() },
      })
      const name = res.payout.merchant?.businessName || 'the merchant'
      setNotice(
        acting.mode === 'approve'
          ? `Settled ${rupees(res.payout.amount)} to ${name}. ${pts(res.payout.points)} taken from their credits and they've been emailed.`
          : `Rejected ${name}'s claim of ${pts(res.payout.points)}. The points are available to them again and they've been emailed.`,
      )
      setActing(null)
      setVersion((v) => v + 1)
    } catch (err) {
      setError(err.message)
      if (err.status === 409) setVersion((v) => v + 1) // handled elsewhere meanwhile: show the latest
    } finally {
      setBusy(false)
    }
  }

  const payouts = data?.payouts ?? []
  const counts = data?.counts

  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile label="Pending Requests" value={counts?.pending ?? '–'} tone="amber" />
        <Tile label="To Transfer" value={data ? rupees(data.pending.amount) : '–'} tone="amber" />
        <Tile label="Settled" value={counts?.paid ?? '–'} tone="green" />
        <Tile label="Rejected" value={counts?.rejected ?? '–'} tone="red" />
      </div>

      <div className="mb-3 flex flex-wrap gap-2">
        {filters.map((f) => (
          <button
            key={f.value}
            onClick={() => pick(f.value)}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              status === f.value ? 'bg-brand-navy text-white' : 'bg-brand-light text-brand-navy hover:bg-brand-blue/20'
            }`}
          >
            {f.label}
            {counts?.[f.value] ? ` (${counts[f.value]})` : ''}
          </button>
        ))}
      </div>

      {status === 'pending' && (
        <p className="mt-0 mb-3 text-xs text-slate-500">
          Oldest first. Transfer the amount to the bank account shown, then press <strong>Approve &amp; Settle</strong> —
          the points leave the merchant’s credits and they get an email.
        </p>
      )}
      {error && <div className={errorBoxClass}>{error}</div>}
      {notice && (
        <div className={infoBoxSuccessClass}>
          <Icon name="checkCircle" className={inlineIconClass} />
          {notice}
        </div>
      )}

      <div className={`overflow-x-auto transition-opacity ${loading && data ? 'opacity-50' : ''}`}>
        <table className="w-full border-collapse text-left text-[13px]">
          <thead>
            <tr>
              <th className={thClass}>Requested</th>
              <th className={thClass}>Merchant</th>
              <th className={thClass}>Pay To</th>
              <th className={`${thClass} text-right`}>Claim</th>
              <th className={thClass}>{status === 'pending' ? 'Action' : 'Outcome'}</th>
            </tr>
          </thead>
          <tbody>
            {payouts.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-2.5 py-5 text-center text-slate-500">
                  {!data || loading
                    ? 'Loading…'
                    : status === 'pending'
                      ? 'No payout requests waiting. 🎉'
                      : `No ${status === 'paid' ? 'settled' : 'rejected'} payouts yet.`}
                </td>
              </tr>
            ) : (
              payouts.map((p) => {
                const m = p.merchant
                const isActing = acting?.id === p._id
                return (
                  <tr key={p._id} className="align-top">
                    <td className={`${tdClass} whitespace-nowrap text-slate-500`}>
                      {formatDate(p.createdAt)}
                      <span className="block text-xs">{formatTimeIST(p.createdAt)}</span>
                    </td>
                    <td className={tdClass}>
                      {m ? (
                        <>
                          <span className="block font-bold text-slate-900">{m.businessName}</span>
                          {m.merchantId && (
                            <span className="block font-mono text-xs font-bold tracking-wider text-brand-blue">{m.merchantId}</span>
                          )}
                          <span className="block text-xs text-slate-500">{m.email}</span>
                          {status === 'pending' && (
                            <span className="block text-xs text-slate-500">
                              Credits {pts(m.walletBalance)}
                              {m.walletOnHold ? ` · ${pts(m.walletOnHold)} reserved` : ''}
                            </span>
                          )}
                          <Link
                            to={`/admin/merchants/${m._id}`}
                            className="mt-1 inline-block text-xs font-semibold text-brand-blue hover:underline"
                          >
                            View Profile →
                          </Link>
                        </>
                      ) : (
                        <span className="text-slate-400">Removed merchant</span>
                      )}
                    </td>
                    <td className={`${tdClass} text-xs`}>
                      <span className="block font-semibold text-slate-900">{p.accountHolderName || '—'}</span>
                      <span className="block text-slate-600">{p.bankName}</span>
                      <CopyValue label="A/c" value={p.accountNumber || (p.accountLast4 && `··${p.accountLast4}`)} />
                      <CopyValue label="IFSC" value={p.ifsc} />
                    </td>
                    <td className={`${tdClass} text-right whitespace-nowrap`}>
                      <span className="block text-base font-extrabold text-slate-900">{rupees(p.amount)}</span>
                      <span className="block text-xs text-slate-500">
                        {pts(p.points)} − {rupees(p.fee)} ({p.feePercent ?? 0}%)
                      </span>
                      {p.gst > 0 && (
                        <span className="block text-xs text-slate-500">
                          − {rupees(p.gst)} GST ({p.gstPercent}%)
                        </span>
                      )}
                    </td>
                    <td className={`${tdClass} min-w-56`}>
                      {status === 'pending' && !isActing && (
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            className={`${btnSuccess} px-3 py-1.5 text-xs`}
                            onClick={() => {
                              setError('')
                              setNotice('')
                              setActing({ id: p._id, mode: 'approve', text: '' })
                            }}
                          >
                            Approve &amp; Settle
                          </button>
                          <button
                            className={`${btnBase} bg-red-50 px-3 py-1.5 text-xs text-red-600 hover:bg-red-100`}
                            onClick={() => {
                              setError('')
                              setNotice('')
                              setActing({ id: p._id, mode: 'reject', text: '' })
                            }}
                          >
                            Reject
                          </button>
                        </div>
                      )}
                      {status === 'pending' && isActing && (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault()
                            submit(p)
                          }}
                        >
                          {acting.mode === 'approve' ? (
                            <>
                              <label className="mb-1 block text-xs font-semibold text-slate-700">
                                Bank transfer reference / UTR (optional)
                              </label>
                              <input
                                type="text"
                                maxLength={100}
                                value={acting.text}
                                onChange={(e) => setActing((a) => ({ ...a, text: e.target.value }))}
                                placeholder="e.g. UTR 4123 5678 9012"
                                className={`${inputClass} mb-2`}
                                autoFocus
                              />
                              <p className="mt-0 mb-2 text-xs text-slate-500">
                                Confirms {rupees(p.amount)} was sent. {pts(p.points)} will leave the merchant’s credits.
                              </p>
                            </>
                          ) : (
                            <>
                              <label className="mb-1 block text-xs font-semibold text-slate-700">
                                Reason (sent to the merchant)
                              </label>
                              <textarea
                                rows={2}
                                maxLength={500}
                                value={acting.text}
                                onChange={(e) => setActing((a) => ({ ...a, text: e.target.value }))}
                                placeholder="e.g. Bank account details don't match the business"
                                className={`${inputClass} mb-2 resize-y`}
                                autoFocus
                              />
                            </>
                          )}
                          <div className="flex gap-1.5">
                            <button
                              type="submit"
                              disabled={busy}
                              className={`${acting.mode === 'approve' ? btnSuccess : btnDanger} px-3 py-1.5 text-xs`}
                            >
                              {busy ? 'Saving…' : acting.mode === 'approve' ? 'Confirm Settled' : 'Reject Request'}
                            </button>
                            <button type="button" className={`${btnSecondary} px-3 py-1.5 text-xs`} onClick={() => setActing(null)}>
                              Cancel
                            </button>
                          </div>
                        </form>
                      )}
                      {status === 'paid' && (
                        <>
                          <span className="rounded-md bg-green-100 px-2 py-1 text-xs font-bold text-green-700">Settled</span>
                          {p.paidAt && (
                            <span className="mt-1 block text-xs text-slate-500">
                              {formatDate(p.paidAt)}, {formatTimeIST(p.paidAt)}
                            </span>
                          )}
                          {p.reference && <span className="block font-mono text-xs text-slate-600">Ref {p.reference}</span>}
                        </>
                      )}
                      {status === 'rejected' && (
                        <>
                          <span className="rounded-md bg-red-100 px-2 py-1 text-xs font-bold text-red-700">Rejected</span>
                          {p.rejectedAt && (
                            <span className="mt-1 block text-xs text-slate-500">
                              {formatDate(p.rejectedAt)}, {formatTimeIST(p.rejectedAt)}
                            </span>
                          )}
                          {p.rejectionReason && <span className="block text-xs text-slate-600">{p.rejectionReason}</span>}
                        </>
                      )}
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
      {data && (
        <Pagination
          label="Payout pages"
          page={data.page}
          totalPages={data.totalPages}
          total={data.total}
          limit={data.limit}
          disabled={loading}
          onChange={setPage}
        />
      )}
    </>
  )
}
