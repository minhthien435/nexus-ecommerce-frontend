import { Outlet } from 'react-router'
import Header from './Header'
import Footer from './Footer'
import MobileTabBar from './MobileTabBar'

// Khung cho các trang của Buyer: header + nội dung + footer (BUYER SHELL trong stitch-setup.md)
export default function MainLayout() {
  return (
    <div className="main-layout">
      <Header />
      <main>
        <Outlet />
      </main>
      <Footer />
      <MobileTabBar />
    </div>
  )
}
