import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { disputesApi } from '@/api'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import NexusLoader from '@/components/common/NexusLoader'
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
import { formatOrderDate, ORDER_STATUS } from '@/constants/orders'
import { ROUTES } from '@/constants/routes'
import {
  DISPUTE_STATUS,
  DISPUTE_WINDOW_HOURS,
  disputeReasonLabel,
} from '@/constants/support'
import { useAsync } from '@/hooks/useAsync'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type { DisputeDecision, DisputeReason, DisputeStatus, OrderDispute, ResolveDisputeResult } from '@/types'
import { supportErrorText } from '@/utils/supportErrors'

const LIMIT = 15

// Đơn không còn DELIVERED (đã hoàn tất, đã hoàn tiền…): không phân xử được nữa. Hiện tên trạng thái dễ đọc, không hiện mã thô
const notDeliveredText = (status: string | null | undefined) => {
  const label = status ? ORDER_STATUS[status as keyof typeof ORDER_STATUS]?.label : undefined
  return label
    ? `This order is now ${label.toLowerCase()}, so this dispute can no longer be resolved here.`
    : 'This order is no longer delivered, so this dispute can no longer be resolved here.'
}

const TABS: { status: DisputeStatus | null; label: string }[] = [
  { status: null, label: 'All Cases' },
  { status: 'PENDING_STAFF_REVIEW', label: 'Waiting for Review' },
  { status: 'ACCEPTED_REFUND', label: 'Refund Approved' },
  { status: 'REJECTED_PAY_SELLER', label: 'Rejected (Paid Seller)' },
]

const APPROVE_PRESETS = [
  'Customer provided clear photographic proof of damage during transit.',
  'Product delivered does not match the purchased model or specifications.',
  'Package arrived with missing critical components or accessories.',
  'Merchant verified and agreed to full refund for customer.',
]

const REJECT_PRESETS = [
  'Seller provided authentic carrier delivery proof and supplier certificate.',
  'Submitted photos do not demonstrate manufacturing fault or parcel damage.',
  'Claim was verified as buyer remorse, outside platform return policy.',
  'Customer did not provide necessary evidence or clarifications.',
]

const REASON_ICONS: Record<DisputeReason, string> = {
  DAMAGED: 'broken_image',
  WRONG_ITEM: 'swap_horiz',
  COUNTERFEIT: 'verified_user',
  MISSING_PARTS: 'inventory_2',
  NOT_AS_DESCRIBED: 'rule',
  OTHER: 'help',
}

interface SlaInfo {
  expired: boolean
  text: string
  tone: 'danger' | 'warning' | 'normal'
}

function getSlaInfo(createdAt: string): SlaInfo {
  const createdMs = Date.parse(createdAt)
  const deadlineMs = createdMs + DISPUTE_WINDOW_HOURS * 3_600_000
  const remainingMs = deadlineMs - Date.now()

  if (remainingMs <= 0) {
    return { expired: true, text: 'SLA Expired', tone: 'danger' }
  }

  const hoursLeft = Math.floor(remainingMs / 3_600_000)
  const minutesLeft = Math.floor((remainingMs % 3_600_000) / 60_000)

  if (hoursLeft < 12) {
    return { expired: false, text: `< ${hoursLeft}h ${minutesLeft}m left`, tone: 'danger' }
  }
  if (hoursLeft < 24) {
    return { expired: false, text: `${hoursLeft}h left`, tone: 'warning' }
  }
  return { expired: false, text: `${hoursLeft}h remaining`, tone: 'normal' }
}

/**
 * FE-04b: Phân hệ Support Staff xử lý và phân xử khiếu nại trong 72h (/support/disputes) (Thảo).
 *
 * Cho phép Support Staff:
 * - Tra cứu danh sách khiếu nại theo trạng thái (All, PENDING, ACCEPTED_REFUND, REJECTED_PAY_SELLER).
 * - Theo dõi đồng hồ đếm ngược 72 giờ SLA với cảnh báo thời gian gấp.
 * - Xem chi tiết hồ sơ: mã đơn hàng, lý do, mô tả bằng chứng của người mua, và thư viện ảnh chứng minh.
 * - Phóng to ảnh chứng minh (Full-size Photo Lightbox).
 * - Quyết định phân xử:
 *     1. Chấp thuận hoàn tiền (APPROVE_REFUND / ACCEPTED_REFUND): chuyển tiền về cho người mua.
 *     2. Bác bỏ khiếu nại (REJECT_DISPUTE / REJECTED_PAY_SELLER): thanh toán tiền cho Shop.
 * - Bắt buộc nhập ghi chú quyết định (decision note) với các gợi ý mẫu (presets).
 * - Cơ chế in-place update: Gửi 1 request duy nhất (PATCH /commerce/support/disputes/:id/resolve),
 *   nhận 200 OK và cập nhật ngay vào state mà không re-fetch lại danh sách.
 */
