import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { landingApi } from '@/api'
import Logo from '@/components/common/Logo'
import Icon from '@/components/common/Icon'
import UserAvatar from '@/components/common/UserAvatar'
import { ROUTES } from '@/constants/routes'
import { STAFF_AREAS, staffAreasOf } from '@/constants/staff'
import { useAuth } from '@/hooks/useAuth'
import { useAuthModal } from '@/hooks/useAuthModal'
import { useCart } from '@/hooks/useCart'
import { useToast } from '@/hooks/useToast'
import { Button } from '@/components/ui/button'

export default function Header() {
  const [keywords, setKeywords] = useState<string[]>([])
  const { user, status, logout } = useAuth()
  const { openModal } = useAuthModal()
  const { showToast } = useToast()
  const { totalItems } = useCart()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [searchParams] = useSearchParams()
  // Đang ở trang tìm kiếm thì ô tìm kiếm hiện từ khóa đang tìm
  const currentKeyword = pathname === ROUTES.search ? (searchParams.get('keyword') ?? '') : ''

  useEffect(() => {
    landingApi.getTrendingKeywords().then(setKeywords).catch(() => setKeywords([]))
  }, [])

  // Tìm từ khóa mới thì bỏ các bộ lọc cũ, về trang 1
  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const keyword = String(new FormData(event.currentTarget).get('keyword') ?? '').trim()
    navigate(keyword ? `${ROUTES.search}?keyword=${encodeURIComponent(keyword)}` : ROUTES.search)
  }

  // Đăng xuất: xóa phiên, hiện toast và chuyển hẳn về Landing Page ('/')
  const handleLogout = async () => {
    const name = user?.fullName
    try {
      await logout()
    } finally {
      showToast({ type: 'success', title: 'You have been logged out', message: name ? `See you again, ${name}!` : '' })
      navigate(ROUTES.landing, { replace: true })
    }
  }

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-surface">
      <div className="page-container flex min-h-[72px] items-center gap-6 py-2.5 max-sm:flex-wrap max-sm:gap-x-3 max-sm:gap-y-2">
        <Logo />

        <form
          className="max-w-[560px] flex-1 max-sm:order-3 max-sm:max-w-none max-sm:basis-full"
          role="search"
          onSubmit={handleSearch}
        >
          <div className="flex gap-1 rounded border-2 border-brand p-[3px]">
            <input
              key={currentKeyword}
              name="keyword"
              defaultValue={currentKeyword}
              type="search"
              placeholder="Search products, auctions, sellers..."
              aria-label="Search"
              className="h-8 min-w-0 flex-1 border-0 bg-transparent px-2.5 [font:inherit] outline-none"
            />
            <Button size="sm" type="submit" aria-label="Search">
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2.2" />
                <path d="M20 20l-4-4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            </Button>
          </div>
          {keywords.length > 0 && (
            // Từ khóa nào không đủ chỗ thì rớt xuống dòng 2 và bị ẩn, không bị cắt giữa chữ
            <div className="mt-1 flex h-[18px] flex-wrap gap-x-3 overflow-hidden text-xs leading-[18px] text-muted max-md:hidden">
              <span>Trending:</span>
              {keywords.map((keyword) => (
                <Link
                  key={keyword}
                  to={`${ROUTES.search}?keyword=${encodeURIComponent(keyword)}`}
                  className="whitespace-nowrap hover:text-action"
                >
                  {keyword}
                </Link>
              ))}
            </div>
          )}
        </form>

        <nav className="ml-auto flex items-center gap-2">
          <a
            href={`${ROUTES.home}#auctions`}
            className="mr-2 inline-flex items-center gap-1.5 font-semibold transition-colors duration-200 hover:text-action max-md:hidden"
          >
            <span className="live-dot" />
            Live Auctions
          </a>

          <Link
            to={ROUTES.cart}
            className="relative mr-1 inline-flex h-9 w-9 items-center justify-center rounded transition-colors duration-200 hover:text-action max-sm:hidden"
            aria-label={totalItems > 0 ? `Cart, ${totalItems} ${totalItems === 1 ? 'item' : 'items'}` : 'Cart'}
          >
            <Icon name="shopping_cart" className="text-[24px]" />
            {totalItems > 0 && (
              <span
                className="absolute -top-0.5 -right-1 min-w-[18px] rounded bg-danger px-1 text-center text-[11px] leading-[18px] font-bold text-white tabular-nums"
                aria-hidden="true"
              >
                {totalItems > 99 ? '99+' : totalItems}
              </span>
            )}
          </Link>

          {status === 'loading' ? (
            // Đang kiểm tra phiên: chưa biết là khách hay đã đăng nhập, không hiện nút Log in để tránh nhấp nháy
            <span className="skeleton h-8 w-[150px]" aria-hidden="true" />
          ) : status === 'authenticated' ? (
            <>
              {/* Lối vào khu nhân viên (FE-301): Seller Hub cho SELLER, Support desk cho SUPPORT_STAFF, ADMIN thấy cả 3 */}
              {staffAreasOf(user?.roles).map((area) => (
                <Link
                  key={area}
                  to={STAFF_AREAS[area].home}
                  className="inline-flex items-center gap-1 text-sm font-semibold whitespace-nowrap text-action hover:underline max-md:hidden"
                >
                  <Icon name={STAFF_AREAS[area].icon} className="text-[18px]" />
                  {STAFF_AREAS[area].label}
                </Link>
              ))}
              {!user?.roles.includes('SELLER') && (
                <Link
                  to={ROUTES.sellerRegister}
                  className="inline-flex items-center gap-1 text-sm font-semibold whitespace-nowrap text-action hover:underline max-md:hidden"
                >
                  <Icon name="storefront" className="text-[18px]" />
                  Sell on Nexus
                </Link>
              )}
              <Link
                to={ROUTES.account.profile}
                className="inline-flex max-w-48 items-center gap-2 font-medium hover:text-action max-md:hidden"
                title="My account"
              >
                <UserAvatar fullName={user?.fullName} avatarUrl={user?.avatarUrl} size="sm" />
                <span className="truncate">Hi, {user?.fullName}</span>
              </Link>
              <Button variant="secondary" size="sm" type="button" onClick={handleLogout}>
                Log out
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" size="sm" type="button" onClick={() => openModal('login')}>
                Log in
              </Button>
              <Button size="sm" type="button" onClick={() => openModal('register')}>
                Register
              </Button>
            </>
          )}
        </nav>
      </div>
    </header>
  )
}
