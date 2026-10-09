import { Outlet } from 'react-router'
import Header from './Header'
import Footer from './Footer'

// Khung cho các trang của Buyer: header + nội dung + footer (BUYER SHELL trong stitch-setup.md)
export default function MainLayout() {
  return (
    <>
      <Header />
      <main>
        <Outlet />
      </main>
      <Footer />
    </>
  )
}
