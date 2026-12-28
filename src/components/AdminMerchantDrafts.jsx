import { useEffect, useState } from 'react'
import { formatDate, formatTimeIST } from '../api'
import Pagination from './Pagination'
import { badgePostpaidClass, btnBase, btnDanger, btnSecondary, errorBoxClass, inputClass, labelClass, tdClass, thClass } from './ui'

const PAGE_SIZE = 20
// The steps of the sign-up page, in order (same as STEPS in JoinMerchant)
const STEP_LABELS = ['Category', 'Email', 'Business', 'Owner', 'Wallet & submit']

// Merchant sign-ups that were started but never submitted. There's nothing to approve until the merchant
// presses Submit; the admin can only delete a draft. search and page are kept by the dashboard, shared with the
// merchants list. onDeleted lets the dashboard refresh its counts.
export default function AdminMerchantDrafts({ adminApi, search, page, onPageChange, onDeleted }) {
  const [drafts, setDrafts] = useState([])
  const [paging, setPaging] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0) // bump to reload the current page
  // The draft being deleted, and what's typed to confirm it (must match its email)
  const [deleting, setDeleting] = useState(null)
  const [confirmText, setConfirmText] = useState('')
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const term = search.trim()
  const confirmed = !!deleting && confirmText.trim().toLowerCase() === deleting.email

  useEffect(() => {
    let cancelled = false // ignore a slow answer for a page or search the admin has already left
    // Small delay so we don't search on every keystroke
    const timer = setTimeout(() => {
      const query = term ? `&search=${encodeURIComponent(term)}` : ''
      setLoading(true)
      setError('')
      adminApi(`/admin/merchant-drafts?page=${page}&limit=${PAGE_SIZE}${query}`)
        .then((d) => {
          if (cancelled) return
          // The last draft on a page was submitted or expired — step back to the page before
          if (d.drafts.length === 0 && page > 1) {
            onPageChange(page - 1)
            return
          }
          setDrafts(d.drafts)
          setPaging(d)
        })
        .catch((err) => !cancelled && setError(err.message))
        .finally(() => !cancelled && setLoading(false))
    }, 300)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [adminApi, term, page, onPageChange, version])

  function openDelete(draft) {
    setDeleting(draft)
    setConfirmText('')
    setDeleteError('')
  }

  function closeDelete() {
    if (!deleteBusy) setDeleting(null)
  }

  async function handleDelete(e) {
    e.preventDefault()
    if (!confirmed || deleteBusy) return
    setDeleteBusy(true)
    setDeleteError('')
    try {
      await adminApi(`/admin/merchant-drafts/${deleting._id}`, { method: 'DELETE' })
      setDeleting(null)
      setVersion((v) => v + 1)
      onDeleted()
    } catch (err) {
      setDeleteError(err.message)
    } finally {
      setDeleteBusy(false)
    }
  }

  return (
    <>
      <p className="mt-0 mb-3 text-[13px] text-slate-500">
        Sign-ups that were started but not submitted. They move to Pending once the merchant presses Submit, and are
        removed after 30 days without changes.
      </p>
      {error && <div className={errorBoxClass}>{error}</div>}

      <div className={`overflow-x-auto transition-opacity ${loading ? 'opacity-50' : ''}`}>
        <table className="w-full border-collapse text-left text-[13px]">
          <thead>
            <tr>
              <th className={thClass}>Business</th>
              <th className={thClass}>Contact</th>
              <th className={thClass}>Category</th>
              <th className={thClass}>Progress</th>
              <th className={thClass}>Payment</th>
              <th className={thClass}>Last Activity</th>
              <th className={`${thClass} text-right`}>Action</th>
            </tr>
          </thead>
          <tbody>
            {drafts.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-2.5 py-5 text-center text-slate-500">
                  {loading
                    ? 'Loading…'
                    : error
                      ? 'Could not load the draft sign-ups.'
                      : term
                        ? `No draft sign-ups match “${term}”.`
                        : 'No draft sign-ups.'}
                </td>
              </tr>
            ) : (
              drafts.map((d) => (
                <tr key={d._id}>
                  <td className={tdClass}>
                    <span className="block font-bold text-slate-900">
                      {d.businessName || <span className="font-normal italic text-slate-400">No name yet</span>}
                    </span>
                    <span className="block text-xs text-slate-500">
                      {[d.ownerName, d.city].filter(Boolean).join(' · ')}
                    </span>
                  </td>
                  <td className={`${tdClass} text-xs text-slate-600`}>
                    {d.email}
                    {d.mobile && <span className="block">{d.mobile}</span>}
                  </td>
                  <td className={`${tdClass} text-slate-600`}>{d.category || '–'}</td>
                  <td className={`${tdClass} whitespace-nowrap`}>
                    <span className="font-semibold text-slate-900">{d.progressPercent}%</span>
                    <span className="block text-xs text-slate-500">
                      On step {d.step + 1}
                      {STEP_LABELS[d.step] ? `: ${STEP_LABELS[d.step]}` : ''}
                    </span>
                  </td>
                  <td className={`${tdClass} whitespace-nowrap`}>
                    {!d.payment && d.plan === 'postpaid' ? (
                      <span className={badgePostpaidClass}>Postpaid</span>
                    ) : (
                      <span
                        className={`rounded-md px-2 py-1 text-xs font-bold ${
                          d.payment ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {d.payment ? `Paid ₹${d.payment.amount.toLocaleString('en-IN')}` : 'Not paid'}
                      </span>
                    )}
                  </td>
                  <td className={`${tdClass} text-slate-500 whitespace-nowrap`}>
                    {formatDate(d.updatedAt)}
                    <span className="block text-xs">{formatTimeIST(d.updatedAt)}</span>
                  </td>
                  <td className={`${tdClass} text-right`}>
                    <button
                      type="button"
                      className={`${btnBase} bg-red-100 px-2.5 py-1 text-xs text-red-700`}
                      onClick={() => openDelete(d)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {paging && (
        <Pagination
          label="Draft sign-up pages"
          page={paging.page}
          totalPages={paging.totalPages}
          total={paging.total}
          limit={paging.limit}
          disabled={loading}
          onChange={onPageChange}
        />
      )}

      {deleting && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-draft-title"
          onClick={closeDelete}
          onKeyDown={(e) => e.key === 'Escape' && closeDelete()}
        >
          <form
            className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleDelete}
          >
            <h3 id="delete-draft-title" className="mt-0 mb-1 text-lg font-semibold text-brand-navy">
              Delete this draft sign-up?
            </h3>
            <p className="mt-0 mb-3 text-[13px] text-slate-500">
              The details saved for {deleting.businessName || 'this sign-up'} will be removed. This can’t be undone.
            </p>
            {deleting.payment && (
              <p className="mt-0 mb-3 rounded-lg bg-amber-50 p-3 text-[13px] text-amber-800">
                This merchant has already paid ₹{deleting.payment.amount.toLocaleString('en-IN')}. Deleting the draft
                doesn’t refund it; the payment stays on record and they can still sign up with it.
              </p>
            )}
            <label htmlFor="delete-draft-confirm" className={labelClass}>
              To confirm, type or paste{' '}
              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono break-all text-slate-900 select-all">
                {deleting.email}
              </span>
            </label>
            <input
              id="delete-draft-confirm"
              type="text"
              autoFocus
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              value={confirmText}
              disabled={deleteBusy}
              onChange={(e) => setConfirmText(e.target.value)}
              className={inputClass}
            />
            {deleteError && <div className={errorBoxClass}>{deleteError}</div>}
            <div className="flex justify-end gap-2">
              <button type="button" className={btnSecondary} disabled={deleteBusy} onClick={closeDelete}>
                Cancel
              </button>
              <button type="submit" className={btnDanger} disabled={!confirmed || deleteBusy}>
                {deleteBusy ? 'Deleting…' : 'Delete draft'}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  )
}
