import Logo from '@/components/common/Logo'
import './Footer.css'

const CURRENT_YEAR = new Date().getFullYear()

// TODO (Issue 5): làm đầy đủ theo footer của bản Stitch (Customer Care, Seller Hub, Payment, Logistics)
export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <Logo />
        <p>© {CURRENT_YEAR} Nexus Marketplace. All rights reserved.</p>
      </div>
    </footer>
  )
}
