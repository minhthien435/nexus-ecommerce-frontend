import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { isComingSoon, landingApi } from '@/api'
import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'

// Thanh bên trái của Home (Stitch: nexus_buyer_home_variant_2_dense_sidebar_multi_grid): danh mục phổ biến, người bán uy tín.
// "Auction Filters" của Stitch chờ BE có API đấu giá (Sprint 3).
export default function HomeSidebar() {
  return (
    <aside aria-label="Browse" className="flex flex-col gap-3 lg:sticky lg:top-24">
      <PopularCategories />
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

function PopularCategories() {
  const { data, error, reload } = useAsync(() => landingApi.getCategories(), [])
  return (
    <Panel title="Popular Categories" icon="category">
      {error ? (
        <PanelMessage>
          Could not load categories.{' '}
          <button type="button" className="font-semibold text-action hover:underline" onClick={reload}>
            Try again
          </button>
        </PanelMessage>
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
          {data.map((category) => (
            <li key={category.id}>
              <Link
                to={`${ROUTES.search}?categoryId=${category.id}`}
                className="flex items-center gap-2.5 rounded px-2 py-2 text-[13px] transition-colors hover:bg-brand-tint hover:text-action"
              >
                <Icon name={category.icon ?? 'category'} className="text-[18px] text-muted" />
                <span className="min-w-0 flex-1 truncate">{category.name}</span>
                {category.productCount != null && (
                  <span className="rounded bg-canvas px-1.5 text-[11px] text-muted tabular-nums">{compact(category.productCount)}</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

const compact = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k` : String(n))

function TopSellers() {
  const { data, error, reload } = useAsync(() => landingApi.getTrustedSellers({ limit: 4 }), [])
  return (
    <Panel title="Top Sellers" icon="verified_user">
      {error ? (
        <PanelMessage>
          {isComingSoon(error) ? (
            'Coming soon.'
          ) : (
            <>
              Could not load sellers.{' '}
              <button type="button" className="font-semibold text-action hover:underline" onClick={reload}>
                Try again
              </button>
            </>
          )}
        </PanelMessage>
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
                <p className="m-0 flex items-center gap-1 truncate text-[13px] font-semibold">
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

function PanelMessage({ children }: { children: ReactNode }) {
  return <p className="m-0 px-2 py-3 text-[13px] text-muted">{children}</p>
}
