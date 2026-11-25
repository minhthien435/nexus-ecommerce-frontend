import { useState, type FormEvent } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import {
  AlertTriangle,
  Ban,
  CalendarClock,
  CheckCircle2,
  Clock,
  Layers,
  Loader2,
  Package,
  Pencil,
  Plus,
  Search,
  Store,
  Zap,
} from 'lucide-react'
import { adminApi, toApiError } from '@/api'
import FlashDealCampaignDialog from '@/components/admin/FlashDealCampaignDialog'
import FlashDealItemsDialog from '@/components/admin/FlashDealItemsDialog'
import FlashDealRegistrationsDialog from '@/components/admin/FlashDealRegistrationsDialog'
import TonePill from '@/components/admin/TonePill'
import Pagination from '@/components/common/Pagination'
import { SectionError } from '@/components/common/Section'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { formatOrderDate } from '@/constants/orders'
import { useAsync } from '@/hooks/useAsync'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type { AdminFlashDealCampaign } from '@/types'
import {
  ADMIN_FLASH_DEAL_TABS,
  adminFlashDealTabCount,
  adminFlashDealTabLabel,
  canCancelCampaign,
  canEditCampaign,
  flashDealStatusMeta,
  formatCampaignDuration,
  isAdminFlashDealTab,
  type AdminFlashDealTab,
} from '@/utils/adminFlashDeals'
import { dealSoldPercent } from '@/utils/flashDeal'
import { hasRegistration, registrationStateI18n, registrationStateOf } from '@/utils/flashDealRegistration'
import { currentIntlLocale } from '@/utils/format'

const fmt = (n: number) => n.toLocaleString(currentIntlLocale())

const LIMIT = 20

