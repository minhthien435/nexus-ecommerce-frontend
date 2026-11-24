import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { landingApi } from '@/api'
import LanguageSwitcher from '@/components/common/LanguageSwitcher'
import Logo from '@/components/common/Logo'
import Icon from '@/components/common/Icon'
import UserMenu from '@/components/layout/UserMenu'
import NotificationBell from '@/components/notifications/NotificationBell'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/hooks/useAuth'
import { useAuthModal } from '@/hooks/useAuthModal'
import { useCart } from '@/hooks/useCart'
import { useChat } from '@/hooks/useChat'
import { useToast } from '@/hooks/useToast'
import { Button } from '@/components/ui/button'

export default function Header() {
  const { t } = useTranslation('layout')
  const [keywords, setKeywords] = useState<string[]>([])
  const { user, status, logout } = useAuth()
  const { openModal } = useAuthModal()
  const { showToast } = useToast()
  const { totalItems } = useCart()
  const chat = useChat()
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
      showToast({ type: 'success', title: t('header.loggedOut'), message: name ? t('header.seeYouAgain', { name }) : '' })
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
              placeholder={t('header.searchPlaceholder')}
              aria-label={t('header.search')}
              className="h-8 min-w-0 flex-1 border-0 bg-transparent px-2.5 [font:inherit] outline-none"
            />
            <Button size="sm" type="submit" aria-label={t('header.search')}>
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2.2" />
                <path d="M20 20l-4-4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            </Button>
          </div>
          {keywords.length > 0 && (
            // Từ khóa nào không đủ chỗ thì rớt xuống dòng 2 và bị ẩn, không bị cắt giữa chữ
            <div className="mt-1 flex h-[18px] flex-wrap gap-x-3 overflow-hidden text-xs leading-[18px] text-muted max-md:hidden">
              <span>{t('header.trending')}</span>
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
            {t('header.liveAuctions')}
          </a>

          <LanguageSwitcher className="mr-1" />

          {/* Thông báo (N2): mọi tài khoản đã đăng nhập */}
          <NotificationBell />

          {/* Tin nhắn với shop (FE-C1): mở widget chat ở tab Shop messages, badge = tổng tin chưa đọc */}
          {chat.canChat && (
            <button
              type="button"
              onClick={() => chat.openWidget('shop')}
              className="relative inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded border-0 bg-transparent text-ink transition-colors duration-200 hover:text-action max-sm:hidden"
              aria-label={chat.unreadTotal > 0 ? t('header.messagesUnread', { count: chat.unreadTotal }) : t('header.messages')}
            >
              <Icon name="chat" className="text-[24px]" />
              {chat.unreadTotal > 0 && (
                <span
                  className="absolute -top-0.5 -right-1 min-w-[18px] rounded bg-danger px-1 text-center text-[11px] leading-[18px] font-bold text-white tabular-nums"
                  aria-hidden="true"
                >
                  {chat.unreadTotal > 99 ? '99+' : chat.unreadTotal}
                </span>
              )}
            </button>
          )}

          <Link
            to={ROUTES.cart}
            className="relative mr-1 inline-flex h-9 w-9 items-center justify-center rounded transition-colors duration-200 hover:text-action max-sm:hidden"
            aria-label={totalItems > 0 ? t('header.cartItems', { count: totalItems }) : t('header.cart')}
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
          ) : status === 'authenticated' && user ? (
            // Hồ sơ, đơn hàng, khu nhân viên theo role và đăng xuất gom vào 1 menu xổ xuống
            <UserMenu fullName={user.fullName} email={user.email} avatarUrl={user.avatarUrl} roles={user.roles} onLogout={handleLogout} />
          ) : (
            <>
              <Button variant="secondary" size="sm" type="button" onClick={() => openModal('login')}>
                {t('header.logIn')}
              </Button>
              <Button size="sm" type="button" onClick={() => openModal('register')}>
                {t('header.register')}
              </Button>
            </>
          )}
        </nav>
      </div>
    </header>
  )
}
