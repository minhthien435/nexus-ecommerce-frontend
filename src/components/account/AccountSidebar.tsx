import { Heart } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import { coinApi } from '@/api'
import Icon from '@/components/common/Icon'
import AvatarChanger from '@/components/account/AvatarChanger'
import { ROUTES } from '@/constants/routes'
import { STAFF_AREAS, staffAreasOf } from '@/constants/staff'
import { useAsync } from '@/hooks/useAsync'
import { cn } from '@/lib/utils'
import type { User } from '@/types'
import { formatCoins } from '@/utils/coin'
import { scrollToSection, scrollToTop } from '@/utils/scroll'

// Thanh bên trái của khu "My account" (hồ sơ, đơn hàng...). Stitch: nexus_buyer_profile_account_settings,
// nexus_my_orders_tracking_management.

type SidebarKey = 'profile' | 'addresses' | 'orders' | 'auctions' | 'wishlist' | 'notifications' | 'coins'

const MENU: { path: string; hash?: string; icon: string; labelKey: SidebarKey }[] = [
  { path: ROUTES.account.profile, icon: 'person', labelKey: 'profile' },
  { path: ROUTES.account.profile, hash: '#addresses', icon: 'location_on', labelKey: 'addresses' },
  { path: ROUTES.account.orders, icon: 'inventory_2', labelKey: 'orders' },
  { path: ROUTES.account.auctions, icon: 'gavel', labelKey: 'auctions' },
  { path: ROUTES.wishlist, icon: 'favorite', labelKey: 'wishlist' },
  { path: ROUTES.account.notifications, icon: 'notifications_active', labelKey: 'notifications' },
  { path: ROUTES.account.coins, icon: 'toll', labelKey: 'coins' },
]

export default function AccountSidebar({ user }: { user: User }) {
  const { t } = useTranslation('account')
  const { pathname, hash } = useLocation()
  // Trên điện thoại Header ẩn link khu nhân viên: hiện ở đây để Seller / Staff / Admin vẫn vào được
  const staffAreas = staffAreasOf(user.roles)
  // Số Coin dùng được, hiện cạnh mục Nexus Coins. Lỗi thì thôi không hiện (trang Coins tự báo lỗi)
  const wallet = useAsync(() => coinApi.getWallet(), [user.id])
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
        {/* Bấm ảnh để đổi / xoá ảnh đại diện (kiểu Facebook) */}
        <AvatarChanger user={user} />
        <div className="min-w-0">
          <p className="m-0 truncate font-semibold">{user.fullName}</p>
          <p className="m-0 truncate text-xs text-muted">{user.email}</p>
        </div>
      </div>
      <nav aria-label={t('sidebar.label')} className="overflow-hidden rounded border border-line bg-surface">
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
                  {item.labelKey === 'wishlist' ? (
                    <Heart className="size-5 shrink-0" />
                  ) : (
                    <Icon name={item.icon} className="text-[20px]" />
                  )}
                  {t(`sidebar.${item.labelKey}`)}
                  {item.path === ROUTES.account.coins && wallet.data && (
                    <span className="ml-auto rounded-full bg-canvas px-2 py-0.5 text-xs font-semibold text-ink tabular-nums" aria-label={t('sidebar.coinsAvailable', { coins: formatCoins(wallet.data.availableBalance) })}>
                      {formatCoins(wallet.data.availableBalance)}
                    </span>
                  )}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
      {staffAreas.length > 0 && (
        <nav aria-label={t('sidebar.workAreas')} className="overflow-hidden rounded border border-line bg-surface">
          <ul className="m-0 list-none p-0">
            {staffAreas.map((area) => (
              <li key={area} className="border-b border-line last:border-b-0">
                <Link to={STAFF_AREAS[area].home} className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-action transition-colors hover:bg-canvas">
                  <Icon name={STAFF_AREAS[area].icon} className="text-[20px]" />
                  {t(`staffAreas.${area}`, { ns: 'layout' })}
                  <Icon name="chevron_right" className="ml-auto text-[18px] text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </aside>
  )
}
