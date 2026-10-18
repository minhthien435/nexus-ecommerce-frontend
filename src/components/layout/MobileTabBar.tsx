import { NavLink } from 'react-router'
import Icon from '@/components/common/Icon'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/hooks/useAuth'
import { useAuthModal } from '@/hooks/useAuthModal'
import { useCart } from '@/hooks/useCart'
import { cn } from '@/lib/utils'

interface TabItem {
  icon: string
  label: string
  /** Trang trong app (NavLink, có trạng thái đang chọn) */
  to?: string
  end?: boolean
  /** Link thường tới một section, ví dụ /home#auctions */
  href?: string
  /** Tab là nút bấm, ví dụ mở popup đăng nhập */
  onClick?: () => void
  /** Number shown on a small badge over the icon (hidden when 0) */
  badge?: number
}

const ITEM = 'flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium'

// Thanh tab cố định ở cuối màn hình, chỉ hiện trên mobile (stitch-setup.md 4.1 Home)
export default function MobileTabBar() {
  const { status } = useAuth()
  const { openModal } = useAuthModal()
  const { totalItems } = useCart()

  const tabs: TabItem[] = [
    { to: ROUTES.home, icon: 'home', label: 'Home', end: true },
    // Link tới section trên trang chủ: dùng <a> thường để không bị tính là đang ở tab Home
    { href: `${ROUTES.home}#auctions`, icon: 'gavel', label: 'Auctions' },
    { to: ROUTES.cart, icon: 'shopping_cart', label: 'Cart', badge: totalItems },
    status === 'authenticated'
      ? { to: ROUTES.account.profile, icon: 'person', label: 'Account' }
      : { onClick: () => openModal('login'), icon: 'person', label: 'Account' },
  ]

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 grid h-[60px] grid-cols-4 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] sm:hidden"
      aria-label="Main"
    >
      {tabs.map((tab) => {
        const content = (
          <>
            <span className="relative">
              <Icon name={tab.icon} className="text-[22px]" />
              {!!tab.badge && (
                <span className="absolute -top-1 -right-2.5 min-w-[16px] rounded bg-danger px-1 text-center text-[10px] leading-4 font-bold text-white tabular-nums">
                  {tab.badge > 99 ? '99+' : tab.badge}
                </span>
              )}
            </span>
            {tab.label}
          </>
        )
        if (tab.href) {
          return (
            <a key={tab.label} href={tab.href} className={cn(ITEM, 'text-muted')}>
              {content}
            </a>
          )
        }
        if (tab.onClick) {
          return (
            <button
              key={tab.label}
              type="button"
              onClick={tab.onClick}
              className={cn(ITEM, 'text-muted cursor-pointer')}
            >
              {content}
            </button>
          )
        }
        return (
          <NavLink
            key={tab.label}
            to={tab.to ?? ROUTES.home}
            end={tab.end}
            className={({ isActive }) => cn(ITEM, isActive ? 'text-action' : 'text-muted')}
          >
            {content}
          </NavLink>
        )
      })}
    </nav>
  )
}
