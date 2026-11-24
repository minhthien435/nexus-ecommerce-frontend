import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import LanguageSwitcher from '@/components/common/LanguageSwitcher'
import Logo from '@/components/common/Logo'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/hooks/useAuth'
import { useAuthModal } from '@/hooks/useAuthModal'
import { Button } from '@/components/ui/button'

// Menu nhảy tới các phần trong landing page
const NAV = [
  { href: '#features', label: 'features' },
  { href: '#how-it-works', label: 'howItWorks' },
  { href: '#trust', label: 'trust' },
] as const

// Header của landing page: không có thanh tìm kiếm (việc mua sắm nằm ở Home page)
export default function LandingHeader() {
  const { t } = useTranslation('landing')
  const { status } = useAuth()
  const { openModal } = useAuthModal()

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-surface">
      <div className="page-container flex h-[68px] items-center gap-2 sm:gap-8">
        <Logo to={ROUTES.landing} />
        <nav className="flex gap-6 font-medium text-muted max-md:hidden" aria-label={t('header.sections')}>
          {NAV.map((item) => (
            <a key={item.href} href={item.href} className="transition-colors duration-200 hover:text-action">
              {t(`header.${item.label}`)}
            </a>
          ))}
          <Link to={ROUTES.home} className="transition-colors duration-200 hover:text-action">
            {t('header.marketplace')}
          </Link>
        </nav>
        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          {/* Khách chưa đăng nhập cũng đổi được ngôn ngữ ngay ở trang giới thiệu */}
          <LanguageSwitcher />
          {status === 'loading' ? (
            // Đang kiểm tra phiên: chưa biết là khách hay đã đăng nhập, không hiện nút Log in để tránh nhấp nháy
            <span className="skeleton h-8 w-[150px]" aria-hidden="true" />
          ) : status === 'authenticated' ? (
            <Button asChild size="sm">
              <Link to={ROUTES.home}>
                {t('header.goToMarketplace')}
              </Link>
            </Button>
          ) : (
            <>
              <Button variant="secondary" size="sm" type="button" className="max-[379px]:px-2" onClick={() => openModal('login')}>
                {t('header.logIn', { ns: 'layout' })}
              </Button>
              <Button size="sm" type="button" className="max-[379px]:px-2" onClick={() => openModal('register')}>
                {t('header.register', { ns: 'layout' })}
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
