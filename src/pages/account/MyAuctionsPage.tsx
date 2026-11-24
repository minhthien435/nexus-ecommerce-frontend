import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { auctionApi, isSampleData, type BuyerParticipationItem, type ParticipationTab } from '@/api'
import AccountSidebar from '@/components/account/AccountSidebar'
import CountdownChip from '@/components/auction/CountdownChip'
import Breadcrumb from '@/components/common/Breadcrumb'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import Pagination from '@/components/common/Pagination'
import SampleDataNote from '@/components/common/SampleDataNote'
import { SectionError } from '@/components/common/Section'
import { FALLBACK_PRODUCT_IMAGE } from '@/components/product/ProductCard'
import { Button } from '@/components/ui/button'
import { formatOrderDate } from '@/constants/orders'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { useAuth } from '@/hooks/useAuth'
import { cn } from '@/lib/utils'
import { formatMoney } from '@/utils/format'

const LIMIT = 12

type ActiveTab = Exclude<ParticipationTab, 'ALL'>

const TAB_KEYS: ActiveTab[] = ['BIDDING', 'WON']

type SettlementKey = 'PAID' | 'COMPLETED' | 'PAYMENT_TIMEOUT' | 'PENDING_PAYMENT'

const SETTLEMENT_STYLE: Record<SettlementKey, { icon: string; pill: string }> = {
  PAID: { icon: 'check_circle', pill: 'border-success/30 bg-success/10 text-success' },
  COMPLETED: { icon: 'verified', pill: 'border-success/30 bg-success/10 text-success' },
  PAYMENT_TIMEOUT: { icon: 'error', pill: 'border-danger/30 bg-danger/10 text-danger' },
  PENDING_PAYMENT: { icon: 'emoji_events', pill: 'border-amber/40 bg-amber/10 text-amber-on-white' },
}

const resolveSettlementKey = (raw: string | null | undefined): SettlementKey =>
  raw === 'PAID' || raw === 'COMPLETED' || raw === 'PAYMENT_TIMEOUT' ? raw : 'PENDING_PAYMENT'

type WonFooterNoteKey =
  | 'myAuctions.notes.paid'
  | 'myAuctions.notes.timeout'
  | 'myAuctions.notes.finalizing'
  | 'myAuctions.notes.payBeforeDeadline'

function getWonFooterNoteKey(item: BuyerParticipationItem): WonFooterNoteKey {
  if (item.settlementStatus === 'PAID' || item.settlementStatus === 'COMPLETED') {
    return 'myAuctions.notes.paid'
  }
  if (item.settlementStatus === 'PAYMENT_TIMEOUT') {
    return 'myAuctions.notes.timeout'
  }
  if (!item.orderId) {
    return 'myAuctions.notes.finalizing'
  }
  return 'myAuctions.notes.payBeforeDeadline'
}

