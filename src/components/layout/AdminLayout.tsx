import { Link, NavLink, Outlet } from 'react-router'
import AuthModal from '@/components/auth/modal/AuthModal'
import ProtectedRoute from '@/components/auth/ProtectedRoute'
import Icon from '@/components/common/Icon'
import Logo from '@/components/common/Logo'
import { ROLES } from '@/constants/business'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/hooks/useAuth'
import { cn } from '@/lib/utils'

// Mục menu Admin. Màn nào chưa có API thì chưa thêm vào đây (dashboard, đơn hàng, đấu giá... ở Sprint 3–4)
const MENU = [
  { to: ROUTES.adminUsers, icon: 'person', label: 'Users' },
  { to: ROUTES.adminCategories, icon: 'category', label: 'Categories' },
]

// Khung trang Admin (FE-215, Stitch: nexus_admin_*): menu bên trái nền tối, nội dung bên phải.
// Chỉ ADMIN vào được; khách thì mở popup đăng nhập (AuthModal gắn ở đây vì layout này không dùng MainLayout).
export default function AdminLayout() {
  return (
    <>
      <ProtectedRoute roles={[ROLES.ADMIN]}>
        <AdminShell />
      </ProtectedRoute>
      <AuthModal />
    </>
  )
}

function AdminShell() {
  const { user } = useAuth()
  return (
    <div className="min-h-dvh bg-canvas lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="flex flex-col bg-ink text-white lg:sticky lg:top-0 lg:h-dvh">
        <div className="flex items-center justify-between gap-3 px-4 py-4 lg:flex-col lg:items-start">
          <Logo to={ROUTES.adminUsers} />
          <span className="text-[11px] font-semibold tracking-[0.12em] text-white/60 uppercase">Admin console</span>
        </div>
        <nav aria-label="Admin" className="overflow-x-auto px-2 pb-2 lg:flex-1 lg:pb-0">
          <ul className="m-0 flex list-none gap-1 p-0 lg:flex-col">
            {MENU.map((item) => (
              <li key={item.to} className="shrink-0">
                <NavLink
                  to={item.to}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 rounded px-3 py-2.5 text-sm transition-colors',
                      isActive ? 'bg-brand font-semibold text-white' : 'text-white/80 hover:bg-white/10 hover:text-white',
                    )
                  }
                >
                  <Icon name={item.icon} className="text-[20px]" />
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="hidden border-t border-white/10 px-4 py-3 text-sm lg:block">
          <p className="m-0 truncate font-semibold">{user?.fullName}</p>
          <p className="m-0 truncate text-xs text-white/60">{user?.email}</p>
          <Link to={ROUTES.home} className="mt-2 inline-flex items-center gap-1.5 text-xs text-white/80 hover:text-white">
            <Icon name="storefront" className="text-[16px]" />
            Back to marketplace
          </Link>
        </div>
      </aside>
      <div className="min-w-0 px-4 py-4 sm:px-6 sm:py-6">
        <Outlet />
      </div>
    </div>
  )
}
