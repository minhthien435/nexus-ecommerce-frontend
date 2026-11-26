import { useTransition, useId } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { auctionApi, catalogApi } from '@/api'
import { useAsync } from '@/hooks/useAsync'
import type { Category } from '@/types'
import { localizedCategoryName } from '@/utils/category'
import AuctionCard from '@/components/auction/AuctionCard'
import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'

type TabKey = 'LIVE' | 'UPCOMING' | 'ENDED'

const TABS: Array<{ key: TabKey; labelKey: 'list.tabs.live' | 'list.tabs.upcoming' | 'list.tabs.ended'; dot?: boolean }> = [
  { key: 'LIVE', labelKey: 'list.tabs.live', dot: true },
  { key: 'UPCOMING', labelKey: 'list.tabs.upcoming' },
  { key: 'ENDED', labelKey: 'list.tabs.ended' },
]

const SORT_OPTIONS: Array<{
  value: string
  labelKey: 'list.sortOptions.endingSoon' | 'list.sortOptions.priceAsc' | 'list.sortOptions.priceDesc' | 'list.sortOptions.popular'
}> = [
  { value: 'ending_soon', labelKey: 'list.sortOptions.endingSoon' },
  { value: 'price_asc', labelKey: 'list.sortOptions.priceAsc' },
  { value: 'price_desc', labelKey: 'list.sortOptions.priceDesc' },
  { value: 'popular', labelKey: 'list.sortOptions.popular' },
]

