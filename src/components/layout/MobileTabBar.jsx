import { NavLink } from 'react-router'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/hooks/useAuth'
import './MobileTabBar.css'

// Thanh tab cố định ở cuối màn hình, chỉ hiện trên mobile (stitch-setup.md 4.1 Home)
export default function MobileTabBar() {
  const { status } = useAuth()
  const tabs = [
    { to: ROUTES.home, icon: 'home', label: 'Home', end: true },
    { to: `${ROUTES.home}#auctions`, icon: 'gavel', label: 'Auctions' },
    { to: ROUTES.cart, icon: 'shopping_cart', label: 'Cart' },
    { to: status === 'authenticated' ? ROUTES.account.profile : ROUTES.login, icon: 'person', label: 'Account' },
  ]

  return (
    <nav className="mobile-tabbar" aria-label="Main">
      {tabs.map((tab) => (
        <NavLink key={tab.label} to={tab.to} end={tab.end} className="mobile-tabbar__item">
          <span className="material-symbols-outlined" aria-hidden="true">
            {tab.icon}
          </span>
          {tab.label}
        </NavLink>
      ))}
    </nav>
  )
}
