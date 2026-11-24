import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import Icon from '@/components/common/Icon'
import { formatOrderDate } from '@/constants/orders'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type { OrderPaymentMethod, OrderStatus } from '@/types'
import { carrierShortName, type ShipmentInfo } from '@/utils/shipment'

export interface ShipmentHistoryEntry {
  status?: OrderStatus
  toStatus?: OrderStatus
  changedAt?: string
  createdAt?: string
  reason?: string | null
}

type ShipmentStepStatus =
  | 'PENDING_PAYMENT'
  | 'PAID'
  | 'PROCESSING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'REFUND_REQUESTED'
  | 'REFUNDED'

type CancelledShipmentStatus = 'CANCELLED' | 'REFUND_REQUESTED' | 'REFUNDED' | 'PAYMENT_FAILED'

const FIVE_STEP_STATUSES: ShipmentStepStatus[] = ['PENDING_PAYMENT', 'PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED']
const CANCELLED_STATUSES: CancelledShipmentStatus[] = ['CANCELLED', 'REFUND_REQUESTED', 'REFUNDED', 'PAYMENT_FAILED']

interface ShipmentCardProps {
  /** Thông tin đơn vị vận chuyển & mã vận đơn (có thể null khi đơn chưa bàn giao bưu cục) */
  shipment?: ShipmentInfo | null
  /** Trạng thái hiện tại của đơn hàng để tô sáng bước trên thanh 5 bước */
  status?: OrderStatus
  /** Phương thức thanh toán: đơn COD bỏ qua bước "Đã thanh toán" */
  paymentMethod?: OrderPaymentMethod | null
  /** Lịch sử trạng thái của đơn (hỗ trợ cả Buyer OrderStatusChange[] và Seller/Support HistoryEntry[]) */
  history?: ShipmentHistoryEntry[]
  /** Giờ đặt đơn (hiển thị ở bước 1) */
  createdAt?: string
  /** Giờ cập nhật trạng thái gần nhất */
  updatedAt?: string
  /** Giờ bàn giao cho đơn vị vận chuyển (createdAt của dòng lịch sử SHIPPED) */
  shippedAt?: string
  /** Hiện ghi chú của seller (trang Seller / Support) */
  showNote?: boolean
  /** Ẩn thanh tiến trình 5 bước khi chỉ cần hiển thị hộp mã vận đơn nhỏ gọn */
  hideStepper?: boolean
  className?: string
}

/**
 * FE-05: Component lộ trình vận đơn 5 bước + Logo GHN + Mã vận đơn kèm nút Copy + Giờ cập nhật gần nhất.
 * Dùng chung cho trang chi tiết đơn của Người mua (/account/orders/:id), Seller (/seller/orders/:id) và Support (/support/orders/:code).
 */