export default function AdminFlashDealsPage() {
  const { t } = useTranslation('admin')
  const { showToast } = useToast()
  const [params, setParams] = useSearchParams()

  const rawTab = params.get('status')
  const tab: AdminFlashDealTab = isAdminFlashDealTab(rawTab) ? rawTab : 'ACTIVE'
  const search = params.get('q') ?? ''
  const page = Math.max(1, Number(params.get('page')) || 1)

  const result = useAsync(
    () =>
      adminApi.listAdminFlashDeals({
        status: tab,
        search: search || undefined,
        page,
        limit: LIMIT,
      }),
    [tab, search, page],
  )

  const [searchText, setSearchText] = useState(search)
  const [campaignDialogOpen, setCampaignDialogOpen] = useState(false)
  const [editingCampaign, setEditingCampaign] = useState<AdminFlashDealCampaign | null>(null)
  const [managingCampaignId, setManagingCampaignId] = useState<string | null>(null)
  const [cancellingCampaign, setCancellingCampaign] = useState<AdminFlashDealCampaign | null>(null)
  const [reviewingCampaign, setReviewingCampaign] = useState<AdminFlashDealCampaign | null>(null)

  const updateParams = (patch: Record<string, string | undefined>) =>
    setParams((current) => {
      const next = new URLSearchParams(current)
      for (const [key, value] of Object.entries(patch)) {
        if (value) next.set(key, value)
        else next.delete(key)
      }
      if (!('page' in patch)) next.delete('page')
      return next
    })

  const handleSearchSubmit = (event: FormEvent) => {
    event.preventDefault()
    updateParams({ q: searchText.trim() || undefined })
  }

  const handleEmergencyCancel = async () => {
    if (!cancellingCampaign) return
    try {
      await adminApi.cancelAdminFlashDeal(cancellingCampaign.id)
      showToast({
        type: 'success',
        title: t('flashDeals.cancelled'),
        message: cancellingCampaign.title,
      })
      setManagingCampaignId(null)
      setCancellingCampaign(null)
      result.reload()
    } catch (err) {
      showToast({
        type: 'error',
        title: t('flashDeals.cancelFailed'),
        message: toApiError(err).message,
      })
      throw err
    }
  }

  const data = result.data
  const items = data?.items ?? []
  const summary = data?.summary

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="m-0 text-xs text-muted">{t('console')}</p>
          <h1 className="m-0 flex items-center gap-2 text-2xl font-semibold">
            <Zap className="size-6 text-action" />
            {t('flashDeals.title')}
          </h1>
          <p className="m-0 mt-0.5 text-sm text-muted">
            {t('flashDeals.subtitle')}
          </p>
        </div>
        <Button
          type="button"
          onClick={() => {
            setEditingCampaign(null)
            setCampaignDialogOpen(true)
          }}
        >
          <Plus className="size-4" />
          {t('flashDeals.create')}
        </Button>
      </header>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" role="group" aria-label={t('flashDeals.summaryAria')}>
        <button
          type="button"
          aria-pressed={tab === 'ACTIVE'}
          onClick={() => updateParams({ status: undefined })}
          className={cn(
            'flex cursor-pointer flex-col items-start gap-1 rounded border bg-surface p-4 text-left transition-colors hover:border-action',
            tab === 'ACTIVE' ? 'border-action ring-1 ring-action' : 'border-line',
          )}
        >
          <span className="flex items-center gap-1.5 text-xs font-medium text-muted">
            <Zap className="size-4 text-success" />
            {t('flashDeals.kpiActive')}
          </span>
          <span className="text-2xl font-bold text-ink tabular-nums">
            {summary ? fmt(summary.activeCount) : <span className="skeleton inline-block h-7 w-10 align-middle" />}
          </span>
        </button>

        <button
          type="button"
          aria-pressed={tab === 'SCHEDULED'}
          onClick={() => updateParams({ status: 'SCHEDULED' })}
          className={cn(
            'flex cursor-pointer flex-col items-start gap-1 rounded border bg-surface p-4 text-left transition-colors hover:border-action',
            tab === 'SCHEDULED' ? 'border-action ring-1 ring-action' : 'border-line',
          )}
        >
          <span className="flex items-center gap-1.5 text-xs font-medium text-muted">
            <Clock className="size-4 text-amber-on-white" />
            {t('flashDeals.kpiScheduled')}
          </span>
          <span className="text-2xl font-bold text-ink tabular-nums">
            {summary ? fmt(summary.scheduledCount) : <span className="skeleton inline-block h-7 w-10 align-middle" />}
          </span>
        </button>

        <button
          type="button"
          aria-pressed={tab === 'ENDED'}
          onClick={() => updateParams({ status: 'ENDED' })}
          className={cn(
            'flex cursor-pointer flex-col items-start gap-1 rounded border bg-surface p-4 text-left transition-colors hover:border-action',
            tab === 'ENDED' ? 'border-action ring-1 ring-action' : 'border-line',
          )}
        >
          <span className="flex items-center gap-1.5 text-xs font-medium text-muted">
            <CheckCircle2 className="size-4 text-muted" />
            {t('flashDeals.kpiEnded')}
          </span>
          <span className="text-2xl font-bold text-ink tabular-nums">
            {summary ? fmt(summary.endedCount) : <span className="skeleton inline-block h-7 w-10 align-middle" />}
          </span>
        </button>

        <div className="flex flex-col items-start gap-1 rounded border border-line bg-surface p-4 text-left">
          <span className="flex items-center gap-1.5 text-xs font-medium text-muted">
            <Package className="size-4 text-action" />
            {t('flashDeals.kpiSkus')}
          </span>
          <span className="text-2xl font-bold text-ink tabular-nums">
            {summary ? (
              <>
                {fmt(summary.totalItems)}
                <span className="ml-1.5 text-sm font-medium text-muted">
                  {t('flashDeals.sold', { amount: fmt(summary.totalSold) })}
                </span>
              </>
            ) : (
              <span className="skeleton inline-block h-7 w-20 align-middle" />
            )}
          </span>
        </div>
      </div>

      {/* Search */}
      <form onSubmit={handleSearchSubmit} className="flex min-w-0 flex-wrap gap-2" role="search">
        <label htmlFor="flash-deal-search" className="sr-only">
          {t('flashDeals.searchLabel')}
        </label>
        <div className="relative min-w-0 flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted" />
          <Input
            id="flash-deal-search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder={t('flashDeals.searchPlaceholder')}
            className="h-9 pl-8"
            maxLength={120}
          />
        </div>
        <Button type="submit" variant="secondary" size="sm" className="h-9">
          {t('flashDeals.search')}
        </Button>
        {search && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-9"
            onClick={() => {
              setSearchText('')
              updateParams({ q: undefined })
            }}
          >
            {t('flashDeals.clear')}
          </Button>
        )}
      </form>

      {/* Status Tabs */}
      <nav
        aria-label={t('flashDeals.statusNavAria')}
        className="flex gap-1 overflow-x-auto border-b border-line [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {ADMIN_FLASH_DEAL_TABS.map((item) => {
          const count = adminFlashDealTabCount(summary, item.value)
          return (
            <button
              key={item.value}
              type="button"
              aria-current={tab === item.value ? 'page' : undefined}
              onClick={() => updateParams({ status: item.value === 'ACTIVE' ? undefined : item.value })}
              className={cn(
                '-mb-px flex cursor-pointer items-center gap-1.5 border-0 border-b-2 bg-transparent px-3 py-2 text-sm font-medium whitespace-nowrap',
                tab === item.value ? 'border-action text-action' : 'border-transparent text-muted hover:text-ink',
              )}
            >
              {adminFlashDealTabLabel(item.value)}
              {count !== null && <span className="rounded-full bg-canvas px-1.5 text-xs text-muted tabular-nums">{count}</span>}
            </button>
          )
        })}
      </nav>

      {/* Content */}
      {result.error ? (
        <SectionError error={result.error} onRetry={result.reload} />
      ) : !data ? (
        <div className="flex flex-col gap-2 rounded border border-line bg-surface p-4" aria-busy="true">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="skeleton h-14" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded border border-line bg-surface p-10 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-canvas text-muted">
            <Zap className="size-6" />
          </div>
          <h2 className="m-0 text-base font-semibold text-ink">
            {search ? t('flashDeals.emptySearch', { search }) : t('flashDeals.emptyTab', { tab: adminFlashDealTabLabel(tab) })}
          </h2>
          <p className="m-0 max-w-md text-sm text-muted">
            {search ? t('flashDeals.emptySearchDesc') : t('flashDeals.emptyTabDesc')}
          </p>
          {!search && (
            <Button
              type="button"
              size="sm"
              className="mt-2"
              onClick={() => {
                setEditingCampaign(null)
                setCampaignDialogOpen(true)
              }}
            >
              <Plus className="size-4" />
              {t('flashDeals.create')}
            </Button>
          )}
        </div>
      ) : (
        <>
          <p className="m-0 text-sm text-muted">
            {t('flashDeals.count', { count: data.total, amount: fmt(data.total) })}
          </p>
          <div className={cn('overflow-x-auto rounded border border-line bg-surface transition-opacity', result.loading && 'opacity-60')}>
            <table className="w-full min-w-[860px] border-collapse text-left text-[13px]">
              <thead className="bg-canvas text-xs tracking-wide text-muted uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">{t('flashDeals.colCampaign')}</th>
                  <th className="px-4 py-3 font-semibold">{t('flashDeals.colSchedule')}</th>
                  <th className="px-4 py-3 font-semibold">{t('flashDeals.colSkus')}</th>
                  <th className="px-4 py-3 text-center font-semibold">{t('flashDeals.colStatus')}</th>
                  <th className="px-4 py-3 text-right font-semibold">{t('flashDeals.colActions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {items.map((campaign) => {
                  const statusMeta = flashDealStatusMeta(campaign.status)
                  const soldPct = dealSoldPercent(campaign.totalSold, campaign.totalQuota)
                  return (
                    <tr key={campaign.id} className="transition-colors hover:bg-canvas/40">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-ink">{campaign.title}</div>
                        <div className="mt-0.5 font-mono text-xs text-muted">{campaign.slug}</div>
                        {hasRegistration(campaign) && (
                          <div className="mt-1 flex items-center gap-1 text-xs text-muted">
                            <Store className="size-3.5" />
                            {t(registrationStateI18n(registrationStateOf({ registrationOpensAt: campaign.registrationOpensAt ?? null, registrationClosesAt: campaign.registrationClosesAt ?? null })).key as never, { ns: 'seller' })}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 text-xs text-ink tabular-nums">
                          <CalendarClock className="size-3.5 text-muted" />
                          <span>{formatOrderDate(campaign.startsAt)}</span>
                        </div>
                        <div className="mt-0.5 text-xs text-muted tabular-nums">
                          {t('flashDeals.ends', { date: formatOrderDate(campaign.endsAt) })}{' '}
                          <span className="font-medium text-ink">{formatCampaignDuration(campaign.startsAt, campaign.endsAt)}</span>
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <div className="max-w-[200px] space-y-1">
                          <div className="flex items-center justify-between text-xs tabular-nums">
                            <span className="font-medium text-ink">
                              {t('flashDeals.skus', { count: campaign.itemCount })}
                            </span>
                            <span className="text-muted">
                              {t('flashDeals.soldOf', { sold: campaign.totalSold, quota: campaign.totalQuota, pct: soldPct })}
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-canvas">
                            <div
                              className={cn('h-full rounded-full', soldPct >= 90 ? 'bg-danger' : 'bg-action')}
                              style={{ width: `${soldPct}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        <TonePill tone={statusMeta.tone}>{statusMeta.label}</TonePill>
                      </td>

                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {hasRegistration(campaign) && (
                            <Button type="button" variant="secondary" size="sm" onClick={() => setReviewingCampaign(campaign)}>
                              <Store className="size-3.5" />
                              {t('flashDeals.registrations')}
                              {(campaign.registrationCounts?.pending ?? 0) > 0 && (
                                <span className="rounded-full bg-action px-1.5 text-[11px] font-semibold text-white tabular-nums">
                                  {campaign.registrationCounts?.pending}
                                </span>
                              )}
                            </Button>
                          )}
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => setManagingCampaignId(campaign.id)}
                          >
                            <Layers className="size-3.5" />
                            {t('flashDeals.manageSkus')}
                          </Button>

                          {canEditCampaign(campaign.status) && (
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                setEditingCampaign(campaign)
                                setCampaignDialogOpen(true)
                              }}
                            >
                              <Pencil className="size-3.5" />
                              {t('flashDeals.edit')}
                            </Button>
                          )}

                          {canCancelCampaign(campaign.status) && (
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              className="text-danger hover:border-danger/60 hover:bg-danger/5"
                              onClick={() => setCancellingCampaign(campaign)}
                            >
                              <Ban className="size-3.5" />
                              {t('flashDeals.cancel')}
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {data.totalPages > 1 && (
            <div className="flex justify-center">
              <Pagination
                meta={{
                  page: data.page,
                  totalPages: data.totalPages,
                  hasNextPage: data.page < data.totalPages,
                  hasPrevPage: data.page > 1,
                }}
                onPageChange={(nextPage) => updateParams({ page: nextPage === 1 ? undefined : String(nextPage) })}
              />
            </div>
          )}
        </>
      )}

      {/* Create / Edit Campaign Dialog */}
      <FlashDealCampaignDialog
        open={campaignDialogOpen}
        onOpenChange={setCampaignDialogOpen}
        campaign={editingCampaign}
        onSaved={() => result.reload()}
      />

      {/* Manage SKUs Dialog */}
      <FlashDealItemsDialog
        campaignId={managingCampaignId}
        onOpenChange={(open) => !open && setManagingCampaignId(null)}
        onChanged={() => result.reload()}
        onRequestCancel={(campaign) => setCancellingCampaign(campaign)}
      />

      {/* Seller registrations (kế hoạch 23/11): mời seller, duyệt / từ chối SKU seller gửi */}
      <FlashDealRegistrationsDialog
        campaign={reviewingCampaign}
        onOpenChange={(open) => !open && setReviewingCampaign(null)}
        onChanged={() => result.reload()}
      />

      {/* Emergency Cancel Campaign Dialog */}
      <CancelCampaignDialog
        campaign={cancellingCampaign}
        onOpenChange={(open) => !open && setCancellingCampaign(null)}
        onConfirm={handleEmergencyCancel}
      />
    </div>
  )
}

function CancelCampaignDialog({
  campaign,
  onOpenChange,
  onConfirm,
}: {
  campaign: AdminFlashDealCampaign | null
  onOpenChange: (open: boolean) => void
  onConfirm: () => Promise<void>
}) {
  return (
    <Dialog open={Boolean(campaign)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {campaign && (
          <CancelCampaignForm
            key={campaign.id}
            campaign={campaign}
            onConfirm={onConfirm}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function CancelCampaignForm({
  campaign,
  onConfirm,
  onClose,
}: {
  campaign: AdminFlashDealCampaign
  onConfirm: () => Promise<void>
  onClose: () => void
}) {
  const { t } = useTranslation('admin')
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    try {
      await onConfirm()
      onClose()
    } catch {
      // Toast already shown by caller
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 text-danger">
          <AlertTriangle className="size-5" />
          {t('flashDeals.cancelTitle')}
        </DialogTitle>
        <DialogDescription>
          <Trans t={t} i18nKey="flashDeals.cancelDesc" values={{ title: campaign.title }} components={{ strong: <strong className="text-ink" /> }} />
        </DialogDescription>
      </DialogHeader>

      <DialogFooter>
        <Button type="button" variant="secondary" disabled={busy} onClick={onClose}>
          {t('flashDeals.keep')}
        </Button>
        <Button type="submit" variant="destructive" disabled={busy}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Ban className="size-4" />}
          {busy ? t('flashDeals.cancelling') : t('flashDeals.confirmCancel')}
        </Button>
      </DialogFooter>
    </form>
  )
}
