import { Route, Routes } from 'react-router-dom'
import Seo from './components/Seo'
import Home from './pages/Home'
import About from './pages/About'
import JoinMember from './pages/JoinMember'
import JoinMerchant from './pages/JoinMerchant'
import MemberLogin from './pages/MemberLogin'
import MemberDashboard from './pages/MemberDashboard'
import MerchantLogin from './pages/MerchantLogin'
import MerchantDashboard from './pages/MerchantDashboard'
import AdminLogin from './pages/AdminLogin'
import AdminDashboard from './pages/AdminDashboard'
import AdminMemberProfile from './pages/AdminMemberProfile'
import AdminMerchantProfile from './pages/AdminMerchantProfile'
import TermsMember from './pages/TermsMember'
import TermsMerchant from './pages/TermsMerchant'
import PrivacyPolicy from './pages/PrivacyPolicy'
import Contact from './pages/Contact'
import NotFound from './pages/NotFound'

function App() {
  return (
    <>
      {/* Page title, description, canonical URL and robots rule for the current route */}
      <Seo />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/join/member" element={<JoinMember />} />
        <Route path="/join/merchant" element={<JoinMerchant />} />
        <Route path="/login" element={<MemberLogin />} />
        <Route path="/dashboard" element={<MemberDashboard />} />
        <Route path="/merchant/login" element={<MerchantLogin />} />
        <Route path="/merchant/dashboard" element={<MerchantDashboard />} />
        <Route path="/admin" element={<AdminLogin />} />
        <Route path="/admin/dashboard" element={<AdminDashboard />} />
        <Route path="/admin/merchants/:id" element={<AdminMerchantProfile />} />
        <Route path="/admin/members/:id" element={<AdminMemberProfile />} />
        <Route path="/terms/member" element={<TermsMember />} />
        <Route path="/terms/merchant" element={<TermsMerchant />} />
        <Route path="/privacy" element={<PrivacyPolicy />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  )
}

export default App
