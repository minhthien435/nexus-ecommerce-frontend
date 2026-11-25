import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Loader2, Megaphone, Store, X } from 'lucide-react'
import { adminApi, toApiError } from '@/api'
import TonePill from '@/components/admin/TonePill'
import Pagination from '@/components/common/Pagination'
import { SectionError } from '@/components/common/Section'
import { FALLBACK_PRODUCT_IMAGE } from '@/components/product/ProductCard'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useAsync } from '@/hooks/useAsync'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type { AdminFlashDealCampaign, AdminFlashDealRegistration, FlashDealRegistrationStatus } from '@/types'
import {
  canReviewRegistration,
  registrationRuleLabelsI18n,
  registrationStateI18n,
  registrationStateOf,
  registrationStatusI18n,
  toRegistrationRules,
  variantLabelOf,
} from '@/utils/flashDealRegistration'
import { formatDateTime, formatMoney } from '@/utils/format'
import { timeAgo } from '@/utils/notifications'

const LIMIT = 10
const TABS = ['PENDING', 'APPROVED', 'REJECTED', 'ALL'] as const satisfies readonly (FlashDealRegistrationStatus | 'ALL')[]

interface Props {
  campaign: AdminFlashDealCampaign | null
  onOpenChange: (open: boolean) => void
  /** Gọi 1 lần khi đóng hộp thoại nếu đã duyệt / từ chối / mời: trang tải lại danh sách đợt (đếm SKU, đếm chờ duyệt) */
  onChanged: () => void
}

