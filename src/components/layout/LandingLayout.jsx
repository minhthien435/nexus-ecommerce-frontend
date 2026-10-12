import { Outlet } from 'react-router'
import AnnouncementBar from '@/components/landing/AnnouncementBar'
import LandingHeader from '@/components/landing/LandingHeader'
import AuthModal from '@/components/auth/modal/AuthModal'
import Footer from './Footer'

// Khung cho landing page: dải thông báo + header không có thanh tìm kiếm + footer
export default function LandingLayout() {
  return (
    <>
      <AnnouncementBar />
      <LandingHeader />
      <main>
        <Outlet />
      </main>
      <Footer />
      <AuthModal />
    </>
  )
}
