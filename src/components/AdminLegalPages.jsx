import { useCallback, useEffect, useState } from 'react'
import { formatDate, formatTimeIST } from '../api'
import { LEGAL_PAGES } from '../legal'
import Icon, { inlineIconClass } from './Icon'
import PanelTitle from './PanelTitle'
import { LegalBody } from './TermsPage'
import { btnBase, errorBoxClass, infoBoxAdminClass, inputClass, labelClass } from './ui'

const fieldClass = `${inputClass.replace('mb-4 ', '')} w-full`

// Admin → Settings: edit the Member Terms, Merchant Terms and Privacy Policy pages. Saving stores them on the
// server and the website shows them straight away.
export default function AdminLegalPages({ adminApi }) {
  const [key, setKey] = useState('member-terms')
  const [saved, setSaved] = useState(undefined) // the server's saved version; null = never saved
  const [draft, setDraft] = useState(null)
  const [dirty, setDirty] = useState(false)
  const [preview, setPreview] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(
    (k) => {
      setSaved(undefined)
      setDraft(null)
      setError('')
      adminApi(`/legal/${k}`)
        .then((d) => {
          setSaved(d.page || null)
          const p = d.page || {}
          setDraft({ title: p.title || '', effectiveDate: p.effectiveDate || '', appliesTo: p.appliesTo || '', body: p.body || '' })
          setDirty(false)
        })
        .catch((err) => setError(err.message))
    },
    [adminApi],
  )

  useEffect(() => {
    load(key)
  }, [key, load])

  function switchTo(k) {
    if (k === key) return
    if (dirty && !window.confirm('You have unsaved changes. Leave this page without saving?')) return
    setNotice('')
    setPreview(false)
    setKey(k)
  }

  function change(field, value) {
    setDraft((d) => ({ ...d, [field]: value }))
    setDirty(true)
    setNotice('')
  }

  async function save(e) {
    e.preventDefault()
    setError('')
    setNotice('')
    if (!draft.title.trim()) return setError('Enter a page title.')
    if (!draft.body.trim()) return setError('The page text cannot be empty.')
    setBusy(true)
    try {
      const d = await adminApi(`/admin/legal/${key}`, { method: 'PUT', body: draft })
      setSaved(d.page)
      setDirty(false)
      setNotice(`${LEGAL_PAGES[key].label} saved — it’s live on the website now.`)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const doc = LEGAL_PAGES[key]

  return (
    <div className="mt-4 max-w-4xl rounded-xl border border-slate-200 bg-slate-50 p-4">
      <PanelTitle icon="book" className="mt-0 mb-1">
        Legal Pages
      </PanelTitle>
      <p className="mt-0 mb-3 text-[13px] text-slate-500">
        Edit the Member Terms, Merchant Terms and Privacy Policy shown on the website. Changes go live as soon as you
        save.
      </p>

      <div className="mb-3 flex flex-wrap gap-2">
        {Object.entries(LEGAL_PAGES).map(([k, d]) => (
          <button
            key={k}
            type="button"
            onClick={() => switchTo(k)}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              key === k ? 'bg-brand-navy text-white' : 'bg-brand-light text-brand-navy hover:bg-brand-blue/20'
            }`}
          >
            {d.label}
          </button>
        ))}
      </div>

      {error && <div className={errorBoxClass}>{error}</div>}
      {notice && (
        <div className={`${infoBoxAdminClass} mb-3`}>
          <Icon name="checkCircle" className={inlineIconClass} />
          {notice}
        </div>
      )}

      {!draft ? (
        !error && <p className="text-sm text-slate-500">Loading…</p>
      ) : (
        <form onSubmit={save}>
          <div className="mb-3 text-xs text-slate-500">
            {saved
              ? `Live on the website · last saved${formatDate(saved.updatedAt)}, ${formatTimeIST(saved.updatedAt)}`
              : 'Not saved yet — the page shows as unavailable on the website until you save it'}
            {dirty && <span className="ml-1.5 font-semibold text-amber-700">· Unsaved changes</span>}
            {' · '}
            <a href={doc.path} target="_blank" rel="noreferrer" className="font-semibold text-brand-blue hover:underline">
              View page ↗
            </a>
          </div>

          <div className="mb-3 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className={labelClass}>Page title</span>
              <input value={draft.title} maxLength={200} onChange={(e) => change('title', e.target.value)} className={fieldClass} />
            </label>
            <label className="block">
              <span className={labelClass}>Effective date</span>
              <input
                value={draft.effectiveDate}
                maxLength={100}
                placeholder="e.g. November 27, 2026"
                onChange={(e) => change('effectiveDate', e.target.value)}
                className={fieldClass}
              />
            </label>
          </div>
          <label className="mb-3 block">
            <span className={labelClass}>Applies to</span>
            <input value={draft.appliesTo} maxLength={500} onChange={(e) => change('appliesTo', e.target.value)} className={fieldClass} />
          </label>

          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className={labelClass + ' mb-0'}>Page text</span>
            <div className="flex rounded-lg bg-slate-200 p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setPreview(false)}
                className={`rounded-md px-3 py-1 ${!preview ? 'bg-white text-brand-navy shadow-sm' : 'text-slate-600'}`}
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => setPreview(true)}
                className={`rounded-md px-3 py-1 ${preview ? 'bg-white text-brand-navy shadow-sm' : 'text-slate-600'}`}
              >
                Preview
              </button>
            </div>
          </div>

          {preview ? (
            <div className="mb-3 max-h-[600px] overflow-y-auto rounded-lg border border-slate-200 bg-white p-5">
              <LegalBody text={draft.body} />
            </div>
          ) : (
            <>
              <textarea
                value={draft.body}
                onChange={(e) => change('body', e.target.value)}
                rows={24}
                spellCheck
                className={`${fieldClass} mb-2 font-mono text-[13px] leading-relaxed`}
              />
              <details className="mb-3 text-xs text-slate-500">
                <summary className="cursor-pointer font-semibold text-slate-600">How to format the text</summary>
                <div className="mt-2 rounded-lg border border-slate-200 bg-white p-3 font-mono leading-relaxed">
                  <div>## Section heading — starts a numbered section</div>
                  <div>**Label:** text — a point with a bold label</div>
                  <div>- item — a bullet point (one per line)</div>
                  <div>| Column | Column | — a table row (the first row is the header)</div>
                  <div>&gt; text — a small italic note</div>
                  <div>Any other line — a paragraph. Leave a blank line between paragraphs.</div>
                </div>
              </details>
            </>
          )}

          <div className="flex flex-wrap gap-2">
            <button type="submit" className={`${btnBase} bg-brand-navy text-white`} disabled={busy || !dirty}>
              {busy ? 'Saving…' : 'Save & Publish'}
            </button>
            {dirty && (
              <button
                type="button"
                className={`${btnBase} border border-slate-200 bg-white text-slate-600`}
                disabled={busy}
                onClick={() => load(key)}
              >
                Discard changes
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  )
}
