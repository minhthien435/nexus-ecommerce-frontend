import { useContext, type ReactNode } from 'react'
import { Link } from 'react-router'
import { isComingSoon, landingApi } from '@/api'
import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { cn } from '@/lib/utils'
import { formatCategoryName } from '@/utils/category'
import { getCategoryLucideIcon } from '@/utils/categoryIcons'
import { HomeAuctionFiltersContext, isEndingSoon, isVerifiedSeller, NO_AUCTION_FILTERS, type AuctionFilterState } from './auctionFilters'

// Thanh bên trái của Home (Stitch: nexus_buyer_home_variant_2_dense_sidebar_multi_grid):
// Popular Categories, Auction Filters (lọc mục Live Auctions của Home), Top Sellers.
export default function HomeSidebar() {
  return (
    <aside aria-label="Browse" className="flex flex-col gap-3 lg:sticky lg:top-24">
      <PopularCategories />
      <AuctionFilters />
      <TopSellers />
    </aside>
  )
}

function Panel({ title, icon, action, children }: { title: string; icon: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded border border-line bg-surface">
      <header className="flex items-center justify-between gap-2 border-b border-line px-3 py-2.5">
        <h2 className="m-0 flex items-center gap-2 text-sm font-semibold">
          <Icon name={icon} className="text-[18px] text-action" />
          {title}
        </h2>
        {action}
      </header>
      <div className="p-2">{children}</div>
    </section>
  )
}

function PanelMessage({ children }: { children: ReactNode }) {
  return <p className="m-0 px-2 py-3 text-[13px] text-muted">{children}</p>
}

function Retry({ text, onRetry }: { text: string; onRetry: () => void }) {
  return (
    <PanelMessage>
      {text}{' '}
      <button type="button" className="font-semibold text-action hover:underline" onClick={onRetry}>
        Try again
      </button>
    </PanelMessage>
  )
}

