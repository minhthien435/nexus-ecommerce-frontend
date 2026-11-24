import { useTranslation } from 'react-i18next'
import { landingApi } from '@/api'
import Icon from '@/components/common/Icon'
import { useAsync } from '@/hooks/useAsync'
import { currentIntlLocale } from '@/utils/format'
import type { PlatformStats } from '@/types'

const STATS: { icon: string; key: keyof PlatformStats; suffix: string }[] = [
  { icon: 'storefront', key: 'verifiedSellers', suffix: '+' },
  { icon: 'gavel', key: 'dailyLiveAuctions', suffix: '+' },
  { icon: 'shield', key: 'escrowProtectedPercent', suffix: '%' },
  { icon: 'local_shipping', key: 'provincesDelivered', suffix: '' },
]

// Số liệu nền tảng (landingApi.getPlatformStats)
export default function StatsSection() {
  const { t } = useTranslation('landing')
  const { data } = useAsync(() => landingApi.getPlatformStats(), [])

  return (
    <section aria-label={t('stats.label')} className="page-container grid grid-cols-2 gap-2 py-8 md:grid-cols-4">
      {STATS.map((stat) => (
        <div
          key={stat.key}
          className="flex flex-col items-start gap-3 rounded border border-line bg-surface p-4 sm:flex-row sm:items-center sm:gap-4 sm:p-5"
        >
          <Icon name={stat.icon} className="grid size-12 shrink-0 place-items-center rounded-full bg-brand-tint text-action" />
          <div>
            {data ? (
              <strong className="block text-[22px] leading-tight font-bold sm:text-[26px]">
                {data[stat.key].toLocaleString(currentIntlLocale())}
                {stat.suffix}
              </strong>
            ) : (
              <span className="skeleton block h-8 w-20" />
            )}
            <span className="text-muted">{t(`stats.${stat.key}`)}</span>
          </div>
        </div>
      ))}
    </section>
  )
}
