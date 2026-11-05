import { useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { adminApi } from '@/api'
import ShopDetailDialog from '@/components/admin/ShopDetailDialog'
import ShopStatusBadge from '@/components/admin/ShopStatusBadge'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import Pagination from '@/components/common/Pagination'
import { SectionError } from '@/components/common/Section'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { SHOP_TRUST_LEVELS, shopTrustLevelOf } from '@/constants/shop'
import { useAsync } from '@/hooks/useAsync'
import { cn } from '@/lib/utils'
import type { AdminShopQuery, AdminShopSort, MyShop, ShopStatus } from '@/types'

const LIMIT = 20
const STATUSES: { value: ShopStatus; label: string }[] = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'SUSPENDED', label: 'Suspended' },
  { value: 'CLOSED', label: 'Closed' },
  { value: 'PENDING', label: 'Pending' },
]

const SORTS: { value: AdminShopSort; label: string }[] = [
  { value: 'createdAt:DESC', label: 'Newest first' },
  { value: 'createdAt:ASC', label: 'Oldest first' },
  { value: 'name:ASC', label: 'Name A–Z' },
  { value: 'name:DESC', label: 'Name Z–A' },
  { value: 'reputationScore:DESC', label: 'Highest reputation' },
  { value: 'ratingAvg:DESC', label: 'Highest rating' },
]

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter((word) => /\p{L}|\p{N}/u.test(word))
    .map((word) => word.match(/[\p{L}\p{N}]/u)?.[0] ?? '')
    .slice(0, 2)
    .join('')
    .toUpperCase()

const sortShops = (items: MyShop[], sort: AdminShopSort): MyShop[] => {
  if (sort === 'createdAt:DESC') return items
  const copy = [...items]
  switch (sort) {
    case 'createdAt:ASC':
      return copy.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    case 'name:ASC':
      return copy.sort((a, b) => a.name.localeCompare(b.name, 'vi'))
    case 'name:DESC':
      return copy.sort((a, b) => b.name.localeCompare(a.name, 'vi'))
    case 'reputationScore:DESC':
      return copy.sort((a, b) => b.reputationScore - a.reputationScore)
    case 'ratingAvg:DESC':
      return copy.sort((a, b) => b.ratingAvg - a.ratingAvg || b.reviewCount - a.reviewCount)
    default:
      return copy
  }
}

