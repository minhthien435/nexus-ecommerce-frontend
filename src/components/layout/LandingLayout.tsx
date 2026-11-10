import { Outlet } from 'react-router'
import PageScrollRestoration from '@/components/layout/PageScrollRestoration'
import AnnouncementBar from '@/components/landing/AnnouncementBar'
import LandingHeader from '@/components/landing/LandingHeader'
import AuthModal from '@/components/auth/modal/AuthModal'
import ChatWidget from '@/components/chat/ChatWidget'
import Footer from './Footer'

// Khung cho landing page: dải thông báo + header không có thanh tìm kiếm + footer
export default function LandingLayout() {
  return (
    <>
      <AnnouncementBar />
      <LandingHeader />
      <main>
        <Outlet />
        <PageScrollRestoration />
      </main>
      <Footer />
      <ChatWidget />
      <AuthModal />
    </>
  )
}
