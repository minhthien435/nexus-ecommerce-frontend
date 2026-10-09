import { Link } from 'react-router'
import Logo from '@/components/common/Logo'
import { ROUTES } from '@/constants/routes'
import './Footer.css'

const CURRENT_YEAR = new Date().getFullYear()

// Các trang hỗ trợ / chính sách chưa làm, router đang trỏ chúng về trang Coming soon
const LINK_GROUPS = [
  {
    title: 'Customer Care',
    links: [
      ['Help & Support', ROUTES.help],
      ['Buyer Protection', ROUTES.help],
      ['Return & Refund Policy', ROUTES.help],
      ['Live Auction Rules', ROUTES.help],
      ['Track Your Order', ROUTES.account.orders],
    ],
  },
  {
    title: 'Seller Hub',
    links: [
      ['Sell on Nexus', ROUTES.seller],
      ['Verified Merchant Badge', ROUTES.help],
      ['Host a Live Auction', ROUTES.seller],
      ['Seller Policies', ROUTES.help],
    ],
  },
]

const PAYMENTS = ['VNPay', 'MoMo', 'VietQR', 'Visa / Mastercard', 'COD']
const CARRIERS = ['GHN Express', 'GHTK']

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container site-footer__grid">
        <div className="site-footer__brand">
          <Logo size={28} />
          <p>
            Vietnam&apos;s verified marketplace and live auction platform. Trusted sellers, transparent bidding,
            escrow-protected payments.
          </p>
          <ul className="site-footer__contact">
            <li>
              <span className="material-symbols-outlined" aria-hidden="true">
                call
              </span>
              Hotline: 1900 8888
            </li>
            <li>
              <span className="material-symbols-outlined" aria-hidden="true">
                mail
              </span>
              support@nexus.vn
            </li>
            <li>
              <span className="material-symbols-outlined" aria-hidden="true">
                location_on
              </span>
              Level 14, Bitexco Financial Tower, District 1, Ho Chi Minh City
            </li>
          </ul>
        </div>

        {LINK_GROUPS.map((group) => (
          <nav key={group.title} className="site-footer__col" aria-label={group.title}>
            <h3>{group.title}</h3>
            <ul>
              {group.links.map(([label, to]) => (
                <li key={label}>
                  <Link to={to}>{label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}

        <div className="site-footer__col">
          <h3>Payment &amp; Security</h3>
          <ul className="site-footer__chips">
            {PAYMENTS.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
          <h3>Logistics</h3>
          <ul className="site-footer__chips">
            {CARRIERS.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="site-footer__bottom">
        <div className="container site-footer__bottom-inner">
          <p>© {CURRENT_YEAR} Nexus Marketplace. All rights reserved.</p>
          <nav aria-label="Legal">
            <Link to={ROUTES.about}>About Us</Link>
            <Link to={ROUTES.terms}>Terms of Service</Link>
            <Link to={ROUTES.privacy}>Privacy Policy</Link>
          </nav>
        </div>
      </div>
    </footer>
  )
}