// /admin/shops: tìm kiếm, lọc theo trạng thái (ACTIVE, SUSPENDED, CLOSED, PENDING), sắp xếp, phân trang danh sách shop;
// bấm Manage trên từng dòng để xem hồ sơ chi tiết và cập nhật trạng thái hoạt động kèm lý do.
export default function AdminShopsPage() {
  const [params, setParams] = useSearchParams()
  const [openId, setOpenId] = useState<string | null>(null)
  const [brokenLogos, setBrokenLogos] = useState<Record<string, boolean>>({})

  const sort = (params.get('sort') as AdminShopSort) || 'createdAt:DESC'
  const query: AdminShopQuery = {
    search: params.get('search') || undefined,
    status: (params.get('status') as ShopStatus) || undefined,
    page: Number(params.get('page')) || 1,
    limit: LIMIT,
  }

  const result = useAsync(() => adminApi.listShops(query), [JSON.stringify(query)])
  const hasFilters = Boolean(query.search || query.status || sort !== 'createdAt:DESC')

  // Sau khi đổi trạng thái shop: cập nhật ngay tại chỗ, không GET lại danh sách.
  // Nếu đang lọc theo status mà shop vừa đổi sang trạng thái khác thì loại khỏi danh sách hiện tại.
  const applyChange = (updated: MyShop) => {
    const leaves = Boolean(query.status && updated.status !== query.status)
    result.setData((page) => {
      if (!page) return page
      if (!leaves) {
        return {
          ...page,
          items: page.items.map((s) => (s.id === updated.id ? { ...s, ...updated } : s)),
        }
      }
      const totalItems = Math.max(0, page.meta.totalItems - 1)
      const totalPages = Math.max(1, Math.ceil(totalItems / page.meta.limit))
      return {
        items: page.items.filter((s) => s.id !== updated.id),
        meta: {
          ...page.meta,
          totalItems,
          totalPages,
          hasNextPage: page.meta.page < totalPages,
        },
      }
    })
  }

  const update = (patch: Record<string, string | undefined>) =>
    setParams((current) => {
      const next = new URLSearchParams(current)
      for (const [key, value] of Object.entries(patch)) {
        if (value) next.set(key, value)
        else next.delete(key)
      }
      if (!('page' in patch)) next.delete('page')
      return next
    })

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    update({ search: String(new FormData(event.currentTarget).get('search') ?? '').trim() || undefined })
  }

  const data = result.data
  const items = useMemo(() => (data ? sortShops(data.items, sort) : []), [data, sort])

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="m-0 text-xs text-muted">Admin console</p>
          <h1 className="m-0 text-2xl font-semibold">Shops</h1>
        </div>
        {data && (
          <p className="m-0 text-sm text-muted">
            {data.meta.totalItems.toLocaleString('en-US')} {data.meta.totalItems === 1 ? 'shop' : 'shops'}
          </p>
        )}
      </header>

      <section aria-label="Filters" className="flex flex-col gap-3 rounded border border-line bg-surface p-4 md:flex-row md:items-center">
        <form role="search" onSubmit={submitSearch} className="flex flex-1 gap-2">
          <Input
            key={query.search ?? ''}
            name="search"
            type="search"
            defaultValue={query.search}
            placeholder="Search by shop name, slug, email or phone"
            aria-label="Search shops"
          />
          <Button type="submit" variant="secondary" aria-label="Search">
            <Icon name="search" className="text-[18px]" />
          </Button>
        </form>
        <div className="grid grid-cols-2 gap-2 md:flex">
          <NativeSelect aria-label="Status" value={query.status ?? ''} onChange={(e) => update({ status: e.target.value || undefined })}>
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect
            aria-label="Sort"
            value={sort}
            onChange={(e) => update({ sort: e.target.value === 'createdAt:DESC' ? undefined : e.target.value })}
          >
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </NativeSelect>
        </div>
        {hasFilters && (
          <Button variant="ghost" size="sm" onClick={() => setParams(new URLSearchParams())}>
            Reset
          </Button>
        )}
      </section>

      {result.error ? (
        <SectionError error={result.error} onRetry={result.reload} />
      ) : !data ? (
        <div className="flex flex-col gap-2 rounded border border-line bg-surface p-4" aria-busy="true">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="skeleton h-14" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon="storefront"
          title="No shops found"
          description={hasFilters ? 'No shop matches these filters.' : 'There are no registered shops on the marketplace yet.'}
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={() => setParams(new URLSearchParams())}>
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className={cn('relative overflow-x-auto rounded border border-line bg-surface transition-opacity', result.loading && 'opacity-60')}>
            <table className="w-full min-w-[820px] border-collapse text-left text-[13px]">
              <thead className="bg-canvas text-xs tracking-wide text-muted uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Shop</th>
                  <th className="px-4 py-3 font-semibold">Contact & Warehouse</th>
                  <th className="px-4 py-3 font-semibold">Reputation & Rating</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((shop, idx) => {
                  const trustKey = shopTrustLevelOf(shop.reputationScore)
                  const trustInfo = SHOP_TRUST_LEVELS.find((t) => t.key === trustKey) ?? SHOP_TRUST_LEVELS[SHOP_TRUST_LEVELS.length - 1]
                  const showLogo = Boolean(shop.logoUrl && !brokenLogos[shop.id])
                  return (
                    <tr
                      key={shop.id}
                      className={cn('border-t border-line hover:bg-canvas/60', idx % 2 === 1 && 'bg-canvas/25')}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-brand-tint text-xs font-bold text-action">
                            {showLogo ? (
                              <img
                                src={shop.logoUrl!}
                                alt=""
                                className="size-full object-cover"
                                onError={() => setBrokenLogos((prev) => ({ ...prev, [shop.id]: true }))}
                              />
                            ) : (
                              initialsOf(shop.name) || <Icon name="storefront" className="text-[18px]" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="m-0 truncate text-sm font-semibold text-ink">{shop.name}</p>
                            <p className="m-0 truncate text-xs text-muted">
                              /shop/{shop.slug} · Opened {new Date(shop.createdAt).toLocaleDateString('en-GB')}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="max-w-[260px] px-4 py-3">
                        <p className="m-0 font-medium tabular-nums">
                          {shop.phone}
                          {shop.email ? <span className="font-normal text-muted"> · {shop.email}</span> : null}
                        </p>
                        <p className="m-0 truncate text-xs text-muted" title={shop.warehouseAddress}>
                          {shop.warehouseAddress || '—'}
                        </p>
                      </td>

                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={cn('rounded px-1.5 py-0.5 text-[11px] font-bold', trustInfo.badgeClass)}>
                            {trustInfo.label}
                          </span>
                          <span className="rounded border border-line px-1.5 py-0.5 text-[11px] font-semibold tabular-nums">
                            {shop.reputationScore}/100
                          </span>
                        </div>
                        <p className="m-0 mt-1 text-xs text-muted tabular-nums">
                          {shop.reviewCount > 0 ? (
                            <>
                              ★ {shop.ratingAvg.toFixed(1)} ({shop.reviewCount.toLocaleString('en-US')}) ·{' '}
                            </>
                          ) : (
                            <>No reviews · </>
                          )}
                          {shop.followerCount.toLocaleString('en-US')} followers
                        </p>
                      </td>

                      <td className="px-4 py-3">
                        <ShopStatusBadge status={shop.status} />
                      </td>

                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setOpenId(shop.id)}
                          aria-label={`Manage ${shop.name}`}
                        >
                          Manage
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <Pagination meta={data.meta} onPageChange={(page) => update({ page: page > 1 ? String(page) : undefined })} />
        </>
      )}

      <ShopDetailDialog shopId={openId} onClose={() => setOpenId(null)} onChanged={applyChange} />
    </div>
  )
}

