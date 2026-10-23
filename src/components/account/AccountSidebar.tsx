import { Link, useLocation } from 'react-router'
import Icon from '@/components/common/Icon'
import { ROUTES } from '@/constants/routes'
import { cn } from '@/lib/utils'
import type { User } from '@/types'
import { scrollToSection, scrollToTop } from '@/utils/scroll'

// Thanh bên trái của khu "My account" (hồ sơ, đơn hàng...). Stitch: nexus_buyer_profile_account_settings,
// nexus_my_orders_tracking_management.

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0])
    .slice(-2)
    .join('')
    .toUpperCase()

const MENU: { path: string; hash?: string; icon: string; label: string }[] = [
  { path: ROUTES.account.profile, icon: 'person', label: 'Profile & settings' },
  { path: ROUTES.account.profile, hash: '#addresses', icon: 'location_on', label: 'Delivery addresses' },
  { path: ROUTES.account.orders, icon: 'inventory_2', label: 'My orders' },
  { path: ROUTES.account.notifications, icon: 'notifications_active', label: 'Notifications' },
]

export default function AccountSidebar({ user }: { user: User }) {
  const { pathname, hash } = useLocation()
  // Mục có #: sáng khi đúng # đó. Mục không có #: sáng khi đúng trang hoặc trang con (/account/orders/:id)
  // và không đứng ở mục # nào trong menu
  const menuHashes = MENU.filter((m) => m.path === pathname && m.hash).map((m) => m.hash)
  const isActive = (item: (typeof MENU)[number]) =>
    item.hash
      ? item.path === pathname && hash === item.hash
      : (pathname === item.path || pathname.startsWith(`${item.path}/`)) && !menuHashes.includes(hash)
  return (
    <aside className="flex flex-col gap-3 lg:sticky lg:top-24">
      <div className="flex items-center gap-3 rounded border border-line bg-surface p-4">
        {user.avatarUrl ? (
          <img src={user.avatarUrl} alt="" className="size-14 shrink-0 rounded-full border border-line object-cover" />
        ) : (
          <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-brand-tint text-lg font-bold text-action" aria-hidden="true">
            {initialsOf(user.fullName) || <Icon name="person" />}
          </span>
        )}
        <div className="min-w-0">
          <p className="m-0 truncate font-semibold">{user.fullName}</p>
          <p className="m-0 truncate text-xs text-muted">{user.email}</p>
        </div>
      </div>
      <nav aria-label="My account" className="overflow-hidden rounded border border-line bg-surface">
        <ul className="m-0 list-none p-0">
          {MENU.map((item) => {
            const active = isActive(item)
            return (
              <li key={item.path + (item.hash ?? '')} className="border-b border-line last:border-b-0">
                <Link
                  to={item.path + (item.hash ?? '')}
                  aria-current={active ? 'page' : undefined}
                  // Bấm lại đúng mục đang đứng thì URL không đổi (không có gì để effect chạy): cuộn tại đây
                  onClick={() => {
                    if (!active || pathname !== item.path) return
                    if (item.hash) scrollToSection(item.hash)
                    else scrollToTop()
                  }}
                  className={cn(
                    'flex items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-canvas',
                    active && 'border-l-[3px] border-action bg-brand-tint pl-[13px] font-semibold text-action',
                  )}
                >
                  <Icon name={item.icon} className="text-[20px]" />
                  {item.label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
    </aside>
  )
}
