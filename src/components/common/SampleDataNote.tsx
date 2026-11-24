import { useTranslation } from 'react-i18next'
import Icon from '@/components/common/Icon'
import { cn } from '@/lib/utils'

/**
 * Báo đang xem dữ liệu mẫu vì BE chưa có API (chỉ xảy ra khi chạy dev, xem withSampleFallback trong api/index.ts):
 *   {isSampleData('orders') && <SampleDataNote subject="order" />}
 */
export default function SampleDataNote({ subject, className }: { subject: string; className?: string }) {
  const { t } = useTranslation('orders')
  const translatedSubject =
    subject === 'order' || subject === 'auction' ? t(`sampleData.subjects.${subject}`) : subject

  return (
    <p className={cn('m-0 flex items-center gap-2 rounded border border-dashed border-amber/60 bg-amber/10 px-3 py-2 text-[13px] text-ink', className)}>
      <Icon name="info" className="shrink-0 text-[18px] text-amber-on-white" />
      {/* Giới hạn ~75 ký tự mỗi dòng cho dễ đọc, khung vẫn rộng hết cột */}
      <span className="max-w-[75ch]">{t('sampleData.note', { subject: translatedSubject })}</span>
    </p>
  )
}
