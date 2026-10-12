import { Outlet } from 'react-router'
import Header from './Header'
import Footer from './Footer'
import MobileTabBar from './MobileTabBar'

// Khung cho các trang của Buyer: header + nội dung + footer (BUYER SHELL trong stitch-setup.md)
// Mobile: chừa 60px ở cuối để thanh tab không che nội dung.
export default function MainLayout() {
  return (
    <div className="max-sm:pb-[60px]">
      <Header />
      <main>
        <Outlet />
      </main>
      <Footer />
      <MobileTabBar />
    </div>
  )
}
