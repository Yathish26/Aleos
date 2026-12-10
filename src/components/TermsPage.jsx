import { useEffect, useState } from 'react'
import { api } from '../api'
import { SUPPORT_EMAIL } from '../config'
import { LEGAL_PAGES, parseLegalText } from '../legal'
import Layout from './Layout'

const textClass = 'mt-0 mb-3 leading-relaxed text-slate-600'

function Block({ block }) {
  switch (block.type) {
    case 'point':
      return (
        <p className={textClass}>
          <strong className="text-slate-800">{block.label}:</strong> {block.text}
        </p>
      )
    case 'list':
      return (
        <ul className="mt-0 mb-3 list-disc space-y-1.5 pl-6 leading-relaxed text-slate-600">
          {block.items.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      )
    case 'table':
      return (
        <div className="mb-3 overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead className="bg-slate-50">
              <tr>
                {block.head.map((h, i) => (
                  <th key={i} className="border-b border-slate-200 px-3 py-2.5 font-bold text-slate-700">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, r) => (
                <tr key={r} className="border-b border-slate-100 last:border-b-0">
                  {row.map((cell, c) => (
                    <td
                      key={c}
                      className={`px-3 py-2.5 align-top ${c === 0 ? 'font-semibold text-slate-800' : 'text-slate-600'} ${c === row.length - 1 ? 'whitespace-nowrap' : ''}`}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
    case 'note':
      return <p className="mt-0 mb-3 text-[13px] leading-relaxed text-slate-500 italic">{block.text}</p>
    default:
      return <p className={textClass}>{block.text}</p>
  }
}

// The page body: numbered sections of paragraphs, points, lists, tables and notes (see src/legal/index.js)
export function LegalBody({ text }) {
  let number = 0
  return parseLegalText(text).map((section, i) => (
    <section key={i} className="mb-8">
      {section.title && (
        <h2 className="mt-0 mb-3 text-lg font-bold text-slate-900">
          {++number}. {section.title}
        </h2>
      )}
      {section.blocks.map((block, b) => (
        <Block key={b} block={block} />
      ))}
    </section>
  ))
}

// Shared layout for the Member Terms, Merchant Terms and Privacy Policy pages. The text is the version the admin
// saved on the server (Admin → Settings → Legal Pages).
export default function TermsPage({ docKey }) {
  const doc = LEGAL_PAGES[docKey]
  const [page, setPage] = useState(undefined) // undefined = loading, null = not available
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    setPage(undefined)
    setError('')
    api(`/legal/${docKey}`)
      .then((d) => !cancelled && setPage(d.page || null))
      .catch((err) => {
        if (cancelled) return
        setPage(null)
        setError(err.message)
      })
    return () => {
      cancelled = true
    }
  }, [docKey])

  return (
    <Layout>
      <article className="mx-auto max-w-3xl">
        {page === undefined ? (
          <p className="text-sm text-slate-500">Loading…</p>
        ) : !page ? (
          <div className="mb-8 rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">
            <h1 className="mt-0 mb-2 text-xl font-bold text-slate-900">{doc.label}</h1>
            {error || 'This page isn’t available right now. Please try again in a little while.'}
          </div>
        ) : (
          <>
            <h1 className="m-0 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{page.title}</h1>
            <p className="mt-3 mb-0 text-sm leading-relaxed text-slate-600">
              This policy is provided by <strong className="text-slate-800">Riddhi Sree Agencies</strong>, operating
              www.aleos.co.in under the brand name Aleos.
            </p>

            <dl className="mt-5 mb-8 grid gap-x-4 gap-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-[13px] sm:grid-cols-[auto_1fr]">
              {page.effectiveDate && (
                <>
                  <dt className="font-semibold text-slate-700">Effective Date</dt>
                  <dd className="m-0 text-slate-600">{page.effectiveDate}</dd>
                </>
              )}
              <dt className="font-semibold text-slate-700">Platform Provider</dt>
              <dd className="m-0 text-slate-600">Riddhi Sree Agencies (www.aleos.co.in)</dd>
              {page.appliesTo && (
                <>
                  <dt className="font-semibold text-slate-700">Applies To</dt>
                  <dd className="m-0 text-slate-600">{page.appliesTo}</dd>
                </>
              )}
            </dl>

            <LegalBody text={page.body} />
          </>
        )}

        <section className="rounded-xl border border-brand-blue/30 bg-brand-light/60 p-5">
          <h2 className="mt-0 mb-2 text-lg font-bold text-slate-900">{doc.contactTitle}</h2>
          <p className="m-0 leading-relaxed text-slate-600">
            {doc.contactText}, email us at{' '}
            <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-brand-blue">
              {SUPPORT_EMAIL}
            </a>
            .
          </p>
        </section>
      </article>
    </Layout>
  )
}
