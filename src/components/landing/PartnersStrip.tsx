import { useTranslation } from 'react-i18next'
import Icon from '@/components/common/Icon'

// Đối tác thanh toán và vận chuyển: PayOS (cổng thanh toán của Nexus, thay Stripe), GHN, GHTK và footer Stitch (VNPay, MoMo, VietQR)
const PARTNERS = ['VNPay', 'MoMo', 'VietQR', 'PayOS', 'GHN Express', 'GHTK']

export default function PartnersStrip() {
  const { t } = useTranslation('landing')
  return (
    <section aria-label={t('partners.label')} className="border-b border-line bg-surface">
      <div className="page-container flex flex-wrap items-center gap-x-6 gap-y-2 py-4 text-muted">
        <span className="text-xs font-semibold tracking-wide uppercase">{t('partners.trusted')}</span>
        {PARTNERS.map((name) => (
          <span key={name} className="font-bold text-ink/70">
            {name}
          </span>
        ))}
        <span className="inline-flex items-center gap-1 text-success md:ml-auto">
          <Icon name="verified_user" className="text-[18px]" />
          {t('partners.secure')}
        </span>
      </div>
    </section>
  )
}
