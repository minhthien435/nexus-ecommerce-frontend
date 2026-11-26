import { useTranslation } from 'react-i18next'
import { useContext, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { isComingSoon, landingApi } from '@/api'
import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { cn } from '@/lib/utils'
import { localizedCategoryName } from '@/utils/category'
import { getCategoryLucideIcon } from '@/utils/categoryIcons'
import { hasSellerReviews } from '@/utils/sellers'
import { HomeAuctionFiltersContext, isEndingSoon, isVerifiedSeller, NO_AUCTION_FILTERS, type AuctionFilterState } from './auctionFilters'

// Thanh bên trái của Home (Stitch: nexus_buyer_home_variant_2_dense_sidebar_multi_grid):
// Popular Categories, Auction Filters (lọc mục Live Auctions của Home), Top Sellers.
export default function HomeSidebar() {
  const { t } = useTranslation('home')
  return (
    <aside aria-label={t('sidebar.label')} className="flex flex-col gap-3 lg:sticky lg:top-24">
      <PopularCategories />
      <AuctionFilters />
      <TopSellers />
    </aside>
  )
}

// Khung chung của 3 mục: tiêu đề nhỏ, không kẻ ngang, nội dung sát tiêu đề cho gọn
function Panel({ title, icon, action, children }: { title: string; icon: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded border border-line bg-surface">
      <header className="flex items-center justify-between gap-2 px-3 pt-3 pb-1">
        <h2 className="m-0 flex items-center gap-2 text-sm font-semibold">
          <Icon name={icon} className="text-[18px] text-action" />
          {title}
        </h2>
        {action}
      </header>
      <div className="px-1.5 pb-2">{children}</div>
    </section>
  )
}

function PanelMessage({ children }: { children: ReactNode }) {
  return <p className="m-0 px-2 py-3 text-[13px] text-muted">{children}</p>
}

function Retry({ text, onRetry }: { text: string; onRetry: () => void }) {
  const { t } = useTranslation()
  return (
    <PanelMessage>
      {text}{' '}
      <button type="button" className="font-semibold text-action hover:underline" onClick={onRetry}>
        {t('actions.retry')}
      </button>
    </PanelMessage>
  )
}

const compact = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k` : String(n))

// Hiện trước bấy nhiêu danh mục, còn lại mở bằng "Show all"
const VISIBLE_CATEGORIES = 6

function PopularCategories() {
  const { data, error, reload } = useAsync(() => landingApi.getCategories(), [])
  const { t, i18n } = useTranslation('home')
  const [showAll, setShowAll] = useState(false)
  const list = data ?? []
  const shown = showAll ? list : list.slice(0, VISIBLE_CATEGORIES)
  const hidden = list.length - VISIBLE_CATEGORIES

  return (
    <Panel title={t('categories.title')} icon="category">
      {error ? (
        <Retry text={t('sidebar.categoriesFailed')} onRetry={reload} />
      ) : !data ? (
        <div className="flex flex-col gap-1.5 p-1" aria-busy="true">
          {Array.from({ length: VISIBLE_CATEGORIES }, (_, i) => (
            <div key={i} className="skeleton h-8" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <PanelMessage>{t('categories.empty')}</PanelMessage>
      ) : (
        <>
          <ul id="home-categories" className="m-0 list-none p-0">
            {shown.map((category) => {
              const IconComponent = getCategoryLucideIcon(category.slug || category.name)
              const displayName = localizedCategoryName(category, i18n.language)
              return (
                <li key={category.id}>
                  <Link
                    to={`${ROUTES.search}?categoryId=${category.id}`}
                    className="group flex items-center gap-2.5 rounded px-1.5 py-1.5 text-[13px] transition-colors hover:bg-brand-tint hover:text-action"
                    title={displayName}
                  >
                    <span className="flex size-7 shrink-0 items-center justify-center rounded bg-brand-tint text-action transition-colors group-hover:bg-surface">
                      <IconComponent className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1 truncate">{displayName}</span>
                    {category.productCount != null && (
                      <span className="rounded bg-canvas px-1.5 text-[11px] text-muted tabular-nums">{compact(category.productCount)}</span>
                    )}
                    <Icon name="chevron_right" className="text-[18px] text-muted opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
                  </Link>
                </li>
              )
            })}
          </ul>
          {hidden > 0 && (
            <button
              type="button"
              aria-expanded={showAll}
              aria-controls="home-categories"
              onClick={() => setShowAll((open) => !open)}
              className="mt-1 flex w-full cursor-pointer items-center justify-center gap-1 rounded px-2 py-1.5 text-xs font-semibold text-action hover:bg-brand-tint"
            >
              {showAll ? t('sidebar.showLess') : t('sidebar.showAll', { count: list.length })}
              <Icon name="expand_more" className={cn('text-[18px] transition-transform', showAll && 'rotate-180')} />
            </button>
          )}
        </>
      )}
    </Panel>
  )
}

// Lọc mục Live Auctions của Home. Chỉ hiện bộ lọc có dữ liệu thật; "No Reserve Price", "Free Inspection" (Stitch) chưa có
// dữ liệu ở BE lẫn mock nên gom thành 1 dòng "sắp có" thay cho 2 ô tick bấm không được
function AuctionFilters() {
  const { t } = useTranslation('home')
  const { filters, setFilters } = useContext(HomeAuctionFiltersContext)
  // Cùng tham số với mục Live Auctions nên dùng chung 1 request
  const { data, error } = useAsync(() => landingApi.getAuctions({ status: 'LIVE', limit: 100 }), [])
  const live = data?.items ?? []
  const active = filters.endingSoon || filters.verifiedOnly

  const toggle = (key: keyof AuctionFilterState) => setFilters({ ...filters, [key]: !filters[key] })

  return (
    <Panel
      title={t('sidebar.auctionFilters')}
      icon="tune"
      action={
        <button
          type="button"
          className="cursor-pointer text-xs font-semibold text-action hover:underline disabled:cursor-default disabled:font-normal disabled:text-muted disabled:no-underline"
          disabled={!active}
          onClick={() => setFilters(NO_AUCTION_FILTERS)}
        >
          {t('sidebar.reset')}
        </button>
      }
    >
      {error ? (
        <PanelMessage>{isComingSoon(error) ? t('sidebar.comingSoon') : t('sidebar.auctionsFailed')}</PanelMessage>
      ) : (
        <>
          <ul className="m-0 flex list-none flex-col p-0">
            <FilterRow
              label={t('sidebar.endingSoon')}
              checked={filters.endingSoon}
              onToggle={() => toggle('endingSoon')}
              trailing={<span className="rounded bg-amber/15 px-1.5 text-[11px] font-bold text-amber-on-white">{t('sidebar.hot')}</span>}
              count={data ? live.filter((a) => isEndingSoon(a)).length : undefined}
            />
            <FilterRow
              label={t('sidebar.verifiedOnly')}
              checked={filters.verifiedOnly}
              onToggle={() => toggle('verifiedOnly')}
              trailing={<Icon name="verified" className="text-[16px] text-success" />}
              count={data ? live.filter(isVerifiedSeller).length : undefined}
            />
          </ul>
          <p className="m-0 mx-1.5 mt-1 border-t border-line pt-2 text-[11px] text-muted">{t('sidebar.moreFilters')}</p>
        </>
      )}
    </Panel>
  )
}

interface FilterRowProps {
  label: string
  checked: boolean
  onToggle: () => void
  trailing?: ReactNode
  count?: number
}

function FilterRow({ label, checked, onToggle, trailing, count }: FilterRowProps) {
  return (
    <li>
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        onClick={onToggle}
        className={cn(
          'flex w-full cursor-pointer items-center gap-2.5 rounded px-1.5 py-2 text-left text-[13px] transition-colors hover:bg-brand-tint hover:text-action',
          checked && 'font-semibold text-action',
        )}
      >
        <span
          className={cn(
            'flex size-4 shrink-0 items-center justify-center rounded-[3px] border transition-colors',
            checked ? 'border-action bg-action text-white' : 'border-line bg-surface',
          )}
          aria-hidden="true"
        >
          {checked && <Icon name="check" className="text-[14px]" />}
        </span>
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {trailing}
        {count != null && <span className="min-w-6 rounded bg-canvas px-1.5 text-center text-[11px] font-normal text-muted tabular-nums">{count}</span>}
      </button>
    </li>
  )
}

function TopSellers() {
  const { t } = useTranslation('home')
  const { data, error, reload } = useAsync(() => landingApi.getTrustedSellers({ limit: 4 }), [])
  return (
    <Panel
      title={t('sidebar.topSellers')}
      icon="workspace_premium"
      action={data && data.length > 0 ? <span className="text-xs font-semibold text-action">{t('sidebar.allCount', { count: data.length })}</span> : undefined}
    >
      {error ? (
        isComingSoon(error) ? <PanelMessage>{t('sidebar.comingSoon')}</PanelMessage> : <Retry text={t('sidebar.sellersFailed')} onRetry={reload} />
      ) : !data ? (
        <div className="flex flex-col gap-1.5 p-1" aria-busy="true">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="skeleton h-12" />
          ))}
        </div>
      ) : data.length === 0 ? (
        <PanelMessage>{t('sidebar.noSellers')}</PanelMessage>
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {data.map((seller) => (
            <li key={seller.id} className="flex items-center gap-2.5 rounded px-1.5 py-2 transition-colors hover:bg-brand-tint">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-tint text-xs font-bold text-action" aria-hidden="true">
                {seller.initials}
              </span>
              <div className="min-w-0 flex-1">
                <p className="m-0 flex items-center gap-1 text-[13px] font-semibold">
                  <span className="truncate">{seller.shopName}</span>
                  <Icon name="verified" label={t('verifiedSeller', { ns: 'common' })} className="shrink-0 text-[14px] text-success" />
                </p>
                {/* Chưa có dữ liệu thì không hiện "null%" / "0.0 ★" (FE-TS-01) */}
                <p className="m-0 text-[11px] text-muted tabular-nums">
                  {hasSellerReviews(seller) ? (
                    <>
                      {seller.positiveRate != null && `${seller.positiveRate}% · `}
                      {seller.rating.toFixed(1)} <span className="text-amber">★</span>
                    </>
                  ) : (
                    t('newShopNoReviews', { ns: 'common' })
                  )}
                </p>
              </div>
              {/* Trang shop theo slug (không để lộ id); chưa có slug thì không làm link */}
              {seller.shopSlug && (
                <Button asChild variant="secondary" size="sm" className="h-7 px-2 text-xs">
                  <Link to={ROUTES.shop(seller.shopSlug)}>{t('sidebar.visit')}</Link>
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}