export default function ShipmentCard({
  shipment,
  status,
  paymentMethod,
  history = [],
  createdAt,
  updatedAt,
  shippedAt,
  showNote = false,
  hideStepper = false,
  className,
}: ShipmentCardProps) {
  const { t } = useTranslation('orders')
  const { showToast } = useToast()
  const [copied, setCopied] = useState(false)

  const carrierName = shipment?.carrierName ?? null
  const trackingCode = shipment?.trackingCode ?? null
  const note = shipment?.note ?? null

  const entryStatus = (h: ShipmentHistoryEntry): OrderStatus | undefined => h.status ?? h.toStatus
  const entryTime = (h: ShipmentHistoryEntry): string | undefined => h.changedAt ?? h.createdAt

  const timeOf = (target: OrderStatus): string | undefined => {
    const matched = history.findLast((h) => entryStatus(h) === target)
    if (matched) return entryTime(matched)
    if (target === 'PENDING_PAYMENT') return createdAt
    if (target === 'SHIPPED') return shippedAt
    if ((target === 'REFUND_REQUESTED' || target === 'REFUNDED') && effectiveStatus === target) {
      return updatedAt
    }
    return undefined
  }

  // Giờ cập nhật gần nhất: lấy từ updatedAt, hoặc dòng lịch sử cuối cùng, hoặc shippedAt
  const lastHistoryTime = history.length > 0 ? entryTime(history[history.length - 1]) : undefined
  const lastUpdatedAt = updatedAt ?? lastHistoryTime ?? shippedAt ?? createdAt

  // Trạng thái hiệu lực cho thanh tiến trình (COMPLETED coi như đã DELIVERED)
  const effectiveStatus: OrderStatus | undefined =
    status === 'COMPLETED' ? 'DELIVERED' : status ?? (trackingCode || carrierName ? 'SHIPPED' : undefined)

  // Chỉ thêm bước hoàn tiền khi lịch sử đơn có DELIVERED (khiếu nại được chấp thuận sau giao)
  const returnedAfterDelivery =
    (effectiveStatus === 'REFUND_REQUESTED' || effectiveStatus === 'REFUNDED') &&
    history.some((h) => entryStatus(h) === 'DELIVERED')

  // Đơn COD không có bước "Paid"
  const baseFlow = paymentMethod === 'COD' ? FIVE_STEP_STATUSES.filter((s) => s !== 'PAID') : FIVE_STEP_STATUSES

  // Khi đơn ở REFUND_REQUESTED hoặc REFUNDED VÀ đã từng giao hàng: thêm bước sau Delivered
  const refundStep: ShipmentStepStatus | null = returnedAfterDelivery
    ? effectiveStatus === 'REFUND_REQUESTED'
      ? 'REFUND_REQUESTED'
      : 'REFUNDED'
    : null

  const flow: ShipmentStepStatus[] = refundStep ? [...baseFlow, refundStep] : baseFlow
  const isCancelledStatus = (s: OrderStatus | undefined): s is CancelledShipmentStatus =>
    Boolean(s && CANCELLED_STATUSES.includes(s as CancelledShipmentStatus))
  const isCancelled = Boolean(isCancelledStatus(effectiveStatus) && !returnedAfterDelivery)
  const currentIndex = effectiveStatus ? flow.indexOf(effectiveStatus as ShipmentStepStatus) : -1

  const cancelEntry = history.findLast((h) => isCancelledStatus(entryStatus(h)))
  const cancelTime = (effectiveStatus && timeOf(effectiveStatus)) ?? (cancelEntry ? entryTime(cancelEntry) : undefined) ?? updatedAt

  const isGhn = !carrierName || /ghn|giao\s*h[aà]ng\s*nhanh/i.test(carrierName)
  const shortCarrier = carrierName ? carrierShortName(carrierName) : 'GHN'

  const copyTracking = async () => {
    if (!trackingCode) return
    try {
      await navigator.clipboard.writeText(trackingCode)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
      showToast({ type: 'success', title: t('shipment.toastCopiedTitle'), message: trackingCode })
    } catch {
      showToast({ type: 'error', title: t('shipment.toastCopyFailedTitle'), message: t('shipment.toastCopyFailedMessage') })
    }
  }

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      {/* Thanh tiến trình hoặc trạng thái huỷ */}
      {!hideStepper && effectiveStatus && (
        <div>
          {isCancelled ? (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-2 rounded border border-danger/30 bg-danger/5 px-3.5 py-2.5 text-sm text-danger"
            >
              <div className="flex items-center gap-2 font-semibold">
                <Icon name="cancel" className="text-[18px] shrink-0" />
                <span>
                  {isCancelledStatus(effectiveStatus)
                    ? t(`shipment.cancelled.${effectiveStatus}`)
                    : t('shipment.cancelled.CANCELLED')}
                </span>
              </div>
              {cancelTime && <span className="text-xs text-danger/80 tabular-nums">{formatOrderDate(cancelTime)}</span>}
            </div>
          ) : (
            <ol
              aria-label={t('shipment.progressAria')}
              className="m-0 grid list-none gap-y-2 p-0"
              style={{ gridTemplateColumns: `repeat(${flow.length}, minmax(0, 1fr))` }}
            >
              {flow.map((stepStatus, i) => {
                const isAmberStep = stepStatus === 'REFUND_REQUESTED'
                const isRefundedStep = stepStatus === 'REFUNDED'
                const isAllDone = effectiveStatus === 'DELIVERED' || effectiveStatus === 'REFUNDED'
                const state: 'done' | 'current' | 'upcoming' =
                  isAllDone || i < currentIndex ? 'done' : i === currentIndex ? 'current' : 'upcoming'
                const stepTime = state === 'upcoming' ? undefined : timeOf(stepStatus)

                return (
                  <li
                    key={stepStatus}
                    className="relative flex flex-col items-center gap-1.5 text-center"
                    aria-current={state === 'current' ? 'step' : undefined}
                  >
                    {i > 0 && (
                      <span
                        className={cn(
                          'absolute top-3.5 right-1/2 h-0.5 w-full -translate-x-3.5 transition-colors',
                          i < currentIndex
                            ? 'bg-success/70'
                            : i === currentIndex && isAmberStep
                              ? 'bg-amber/70'
                              : i <= currentIndex
                                ? 'bg-success/70'
                                : 'bg-line',
                        )}
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className={cn(
                        'relative z-[1] flex size-7 items-center justify-center rounded-full text-xs font-semibold tabular-nums transition-all',
                        state === 'done' && 'bg-success text-white',
                        state === 'current' && !isAmberStep && 'bg-action text-white ring-4 ring-brand-tint',
                        state === 'current' && isAmberStep && 'bg-amber text-white ring-4 ring-amber/25',
                        state === 'upcoming' && 'border-2 border-line bg-surface text-muted',
                      )}
                      aria-hidden="true"
                    >
                      {state === 'done' ? (
                        <Icon name="check" className="text-[16px]" />
                      ) : isAmberStep ? (
                        <Icon name="replay" className="text-[16px]" />
                      ) : (
                        i + 1
                      )}
                    </span>
                    <span
                      className={cn(
                        'px-1 text-[11px] font-semibold tracking-tight sm:text-xs',
                        state === 'upcoming' ? 'text-muted' : 'text-ink',
                        state === 'current' && !isAmberStep && 'text-action',
                        state === 'current' && isAmberStep && 'text-amber-on-white',
                        isRefundedStep && state === 'done' && 'text-success',
                      )}
                    >
                      {t(`shipment.steps.${stepStatus}`)}
                    </span>
                    {stepTime && (
                      <span className="hidden text-[10px] text-muted tabular-nums sm:block">
                        {formatOrderDate(stepTime)}
                      </span>
                    )}
                  </li>
                )
              })}
            </ol>
          )}
        </div>
      )}

      {/* Khung thông tin đơn vị vận chuyển GHN + Mã vận đơn + Giờ cập nhật */}
      {(carrierName || trackingCode || shippedAt || lastUpdatedAt) && (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded border border-line bg-canvas/60 p-3">
          <div className="flex min-w-0 items-start gap-3">
            {/* Logo GHN Express / Carrier */}
            <div
              className={cn(
                'flex size-11 shrink-0 flex-col items-center justify-center rounded border text-center leading-none select-none',
                isGhn
                  ? 'border-brand/40 bg-brand text-white shadow-2xs'
                  : 'border-line bg-surface text-action',
              )}
              aria-hidden="true"
            >
              <span className="text-[11px] font-extrabold tracking-tight">{shortCarrier}</span>
              {isGhn && <span className="mt-0.5 text-[7px] font-bold uppercase tracking-widest opacity-90">Express</span>}
            </div>

            <div className="flex min-w-0 flex-col gap-0.5 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <p className="m-0 font-semibold text-ink">
                  {carrierName ?? (trackingCode ? 'Giao Hàng Nhanh (GHN)' : t('shipment.awaitingHandoff'))}
                </p>
                {isGhn && (carrierName || trackingCode) && (
                  <span className="rounded bg-brand/10 px-1.5 py-0.5 text-[10px] font-bold text-action">
                    GHN Logistics
                  </span>
                )}
              </div>

              {trackingCode ? (
                <div className="m-0 flex flex-wrap items-center gap-2 text-muted">
                  <span className="text-xs sm:text-sm">
                    {t('shipment.trackingPrefix')}{' '}
                    <span className="font-mono font-semibold text-ink tabular-nums">{trackingCode}</span>
                  </span>
                  <button
                    type="button"
                    onClick={copyTracking}
                    className={cn(
                      'inline-flex cursor-pointer items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium transition-colors',
                      copied
                        ? 'border-success/40 bg-success/10 text-success'
                        : 'border-line bg-surface text-ink hover:border-action hover:text-action',
                    )}
                  >
                    {copied ? (
                      <>
                        <Icon name="check" className="text-[13px]" />
                        {t('shipment.copied')}
                      </>
                    ) : (
                      t('shipment.copy')
                    )}
                  </button>
                </div>
              ) : (
                <p className="m-0 text-xs text-muted">
                  {t('shipment.trackingPending')}
                </p>
              )}

              <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted tabular-nums">
                {shippedAt && <span>{t('shipment.shippedAt', { date: formatOrderDate(shippedAt) })}</span>}
                {lastUpdatedAt && <span>{t('shipment.lastUpdated', { date: formatOrderDate(lastUpdatedAt) })}</span>}
              </div>

              {showNote && note && <p className="m-0 mt-1 text-[13px] text-muted">{t('shipment.note', { note })}</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
