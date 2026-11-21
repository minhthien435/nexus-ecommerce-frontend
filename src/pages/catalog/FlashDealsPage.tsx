import { Link, useSearchParams } from 'react-router'
import { flashDealApi } from '@/api'
import Breadcrumb from '@/components/common/Breadcrumb'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import Pagination from '@/components/common/Pagination'
import { CardGrid, SectionError } from '@/components/common/Section'
import FlashCountdown from '@/components/flashDeal/FlashCountdown'
import FlashDealCard from '@/components/flashDeal/FlashDealCard'
import { ProductCardSkeleton } from '@/components/product/ProductCard'
import { Button } from '@/components/ui/button'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { useCountdown } from '@/hooks/useCountdown'
import { cn } from '@/lib/utils'
import type { FlashDealCampaign } from '@/types'
import { campaignPhase, campaignTimeLabel, pickCampaign } from '@/utils/flashDeal'
import { formatDateTime } from '@/utils/format'

const LIMIT = 12

// /flash-deals (FE-FD-01): tab khung giờ (GET /flash-deals/campaigns), đợt đang chạy thì hiện lưới deal
// (GET /flash-deals/active) + đồng hồ tới giờ kết thúc; đợt sắp diễn ra thì đếm ngược tới giờ mở.
// Đợt đang xem và trang nằm trên URL (?slot=<slug>&page=2) nên F5 / Back giữ nguyên.
export default function FlashDealsPage() {
  const [params, setParams] = useSearchParams()
  const campaigns = useAsync(() => flashDealApi.getFlashDealCampaigns(), [])
  const selected = campaigns.data ? pickCampaign(campaigns.data, params.get('slot')) : null

  const select = (campaign: FlashDealCampaign) =>
    setParams((current) => {
      const next = new URLSearchParams(current)
      next.set('slot', campaign.slug)
      next.delete('page')
      return next
    })

  return (
    <main className="page-container flex flex-col gap-4 py-4 sm:py-6">
      <Breadcrumb items={[{ label: 'Home', to: ROUTES.home }, { label: 'Flash Deals' }]} />

      <header className="flex flex-col gap-1 rounded border border-line bg-surface p-4 sm:p-6">
        <h1 className="m-0 flex items-center gap-2 text-xl font-semibold sm:text-2xl">
          <Icon name="bolt" className="text-[28px] text-price" />
          Flash Deals
        </h1>
        <p className="m-0 text-sm text-muted">Limited stock at flash prices, a few hours at a time. Each buyer can get only a few per deal.</p>
      </header>

      {campaigns.error ? (
        <SectionError error={campaigns.error} onRetry={campaigns.reload} />
      ) : !campaigns.data ? (
        <div className="skeleton h-14 rounded" aria-busy="true" />
      ) : !selected ? (
        <EmptyState
          icon="bolt"
          title="No flash sales right now"
          description="New flash sales open every day. Check back soon."
          action={
            <Button asChild variant="secondary">
              <Link to={ROUTES.search}>Browse all products</Link>
            </Button>
          }
        />
      ) : (
        <>
          <nav aria-label="Flash sale time slots" className="flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {campaigns.data.map((campaign) => (
              <SlotTab key={campaign.id} campaign={campaign} active={campaign.id === selected.id} onSelect={() => select(campaign)} />
            ))}
          </nav>
          <SlotContent key={selected.id} campaign={selected} />
        </>
      )}
    </main>
  )
}

