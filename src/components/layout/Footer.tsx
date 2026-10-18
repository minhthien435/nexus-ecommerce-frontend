import { Link } from 'react-router'
import Icon from '@/components/common/Icon'
import Logo from '@/components/common/Logo'
import { ROUTES } from '@/constants/routes'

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

const CONTACTS = [
  ['call', 'Hotline: 1900 8888'],
  ['mail', 'support@nexus.vn'],
  ['location_on', 'Level 14, Bitexco Financial Tower, District 1, Ho Chi Minh City'],
]
const PAYMENTS = ['VNPay', 'MoMo', 'VietQR', 'Visa / Mastercard', 'COD']
const CARRIERS = ['GHN Express', 'GHTK']

const HEADING = 'mb-3 text-sm font-semibold text-ink'
const LINK = 'transition-colors duration-200 hover:text-action'

function Chips({ items }: { items: string[] }) {
  return (
    <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
      {items.map((name) => (
        <li key={name} className="rounded border border-line px-2 py-[3px] text-xs font-medium text-ink">
          {name}
        </li>
      ))}
    </ul>
  )
}

export default function Footer() {
  return (
    <footer className="mt-12 border-t border-line bg-surface text-[13px] text-muted">
      <div className="page-container grid grid-cols-1 gap-6 pt-10 pb-8 xs:grid-cols-2 xs:gap-8 md:grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))]">
        <div className="xs:col-span-full md:col-span-1">
          <Logo size={28} />
          <p className="my-3 max-w-[360px]">
            Vietnam&apos;s verified marketplace and live auction platform. Trusted sellers, transparent bidding,
            escrow-protected payments.
          </p>
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {CONTACTS.map(([icon, text]) => (
              <li key={icon} className="flex items-start gap-1.5">
                <Icon name={icon} className="text-[18px] text-action" />
                {text}
              </li>
            ))}
          </ul>
        </div>

        {LINK_GROUPS.map((group) => (
          <nav key={group.title} aria-label={group.title}>
            <h3 className={`mt-0 ${HEADING}`}>{group.title}</h3>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {group.links.map(([label, to]) => (
                <li key={label}>
                  <Link to={to} className={LINK}>
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}

        <div>
          <h3 className={`mt-0 ${HEADING}`}>Payment &amp; Security</h3>
          <Chips items={PAYMENTS} />
          <h3 className={`mt-5 ${HEADING}`}>Logistics</h3>
          <Chips items={CARRIERS} />
        </div>
      </div>

      <div className="border-t border-line">
        <div className="page-container flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-4">
          <p className="m-0">© {CURRENT_YEAR} Nexus Marketplace. All rights reserved.</p>
          <nav aria-label="Legal" className="flex gap-4">
            <Link to={ROUTES.about} className={LINK}>
              About Us
            </Link>
            <Link to={ROUTES.terms} className={LINK}>
              Terms of Service
            </Link>
            <Link to={ROUTES.privacy} className={LINK}>
              Privacy Policy
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  )
}