// Admin xem và duyệt SKU seller đăng ký vào 1 đợt (kế hoạch 23/11, BE-FDR-03). Duyệt = tạo SKU trong đợt với đúng
// giá / suất seller gửi (đã chốt: admin không sửa lúc duyệt); từ chối phải có lý do để seller sửa rồi gửi lại.
export default function FlashDealRegistrationsDialog({ campaign, onOpenChange, onChanged }: Props) {
  // Duyệt / từ chối chỉ gọi 1 API rồi sửa ngay danh sách trên màn hình; danh sách đợt ở trang sau
  // chỉ tải lại 1 lần lúc đóng hộp thoại, không tải lại sau mỗi lần bấm
  const changed = useRef(false)
  const handleOpenChange = (open: boolean) => {
    if (!open && changed.current) {
      changed.current = false
      onChanged()
    }
    onOpenChange(open)
  }
  return (
    <Dialog open={Boolean(campaign)} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
        {campaign && (
          <RegistrationsPanel
            key={campaign.id}
            campaign={campaign}
            onChanged={() => {
              changed.current = true
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function RegistrationsPanel({ campaign, onChanged }: { campaign: AdminFlashDealCampaign; onChanged: () => void }) {
  const { t } = useTranslation('admin')
  const { showToast } = useToast()
  const [status, setStatus] = useState<FlashDealRegistrationStatus | 'ALL'>('PENDING')
  const [page, setPage] = useState(1)
  const [invitedAt, setInvitedAt] = useState(campaign.invitedAt ?? null)
  const [counts, setCounts] = useState(campaign.registrationCounts)
  const [inviting, setInviting] = useState(false)
  const list = useAsync(
    () => adminApi.listAdminFlashDealRegistrations(campaign.id, { status, page, limit: LIMIT }),
    [campaign.id, status, page],
  )

  const rules = toRegistrationRules(campaign)
  const state = registrationStateOf(rules)
  const stateMeta = registrationStateI18n(state)
  const canInvite = campaign.status === 'SCHEDULED' && state !== 'CLOSED'

  const invite = async () => {
    setInviting(true)
    try {
      const result = await adminApi.inviteFlashDealSellers(campaign.id)
      setInvitedAt(result.invitedAt)
      showToast({
        type: 'success',
        title: t('registrations.invited'),
        message: t('registrations.invitedMsg', { count: result.invited }),
      })
      onChanged()
    } catch (err) {
      showToast({ type: 'error', title: t('registrations.inviteFailed'), message: toApiError(err).message })
    } finally {
      setInviting(false)
    }
  }

  // Dùng luôn kết quả approve / reject: bỏ dòng khỏi tab chờ duyệt (hoặc thay dòng ở tab All) và sửa bộ đếm
  const afterReview = (updated: AdminFlashDealRegistration) => {
    const reviewedAs = updated.status === 'APPROVED' ? 'approved' : 'rejected'
    setCounts((c) => c && { ...c, pending: Math.max(0, c.pending - 1), [reviewedAs]: c[reviewedAs] + 1 })
    const stays = status === 'ALL' || status === updated.status
    const current = list.data
    list.setData((page) =>
      page && {
        items: stays ? page.items.map((r) => (r.id === updated.id ? updated : r)) : page.items.filter((r) => r.id !== updated.id),
        meta: stays ? page.meta : { ...page.meta, totalItems: Math.max(0, page.meta.totalItems - 1) },
      },
    )
    // Trang vừa trống mà vẫn còn đăng ký ở trang sau thì mới cần tải lại
    if (!stays && current && current.items.length === 1 && current.meta.totalItems > 1) list.reload()
    onChanged()
  }

  return (
    <div className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <Store className="size-5 text-action" />
          {t('registrations.title')}
        </DialogTitle>
        <DialogDescription>
          {t('registrations.sale', { title: campaign.title, from: formatDateTime(campaign.startsAt), to: formatDateTime(campaign.endsAt) })}
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-col gap-3 rounded border border-line bg-canvas/40 p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1.5 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <TonePill tone={stateMeta.tone}>{t(stateMeta.key as never, { ns: 'seller' })}</TonePill>
            <span className="text-xs text-muted tabular-nums">
              {formatDateTime(rules.registrationOpensAt)} – {formatDateTime(rules.registrationClosesAt)}
            </span>
          </div>
          <p className="m-0 text-xs text-muted">
            {registrationRuleLabelsI18n(rules)
              .map((rule) => t(rule.key as never, { ns: 'seller', ...rule.params }))
              .join(' · ')}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-start gap-1 sm:items-end">
          <Button type="button" size="sm" variant="secondary" disabled={!canInvite || inviting} onClick={invite}>
            {inviting ? <Loader2 className="size-3.5 animate-spin" /> : <Megaphone className="size-3.5" />}
            {invitedAt ? t('registrations.inviteAgain') : t('registrations.invite')}
          </Button>
          <span className="text-[11px] text-muted">
            {!canInvite
              ? campaign.status === 'DRAFT'
                ? t('registrations.scheduleFirst')
                : t('registrations.closed')
              : invitedAt
                ? t('registrations.lastInvited', { when: timeAgo(invitedAt).toLowerCase() })
                : t('registrations.notInvited')}
          </span>
        </div>
      </div>

      <nav aria-label={t('registrations.navAria')} className="flex gap-1 overflow-x-auto border-b border-line [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {TABS.map((value) => (
          <button
            key={value}
            type="button"
            aria-current={status === value ? 'page' : undefined}
            onClick={() => {
              setStatus(value)
              setPage(1)
            }}
            className={cn(
              '-mb-px flex cursor-pointer items-center gap-1.5 border-0 border-b-2 bg-transparent px-3 py-2 text-sm font-medium whitespace-nowrap',
              status === value ? 'border-action text-action' : 'border-transparent text-muted hover:text-ink',
            )}
          >
            {t(`registrations.tabs.${value}`)}
            {value === 'PENDING' && counts && (
              <span className="rounded-full bg-canvas px-1.5 text-xs text-muted tabular-nums">{counts.pending}</span>
            )}
          </button>
        ))}
      </nav>

      {list.error ? (
        <SectionError error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <div className="flex flex-col gap-2" aria-busy="true">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="skeleton h-20 rounded" />
          ))}
        </div>
      ) : list.data.items.length === 0 ? (
        <p className="m-0 rounded border border-dashed border-line p-6 text-center text-sm text-muted">
          {status === 'PENDING' ? t('registrations.emptyPending') : t('registrations.empty')}
        </p>
      ) : (
        <>
          <ul className={cn('m-0 flex list-none flex-col gap-2 p-0', list.loading && 'opacity-60')}>
            {list.data.items.map((reg) => (
              <RegistrationRow key={reg.id} campaign={campaign} registration={reg} onReviewed={afterReview} />
            ))}
          </ul>
          <Pagination meta={list.data.meta} onPageChange={setPage} />
        </>
      )}
    </div>
  )
}

