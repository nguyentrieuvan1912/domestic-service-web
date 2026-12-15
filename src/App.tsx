import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import GuestLayout from './components/common/GuestLayout'
import AdminPrivateRoute from './components/admin/AdminPrivateRoute'
import CustomerAccount from './pages/Customer/CustomerAccount'
import AdminLayout from './layouts/AdminLayout'
import AdminDashboard from './pages/Admin/Dashboard'
import AdminLogin from './pages/Admin/Login'
import AdminServices from './pages/Admin/Services'
import About from './pages/About/About'
import Blog from './pages/Blog/Blog'
import BlogDetail from './pages/Blog/BlogDetail'
const AdminBlog = lazy(() => import('./pages/Admin/Blog'))
const AdminKnowledge = lazy(() => import('./pages/Admin/Knowledge'))
import Cooperation from './pages/Cooperation/Cooperation'
import BecomePartner from './pages/Guest/BecomePartner'
import Download from './pages/Download/Download'
import Home from './pages/Home/Home'
import Promotions from './pages/Promotions/Promotions'
import Services from './pages/Services/Services'
import ServiceDetail from './pages/Services/ServiceDetail'
import AddOnServices from './pages/Services/AddOnServices'
import Contact from './pages/Support/Contact'
import FAQ from './pages/Support/FAQ'
import Terms from './pages/Support/Terms'
import EmployeeGuideline from './pages/Support/EmployeeGuideline'
import AdminStaff from './pages/Admin/Staff'
import AdminCandidates from './pages/Admin/Candidates'
import AdminBookings from './pages/Admin/Bookings'
import AdminCustomers from './pages/Admin/Customers'
import AdminPromotions from './pages/Admin/Promotions'
import AdminTransactions from './pages/Admin/Transactions'
import AdminReviews from './pages/Admin/Reviews'
import AdminAnalytics from './pages/Admin/Analytics'
import AdminDiscipline from './pages/Admin/Discipline'

function ScrollToTop() {
  const { pathname, hash } = useLocation()

  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1))
      if (target) {
        target.scrollIntoView()
        return
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior })
    document.documentElement.scrollTop = 0
    document.body.scrollTop = 0
  }, [pathname, hash])

  return null
}

function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        <Route element={<GuestLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/account" element={<CustomerAccount screen="assistant" />} />
          <Route path="/account/orders" element={<CustomerAccount screen="orders" />} />
          <Route path="/account/orders/:bookingId/payment" element={<CustomerAccount screen="payment" />} />
          <Route path="/account/rebook/:sourceId" element={<CustomerAccount screen="rebook" />} />
          <Route path="/about" element={<About />} />
          <Route path="/blog" element={<Blog />} />
          <Route path="/blog/:slug" element={<BlogDetail />} />
          <Route path="/download" element={<Download />} />
          <Route path="/cooperation" element={<Cooperation />} />
          <Route path="/cooperation/staff" element={<BecomePartner />} />
          <Route path="/cooperation/recruitment" element={<Navigate to="/cooperation/staff" replace />} />
          <Route path="/promotions" element={<Promotions />} />
          <Route path="/services" element={<Services />} />
          <Route path="/services/add-ons" element={<AddOnServices />} />
          <Route path="/services/:slug" element={<ServiceDetail />} />
          <Route path="/faq" element={<FAQ />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/privacy" element={<Terms />} />
          <Route path="/employee-guideline" element={<EmployeeGuideline />} />
        </Route>

        <Route path="/admin/login" element={<AdminLogin />} />
        <Route element={<AdminPrivateRoute />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="services" element={<AdminServices />} />
            <Route path="blog" element={<Suspense fallback={<p className="p-8">Đang mở studio…</p>}><AdminBlog /></Suspense>} />
            <Route path="knowledge" element={<Suspense fallback={<p className="p-8">Đang mở tri thức AI…</p>}><AdminKnowledge /></Suspense>} />
            <Route path="candidates" element={<AdminCandidates />} />
            <Route path="staff" element={<AdminStaff />} />
            <Route path="customers" element={<AdminCustomers />} />
            <Route path="bookings" element={<AdminBookings />} />
            <Route path="promotions" element={<AdminPromotions />} />
            <Route path="transactions" element={<AdminTransactions />} />
            <Route path="reviews" element={<AdminReviews />} />
            <Route path="analytics" element={<AdminAnalytics />} />
            <Route path="discipline" element={<AdminDiscipline />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
