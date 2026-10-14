import { Link } from 'react-router'
import Logo from '@/components/common/Logo'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/hooks/useAuth'
import { useAuthModal } from '@/hooks/useAuthModal'

// Menu nhảy tới các phần trong landing page
const NAV = [
  { href: '#features', label: 'Features' },
  { href: '#how-it-works', label: 'How it works' },
  { href: '#trust', label: 'Trust & Safety' },
]

// Header của landing page: không có thanh tìm kiếm (việc mua sắm nằm ở Home page)
export default function LandingHeader() {
  const { status } = useAuth()
  const { openModal } = useAuthModal()

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-surface">
      <div className="container flex h-[68px] items-center gap-8">
        <Logo to={ROUTES.landing} />
        <nav className="flex gap-6 font-medium text-muted max-md:hidden" aria-label="Sections">
          {NAV.map((item) => (
            <a key={item.href} href={item.href} className="transition-colors duration-200 hover:text-action">
              {item.label}
            </a>
          ))}
          <Link to={ROUTES.home} className="transition-colors duration-200 hover:text-action">
            Marketplace
          </Link>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {status === 'loading' ? (
            // Đang kiểm tra phiên: chưa biết là khách hay đã đăng nhập, không hiện nút Log in để tránh nhấp nháy
            <span className="skeleton h-8 w-[150px]" aria-hidden="true" />
          ) : status === 'authenticated' ? (
            <Link to={ROUTES.home} className="btn btn-primary btn-sm">
              Go to marketplace
            </Link>
          ) : (
            <>
              <button
                type="button"
                onClick={() => openModal('login')}
                className="btn btn-secondary btn-sm cursor-pointer"
              >
                Log in
              </button>
              <button
                type="button"
                onClick={() => openModal('register')}
                className="btn btn-primary btn-sm cursor-pointer"
              >
                Register
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