export default function SupportDisputesPage() {
  const { showToast } = useToast()
  const [params, setParams] = useSearchParams()

  const rawStatus = params.get('status') as DisputeStatus | null
  const status: DisputeStatus | null =
    rawStatus && ['PENDING_STAFF_REVIEW', 'ACCEPTED_REFUND', 'REJECTED_PAY_SELLER'].includes(rawStatus)
      ? rawStatus
      : null

  const page = Math.max(1, parseInt(params.get('page') || '1', 10) || 1)

  // Gọi GET /commerce/support/disputes?status&page&limit
  const result = useAsync(
    () =>
      disputesApi.listDisputes({
        status: status ?? undefined,
        page,
        limit: LIMIT,
      }),
    [status, page],
  )

  // State xem hồ sơ chi tiết và phân xử
  const [inspectingDispute, setInspectingDispute] = useState<OrderDispute | null>(null)
  const [activePhoto, setActivePhoto] = useState<string | null>(null)

  // State hộp thoại quyết định phân xử (Resolve Dialog)
  const [decisionAction, setDecisionAction] = useState<DisputeDecision | null>(null)
  const [decisionNote, setDecisionNote] = useState('')
  const [decisionNoteError, setDecisionNoteError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const setQuery = (patch: { status?: DisputeStatus | null; page?: number }) => {
    const search = new URLSearchParams()
    const nextStatus = 'status' in patch ? patch.status : status
    if (nextStatus) search.set('status', nextStatus)
    if (patch.page && patch.page > 1) search.set('page', String(patch.page))
    setParams(search)
  }

  /**
   * Cập nhật bản ghi khiếu nại tại chỗ (In-place update sau khi nhận 200 OK)
   * Không gọi lại listDisputes, giữ nguyên mượt mà giao diện.
   */
  // BE (ResolveDisputeResponse) chỉ trả trạng thái + ghi chú + người / giờ xử lý: ghép vào bản ghi đang có
  const applyUpdate = (resolved: ResolveDisputeResult) => {
    const merge = (item: OrderDispute): OrderDispute => ({
      ...item,
      status: resolved.status,
      staffDecisionNote: resolved.staffDecisionNote,
      resolvedBy: resolved.resolvedBy,
      resolvedAt: resolved.resolvedAt,
    })
    const updated = { id: resolved.id, status: resolved.status }
    result.setData((current) => {
      if (!current) return current
      // Nếu đang lọc tab theo status cụ thể và bản ghi chuyển sang status khác -> loại khỏi tab
      if (status && updated.status !== status) {
        return {
          ...current,
          items: current.items.filter((item) => item.id !== updated.id),
          meta: {
            ...current.meta,
            totalItems: Math.max(0, current.meta.totalItems - 1),
          },
        }
      }
      return {
        ...current,
        items: current.items.map((item) => (item.id === updated.id ? merge(item) : item)),
      }
    })

    // Đồng bộ cả dispute đang mở xem
    if (inspectingDispute?.id === updated.id) {
      setInspectingDispute(merge(inspectingDispute))
    }
  }

  // Mở hộp thoại giải quyết
  const handleOpenDecision = (action: DisputeDecision) => {
    setDecisionAction(action)
    setDecisionNote('')
    setDecisionNoteError(null)
  }

  // Đóng hộp thoại giải quyết
  const handleCloseDecision = () => {
    if (isSubmitting) return
    setDecisionAction(null)
    setDecisionNote('')
    setDecisionNoteError(null)
  }

  // Gửi quyết định phân xử (1 request duy nhất PATCH .../resolve)
  const handleSubmitDecision = async () => {
    if (!inspectingDispute || !decisionAction || isSubmitting) return

    const trimmed = decisionNote.trim()
    if (!trimmed) {
      setDecisionNoteError('Please enter a resolution note explaining your decision.')
      return
    }
    if (trimmed.length < 10) {
      setDecisionNoteError('Resolution note must be at least 10 characters long.')
      return
    }
    if (trimmed.length > 2000) {
      setDecisionNoteError('Resolution note must not exceed 2000 characters.')
      return
    }

    // Kiểm tra nếu đơn hàng không còn ở trạng thái DELIVERED
    if (inspectingDispute.order?.status && inspectingDispute.order.status !== 'DELIVERED') {
      const msg = notDeliveredText(inspectingDispute.order.status)
      setDecisionNoteError(msg)
      showToast({ type: 'error', title: 'Cannot resolve dispute', message: msg })
      return
    }

    setIsSubmitting(true)
    setDecisionNoteError(null)

    try {
      const updated = await disputesApi.resolveDispute(inspectingDispute.id, {
        decision: decisionAction,
        staffDecisionNote: trimmed,
      })

      applyUpdate(updated)

      showToast({
        type: 'success',
        title:
          decisionAction === 'ACCEPTED_REFUND'
            ? 'Refund Approved for Customer'
            : 'Dispute Rejected & Payout Released',
        message: `Order #${inspectingDispute.orderNumber} dispute has been resolved successfully.`,
      })

      handleCloseDecision()
    } catch (err) {
      console.error('[SupportDisputes] Resolve error:', err)
      const message = supportErrorText(err)
      setDecisionNoteError(message)
      showToast({
        type: 'error',
        title: 'Could not resolve dispute',
        message,
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const items = result.data?.items ?? []
  const meta = result.data?.meta
  const pendingCount = items.filter((d) => d.status === 'PENDING_STAFF_REVIEW').length

  return (
    <div className="flex flex-col gap-6 pb-12">
      {/* Header trang Support */}
      <header className="flex flex-col gap-1">
        <div className="flex items-center gap-2 text-xs font-medium text-muted">
          <span>Support Desk</span>
          <span>/</span>
          <span className="text-ink">Dispute Resolution</span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="m-0 text-xl font-bold tracking-tight text-ink sm:text-2xl flex items-center gap-2">
              <Icon name="support_agent" className="text-action text-[26px]" />
              Dispute Resolution (72h SLA)
            </h1>
            <p className="m-0 mt-1 text-xs sm:text-sm text-muted">
              Review buyer claims submitted within 72 hours of parcel delivery. Inspect photo evidence, then approve refund or reject dispute.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs text-muted">
            <Icon name="schedule" className="text-action text-sm" />
            <span>SLA Policy: <strong>72 Hours</strong> from delivery</span>
          </div>
        </div>
      </header>

      {/* Tabs lọc trạng thái */}
      <div className="border-b border-line">
        <div className="flex gap-2 overflow-x-auto pb-px scrollbar-none">
          {TABS.map((tab) => {
            const active = tab.status === status
            return (
              <button
                key={tab.label}
                type="button"
                onClick={() => setQuery({ status: tab.status, page: 1 })}
                className={cn(
                  'cursor-pointer border-b-2 px-3 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap flex items-center gap-1.5',
                  active
                    ? 'border-action text-action font-semibold'
                    : 'border-transparent text-muted hover:text-ink',
                )}
              >
                {tab.label}
                {tab.status === 'PENDING_STAFF_REVIEW' && pendingCount > 0 && (
                  <span className="ml-1 rounded-full bg-amber-500/15 px-1.5 py-0.2 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                    {pendingCount}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* Nội dung danh sách */}
      {result.loading ? (
        <div className="flex min-h-[300px] items-center justify-center">
          <NexusLoader />
        </div>
      ) : result.error ? (
        <SectionError
          error={result.error}
          onRetry={() => result.reload()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon="support_agent"
          title="No disputes found"
          description={
            status
              ? `There are no disputes currently marked as "${DISPUTE_STATUS[status]?.label}".`
              : 'All buyer disputes have been resolved. Good job keeping the platform healthy!'
          }
          action={
            status ? (
              <Button variant="secondary" onClick={() => setQuery({ status: null, page: 1 })}>
                View all cases
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-3">
            {items.map((dispute) => {
              const sla = getSlaInfo(dispute.createdAt)
              const reasonLabel = disputeReasonLabel(dispute.reasonCategory)
              const statusPill = DISPUTE_STATUS[dispute.status]
              const orderStatus = dispute.order?.status
              const isOrderNoLongerDelivered =
                dispute.status === 'PENDING_STAFF_REVIEW' &&
                Boolean(orderStatus && orderStatus !== 'DELIVERED')
              const notDeliveredMessage = notDeliveredText(orderStatus)

              return (
                <article
                  key={dispute.id}
                  className="rounded-lg border border-line bg-surface p-4 sm:p-5 shadow-xs transition-shadow hover:shadow-sm"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    {/* Cột thông tin chính */}
                    <div className="space-y-2.5 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        {/* Mã đơn hàng */}
                        <Link
                          to={dispute.orderNumber ? ROUTES.supportOrder(dispute.orderNumber) : ROUTES.supportOrders}
                          className="font-mono font-bold text-action hover:underline text-sm sm:text-base flex items-center gap-1"
                          title="Open order in Support Desk"
                        >
                          #{dispute.orderNumber}
                          <Icon name="open_in_new" className="text-xs" />
                        </Link>

                        {/* Lý do khiếu nại */}
                        <span className="inline-flex items-center gap-1 rounded bg-canvas px-2 py-0.5 font-medium text-ink border border-line">
                          <Icon name={REASON_ICONS[dispute.reasonCategory] || 'info'} className="text-xs text-action" />
                          {reasonLabel}
                        </span>

                        {/* Huy hiệu trạng thái */}
                        <span
                          className={cn(
                            'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                            statusPill?.pill ?? 'border-line text-muted',
                          )}
                        >
                          {statusPill?.label ?? dispute.status}
                        </span>

                        {/* Đồng hồ SLA 72h */}
                        {dispute.status === 'PENDING_STAFF_REVIEW' ? (
                          <span
                            className={cn(
                              'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold',
                              sla.tone === 'danger'
                                ? 'bg-destructive/10 text-destructive animate-pulse'
                                : sla.tone === 'warning'
                                  ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
                                  : 'bg-primary/10 text-primary',
                            )}
                          >
                            <Icon name="schedule" className="text-xs" />
                            {sla.text}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] text-muted">
                            <Icon name="check_circle" className="text-xs text-emerald-600" />
                            Resolved
                          </span>
                        )}
                      </div>

                      {/* Trích đoạn mô tả khiếu nại */}
                      <p className="m-0 text-xs sm:text-sm text-ink line-clamp-2">
                        <strong className="text-muted font-normal">Buyer claim: </strong>
                        &ldquo;{dispute.evidenceDescription}&rdquo;
                      </p>

                      {/* Bằng chứng hình ảnh thu nhỏ */}
                      {dispute.evidenceImages && dispute.evidenceImages.length > 0 && (
                        <div className="flex items-center gap-2 pt-1">
                          <span className="text-[11px] text-muted flex items-center gap-1">
                            <Icon name="photo_camera" className="text-xs" />
                            {dispute.evidenceImages.length} photo(s):
                          </span>
                          <div className="flex items-center gap-1.5">
                            {dispute.evidenceImages.slice(0, 4).map((imgUrl, idx) => (
                              <button
                                key={imgUrl}
                                type="button"
                                onClick={() => setActivePhoto(imgUrl)}
                                className="size-10 overflow-hidden rounded border border-line bg-canvas transition-transform hover:scale-105 cursor-pointer"
                                title="Click to view full photo"
                              >
                                <img
                                  src={imgUrl}
                                  alt={`Evidence ${idx + 1}`}
                                  className="size-full object-cover"
                                />
                              </button>
                            ))}
                            {dispute.evidenceImages.length > 4 && (
                              <span className="text-[10px] text-muted font-semibold">
                                +{dispute.evidenceImages.length - 4} more
                              </span>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Cảnh báo đơn không còn ở trạng thái DELIVERED */}
                      {isOrderNoLongerDelivered && (
                        <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-1.5 font-medium">
                          <Icon name="warning" className="text-xs shrink-0 text-amber-600" />
                          <span>{notDeliveredMessage}</span>
                        </div>
                      )}

                      {/* Ghi chú phân xử nếu đã xử lý */}
                      {dispute.staffDecisionNote && (
                        <div className="rounded bg-canvas/70 p-2.5 text-xs border border-line/60 text-muted">
                          <strong className="text-ink">Staff Decision Note: </strong>
                          {dispute.staffDecisionNote}
                        </div>
                      )}

                      <div className="text-[11px] text-muted">
                        Submitted: <span className="text-ink tabular-nums">{formatOrderDate(dispute.createdAt)}</span>
                      </div>
                    </div>

                    {/* Cột thao tác */}
                    <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-line">
                      {/* Hồ sơ đang chờ: xem bằng chứng trước rồi mới chọn Hoàn tiền / Bác bỏ ở trong popup chi tiết */}
                      {dispute.status === 'PENDING_STAFF_REVIEW' ? (
                        <Button
                          type="button"
                          size="sm"
                          variant={isOrderNoLongerDelivered ? 'secondary' : 'default'}
                          onClick={() => setInspectingDispute(dispute)}
                          className="gap-1.5 text-xs cursor-pointer w-full sm:w-auto"
                        >
                          <Icon name={isOrderNoLongerDelivered ? 'visibility' : 'gavel'} className="text-xs" />
                          {isOrderNoLongerDelivered ? 'Review case' : 'Review & resolve'}
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => setInspectingDispute(dispute)}
                          className="gap-1.5 text-xs cursor-pointer w-full sm:w-auto"
                        >
                          <Icon name="visibility" className="text-xs" />
                          View case
                        </Button>
                      )}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>

          {/* Phân trang */}
          {meta && meta.totalPages > 1 && (
            <div className="flex justify-center pt-4">
              <Pagination
                meta={meta}
                onPageChange={(p) => setQuery({ page: p })}
              />
            </div>
          )}
        </div>
      )}

      {/* DIALOG 1: Xem chi tiết hồ sơ khiếu nại (Evidence Inspector) */}
      <Dialog
        open={Boolean(inspectingDispute && !decisionAction)}
        onOpenChange={(open) => {
          if (!open) setInspectingDispute(null)
        }}
      >
        <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
          {inspectingDispute && (
            <div className="flex flex-col gap-4">
              <DialogHeader>
                <div className="flex items-center gap-2">
                  <span className="flex size-9 items-center justify-center rounded-full bg-action/10 text-action">
                    <Icon name="gavel" className="text-[20px]" />
                  </span>
                  <div>
                    <DialogTitle className="text-base sm:text-lg text-ink font-bold">
                      Dispute Case #{inspectingDispute.orderNumber}
                    </DialogTitle>
                    <DialogDescription className="text-xs text-muted">
                      Created on {formatOrderDate(inspectingDispute.createdAt)} · 72h Buyer Protection
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              {/* Tóm tắt tình trạng & SLA */}
              <div className="rounded-lg border border-line bg-canvas/70 p-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-muted">Claim Reason</span>
                  <span className="font-semibold text-ink flex items-center gap-1">
                    <Icon name={REASON_ICONS[inspectingDispute.reasonCategory] || 'info'} className="text-xs text-action" />
                    {disputeReasonLabel(inspectingDispute.reasonCategory)}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-muted">Current Status</span>
                  <span
                    className={cn(
                      'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                      DISPUTE_STATUS[inspectingDispute.status]?.pill,
                    )}
                  >
                    {DISPUTE_STATUS[inspectingDispute.status]?.label ?? inspectingDispute.status}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-muted">72h SLA Deadline</span>
                  {inspectingDispute.status === 'PENDING_STAFF_REVIEW' ? (
                    <span className="font-semibold text-amber-600 dark:text-amber-400">
                      {getSlaInfo(inspectingDispute.createdAt).text}
                    </span>
                  ) : (
                    <span className="text-emerald-600 font-semibold">Resolved</span>
                  )}
                </div>
              </div>

              {/* Mô tả từ phía người mua */}
              <div className="space-y-1.5">
                <h4 className="m-0 text-xs font-semibold text-ink uppercase tracking-wider text-muted">
                  Buyer Statement &amp; Evidence
                </h4>
                <div className="rounded-md border border-line bg-surface p-3 text-xs sm:text-sm text-ink leading-relaxed">
                  {inspectingDispute.evidenceDescription}
                </div>
              </div>

              {/* Thư viện ảnh bằng chứng */}
              {inspectingDispute.evidenceImages && inspectingDispute.evidenceImages.length > 0 && (
                <div className="space-y-1.5">
                  <h4 className="m-0 text-xs font-semibold text-ink uppercase tracking-wider text-muted flex items-center justify-between">
                    <span>Attached Photos ({inspectingDispute.evidenceImages.length})</span>
                    <span className="text-[11px] font-normal lowercase">Click photo to enlarge</span>
                  </h4>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {inspectingDispute.evidenceImages.map((imgUrl, i) => (
                      <button
                        key={imgUrl}
                        type="button"
                        onClick={() => setActivePhoto(imgUrl)}
                        className="group relative aspect-square overflow-hidden rounded-md border border-line bg-canvas transition-all hover:ring-2 hover:ring-action cursor-pointer"
                      >
                        <img
                          src={imgUrl}
                          alt={`Proof ${i + 1}`}
                          className="size-full object-cover transition-transform group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                          <Icon name="zoom_in" className="text-lg" />
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Ghi chú quyết định nếu đã xử lý */}
              {inspectingDispute.staffDecisionNote && (
                <div className="rounded-lg border border-line bg-canvas/80 p-3 text-xs space-y-1">
                  <span className="font-semibold text-ink block">Staff Decision Note:</span>
                  <p className="m-0 text-muted">{inspectingDispute.staffDecisionNote}</p>
                </div>
              )}

              {/* Cảnh báo đơn không còn ở trạng thái DELIVERED */}
              {inspectingDispute.status === 'PENDING_STAFF_REVIEW' &&
                inspectingDispute.order?.status &&
                inspectingDispute.order.status !== 'DELIVERED' && (
                  <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                    <Icon name="warning" className="text-base text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="m-0 font-medium">
                        {notDeliveredText(inspectingDispute.order.status)}
                      </p>
                      <p className="m-0 mt-1 text-[11px] opacity-80">
                        Disputes can only be resolved while the order is still in Delivered status.
                      </p>
                    </div>
                  </div>
                )}

              {/* Footer hành động */}
              <DialogFooter className="gap-2 sm:gap-0 pt-2 border-t border-line">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setInspectingDispute(null)}
                >
                  Close
                </Button>

                {inspectingDispute.status === 'PENDING_STAFF_REVIEW' && (() => {
                  const ordStatus = inspectingDispute.order?.status
                  const isLocked = Boolean(ordStatus && ordStatus !== 'DELIVERED')
                  const lockReason = notDeliveredText(ordStatus)

                  return (
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="destructive"
                        disabled={isLocked}
                        onClick={() => handleOpenDecision('REJECTED_PAY_SELLER')}
                        className="gap-1 text-xs disabled:opacity-50 disabled:cursor-not-allowed"
                        title={isLocked ? lockReason : undefined}
                      >
                        <Icon name="close" className="text-xs" />
                        Reject Dispute
                      </Button>
                      <Button
                        type="button"
                        disabled={isLocked}
                        onClick={() => handleOpenDecision('ACCEPTED_REFUND')}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1 text-xs disabled:opacity-50 disabled:cursor-not-allowed"
                        title={isLocked ? lockReason : undefined}
                      >
                        <Icon name="check" className="text-xs" />
                        Approve Refund
                      </Button>
                    </div>
                  )
                })()}
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* DIALOG 2: Hộp thoại xác nhận quyết định (Approve Refund hoặc Reject Claim) */}
      <Dialog open={Boolean(decisionAction)} onOpenChange={handleCloseDecision}>
        <DialogContent className="sm:max-w-md">
          {decisionAction && inspectingDispute && (
            <div className="flex flex-col gap-4">
              <DialogHeader>
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      'flex size-9 items-center justify-center rounded-full',
                      decisionAction === 'ACCEPTED_REFUND'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                        : 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300',
                    )}
                  >
                    <Icon
                      name={decisionAction === 'ACCEPTED_REFUND' ? 'price_check' : 'cancel'}
                      className="text-[20px]"
                    />
                  </span>
                  <div>
                    <DialogTitle className="text-base text-ink font-bold">
                      {decisionAction === 'ACCEPTED_REFUND'
                        ? 'Approve Refund to Customer'
                        : 'Reject Dispute & Pay Seller'}
                    </DialogTitle>
                    <DialogDescription className="text-xs text-muted">
                      Order <span className="font-mono font-semibold text-ink">#{inspectingDispute.orderNumber}</span>
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              {/* Cảnh báo hành động vĩnh viễn */}
              <div
                className={cn(
                  'rounded-md p-3 text-xs border flex items-start gap-2',
                  decisionAction === 'ACCEPTED_REFUND'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 text-emerald-800 dark:text-emerald-200'
                    : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 text-rose-800 dark:text-rose-200',
                )}
              >
                <Icon name="warning" className="text-sm shrink-0 mt-0.5" />
                <p className="m-0 leading-relaxed">
                  {decisionAction === 'ACCEPTED_REFUND'
                    ? 'A refund request will be initiated to reimburse the buyer. The seller will not receive payment for this claim.'
                    : 'The buyer dispute will be rejected and the escrow payment will be released to the seller.'}
                  <strong className="block mt-0.5">This action cannot be undone.</strong>
                </p>
              </div>

              {/* Các câu mẫu (Presets) để nhân viên chọn nhanh */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-muted uppercase tracking-wider">
                  Quick Presets
                </span>
                <div className="flex flex-col gap-1.5">
                  {(decisionAction === 'ACCEPTED_REFUND' ? APPROVE_PRESETS : REJECT_PRESETS).map(
                    (preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setDecisionNote(preset)
                          if (decisionNoteError) setDecisionNoteError(null)
                        }}
                        disabled={isSubmitting}
                        className={cn(
                          'cursor-pointer text-left rounded border px-2.5 py-1.5 text-xs transition-colors',
                          decisionNote === preset
                            ? 'border-action bg-action/10 text-action font-medium'
                            : 'border-line bg-surface text-ink hover:bg-canvas',
                        )}
                      >
                        {preset}
                      </button>
                    ),
                  )}
                </div>
              </div>

              {/* Ô nhập ghi chú phân xử bắt buộc */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="decision-note" className="block text-xs font-semibold text-ink">
                    Decision Note (Mandatory) <span className="text-rose-500">*</span>
                  </label>
                  <span className="text-[11px] text-muted tabular-nums">
                    {decisionNote.length}/1000
                  </span>
                </div>
                <textarea
                  id="decision-note"
                  rows={3}
                  value={decisionNote}
                  onChange={(e) => {
                    setDecisionNote(e.target.value)
                    if (decisionNoteError) setDecisionNoteError(null)
                  }}
                  disabled={isSubmitting}
                  placeholder="Explain why this dispute was approved or rejected..."
                  className={cn(
                    'w-full rounded border bg-surface p-2.5 font-sans text-xs sm:text-sm text-ink outline-none placeholder:text-muted focus-visible:border-action focus-visible:ring-[3px] focus-visible:ring-ring/20 disabled:opacity-50',
                    decisionNoteError ? 'border-destructive focus-visible:ring-destructive/20' : 'border-input',
                  )}
                />
                {decisionNoteError && (
                  <p className="m-0 text-xs text-destructive flex items-center gap-1">
                    <Icon name="error" className="text-xs" />
                    {decisionNoteError}
                  </p>
                )}
              </div>

              {/* Footer quyết định */}
              <DialogFooter className="gap-2 sm:gap-0 pt-1">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleCloseDecision}
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={handleSubmitDecision}
                  disabled={
                    isSubmitting ||
                    Boolean(
                      inspectingDispute.order?.status &&
                        inspectingDispute.order.status !== 'DELIVERED',
                    )
                  }
                  className={cn(
                    decisionAction === 'ACCEPTED_REFUND'
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      : 'bg-rose-600 hover:bg-rose-700 text-white',
                  )}
                >
                  {isSubmitting ? (
                    <>
                      <Icon name="progress_activity" className="text-sm animate-spin" />
                      Submitting Decision...
                    </>
                  ) : decisionAction === 'ACCEPTED_REFUND' ? (
                    <>
                      <Icon name="check" className="text-sm" />
                      Confirm Refund Approval
                    </>
                  ) : (
                    <>
                      <Icon name="cancel" className="text-sm" />
                      Confirm Dispute Rejection
                    </>
                  )}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* DIALOG 3: Phóng to ảnh chứng minh (Full-size Photo Lightbox) */}
      <Dialog open={Boolean(activePhoto)} onOpenChange={(open) => !open && setActivePhoto(null)}>
        <DialogContent className="max-w-3xl items-center gap-3 p-4">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold text-ink">Evidence Photo</DialogTitle>
            <DialogDescription className="text-xs text-muted">
              Click outside or press Escape to close.
            </DialogDescription>
          </DialogHeader>
          {activePhoto && (
            <div className="flex justify-center w-full max-h-[75vh] overflow-hidden rounded bg-black/90 p-2">
              <img
                src={activePhoto}
                alt="Enlarged evidence"
                className="max-h-[70vh] w-auto max-w-full rounded object-contain"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
