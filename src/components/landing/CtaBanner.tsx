import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { LogoMark } from '@/components/common/Logo'
import { ROUTES } from '@/constants/routes'
import { useAuthModal } from '@/hooks/useAuthModal'
import { Button } from '@/components/ui/button'

// Khối kêu gọi đăng ký cuối landing page. Tài khoản mới bắt đầu với 50 điểm uy tín (BR-02.1).
export default function CtaBanner() {
  const { t } = useTranslation('landing')
  const { openModal } = useAuthModal()
  return (
    <section className="page-container py-10" aria-labelledby="cta-title">
      <div className="relative flex flex-wrap items-center justify-between gap-6 overflow-hidden rounded bg-brand p-8 text-white sm:p-10">
        {/* Biểu tượng Nexus mờ làm nền, đặt sau nội dung và không bắt chuột */}
        <LogoMark size={260} className="pointer-events-none absolute -top-10 left-[45%] text-white opacity-10" />
        <div className="relative">
          <h2 id="cta-title" className="m-0 text-[28px] font-bold sm:text-[32px]">
            {t('cta.title')}
          </h2>
          <p className="mt-1 mb-0 text-base opacity-90">{t('cta.text')}</p>
        </div>
        <div className="relative flex flex-wrap gap-3">
          <Button variant="white" size="lg" className="text-sm" type="button" onClick={() => openModal('register')}>
            {t('cta.createAccount')}
          </Button>
          <Button asChild variant="outline-white" size="lg" className="text-sm">
            <Link to={ROUTES.seller}>
              {t('cta.sell')}
            </Link>
          </Button>
        </div>
      </div>
    </section>
  )
}
