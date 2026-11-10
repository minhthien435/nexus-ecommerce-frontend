import { Outlet } from 'react-router'
import PageScrollRestoration from '@/components/layout/PageScrollRestoration'
import Header from './Header'
import Footer from './Footer'
import MobileTabBar from './MobileTabBar'
import AuthModal from '@/components/auth/modal/AuthModal'
import ChatWidget from '@/components/chat/ChatWidget'

// Khung cho các trang của Buyer: header + nội dung + footer (BUYER SHELL trong stitch-setup.md)
// Mobile: chừa 60px ở cuối để thanh tab không che nội dung.
export default function MainLayout() {
  return (
    <div className="max-sm:pb-[60px]">
      <Header />
      <main>
        <Outlet />
        <PageScrollRestoration />
      </main>
      <Footer />
      <MobileTabBar />
      <ChatWidget />
      <AuthModal />
    </div>
  )
}
