import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { adminApi, toApiError } from '@/api'
import Icon from '@/components/common/Icon'
import { SectionError } from '@/components/common/Section'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ROUTES } from '@/constants/routes'
import { DEFAULT_SHOP_BANNER, SHOP_TRUST_LEVELS, shopTrustLevelOf } from '@/constants/shop'
import { useAsync } from '@/hooks/useAsync'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type { MyShop, ShopStatus } from '@/types'
import ShopStatusBadge from './ShopStatusBadge'
import UserStatusBadge from './UserStatusBadge'

interface ShopDetailDialogProps {
  shopId: string | null
  onClose: () => void
  /** Gọi sau khi đổi trạng thái shop để danh sách cập nhật đúng dòng đó */
  onChanged: (shop: MyShop) => void
}

type ManagedStatus = 'ACTIVE' | 'SUSPENDED' | 'CLOSED'

const STATUS_ACTIONS: Record<
  ManagedStatus,
  {
    label: string
    confirmLabel: string
    icon: string
    destructive?: boolean
    description: string
    presets: string[]
  }
> = {
  ACTIVE: {
    label: 'Activate shop',
    confirmLabel: 'Confirm activation',
    icon: 'check_circle',
    description: 'Reactivate this shop so its storefront and products become visible to buyers again.',
    presets: [
      'Verification completed and approved',
      'Appeal reviewed — compliance issue resolved',
      'Seller documentation verified',
    ],
  },
  SUSPENDED: {
    label: 'Suspend shop',
    confirmLabel: 'Suspend shop',
    icon: 'pause',
    destructive: true,
    description: 'Temporarily suspend this shop. Its storefront and products will be hidden until an admin reactivates it.',
    presets: [
      'Policy violation under investigation',
      'Counterfeit or prohibited items reported',
      'High cancellation or dispute rate',
      'Invalid warehouse or contact information',
    ],
  },
  CLOSED: {
    label: 'Close shop',
    confirmLabel: 'Close shop',
    icon: 'cancel',
    destructive: true,
    description: 'Close this shop on the marketplace. Products from a closed shop will no longer be listed publicly.',
    presets: [
      'Severe or repeated marketplace policy violations',
      'Fraudulent seller activity confirmed',
      'Closed per seller request',
    ],
  },
}

const formatDate = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'

const formatDateTime = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—'

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter((word) => /\p{L}|\p{N}/u.test(word))
    .map((word) => word.match(/[\p{L}\p{N}]/u)?.[0] ?? '')
    .slice(0, 2)
    .join('')
    .toUpperCase()