// /account/auctions (A4): danh sách phiên đấu giá tôi đang đặt giá (Bidding) và đã thắng (Won).
export default function MyAuctionsPage() {
  const { t } = useTranslation('orders')
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const tab: ActiveTab = params.get('tab') === 'WON' ? 'WON' : 'BIDDING'
  const page = Math.max(1, Number(params.get('page')) || 1)
  const participations = useAsync(() => auctionApi.getMyParticipations({ tab, page, limit: LIMIT }), [tab, page])

  if (!user) return null

  const go = (next: { tab?: ActiveTab; page?: number }) =>
    setParams((current) => {
      const p = new URLSearchParams(current)
      if (next.tab) {
        if (next.tab === 'WON') p.set('tab', 'WON')
        else p.delete('tab')
      }
      if (next.page && next.page > 1) p.set('page', String(next.page))
      else p.delete('page')
      return p
    })

  const data = participations.data

  return (
    <main className="page-container flex flex-col gap-4 py-4 sm:py-6">
      <Breadcrumb
        items={[
          { label: t('nav.home', { ns: 'common' }), to: ROUTES.home },
          { label: t('breadcrumb.myAccount', { ns: 'account' }), to: ROUTES.account.profile },
          { label: t('myAuctions.breadcrumb') },
        ]}
      />
      <div className="grid items-start gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
        <AccountSidebar user={user} />
        <div className="flex min-w-0 flex-col gap-4">
          <header className="rounded border border-line bg-surface p-4 sm:p-6">
            <h1 className="m-0 text-xl font-semibold sm:text-2xl">{t('myAuctions.title')}</h1>
            <p className="m-0 mt-1 text-sm text-muted">
              {t('myAuctions.subtitle')}
            </p>
          </header>

          <nav
            aria-label={t('myAuctions.filterAria')}
            className="overflow-x-auto rounded border border-line bg-surface [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <ul className="m-0 flex min-w-max list-none p-0 px-2">
              {TAB_KEYS.map((tabKey) => {
                const active = tab === tabKey
                return (
                  <li key={tabKey}>
                    <button
                      type="button"
                      aria-current={active ? 'page' : undefined}
                      onClick={() => go({ tab: tabKey, page: 1 })}
                      className={cn(
                        '-mb-px cursor-pointer border-0 border-b-2 bg-transparent px-4 py-3 text-sm whitespace-nowrap transition-colors',
                        active ? 'border-action font-semibold text-action' : 'border-transparent text-muted hover:text-ink',
                      )}
                    >
                      {t(`myAuctions.tabs.${tabKey}`)}
                    </button>
                  </li>
                )
              })}
            </ul>
          </nav>

          {isSampleData('auctions') && <SampleDataNote subject="auction" />}

          {participations.error ? (
            <SectionError error={participations.error} onRetry={participations.reload} />
          ) : !data || participations.loading ? (
            <AuctionListSkeleton />
          ) : data.items.length === 0 ? (
            <EmptyState
              icon={tab === 'WON' ? 'emoji_events' : 'gavel'}
              title={tab === 'WON' ? t('myAuctions.emptyWonTitle') : t('myAuctions.emptyBiddingTitle')}
              description={tab === 'WON' ? t('myAuctions.emptyWonDesc') : t('myAuctions.emptyBiddingDesc')}
              action={
                <Button asChild>
                  <Link to={ROUTES.auctions}>
                    {tab === 'WON' ? t('myAuctions.exploreAuctions') : t('myAuctions.browseLiveAuctions')}
                  </Link>
                </Button>
              }
            />
          ) : (
            <>
              <ul className="m-0 flex list-none flex-col gap-3 p-0">
                {data.items.map((item) => (
                  <li key={item.auction.auctionId ?? item.auction.id}>
                    <ParticipationCard item={item} tab={tab} />
                  </li>
                ))}
              </ul>
              <Pagination meta={data.meta} onPageChange={(next) => go({ page: next })} />
            </>
          )}
        </div>
      </div>
    </main>
  )
}