const compact = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k` : String(n))

function PopularCategories() {
  const { data, error, reload } = useAsync(() => landingApi.getCategories(), [])
  return (
    <Panel title="Popular Categories" icon="category">
      {error ? (
        <Retry text="Could not load categories." onRetry={reload} />
      ) : !data ? (
        <div className="flex flex-col gap-1.5 p-1" aria-busy="true">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="skeleton h-7" />
          ))}
        </div>
      ) : data.length === 0 ? (
        <PanelMessage>No categories yet.</PanelMessage>
      ) : (
        <ul className="m-0 list-none p-0">
          {data.map((category) => {
            const IconComponent = getCategoryLucideIcon(category.slug || category.name)
            const displayName = formatCategoryName(category.name)
            return (
              <li key={category.id}>
                <Link
                  to={`${ROUTES.search}?categoryId=${category.id}`}
                  className="flex items-center gap-2.5 rounded px-2 py-2 text-[13px] transition-colors hover:bg-brand-tint hover:text-action"
                  title={displayName}
                >
                  <IconComponent className="size-4 shrink-0 text-brand" />
                  <span className="min-w-0 flex-1 truncate">{displayName}</span>
                  {category.productCount != null && (
                    <span className="rounded bg-canvas px-1.5 text-[11px] text-muted tabular-nums">{compact(category.productCount)}</span>
                  )}
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </Panel>
  )
}

// Lọc mục Live Auctions của Home. "No Reserve Price" và "Free Inspection" chưa có dữ liệu (cả BE lẫn mock)
function AuctionFilters() {
  const { filters, setFilters } = useContext(HomeAuctionFiltersContext)
  // Cùng tham số với mục Live Auctions nên dùng chung 1 request
  const { data, error } = useAsync(() => landingApi.getAuctions({ status: 'LIVE', limit: 100 }), [])
  const live = data?.items ?? []
  const active = filters.endingSoon || filters.verifiedOnly

  const toggle = (key: keyof AuctionFilterState) => setFilters({ ...filters, [key]: !filters[key] })

  return (
    <Panel
      title="Auction Filters"
      icon="tune"
      action={
        <button
          type="button"
          className="text-xs text-muted hover:text-action disabled:opacity-50 disabled:hover:text-muted"
          disabled={!active}
          onClick={() => setFilters(NO_AUCTION_FILTERS)}
        >
          Reset
        </button>
      }
    >
      {error ? (
        <PanelMessage>{isComingSoon(error) ? 'Coming soon.' : 'Could not load auctions.'}</PanelMessage>
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          <FilterRow
            label="Ending < 15 mins"
            checked={filters.endingSoon}
            onToggle={() => toggle('endingSoon')}
            trailing={<span className="rounded bg-amber/15 px-1.5 text-[11px] font-bold text-amber-on-white">Hot</span>}
            count={data ? live.filter((a) => isEndingSoon(a)).length : undefined}
          />
          <FilterRow label="No Reserve Price" disabled />
          <FilterRow
            label="Verified Sellers Only"
            checked={filters.verifiedOnly}
            onToggle={() => toggle('verifiedOnly')}
            trailing={<Icon name="verified" className="text-[16px] text-success" />}
            count={data ? live.filter(isVerifiedSeller).length : undefined}
          />
          <FilterRow label="Free Inspection" disabled />
        </ul>
      )}
    </Panel>
  )
}

interface FilterRowProps {
  label: string
  checked?: boolean
  onToggle?: () => void
  trailing?: ReactNode
  count?: number
  /** Chưa có dữ liệu để lọc */
  disabled?: boolean
}

function FilterRow({ label, checked = false, onToggle, trailing, count, disabled }: FilterRowProps) {
  return (
    <li>
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        disabled={disabled}
        title={disabled ? 'Coming soon' : undefined}
        onClick={onToggle}
        className="flex w-full items-center gap-2.5 rounded px-2 py-2 text-left text-[13px] transition-colors hover:text-action disabled:cursor-not-allowed disabled:text-muted disabled:hover:text-muted"
      >
        <span
          className={cn(
            'flex size-4 shrink-0 items-center justify-center rounded-[3px] border',
            checked ? 'border-action bg-action text-white' : 'border-line bg-surface',
          )}
          aria-hidden="true"
        >
          {checked && <Icon name="check" className="text-[14px]" />}
        </span>
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {disabled ? (
          <span className="text-[11px] text-muted">Soon</span>
        ) : (
          <>
            {trailing}
            {count != null && <span className="min-w-5 text-right text-[11px] text-muted tabular-nums">{count}</span>}
          </>
        )}
      </button>
    </li>
  )
}

function TopSellers() {
  const { data, error, reload } = useAsync(() => landingApi.getTrustedSellers({ limit: 4 }), [])
  return (
    <Panel
      title="Top Sellers"
      icon="workspace_premium"
      action={data && data.length > 0 ? <span className="text-xs font-semibold text-action">All ({data.length})</span> : undefined}
    >
      {error ? (
        isComingSoon(error) ? <PanelMessage>Coming soon.</PanelMessage> : <Retry text="Could not load sellers." onRetry={reload} />
      ) : !data ? (
        <div className="flex flex-col gap-1.5 p-1" aria-busy="true">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="skeleton h-12" />
          ))}
        </div>
      ) : data.length === 0 ? (
        <PanelMessage>No sellers yet.</PanelMessage>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {data.map((seller) => (
            <li key={seller.id} className="flex items-center gap-2.5 rounded border border-line px-2 py-2">
              <span className="flex size-9 shrink-0 items-center justify-center rounded bg-brand-tint text-xs font-bold text-action" aria-hidden="true">
                {seller.initials}
              </span>
              <div className="min-w-0 flex-1">
                <p className="m-0 flex items-center gap-1 text-[13px] font-semibold">
                  <span className="truncate">{seller.shopName}</span>
                  <Icon name="verified" label="Verified seller" className="shrink-0 text-[14px] text-success" />
                </p>
                <p className="m-0 text-[11px] text-muted tabular-nums">
                  {seller.positiveRate}% · {seller.rating.toFixed(1)} <span className="text-amber">★</span>
                </p>
              </div>
              <Button asChild variant="secondary" size="sm" className="h-7 px-2 text-xs">
                <Link to={ROUTES.shop(seller.id)}>Visit</Link>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}
