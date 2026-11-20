import { useState, type FormEvent } from 'react'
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
  Zap,
} from 'lucide-react'
import { adminApi, toApiError } from '@/api'
import FlashDealCampaignDialog from '@/components/admin/FlashDealCampaignDialog'
import FlashDealItemsDialog from '@/components/admin/FlashDealItemsDialog'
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
  canCancelCampaign,
  canEditCampaign,
  flashDealStatusMeta,
  formatCampaignDuration,
  isAdminFlashDealTab,
  type AdminFlashDealTab,
} from '@/utils/adminFlashDeals'
import { dealSoldPercent } from '@/utils/flashDeal'

const LIMIT = 20

const CANCEL_REASONS = [
  'Incorrect promotional pricing detected',
  'Insufficient inventory across participating SKUs',
  'Replaced by an updated seasonal campaign',
  'Emergency marketplace compliance hold',
]

export default function AdminFlashDealsPage() {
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

  const handleEmergencyCancel = async (reason: string) => {
    if (!cancellingCampaign) return
    try {
      await adminApi.cancelAdminFlashDeal(cancellingCampaign.id, reason)
      showToast({
        type: 'success',
        title: 'Campaign cancelled',
        message: cancellingCampaign.title,
      })
      setManagingCampaignId(null)
      setCancellingCampaign(null)
      result.reload()
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Could not cancel campaign',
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
          <p className="m-0 text-xs text-muted">Admin console</p>
          <h1 className="m-0 flex items-center gap-2 text-2xl font-semibold">
            <Zap className="size-6 text-action" />
            Flash deals
          </h1>
          <p className="m-0 mt-0.5 text-sm text-muted">
            Create timed Flash Deal campaigns, configure SKU discounts and quotas, and monitor live sales.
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
          Create campaign
        </Button>
      </header>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" role="group" aria-label="Flash deal summary">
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
            Active now
          </span>
          <span className="text-2xl font-bold text-ink tabular-nums">
            {summary ? summary.activeCount.toLocaleString('en-US') : <span className="skeleton inline-block h-7 w-10 align-middle" />}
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
            Scheduled
          </span>
          <span className="text-2xl font-bold text-ink tabular-nums">
            {summary ? summary.scheduledCount.toLocaleString('en-US') : <span className="skeleton inline-block h-7 w-10 align-middle" />}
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
            Ended
          </span>
          <span className="text-2xl font-bold text-ink tabular-nums">
            {summary ? summary.endedCount.toLocaleString('en-US') : <span className="skeleton inline-block h-7 w-10 align-middle" />}
          </span>
        </button>

        <div className="flex flex-col items-start gap-1 rounded border border-line bg-surface p-4 text-left">
          <span className="flex items-center gap-1.5 text-xs font-medium text-muted">
            <Package className="size-4 text-action" />
            SKUs · Units sold
          </span>
          <span className="text-2xl font-bold text-ink tabular-nums">
            {summary ? (
              <>
                {summary.totalItems.toLocaleString('en-US')}
                <span className="ml-1.5 text-sm font-medium text-muted">
                  · {summary.totalSold.toLocaleString('en-US')} sold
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
          Search Flash Deal campaigns
        </label>
        <div className="relative min-w-0 flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted" />
          <Input
            id="flash-deal-search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Search by campaign title"
            className="h-9 pl-8"
            maxLength={120}
          />
        </div>
        <Button type="submit" variant="secondary" size="sm" className="h-9">
          Search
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
            Clear
          </Button>
        )}
      </form>

      {/* Status Tabs */}
      <nav
        aria-label="Flash Deal status"
        className="flex gap-1 overflow-x-auto border-b border-line [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {ADMIN_FLASH_DEAL_TABS.map((t) => {
          const count = adminFlashDealTabCount(summary, t.value)
          return (
            <button
              key={t.value}
              type="button"
              aria-current={tab === t.value ? 'page' : undefined}
              onClick={() => updateParams({ status: t.value === 'ACTIVE' ? undefined : t.value })}
              className={cn(
                '-mb-px flex cursor-pointer items-center gap-1.5 border-0 border-b-2 bg-transparent px-3 py-2 text-sm font-medium whitespace-nowrap',
                tab === t.value ? 'border-action text-action' : 'border-transparent text-muted hover:text-ink',
              )}
            >
              {t.label}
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
            {search
              ? `No campaigns match “${search}”`
              : `No ${ADMIN_FLASH_DEAL_TABS.find((t) => t.value === tab)?.label.toLowerCase()} campaigns`}
          </h2>
          <p className="m-0 max-w-md text-sm text-muted">
            {search
              ? 'Try a different keyword or clear the search filter.'
              : 'Create a new Flash Deal campaign to schedule limited-time discounts.'}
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
              Create campaign
            </Button>
          )}
        </div>
      ) : (
        <>
          <p className="m-0 text-sm text-muted">
            {data.total.toLocaleString('en-US')} {data.total === 1 ? 'campaign' : 'campaigns'}
          </p>
          <div className={cn('overflow-x-auto rounded border border-line bg-surface transition-opacity', result.loading && 'opacity-60')}>
            <table className="w-full min-w-[860px] border-collapse text-left text-[13px]">
              <thead className="bg-canvas text-xs tracking-wide text-muted uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Campaign</th>
                  <th className="px-4 py-3 font-semibold">Schedule</th>
                  <th className="px-4 py-3 font-semibold">SKUs &amp; Progress</th>
                  <th className="px-4 py-3 text-center font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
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
                        {campaign.cancelReason && (
                          <div className="mt-1 text-xs text-danger">Reason: {campaign.cancelReason}</div>
                        )}
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 text-xs text-ink tabular-nums">
                          <CalendarClock className="size-3.5 text-muted" />
                          <span>{formatOrderDate(campaign.startsAt)}</span>
                        </div>
                        <div className="mt-0.5 text-xs text-muted tabular-nums">
                          Ends {formatOrderDate(campaign.endsAt)} ·{' '}
                          <span className="font-medium text-ink">{formatCampaignDuration(campaign.startsAt, campaign.endsAt)}</span>
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <div className="max-w-[200px] space-y-1">
                          <div className="flex items-center justify-between text-xs tabular-nums">
                            <span className="font-medium text-ink">
                              {campaign.itemCount} SKU{campaign.itemCount === 1 ? '' : 's'}
                            </span>
                            <span className="text-muted">
                              {campaign.totalSold}/{campaign.totalQuota} sold ({soldPct}%)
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
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => setManagingCampaignId(campaign.id)}
                          >
                            <Layers className="size-3.5" />
                            Manage SKUs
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
                              Edit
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
                              Cancel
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
  onConfirm: (reason: string) => Promise<void>
}) {
  return (
    <Dialog open={Boolean(campaign)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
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
  onConfirm: (reason: string) => Promise<void>
  onClose: () => void
}) {
  const [reason, setReason] = useState('')
  const [touched, setTouched] = useState(false)
  const [busy, setBusy] = useState(false)

  const trimmed = reason.trim()
  const error = !trimmed
    ? 'Please enter a cancellation reason.'
    : trimmed.length < 5
      ? 'Reason must be at least 5 characters.'
      : trimmed.length > 500
        ? 'Reason must be 500 characters or fewer.'
        : null

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setTouched(true)
    if (error || busy) return
    setBusy(true)
    try {
      await onConfirm(trimmed)
      onClose()
    } catch {
      // Toast already shown by caller
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 text-danger">
          <AlertTriangle className="size-5" />
          Cancel Flash Deal campaign?
        </DialogTitle>
        <DialogDescription>
          This will immediately stop <strong className="text-ink">{campaign.title}</strong> and revert all participating SKUs back to their regular prices.
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-wrap gap-1.5" aria-label="Common cancellation reasons">
        {CANCEL_REASONS.map((preset) => (
          <button
            key={preset}
            type="button"
            disabled={busy}
            onClick={() => setReason(preset)}
            className={cn(
              'cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium transition-colors',
              reason === preset
                ? 'border-action bg-action/10 text-action'
                : 'border-line bg-surface text-ink hover:bg-canvas',
            )}
          >
            {preset}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="fd-cancel-reason" className="text-xs font-semibold text-ink">
          Cancellation reason <span className="text-danger">*</span>
        </label>
        <textarea
          id="fd-cancel-reason"
          rows={3}
          maxLength={500}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          onBlur={() => setTouched(true)}
          disabled={busy}
          placeholder="Explain why this campaign is being cancelled…"
          aria-invalid={Boolean(touched && error)}
          className={cn(
            'w-full rounded border bg-surface p-2.5 text-sm text-ink outline-none placeholder:text-muted focus-visible:border-action',
            touched && error ? 'border-danger' : 'border-line',
          )}
        />
        <div className="flex items-center justify-between gap-2 text-xs">
          {touched && error ? (
            <span role="alert" className="text-danger">
              {error}
            </span>
          ) : (
            <span className="text-muted">Recorded for audit visibility.</span>
          )}
          <span className="text-muted tabular-nums">{trimmed.length}/500</span>
        </div>
      </div>

      <DialogFooter>
        <Button type="button" variant="secondary" disabled={busy} onClick={onClose}>
          Keep campaign
        </Button>
        <Button type="submit" variant="destructive" disabled={busy}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Ban className="size-4" />}
          {busy ? 'Cancelling…' : 'Confirm cancel'}
        </Button>
      </DialogFooter>
    </form>
  )
}