// Hồ sơ chi tiết shop (GET /admin/shops/:id) và đổi trạng thái hoạt động kèm lý do (PATCH /admin/shops/:id/status)
export default function ShopDetailDialog({ shopId, onClose, onChanged }: ShopDetailDialogProps) {
  const { showToast } = useToast()
  const detail = useAsync(() => (shopId ? adminApi.getShop(shopId) : Promise.resolve(null)), [shopId])
  const [logoBroken, setLogoBroken] = useState(false)
  const [targetStatus, setTargetStatus] = useState<ManagedStatus | null>(null)
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const shop = detail.data

  const selectAction = (next: ManagedStatus) => {
    if (targetStatus === next) {
      setTargetStatus(null)
      setReason('')
    } else {
      setTargetStatus(next)
      setReason('')
    }
  }

  const handleClose = () => {
    if (submitting) return
    setTargetStatus(null)
    setReason('')
    setLogoBroken(false)
    onClose()
  }

  const submitStatusChange = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!shop || !targetStatus || submitting) return
    const trimmedReason = reason.trim()
    if (!trimmedReason) {
      showToast({ type: 'error', title: 'Reason required', message: 'Please enter a reason before updating the shop status.' })
      return
    }
    setSubmitting(true)
    try {
      const updated = await adminApi.updateShopStatus(shop.id, {
        status: targetStatus as ShopStatus,
        reason: trimmedReason,
      })
      detail.setData(() => updated)
      onChanged(updated)
      showToast({
        type: 'success',
        title:
          targetStatus === 'ACTIVE'
            ? 'Shop activated'
            : targetStatus === 'SUSPENDED'
              ? 'Shop suspended'
              : 'Shop closed',
        message: `${updated.name} is now ${targetStatus.toLowerCase()}.`,
      })
      setTargetStatus(null)
      setReason('')
    } catch (e) {
      showToast({ type: 'error', title: 'Could not update shop status', message: toApiError(e).message })
    } finally {
      setSubmitting(false)
    }
  }

  const trustKey = shop ? shopTrustLevelOf(shop.reputationScore) : 'STANDARD'
  const trustInfo = SHOP_TRUST_LEVELS.find((t) => t.key === trustKey) ?? SHOP_TRUST_LEVELS[SHOP_TRUST_LEVELS.length - 1]
  const availableTargets: ManagedStatus[] = shop
    ? (['ACTIVE', 'SUSPENDED', 'CLOSED'] as ManagedStatus[]).filter((s) => s !== shop.status)
    : []

  return (
    <Dialog open={shopId !== null} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Shop details</DialogTitle>
          <DialogDescription>Inspect shop profile, owner identity, warehouse address and manage operating status.</DialogDescription>
        </DialogHeader>

        {detail.error ? (
          <SectionError error={detail.error} onRetry={detail.reload} />
        ) : !shop ? (
          <div className="flex flex-col gap-3" aria-busy="true">
            <div className="skeleton h-28 rounded" />
            <div className="skeleton h-24 rounded" />
            <div className="skeleton h-24 rounded" />
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {/* 1. Banner + Logo + Thông tin tóm tắt */}
            <div className="overflow-hidden rounded border border-line bg-surface">
              <div className="relative h-24 bg-canvas border-b border-line overflow-hidden">
                <img
                  src={shop.bannerUrl || DEFAULT_SHOP_BANNER}
                  alt=""
                  className="size-full object-cover"
                  onError={(e) => {
                    if (!e.currentTarget.src.endsWith(DEFAULT_SHOP_BANNER)) e.currentTarget.src = DEFAULT_SHOP_BANNER
                  }}
                />
              </div>

              <div className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-brand-tint text-base font-bold text-action">
                      {shop.logoUrl && !logoBroken ? (
                        <img src={shop.logoUrl} alt="" className="size-full object-cover" onError={() => setLogoBroken(true)} />
                      ) : (
                        initialsOf(shop.name) || <Icon name="storefront" className="text-[24px]" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="m-0 truncate text-lg font-bold text-ink">{shop.name}</h3>
                        <ShopStatusBadge status={shop.status} />
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className={cn('rounded px-1.5 py-0.5 text-[11px] font-bold', trustInfo.badgeClass)}>
                          {trustInfo.label}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded border border-line bg-canvas px-1.5 py-0.5 text-[11px] font-semibold text-ink tabular-nums">
                          <Icon name="shield" className="text-[13px] text-action" />
                          Reputation {shop.reputationScore}/100
                        </span>
                      </div>
                    </div>
                  </div>

                  <Link
                    to={ROUTES.shop(shop.slug)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded border border-line bg-canvas px-2.5 py-1.5 text-xs font-semibold text-action hover:border-action"
                  >
                    <span>/shop/{shop.slug}</span>
                    <Icon name="open_in_new" className="text-[14px]" />
                  </Link>
                </div>

                {shop.headline && <p className="m-0 mt-2.5 text-sm font-medium text-ink">{shop.headline}</p>}
                {shop.description && <p className="m-0 mt-1 text-xs leading-relaxed text-muted line-clamp-3">{shop.description}</p>}

                <dl className="m-0 mt-3 grid grid-cols-3 divide-x divide-line rounded border border-line bg-canvas/50 text-center">
                  <div className="flex flex-col gap-0.5 px-2 py-2">
                    <dt className="text-[11px] text-muted">Rating</dt>
                    <dd className="m-0 text-sm font-semibold tabular-nums">
                      {shop.reviewCount > 0 ? (
                        <span className="inline-flex items-center gap-0.5">
                          <Icon name="star" className="text-[15px] text-amber" />
                          {shop.ratingAvg.toFixed(1)}
                          <span className="text-xs font-normal text-muted">({shop.reviewCount.toLocaleString('en-US')})</span>
                        </span>
                      ) : (
                        <span className="text-xs font-normal text-muted">No reviews</span>
                      )}
                    </dd>
                  </div>
                  <div className="flex flex-col gap-0.5 px-2 py-2">
                    <dt className="text-[11px] text-muted">Followers</dt>
                    <dd className="m-0 text-sm font-semibold tabular-nums">{shop.followerCount.toLocaleString('en-US')}</dd>
                  </div>
                  <div className="flex flex-col gap-0.5 px-2 py-2">
                    <dt className="text-[11px] text-muted">Opened</dt>
                    <dd className="m-0 text-sm font-semibold">{formatDate(shop.createdAt)}</dd>
                  </div>
                </dl>
              </div>
            </div>

            {/* 2. Hồ sơ kho hàng & pháp lý + Chủ sở hữu */}
            <div className="grid gap-3 sm:grid-cols-2">
              <section className="flex flex-col gap-2 rounded border border-line bg-surface p-3.5">
                <h4 className="m-0 flex items-center gap-1.5 text-xs font-bold tracking-wide text-muted uppercase">
                  <Icon name="storefront" className="text-[16px] text-action" />
                  Shop & Warehouse
                </h4>
                <dl className="m-0 grid grid-cols-[105px_minmax(0,1fr)] gap-x-2 gap-y-1.5 text-[13px]">
                  <dt className="text-muted">Shop ID</dt>
                  <dd className="m-0 truncate font-mono text-xs" title={shop.id}>
                    {shop.id}
                  </dd>
                  <dt className="text-muted">Hotline</dt>
                  <dd className="m-0 font-medium tabular-nums">{shop.phone || '—'}</dd>
                  <dt className="text-muted">Shop email</dt>
                  <dd className="m-0 break-all">{shop.email || '—'}</dd>
                  {shop.identityNumber && (
                    <>
                      <dt className="text-muted">ID / Tax code</dt>
                      <dd className="m-0 font-mono text-xs font-semibold tabular-nums">{shop.identityNumber}</dd>
                    </>
                  )}
                  <dt className="text-muted">Warehouse</dt>
                  <dd className="m-0 break-words">{shop.warehouseAddress || '—'}</dd>
                  <dt className="text-muted">Updated</dt>
                  <dd className="m-0 text-xs text-muted">{formatDateTime(shop.updatedAt)}</dd>
                </dl>
              </section>

              <section className="flex flex-col gap-2 rounded border border-line bg-surface p-3.5">
                <h4 className="m-0 flex items-center gap-1.5 text-xs font-bold tracking-wide text-muted uppercase">
                  <Icon name="person" className="text-[16px] text-action" />
                  Owner (Seller Account)
                </h4>
                <dl className="m-0 grid grid-cols-[95px_minmax(0,1fr)] gap-x-2 gap-y-1.5 text-[13px]">
                  <dt className="text-muted">Full name</dt>
                  <dd className="m-0 flex flex-wrap items-center gap-1.5 font-semibold">
                    <span>{shop.seller.fullName}</span>
                    <UserStatusBadge status={shop.seller.status} />
                  </dd>
                  <dt className="text-muted">Email</dt>
                  <dd className="m-0 break-all">{shop.seller.email}</dd>
                  <dt className="text-muted">Phone</dt>
                  <dd className="m-0 tabular-nums">{shop.seller.phone || '—'}</dd>
                  <dt className="text-muted">Seller ID</dt>
                  <dd className="m-0 truncate font-mono text-xs" title={shop.seller.id}>
                    {shop.seller.id}
                  </dd>
                </dl>
              </section>
            </div>

            {/* 3. Quản lý trạng thái hoạt động (PATCH /api/v1/admin/shops/:id/status) */}
            <section className="flex flex-col gap-3 rounded border border-line bg-surface p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="m-0 text-[13px] font-semibold text-ink">Shop operating status</h4>
                  <p className="m-0 text-xs text-muted">
                    Change status between Active, Suspended or Closed. Every change is recorded in the audit log with your reason.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {availableTargets.map((statusKey) => {
                    const cfg = STATUS_ACTIONS[statusKey]
                    const selected = targetStatus === statusKey
                    return (
                      <Button
                        key={statusKey}
                        type="button"
                        size="sm"
                        variant={selected ? (cfg.destructive ? 'destructive' : 'default') : 'secondary'}
                        disabled={submitting}
                        onClick={() => selectAction(statusKey)}
                      >
                        <Icon name={cfg.icon} className="text-[16px]" />
                        {cfg.label}
                      </Button>
                    )
                  })}
                </div>
              </div>

              {targetStatus && (
                <form onSubmit={submitStatusChange} className="flex flex-col gap-3 rounded border border-line bg-canvas p-3">
                  <div className="flex items-start gap-2">
                    <Icon
                      name={STATUS_ACTIONS[targetStatus].destructive ? 'warning' : 'info'}
                      className={cn(
                        'mt-0.5 shrink-0 text-[18px]',
                        STATUS_ACTIONS[targetStatus].destructive ? 'text-danger' : 'text-action',
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="m-0 text-[13px] font-semibold text-ink">
                        {STATUS_ACTIONS[targetStatus].label}: {shop.name}
                      </p>
                      <p className="m-0 mt-0.5 text-xs text-muted">{STATUS_ACTIONS[targetStatus].description}</p>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-muted">Quick reasons:</span>
                    <div className="flex flex-wrap gap-1.5">
                      {STATUS_ACTIONS[targetStatus].presets.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setReason(preset)}
                          className={cn(
                            'cursor-pointer rounded border px-2 py-1 text-left text-xs transition-colors',
                            reason === preset
                              ? 'border-action bg-brand-tint font-semibold text-action'
                              : 'border-line bg-surface text-ink hover:border-action',
                          )}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label htmlFor="shop-status-reason" className="text-xs font-semibold text-ink">
                      Reason <span className="text-danger">*</span>
                    </label>
                    <textarea
                      id="shop-status-reason"
                      name="reason"
                      rows={2}
                      required
                      maxLength={500}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Enter the reason for changing this shop's status (1–500 characters)…"
                      className="w-full rounded border border-input bg-surface px-3 py-2 font-sans text-sm text-ink outline-none placeholder:text-muted focus-visible:border-action focus-visible:ring-[3px] focus-visible:ring-ring/20"
                    />
                    <p className="m-0 text-right text-[11px] text-muted tabular-nums">{reason.trim().length}/500</p>
                  </div>

                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={submitting}
                      onClick={() => {
                        setTargetStatus(null)
                        setReason('')
                      }}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      size="sm"
                      variant={STATUS_ACTIONS[targetStatus].destructive ? 'destructive' : 'default'}
                      disabled={submitting || reason.trim().length === 0}
                    >
                      {submitting ? 'Saving…' : STATUS_ACTIONS[targetStatus].confirmLabel}
                    </Button>
                  </div>
                </form>
              )}
            </section>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

