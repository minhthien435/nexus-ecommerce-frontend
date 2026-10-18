import { landingApi } from '@/api'
import Icon from '@/components/common/Icon'
import { useAsync } from '@/hooks/useAsync'
import type { PlatformStats } from '@/types'

const STATS: { icon: string; key: keyof PlatformStats; suffix: string; label: string }[] = [
  { icon: 'storefront', key: 'verifiedSellers', suffix: '+', label: 'Verified sellers' },
  { icon: 'gavel', key: 'dailyLiveAuctions', suffix: '+', label: 'Live auctions daily' },
  { icon: 'shield', key: 'escrowProtectedPercent', suffix: '%', label: 'Escrow protected' },
  { icon: 'local_shipping', key: 'provincesDelivered', suffix: '', label: 'Provinces delivered' },
]

// Số liệu nền tảng (landingApi.getPlatformStats)
export default function StatsSection() {
  const { data } = useAsync(() => landingApi.getPlatformStats(), [])

  return (
    <section aria-label="Nexus in numbers" className="page-container grid grid-cols-2 gap-2 py-8 md:grid-cols-4">
      {STATS.map((stat) => (
        <div
          key={stat.key}
          className="flex flex-col items-start gap-3 rounded border border-line bg-surface p-4 sm:flex-row sm:items-center sm:gap-4 sm:p-5"
        >
          <Icon name={stat.icon} className="grid size-12 shrink-0 place-items-center rounded-full bg-brand-tint text-action" />
          <div>
            {data ? (
              <strong className="block text-[22px] leading-tight font-bold sm:text-[26px]">
                {data[stat.key].toLocaleString('en-US')}
                {stat.suffix}
              </strong>
            ) : (
              <span className="skeleton block h-8 w-20" />
            )}
            <span className="text-muted">{stat.label}</span>
          </div>
        </div>
      ))}
    </section>
  )
}
