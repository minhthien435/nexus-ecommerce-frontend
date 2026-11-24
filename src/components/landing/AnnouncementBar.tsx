import { useTranslation } from 'react-i18next'
import Icon from '@/components/common/Icon'
import Marquee from '@/components/common/Marquee'

// Thông tin lấy theo SRS / business rules (FREE_SHIPPING_THRESHOLD, BR-02 điểm khởi đầu 50...)
const MESSAGES = [
  ['local_shipping', 'freeShipping'],
  ['bolt', 'flashSale'],
  ['gavel', 'liveAuctions'],
  ['verified_user', 'escrow'],
  ['workspace_premium', 'newMembers'],
] as const

// Dải thông báo chạy chữ trên cùng landing page
export default function AnnouncementBar() {
  const { t } = useTranslation('landing')
  return (
    <Marquee
      label={t('announcements.label')}
      duration={32}
      className="bg-brand py-1.5 text-[13px] font-medium text-white"
      buttonClassName="bg-brand text-white"
    >
      {MESSAGES.map(([icon, key]) => (
        <span key={key} className="inline-flex items-center gap-1.5 px-8 whitespace-nowrap">
          <Icon name={icon} className="text-[16px]" />
          {t(`announcements.${key}`)}
        </span>
      ))}
    </Marquee>
  )
}
