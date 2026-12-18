import { useEffect } from 'react'
import { SUPPORT_EMAIL } from '../config'
import Layout from '../components/Layout'

// Who runs ALEOS and how to reach them
const details = [
  { label: 'Legal business name', value: 'BHAGYASHREE' },
  { label: 'Trade name', value: 'Riddhi Sree Agencies' },
  {
    label: 'Website',
    value: (
      <a href="https://www.aleos.co.in" className="font-semibold text-brand-blue">
        www.aleos.co.in
      </a>
    ),
  },
  {
    label: 'Email',
    value: (
      <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-brand-blue">
        {SUPPORT_EMAIL}
      </a>
    ),
  },
  {
    label: 'Address',
    value:
      '1st Floor, SES MASTER Building, Marpady Village, Moodbidri Taluk, Dakshina Kannada, Karnataka – 574227',
  },
]

export default function Contact() {
  // Open the page at the top instead of keeping the previous page's scroll position
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  return (
    <Layout>
      <article className="mx-auto max-w-3xl">
        <h1 className="m-0 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">Contact Us</h1>
        <p className="mt-3 mb-8 leading-relaxed text-slate-600">
          Aleos is a brand owned and operated by Riddhi Sree Agencies. For questions about your account, reward
          points or listing your business, reach us using the details below.
        </p>

        <dl className="m-0 grid gap-x-6 gap-y-3 rounded-xl border border-brand-blue/30 bg-brand-light/60 p-5 sm:grid-cols-[auto_1fr]">
          {details.map((d) => (
            <div key={d.label} className="contents">
              <dt className="font-semibold text-slate-800">{d.label}</dt>
              <dd className="m-0 leading-relaxed text-slate-600">{d.value}</dd>
            </div>
          ))}
        </dl>
      </article>
    </Layout>
  )
}
