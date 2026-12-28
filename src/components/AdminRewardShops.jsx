import { useEffect, useState } from 'react'
import Icon, { inlineIconClass } from './Icon'
import PanelTitle from './PanelTitle'
import { btnBase, btnSecondary, errorBoxClass, infoBoxAdminClass, inputClass, labelClass } from './ui'

const fieldClass = `${inputClass.replace('mb-4 ', '')} w-full`
const EMOJIS = ['🏪', '🥞', '☕', '🍽️', '🍰', '🛒', '🛍️', '👕', '💇', '💊', '🏋️', '📱', '🛋️', '📚', '🏨', '💍']
const emptyForm = { name: '', note: '', emoji: EMOJIS[0], percent: '10', instagramUrl: '', facebookUrl: '', googleUrl: '' }

// Admin → Settings: the "Shops Offering Rewards" list shown on every member's dashboard
export default function AdminRewardShops({ adminApi }) {
  const [shops, setShops] = useState(null) // null while loading
  // The add / edit form: null = closed; editingId null = adding a new shop
  const [form, setForm] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    adminApi('/reward-shops')
      .then((d) => setShops(d.shops))
      .catch((err) => setError(err.message))
  }, [adminApi])

  const change = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }))

  function openForm(shop) {
    setError('')
    setNotice('')
    setEditingId(shop?._id ?? null)
    setForm(
      shop
        ? Object.fromEntries(Object.keys(emptyForm).map((k) => [k, String(shop[k] ?? '')]))
        : { ...emptyForm },
    )
  }

  async function save(e) {
    e.preventDefault()
    setError('')
    if (!form.name.trim()) return setError('Enter the shop name.')
    const percent = Number(form.percent)
    if (!(percent > 0 && percent <= 100)) return setError('Reward must be more than 0% and at most 100%.')
    setBusy(true)
    try {
      const { shop } = await adminApi(editingId ? `/admin/reward-shops/${editingId}` : '/admin/reward-shops', {
        method: editingId ? 'PUT' : 'POST',
        body: { ...form, percent },
      })
      setShops((list) => (editingId ? list.map((s) => (s._id === shop._id ? shop : s)) : [...list, shop]))
      setNotice(`${shop.name} saved. Members see it on their dashboard now.`)
      setForm(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function remove(shop) {
    if (!window.confirm(`Remove ${shop.name} from the list members see?`)) return
    setError('')
    setNotice('')
    setBusy(true)
    try {
      await adminApi(`/admin/reward-shops/${shop._id}`, { method: 'DELETE' })
      setShops((list) => list.filter((s) => s._id !== shop._id))
      if (editingId === shop._id) setForm(null)
      setNotice(`${shop.name} removed.`)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mt-4 max-w-2xl rounded-xl border border-slate-200 bg-slate-50 p-4">
      <PanelTitle icon="store" className="mt-0 mb-1">
        Shops Offering Rewards
      </PanelTitle>
      <p className="mt-0 mb-3 text-[13px] text-slate-500">
        The shops listed on every member’s dashboard. This list is only for display: the points a bill earns still come
        from the merchant’s own discount %.
      </p>

      {error && <div className={errorBoxClass}>{error}</div>}
      {notice && (
        <div className={`${infoBoxAdminClass} mb-3`}>
          <Icon name="checkCircle" className={inlineIconClass} />
          {notice}
        </div>
      )}

      {!shops ? (
        !error && <p className="text-sm text-slate-500">Loading…</p>
      ) : (
        <>
          {shops.length === 0 && (
            <p className="mb-3 text-[13px] text-slate-500">No shops yet. Members don’t see this section until you add one.</p>
          )}
          <div className="mb-3 space-y-2">
            {shops.map((s) => (
              <div key={s._id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5">
                <span className="text-lg">{s.emoji}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold text-slate-900">{s.name}</div>
                  <div className="text-xs text-slate-500">
                    {[
                      s.note,
                      `${s.percent}% rewards`,
                      s.instagramUrl && 'Instagram',
                      s.facebookUrl && 'Facebook',
                      s.googleUrl && 'Google',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <button type="button" className={`${btnSecondary} px-2.5 py-1 text-xs`} disabled={busy} onClick={() => openForm(s)}>
                    Edit
                  </button>
                  <button
                    type="button"
                    className={`${btnBase} bg-red-100 px-2.5 py-1 text-xs text-red-700`}
                    disabled={busy}
                    onClick={() => remove(s)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>

          {!form ? (
            <button type="button" className={`${btnBase} bg-brand-navy text-white`} disabled={busy} onClick={() => openForm(null)}>
              + Add shop
            </button>
          ) : (
            <form onSubmit={save} className="rounded-xl border border-brand-blue/30 bg-white p-4">
              <div className="mb-3 font-semibold text-brand-navy">{editingId ? 'Edit shop' : 'Add a shop'}</div>
              <div className="mb-3 grid gap-3 sm:grid-cols-2">
                <label>
                  <span className={labelClass}>Shop name *</span>
                  <input type="text" maxLength={100} placeholder="Kambada Cafe" value={form.name} onChange={change('name')} className={fieldClass} autoFocus />
                </label>
                <label>
                  <span className={labelClass}>Type · Place</span>
                  <input type="text" maxLength={100} placeholder="Cafe · Moodbidri" value={form.note} onChange={change('note')} className={fieldClass} />
                </label>
                <label>
                  <span className={labelClass}>Rewards % *</span>
                  <input type="number" min="0.01" max="100" step="0.01" value={form.percent} onChange={change('percent')} className={fieldClass} />
                </label>
                <label>
                  <span className={labelClass}>Instagram (optional)</span>
                  <input type="text" placeholder="@yourshop or link" value={form.instagramUrl} onChange={change('instagramUrl')} className={fieldClass} />
                </label>
                <label>
                  <span className={labelClass}>Facebook (optional)</span>
                  <input type="text" placeholder="Page name or link" value={form.facebookUrl} onChange={change('facebookUrl')} className={fieldClass} />
                </label>
                <label>
                  <span className={labelClass}>Google Business link (optional)</span>
                  <input type="url" placeholder="https://maps.app.goo.gl/..." value={form.googleUrl} onChange={change('googleUrl')} className={fieldClass} />
                </label>
              </div>
              <div className={labelClass} id="shop-icon-label">
                Icon
              </div>
              <div role="radiogroup" aria-labelledby="shop-icon-label" className="mb-4 flex flex-wrap gap-1.5">
                {EMOJIS.map((e) => (
                  <button
                    key={e}
                    type="button"
                    role="radio"
                    aria-checked={form.emoji === e}
                    aria-label={e}
                    onClick={() => setForm((f) => ({ ...f, emoji: e }))}
                    className={`flex h-9 w-9 items-center justify-center rounded-lg border-2 text-lg ${
                      form.emoji === e ? 'border-brand-blue bg-brand-light' : 'border-slate-200 bg-white hover:border-brand-blue/30'
                    }`}
                  >
                    {e}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <button type="submit" className={`${btnBase} bg-brand-navy text-white`} disabled={busy}>
                  {busy ? 'Saving…' : 'Save shop'}
                </button>
                <button type="button" className={btnSecondary} disabled={busy} onClick={() => setForm(null)}>
                  Cancel
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </div>
  )
}
