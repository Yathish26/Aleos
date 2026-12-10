// The site's legal pages: Member Terms, Merchant Terms and the Privacy Policy. Their text lives on the server
// (GET /legal/:key) and is edited from Admin → Settings → Legal Pages. It's plain text in a small format, turned
// into the page by parseLegalText below:
//
//   ## Section heading          starts a numbered section
//   **Label:** text             a labelled point
//   - item                      a bullet (one per line)
//   | a | b | c |               a table row (the first row is the header)
//   > text                      a small italic note
//   anything else               a paragraph (a blank line starts a new one)

// The fixed parts of each page (the editable title, date, "applies to" and text come from the server)
export const LEGAL_PAGES = {
  'member-terms': {
    label: 'Member Terms',
    path: '/terms/member',
    contactTitle: 'Contact & Customer Support',
    contactText: 'For questions, point queries, or account assistance',
  },
  'merchant-terms': {
    label: 'Merchant Terms',
    path: '/terms/merchant',
    contactTitle: 'Contact & Merchant Support',
    contactText: 'For onboarding support, terms clarification, or technical assistance',
  },
  privacy: {
    label: 'Privacy Policy',
    path: '/privacy',
    contactTitle: 'Privacy Questions',
    contactText: 'For questions about this policy or your personal information',
  },
}

// The editable text format → sections of blocks, in the order written:
// [{ title, blocks: [{ type: 'p', text } | { type: 'point', label, text } | { type: 'list', items }
//                   | { type: 'table', head, rows } | { type: 'note', text }] }]
// Text before the first "## " heading becomes an untitled opening section.
export function parseLegalText(text) {
  const sections = []
  let section = null
  let last = null // the block the next line may continue (paragraph, list or table)

  const add = (block) => {
    if (!section) {
      section = { title: '', blocks: [] }
      sections.push(section)
    }
    section.blocks.push(block)
    last = block
  }

  for (const raw of String(text || '').replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trim()
    if (!line) {
      last = null
      continue
    }
    if (line.startsWith('## ')) {
      section = { title: line.slice(3).trim(), blocks: [] }
      sections.push(section)
      last = null
      continue
    }
    if (/^[-*•] /.test(line)) {
      const item = line.slice(2).trim()
      if (last?.type === 'list') last.items.push(item)
      else add({ type: 'list', items: [item] })
      continue
    }
    if (line.startsWith('|')) {
      const cells = line.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim())
      if (cells.every((c) => /^:?-{2,}:?$/.test(c))) continue // a Markdown "|---|---|" divider row
      if (last?.type === 'table') last.rows.push(cells)
      else add({ type: 'table', head: cells, rows: [] })
      continue
    }
    if (line.startsWith('>')) {
      add({ type: 'note', text: line.replace(/^>\s*/, '') })
      last = null
      continue
    }
    const point = line.match(/^\*\*(.+?):?\*\*:?\s*(.*)$/)
    if (point) {
      add({ type: 'point', label: point[1].replace(/:$/, '').trim(), text: point[2] })
      continue
    }
    // A line straight under a paragraph or point (no blank line between) continues it
    if (last?.type === 'p' || last?.type === 'point') last.text = `${last.text} ${line}`.trim()
    else add({ type: 'p', text: line })
  }
  return sections
}