function ParticipationCard({ item, tab }: { item: BuyerParticipationItem; tab: ActiveTab }) {
  const { t } = useTranslation('orders')
  const { auction } = item
  const isWonMode = tab === 'WON' || item.isWinner
  const auctionHref = ROUTES.auction(auction.id)
  const winningPrice = item.finalPrice ?? item.myHighestBid ?? auction.currentPrice
  const isSettledPaid = item.settlementStatus === 'PAID' || item.settlementStatus === 'COMPLETED'
  const settlementKey = resolveSettlementKey(item.settlementStatus)
  const settlementBadge = SETTLEMENT_STYLE[settlementKey]

  return (
    <article className="overflow-hidden rounded border border-line bg-surface">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line bg-canvas/60 px-4 py-2.5 text-[13px]">
        <Link to={auctionHref} className="font-semibold text-ink hover:text-action">
          {auction.code
            ? t('myAuctions.auctionCode', { code: auction.code })
            : isWonMode
              ? t('myAuctions.wonAuction')
              : t('myAuctions.liveAuction')}
        </Link>
        {auction.seller?.shopName && (
          <span className="text-muted">
            {t('myAuctions.seller')}{' '}
            {auction.seller.shopSlug ? (
              <Link to={ROUTES.shop(auction.seller.shopSlug)} className="font-medium text-ink hover:text-action">
                {auction.seller.shopName}
              </Link>
            ) : (
              <span className="font-medium text-ink">{auction.seller.shopName}</span>
            )}
          </span>
        )}
        {isWonMode ? (
          <span
            className={cn(
              'ml-auto inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-semibold whitespace-nowrap',
              settlementBadge.pill,
            )}
          >
            <Icon name={settlementBadge.icon} className="text-[15px]" />
            {t(`myAuctions.settlement.${settlementKey}`)}
          </span>
        ) : (
          <span
            className={cn(
              'ml-auto inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-semibold whitespace-nowrap',
              item.isLeading
                ? 'border-success/30 bg-success/10 text-success'
                : 'border-danger/30 bg-danger/10 text-danger',
            )}
          >
            <Icon name={item.isLeading ? 'check_circle' : 'warning'} className="text-[15px]" />
            {item.isLeading ? t('myAuctions.leading') : t('myAuctions.outbid')}
          </span>
        )}
      </header>

      <div className="flex flex-col gap-4 p-4 sm:flex-row">
        <Link to={auctionHref} className="shrink-0 self-start">
          <img
            src={auction.product.imageUrl || FALLBACK_PRODUCT_IMAGE}
            alt={auction.product.name}
            loading="lazy"
            className="size-20 rounded border border-line bg-white object-cover"
            onError={(e) => {
              if (e.currentTarget.src !== FALLBACK_PRODUCT_IMAGE) e.currentTarget.src = FALLBACK_PRODUCT_IMAGE
            }}
          />
        </Link>

        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <Link to={auctionHref} className="line-clamp-2 text-base font-semibold text-ink hover:text-action">
            {auction.product.name}
          </Link>

          {isWonMode ? (
            <dl className="m-0 grid gap-x-6 gap-y-2 sm:grid-cols-3">
              <div>
                <dt className="text-xs text-muted">{t('myAuctions.winningPrice')}</dt>
                <dd className="m-0 mt-0.5 text-base font-bold text-price tabular-nums">{formatMoney(winningPrice)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">{t('myAuctions.myWinningBid')}</dt>
                <dd className="m-0 mt-0.5 text-sm font-semibold text-ink tabular-nums">
                  {formatMoney(item.myHighestBid ?? winningPrice)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">{t('myAuctions.paymentDeadline')}</dt>
                <dd className="m-0 mt-0.5">
                  {isSettledPaid ? (
                    <span className="text-sm font-medium text-success">{t('myAuctions.paymentConfirmed')}</span>
                  ) : item.settlementStatus === 'PAYMENT_TIMEOUT' ? (
                    <span className="text-sm font-medium text-danger">{t('myAuctions.deadlinePassed')}</span>
                  ) : item.paymentDeadlineAt ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <CountdownChip endTime={item.paymentDeadlineAt} size="sm" />
                      <span className="text-xs text-muted">{formatOrderDate(item.paymentDeadlineAt)}</span>
                    </div>
                  ) : (
                    <span className="text-xs text-muted">{t('myAuctions.awaitingSettlement')}</span>
                  )}
                </dd>
              </div>
            </dl>
          ) : (
            <dl className="m-0 grid gap-x-6 gap-y-2 sm:grid-cols-3">
              <div>
                <dt className="text-xs text-muted">{t('myAuctions.currentPrice')}</dt>
                <dd className="m-0 mt-0.5 text-base font-bold text-price tabular-nums">{formatMoney(auction.currentPrice)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">{t('myAuctions.myHighestBid')}</dt>
                <dd className={cn('m-0 mt-0.5 text-sm font-semibold tabular-nums', item.isLeading ? 'text-success' : 'text-ink')}>
                  {item.myHighestBid != null ? formatMoney(item.myHighestBid) : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">{t('myAuctions.timeRemaining')}</dt>
                <dd className="m-0 mt-0.5">
                  <CountdownChip endTime={auction.endTime} size="sm" />
                </dd>
              </div>
            </dl>
          )}
        </div>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
        <p className="m-0 text-xs text-muted">
          {isWonMode
            ? t(getWonFooterNoteKey(item))
            : item.isLeading
              ? t('myAuctions.notes.holdingHighest')
              : t('myAuctions.notes.outbidNote')}
        </p>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          {isWonMode ? (
            <>
              <Button asChild variant="secondary" size="sm">
                <Link to={auctionHref}>{t('myAuctions.viewAuction')}</Link>
              </Button>
              {item.orderId ? (
                isSettledPaid ? (
                  <Button asChild variant="secondary" size="sm">
                    <Link to={ROUTES.account.order(item.orderId)}>{t('myAuctions.viewOrder')}</Link>
                  </Button>
                ) : (
                  <Button asChild size="sm">
                    <Link to={ROUTES.account.order(item.orderId)}>
                      <Icon name="payments" className="text-[16px]" />
                      {t('myAuctions.payNow')}
                    </Link>
                  </Button>
                )
              ) : (
                <Button type="button" size="sm" disabled className="cursor-not-allowed opacity-80">
                  <Icon name="hourglass_top" className="animate-spin text-[16px]" />
                  {t('myAuctions.preparingOrder')}
                </Button>
              )}
            </>
          ) : (
            <Button asChild size="sm">
              <Link to={auctionHref}>
                <Icon name="gavel" className="text-[16px]" />
                {t('myAuctions.enterRoom')}
              </Link>
            </Button>
          )}
        </div>
      </footer>
    </article>
  )
}

function AuctionListSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-hidden="true">
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="flex flex-col gap-3 rounded border border-line bg-surface p-4">
          <div className="skeleton h-4 w-1/2" />
          <div className="flex gap-4">
            <div className="skeleton size-20" />
            <div className="flex flex-1 flex-col gap-2">
              <div className="skeleton h-4 w-3/4" />
              <div className="skeleton h-3.5 w-1/2" />
            </div>
          </div>
          <div className="skeleton ml-auto h-8 w-36" />
        </div>
      ))}
    </div>
  )
}