function RegistrationRow({
  campaign,
  registration: reg,
  onReviewed,
}: {
  campaign: AdminFlashDealCampaign
  registration: AdminFlashDealRegistration
  onReviewed: (updated: AdminFlashDealRegistration) => void
}) {
  const { t } = useTranslation('admin')
  const { showToast } = useToast()
  const [busy, setBusy] = useState<'approve' | 'reject' | null>(null)
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState('')
  const [reasonError, setReasonError] = useState<string | null>(null)
  const status = registrationStatusI18n(reg.status)
  const variant = variantLabelOf(reg.variantAttributes)
  const reviewable = canReviewRegistration(reg, campaign.status)
  const shortStock = reg.quotaQty > reg.availableQty

  const approve = async () => {
    setBusy('approve')
    try {
      const updated = await adminApi.approveAdminFlashDealRegistration(campaign.id, reg.id)
      showToast({ type: 'success', title: t('registrations.approved'), message: t('registrations.approvedMsg', { product: reg.productName, campaign: campaign.title }) })
      onReviewed(updated)
    } catch (err) {
      showToast({ type: 'error', title: t('registrations.approveFailed'), message: toApiError(err).message })
    } finally {
      setBusy(null)
    }
  }

  const reject = async () => {
    const clean = reason.trim()
    if (clean.length < 5) return setReasonError(t('registrations.reasonMin'))
    setBusy('reject')
    try {
      const updated = await adminApi.rejectAdminFlashDealRegistration(campaign.id, reg.id, clean)
      showToast({ type: 'success', title: t('registrations.declined'), message: t('registrations.declinedMsg', { shop: reg.seller.shopName ?? t('registrations.theSeller') }) })
      onReviewed(updated)
    } catch (err) {
      showToast({ type: 'error', title: t('registrations.declineFailed'), message: toApiError(err).message })
    } finally {
      setBusy(null)
    }
  }

  return (
    <li className="flex flex-col gap-3 rounded border border-line bg-surface p-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <img
            src={reg.imageUrl || FALLBACK_PRODUCT_IMAGE}
            alt={reg.productName}
            className="size-12 shrink-0 rounded border border-line bg-canvas object-cover"
            onError={(e) => {
              e.currentTarget.src = FALLBACK_PRODUCT_IMAGE
            }}
          />
          <div className="min-w-0">
            <p className="m-0 line-clamp-1 text-sm font-medium" title={reg.productName}>
              {reg.productName}
            </p>
            <p className="m-0 truncate text-xs text-muted">
              {variant && `${variant} · `}
              <span className="font-mono">{reg.skuCode}</span>
            </p>
            <p className="m-0 mt-0.5 text-xs text-muted">
              {reg.seller.shopName ?? t('registrations.unnamedShop')} · {t('registrations.reputation')} <span className="font-semibold text-ink tabular-nums">{reg.seller.reputationScore}</span>
            </p>
          </div>
        </div>

        <div className="grid shrink-0 grid-cols-2 gap-x-6 gap-y-0.5 text-xs tabular-nums sm:text-right">
          <span className="text-muted">{t('registrations.flashPrice')}</span>
          <span>
            <span className="font-semibold text-price">{formatMoney(reg.flashPrice)}</span>{' '}
            <span className="text-muted">-{reg.discountPercent}%</span>
          </span>
          <span className="text-muted">{t('registrations.regular')}</span>
          <span className="line-through">{formatMoney(reg.regularPrice)}</span>
          <span className="text-muted">{t('registrations.units')}</span>
          <span className={cn(shortStock && reviewable && 'font-semibold text-danger')}>
            {reg.item
              ? t('registrations.unitsSold', { sold: reg.item.soldQty, quota: reg.item.quotaQty })
              : t('registrations.unitsStock', { quota: reg.quotaQty, stock: reg.availableQty })}
          </span>
          <span className="text-muted">{t('registrations.perBuyer')}</span>
          <span>{t('registrations.maxPerBuyer', { max: reg.maxPerBuyer })}</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs text-muted">
          <TonePill tone={status.tone}>{status.key ? t(status.key as never, { ns: 'seller' }) : status.fallback}</TonePill>
          <span>{t('registrations.sent', { date: formatDateTime(reg.createdAt) })}</span>
          {reg.status === 'REJECTED' && reg.rejectReason && <span className="text-ink">“{reg.rejectReason}”</span>}
          {shortStock && reviewable && <span className="font-medium text-danger">{t('registrations.quotaOverStock')}</span>}
        </div>
        {reviewable && !rejecting && (
          <div className="flex gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="text-danger hover:not-disabled:border-danger/60 hover:not-disabled:text-danger"
              disabled={busy !== null}
              onClick={() => setRejecting(true)}
            >
              <X className="size-3.5" />
              {t('registrations.decline')}
            </Button>
            <Button type="button" size="sm" disabled={busy !== null} onClick={approve}>
              {busy === 'approve' ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
              {t('registrations.approve')}
            </Button>
          </div>
        )}
      </div>

      {rejecting && (
        <div className="flex flex-col gap-2">
          <label htmlFor={`reject-${reg.id}`} className="text-xs font-semibold text-ink">
            {t('registrations.reasonLabel')}
          </label>
          <textarea
            id={`reject-${reg.id}`}
            rows={2}
            maxLength={500}
            value={reason}
            disabled={busy !== null}
            placeholder={t('registrations.reasonPlaceholder')}
            onChange={(e) => {
              setReason(e.target.value)
              setReasonError(null)
            }}
            aria-invalid={Boolean(reasonError)}
            className={cn(
              'w-full rounded border border-input bg-surface px-3 py-2 font-sans text-sm text-ink outline-none placeholder:text-muted focus-visible:border-action focus-visible:ring-[3px] focus-visible:ring-ring/20',
              reasonError && 'border-danger',
            )}
          />
          {reasonError && (
            <p role="alert" className="m-0 text-xs text-danger">
              {reasonError}
            </p>
          )}
          <div className="flex justify-end gap-1.5">
            <Button type="button" size="sm" variant="ghost" disabled={busy !== null} onClick={() => setRejecting(false)}>
              {t('registrations.back')}
            </Button>
            <Button type="button" size="sm" variant="destructive" disabled={busy !== null} onClick={reject}>
              {busy === 'reject' && <Loader2 className="size-3.5 animate-spin" />}
              {t('registrations.declineRegistration')}
            </Button>
          </div>
        </div>
      )}
    </li>
  )
}
