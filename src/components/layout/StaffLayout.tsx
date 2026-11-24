import { useTranslation } from 'react-i18next'
import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router'
import PageScrollRestoration from '@/components/layout/PageScrollRestoration'
import AuthModal from '@/components/auth/modal/AuthModal'
import ProtectedRoute from '@/components/auth/ProtectedRoute'
import Icon from '@/components/common/Icon'
import Logo from '@/components/common/Logo'
import NotificationBell from '@/components/notifications/NotificationBell'
import { ROUTES } from '@/constants/routes'
import { STAFF_AREAS, type StaffArea } from '@/constants/staff'
import { useAuth } from '@/hooks/useAuth'
import { useChat } from '@/hooks/useChat'
import { cn } from '@/lib/utils'

// Khung trang nhân viên (FE-301): Seller, Admin, Support. Stitch: nexus_seller_center_dashboard (STAFF SHELL).
// Menu bên trái nền tối, mục đang chọn màu cam, không có hero, không có nút Place bid.
// Trên điện thoại menu thu vào, bấm nút ☰ ở thanh trên để mở.
//   { element: <StaffLayout area="seller" />, children: [...] }

export default function StaffLayout({ area }: { area: StaffArea }) {
  return (
    <>
      <ProtectedRoute roles={STAFF_AREAS[area].roles}>
        <StaffShell area={area} />
      </ProtectedRoute>
      {/* Layout này không dùng MainLayout nên tự gắn popup đăng nhập */}
      <AuthModal />
    </>
  )
}

function StaffShell({ area }: { area: StaffArea }) {
  const { t } = useTranslation('layout')
  const { user } = useAuth()
  const { unreadTotal } = useChat()
  const [menuOpen, setMenuOpen] = useState(false)
  const config = STAFF_AREAS[area]
  const areaLabel = t(`staffAreas.${area}`)
  const roles = user?.roles ?? []
  const menu = config.menu.filter((item) => !item.roles || item.roles.some((r) => roles.includes(r)))

  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])

  return (
    <div className="min-h-dvh bg-canvas lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
      {menuOpen && <div className="fixed inset-0 z-40 bg-ink/50 lg:hidden" aria-hidden="true" onClick={() => setMenuOpen(false)} />}

      <aside
        id="staff-menu"
        aria-label={areaLabel}
        // Trên điện thoại: bấm 1 link trong menu (đổi trang) thì đóng menu
        onClick={(e) => {
          if ((e.target as HTMLElement).closest('a')) setMenuOpen(false)
        }}
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-ink text-white transition-transform duration-200 lg:sticky lg:top-0 lg:z-auto lg:h-dvh lg:w-auto lg:translate-x-0 motion-reduce:transition-none',
          menuOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex items-center justify-between gap-3 px-4 py-4">
          <div className="flex items-center gap-2">
            <Logo to={config.home} />
            <span className="rounded bg-white/10 px-1.5 py-0.5 text-[11px] font-semibold whitespace-nowrap text-white/80">{areaLabel}</span>
          </div>
          <button type="button" onClick={() => setMenuOpen(false)} className="rounded p-1 text-white/70 hover:bg-white/10 hover:text-white lg:hidden" aria-label={t('staffLayout.closeMenu')}>
            <Icon name="close" className="text-[22px]" />
          </button>
        </div>

        {/* Lối về trang mua hàng: đặt ngay dưới logo, dạng nút có viền cho dễ thấy */}
        <div className="px-3 pb-3">
          <Link
            to={ROUTES.home}
            className="flex items-center justify-center gap-2 rounded border border-white/25 px-3 py-2 text-sm font-semibold text-white transition-colors hover:border-white/50 hover:bg-white/10"
          >
            <Icon name="storefront" className="text-[18px]" />
            {t('staffLayout.backToMarketplace')}
          </Link>
        </div>

        <nav aria-label={areaLabel} className="flex-1 overflow-y-auto border-t border-white/10 px-2 pt-3">
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {menu.map((item) => {
              const isMessages = item.to === ROUTES.sellerMessages
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded px-3 py-2.5 text-sm transition-colors',
                        // bg-action (không phải bg-brand): chữ trắng trên brand chỉ 3:1, trên action 5.2:1
                        isActive ? 'bg-action font-semibold text-white' : 'text-white/80 hover:bg-white/10 hover:text-white',
                      )
                    }
                  >
                    <Icon name={item.icon} className="text-[20px]" />
                    <span className="flex-1 truncate">{t(`staffMenu.${item.labelKey}`)}</span>
                    {isMessages && unreadTotal > 0 && (
                      <span className="rounded-full bg-destructive px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                        {unreadTotal > 99 ? '99+' : unreadTotal}
                      </span>
                    )}
                  </NavLink>
                </li>
              )
            })}
          </ul>
        </nav>

        <div className="flex items-center gap-2 border-t border-white/10 px-4 py-3 text-sm">
          <div className="min-w-0 flex-1">
            <p className="m-0 truncate font-semibold">{user?.fullName}</p>
            <p className="m-0 truncate text-xs text-white/60">{user?.email}</p>
          </div>
          {/* Thông báo (N2): máy tính đặt ở đây, danh sách mở sang phải. Điện thoại dùng chuông trên thanh trên */}
          <NotificationBell
            side="right"
            align="end"
            className="text-white/80 hover:bg-white/10 hover:text-white data-[state=open]:text-white max-lg:hidden"
          />
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        {/* Thanh trên chỉ có trên điện thoại / tablet: nút mở menu + tên khu */}
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-surface px-4 py-2.5 lg:hidden">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="rounded p-1.5 text-ink hover:bg-canvas"
            aria-label={t('staffLayout.openMenu')}
            aria-expanded={menuOpen}
            aria-controls="staff-menu"
          >
            <Icon name="menu" className="text-[24px]" />
          </button>
          <span className="font-semibold">{areaLabel}</span>
          <NotificationBell className="ml-auto" />
          <Link to={ROUTES.home} className="inline-flex items-center gap-1 rounded border border-line px-2.5 py-1.5 text-xs font-semibold text-ink hover:border-action hover:text-action">
            <Icon name="storefront" className="text-[16px]" />
            {t('staffLayout.marketplace')}
          </Link>
        </header>
        <main className="min-w-0 px-4 py-4 sm:px-6 sm:py-6">
          <Outlet />
          <PageScrollRestoration />
        </main>
      </div>
    </div>
  )
}
