import TermsPage from '../components/TermsPage'

// Text comes from the server; the admin edits it from Admin → Settings → Legal Pages
export default function PrivacyPolicy() {
  return <TermsPage docKey="privacy" />
}