export default function AuctionListPage() {
  const { t, i18n } = useTranslation('auction')
  const [searchParams, setSearchParams] = useSearchParams()
  const [, startTransition] = useTransition()
  const categorySelectId = useId()
  const sortSelectId = useId()

  // Read state from URL query
  const currentTab = (searchParams.get('tab') as TabKey) || 'LIVE'
  const categoryId = searchParams.get('category') || ''
  const sort = searchParams.get('sort') || 'ending_soon'
  const endingSoon = searchParams.get('endingSoon') === 'true'
  const page = Number(searchParams.get('page') || 1)

  // Load categories
  const { data: categories = [] } = useAsync<Category[]>(() => catalogApi.getCategories(), [])

  // Load auction list according to params using standard useAsync
  const {
    data: auctionsData,
    loading: isLoading,
    error: rawError,
    reload,
  } = useAsync(
    () =>
      auctionApi.listAuctions({
        status: currentTab,
        categoryId: categoryId || undefined,
        sort,
        endingSoon: currentTab === 'LIVE' ? endingSoon : undefined,
        page,
        limit: 15,
      }),
    [currentTab, categoryId, sort, endingSoon, page]
  )

  const error = rawError ? (rawError instanceof Error ? rawError.message : t('list.error.fallback')) : null

  const updateParam = (key: string, value: string | null) => {
    startTransition(() => {
      const next = new URLSearchParams(searchParams)
      if (value == null || value === '') {
        next.delete(key)
      } else {
        next.set(key, value)
      }
      if (key !== 'page') {
        next.delete('page')
      }
      setSearchParams(next)
    })
  }

  const handleTabChange = (tab: TabKey) => {
    startTransition(() => {
      const next = new URLSearchParams(searchParams)
      next.set('tab', tab)
      next.delete('page')
      if (tab !== 'LIVE') {
        next.delete('endingSoon')
      }
      setSearchParams(next)
    })
  }

  const handleClearFilters = () => {
    startTransition(() => {
      const next = new URLSearchParams()
      next.set('tab', currentTab)
      setSearchParams(next)
    })
  }

  const auctions = auctionsData?.items ?? []
  const meta = auctionsData?.meta

  return (
    <div className="container mx-auto px-4 py-6 max-w-7xl space-y-6">
      {/* Title & Banner */}
      <div className="rounded-xl bg-gradient-to-r from-red-950/80 via-surface to-surface p-6 border border-line shadow-sm">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-red-500/10 border border-red-500/20 px-3 py-1 text-xs font-semibold text-rose-500 mb-2">
            <span className="size-2 rounded-full bg-rose-500 animate-live-pulse" />
            {t('list.badge')}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight m-0">
            {t('list.title')}
          </h1>
          <p className="mt-2 text-sm text-muted m-0">
            {t('list.subtitle')}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-line gap-2 overflow-x-auto pb-px">
        {TABS.map((tab) => {
          const isActive = currentTab === tab.key
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => handleTabChange(tab.key)}
              className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap ${
                isActive
                  ? 'border-action text-action'
                  : 'border-transparent text-muted hover:text-foreground hover:border-line'
              }`}
            >
              {tab.dot && <span className="size-2 rounded-full bg-rose-500 animate-live-pulse" />}
              {t(tab.labelKey)}
            </button>
          )
        })}
      </div>

      {/* Filter & Sort Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface p-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Category Filter */}
          <div className="flex items-center gap-2">
            <label htmlFor={categorySelectId} className="text-xs font-medium text-muted">
              {t('list.filters.categoryLabel')}
            </label>
            <select
              id={categorySelectId}
              value={categoryId}
              onChange={(e) => updateParam('category', e.target.value)}
              className="rounded border border-line bg-surface px-3 py-1.5 text-xs font-medium text-foreground focus:border-action focus:outline-none"
            >
              <option value="">{t('list.filters.allCategories')}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {localizedCategoryName(c, i18n.language)}
                </option>
              ))}
            </select>
          </div>

          {/* Quick filter: Ending within 1 hour (Live tab only) */}
          {currentTab === 'LIVE' && (
            <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer select-none">
              <input
                type="checkbox"
                checked={endingSoon}
                onChange={(e) => updateParam('endingSoon', e.target.checked ? 'true' : null)}
                className="rounded border-line text-action focus:ring-action size-4"
              />
              <span className="flex items-center gap-1">
                <Icon name="alarm" className="text-sm text-amber-500" />
                {t('list.filters.endingWithinHour')}
              </span>
            </label>
          )}

          {(categoryId || endingSoon) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClearFilters}
              className="text-xs text-muted hover:text-foreground h-8 px-2"
            >
              <Icon name="close" className="text-sm mr-1" />
              {t('list.filters.clear')}
            </Button>
          )}
        </div>

        {/* Sort */}
        <div className="flex items-center gap-2">
          <label htmlFor={sortSelectId} className="text-xs font-medium text-muted">
            {t('list.filters.sortBy')}
          </label>
          <select
            id={sortSelectId}
            value={sort}
            onChange={(e) => updateParam('sort', e.target.value)}
            className="rounded border border-line bg-surface px-3 py-1.5 text-xs font-medium text-foreground focus:border-action focus:outline-none"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {t(opt.labelKey)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* List / Loading / Empty / Error */}
      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {Array.from({ length: 10 }).map((_, i) => (
            <div
              key={i}
              className="flex flex-col rounded border border-line bg-surface p-3 animate-pulse space-y-3"
            >
              <div className="aspect-square w-full rounded bg-line/60" />
              <div className="h-4 w-3/4 rounded bg-line/60" />
              <div className="h-4 w-1/2 rounded bg-line/60" />
              <div className="h-8 w-full rounded bg-line/60 mt-auto" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50/50 p-8 text-center space-y-3">
          <Icon name="error" className="mx-auto text-3xl text-rose-500" />
          <h3 className="text-base font-bold text-foreground m-0">{t('list.error.title')}</h3>
          <p className="text-xs text-muted max-w-md mx-auto m-0">{error}</p>
          <Button size="sm" onClick={reload}>
            {t('list.error.retry')}
          </Button>
        </div>
      ) : auctions.length === 0 ? (
        <div className="rounded-lg border border-line bg-surface p-12 text-center space-y-3">
          <Icon name="gavel" className="mx-auto text-4xl text-muted/40" />
          <h3 className="text-base font-bold text-foreground m-0">
            {currentTab === 'LIVE'
              ? t('list.empty.liveTitle')
              : currentTab === 'UPCOMING'
              ? t('list.empty.upcomingTitle')
              : t('list.empty.endedTitle')}
          </h3>
          <p className="text-xs text-muted max-w-sm mx-auto m-0">
            {t('list.empty.subtitle')}
          </p>
          {(categoryId || endingSoon) && (
            <Button size="sm" variant="secondary" onClick={handleClearFilters}>
              {t('list.filters.clear')}
            </Button>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {auctions.map((auction) => (
              <AuctionCard key={auction.id} auction={auction} />
            ))}
          </div>

          {/* Pagination */}
          {meta && meta.totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-6">
              <Button
                variant="secondary"
                size="sm"
                disabled={!meta.hasPrevPage}
                onClick={() => updateParam('page', String(meta.page - 1))}
              >
                <Icon name="chevron_left" className="text-base mr-1" />
                {t('list.pagination.previous')}
              </Button>
              <span className="text-xs font-medium text-muted px-3">
                {t('list.pagination.pageOf', { page: meta.page, total: meta.totalPages })}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={!meta.hasNextPage}
                onClick={() => updateParam('page', String(meta.page + 1))}
              >
                {t('list.pagination.next')}
                <Icon name="chevron_right" className="text-base ml-1" />
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