function SlotTab({ campaign, active, onSelect }: { campaign: FlashDealCampaign; active: boolean; onSelect: () => void }) {
  // Đổi giai đoạn đúng lúc tới giờ (useCountdown chạy lại mỗi giây tới mốc gần nhất)
  useCountdown(campaignPhase(campaign) === 'UPCOMING' ? campaign.startsAt : campaign.endsAt)
  const phase = campaignPhase(campaign)
  return (
    <button
      type="button"
      aria-current={active ? 'true' : undefined}
      onClick={onSelect}
      className={cn(
        'flex min-w-32 shrink-0 cursor-pointer flex-col items-center gap-0.5 rounded border px-4 py-2 text-center transition-colors',
        active ? 'border-price bg-price text-white' : 'border-line bg-surface text-ink hover:border-price',
      )}
    >
      <span className="text-lg font-bold tabular-nums">{campaignTimeLabel(campaign)}</span>
      <span className={cn('text-xs', active ? 'text-white/90' : phase === 'LIVE' ? 'font-semibold text-price' : 'text-muted')}>
        {phase === 'LIVE' ? 'Live now' : phase === 'UPCOMING' ? 'Coming up' : 'Ended'}
      </span>
    </button>
  )
}

function SlotContent({ campaign }: { campaign: FlashDealCampaign }) {
  useCountdown(campaignPhase(campaign) === 'UPCOMING' ? campaign.startsAt : campaign.endsAt)
  const phase = campaignPhase(campaign)

  if (phase === 'UPCOMING') {
    return (
      <section aria-label={campaign.title} className="flex flex-col items-center gap-3 rounded border border-line bg-surface px-4 py-10 text-center">
        <Icon name="schedule" className="text-[36px] text-price" />
        <h2 className="m-0 text-lg font-semibold">{campaign.title}</h2>
        <p className="m-0 text-sm text-muted">Starts {formatDateTime(campaign.startsAt)}</p>
        <p className="m-0 flex items-center gap-2 text-sm font-medium">
          Starts in <FlashCountdown to={campaign.startsAt} label="Flash sale starts in" />
        </p>
        <p className="m-0 text-xs text-muted">Deals appear here when this flash sale starts.</p>
      </section>
    )
  }
  if (phase === 'ENDED') {
    return <EmptyState icon="event_busy" title={`${campaign.title} has ended`} description="Pick another time slot above." />
  }
  return <LiveDeals campaign={campaign} />
}

function LiveDeals({ campaign }: { campaign: FlashDealCampaign }) {
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number(params.get('page')) || 1)
  const deals = useAsync(() => flashDealApi.getActiveFlashDeals({ page, limit: LIMIT, campaignId: campaign.id }), [page, campaign.id])

  const goTo = (next: number) =>
    setParams((current) => {
      const p = new URLSearchParams(current)
      if (next > 1) p.set('page', String(next))
      else p.delete('page')
      return p
    })

  // Gửi campaignId nên BE trả đúng đợt của tab; phòng khi BE trả đợt khác thì báo trống, không hiện nhầm deal
  const otherCampaign = deals.data?.campaign && deals.data.campaign.id !== campaign.id

  return (
    <section aria-label={campaign.title} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded bg-price px-4 py-3 text-white">
        <h2 className="m-0 flex items-center gap-2 text-base font-semibold">
          <Icon name="bolt" className="text-[22px]" />
          {campaign.title}
        </h2>
        <span className="flex items-center gap-2 text-sm">
          Ends in <FlashCountdown to={campaign.endsAt} label="Flash sale ends in" tone="light" />
        </span>
      </div>

      {deals.error ? (
        <SectionError error={deals.error} onRetry={deals.reload} />
      ) : !deals.data ? (
        <CardGrid columns={4}>
          {Array.from({ length: 8 }, (_, i) => (
            <ProductCardSkeleton key={i} />
          ))}
        </CardGrid>
      ) : otherCampaign || deals.data.items.length === 0 ? (
        <EmptyState icon="bolt" title="No deals in this slot yet" description="Deals for this time slot will show up here." />
      ) : (
        <>
          <CardGrid columns={4} className={cn(deals.loading && 'opacity-60')}>
            {deals.data.items.map((deal) => (
              <FlashDealCard key={deal.flashDealItemId} deal={deal} />
            ))}
          </CardGrid>
          <Pagination meta={deals.data.meta} onPageChange={goTo} />
        </>
      )}
    </section>
  )
}
